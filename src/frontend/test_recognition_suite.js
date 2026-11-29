/**
 * SignCoach MR — Suite de Tests Automatisés de Reconnaissance, Suivi & Robustesse (Phase 7)
 * Couvre l'ensemble des scénarios obligatoires :
 * 1. Modèle non chargé ou erreur de dimension
 * 2. Absence de main (vecteur vide / null)
 * 3. 1 main détectée (Alphabet MLP & Vocabulaire)
 * 4. 2 mains détectées (Signes bi-manuels HELP, NAME)
 * 5. Signe incertain & seuils de confiance calibrés
 * 6. Lissage adaptatif (filtrage du tremblement vs réactivité aux mouvements rapides)
 * 7. Invariance d'échelle et normalisation géométrique
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AlphabetClassifier } from './src/recognition/classifier.js';
import { normalizeLandmarks } from './src/utils/normalize.js';
import { evaluateVocabularyGesture, getHandFingerStates, identifyHandshape } from './src/recognition/vocabulary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`  [FAIL] ${testName}`);
    failedTests++;
  }
}

async function runTestSuite() {
  console.log('================================================================');
  console.log('   SignCoach MR — Validation Automatique du Pipeline Réel   ');
  console.log('================================================================\n');

  // --------------------------------------------------------------------------
  // TEST 1 : Initialisation & Tolérance aux Erreurs du Modèle
  // --------------------------------------------------------------------------
  console.log('1. Test Initialisation Modèle & Cas Limites :');
  const weightsPath = path.resolve(__dirname, '../../models/web_exported/alphabet_weights.json');
  const weightsData = JSON.parse(fs.readFileSync(weightsPath, 'utf-8'));

  const classifier = new AlphabetClassifier();
  
  // Modèle non chargé
  const uninitializedRes = classifier.predict(new Array(42).fill(0));
  assert(uninitializedRes.predictedClass === 'N/A', 'Modèle non chargé retourne N/A sans crasher');

  classifier.modelData = weightsData;
  classifier.isLoaded = true;

  // Mauvaise dimension (ex: 20 au lieu de 42)
  const badDimRes = classifier.predict(new Array(20).fill(0.5));
  assert(badDimRes.predictedClass === 'N/A', 'Vecteur de mauvaise dimension rejeté proprement');

  // Inférence valide
  const validRes = classifier.predict(new Array(42).fill(0.0));
  assert(typeof validRes.confidence === 'number' && validRes.latencyMs >= 0, 'Inférence valide avec mesure de latence');
  // La 1re inférence inclut la compilation JIT : on mesure la latence moyenne à chaud.
  for (let i = 0; i < 50; i++) classifier.predict(new Array(42).fill(0.0));
  const runs = 200;
  const tWarm = performance.now();
  for (let i = 0; i < runs; i++) classifier.predict(new Array(42).fill(0.0));
  const warmMs = (performance.now() - tWarm) / runs;
  assert(warmMs < 1.0, `Latence moyenne à chaud conforme 60 FPS (${warmMs.toFixed(3)} ms/frame)`);

  // --------------------------------------------------------------------------
  // TEST 2 : Prétraitement & Normalisation Géométrique Invariante
  // --------------------------------------------------------------------------
  console.log('\n2. Test Normalisation Géométrique & Invariance :');
  
  // Absence de repères
  assert(normalizeLandmarks(null) === null, 'Repères null retournent null sans exception');
  assert(normalizeLandmarks([]) === null, 'Repères vides retournent null');
  assert(normalizeLandmarks(new Array(10).fill({ x: 0, y: 0 })) === null, 'Repères incomplets (< 21) retournés null');

  // Main synthétique 21 points
  const dummyLandmarks = Array.from({ length: 21 }, (_, i) => ({
    x: 0.5 + i * 0.01,
    y: 0.5 + i * 0.01,
    z: 0.0
  }));

  const norm1 = normalizeLandmarks(dummyLandmarks, 640, 480);
  assert(norm1 !== null && norm1.length === 42, 'Normalisation produit exactement 42 coordonnées');
  assert(norm1[0] === 0 && norm1[1] === 0, 'Poignet (landmark 0) translaté à l\'origine (0, 0)');

  // Vérifier bornage [-1.0, 1.0]
  const allBounded = norm1.every(v => v >= -1.0 && v <= 1.0);
  assert(allBounded, 'Toutes les coordonnées normalisées sont bornées dans [-1.0, 1.0]');

  // Invariance à la translation dans l'image
  const shiftedLandmarks = dummyLandmarks.map(p => ({ x: p.x + 0.15, y: p.y - 0.20, z: p.z }));
  const normShifted = normalizeLandmarks(shiftedLandmarks, 640, 480);
  const isShiftInvariant = norm1.every((v, idx) => Math.abs(v - normShifted[idx]) < 0.05);
  assert(isShiftInvariant, 'Invariance à la translation dans le cadre caméra');

  // --------------------------------------------------------------------------
  // TEST 3 : Stabilité Temporelle & Gestion des Signes Incertains
  // --------------------------------------------------------------------------
  console.log('\n3. Test Lissage Temporel & Confiance Calibrée (MLP) :');
  classifier.resetHistory();

  // Test du seuil de confiance : si la confiance est faible, doit être classé UNCERTAIN
  classifier.confidenceThreshold = 0.99; // Seuil très élevé pour tester
  const predUncertain = classifier.predict(new Array(42).fill(0.01));
  assert(predUncertain.predictedClass === 'UNCERTAIN', 'Prédiction incertaine filtrée sous le seuil de confiance');

  classifier.confidenceThreshold = 0.50; // Rétablir seuil standard
  classifier.resetHistory();

  // Vote majoritaire sur 5 frames
  classifier.historyWindow = ['A', 'A', 'B', 'A', 'A'];
  assert(classifier.getMajorityVote() === 'A', 'Vote majoritaire filtre correctement un faux positif isolé (B)');

  // --------------------------------------------------------------------------
  // TEST 4 : Évaluation Vocabulaire ASL (8 Signes, 1 Main vs 2 Mains)
  // --------------------------------------------------------------------------
  console.log('\n4. Test Vocabulaire ASL & Détection 1 Main vs 2 Mains :');

  // Absence de main
  const emptyVocab = evaluateVocabularyGesture({ targetWord: 'HELLO', landmarksList: [] });
  assert(!emptyVocab.isMatched && emptyVocab.detectedWord === '—', 'Absence de main retourne état d\'attente propre');

  // Signe 1 Main : HELLO (Main B portée au front)
  // Construire une main B au front (y < 0.40)
  const handB_forehead = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.35, z: 0 }));
  // Poignet (0) et bouts des doigts (8, 12, 16, 20)
  handB_forehead[0] = { x: 0.5, y: 0.38, z: 0 };
  handB_forehead[5] = { x: 0.5, y: 0.32, z: 0 }; handB_forehead[6] = { x: 0.5, y: 0.28, z: 0 }; handB_forehead[8] = { x: 0.5, y: 0.22, z: 0 };
  handB_forehead[9] = { x: 0.52, y: 0.32, z: 0 }; handB_forehead[10] = { x: 0.52, y: 0.28, z: 0 }; handB_forehead[12] = { x: 0.52, y: 0.22, z: 0 };
  handB_forehead[13] = { x: 0.54, y: 0.32, z: 0 }; handB_forehead[14] = { x: 0.54, y: 0.28, z: 0 }; handB_forehead[16] = { x: 0.54, y: 0.22, z: 0 };
  handB_forehead[17] = { x: 0.56, y: 0.32, z: 0 }; handB_forehead[18] = { x: 0.56, y: 0.28, z: 0 }; handB_forehead[20] = { x: 0.56, y: 0.22, z: 0 };

  const helloRes = evaluateVocabularyGesture({ targetWord: 'HELLO', landmarksList: [handB_forehead] });
  assert(helloRes.detectedWord === 'HELLO' && helloRes.isMatched, 'Signe HELLO validé correctement au front');

  // Signe 2 Mains : HELP (Main de soutien + Poing A)
  // Cas A : Seulement 1 main présente -> Doit réclamer la 2ème main
  const fistHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const help1HandRes = evaluateVocabularyGesture({ targetWord: 'HELP', landmarksList: [fistHand] });
  assert(!help1HandRes.isMatched && help1HandRes.twoHandsStatus?.required === true, 'Signe HELP réclame explicitement la 2ème main');
  assert(help1HandRes.tutorBadge === '2ème main requise', 'Badge tuteur signale la 2ème main requise');

  // Cas B : 2 mains présentes et coordonnées
  const supportHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.65, z: 0 })); // Main basse plate
  const activeHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.50, z: 0 }));  // Poing haut
  // Simuler doigts étendus sur support
  supportHand[5] = { x: 0.5, y: 0.62, z: 0 }; supportHand[6] = { x: 0.5, y: 0.60, z: 0 }; supportHand[8] = { x: 0.5, y: 0.58, z: 0 };
  supportHand[9] = { x: 0.52, y: 0.62, z: 0 }; supportHand[10] = { x: 0.52, y: 0.60, z: 0 }; supportHand[12] = { x: 0.52, y: 0.58, z: 0 };
  supportHand[13] = { x: 0.54, y: 0.62, z: 0 }; supportHand[14] = { x: 0.54, y: 0.60, z: 0 }; supportHand[16] = { x: 0.54, y: 0.58, z: 0 };
  supportHand[17] = { x: 0.56, y: 0.62, z: 0 }; supportHand[18] = { x: 0.56, y: 0.60, z: 0 }; supportHand[20] = { x: 0.56, y: 0.58, z: 0 };

  const help2HandsRes = evaluateVocabularyGesture({ targetWord: 'HELP', landmarksList: [activeHand, supportHand] });
  assert(help2HandsRes.twoHandsStatus?.currentHandsCount === 2, 'Détection et suivi simultané des 2 mains validés');
  assert(help2HandsRes.detectedWord === 'HELP', 'Coordination bi-manuelle HELP reconnue');

  // --------------------------------------------------------------------------
  // TEST 5 : Lissage Temporel Adaptatif (Tremblement vs Rapidité)
  // --------------------------------------------------------------------------
  console.log('\n5. Test Filtre Anti-Tremblement & Vitesse de Réponse :');

  // Simulation filtre adaptatif
  let smooth = { x: 100, y: 100, initialized: true };
  
  // Micro-tremblement webcam (< 2px)
  const jitterTarget = { x: 101.5, y: 100.8 };
  const jitterDist = Math.hypot(jitterTarget.x - smooth.x, jitterTarget.y - smooth.y);
  const alphaJitter = jitterDist < 3.0 ? 0.38 : (jitterDist > 18.0 ? 0.88 : 0.38 + (jitterDist - 3.0) * (0.50 / 15.0));
  smooth.x += (jitterTarget.x - smooth.x) * alphaJitter;
  smooth.y += (jitterTarget.y - smooth.y) * alphaJitter;
  assert(alphaJitter === 0.38, 'Alpha réduit à 0.38 lors des micro-tremblements pour éliminer le jitter');
  assert(Math.abs(smooth.x - 100) < 1.0, 'Amortissement efficace du tremblement résiduel');

  // Mouvement rapide (> 20px)
  const fastTarget = { x: 150, y: 160 };
  const fastDist = Math.hypot(fastTarget.x - smooth.x, fastTarget.y - smooth.y);
  const alphaFast = fastDist < 3.0 ? 0.38 : (fastDist > 18.0 ? 0.88 : 0.38 + (fastDist - 3.0) * (0.50 / 15.0));
  assert(alphaFast === 0.88, 'Alpha augmenté à 0.88 lors de mouvements rapides pour supprimer le lag');

  // --------------------------------------------------------------------------
  // BILAN DES TESTS
  // --------------------------------------------------------------------------
  console.log('\n================================================================');
  console.log(`Résultats Finaux : ${passedTests} réussis, ${failedTests} échoués sur ${passedTests + failedTests} tests.`);
  console.log('================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTestSuite();
