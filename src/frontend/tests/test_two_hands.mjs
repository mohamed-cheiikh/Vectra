/**
 * Tests des signes à deux mains :
 *  - HELP : la main dominante (poing A) est retrouvée quel que soit l'ordre renvoyé par MediaPipe
 *  - NAME : le double tapotement croisé est détecté par le mouvement vertical (doigts en X)
 */
import { orderHandsForSign, evaluateSign } from '../src/recognition/sign_evaluator.js';
import { TemporalTracker } from '../src/recognition/temporal_tracker.js';

let passed = 0, failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  [PASS] ${label}`); }
  else { failed++; console.log(`  [FAIL] ${label}`); }
}

function finger(mcp, state) {
  const [x, y] = mcp;
  if (state === 'ext') return [[x, y, 0], [x, y - 0.06, 0], [x, y - 0.10, 0], [x, y - 0.14, 0]];
  return [[x, y, 0], [x, y - 0.045, -0.02], [x, y - 0.02, -0.05], [x, y + 0.01, -0.05]];
}

/** Main verticale (doigts vers le haut), décalée de (ox, oy), tournée de rotate degrés autour du poignet. */
function hand(fingers, { ox = 0, oy = 0, rotate = 0 } = {}) {
  const wrist = [0.50, 0.80, 0];
  const mcps = { index: [0.44, 0.60], middle: [0.48, 0.585], ring: [0.52, 0.59], pinky: [0.56, 0.61] };
  const pts = [wrist, [0.45, 0.76, 0], [0.42, 0.70, -0.01], [0.41, 0.65, -0.02], [0.40, 0.58, 0],
    ...finger(mcps.index, fingers[0]), ...finger(mcps.middle, fingers[1]),
    ...finger(mcps.ring, fingers[2]), ...finger(mcps.pinky, fingers[3])];
  const a = (rotate * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y, z]) => {
    const dx = x - wrist[0], dy = y - wrist[1];
    return { x: wrist[0] + dx * c - dy * s + ox, y: wrist[1] + dx * s + dy * c + oy, z };
  });
}

const FIST = ['fold', 'fold', 'fold', 'fold'];
const FLAT = ['ext', 'ext', 'ext', 'ext'];
const H = ['ext', 'ext', 'fold', 'fold'];

console.log('\n=== HELP : ordre des mains ===');
const fist = hand(FIST, { oy: -0.15 });         // poing au-dessus
const flat = hand(FLAT, { rotate: 90, oy: 0.05 }); // paume de soutien
let ordered = orderHandsForSign([flat, fist], 'HELP');
check(ordered[0] === fist, 'main plate renvoyée en premier → le poing A redevient la main dominante');
ordered = orderHandsForSign([fist, flat], 'HELP');
check(ordered[0] === fist, 'ordre déjà correct conservé');
check(orderHandsForSign([fist], 'HELP').length === 1, 'une seule main : inchangé');
check(orderHandsForSign([flat, fist], 'A')[0] === flat, 'lettre (une main) : ordre non modifié');

console.log('\n=== NAME : double tapotement croisé ===');
function nameFrames(tapOffsets) {
  const tracker = new TemporalTracker();
  let ts = 1000;
  for (const off of tapOffsets) {
    const support = hand(H, { rotate: -90, ox: 0.05, oy: 0.05 });   // H horizontal (soutien)
    const dominant = hand(H, { rotate: -45, ox: -0.02, oy: off });  // H en diagonale qui tape d'en haut
    tracker.pushFrame({ timestamp: ts, hands: [dominant, support], body: { scale: 0.2 } });
    ts += 50;
  }
  return tracker.analyzeDoubleTapCross();
}
// Haut → bas → haut → bas → haut : deux taps
const twoTaps = [-0.10, -0.10, -0.07, -0.04, -0.02, -0.02, -0.05, -0.09, -0.10, -0.07, -0.04, -0.02, -0.02, -0.06, -0.10];
let res = nameFrames(twoTaps);
check(res.isCompleted === true, `deux taps détectés (tapCount=${res.tapCount})`);
check(res.isCrossed === true, 'doigts croisés en X détectés');
res = nameFrames(twoTaps.slice(0, 8));
check(res.tapCount === 1 && !res.isCompleted, `un seul tap : non validé (tapCount=${res.tapCount})`);
res = nameFrames(new Array(15).fill(-0.06));
check(!res.isCompleted, 'mains immobiles : non validé');

console.log('\n=== Vérification « 2 Mains » : contact réel entre les mains ===');
const body = { scale: 0.13 }; // échelle visage typique (petite) qui faisait échouer l'ancienne mesure
const twoHandsCheck = (hands, target) =>
  evaluateSign({ hands, body, rawClassifierPred: null, sequencePred: null }, target, null, false)
    .checks.find(c => c.id === 'two_hands');
// NAME : H en X, mains venues de côtés opposés (poignets éloignés), doigts qui se touchent
const nameDom = hand(H, { rotate: -45, ox: -0.02, oy: -0.03 });
const nameSup = hand(H, { rotate: -90, ox: 0.05, oy: 0.05 });
let c2 = twoHandsCheck([nameDom, nameSup], 'NAME');
check(c2.passed, `NAME doigts croisés au contact : « 2 Mains » OK (${Math.round(c2.value * 100)} %)`);
c2 = twoHandsCheck([hand(H, { ox: -0.30 }), hand(H, { ox: 0.30 })], 'NAME');
check(!c2.passed, `NAME mains écartées : « 2 Mains » refusé (${Math.round(c2.value * 100)} %)`);
// HELP : poing posé sur la paume
c2 = twoHandsCheck([hand(FIST, { oy: -0.10 }), hand(FLAT, { rotate: 90, oy: 0.05 })], 'HELP');
check(c2.passed, `HELP poing sur la paume : « 2 Mains » OK (${Math.round(c2.value * 100)} %)`);
c2 = twoHandsCheck([hand(FIST, { ox: -0.35, oy: -0.2 }), hand(FLAT, { rotate: 90, ox: 0.3, oy: 0.1 })], 'HELP');
check(!c2.passed, `HELP poing loin de la paume : « 2 Mains » refusé (${Math.round(c2.value * 100)} %)`);

console.log('\n' + '='.repeat(60));
console.log(`Résultats Tests Deux Mains : ${passed} réussis, ${failed} échoués sur ${passed + failed}.`);
console.log('='.repeat(60));
if (failed > 0) process.exit(1);
