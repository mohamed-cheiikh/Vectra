/**
 * Tests for signs_catalog.json — verifies all 26 vocabulary words have
 * complete pedagogical data: common_mistakes, non_manual_reminder, tutor_tips.
 * Run: node tests/test_catalog.mjs   (from src/frontend/)
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dir = dirname(fileURLToPath(import.meta.url));
const catalogPath = join(__dir, '../public/data/signs_catalog.json');
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));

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

const VOCAB_WORDS = [
  'HELLO', 'THANK_YOU', 'PLEASE', 'HELP', 'SORRY',
  'NAME', 'WATER', 'YES', 'I_LOVE_YOU', 'HOME',
  'FAMILY', 'MORE', 'FRIEND', 'SCHOOL',
  'EAT', 'DRINK', 'GOOD', 'BAD', 'WORK',
  'PLAY', 'HOT', 'COLD', 'LOVE', 'BOOK',
  'NO', 'FINISH'
];

// ── 1. All 26 vocabulary words present ───────────────────────────────────────
console.log('\n1. All 26 vocabulary words in catalog');
for (const word of VOCAB_WORDS) {
  assert(word in catalog, `${word} present in catalog`);
}

// ── 2. Required pedagogical fields present ────────────────────────────────────
console.log('\n2. Pedagogical fields: common_mistakes, non_manual_reminder, tutor_tips');
for (const word of VOCAB_WORDS) {
  const entry = catalog[word];
  if (!entry) continue;
  assert(Array.isArray(entry.common_mistakes) && entry.common_mistakes.length > 0, `${word} has common_mistakes`);
  assert(typeof entry.non_manual_reminder === 'string' && entry.non_manual_reminder.length > 0, `${word} has non_manual_reminder`);
  assert(Array.isArray(entry.tutor_tips) && entry.tutor_tips.length > 0, `${word} has tutor_tips`);
}

// ── 3. Structural fields: handshape, location, movement ──────────────────────
console.log('\n3. Structural fields: handshape, location, movement');
for (const word of VOCAB_WORDS) {
  const entry = catalog[word];
  if (!entry) continue;
  assert(typeof entry.handshape === 'object' && entry.handshape !== null, `${word} has handshape object`);
  assert(typeof entry.location === 'string', `${word} has location string`);
  assert(typeof entry.movement === 'string', `${word} has movement string`);
}

// ── 4. Validation source is cited ────────────────────────────────────────────
console.log('\n4. Validation source cited (ASL-LEX or Lifeprint)');
for (const word of VOCAB_WORDS) {
  const src = catalog[word]?.validation?.source || '';
  assert(src.includes('ASL-LEX') || src.includes('Lifeprint'), `${word} cites recognised source`);
}

// ── 5. Catalog total count ────────────────────────────────────────────────────
console.log('\n5. Catalog count');
assert(Object.keys(catalog).length >= 53, `Catalog has >= 53 entries (got ${Object.keys(catalog).length})`);
assert(Object.keys(catalog).length >= VOCAB_WORDS.length + 26, `Catalog covers alphabet + vocab (>= 52 entries)`);

// ── Résumé ────────────────────────────────────────────────────────────────────
console.log(`\n${'='.repeat(60)}`);
console.log(`Résultats Tests Catalog (${VOCAB_WORDS.length} mots) : ${passed} réussis, ${failed} échoués sur ${passed + failed}.`);
console.log('='.repeat(60));
if (failed > 0) process.exit(1);
