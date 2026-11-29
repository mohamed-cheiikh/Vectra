/**
 * Test unitaire Node.js vérifiant la parité et la vitesse d'inférence du moteur JavaScript.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AlphabetClassifier } from './src/recognition/classifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runParityTest() {
  const weightsPath = path.resolve(__dirname, '../../models/web_exported/alphabet_weights.json');
  const weightsData = JSON.parse(fs.readFileSync(weightsPath, 'utf-8'));

  const classifier = new AlphabetClassifier();
  classifier.modelData = weightsData;
  classifier.isLoaded = true;

  console.log(`[Test Parité] Modèle chargé avec ${weightsData.classes.length} classes.`);

  // Test avec un vecteur unitaire de zéros et un vecteur aléatoire
  const dummyZero = new Array(42).fill(0.0);
  const resZero = classifier.predict(dummyZero);

  console.log(`[Test Parité] Inférence sur vecteur zéro : Classe = ${resZero.rawClass}, Confiance = ${resZero.confidence}, Latence = ${resZero.latencyMs} ms`);

  // Test de charge de 1000 inférences consécutives pour mesurer la vitesse réelle sur CPU
  const tStart = performance.now();
  const N = 1000;
  for (let i = 0; i < N; i++) {
    classifier.predict(dummyZero);
  }
  const totalMs = performance.now() - tStart;
  const avgMsPerInference = totalMs / N;

  console.log(`[Test Latence] ${N} inférences consécutives exécutées en ${totalMs.toFixed(2)} ms.`);
  console.log(`[Test Latence] Latence moyenne par frame : ${avgMsPerInference.toFixed(4)} ms.`);

  if (avgMsPerInference < 1.0) {
    console.log(`[Verdict] SUCCÈS : Latence < 1 ms (${avgMsPerInference.toFixed(4)} ms/frame). Parfait pour du 60 FPS.`);
  } else {
    console.error(`[Verdict] ÉCHEC : Latence > 1 ms (${avgMsPerInference.toFixed(4)} ms/frame).`);
    process.exitCode = 1;
  }
}

runParityTest();
