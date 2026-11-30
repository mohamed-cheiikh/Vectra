/**
 * Banc de latence (rapport) : distribution des temps d'inférence des modèles DÉPLOYÉS,
 * et des évaluateurs complets (alphabet + règles, mot + 5 paramètres), en JavaScript pur (1 cœur).
 * Usage : node tests/bench_latency.mjs  → écrit ../../docs/report/latency_metrics.json
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { performance } from 'perf_hooks';
import { AlphabetClassifier } from '../src/recognition/classifier.js';
import { SequenceClassifier } from '../src/recognition/sequence_classifier.js';
import { evaluateAlphabetSign } from '../src/recognition/alphabet_evaluator.js';
import { evaluateSign } from '../src/recognition/sign_evaluator.js';
import { normalizeLandmarks } from '../src/utils/normalize.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(fs.readFileSync(path.resolve(dir, p), 'utf-8'));

const alpha = new AlphabetClassifier();
alpha.modelData = load('../public/models/alphabet_weights.json');
alpha.isLoaded = true;
const seq = new SequenceClassifier();
seq.modelData = load('../public/models/sequence_model_weights.json');
seq.weights = seq.modelData;
seq.isLoaded = true;

function hand(jitter = 0.01) {
  const pts = [];
  for (let i = 0; i < 21; i++) {
    pts.push({ x: 0.5 + 0.04 * Math.cos(i) + (Math.random() - 0.5) * jitter, y: 0.6 - 0.012 * i + (Math.random() - 0.5) * jitter, z: 0 });
  }
  return pts;
}
const body = { scale: 0.2, chin: { x: 0.5, y: 0.35 }, mouth: { x: 0.5, y: 0.32 }, forehead: { x: 0.5, y: 0.2 }, sternum: { x: 0.5, y: 0.65 } };

function bench(fn, n = 1000) {
  for (let i = 0; i < 50; i++) fn(); // échauffement
  const t = [];
  for (let i = 0; i < n; i++) { const a = performance.now(); fn(); t.push(performance.now() - a); }
  t.sort((x, y) => x - y);
  const q = (p) => t[Math.min(t.length - 1, Math.floor(p * t.length))];
  return { n, median: q(0.5), p95: q(0.95), p99: q(0.99), mean: t.reduce((s, v) => s + v, 0) / t.length,
           samples: t.filter((_, i) => i % 5 === 0).map(v => Number(v.toFixed(4))) };
}

const res = {};
res.alphabet_mlp = bench(() => alpha.predict(normalizeLandmarks(hand(), 640, 480)));
res.alphabet_full = bench(() => evaluateAlphabetSign({ landmarks: hand(), targetLetter: 'M', classifier: alpha }));
const frames = Array.from({ length: 40 }, (_, i) => ({ timestamp: i * 33, hands: [hand()], body }));
let seqOk = true;
try { seq.predict(frames); } catch (e) { seqOk = false; console.warn('Séquentiel non mesuré :', e.message); }
if (seqOk) res.sequence_model = bench(() => seq.predict(frames), 500);
res.word_full = bench(() => evaluateSign({ hands: [hand(), hand()], body, rawClassifierPred: null, sequencePred: null }, 'HELP', null, false));

const out = path.resolve(dir, '../../../docs/report/latency_metrics.json');
fs.writeFileSync(out, JSON.stringify(res));
for (const [k, v] of Object.entries(res)) console.log(k.padEnd(16), `médiane ${v.median.toFixed(3)} ms · P95 ${v.p95.toFixed(3)} ms · P99 ${v.p99.toFixed(3)} ms`);
console.log('→', out);
