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

import { handFrameFeatures, thumbIsOut } from './handshape_geometry.js';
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

  // Utilitaire : distance 3D (utilise z si disponible)
  function dist3D(a, b) {
    const dz = (a.z || 0) - (b.z || 0);
    return Math.hypot(a.x - b.x, a.y - b.y, dz);
  }

  function evalFingerContinuous(mcpIdx, pipIdx, dipIdx, tipIdx) {
    const mcp = handLandmarks[mcpIdx];
    const pip = handLandmarks[pipIdx];
    const dip = handLandmarks[dipIdx];
    const tip = handLandmarks[tipIdx];

    // Signal 1 : Angle 3D entre segments MCP→PIP et PIP→TIP
    const v1x = pip.x - mcp.x;
    const v1y = pip.y - mcp.y;
    const v1z = (pip.z || 0) - (mcp.z || 0);
    const l1 = Math.hypot(v1x, v1y, v1z);

    const v2x = tip.x - pip.x;
    const v2y = tip.y - pip.y;
    const v2z = (tip.z || 0) - (pip.z || 0);
    const l2 = Math.hypot(v2x, v2y, v2z);

    const cosAngle3D = (l1 > 0 && l2 > 0) ? (v1x * v2x + v1y * v2y + v1z * v2z) / (l1 * l2) : 0;

    // Signal 2 : Ratio distances 3D tip-wrist vs pip-wrist
    const dTipWrist = dist3D(tip, wrist);
    const dPipWrist = dist3D(pip, wrist);
    const dMcpWrist = dist3D(mcp, wrist);
    const ratio3D = dPipWrist > 0 ? (dTipWrist / dPipWrist) : 1.0;

    // Signal 3 : Ratio tip-mcp vs mcp-wrist (un doigt tendu a tip loin du mcp)
    const dTipMcp = dist3D(tip, mcp);
    const mcpToWristLen = dMcpWrist > 0.01 ? dMcpWrist : 0.12;
    const extReach = dTipMcp / mcpToWristLen;

    // Signal 4 : Angle DIP (doigt replié a un angle DIP important)
    const v3x = dip.x - pip.x;
    const v3y = dip.y - pip.y;
    const v3z = (dip.z || 0) - (pip.z || 0);
    const v4x = tip.x - dip.x;
    const v4y = tip.y - dip.y;
    const v4z = (tip.z || 0) - (dip.z || 0);
    const l3 = Math.hypot(v3x, v3y, v3z);
    const l4 = Math.hypot(v4x, v4y, v4z);
    const cosDIP = (l3 > 0 && l4 > 0) ? (v3x * v4x + v3y * v4y + v3z * v4z) / (l3 * l4) : 0;

    // Normalisation continue multi-signal
    const angleNorm = Math.max(0.0, Math.min(1.0, (cosAngle3D + 0.5) / 1.5));
    const ratioNorm = Math.max(0.0, Math.min(1.0, (ratio3D - 0.70) / 0.55));
    const reachNorm = Math.max(0.0, Math.min(1.0, (extReach - 0.50) / 1.2));
    const dipNorm = Math.max(0.0, Math.min(1.0, (cosDIP + 0.3) / 1.3));

    // Fusion pondérée des 4 signaux
    const continuousExtension = Number(
      (0.30 * angleNorm + 0.30 * ratioNorm + 0.25 * reachNorm + 0.15 * dipNorm).toFixed(3)
    );

    // Décision binaire avec seuils relâchés et multi-critères
    const isExtended = continuousExtension >= 0.42 ||
                       (dTipWrist > dPipWrist * 1.02 && cosAngle3D > 0.15) ||
                       (extReach > 1.0 && cosDIP > 0.3) ||
                       (cosAngle3D > 0.50 && ratio3D > 0.90);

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

    const dTipWrist = dist3D(tip, wrist);
    const dIpWrist = dist3D(ip, wrist);
    const dTipIdxMcp = dist3D(tip, idxMcp);
    const dMcpIdxMcp = dist3D(mcp, idxMcp);
    const dTipPinkyMcp = dist3D(tip, pinkyMcp);
    const handScale = dist3D(idxMcp, wrist) || 0.12;

    const extMetric = Math.max(0.0, Math.min(1.0, (dTipIdxMcp - 0.15 * handScale) / (1.0 * handScale)));

    if (dTipPinkyMcp < handScale * 0.80 || dTipPinkyMcp < 0.06) {
      return { state: 'across_palm', continuous: 0.25 };
    }

    const isExt = (dTipIdxMcp > dMcpIdxMcp * 1.03 && dTipWrist > dIpWrist * 1.0) || (dTipIdxMcp > handScale * 1.20);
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

/** Le signe exige-t-il deux mains ? */
export function requiresTwoHands(targetKey) {
  const spec = SIGN_SPECIFICATIONS[String(targetKey || '').toUpperCase().replace('-', '_')];
  return Boolean(spec?.twoHands?.required);
}

/**
 * Remet les deux mains dans le bon ordre pour un signe à deux mains : [main dominante, main de soutien].
 *
 * MediaPipe renvoie les mains dans un ordre arbitraire qui peut changer d'une image à l'autre.
 * Avant, hands[0] était pris comme main dominante : pour HELP, si la main plate passait en premier,
 * la forme A était jugée fausse et le mouvement « monter ensemble » mesuré sur la mauvaise main.
 *
 * Ordre de décision : 1) formes de main différentes (HELP : poing A vs paume B) → meilleure correspondance ;
 * 2) formes identiques (NAME : H + H) → main du dessus (la dominante tape d'en haut) ;
 * 3) sinon → continuité avec l'image précédente (poignet le plus proche).
 *
 * @param {Array} hands       landmarks des mains détectées
 * @param {string} targetKey  signe cible (ex. 'HELP')
 * @param {object|null} prevPrimaryWrist  poignet de la main dominante à l'image précédente
 * @returns {Array} mains réordonnées (même tableau si rien à faire)
 */
export function orderHandsForSign(hands, targetKey, prevPrimaryWrist = null) {
  if (!hands || hands.length < 2) return hands;
  const spec = SIGN_SPECIFICATIONS[String(targetKey || '').toUpperCase().replace('-', '_')];
  if (!spec || !spec.twoHands?.required) return hands;
  const a = hands[0].landmarks || hands[0];
  const b = hands[1].landmarks || hands[1];
  const swapped = [hands[1], hands[0], ...hands.slice(2)];

  const dom = spec.handshape?.dominant?.expectedFingers;
  const non = spec.handshape?.nonDominant?.expectedFingers;
  const fingerFit = (lms, exp) => {
    if (!exp) return 0;
    const cont = extractFingerStates(lms).continuous || {};
    let sum = 0;
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      const v = cont[f] ?? 0;
      sum += exp[f] === 'extended' ? v : 1 - v;
    }
    return sum / 4;
  };

  // 1) Formes différentes : on garde l'attribution qui correspond le mieux aux deux formes attendues
  const sameShape = dom && non && ['index', 'middle', 'ring', 'pinky'].every(f => dom[f] === non[f]);
  if (dom && non && !sameShape) {
    const keep = fingerFit(a, dom) + fingerFit(b, non);
    const swap = fingerFit(b, dom) + fingerFit(a, non);
    if (Math.abs(keep - swap) > 0.25) return swap > keep ? swapped : hands;
  }

  // 2) Main du dessus = dominante (HELP : poing posé sur la paume ; NAME : doigts qui tapent d'en haut)
  const topOf = (lms) => Math.min(lms[6].y, lms[10].y, lms[0].y);
  const dy = topOf(a) - topOf(b);
  if (Math.abs(dy) > 0.02) return dy > 0 ? swapped : hands;

  // 3) Continuité avec l'image précédente
  if (prevPrimaryWrist) {
    const da = Math.hypot(a[0].x - prevPrimaryWrist.x, a[0].y - prevPrimaryWrist.y);
    const db = Math.hypot(b[0].x - prevPrimaryWrist.x, b[0].y - prevPrimaryWrist.y);
    if (db < da) return swapped;
  }
  return hands;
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
  if (normX < -0.45) return 'palm_left';
  if (normX > 0.45) return 'palm_right';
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
 * Mirrors X-axis landmark coordinates around 0.5 for left-handed users.
 * MediaPipe returns image-space coordinates; negating X around the midpoint
 * maps a left-hand gesture to its right-hand phonological equivalent.
 */
export function mirrorLandmarks(landmarks) {
  if (!landmarks) return landmarks;
  return landmarks.map(lm => ({ ...lm, x: 1.0 - lm.x }));
}

/**
 * Fonction pure d'évaluation d'un signe ASL
 */
export function evaluateSign(frameContext = {}, signSpec = null, trackerState = null, isLeftHanded = false) {
  let { hands = [], body = null, rawClassifierPred = null } = frameContext;

  if (isLeftHanded && hands.length > 0) {
    hands = hands.map(h => ({ ...h, landmarks: mirrorLandmarks(h.landmarks) }));
  }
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
  const primaryGeo = handFrameFeatures(primaryLandmarks);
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
      // CONTACT entre les mains : distance entre les DEUX POINTS LES PLUS PROCHES des deux mains,
      // rapportée à la taille de la main. Avant : poignet↔poignet / taille du visage, ce qui disait
      // « mains trop éloignées » pour NAME (mains venant de côtés opposés, doigts croisés) même au contact.
      const d2 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
      let closest = Infinity;
      for (let i = 0; i < 21; i++) {
        for (let j = 0; j < 21; j++) {
          const d = d2(h0[i], h1[j]);
          if (d < closest) closest = d;
        }
      }
      const handSize = (d2(h0[0], h0[9]) + d2(h1[0], h1[9])) / 2 || 0.1;
      const contactRel = closest / handSize;            // 0 = mains qui se touchent
      // Tolérance de contact (en longueurs de paume) : plus large pour un poing POSÉ sur une paume (HELP),
      // car vu de face la profondeur crée souvent un petit écart apparent entre les deux mains.
      const relation = spec.twoHands?.relation;
      const CONTACT_MAX = relation === 'stacked' ? 0.65 : 0.45;
      // Ancienne mesure (repère corporel) gardée pour les signes où les mains restent écartées
      const interDist = Math.min(d2(wrist0, wrist1), d2(h0[9], h1[9])) / bodyScale;
      const maxInterDist = spec.twoHands?.maxInterHandDistanceBodyScale || 0.50;
      const isContactSign = ['stacked', 'crossed', 'contact', 'touching'].includes(spec.twoHands?.relation);

      if (contactRel <= CONTACT_MAX || (!isContactSign && interDist <= maxInterDist * 1.15)) {
        // Mains en contact (ou assez proches) : 1.0 → 0.60
        const ratio = Math.min(contactRel / CONTACT_MAX, isContactSign ? 1 : interDist / maxInterDist);
        twoHandsVal = Math.max(0.60, 1.0 - 0.40 * Math.min(1, ratio));
        twoHandsHint = '2 mains coordonnées et synchronisées conformes.';
      } else {
        // Décroissance continue au-delà du contact (score qui remonte quand on rapproche les mains)
        const excess = isContactSign
          ? (contactRel - CONTACT_MAX) / CONTACT_MAX
          : (interDist - maxInterDist * 1.15) / maxInterDist;
        twoHandsVal = Math.max(0.15, 0.60 * Math.exp(-1.5 * excess));
        twoHandsHint = relation === 'stacked'
          ? 'Posez le poing directement sur la paume ouverte de l\'autre main.'
          : relation === 'crossed'
            ? 'Croisez les doigts des deux mains en X : ils doivent se toucher.'
            : 'Mains trop éloignées : rapprochez vos deux mains l\'une de l\'autre.';
      }
    } else {
      twoHandsVal = 0.25;
      twoHandsHint = '2ème main requise : placez vos deux mains dans le champ de la caméra.';
    }
  }

  addCheck({
    id: 'two_hands',
    label: requiresTwoHands ? 'Coordination 2 mains' : 'Main active détectée',
    category: 'hands',
    value: twoHandsVal,
    threshold: 0.55,
    weight: 20,
    hint: twoHandsHint,
    isMandatory: requiresTwoHands
  });

  // -------------------------------------------------------------------------
  // CHECK 2 : Configuration des Doigts (Handshape)
  // Score continu avec tolérance large sur le pouce et poids prépondérant des 4 doigts
  // -------------------------------------------------------------------------
  const expectedFingers = spec.handshape?.expectedFingers || spec.handshape?.dominant?.expectedFingers || null;
  const fingerMatches = {};
  const fingerScores = {};

  // Poids adaptés : le pouce a un poids très faible (0.05) pour éviter les faux négatifs
  const fingerWeights = {
    index: 0.24,
    middle: 0.24,
    ring: 0.20,
    pinky: 0.17,
    thumb: 0.15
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
          // Pouce « sur le côté » (forme A : HELP, SORRY) ou écarté : accepté dès qu'il n'est pas
          // en travers de la paume — la mesure « tendu » seule le voyait replié à tort.
          matchScore = thumbIsOut(primaryGeo) ? 1.0 : Math.max(0.40, Math.min(1.0, contVal / 0.45));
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
      fingerMatches[f] = matchScore >= 0.40;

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

  // Si l'auriculaire pour WATER (W) est tendu au lieu d'être plié, pénalité modérée
  if (spec.id === 'WATER' && fingerScores.pinky < 0.35) {
    handshapeScore = Math.min(handshapeScore, 0.55);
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
    threshold: 0.62, // Seuil abaissé pour tolérer la variabilité naturelle des doigts en 2D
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
  const baseMaxDist = spec.location?.maxDistanceBodyScale || spec.location?.maxStartDistanceBodyScale || 0.60;
  // Sans PoseLandmarker, le sternum est extrapolé depuis le visage : marge élargie pour chest/sternum
  const isChestAnchor = targetAnchor === 'chest' || targetAnchor === 'sternum';
  const maxAllowedDist = isChestAnchor ? Math.max(baseMaxDist, 0.72) : baseMaxDist;

  if (body && body.scale && targetAnchor !== 'neutral_space') {
    let anchorPos = null;
    if (targetAnchor === 'chin' && body.chin) anchorPos = body.chin;
    else if (targetAnchor === 'forehead' && body.forehead) anchorPos = body.forehead;
    else if (isChestAnchor && (body.sternum || body.chest)) anchorPos = body.sternum || body.chest;
    else if (targetAnchor === 'mouth' && body.mouth) anchorPos = body.mouth;

    if (anchorPos) {
      const wrist = primaryLandmarks[0];
      const indexTip = primaryLandmarks[8];
      const palmCenter = primaryLandmarks[9];

      const dWristAnchor = Math.hypot(wrist.x - anchorPos.x, wrist.y - anchorPos.y) / body.scale;
      const dTipAnchor = Math.hypot(indexTip.x - anchorPos.x, indexTip.y - anchorPos.y) / body.scale;
      const dPalmAnchor = Math.hypot(palmCenter.x - anchorPos.x, palmCenter.y - anchorPos.y) / body.scale;
      const minHandDist = Math.min(dWristAnchor, dTipAnchor, dPalmAnchor);

      if (minHandDist <= maxAllowedDist * 1.15) {
        // Entre 0.65 et 1.0 de façon continue, avec marge de 15%
        locationVal = Math.max(0.65, 1.0 - 0.35 * (minHandDist / maxAllowedDist));
      } else {
        // Décroissance continue sous 0.65, plus douce
        const excess = (minHandDist - maxAllowedDist * 1.15) / maxAllowedDist;
        locationVal = Math.max(0.15, 0.65 * Math.exp(-1.2 * excess));
        if (targetAnchor === 'chin') {
          locationHint = dTipAnchor > maxAllowedDist && indexTip.y > anchorPos.y
            ? 'Montez la main à hauteur de votre menton.'
            : 'Rapprochez vos doigts de votre menton.';
        } else if (targetAnchor === 'forehead') {
          locationHint = 'Montez votre main au niveau du front ou de la tempe.';
        } else if (isChestAnchor) {
          locationHint = 'Placez votre main au centre de votre poitrine sous le menton.';
        } else if (targetAnchor === 'mouth') {
          locationHint = 'Rapprochez votre main près de votre bouche.';
        }
      }

      // Contraintes de hauteur relative (utilise le centre de la paume pour le torse, car les doigts pointent vers le haut)
      if (spec.location?.mustBeBelowChin && body.chin && palmCenter.y < body.chin.y - 0.04) {
        locationVal *= 0.50;
        locationHint = 'Descendez la main sur votre poitrine sous le menton.';
      }
      if (spec.location?.mustBeAboveEyes && body.leftEye && indexTip.y > body.leftEye.y) {
        locationVal *= 0.50;
        locationHint = 'Montez la main au niveau du front ou de la tempe.';
      }
    }
  } else if (targetAnchor !== 'neutral_space') {
    // Fallback géométrique TOLÉRANT si body context absent
    // Plages élargies pour compenser l'absence de tracking réel du visage
    const indexTip = primaryLandmarks[8];
    const wrist = primaryLandmarks[0];

    if (targetAnchor === 'forehead') {
      locationVal = indexTip.y < 0.48 ? 0.88 : Math.max(0.25, 0.88 * Math.exp(-2.5 * (indexTip.y - 0.48)));
      if (locationVal < 0.65) locationHint = 'Montez la main vers le front ou la tempe.';
    } else if (targetAnchor === 'chin' || targetAnchor === 'mouth') {
      const targetY = 0.44;
      const diffY = Math.abs(indexTip.y - targetY);
      locationVal = diffY < 0.18 ? 0.90 : Math.max(0.25, 0.90 * Math.exp(-3.5 * (diffY - 0.18)));
      if (locationVal < 0.65) locationHint = 'Placez le bout des doigts à hauteur du menton.';
    } else if (isChestAnchor) {
      locationVal = wrist.y >= 0.40 ? 0.88 : Math.max(0.25, 0.88 * Math.exp(-3.0 * (0.40 - wrist.y)));
      if (locationVal < 0.65) locationHint = 'Descendez la main sur votre poitrine.';
    }
  }

  addCheck({
    id: 'location',
    label: `Emplacement (${targetAnchor})`,
    category: 'body',
    value: locationVal,
    threshold: 0.60,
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
        movementHint = spec.tutorTips?.movement || 'Effectuez le mouvement de la consigne.';
      }
    }
  } else if (movementSpec.type !== 'none') {
    movementVal = 0.20;
    movementHint = spec.tutorTips?.movement || 'Mouvement requis : effectuez le geste demandé.';
  }

  addCheck({
    id: 'movement',
    label: `Mouvement (${movementSpec.type})`,
    category: 'motion',
    value: movementVal,
    threshold: 0.60,
    weight: 15,
    hint: movementHint,
    isMandatory: movementSpec.type !== 'none'
  });

  // -------------------------------------------------------------------------
  // CHECK 6 (Hybride) : Probabilité du Modèle Séquentiel (indicatif, non bloquant)
  // Le modèle séquentiel étant entraîné sur 8 classes synthétiques, il enrichit le diagnostic
  // sans jamais bloquer un geste humain validé sur les 5 paramètres phonologiques réels.
  // -------------------------------------------------------------------------
  const sequencePred = frameContext.sequencePred;
  let modelProb = 1.0;
  if (sequencePred && sequencePred.probabilities && spec.type === 'word' && sequencePred.probabilities[targetKey] !== undefined) {
    modelProb = sequencePred.probabilities[targetKey] || 0.0;
    addCheck({
      id: 'sequence_model',
      label: 'Reconnaissance IA Séquentielle',
      category: 'ai',
      value: modelProb,
      threshold: 0.50,
      weight: 5,
      hint: modelProb >= 0.50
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
    // Si un check obligatoire échoue, le score global est plafonné (< 0.70)
    // Facteur de pénalité plus doux pour permettre la progression continue
    const mandatoryChecks = checks.filter(c => c.isMandatory);
    const mandatoryFactor = mandatoryChecks.reduce((prod, c) => {
      const ratio = Math.min(1.0, c.value / c.threshold);
      return prod * (0.45 + 0.55 * ratio);
    }, 1.0);

    finalContinuousScore = Math.min(0.68, rawScore) * mandatoryFactor;
  }

  finalContinuousScore = Math.max(0.0, Math.min(1.0, Number(finalContinuousScore.toFixed(3))));

  // Détermination du statut strict hybride :
  // Tous les checks phonologiques obligatoires passent ET score continu >= 0.72
  let status = 'searching';
  if (allMandatoryPassed && finalContinuousScore >= 0.72) {
    status = 'validated';
  } else if (finalContinuousScore >= 0.35) {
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
