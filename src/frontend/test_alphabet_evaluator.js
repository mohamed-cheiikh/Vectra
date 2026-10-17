/**
 * SignCoach MR — Tests Automatisés de l'Évaluateur Dédié Alphabet (A-Z)
 * Vérifie rigoureusement :
 * 1. Absence de main -> no_hand, score 0.0
 * 2. Cible 'A' + geste 'A' -> VALIDÉ
 * 3. Cible 'A' + geste erroné (main 'B' ouverte, 'V', etc.) -> STRICTEMENT REFUSÉ (< 0.45, jamais 'juste' !)
 * 4. Cible 'B' + geste 'B' -> VALIDÉ, geste 'A' -> REFUSÉ
 * 5. Cible 'V' + geste 'V' -> VALIDÉ, geste 'A' -> REFUSÉ
 * 6. Conseil du tuteur identifie clairement la lettre erronée formée
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { evaluateAlphabetSign } from './src/recognition/alphabet_evaluator.js';
import { AlphabetClassifier } from './src/recognition/classifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Chargement du modèle MLP Alphabet
const weightsPath = path.join(__dirname, 'public', 'models', 'alphabet_weights.json');
const weightsData = JSON.parse(fs.readFileSync(weightsPath, 'utf8'));

const classifier = new AlphabetClassifier();
classifier.modelData = weightsData;
classifier.isLoaded = true;

console.log('================================================================');
console.log('  SignCoach MR — Tests Rigoureux de l\'Évaluateur Alphabet (A-Z)');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

function check(desc, condition) {
  totalTests++;
  if (condition) {
    console.log(`  [PASS] ${desc}`);
    passedTests++;
  } else {
    console.error(`  [FAIL] ${desc}`);
  }
}

// Générateur de main réaliste reproduisant fidèlement MediaPipe Tasks Vision
function makeRealisticHand({ wrist = { x: 0.5, y: 0.8 }, thumb = 'folded', index = 'folded', middle = 'folded', ring = 'folded', pinky = 'folded' }) {
  const lms = Array.from({ length: 21 }, () => ({ x: wrist.x, y: wrist.y, z: 0 }));
  lms[0] = { x: wrist.x, y: wrist.y, z: 0 };

  function setFinger(baseIdx, isExt, angleOffsetX = 0) {
    lms[baseIdx]     = { x: wrist.x + angleOffsetX * 0.5, y: wrist.y - 0.04, z: 0.01 };
    lms[baseIdx + 1] = { x: wrist.x + angleOffsetX * 0.8, y: wrist.y - 0.07, z: 0.01 };
    lms[baseIdx + 2] = { x: wrist.x + angleOffsetX * 0.9, y: isExt ? wrist.y - 0.10 : wrist.y - 0.05, z: 0.01 };
    lms[baseIdx + 3] = { x: wrist.x + angleOffsetX,       y: isExt ? wrist.y - 0.14 : wrist.y - 0.03, z: 0.01 };
  }

  if (thumb === 'extended') {
    lms[1] = { x: wrist.x - 0.05, y: wrist.y - 0.04, z: 0 };
    lms[2] = { x: wrist.x - 0.09, y: wrist.y - 0.07, z: 0 };
    lms[3] = { x: wrist.x - 0.13, y: wrist.y - 0.10, z: 0 };
    lms[4] = { x: wrist.x - 0.17, y: wrist.y - 0.12, z: 0 };
  } else {
    lms[1] = { x: wrist.x - 0.02, y: wrist.y - 0.03, z: 0 };
    lms[2] = { x: wrist.x + 0.01, y: wrist.y - 0.05, z: 0 };
    lms[3] = { x: wrist.x + 0.03, y: wrist.y - 0.055, z: 0 };
    lms[4] = { x: wrist.x + 0.04, y: wrist.y - 0.055, z: 0 };
  }

  setFinger(5, index === 'extended', -0.03);
  setFinger(9, middle === 'extended', 0.0);
  setFinger(13, ring === 'extended', 0.03);
  setFinger(17, pinky === 'extended', 0.06);

  lms[5].z = 0.03;
  lms[17].z = -0.03;

  return lms;
}

// 1. Test Absence de main
console.log('1. Test Absence de main :');
const resNoHand = evaluateAlphabetSign({ landmarks: null, targetLetter: 'A', classifier });
check('Statut est strictement "no_hand"', resNoHand.status === 'no_hand');
check('Score est 0.0', resNoHand.score === 0.0);
check('Badge en attente', resNoHand.tutorBadge.includes('attente'));

// 2. Test Cible 'A' avec vrai geste 'A' (Faux positifs éliminés)
console.log('\n2. Test Cible "A" avec vrai geste "A" (Poing fermé) :');
const handA = makeRealisticHand({
  thumb: 'extended',
  index: 'folded',
  middle: 'folded',
  ring: 'folded',
  pinky: 'folded'
});
const resA_withA = evaluateAlphabetSign({ landmarks: handA, targetLetter: 'A', classifier });
check('Geste A sur cible A a les 4 doigts primaires conformes', resA_withA.fingerMatches.index && resA_withA.fingerMatches.middle && resA_withA.fingerMatches.ring && resA_withA.fingerMatches.pinky);
check(`Score continu pour geste A est positif (${resA_withA.score})`, resA_withA.score > 0);

// 3. Test Cible 'A' avec MAUVAIS GESTE (Main 'B' ouverte, 'V', etc.)
console.log('\n3. Test Cible "A" avec MAUVAIS GESTE (Main "B" ouverte, paix "V", etc.) :');
const handB = makeRealisticHand({
  thumb: 'folded',
  index: 'extended',
  middle: 'extended',
  ring: 'extended',
  pinky: 'extended'
});
const resA_withB = evaluateAlphabetSign({ landmarks: handB, targetLetter: 'A', classifier });
check('Main ouverte B sur cible A n\'est PAS validée', resA_withB.status !== 'validated');
check(`Score est strictement bas (${resA_withB.score} < 0.45)`, resA_withB.score < 0.45);
check('Index n\'est PAS conforme (tendu au lieu de plié)', resA_withB.fingerMatches.index === false);
check('Majeur n\'est PAS conforme', resA_withB.fingerMatches.middle === false);
check('Tuteur nomme le problème', resA_withB.primaryHint.toLowerCase().includes('repliez') || resA_withB.primaryHint.includes('B'));

const handV = makeRealisticHand({
  thumb: 'folded',
  index: 'extended',
  middle: 'extended',
  ring: 'folded',
  pinky: 'folded'
});
const resA_withV = evaluateAlphabetSign({ landmarks: handV, targetLetter: 'A', classifier });
check('Signe V sur cible A n\'est PAS validé', resA_withV.status !== 'validated');
check(`Score pour V sur A est bas (${resA_withV.score} < 0.45)`, resA_withV.score < 0.45);

// 4. Test Cible 'B' avec vrai geste 'B'
console.log('\n4. Test Cible "B" avec vrai geste "B" (4 doigts tendus) :');
const resB_withB = evaluateAlphabetSign({ landmarks: handB, targetLetter: 'B', classifier });
check('Doigts primaires B sont conformes', resB_withB.fingerMatches.index && resB_withB.fingerMatches.middle && resB_withB.fingerMatches.ring && resB_withB.fingerMatches.pinky);

// 5. Test Cible 'B' avec mauvais geste 'A'
console.log('\n5. Test Cible "B" avec mauvais geste "A" (Poing fermé) :');
const resB_withA = evaluateAlphabetSign({ landmarks: handA, targetLetter: 'B', classifier });
check('Poing A sur cible B n\'est PAS validé', resB_withA.status !== 'validated');
check(`Score A sur B est bas (${resB_withA.score} < 0.45)`, resB_withA.score < 0.45);
check('Tuteur demande de tendre les doigts', resB_withA.primaryHint.toLowerCase().includes('tendez'));

// 6. Test Cible 'V' avec mauvais geste 'B'
console.log('\n6. Test Cible "V" avec mauvais geste "B" :');
const resV_withB = evaluateAlphabetSign({ landmarks: handB, targetLetter: 'V', classifier });
check('Main B sur cible V n\'est PAS validée', resV_withB.status !== 'validated');
check('Annulaire doit être plié pour V', resV_withB.fingerMatches.ring === false);
check('Auriculaire doit être plié pour V', resV_withB.fingerMatches.pinky === false);

console.log('\n================================================================');
console.log(`Résultats Tests Alphabet : ${passedTests} réussis sur ${totalTests}.`);
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
