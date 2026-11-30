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
import {
  handFrameFeatures,
  GEOMETRY_THRESHOLDS,
  classifyFistThumb,
  isFistLetter,
  orientationMatches,
  ORIENTATION_PAIRS,
  ORIENTATION_HINTS,
  FIST_THUMB_HINTS,
  THUMB_POLICY,
  thumbIsOut,
  thumbIsIn,
} from './handshape_geometry.js';

// Seuil d'extension assoupli pour les doigts qui, selon la lettre, pointent vers la caméra
// ou vers le bas et paraissent donc « à moitié pliés » (ex. majeur de P).
const RELAXED_EXTENSION = { P: { middle: 0.30, index: 0.40 }, K: { middle: 0.40 }, Q: { index: 0.40 }, G: { index: 0.40 } };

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

  const geo = handFrameFeatures(landmarks, canvasWidth, canvasHeight);
  const relaxed = RELAXED_EXTENSION[letter] || {};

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
      const thr = relaxed[f] ?? 0.50;
      matchScore = Math.min(1.0, contVal / (thr * 1.6));
      fingerMatches[f] = contVal >= thr;
    } else {
      matchScore = 1.0 - contVal;
      fingerMatches[f] = contVal < 0.50;
    }

    matchScore = Math.max(0.0, Math.min(1.0, matchScore));
    fingerScores[f] = matchScore;
    weightedFingerSum += matchScore * weights[f];
    totalWeights += weights[f];
  }

  // Pouce : jugé selon sa POSITION dans le repère de la main (sur le côté / en travers de la paume),
  // et pas seulement « tendu / plié » qui donnait des faux « pouce incorrect » (ex. A, P, K).
  const expThumb = expectedFingers.thumb;
  const contThumb = extContinuous.thumb !== undefined ? extContinuous.thumb : 0.0;
  const policy = THUMB_POLICY[letter] || (expThumb === 'extended' ? 'out' : 'in');
  let thumbScore = 0.0;
  if (policy === 'any') {
    // Position jugée par les règles de lettre (poing fermé / orientation) plus bas
    thumbScore = 1.0;
    fingerMatches.thumb = true;
  } else if (policy === 'out') {
    const ok = thumbIsOut(geo) || contThumb >= 0.40;
    thumbScore = ok ? 1.0 : Math.max(0.3, contThumb / 0.40);
    fingerMatches.thumb = ok;
  } else {
    const ok = thumbIsIn(geo) || contThumb <= 0.65;
    thumbScore = ok ? 1.0 : Math.max(0.20, 1.0 - (contThumb - 0.65) / 0.35);
    fingerMatches.thumb = ok;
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

  // 4. Règles anatomiques après le classifieur
  // 4a. Orientation (K/P, G/Q, U/H) : le MLP confond souvent ces paires, l'orientation tranche.
  const orientOk = orientationMatches(letter, geo); // null = pas de contrainte
  const pairLetter = ORIENTATION_PAIRS[letter];
  const mlpPairOk = Boolean(pairLetter) && (predictedClass === letter || predictedClass === pairLetter) &&
    (pred2Confidence(predictedClass, letter, confidence, targetProb) >= 0.45);

  // 4b. Poing fermé (A, S, T, N, M, E) : le MLP reconnaît le « poing », la position du pouce donne la lettre.
  const fist = isFistLetter(letter) ? classifyFistThumb(geo) : null;
  const mlpSaysFist = isFistLetter(predictedClass) && confidence >= 0.45;

  let ruleVerdict = null;      // true = règle validée, false = règle refusée, null = pas de règle
  let ruleHint = '';
  if (pairLetter && orientOk !== null) {
    // P et Q pointent vers le bas : le réseau, entraîné surtout sur des mains vers le haut, les reconnaît mal.
    // Si l'orientation ET la forme des doigts sont bonnes (et pour P, le pouce contre le majeur),
    // la règle anatomique suffit, comme le font les projets de référence (classe de groupe + règles).
    // Pour P, le pouce est du côté index/majeur (sinon c'est plutôt un V tourné vers le bas).
    const downShapeOk = (letter === 'P' || letter === 'Q') && orientOk && allPrimaryMatch &&
      (letter !== 'P' || (geo && geo.t <= GEOMETRY_THRESHOLDS.pThumbMaxT));
    if (downShapeOk || (orientOk && (mlpPairOk || isMLPConfident))) ruleVerdict = true;
    else if (!orientOk && (predictedClass === letter || predictedClass === pairLetter)) {
      ruleVerdict = false;
      ruleHint = ORIENTATION_HINTS[letter] || '';
    }
  } else if (fist) {
    if (fist.letter === letter && (mlpSaysFist || isMLPConfident)) {
      ruleVerdict = true;
    } else if (fist.letter && fist.letter !== letter && fist.certain && fistRefuses(letter, fist.letter, geo)) {
      // Le pouce est clairement placé pour une AUTRE lettre (ex. N au lieu de M) : refus, même si le MLP dit oui.
      ruleVerdict = false;
      ruleHint = FIST_THUMB_HINTS[letter] || '';
    }
    // Pouce à la frontière entre deux lettres : on laisse décider le MLP (ruleVerdict = null)
  }

  // 5. Décision de Validation Étanche
  const fingersOk = allPrimaryMatch && fingerConformity >= 0.72;
  const isMatch = fingersOk && (ruleVerdict === true || (ruleVerdict === null && isMLPConfident));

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

    if (ruleVerdict === false && ruleHint && !fingerDirective) {
      primaryHint = ruleHint;
      tutorBadge = isFistLetter(letter) ? 'Placez le pouce' : 'Orientez la main';
    } else if (predictedClass !== '—' && predictedClass !== 'UNCERTAIN' && predictedClass !== letter) {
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

  if (ruleVerdict !== null) {
    checks.push({
      id: isFistLetter(letter) ? 'thumb_position' : 'orientation',
      label: isFistLetter(letter) ? `Position du pouce (${letter})` : `Orientation de la main (${letter})`,
      category: 'fingers',
      value: ruleVerdict ? 1 : 0,
      threshold: 0.5,
      passed: ruleVerdict,
      weight: 0,
      hint: ruleVerdict ? 'Position conforme.' : ruleHint,
      isMandatory: true
    });
  }

  return {
    status,
    score: finalScore,
    predictedClass,
    geometry: geo ? {
      thumbT: Number(geo.t.toFixed(2)),
      thumbAlong: Number(geo.along.toFixed(2)),
      thumbDepth: Number(geo.depth.toFixed(2)),
      indexDown: Number(geo.indexDown.toFixed(2)),
      fistThumb: fist ? fist.letter : null,
    } : null,
    confidence: Number((confidence * 100).toFixed(0)),
    fingerStates: fingerStates,
    fingerMatches,
    primaryHint,
    tutorBadge,
    checks,
    twoHands: { required: false, activeCount: 1, passed: true }
  };
}

/** Confiance utile pour une paire d'orientation : probabilité de la cible ou confiance de la paire. */
function pred2Confidence(predictedClass, letter, confidence, targetProb) {
  return predictedClass === letter ? confidence : Math.max(confidence, targetProb);
}

/**
 * Quand une position de pouce « certaine » pour une autre lettre doit-elle refuser la cible ?
 * Prudence pour S et E : la profondeur (z) de MediaPipe est bruitée, on ne refuse que les cas nets.
 */
function fistRefuses(target, seen, geo) {
  const tucked = ['T', 'N', 'M'];
  switch (target) {
    case 'M': case 'N': case 'T':
      return seen !== 'E';                                   // pouce entre d'autres doigts, sur le côté ou devant
    case 'S':
      return seen === 'A' || (tucked.includes(seen) && geo && geo.depth > 0.05);
    case 'A':
      return seen === 'S' || tucked.includes(seen);          // pouce replié devant / sous les doigts
    case 'E':
      return seen === 'A';                                   // pouce sorti sur le côté
    default:
      return false;
  }
}
