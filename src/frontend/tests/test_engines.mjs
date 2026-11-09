/**
 * Tests for SRS, Gamification, Progress engines
 * Run: node tests/test_engines.mjs
 */

// Mock localStorage for Node.js
const store = {};
global.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = v; },
  removeItem: (k) => { delete store[k]; },
};

import { SRS } from '../src/engine/srs.js';
import { Gamification } from '../src/engine/gamification.js';
import { Progress } from '../src/engine/progress.js';

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  [PASS] ${label}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${label}`);
    failed++;
  }
}

// ── SRS Tests ──────────────────────────────────────────────────────────────
console.log('\n1. SRS — intervalle croît après bonne réponse');
SRS._store = null;
SRS.recordResult('A', 0.9); // quality=4, rep=1 → interval=1
const s1 = SRS.getStats('A');
assert(s1.repetitions === 1 && s1.interval === 1, 'rep=1 → interval=1 (SM-2 premier)');

SRS.recordResult('A', 0.9); // rep=2 → interval=6
const s2 = SRS.getStats('A');
assert(s2.interval === 6, 'rep=2 → interval=6 (SM-2 second)');

SRS.recordResult('A', 0.9); // rep=3 → interval=6*easiness
const s3 = SRS.getStats('A');
assert(s3.interval >= 12, `rep=3 → interval=${s3.interval} (>= 12 = 6*easiness)`);

console.log('\n2. SRS — reset sur mauvaise réponse');
SRS.recordResult('B', 0.3); // quality=1 → reset
const sB = SRS.getStats('B');
assert(sB.interval === 1, `intervalle reset à 1 après score 0.3 (got ${sB.interval})`);
assert(sB.repetitions === 0, 'repetitions reset à 0');

console.log('\n3. SRS — getToReview retourne les signes dus');
SRS._store = null;
SRS.recordResult('C', 0.9);
const stC = SRS.getStats('C');
// Force nextReview dans le passé
SRS._load().signs['C'].nextReview = Date.now() - 1000;
SRS.saveStore();
const due = SRS.getToReview();
assert(due.includes('C'), `C doit être dans la file (due: [${due}])`);

console.log('\n4. SRS — signe non échu absent de getToReview');
SRS._load().signs['C'].nextReview = Date.now() + 86400000;
SRS.saveStore();
const notDue = SRS.getToReview();
assert(!notDue.includes('C'), 'C ne doit pas être dans la file avant son échéance');

// ── Gamification Tests ─────────────────────────────────────────────────────
console.log('\n5. Gamification — addXP accumule et calcule le niveau');
SRS._store = null;
const r1 = Gamification.addXP(50);
assert(r1.total === 50, `50 XP total (got ${r1.total})`);
assert(r1.level === 1, `niveau 1 à 50 XP`);

const r2 = Gamification.addXP(60);
assert(r2.total === 110, `110 XP total (got ${r2.total})`);
assert(r2.level === 2, `niveau 2 à 110 XP (got ${r2.level})`);

console.log('\n6. Gamification — badge first_sign débloqué');
SRS._store = null;
const st = SRS.getStore();
st.signStats = { 'A': { attempts:1, successes:1, avgScore:0.9, paramScores:{} } };
SRS.saveStore();
const newB = Gamification.checkBadges({ 'A': { successes: 1, avgScore: 0.9, paramScores: {} } });
// Tiered badge system: first_sign unlocks as 'first_sign_1'
assert(newB.some(b => b.startsWith('first_sign')), `badge first_sign(_1) débloqué (got [${newB}])`);

console.log('\n7. Gamification — série quotidienne');
SRS._store = null;
const store2 = SRS.getStore();
store2.lastActivity = Date.now() - 86400000; // hier
store2.streak = 3;
SRS.saveStore();
Gamification.updateStreak();
const state = Gamification.getState();
assert(state.streak === 4, `série incrémentée à 4 (got ${state.streak})`);

// ── Progress Tests ──────────────────────────────────────────────────────────
console.log('\n8. Progress.update — debounce: ne compte qu\'une fois en 500ms');
SRS._store = null;
Progress._lastUpdateTime = 0;
const evalOk = { status: 'validated', score: 0.85, checks: [
  { param: 'handshape', value: 0.9, passed: true },
  { param: 'location', value: 0.8, passed: true }
]};
Progress.update('HELLO', evalOk);
Progress.update('HELLO', evalOk); // second call within 500ms — should be ignored
const stats = Progress.getSignStats('HELLO');
assert(stats.successes === 1, `debounce: 1 succès enregistré (got ${stats.successes})`);

console.log('\n9. Progress.update — paramScores mis à jour');
assert(stats.paramScores.handshape > 0, `paramScore handshape > 0 (got ${stats.paramScores.handshape})`);
assert(stats.paramScores.location > 0, `paramScore location > 0 (got ${stats.paramScores.location})`);

console.log('\n10. Progress.update — statut non-validated ignoré');
SRS._store = null;
Progress._lastUpdateTime = 0;
Progress.update('WATER', { status: 'searching', score: 0.3, checks: [] });
const statsW = Progress.getSignStats('WATER');
assert(statsW.successes === 0, `status=searching ignoré (got ${statsW.successes})`);

// ── Gamification.getBadgeProgress ──────────────────────────────────────────
console.log('\n11. Gamification.getBadgeProgress — retourne current et nextTier');
SRS._store = null;
const bpStats = { 'A': { attempts:3, successes:3, avgScore:0.9, paramScores:{} } };
const store3 = SRS.getStore();
store3.signStats = bpStats;
SRS.saveStore();
const progress = Gamification.getBadgeProgress(bpStats);
assert(Array.isArray(progress), 'getBadgeProgress retourne un tableau');
const fpEntry = progress.find(p => p.id === 'first_sign');
assert(fpEntry !== undefined, 'entry first_sign présente dans getBadgeProgress');
assert(fpEntry.current === 1, `first_sign.current === 1 (got ${fpEntry?.current})`);
assert(fpEntry.nextTier !== null, 'first_sign.nextTier non null (badge non totalement débloqué)');

console.log('\n12. Gamification.getBadgeProgress — full_vocab croît avec les mots pratiqués');
SRS._store = null;
const vocabStats = {};
['EAT','DRINK','GOOD'].forEach(w => { vocabStats[w] = { successes:1, avgScore:0.9, paramScores:{} }; });
const store4 = SRS.getStore();
store4.signStats = vocabStats;
SRS.saveStore();
const vp = Gamification.getBadgeProgress(vocabStats);
const fvEntry = vp.find(p => p.id === 'full_vocab');
assert(fvEntry !== undefined, 'entry full_vocab présente');
assert(fvEntry.current === 3, `full_vocab.current === 3 (got ${fvEntry?.current})`);

// ── Gamification.recordValidationTime / dailyValidations ──────────────────
console.log('\n13. Gamification — dailyValidations s\'incrémente chaque appel');
SRS._store = null;
Gamification.recordValidationTime();
Gamification.recordValidationTime();
const stateDaily = Gamification.getState();
assert(stateDaily.dailyValidations === 2, `dailyValidations === 2 (got ${stateDaily.dailyValidations})`);

console.log('\n14. Gamification — dailyValidations repart à 1 un autre jour');
SRS._store = null;
const storeD = SRS.getStore();
storeD.dailyCountDay = Math.floor(Date.now() / 86400000) - 1; // hier
storeD.dailyValidations = 5;
SRS.saveStore();
Gamification.recordValidationTime();
const stateReset = Gamification.getState();
assert(stateReset.dailyValidations === 1, `dailyValidations réinitialisé à 1 après changement de jour (got ${stateReset.dailyValidations})`);

// ── Progress.updateReceptive ───────────────────────────────────────────────
console.log('\n15. Progress.updateReceptive — met à jour signStats');
SRS._store = null;
Progress.updateReceptive('HELLO', true);
const receptiveStats = Progress.getSignStats('HELLO');
assert(receptiveStats.successes === 1, `successes === 1 après réponse correcte (got ${receptiveStats.successes})`);
assert(receptiveStats.avgScore > 0, `avgScore > 0 après réponse correcte (got ${receptiveStats.avgScore})`);

console.log('\n16. Progress.updateReceptive — mauvaise réponse: attempts+1, successes reste 0');
Progress.updateReceptive('HELLO', false);
const receptiveStats2 = Progress.getSignStats('HELLO');
assert(receptiveStats2.attempts === 2, `attempts === 2 (got ${receptiveStats2.attempts})`);
assert(receptiveStats2.successes === 1, `successes reste 1 après mauvaise réponse (got ${receptiveStats2.successes})`);

// ── Progress.updateMinimalPair ─────────────────────────────────────────────
console.log('\n17. Progress.updateMinimalPair — score >= 0.6 compte comme succès');
localStorage.removeItem('signcoach_progress_v1');
SRS._store = null;
Progress._lastUpdateTime = 0;
Progress.updateMinimalPair('HELLO', 0.9);
const mpStats = Progress.getSignStats('HELLO');
assert(mpStats.successes === 1, `successes === 1 après score 0.9 (got ${mpStats.successes})`);
assert(mpStats.avgScore > 0, `avgScore > 0 (got ${mpStats.avgScore})`);

console.log('\n18. Progress.updateMinimalPair — score < 0.6 compte tentative mais pas succès');
Progress.updateMinimalPair('HELLO', 0.3);
const mpStats2 = Progress.getSignStats('HELLO');
assert(mpStats2.attempts === 2, `attempts === 2 (got ${mpStats2.attempts})`);
assert(mpStats2.successes === 1, `successes reste 1 (got ${mpStats2.successes})`);

// ── Résumé ──────────────────────────────────────────────────────────────────
console.log(`\n${'='.repeat(60)}`);
console.log(`Résultats Tests Engines : ${passed} réussis, ${failed} échoués sur ${passed + failed}.`);
console.log('='.repeat(60));
if (failed > 0) process.exit(1);
