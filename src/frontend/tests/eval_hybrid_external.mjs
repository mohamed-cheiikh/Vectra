/**
 * Évalue le pipeline hybride JS réel (MLP + Règles Anatomiques) sur data/external/asl_recognition_keypoint.csv
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AlphabetClassifier } from '../src/recognition/classifier.js';
import { evaluateAlphabetSign } from '../src/recognition/alphabet_evaluator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');
const weightsPath = path.join(rootDir, 'models', 'alphabet_weights.json');
const csvPath = path.join(rootDir, 'data', 'external', 'asl_recognition_keypoint.csv');

const classifier = new AlphabetClassifier();
classifier.modelData = JSON.parse(fs.readFileSync(weightsPath, 'utf8'));
classifier.isLoaded = true;
const classes = classifier.modelData.classes;

function runEval(mirrorX = false) {
  const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/);
  let total = 0;
  let mlpCorrect = 0;
  let hybridAccepted = 0; // evaluateAlphabetSign avec targetLetter === vraie lettre -> status === 'matched'

  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split(',').map((s) => s.trim()).filter((s) => s !== '');
    const idx = parseInt(cols[0], 10);
    if (Number.isNaN(idx) || idx < 0 || idx >= classes.length || cols.length < 43) continue;

    const target = classes[idx];
    const landmarks = [];
    for (let i = 0; i < 21; i++) {
      const x = parseFloat(cols[1 + i * 2]);
      const y = parseFloat(cols[2 + i * 2]);
      landmarks.push({
        x: 0.5 + (mirrorX ? -x : x) * 0.25,
        y: 0.5 + y * 0.25,
        z: 0,
      });
    }

    classifier.historyWindow = [];
    const res = evaluateAlphabetSign({
      landmarks,
      targetLetter: target,
      classifier,
      canvasWidth: 480,
      canvasHeight: 480,
    });

    total++;
    if (res.predictedClass === target) mlpCorrect++;
    if (res.status === 'validated') hybridAccepted++;
  }

  console.log(`\n=== Pipeline Hybride JS (mirrorX=${mirrorX}) ===`);
  console.log(`Échantillons : ${total}`);
  console.log(`MLP brut correct : ${mlpCorrect}/${total} (${((mlpCorrect / total) * 100).toFixed(2)}%)`);
  console.log(`Hybride (MLP + Règles) validé : ${hybridAccepted}/${total} (${((hybridAccepted / total) * 100).toFixed(2)}%)`);
}

runEval(false);
runEval(true);
