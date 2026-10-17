/**
 * SignCoach MR — Suite de Tests Rigoureux de Validation Phonologique (Phase 6)
 * Valide evaluateSign, la détection 5 paramètres et les cas négatifs obligatoires :
 * - D1 : Main ouverte loin du menton != WATER
 * - D2 : Deux mains écartées != HELP
 * - D3 : Main à la poitrine != THANK YOU
 * - Absence de main -> état neutre 'no_hand', score 0
 * - Vérification de la non-contradiction des checks
 */

import { evaluateSign, extractFingerStates } from './src/recognition/sign_evaluator.js';
import { SIGN_SPECIFICATIONS } from './src/recognition/sign_specifications.js';
import { TemporalTracker } from './src/recognition/temporal_tracker.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

console.log('================================================================');
console.log('  SignCoach MR — Tests Phonologiques & Cas Négatifs Obligatoires');
console.log('================================================================\n');

// ----------------------------------------------------------------------------
// TEST 1 : Absence de main
// ----------------------------------------------------------------------------
console.log('1. Test Absence de main (D5 / D6) :');
const resNoHand = evaluateSign({ hands: [], body: null }, 'WATER');
assert(resNoHand.status === 'no_hand', 'Status est strictement "no_hand"');
assert(resNoHand.score === 0.0, 'Score est exactement 0.0');
assert(resNoHand.fingerStates === null, 'fingerStates est null (aucun faux état rouge)');
assert(resNoHand.tutorBadge === 'En attente de main...', 'Badge en attente propre');

function makeRealisticHand({ wrist = { x: 0.5, y: 0.8 }, thumb = 'extended', index = 'extended', middle = 'extended', ring = 'extended', pinky = 'extended' }) {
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

  // Légère orientation latérale pour la paume
  lms[5].z = 0.03;
  lms[17].z = -0.03;

  return lms;
}

const mockBody = {
  chin: { x: 0.5, y: 0.35, z: 0 },
  forehead: { x: 0.5, y: 0.18, z: 0 },
  sternum: { x: 0.5, y: 0.65, z: 0 },
  leftEye: { x: 0.45, y: 0.25, z: 0 },
  rightEye: { x: 0.55, y: 0.25, z: 0 },
  scale: 0.22
};

// ----------------------------------------------------------------------------
// TEST 2 : Cas Négatif Obligatoire D1 — Main ouverte loin du menton != WATER
// ----------------------------------------------------------------------------
console.log('\n2. Cas Négatif D1 : Main ouverte loin du menton != WATER :');
// Main ouverte : 5 doigts tendus au niveau du torse (loin du menton)
const openHand = makeRealisticHand({
  wrist: { x: 0.5, y: 0.85 },
  thumb: 'extended',
  index: 'extended',
  middle: 'extended',
  ring: 'extended',
  pinky: 'extended'
});

const resOpenWater = evaluateSign({ hands: [openHand], body: mockBody }, 'WATER');
assert(resOpenWater.status !== 'validated', 'WATER n\'est PAS validé sur main ouverte');
assert(resOpenWater.score < 0.60, `Score est bas (${resOpenWater.score}) et non 95%`);
const handshapeCheck = resOpenWater.checks.find(c => c.id === 'handshape');
assert(handshapeCheck && !handshapeCheck.passed, 'Check forme de main échoue (auriculaire tendu au lieu de plié)');
const locCheck = resOpenWater.checks.find(c => c.id === 'location');
assert(locCheck && !locCheck.passed, 'Check emplacement échoue (loin du menton)');

// ----------------------------------------------------------------------------
// TEST 3 : Cas Positif Réel — Vrai W tapotant le menton == WATER
// ----------------------------------------------------------------------------
console.log('\n3. Cas Positif WATER : Vrai W (index+majeur+annulaire, auriculaire plié) au menton :');
const wHand = makeRealisticHand({
  wrist: { x: 0.5, y: 0.48 }, // Bout de l'index (wrist.y - 0.14) à y = 0.34, exactement au menton (0.35)
  thumb: 'across_palm',
  index: 'extended',
  middle: 'extended',
  ring: 'extended',
  pinky: 'folded'
});

const motionCompleted = { isCompleted: true, motionProgress: 1.0, tapCount: 2 };
const resTrueWater = evaluateSign({ hands: [wHand], body: mockBody }, 'WATER', motionCompleted);
assert(resTrueWater.status === 'validated', 'Vrai W avec tapotement au menton est VALIDÉ');
assert(resTrueWater.score >= 0.85, `Score continu élevé (${resTrueWater.score} >= 0.85)`);

// ----------------------------------------------------------------------------
// TEST 4 : Cas Négatif Obligatoire D2 — Deux mains écartées != HELP
// ----------------------------------------------------------------------------
console.log('\n4. Cas Négatif D2 : Deux mains écartées != HELP :');
const separatedHand1 = makeRealisticHand({ wrist: { x: 0.20, y: 0.60 }, thumb: 'extended', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' });
const separatedHand2 = makeRealisticHand({ wrist: { x: 0.80, y: 0.60 }, thumb: 'folded', index: 'extended', middle: 'extended', ring: 'extended', pinky: 'extended' });

const resSeparatedHelp = evaluateSign({ hands: [separatedHand1, separatedHand2], body: mockBody }, 'HELP');
assert(resSeparatedHelp.status !== 'validated', 'HELP n\'est PAS validé quand les mains sont écartées');
assert(resSeparatedHelp.score < 0.70, `Score rejeté (${resSeparatedHelp.score})`);

// ----------------------------------------------------------------------------
// TEST 5 : Cas Négatif Obligatoire D3 — Main à la poitrine != THANK YOU
// ----------------------------------------------------------------------------
console.log('\n5. Cas Négatif D3 : Main à la poitrine != THANK YOU :');
const chestHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.75, z: 0 })); // Sur la poitrine (loin du menton y=0.35)
const resChestThankYou = evaluateSign({ hands: [chestHand], body: mockBody }, 'THANK_YOU');
assert(resChestThankYou.status !== 'validated', 'Main à la poitrine ne valide PAS THANK YOU');
const thankYouLoc = resChestThankYou.checks.find(c => c.id === 'location');
assert(thankYouLoc && !thankYouLoc.passed, 'Le check d\'emplacement menton échoue explicitement');

// ----------------------------------------------------------------------------
// TEST 6 : Non-contradiction et Score Continu
// ----------------------------------------------------------------------------
console.log('\n6. Test Non-contradiction de l\'UI & Score Continu :');
const scores = new Set();
for (let offset = 0; offset <= 20; offset++) {
  const testHand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.35 + offset * 0.02, z: 0 }));
  const evalRes = evaluateSign({ hands: [testHand], body: mockBody }, 'WATER');
  scores.add(evalRes.score);
  // Vérifier qu'aucun status 'validated' ne survient si un check mandatory échoue
  const hasFailedMandatory = evalRes.checks.some(c => c.isMandatory && !c.passed);
  if (hasFailedMandatory) {
    assert(evalRes.status !== 'validated', `Garantie de non-contradiction à offset ${offset}`);
  }
}
assert(scores.size >= 10, `Le score est bien continu (${scores.size} valeurs distinctes générées, pas seulement 0/50/95)`);

// ----------------------------------------------------------------------------
// TEST 7 : Tolérance du Pouce sur PLEASE, THANK YOU, YES (E1)
// ----------------------------------------------------------------------------
console.log('\n7. Test Tolérance Pouce & Suppression Faux Négatifs (E1) :');

// Main plate B avec pouce légèrement écarté / étendu :
const bHandWithNoisyThumb = makeRealisticHand({
  wrist: { x: 0.5, y: 0.70 }, // à hauteur de poitrine
  thumb: 'extended',          // Pouce non replié (bruit habituel MediaPipe)
  index: 'extended',
  middle: 'extended',
  ring: 'extended',
  pinky: 'extended'
});

const motionCircular = { isCompleted: true, motionProgress: 1.0, motionType: 'circular_motion' };
const resPlease = evaluateSign({ hands: [bHandWithNoisyThumb], body: mockBody }, 'PLEASE', motionCircular);

const pleaseHandshape = resPlease.checks.find(c => c.id === 'handshape');
assert(pleaseHandshape && pleaseHandshape.passed, `PLEASE handshape validée avec pouce bruité (${pleaseHandshape.value} >= 0.75)`);
assert(resPlease.status === 'validated', `PLEASE est VALIDÉ (score: ${resPlease.score}) malgré le pouce imparfait`);

// Poing S pour YES avec pouce légèrement décalé :
const sHandWithNoisyThumb = makeRealisticHand({
  wrist: { x: 0.5, y: 0.60 },
  thumb: 'extended',
  index: 'folded',
  middle: 'folded',
  ring: 'folded',
  pinky: 'folded'
});
const motionNod = { isCompleted: true, motionProgress: 1.0, motionType: 'wrist_nod' };
const resYes = evaluateSign({ hands: [sHandWithNoisyThumb], body: mockBody }, 'YES', motionNod);
const yesHandshape = resYes.checks.find(c => c.id === 'handshape');
assert(yesHandshape && yesHandshape.passed, `YES handshape validée avec 4 doigts pliés (${yesHandshape.value} >= 0.75)`);
assert(resYes.status === 'validated', `YES est VALIDÉ (score: ${resYes.score}) sans blocage par le pouce`);

// ----------------------------------------------------------------------------
// TEST 8 : Cohérence Score vs Checks Obligatoires (E2)
// ----------------------------------------------------------------------------
console.log('\n8. Test Cohérence Score vs Échec Obligatoire (E2) :');
// YES sans mouvement (mouvement = 0.20, check obligatoire échoué)
const resYesNoMotion = evaluateSign({ hands: [sHandWithNoisyThumb], body: mockBody }, 'YES', null);
assert(resYesNoMotion.status !== 'validated', 'YES non validé sans mouvement');
assert(resYesNoMotion.score < 0.65, `Score YES sans mouvement strictement plafonné (${resYesNoMotion.score} < 0.65, jamais 95%)`);

// ----------------------------------------------------------------------------
// TEST 9 : Règle d'or E5 : passed === (value >= threshold) sur tous les checks
// ----------------------------------------------------------------------------
console.log('\n9. Test Règle d\'or E5 (Strictement passed === value >= threshold) :');
for (const check of resPlease.checks) {
  assert(check.passed === (check.value >= check.threshold), `Check '${check.id}' respecte rigoureusement passed === (value >= threshold) : val=${check.value}, thresh=${check.threshold}, passed=${check.passed}`);
}

// ----------------------------------------------------------------------------
// BILAN DES TESTS
// ----------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`Résultats des Tests : ${passed} réussis, ${failed} échoués sur ${passed + failed}.`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
