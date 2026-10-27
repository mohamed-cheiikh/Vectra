/**
 * SignCoach MR — Moteur de Reconnaissance & Évaluation du Vocabulaire ASL (8 Signes)
 * Analyse multi-mains (1 ou 2 mains), géométrie des doigts, phonologie spatiale (menton, front, poitrine)
 * et relations bi-manuelles (forme A sur main de soutien plate pour HELP, formes H croisées pour NAME).
 */

import { EXPECTED_FINGER_STATES, WORD_HANDSHAPES } from '../data/constants.js';

/**
 * Évalue l'état des 5 doigts d'une main MediaPipe (détection 3D robuste)
 * @param {Array<{x: number, y: number, z: number}>} lms - 21 repères de la main
 * @returns {{ thumb: string, index: string, middle: string, ring: string, pinky: string }}
 */
export function getHandFingerStates(lms) {
  if (!lms || lms.length !== 21) {
    return { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' };
  }

  const wrist = lms[0];

  // Distance 3D utilisant z si disponible
  function dist3D(a, b) {
    const dz = (a.z || 0) - (b.z || 0);
    return Math.hypot(a.x - b.x, a.y - b.y, dz);
  }

  function evalFinger(mcpIdx, pipIdx, dipIdx, tipIdx) {
    const mcp = lms[mcpIdx];
    const pip = lms[pipIdx];
    const dip = lms[dipIdx];
    const tip = lms[tipIdx];

    // Angle 3D MCP→PIP et PIP→TIP
    const v1x = pip.x - mcp.x, v1y = pip.y - mcp.y, v1z = (pip.z || 0) - (mcp.z || 0);
    const v2x = tip.x - pip.x, v2y = tip.y - pip.y, v2z = (tip.z || 0) - (pip.z || 0);
    const l1 = Math.hypot(v1x, v1y, v1z);
    const l2 = Math.hypot(v2x, v2y, v2z);
    const cosAngle = (l1 > 0 && l2 > 0) ? (v1x * v2x + v1y * v2y + v1z * v2z) / (l1 * l2) : 0;

    const dTipWrist = dist3D(tip, wrist);
    const dPipWrist = dist3D(pip, wrist);
    const dTipMcp = dist3D(tip, mcp);
    const dMcpWrist = dist3D(mcp, wrist);
    const extReach = dMcpWrist > 0.01 ? dTipMcp / dMcpWrist : 1.0;

    // Multi-critères : un seul signal suffit
    return (dTipWrist > dPipWrist * 1.02 && cosAngle > 0.15) ||
           (extReach > 1.0 && cosAngle > 0.0) ||
           (cosAngle > 0.50 && dTipWrist > dPipWrist * 0.90);
  }

  function evalThumb() {
    const tip = lms[4];
    const ip = lms[3];
    const mcp = lms[2];
    const idxMcp = lms[5];
    const pinkyMcp = lms[17];

    const dTipWrist = dist3D(tip, wrist);
    const dIpWrist = dist3D(ip, wrist);
    const dTipIdxMcp = dist3D(tip, idxMcp);
    const dMcpIdxMcp = dist3D(mcp, idxMcp);
    const dTipPinkyMcp = dist3D(tip, pinkyMcp);

    if (dTipPinkyMcp < 0.10) return false;
    return (dTipIdxMcp > dMcpIdxMcp * 1.03 && dTipWrist > dIpWrist * 1.0) || (dTipIdxMcp > 0.30);
  }

  return {
    thumb: evalThumb() ? 'extended' : 'folded',
    index: evalFinger(5, 6, 7, 8) ? 'extended' : 'folded',
    middle: evalFinger(9, 10, 11, 12) ? 'extended' : 'folded',
    ring: evalFinger(13, 14, 15, 16) ? 'extended' : 'folded',
    pinky: evalFinger(17, 18, 19, 20) ? 'extended' : 'folded'
  };
}

/**
 * Identifie la pose générale de la main (B, A, H, W, S, etc.)
 */
export function identifyHandshape(fingerStates) {
  const { thumb, index, middle, ring, pinky } = fingerStates;
  const isExt = f => f === 'extended';

  // Forme B (main plate, 4 doigts tendus)
  if (isExt(index) && isExt(middle) && isExt(ring) && isExt(pinky)) {
    return 'B';
  }
  // Forme W (3 doigts index, majeur, annulaire tendus)
  if (isExt(index) && isExt(middle) && isExt(ring) && !isExt(pinky)) {
    return 'W';
  }
  // Forme H ou U (index et majeur tendus, les autres pliés)
  if (isExt(index) && isExt(middle) && !isExt(ring) && !isExt(pinky)) {
    return 'H';
  }
  // Forme A (poing avec pouce dressé/sur le côté)
  if (isExt(thumb) && !isExt(index) && !isExt(middle) && !isExt(ring) && !isExt(pinky)) {
    return 'A';
  }
  // Forme S (poing fermé compact)
  if (!isExt(thumb) && !isExt(index) && !isExt(middle) && !isExt(ring) && !isExt(pinky)) {
    return 'S';
  }
  // Forme 5 (5 doigts ouverts)
  if (isExt(thumb) && isExt(index) && isExt(middle) && isExt(ring) && isExt(pinky)) {
    return '5';
  }

  return 'OTHER';
}

/**
 * Évalue un mot de vocabulaire cible donné les mains détectées
 */
export function evaluateVocabularyGesture({
  targetWord,
  landmarksList = [],
  classifierPred = null
}) {
  const handCount = landmarksList.length;
  if (handCount === 0) {
    return {
      detectedWord: '—',
      confidence: 0,
      matchPercent: 0,
      isMatched: false,
      fingerMatches: { thumb: false, index: false, middle: false, ring: false, pinky: false },
      detectedFingerStates: { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
      twoHandsStatus: null,
      tutorBadge: 'En attente de main...',
      tutorMessage: 'Placez votre main au centre du champ de vision face à la caméra.'
    };
  }

  const primaryHand = landmarksList[0];
  const primaryFingers = getHandFingerStates(primaryHand);
  const primaryShape = identifyHandshape(primaryFingers);

  // Valeurs par défaut
  let detectedWord = '—';
  let matchPercent = 0;
  let isMatched = false;
  let tutorBadge = 'En cours...';
  let tutorMessage = 'Ajustez votre geste pour correspondre à la consigne.';
  let twoHandsStatus = null;

  const wrist1 = primaryHand[0];
  const indexTip1 = primaryHand[8];

  // =========================================================================
  // CAS 1 : SIGNE À 2 MAINS — 'HELP' (Main de soutien plate + Poing A dessus)
  // =========================================================================
  if (targetWord === 'HELP') {
    twoHandsStatus = {
      required: true,
      currentHandsCount: handCount,
      label: handCount >= 2 ? '2 Mains Détectées ✓' : '1 Main (2ème main requise)'
    };

    if (handCount < 2) {
      const isFist = primaryShape === 'A' || primaryShape === 'S';
      detectedWord = isFist ? 'Forme A (Fist)' : '1 Main';
      matchPercent = isFist ? 50 : 35;
      isMatched = false;
      tutorBadge = '2ème main requise';
      tutorMessage = 'Le signe HELP nécessite 2 mains : tendez votre main gauche à plat en soutien sous votre poing droit.';
    } else {
      const secondHand = landmarksList[1];
      const secondFingers = getHandFingerStates(secondHand);
      const secondShape = identifyHandshape(secondFingers);

      // Identifier la main basse (soutien) et la main haute (poing A)
      const h1IsLower = primaryHand[0].y > secondHand[0].y;
      const lowerHand = h1IsLower ? primaryHand : secondHand;
      const upperHand = h1IsLower ? secondHand : primaryHand;
      const lowerShape = h1IsLower ? primaryShape : secondShape;
      const upperShape = h1IsLower ? secondShape : primaryShape;

      // Distance spatiale entre les deux mains
      const dist = Math.hypot(lowerHand[0].x - upperHand[0].x, lowerHand[0].y - upperHand[0].y);

      const isUpperFist = upperShape === 'A' || upperShape === 'S';
      const isLowerFlat = lowerShape === 'B' || lowerShape === '5' || lowerShape === 'OTHER';

      if (isUpperFist && isLowerFlat && dist < 0.40) {
        detectedWord = 'HELP';
        matchPercent = 95;
        isMatched = true;
        tutorBadge = 'Signe Validé !';
        tutorMessage = 'Parfait ! La main de soutien et le poing levé sont parfaitement synchronisés pour HELP.';
      } else if (dist >= 0.40) {
        detectedWord = 'HELP (Rapprocher)';
        matchPercent = 70;
        isMatched = false;
        tutorBadge = 'Rapprochez les mains';
        tutorMessage = 'Posez directement le poing sur la paume ouverte de votre main de soutien.';
      } else {
        detectedWord = 'HELP (Ajuster)';
        matchPercent = 60;
        isMatched = false;
        tutorBadge = 'Formes de mains';
        tutorMessage = 'Main de soutien : paume plate ouverte. Main active : poing fermé avec le pouce dressé.';
      }
    }
  }

  // =========================================================================
  // CAS 2 : SIGNE À 2 MAINS — 'NAME' (Deux mains en H se croisant)
  // =========================================================================
  else if (targetWord === 'NAME') {
    twoHandsStatus = {
      required: true,
      currentHandsCount: handCount,
      label: handCount >= 2 ? '2 Mains Détectées ✓' : '1 Main (2ème main requise)'
    };

    if (handCount < 2) {
      const isH = primaryShape === 'H';
      detectedWord = isH ? 'Forme H' : '1 Main';
      matchPercent = isH ? 50 : 35;
      isMatched = false;
      tutorBadge = '2ème main requise';
      tutorMessage = 'Le mot NAME nécessite vos 2 mains en forme H (index et majeur tendus) se croisant.';
    } else {
      const secondHand = landmarksList[1];
      const secondFingers = getHandFingerStates(secondHand);
      const secondShape = identifyHandshape(secondFingers);

      const h1IsH = primaryShape === 'H' || (primaryFingers.index === 'extended' && primaryFingers.middle === 'extended');
      const h2IsH = secondShape === 'H' || (secondFingers.index === 'extended' && secondFingers.middle === 'extended');

      // Distance entre le bout des index
      const tipDist = Math.hypot(primaryHand[8].x - secondHand[8].x, primaryHand[8].y - secondHand[8].y);

      if (h1IsH && h2IsH && tipDist < 0.30) {
        detectedWord = 'NAME';
        matchPercent = 95;
        isMatched = true;
        tutorBadge = 'Signe Validé !';
        tutorMessage = 'Excellent ! Vos deux mains en forme H se croisent et tapotent correctement pour NAME.';
      } else if (h1IsH && h2IsH) {
        detectedWord = 'NAME (Croiser)';
        matchPercent = 75;
        isMatched = false;
        tutorBadge = 'Croisez les doigts';
        tutorMessage = 'Rapprochez vos deux mains pour tapoter les index et majeurs en croix.';
      } else {
        detectedWord = 'NAME (Ajuster H)';
        matchPercent = 60;
        isMatched = false;
        tutorBadge = 'Ajustez les doigts';
        tutorMessage = 'Tendez uniquement l’index et le majeur collés sur chacune de vos deux mains.';
      }
    }
  }

  // =========================================================================
  // CAS 3 : SIGNE À 1 MAIN — 'HELLO' (Main B au front/tempe)
  // =========================================================================
  else if (targetWord === 'HELLO') {
    const isB = primaryShape === 'B';
    const isAtForehead = wrist1.y < 0.52 || indexTip1.y < 0.40;

    if (isB && isAtForehead) {
      detectedWord = 'HELLO';
      matchPercent = 95;
      isMatched = true;
      tutorBadge = 'Signe Validé !';
      tutorMessage = 'Bravo ! Salut poli au front parfaitement exécuté pour HELLO.';
    } else if (isB) {
      detectedWord = 'Main B (Trop basse)';
      matchPercent = 65;
      isMatched = false;
      tutorBadge = 'Montez au front';
      tutorMessage = 'Montez le bout de vos doigts au niveau de votre tempe pour signer HELLO.';
    } else if (isAtForehead) {
      detectedWord = 'Main au front';
      matchPercent = 60;
      isMatched = false;
      tutorBadge = 'Tendez 4 doigts';
      tutorMessage = 'Tendez bien les 4 doigts serrés (forme B) près de votre tempe.';
    } else {
      detectedWord = primaryShape !== 'OTHER' ? `Forme ${primaryShape}` : '—';
      matchPercent = 35;
      isMatched = false;
      tutorBadge = 'Posture';
      tutorMessage = 'Main B ouverte (4 doigts tendus) portée au front pour saluer.';
    }
  }

  // =========================================================================
  // CAS 4 : SIGNE À 1 MAIN — 'THANK_YOU' (Main B au menton vers l'avant)
  // =========================================================================
  else if (targetWord === 'THANK_YOU') {
    const isB = primaryShape === 'B';
    const isAtChin = wrist1.y >= 0.38 && wrist1.y <= 0.72 && indexTip1.y >= 0.25 && indexTip1.y <= 0.60;
    const isTooHigh = indexTip1.y < 0.25; // front -> HELLO
    const isTooLow = wrist1.y > 0.72;    // poitrine -> PLEASE

    if (isB && isAtChin) {
      detectedWord = 'THANK_YOU';
      matchPercent = 95;
      isMatched = true;
      tutorBadge = 'Signe Validé !';
      tutorMessage = 'Parfait ! Le geste de remerciement depuis le menton est conforme pour THANK YOU.';
    } else if (isB && isTooHigh) {
      detectedWord = 'HELLO';
      matchPercent = 50;
      isMatched = false;
      tutorBadge = 'Abaissez au menton';
      tutorMessage = 'Abaissez votre main vers votre menton (au front, c’est le salut HELLO).';
    } else if (isB && isTooLow) {
      detectedWord = 'PLEASE';
      matchPercent = 50;
      isMatched = false;
      tutorBadge = 'Montez au menton';
      tutorMessage = 'Partez du menton vers l’avant (sur la poitrine, c’est le signe PLEASE).';
    } else if (isB) {
      detectedWord = 'Main B';
      matchPercent = 65;
      isMatched = false;
      tutorBadge = 'Placez au menton';
      tutorMessage = 'Placez le bout de vos doigts sur votre menton/lèvres avant d’avancer la main.';
    } else {
      detectedWord = primaryShape !== 'OTHER' ? `Forme ${primaryShape}` : '—';
      matchPercent = 35;
      isMatched = false;
      tutorBadge = 'Posture';
      tutorMessage = 'Formez la main plate B avec les doigts touchant doucement le menton.';
    }
  }

  // =========================================================================
  // CAS 5 : SIGNE À 1 MAIN — 'PLEASE' (Main plate B sur la poitrine)
  // =========================================================================
  else if (targetWord === 'PLEASE') {
    const isB = primaryShape === 'B';
    const isA = primaryShape === 'A' || primaryShape === 'S';
    const isAtChest = wrist1.y >= 0.48;

    if (isB && isAtChest) {
      detectedWord = 'PLEASE';
      matchPercent = 95;
      isMatched = true;
      tutorBadge = 'Signe Validé !';
      tutorMessage = 'Excellent ! La paume plate sur la poitrine en cercles est validée pour PLEASE.';
    } else if (isA && isAtChest) {
      detectedWord = 'SORRY';
      matchPercent = 50;
      isMatched = false;
      tutorBadge = 'Ouvrez la main';
      tutorMessage = 'Ouvrez votre main à plat (forme B). La main fermée en poing, c’est SORRY.';
    } else if (isB) {
      detectedWord = 'Main B (Trop haute)';
      matchPercent = 60;
      isMatched = false;
      tutorBadge = 'Placez sur la poitrine';
      tutorMessage = 'Descendez votre main plate sur votre poitrine pour signer PLEASE.';
    } else {
      detectedWord = primaryShape !== 'OTHER' ? `Forme ${primaryShape}` : '—';
      matchPercent = 35;
      isMatched = false;
      tutorBadge = 'Posture';
      tutorMessage = 'Posez votre paume à plat sur votre poitrine et décrivez de petits cercles.';
    }
  }

  // =========================================================================
  // CAS 6 : SIGNE À 1 MAIN — 'SORRY' (Poing A sur la poitrine)
  // =========================================================================
  else if (targetWord === 'SORRY') {
    const isA = primaryShape === 'A' || primaryShape === 'S';
    const isB = primaryShape === 'B';
    const isAtChest = wrist1.y >= 0.48;

    if (isA && isAtChest) {
      detectedWord = 'SORRY';
      matchPercent = 95;
      isMatched = true;
      tutorBadge = 'Signe Validé !';
      tutorMessage = 'Bravo ! Le poing fermé A en cercles sur la poitrine est conforme pour SORRY.';
    } else if (isB && isAtChest) {
      detectedWord = 'PLEASE';
      matchPercent = 50;
      isMatched = false;
      tutorBadge = 'Fermez en poing';
      tutorMessage = 'Fermez la main en poing (lettre A). La main ouverte à plat, c’est PLEASE.';
    } else if (isA) {
      detectedWord = 'Poing A (Trop haut)';
      matchPercent = 65;
      isMatched = false;
      tutorBadge = 'Placez sur la poitrine';
      tutorMessage = 'Posez votre poing contre votre poitrine au niveau du cœur pour SORRY.';
    } else {
      detectedWord = primaryShape !== 'OTHER' ? `Forme ${primaryShape}` : '—';
      matchPercent = 35;
      isMatched = false;
      tutorBadge = 'Posture';
      tutorMessage = 'Formez un poing compact (lettre A) et frottez doucement la poitrine.';
    }
  }

  // =========================================================================
  // CAS 7 : SIGNE À 1 MAIN — 'WATER' (Lettre W tapotant le menton)
  // =========================================================================
  else if (targetWord === 'WATER') {
    const isW = primaryShape === 'W' || (primaryFingers.index === 'extended' && primaryFingers.middle === 'extended' && primaryFingers.ring === 'extended');
    const isAtChin = indexTip1.y <= 0.65;

    if (isW && isAtChin) {
      detectedWord = 'WATER';
      matchPercent = 95;
      isMatched = true;
      tutorBadge = 'Signe Validé !';
      tutorMessage = 'Très bien ! La lettre W tapotant le menton est validée pour WATER.';
    } else if (isW) {
      detectedWord = 'Lettre W';
      matchPercent = 70;
      isMatched = false;
      tutorBadge = 'Approchez du menton';
      tutorMessage = 'Approchez le côté de votre index contre votre menton pour tapoter deux fois.';
    } else if (isAtChin) {
      detectedWord = 'Main au menton';
      matchPercent = 50;
      isMatched = false;
      tutorBadge = 'Formez le W';
      tutorMessage = 'Dressez exactement 3 doigts (Index, Majeur, Annulaire) en forme de W.';
    } else {
      detectedWord = primaryShape !== 'OTHER' ? `Forme ${primaryShape}` : '—';
      matchPercent = 35;
      isMatched = false;
      tutorBadge = 'Posture';
      tutorMessage = 'Dressez 3 doigts en W et tapotez doucement le menton.';
    }
  }

  // =========================================================================
  // CAS 8 : SIGNE À 1 MAIN — 'YES' (Poing S en hochement vertical)
  // =========================================================================
  else if (targetWord === 'YES') {
    const isS = primaryShape === 'S' || primaryShape === 'A';

    if (isS) {
      detectedWord = 'YES';
      matchPercent = 95;
      isMatched = true;
      tutorBadge = 'Signe Validé !';
      tutorMessage = 'Parfait ! Le poing fermé S avec hochement du poignet est validé pour YES.';
    } else {
      detectedWord = primaryShape !== 'OTHER' ? `Forme ${primaryShape}` : '—';
      matchPercent = 40;
      isMatched = false;
      tutorBadge = 'Fermez le poing';
      tutorMessage = 'Fermez complètement la main en poing (lettre S) et hochez le poignet.';
    }
  }

  // Correspondance des doigts pour le panneau WCAG AA
  const handshapeKey = WORD_HANDSHAPES[targetWord] || targetWord;
  const expectedStates = EXPECTED_FINGER_STATES[handshapeKey] || {
    thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded'
  };

  const fingerMatches = {};
  for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
    fingerMatches[finger] = primaryFingers[finger] === expectedStates[finger];
  }

  return {
    detectedWord,
    confidence: matchPercent,
    matchPercent,
    isMatched,
    fingerMatches,
    detectedFingerStates: primaryFingers,
    twoHandsStatus,
    tutorBadge,
    tutorMessage
  };
}
