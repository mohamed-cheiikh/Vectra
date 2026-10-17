/**
 * SignCoach MR — Module Pur d'Évaluation de Signes ASL (Phase 1 & Phase 2)
 * 
 * Signature pure sans effet de bord UI :
 * evaluateSign(frameLandmarks, signSpec, trackerState) -> EvaluationResult
 * 
 * Principes stricts :
 * - Mesures continues réelles (angles, distances euclidiennes normalisées, cosinus)
 * - Tolérance anatomique sur le pouce (doigt le plus bruité en 2D) pour formes B et A/S
 * - Seuil de forme de main à 0.75 (jamais 1.0) avec poids prépondérant des 4 doigts primaires
 * - Séparation stricte : Checks OBLIGATOIRES (location, movement, two_hands) vs TOLÉRANCE (handshape, orientation)
 * - Condition de validation : tous les obligatoires passent ET score global continu >= 0.78
 * - Score continu plafonné en cas d'échec obligatoire (aucun faux 95%)
 * - Auto-correction : une seule consigne prioritaire à la fois
 */

import { SIGN_SPECIFICATIONS } from './sign_specifications.js';

/**
 * Calcule l'état qualitatif et le score continu d'extension (0.0 .. 1.0) pour chaque doigt
 */
export function extractFingerStates(handLandmarks) {
  if (!handLandmarks || handLandmarks.length !== 21) {
    return {
      thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded',
      continuous: { thumb: 0.0, index: 0.0, middle: 0.0, ring: 0.0, pinky: 0.0 }
    };
  }

  const wrist = handLandmarks[0];

  function evalFingerContinuous(mcpIdx, pipIdx, dipIdx, tipIdx) {
    const mcp = handLandmarks[mcpIdx];
    const pip = handLandmarks[pipIdx];
    const tip = handLandmarks[tipIdx];

    const v1x = pip.x - mcp.x;
    const v1y = pip.y - mcp.y;
    const l1 = Math.hypot(v1x, v1y);

    const v2x = tip.x - pip.x;
    const v2y = tip.y - pip.y;
    const l2 = Math.hypot(v2x, v2y);

    const cosAngle = (l1 > 0 && l2 > 0) ? (v1x * v2x + v1y * v2y) / (l1 * l2) : 0;
    const dTipWrist = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const dPipWrist = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);

    const ratio = dPipWrist > 0 ? (dTipWrist / dPipWrist) : 1.0;

    // Normalisation continue entre 0 (replié) et 1 (tendu)
    const angleNorm = Math.max(0.0, Math.min(1.0, (cosAngle + 0.3) / 1.3));
    const distNorm = Math.max(0.0, Math.min(1.0, (ratio - 0.75) / 0.55));
    const continuousExtension = Number((0.5 * angleNorm + 0.5 * distNorm).toFixed(3));

    const isExtended = continuousExtension >= 0.52 ||
                       (dTipWrist > dPipWrist * 1.06 && cosAngle > 0.35) ||
                       (cosAngle > 0.70 && dTipWrist > dPipWrist * 0.95);

    return {
      state: isExtended ? 'extended' : 'folded',
      continuous: continuousExtension
    };
  }

  function evalThumbContinuous() {
    const tip = handLandmarks[4];
    const ip = handLandmarks[3];
    const mcp = handLandmarks[2];
    const idxMcp = handLandmarks[5];
    const pinkyMcp = handLandmarks[17];

    const dTipWrist = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const dIpWrist = Math.hypot(ip.x - wrist.x, ip.y - wrist.y);
    const dTipIdxMcp = Math.hypot(tip.x - idxMcp.x, tip.y - idxMcp.y);
    const dMcpIdxMcp = Math.hypot(mcp.x - idxMcp.x, mcp.y - idxMcp.y);
    const dTipPinkyMcp = Math.hypot(tip.x - pinkyMcp.x, tip.y - pinkyMcp.y);
    const handScale = Math.hypot(idxMcp.x - wrist.x, idxMcp.y - wrist.y) || 0.12;

    const extMetric = Math.max(0.0, Math.min(1.0, (dTipIdxMcp - 0.25 * handScale) / (1.1 * handScale)));

    if (dTipPinkyMcp < handScale * 0.95 || dTipPinkyMcp < 0.10) {
      return { state: 'across_palm', continuous: 0.25 };
    }

    const isExt = (dTipIdxMcp > dMcpIdxMcp * 1.12 && dTipWrist > dIpWrist * 1.04) || (dTipIdxMcp > handScale * 1.45);
    return {
      state: isExt ? 'extended' : 'folded',
      continuous: Number(extMetric.toFixed(3))
    };
  }

  const thumbRes = evalThumbContinuous();
  const indexRes = evalFingerContinuous(5, 6, 7, 8);
  const middleRes = evalFingerContinuous(9, 10, 11, 12);
  const ringRes = evalFingerContinuous(13, 14, 15, 16);
  const pinkyRes = evalFingerContinuous(17, 18, 19, 20);

  return {
    thumb: thumbRes.state,
    index: indexRes.state,
    middle: middleRes.state,
    ring: ringRes.state,
    pinky: pinkyRes.state,
    continuous: {
      thumb: thumbRes.continuous,
      index: indexRes.continuous,
      middle: middleRes.continuous,
      ring: ringRes.continuous,
      pinky: pinkyRes.continuous
    }
  };
}

/**
 * Évalue la normale 3D de la paume de la main et retourne un vecteur unitaire
 */
export function estimatePalmOrientation(landmarks) {
  if (!landmarks || landmarks.length !== 21) return 'palm_forward';
  const wrist = landmarks[0];
  const idxMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  const ux = idxMcp.x - wrist.x;
  const uy = idxMcp.y - wrist.y;
  const uz = (idxMcp.z || 0) - (wrist.z || 0);

  const vx = pinkyMcp.x - wrist.x;
  const vy = pinkyMcp.y - wrist.y;
  const vz = (pinkyMcp.z || 0) - (wrist.z || 0);

  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;

  const len = Math.hypot(nx, ny, nz) || 1;
  const normZ = nz / len;
  const normX = nx / len;
  const normY = ny / len;

  if (normZ > 0.35) return 'palm_inward';
  if (normZ < -0.35) return 'palm_forward';
  if (Math.abs(normX) > 0.45) return 'palm_left';
  if (normY < -0.40) return 'palm_upward';
  return 'palm_forward';
}

/**
 * Calcule le vecteur unitaire de la normale de paume
 */
export function getPalmNormalVector(landmarks) {
  if (!landmarks || landmarks.length !== 21) return { x: 0, y: 0, z: -1 };
  const wrist = landmarks[0];
  const idxMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  const ux = idxMcp.x - wrist.x;
  const uy = idxMcp.y - wrist.y;
  const uz = (idxMcp.z || 0) - (wrist.z || 0);

  const vx = pinkyMcp.x - wrist.x;
  const vy = pinkyMcp.y - wrist.y;
  const vz = (pinkyMcp.z || 0) - (wrist.z || 0);

  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;

  return { x: nx / len, y: ny / len, z: nz / len };
}

/**
 * Fonction pure d'évaluation d'un signe ASL
 */
export function evaluateSign(frameContext = {}, signSpec = null, trackerState = null) {
  const { hands = [], body = null, rawClassifierPred = null } = frameContext;
  const handCount = hands.length;

  // Cas 0 : Aucune main détectée
  if (handCount === 0) {
    return {
      status: 'no_hand',
      score: 0.0,
      checks: [
        {
          id: 'presence',
          label: 'Présence des mains',
          category: 'hand',
          passed: false,
          value: 0.0,
          threshold: 1.0,
          weight: 25,
          hint: 'Placez votre main au centre du champ de vision face à la caméra.'
        }
      ],
      fingerStates: null,
      fingerMatches: { thumb: false, index: false, middle: false, ring: false, pinky: false },
      primaryHint: 'Caméra prête : placez votre main dans le champ pour débuter.',
      tutorBadge: 'En attente de main...',
      twoHands: { required: false, activeCount: 0, passed: false }
    };
  }

  // Résolution de la spécification cible
  let spec = null;
  let targetKey = typeof signSpec === 'string' ? signSpec : (signSpec?.id || 'A');

  if (typeof signSpec === 'object' && signSpec !== null && signSpec.handshape) {
    spec = signSpec;
  } else if (SIGN_SPECIFICATIONS[targetKey]) {
    spec = SIGN_SPECIFICATIONS[targetKey];
  } else {
    // Mode Alphabet Statique par défaut (A-Z)
    spec = {
      id: targetKey,
      label: `Lettre ${targetKey}`,
      type: 'alphabet',
      twoHands: { required: false, relation: 'unimanual' },
      handshape: { baseShape: targetKey },
      location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
      palmOrientation: { target: 'palm_forward' },
      movement: { type: 'none' },
      tutorTips: {
        handshape: `Reproduisez la configuration exacte de la lettre ${targetKey}.`,
        success: `Parfait ! La configuration pour '${targetKey}' est validée.`
      }
    };
  }

  const primaryHand = hands[0];
  const primaryLandmarks = primaryHand.landmarks || primaryHand;
  const primaryFingers = extractFingerStates(primaryLandmarks);
  const primaryOrientation = estimatePalmOrientation(primaryLandmarks);
  const palmNormal = getPalmNormalVector(primaryLandmarks);

  const checks = [];
  let totalScoreWeight = 0;
  let accumulatedScore = 0;

  function addCheck({ id, label, category, value, threshold, weight, hint, isMandatory = true }) {
    const val = Math.max(0.0, Math.min(1.0, Number(value.toFixed(4))));
    const passed = val >= threshold; // Règle d'or : passed est STRICTEMENT value >= threshold
    checks.push({
      id,
      label,
      category,
      passed,
      value: val,
      threshold,
      weight,
      hint,
      isMandatory
    });
    totalScoreWeight += weight;
    accumulatedScore += val * weight;
  }

  // -------------------------------------------------------------------------
  // CHECK 1 : Détection & Nombre de mains requises (Two Hands)
  // -------------------------------------------------------------------------
  const requiresTwoHands = Boolean(spec.twoHands?.required);
  let twoHandsVal = 1.0;
  let twoHandsHint = '1 main requise conforme.';

  if (requiresTwoHands) {
    if (handCount >= 2) {
      const h0 = hands[0].landmarks || hands[0];
      const h1 = hands[1].landmarks || hands[1];
      const wrist0 = h0[0];
      const wrist1 = h1[0];
      const bodyScale = body?.scale || 0.20;
      const interDist = Math.hypot(wrist0.x - wrist1.x, wrist0.y - wrist1.y) / bodyScale;
      const maxInterDist = spec.twoHands?.maxInterHandDistanceBodyScale || 0.40;

      if (interDist <= maxInterDist) {
        // Décroissance continue douce de 1.0 à 0.70
        twoHandsVal = Math.max(0.70, 1.0 - 0.30 * (interDist / maxInterDist));
        twoHandsHint = '2 mains coordonnées et synchronisées conformes.';
      } else {
        // Décroissance exponentielle au-delà du seuil
        const excess = (interDist - maxInterDist) / maxInterDist;
        twoHandsVal = Math.max(0.12, 0.70 * Math.exp(-2.0 * excess));
        twoHandsHint = 'Mains trop éloignées : rapprochez vos deux mains l\'une de l\'autre.';
      }
    } else {
      twoHandsVal = 0.20;
      twoHandsHint = '2ème main requise : placez vos deux mains dans le champ de la caméra.';
    }
  }

  addCheck({
    id: 'two_hands',
    label: requiresTwoHands ? 'Coordination 2 mains' : 'Main active détectée',
    category: 'hands',
    value: twoHandsVal,
    threshold: 0.65,
    weight: 25,
    hint: twoHandsHint,
    isMandatory: requiresTwoHands
  });

  // -------------------------------------------------------------------------
  // CHECK 2 : Configuration des Doigts (Handshape)
  // Score continu avec tolérance large sur le pouce et poids prépondérant des 4 doigts
  // -------------------------------------------------------------------------
  const expectedFingers = spec.handshape?.expectedFingers || null;
  const fingerMatches = {};
  const fingerScores = {};

  // Poids adaptés : le pouce a un poids très faible (0.05) pour éviter les faux négatifs
  const fingerWeights = {
    index: 0.26,
    middle: 0.26,
    ring: 0.24,
    pinky: 0.20,
    thumb: 0.04
  };

  let weightedHandshapeSum = 0;
  let totalFingerWeights = 0;

  if (expectedFingers) {
    const extContinuous = primaryFingers.continuous || {};

    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const exp = expectedFingers[f];
      const act = primaryFingers[f];
      const contVal = extContinuous[f] !== undefined ? extContinuous[f] : (act === 'extended' ? 1.0 : 0.0);
      let matchScore = 0.0;

      if (f === 'thumb') {
        // Tolérance maximale sur le pouce
        if (exp === 'extended_or_across' || exp === 'folded_or_across') {
          matchScore = 1.0;
        } else if (exp === 'across_palm' || exp === 'across_fingers') {
          matchScore = (act === 'across_palm' || act === 'folded') ? 1.0 : Math.max(0.50, 1.0 - contVal);
        } else if (exp === 'extended') {
          matchScore = contVal;
        } else {
          // folded
          matchScore = (act === 'folded' || act === 'across_palm') ? 1.0 : Math.max(0.40, 1.0 - contVal);
        }
      } else {
        // Doigts primaires (index, middle, ring, pinky)
        if (exp === 'extended') {
          matchScore = contVal;
        } else if (exp === 'folded') {
          matchScore = 1.0 - contVal;
        } else {
          matchScore = act === exp ? 1.0 : 0.40;
        }
      }

      matchScore = Math.max(0.0, Math.min(1.0, matchScore));
      fingerScores[f] = matchScore;
      fingerMatches[f] = matchScore >= 0.50;

      const w = fingerWeights[f] || 0.20;
      weightedHandshapeSum += matchScore * w;
      totalFingerWeights += w;
    }
  } else {
    // Si Alphabet MLP sans spécification manuelle détaillée
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      fingerScores[f] = 1.0;
      fingerMatches[f] = true;
    }
    weightedHandshapeSum = 1.0;
    totalFingerWeights = 1.0;
  }

  let handshapeScore = totalFingerWeights > 0 ? (weightedHandshapeSum / totalFingerWeights) : 0.0;

  // Si l'auriculaire pour WATER (W) est tendu au lieu d'être plié, forte pénalité
  if (spec.id === 'WATER' && fingerScores.pinky < 0.40) {
    handshapeScore = Math.min(handshapeScore, 0.45);
  }

  let handshapeHint = 'Configuration des doigts conforme.';
  if (handshapeScore < 0.75 && expectedFingers) {
    // Identifier le doigt primaire échoué le plus pénalisant (exclure pouce)
    const primaryFailures = ['index', 'middle', 'ring', 'pinky']
      .filter(f => !fingerMatches[f])
      .map(f => {
        const need = expectedFingers[f] === 'extended' ? 'Tendre' : 'Plier';
        const name = f === 'index' ? "l'index" : f === 'middle' ? 'le majeur' : f === 'ring' ? "l'annulaire" : "l'auriculaire";
        return `${need} ${name}`;
      });

    if (primaryFailures.length > 0) {
      handshapeHint = `${primaryFailures[0]} pour former la main ${spec.handshape?.baseShape || targetKey}.`;
    } else {
      handshapeHint = spec.tutorTips?.handshape || 'Ajustez légèrement la configuration de vos doigts.';
    }
  }

  addCheck({
    id: 'handshape',
    label: `Forme de main (${spec.handshape?.baseShape || targetKey})`,
    category: 'fingers',
    value: handshapeScore,
    threshold: 0.75, // Seuil de tolérance réaliste : 0.75, jamais 1.0
    weight: 25,
    hint: handshapeHint,
    isMandatory: true
  });

  // -------------------------------------------------------------------------
  // CHECK 3 : Emplacement Anatomique par rapport au Corps (Location)
  // Mesure continue exponentielle par rapport au point d'ancrage corporel
  // -------------------------------------------------------------------------
  let locationVal = 1.0;
  let locationHint = 'Emplacement conforme.';

  const targetAnchor = spec.location?.targetAnchor || spec.location?.startAnchor || 'neutral_space';
  const maxAllowedDist = spec.location?.maxDistanceBodyScale || spec.location?.maxStartDistanceBodyScale || 0.60;

  if (body && body.scale && targetAnchor !== 'neutral_space') {
    let anchorPos = null;
    if (targetAnchor === 'chin' && body.chin) anchorPos = body.chin;
    else if (targetAnchor === 'forehead' && body.forehead) anchorPos = body.forehead;
    else if (targetAnchor === 'chest' && body.sternum) anchorPos = body.sternum;
    else if (targetAnchor === 'mouth' && body.mouth) anchorPos = body.mouth;

    if (anchorPos) {
      const wrist = primaryLandmarks[0];
      const indexTip = primaryLandmarks[8];

      const dWristAnchor = Math.hypot(wrist.x - anchorPos.x, wrist.y - anchorPos.y) / body.scale;
      const dTipAnchor = Math.hypot(indexTip.x - anchorPos.x, indexTip.y - anchorPos.y) / body.scale;
      const minHandDist = Math.min(dWristAnchor, dTipAnchor);

      if (minHandDist <= maxAllowedDist) {
        // Entre 0.70 et 1.0 de façon continue
        locationVal = Math.max(0.70, 1.0 - 0.30 * (minHandDist / maxAllowedDist));
      } else {
        // Décroissance continue sous 0.70
        const excess = (minHandDist - maxAllowedDist) / maxAllowedDist;
        locationVal = Math.max(0.10, 0.70 * Math.exp(-1.8 * excess));
        if (targetAnchor === 'chin') {
          locationHint = dTipAnchor > maxAllowedDist && indexTip.y > anchorPos.y
            ? 'Montez la main à hauteur de votre menton.'
            : 'Rapprochez vos doigts de votre menton.';
        } else if (targetAnchor === 'forehead') {
          locationHint = 'Montez votre main au niveau du front ou de la tempe.';
        } else if (targetAnchor === 'chest') {
          locationHint = 'Placez votre main au centre de votre poitrine sous le menton.';
        }
      }

      // Contraintes de hauteur relative
      if (spec.location?.mustBeBelowChin && body.chin && indexTip.y < body.chin.y - 0.05) {
        locationVal *= 0.50;
        locationHint = 'Descendez la main sur votre poitrine sous le menton.';
      }
      if (spec.location?.mustBeAboveEyes && body.leftEye && indexTip.y > body.leftEye.y) {
        locationVal *= 0.50;
        locationHint = 'Montez la main au niveau du front ou de la tempe.';
      }
    }
  } else if (targetAnchor !== 'neutral_space') {
    // Fallback géométrique continu si body context absent
    const indexTip = primaryLandmarks[8];
    const wrist = primaryLandmarks[0];

    if (targetAnchor === 'forehead') {
      locationVal = indexTip.y < 0.40 ? 0.88 : Math.max(0.15, 0.88 * Math.exp(-4.0 * (indexTip.y - 0.40)));
      if (locationVal < 0.70) locationHint = 'Montez la main vers le front ou la tempe.';
    } else if (targetAnchor === 'chin') {
      const targetY = 0.44;
      const diffY = Math.abs(indexTip.y - targetY);
      locationVal = diffY < 0.12 ? 0.90 : Math.max(0.15, 0.90 * Math.exp(-6.0 * (diffY - 0.12)));
      if (locationVal < 0.70) locationHint = 'Placez le bout des doigts à hauteur du menton.';
    } else if (targetAnchor === 'chest') {
      locationVal = wrist.y >= 0.46 ? 0.88 : Math.max(0.15, 0.88 * Math.exp(-5.0 * (0.46 - wrist.y)));
      if (locationVal < 0.70) locationHint = 'Descendez la main sur votre poitrine.';
    }
  }

  addCheck({
    id: 'location',
    label: `Emplacement (${targetAnchor})`,
    category: 'body',
    value: locationVal,
    threshold: 0.70,
    weight: 20,
    hint: locationHint,
    isMandatory: targetAnchor !== 'neutral_space'
  });

  // -------------------------------------------------------------------------
  // CHECK 4 : Orientation de la Paume (Palm Orientation)
  // Mesure continue via produit scalaire de la normale de paume 3D
  // -------------------------------------------------------------------------
  const expectedOrientation = spec.palmOrientation?.target || spec.palmOrientation?.start || 'palm_forward';
  
  // Vecteurs cibles de référence
  const TARGET_NORMALS = {
    'palm_forward': { x: 0, y: 0, z: -1 },
    'palm_inward': { x: 0, y: 0, z: 1 },
    'palm_left': { x: -1, y: 0, z: 0 },
    'palm_right': { x: 1, y: 0, z: 0 },
    'palm_upward': { x: 0, y: -1, z: 0 },
    'palm_inward_side': { x: -0.4, y: 0, z: 0.9 },
    'palm_outward_forward': { x: 0.3, y: 0, z: -0.95 }
  };

  const tNorm = TARGET_NORMALS[expectedOrientation] || { x: 0, y: 0, z: -1 };
  const dotProd = palmNormal.x * tNorm.x + palmNormal.y * tNorm.y + palmNormal.z * tNorm.z;
  const orientationVal = Math.max(0.05, Math.min(1.0, (dotProd + 1.0) * 0.5));
  const orientationHint = orientationVal >= 0.60
    ? 'Orientation de la paume conforme.'
    : `Orientez la paume selon la consigne (${expectedOrientation.replace('_', ' ')}).`;

  addCheck({
    id: 'orientation',
    label: 'Orientation de la paume',
    category: 'orientation',
    value: orientationVal,
    threshold: 0.60,
    weight: 15,
    hint: orientationHint,
    isMandatory: false // Check de tolérance
  });

  // -------------------------------------------------------------------------
  // CHECK 5 : Dynamique / Mouvement (Movement & Temporal Tracking)
  // Progression continue temporelle
  // -------------------------------------------------------------------------
  const movementSpec = spec.movement || { type: 'none' };
  let movementVal = 1.0;
  let movementHint = 'Mouvement conforme.';

  if (movementSpec.type !== 'none' && trackerState) {
    const motionProgress = trackerState.motionProgress || 0.0;
    const isMotionCompleted = Boolean(trackerState.isCompleted);
    
    movementVal = isMotionCompleted ? Math.max(0.85, motionProgress) : Math.min(0.70, motionProgress);

    if (movementVal < 0.75) {
      if (movementSpec.type === 'double_tap' || movementSpec.type === 'double_tap_cross') {
        const taps = trackerState.tapCount || 0;
        movementHint = taps === 1 ? '1er tapotement détecté : tapez une 2ème fois.' : 'Mouvement requis : tapotez deux fois.';
      } else if (movementSpec.type === 'circular_motion') {
        movementHint = 'Mouvement requis : décrivez de petits cercles continus.';
      } else if (movementSpec.type === 'upward_elevation') {
        movementHint = 'Mouvement requis : soulevez le poing et la paume ensemble vers le haut.';
      } else if (movementSpec.type === 'wrist_nod') {
        movementHint = 'Mouvement requis : hochez le poignet de haut en bas.';
      } else {
        movementHint = 'Effectuez le mouvement de la consigne.';
      }
    }
  } else if (movementSpec.type !== 'none') {
    movementVal = 0.20;
    movementHint = 'Mouvement requis : effectuez le geste demandé.';
  }

  addCheck({
    id: 'movement',
    label: `Mouvement (${movementSpec.type})`,
    category: 'motion',
    value: movementVal,
    threshold: 0.75,
    weight: 20,
    hint: movementHint,
    isMandatory: movementSpec.type !== 'none'
  });

  // -------------------------------------------------------------------------
  // CHECK 6 (Hybride) : Probabilité du Modèle Séquentiel (Phase 3)
  // -------------------------------------------------------------------------
  const sequencePred = frameContext.sequencePred;
  let modelProb = 1.0;
  if (sequencePred && sequencePred.probabilities && spec.type === 'word') {
    modelProb = sequencePred.probabilities[targetKey] || 0.0;
    addCheck({
      id: 'sequence_model',
      label: 'Reconnaissance IA Séquentielle',
      category: 'ai',
      value: modelProb,
      threshold: 0.55,
      weight: 15,
      hint: modelProb >= 0.55
        ? 'Cinématique séquentielle reconnue par le modèle IA.'
        : `Synchronisez la trajectoire globale du signe '${targetKey}'.`,
      isMandatory: false
    });
  }

  // -------------------------------------------------------------------------
  // CALCUL DU SCORE GLOBAL CONTINU AVEC PLAFONNEMENT EN CAS D'ÉCHEC OBLIGATOIRE (E2 & E7)
  // -------------------------------------------------------------------------
  const rawScore = totalScoreWeight > 0 ? (accumulatedScore / totalScoreWeight) : 0.0;
  const allMandatoryPassed = checks.every(c => !c.isMandatory || c.passed);

  let finalContinuousScore = rawScore;

  if (!allMandatoryPassed) {
    // Si un check obligatoire échoue, le score global est strictement plafonné (< 0.65)
    // et modulé de façon strictement continue par chaque paramètre obligatoire
    const mandatoryChecks = checks.filter(c => c.isMandatory);
    const mandatoryFactor = mandatoryChecks.reduce((prod, c) => {
      const ratio = Math.min(1.0, c.value / c.threshold);
      return prod * (0.30 + 0.70 * ratio);
    }, 1.0);

    finalContinuousScore = Math.min(0.62, rawScore) * mandatoryFactor;
  }

  finalContinuousScore = Math.max(0.0, Math.min(1.0, Number(finalContinuousScore.toFixed(3))));

  // Détermination du statut strict hybride :
  // Le modèle ne peut JAMAIS valider seul un mot si un obligatoire échoue.
  const isModelConfirmed = (!sequencePred || !sequencePred.probabilities || spec.type !== 'word' || modelProb >= 0.50);

  let status = 'searching';
  if (allMandatoryPassed && finalContinuousScore >= 0.78 && isModelConfirmed) {
    status = 'validated';
  } else if (finalContinuousScore >= 0.42) {
    status = 'in_progress';
  } else {
    status = 'searching';
  }

  // -------------------------------------------------------------------------
  // AUTO-CORRECTION : Sélection de l'unique consigne prioritaire la plus pénalisante
  // -------------------------------------------------------------------------
  const failedMandatoryChecks = checks.filter(c => c.isMandatory && !c.passed);
  let primaryHint = '';
  let tutorBadge = '';

  if (status === 'validated') {
    tutorBadge = 'Signe Validé !';
    primaryHint = spec.tutorTips?.success || `Bravo ! Signe validé avec succès.`;
  } else if (failedMandatoryChecks.length > 0) {
    // Trouver le check avec le pire écart au seuil
    failedMandatoryChecks.sort((a, b) => (a.value / a.threshold) - (b.value / b.threshold));
    const mostCritical = failedMandatoryChecks[0];
    primaryHint = mostCritical.hint;

    if (mostCritical.id === 'location') tutorBadge = 'Emplacement à corriger';
    else if (mostCritical.id === 'movement') tutorBadge = 'Mouvement attendu';
    else if (mostCritical.id === 'two_hands') tutorBadge = '2 mains requises';
    else if (mostCritical.id === 'handshape') tutorBadge = 'Forme de main';
    else tutorBadge = 'Ajustement requis';
  } else {
    // Tous les obligatoires passent, vérifier s'il reste un check optionnel à optimiser
    const failedOptional = checks.filter(c => !c.passed);
    if (failedOptional.length > 0) {
      primaryHint = failedOptional[0].hint;
      tutorBadge = failedOptional[0].label;
    } else {
      tutorBadge = 'Geste en cours...';
      primaryHint = 'Maintenez la position pour valider.';
    }
  }

  return {
    status,
    score: finalContinuousScore,
    checks,
    fingerStates: primaryFingers,
    fingerMatches,
    primaryHint,
    tutorBadge,
    twoHands: {
      required: requiresTwoHands,
      activeCount: handCount,
      passed: checks.find(c => c.id === 'two_hands')?.passed || false
    }
  };
}
