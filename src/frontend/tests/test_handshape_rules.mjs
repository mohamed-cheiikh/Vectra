/**
 * Tests des règles anatomiques après le classifieur (handshape_geometry.js + alphabet_evaluator.js) :
 *  - M / N / T distingués par la position du pouce (même si le MLP se trompe ou dit « oui » à tort)
 *  - P / K distingués par l'orientation (P = forme K pointée vers le bas)
 *  - pas de faux « pouce incorrect » pour A, P, K
 * Mains synthétiques construites dans l'espace image (y vers le bas), main droite paume face caméra.
 */
import { evaluateAlphabetSign } from '../src/recognition/alphabet_evaluator.js';
import { handFrameFeatures, classifyFistThumb } from '../src/recognition/handshape_geometry.js';

let passed = 0, failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  [PASS] ${label}`); }
  else { failed++; console.log(`  [FAIL] ${label}`); }
}

const W = 480, H = 480; // pixels carrés pour simplifier la géométrie

/** Doigt : MCP + 3 segments. extended = droit vers le haut ; folded = replié vers la paume (vers la caméra). */
function finger(mcp, state) {
  const [x, y] = mcp;
  if (state === 'ext') {
    return [[x, y, 0], [x, y - 0.06, 0], [x, y - 0.10, 0], [x, y - 0.14, 0]];
  }
  return [[x, y, 0], [x, y - 0.045, -0.02], [x, y - 0.02, -0.05], [x, y + 0.01, -0.05]];
}

/**
 * @param {object} o  fingers: {index, middle, ring, pinky} = 'ext'|'fold' ; thumbTip: [x,y,z] ; rotate: degrés
 */
function makeHand({ fingers, thumbTip, rotate = 0 }) {
  const wrist = [0.50, 0.80, 0];
  const mcps = { index: [0.44, 0.60], middle: [0.48, 0.585], ring: [0.52, 0.59], pinky: [0.56, 0.61] };
  const pts = [wrist,
    [0.45, 0.76, 0], [0.42, 0.70, -0.01], [0.41, 0.65, -0.02], thumbTip,
    ...finger(mcps.index, fingers.index), ...finger(mcps.middle, fingers.middle),
    ...finger(mcps.ring, fingers.ring), ...finger(mcps.pinky, fingers.pinky)];
  const a = (rotate * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y, z]) => {
    const dx = x - wrist[0], dy = y - wrist[1];
    return { x: wrist[0] + dx * c - dy * s, y: wrist[1] + dx * s + dy * c, z };
  });
}

const fakeMLP = (cls, conf = 0.8) => ({
  predict: () => ({ predictedClass: cls, confidence: conf, probabilities: { [cls]: conf } }),
});
const FIST = { index: 'fold', middle: 'fold', ring: 'fold', pinky: 'fold' };
// Bout du pouce glissé sous les doigts (z > 0 : derrière les phalanges) à différentes positions
const THUMB = {
  T: [0.465, 0.58, 0.03],   // entre index et majeur
  N: [0.50, 0.58, 0.03],    // entre majeur et annulaire
  M: [0.545, 0.585, 0.03],  // entre annulaire et auriculaire
  A: [0.40, 0.58, 0.0],     // contre le côté de l'index, à l'extérieur
};
const run = (target, hand, mlp) =>
  evaluateAlphabetSign({ landmarks: hand, targetLetter: target, classifier: mlp, canvasWidth: W, canvasHeight: H });

console.log('\n=== Géométrie du pouce (poing fermé) ===');
for (const L of ['T', 'N', 'M', 'A']) {
  const f = handFrameFeatures(makeHand({ fingers: FIST, thumbTip: THUMB[L] }), W, H);
  const cls = classifyFistThumb(f);
  check(cls.letter === L, `pouce en position ${L} -> classé ${cls.letter} (t=${f.t.toFixed(2)})`);
}

console.log('\n=== M / N / T ===');
let r = run('M', makeHand({ fingers: FIST, thumbTip: THUMB.M }), fakeMLP('N', 0.7));
check(r.status === 'validated', 'M correct validé même si le MLP hésite (prédit N)');
r = run('M', makeHand({ fingers: FIST, thumbTip: THUMB.N }), fakeMLP('M', 0.95));
check(r.status !== 'validated', 'N présenté pour M : REFUSÉ même si le MLP dit M');
check(/annulaire et l'auriculaire/.test(r.primaryHint), `conseil pour M : "${r.primaryHint}"`);
r = run('N', makeHand({ fingers: FIST, thumbTip: THUMB.N }), fakeMLP('N', 0.9));
check(r.status === 'validated', 'N correct validé');
r = run('N', makeHand({ fingers: FIST, thumbTip: THUMB.M }), fakeMLP('N', 0.9));
check(r.status !== 'validated', 'M présenté pour N : REFUSÉ');
r = run('T', makeHand({ fingers: FIST, thumbTip: THUMB.T }), fakeMLP('S', 0.7));
check(r.status === 'validated', 'T correct validé (MLP prédit S)');

console.log('\n=== A et pouce ===');
r = run('A', makeHand({ fingers: FIST, thumbTip: THUMB.A }), fakeMLP('A', 0.9));
check(r.status === 'validated', 'A correct validé');
check(r.fingerMatches.thumb === true, 'A : le pouce sur le côté n\'est pas marqué en erreur');
r = run('A', makeHand({ fingers: FIST, thumbTip: THUMB.M }), fakeMLP('A', 0.9));
check(r.status !== 'validated', 'A avec pouce glissé sous les doigts : REFUSÉ');

console.log('\n=== P / K (orientation) ===');
const K_SHAPE = { index: 'ext', middle: 'ext', ring: 'fold', pinky: 'fold' };
const K_THUMB = [0.465, 0.55, -0.02];
r = run('P', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 180 }), fakeMLP('K', 0.8));
check(r.status === 'validated', 'P correct (forme K pointée vers le bas) validé même si le MLP dit K');
check(r.fingerMatches.thumb === true, 'P : pouce contre le majeur non marqué en erreur');
r = run('P', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 150 }), fakeMLP('P', 0.8));
check(r.status === 'validated', 'P incliné (150°) validé');
r = run('K', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 0 }), fakeMLP('K', 0.8));
check(r.status === 'validated', 'K vers le haut validé');
r = run('K', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 180 }), fakeMLP('K', 0.9));
check(r.status !== 'validated', 'K pointé vers le bas (= P) : REFUSÉ pour K');
check(/vers le haut/.test(r.primaryHint), `conseil pour K : "${r.primaryHint}"`);

r = run('P', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 180 }), fakeMLP('V', 0.6));
check(r.status === 'validated', 'P correct validé même si le MLP prédit une lettre sans rapport (V)');
r = run('P', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 120 }), fakeMLP('D', 0.5));
check(r.status === 'validated', 'P incliné vers le bas (120°) validé');
r = run('P', makeHand({ fingers: K_SHAPE, thumbTip: [0.53, 0.66, -0.03], rotate: 180 }), fakeMLP('V', 0.6));
check(r.status !== 'validated', "V pointé vers le bas (pouce sur l'annulaire, loin du majeur) : pas pris pour P");
r = run('P', makeHand({ fingers: K_SHAPE, thumbTip: K_THUMB, rotate: 0 }), fakeMLP('P', 0.9));
check(r.status !== 'validated', 'P fait vers le haut (= K) : REFUSÉ pour P');

console.log('\n' + '='.repeat(60));
console.log(`Résultats Tests Règles Anatomiques : ${passed} réussis, ${failed} échoués sur ${passed + failed}.`);
console.log('='.repeat(60));
if (failed > 0) process.exit(1);
