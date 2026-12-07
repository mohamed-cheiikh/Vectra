/**
 * SignCoach MR — Moteur d'Inférence Léger pour l'Alphabet Fixe (Phase 3)
 * Exécute le forward-pass du MLP (42 -> 20 -> 10 -> 24) en JavaScript pur (< 0.1 ms).
 * Intègre un vote majoritaire sur fenêtre glissante et un filtre de calibration de confiance.
 */

export class AlphabetClassifier {
  constructor(weightsUrl = './models/alphabet_weights.json') {
    this.weightsUrl = weightsUrl;
    this.modelData = null;
    this.isLoaded = false;
    // Lissage temporel (vote majoritaire sur les 5 dernières frames)
    this.historyWindow = [];
    this.windowSize = 5;
    this.confidenceThreshold = 0.50;
  }

  async load() {
    try {
      const response = await fetch(this.weightsUrl);
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status} en chargeant ${this.weightsUrl}`);
      }
      this.modelData = await response.json();
      this.isLoaded = true;
      console.log(`[Classifier] Modèle MLP chargé avec succès (${this.modelData.classes.length} classes).`);
      return true;
    } catch (err) {
      console.error("[Classifier] Échec du chargement du modèle MLP :", err);
      return false;
    }
  }

  /**
   * Forward pass vectoriel pur en JavaScript.
   * @param {Array<number>} input42 - Vecteur de 42 coordonnées normalisées [-1, 1].
   * @returns {Object} { predictedClass, confidence, isConfident, latencyMs, probabilities }
   */
  predict(input42) {
    if (!this.isLoaded || !this.modelData) {
      return { predictedClass: 'N/A', confidence: 0, isConfident: false, latencyMs: 0 };
    }

    if (input42.length !== 42) {
      console.warn(`[Classifier] Dimension attendue 42, reçue ${input42.length}`);
      return { predictedClass: 'N/A', confidence: 0, isConfident: false, latencyMs: 0 };
    }

    const t0 = performance.now();
    const layers = this.modelData.layers;
    let currentVec = input42;

    // 1. Propagation avant à travers les couches cachées (Dense + ReLU)
    for (let l = 0; l < layers.length - 1; l++) {
      const layer = layers[l];
      const outDim = layer.biases.length;
      const inDim = currentVec.length;
      const nextVec = new Array(outDim);
      for (let j = 0; j < outDim; j++) {
        let sum = layer.biases[j];
        for (let i = 0; i < inDim; i++) {
          sum += currentVec[i] * layer.weights[i][j];
        }
        nextVec[j] = Math.max(0, sum); // ReLU
      }
      currentVec = nextVec;
    }

    // 2. Couche de Sortie (Logits)
    const outLayer = layers[layers.length - 1];
    const numClasses = this.modelData.classes.length;
    const logits = new Array(numClasses);
    let maxLogit = -Infinity;
    const inDim = currentVec.length;

    for (let j = 0; j < numClasses; j++) {
      let sum = outLayer.biases[j];
      for (let i = 0; i < inDim; i++) {
        sum += currentVec[i] * outLayer.weights[i][j];
      }
      logits[j] = sum;
      if (sum > maxLogit) maxLogit = sum;
    }

    // 4. Softmax numériquement stable
    let expSum = 0;
    const exps = new Array(numClasses);
    for (let j = 0; j < numClasses; j++) {
      exps[j] = Math.exp(logits[j] - maxLogit);
      expSum += exps[j];
    }

    let bestIdx = 0;
    let bestProb = 0;
    const probabilities = {};

    for (let j = 0; j < numClasses; j++) {
      const prob = exps[j] / expSum;
      const cls = this.modelData.classes[j];
      probabilities[cls] = Number(prob.toFixed(4));
      if (prob > bestProb) {
        bestProb = prob;
        bestIdx = j;
      }
    }

    const rawClass = this.modelData.classes[bestIdx];
    const latencyMs = Number((performance.now() - t0).toFixed(2));

    // 5. Lissage temporel (Vote Majoritaire)
    this.historyWindow.push(bestProb >= this.confidenceThreshold ? rawClass : 'UNCERTAIN');
    if (this.historyWindow.length > this.windowSize) {
      this.historyWindow.shift();
    }

    const smoothedClass = this.getMajorityVote();

    return {
      rawClass,
      predictedClass: smoothedClass,
      confidence: Number(bestProb.toFixed(4)),
      isConfident: bestProb >= this.confidenceThreshold,
      latencyMs,
      probabilities
    };
  }

  getMajorityVote() {
    if (this.historyWindow.length === 0) return 'N/A';
    const counts = {};
    for (const cls of this.historyWindow) {
      counts[cls] = (counts[cls] || 0) + 1;
    }
    let topClass = 'N/A';
    let maxCount = 0;
    for (const [cls, count] of Object.entries(counts)) {
      if (count > maxCount) {
        maxCount = count;
        topClass = cls;
      }
    }
    return topClass;
  }

  resetHistory() {
    this.historyWindow = [];
  }
}
