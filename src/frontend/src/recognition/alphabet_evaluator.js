/**
 * SignCoach MR — Évaluateur Dédié et Rigoureux de l'Alphabet Dactylologique (A-Z)
 * 
 * SÉPARATION STRICTE ALPHABET vs VOCABULAIRE :
 * Ce module gère EXCLUSIVEMENT les 26 lettres de l'alphabet statique.
 * Aucun signe de vocabulaire (aucun check corporel/menton/mouvement) ne passe par ici.
 * 
 * Règles de validation étanches :
 * 1. La lettre est VALIDÉE SI ET SEULEMENT SI :
 *    - Le modèle MLP entraîné prédit EXACTEMENT la lettre cible (predClass === targetLetter)
 *    - La confiance du modèle est >= 0.50
 *    - Les 4 doigts critiques (index, majeur, annulaire, auriculaire) correspondent STRICTEMENT
 *      à la configuration requise par EXPECTED_FINGER_STATES[targetLetter].
 * 2. Si l'utilisateur fait un autre geste (ex: 'V' ou 'B' au lieu de 'A') :
 *    - La validation est IMMÉDIATEMENT REFUSÉE (status: 'searching' ou 'in_progress').
 *    - Le score est strictement borné (< 0.40, jamais 95%).
 *    - Le tuteur explique l'erreur : "Vous formez 'V'. Pour 'A', fermez vos doigts en poing."
 */

import { EXPECTED_FINGER_STATES } from '../data/constants.js';
import { normalizeLandmarks } from '../utils/normalize.js';
import { extractFingerStates } from './sign_evaluator.js';

export function evaluateAlphabetSign({
  landmarks,
  targetLetter,
  classifier,
  canvasWidth = 640,
  canvasHeight = 480
}) {
  const letter = (targetLetter || 'A').toUpperCase();

  // 1. Absence de main
  if (!landmarks || landmarks.length !== 21) {
    return {
      status: 'no_hand',
      score: 0.0,
      predictedClass: '—',
      confidence: 0,
      fingerStates: null,
      fingerMatches: { thumb: false, index: false, middle: false, ring: false, pinky: false },
      primaryHint: `Placez votre main face à la caméra pour former la lettre ${letter}.`,
      tutorBadge: 'En attente de main...',
      checks: [],
      twoHands: { required: false, activeCount: 0, passed: true }
    };
  }

  // 2. Analyse physique géométrique des 5 doigts
  const fingerStates = extractFingerStates(landmarks);
  const extContinuous = fingerStates.continuous || {};
  const expectedFingers = EXPECTED_FINGER_STATES[letter] || {
    thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded'
  };

  const fingerMatches = {};
  const fingerScores = {};
  let weightedFingerSum = 0;
  let totalWeights = 0;

  const weights = {
    index: 0.27,
    middle: 0.27,
    ring: 0.23,
    pinky: 0.18,
    thumb: 0.05
  };

  // Comparaison par doigt
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const exp = expectedFingers[f]; // 'extended' | 'folded'
    const contVal = extContinuous[f] !== undefined ? extContinuous[f] : 0.0;

    let matchScore = 0.0;
    if (exp === 'extended') {
      matchScore = contVal;
      fingerMatches[f] = contVal >= 0.50;
    } else {
      matchScore = 1.0 - contVal;
      fingerMatches[f] = contVal < 0.50;
    }

    matchScore = Math.max(0.0, Math.min(1.0, matchScore));
    fingerScores[f] = matchScore;
    weightedFingerSum += matchScore * weights[f];
    totalWeights += weights[f];
  }

  // Pouce (avec tolérance anatomique selon les lettres)
  const expThumb = expectedFingers.thumb;
  const contThumb = extContinuous.thumb !== undefined ? extContinuous.thumb : 0.0;
  let thumbScore = 0.0;
  if (expThumb === 'extended') {
    thumbScore = contThumb >= 0.40 ? 1.0 : contThumb / 0.40;
    fingerMatches.thumb = contThumb >= 0.40;
  } else {
    thumbScore = contThumb <= 0.65 ? 1.0 : Math.max(0.20, 1.0 - (contThumb - 0.65) / 0.35);
    fingerMatches.thumb = contThumb <= 0.65;
  }
  fingerScores.thumb = Math.max(0.0, Math.min(1.0, thumbScore));
  weightedFingerSum += fingerScores.thumb * weights.thumb;
  totalWeights += weights.thumb;

  const fingerConformity = totalWeights > 0 ? (weightedFingerSum / totalWeights) : 0.0;
  const allPrimaryMatch = fingerMatches.index && fingerMatches.middle && fingerMatches.ring && fingerMatches.pinky;

  // 3. Prédiction du Classifieur Réseau de Neurones MLP
  let predictedClass = '—';
  let confidence = 0.0;
  let targetProb = 0.0;
  let isMLPConfident = false;

  if (classifier) {
    const normalized = normalizeLandmarks(landmarks, canvasWidth, canvasHeight);
    if (normalized) {
      const pred = classifier.predict(normalized);
      if (pred) {
        predictedClass = pred.predictedClass || '—';
        confidence = pred.confidence || 0.0;
        if (pred.probabilities) {
          targetProb = pred.probabilities[letter] || 0.0;
        }
        isMLPConfident = (predictedClass === letter && confidence >= 0.55);
      }
    }
  }

  // 4. Décision de Validation Étanche
  const isMatch = isMLPConfident && allPrimaryMatch && fingerConformity >= 0.72;

  let finalScore = 0.0;
  let status = 'searching';
  let tutorBadge = '';
  let primaryHint = '';

  if (isMatch) {
    status = 'validated';
    // Score élevé continu entre 0.82 et 1.0
    finalScore = Number(Math.max(0.82, Math.min(1.0, 0.45 * targetProb + 0.55 * fingerConformity)).toFixed(3));
    tutorBadge = 'Lettre Validée !';
    primaryHint = `Parfait ! La configuration pour la lettre '${letter}' est exacte et conforme.`;
  } else {
    // ÉCHEC : le score est strictement plafonné et ne peut JAMAIS atteindre 95%
    if (predictedClass === letter) {
      // Le MLP hésite ou un doigt est mal placé
      status = 'in_progress';
      finalScore = Number(Math.min(0.60, 0.40 * targetProb + 0.60 * fingerConformity).toFixed(3));
      tutorBadge = 'Ajustez vos doigts';
    } else {
      // L'utilisateur fait une tout autre lettre ou un mauvais geste
      status = 'searching';
      finalScore = Number(Math.min(0.38, (targetProb * 0.5 + fingerConformity * 0.5) * 0.5).toFixed(3));
      tutorBadge = predictedClass !== '—' && predictedClass !== 'UNCERTAIN'
        ? `Lettre '${predictedClass}' détectée`
        : 'Geste non reconnu';
    }

    // Conseils correctifs ciblés : nommer le doigt qui pose problème
    const failedPrimary = ['index', 'middle', 'ring', 'pinky'].filter(f => !fingerMatches[f]);
    let fingerDirective = '';
    if (failedPrimary.length > 0) {
      const directives = failedPrimary.map(f => {
        const action = expectedFingers[f] === 'extended' ? 'tendez' : 'repliez';
        const name = f === 'index' ? "l'index" : f === 'middle' ? 'le majeur' : f === 'ring' ? "l'annulaire" : "l'auriculaire";
        return `${action} ${name}`;
      });
      fingerDirective = directives.join(', ');
    }

    if (predictedClass !== '—' && predictedClass !== 'UNCERTAIN' && predictedClass !== letter) {
      primaryHint = fingerDirective
        ? `Vous formez '${predictedClass}'. Pour '${letter}' : ${fingerDirective}.`
        : `Vous formez la lettre '${predictedClass}'. Ajustez votre main pour la lettre '${letter}'.`;
    } else if (fingerDirective) {
      primaryHint = `Pour la lettre '${letter}' : ${fingerDirective}.`;
    } else {
      primaryHint = `Ajustez la posture de votre main pour reproduire la lettre '${letter}'.`;
    }
  }

  // Checks pour le HUD
  const checks = [
    {
      id: 'alphabet_mlp',
      label: `Modèle IA Alphabet (${letter})`,
      category: 'ai',
      value: Number(targetProb.toFixed(3)),
      threshold: 0.55,
      passed: isMLPConfident,
      weight: 45,
      hint: isMLPConfident
        ? `Lettre '${letter}' reconnue par le réseau neuronal.`
        : `Le modèle détecte actuellement '${predictedClass}'. Formez la lettre '${letter}'.`,
      isMandatory: true
    },
    {
      id: 'finger_alignment',
      label: 'Alignement des doigts (A-Z)',
      category: 'fingers',
      value: Number(fingerConformity.toFixed(3)),
      threshold: 0.72,
      passed: allPrimaryMatch,
      weight: 55,
      hint: allPrimaryMatch
        ? 'Alignement des 4 doigts conforme.'
        : `Ajustez vos doigts : ${primaryHint}`,
      isMandatory: true
    }
  ];

  return {
    status,
    score: finalScore,
    predictedClass,
    confidence: Number((confidence * 100).toFixed(0)),
    fingerStates: fingerStates,
    fingerMatches,
    primaryHint,
    tutorBadge,
    checks,
    twoHands: { required: false, activeCount: 1, passed: true }
  };
}
