/**
 * Tests for SIGN_SPECIFICATIONS — verifies all 24 vocabulary entries
 * including the 10 new words added in v3.2.
 * Run: node tests/test_sign_specs.mjs   (from src/frontend/)
 */

// Minimal browser stubs for Node.js
const store = {};
global.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = v; },
  removeItem: (k) => { delete store[k]; },
};

import { SIGN_SPECIFICATIONS } from '../src/recognition/sign_specifications.js';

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

const REQUIRED_SHAPE = {
  id: 'string',
  label: 'string',
  handshape: 'object',
  location: 'object',
  movement: 'object',
  sources: 'string',
  tutorTips: 'object',
};

function validateEntry(word) {
  const spec = SIGN_SPECIFICATIONS[word];
  if (!spec) return false;
  for (const [key, type] of Object.entries(REQUIRED_SHAPE)) {
    if (typeof spec[key] !== type) return false;
  }
  return true;
}

// ── Original 14 vocabulary words ──────────────────────────────────────────────
console.log('\n1. Original vocabulary words (14 entries)');
const ORIGINAL_WORDS = ['HELLO', 'THANK_YOU', 'PLEASE', 'HELP', 'SORRY',
  'NAME', 'WATER', 'YES', 'I_LOVE_YOU', 'HOME', 'FAMILY', 'MORE', 'FRIEND', 'SCHOOL'];
for (const word of ORIGINAL_WORDS) {
  assert(validateEntry(word), `${word} has all required fields`);
}

// ── 10 new vocabulary words (v3.2) ────────────────────────────────────────────
console.log('\n2. New vocabulary words (10 entries added in v3.2)');
const NEW_WORDS = ['EAT', 'DRINK', 'GOOD', 'BAD', 'WORK', 'PLAY', 'HOT', 'COLD', 'LOVE', 'BOOK'];
for (const word of NEW_WORDS) {
  assert(validateEntry(word), `${word} has all required fields`);
}

// ── 2 surfaced words (v3.2.1) ─────────────────────────────────────────────────
console.log('\n2b. Surfaced existing YAML entries (NO, FINISH)');
const SURFACED_WORDS = ['NO', 'FINISH'];
for (const word of SURFACED_WORDS) {
  assert(validateEntry(word), `${word} has all required fields`);
}

// ── sources field on all entries ──────────────────────────────────────────────
console.log('\n3. All 26 entries cite ASL-LEX or Lifeprint sources');
for (const word of [...ORIGINAL_WORDS, ...NEW_WORDS, ...SURFACED_WORDS]) {
  const src = SIGN_SPECIFICATIONS[word]?.sources || '';
  assert(
    src.includes('ASL-LEX') || src.includes('Lifeprint'),
    `${word} cites a recognised source`
  );
}

// ── Spot-check phonological values ───────────────────────────────────────────
console.log('\n4. Phonological spot-checks for all 26 words');
assert(SIGN_SPECIFICATIONS['EAT'].location.targetAnchor === 'mouth', 'EAT targets mouth');
assert(SIGN_SPECIFICATIONS['DRINK'].location.targetAnchor === 'mouth', 'DRINK targets mouth');
assert(SIGN_SPECIFICATIONS['GOOD'].location.targetAnchor === 'chin', 'GOOD starts at chin');
assert(SIGN_SPECIFICATIONS['LOVE'].twoHands.required === true, 'LOVE requires two hands');
assert(SIGN_SPECIFICATIONS['WORK'].twoHands.required === true, 'WORK requires two hands');
assert(SIGN_SPECIFICATIONS['COLD'].twoHands.required === true, 'COLD requires two hands');
assert(SIGN_SPECIFICATIONS['BOOK'].twoHands.required === true, 'BOOK requires two hands');
assert(SIGN_SPECIFICATIONS['PLAY'].twoHands.required === false, 'PLAY is unimanual');
assert(SIGN_SPECIFICATIONS['HOT'].location.targetAnchor === 'mouth', 'HOT starts at mouth');
assert(SIGN_SPECIFICATIONS['NO'].twoHands.required === false, 'NO is unimanual');
assert(SIGN_SPECIFICATIONS['FINISH'].twoHands.required === true, 'FINISH requires two hands');

// ── mirrorLandmarks ───────────────────────────────────────────────────────────
console.log('\n5. mirrorLandmarks flips X around 0.5');
import { mirrorLandmarks } from '../src/recognition/sign_evaluator.js';
const lms = [{ x: 0.2, y: 0.4, z: 0.0 }, { x: 0.8, y: 0.6, z: 0.0 }];
const mirrored = mirrorLandmarks(lms);
assert(Math.abs(mirrored[0].x - 0.8) < 0.001, 'x=0.2 flips to 0.8');
assert(Math.abs(mirrored[1].x - 0.2) < 0.001, 'x=0.8 flips to 0.2');
assert(mirrored[0].y === 0.4, 'y unchanged by mirror');
assert(mirrored[0].z === 0.0, 'z unchanged by mirror');

// ── Résumé ────────────────────────────────────────────────────────────────────
console.log(`\n${'='.repeat(60)}`);
console.log(`Résultats Tests Sign Specs (26 mots) : ${passed} réussis, ${failed} échoués sur ${passed + failed}.`);
console.log('='.repeat(60));
if (failed > 0) process.exit(1);
