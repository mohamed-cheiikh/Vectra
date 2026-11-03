/**
 * SignCoach MR — Fusion Multimodale & Repère Corporel Invariant (Phase 2)
 * Extrait les points d'ancrage anatomiques (Menton, Bouche, Front, Épaules, Sternum)
 * et exprime la position des mains de façon invariante à la distance caméra.
 */

export class BodyFrame {
  /**
   * Construit un repère corporel à partir des détections MediaPipe
   * @param {Object} rawDetections { face: Object, pose: Object, hands: Array }
   * @param {number} frameWidth Largeur vidéo
   * @param {number} frameHeight Hauteur vidéo
   */
  static extract({ face = null, pose = null, hands = [] }, frameWidth = 640, frameHeight = 480) {
    let chin = null;
    let mouth = null;
    let forehead = null;
    let leftEye = null;
    let rightEye = null;
    let leftShoulder = null;
    let rightShoulder = null;
    let sternum = null;
    let scale = 0.15; // Échelle par défaut si visage/épaules non détectés

    // 1. Extraction Repères Visage (FaceLandmarker)
    if (face && face.faceLandmarks && face.faceLandmarks.length > 0) {
      const fl = face.faceLandmarks[0];
      // Indices standards MediaPipe FaceMesh (468 points)
      // 152 = Menton (Chin tip)
      // 10 = Front supérieur (Forehead center)
      // 13 = Lèvre supérieure (Mouth center upper)
      // 33 = Oeil gauche externe
      // 263 = Oeil droit externe
      if (fl[152]) chin = { x: fl[152].x, y: fl[152].y, z: fl[152].z || 0 };
      if (fl[10]) forehead = { x: fl[10].x, y: fl[10].y, z: fl[10].z || 0 };
      if (fl[13]) mouth = { x: fl[13].x, y: fl[13].y, z: fl[13].z || 0 };
      if (fl[33]) leftEye = { x: fl[33].x, y: fl[33].y, z: fl[33].z || 0 };
      if (fl[263]) rightEye = { x: fl[263].x, y: fl[263].y, z: fl[263].z || 0 };

      if (leftEye && rightEye) {
        // Distance inter-oculaire = étalon d'échelle métrique invariant à la distance
        const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
        if (eyeDist > 0.04) {
          scale = eyeDist * 2.2; // ~ Taille du visage d'une tempe à l'autre
        }
      }
    }

    // 2. Extraction Repères Tronc & Épaules (PoseLandmarker)
    if (pose && pose.landmarks && pose.landmarks.length > 0) {
      const pl = pose.landmarks[0];
      // 11 = Épaule gauche, 12 = Épaule droite
      if (pl[11]) leftShoulder = { x: pl[11].x, y: pl[11].y, z: pl[11].z || 0 };
      if (pl[12]) rightShoulder = { x: pl[12].x, y: pl[12].y, z: pl[12].z || 0 };

      if (leftShoulder && rightShoulder) {
        // Centre du sternum / poitrine = miroir médian entre les épaules décalé vers le bas
        sternum = {
          x: (leftShoulder.x + rightShoulder.x) * 0.5,
          y: (leftShoulder.y + rightShoulder.y) * 0.5 + 0.08,
          z: ((leftShoulder.z || 0) + (rightShoulder.z || 0)) * 0.5
        };

        const shoulderWidth = Math.hypot(rightShoulder.x - leftShoulder.x, rightShoulder.y - leftShoulder.y);
        if (shoulderWidth > 0.10) {
          scale = shoulderWidth * 0.55;
        }
      }
    }

    // 3. Fallback géométrique réaliste si Face/Pose non encore détectés (cadre webcam usuel)
    if (!forehead && !chin) {
      forehead = { x: 0.50, y: 0.22, z: 0 };
      leftEye = { x: 0.46, y: 0.28, z: 0 };
      rightEye = { x: 0.54, y: 0.28, z: 0 };
      mouth = { x: 0.50, y: 0.38, z: 0 };
      chin = { x: 0.50, y: 0.44, z: 0 };
      sternum = { x: 0.50, y: 0.70, z: 0 };
      scale = 0.22;
    } else if (!chin && forehead) {
      chin = { x: forehead.x, y: forehead.y + scale * 1.2, z: forehead.z };
    }
    if (!sternum && chin) {
      sternum = { x: chin.x, y: chin.y + scale * 1.5, z: chin.z };
    }

    // 4. Analyse Spatiale des Mains par rapport au Repère Corporel
    const handMetrics = [];
    for (let i = 0; i < hands.length; i++) {
      const hLms = hands[i].landmarks || hands[i];
      if (!hLms || hLms.length !== 21) continue;

      const wrist = hLms[0];
      const indexTip = hLms[8];
      const palmCenter = hLms[9];

      let dChin = 999;
      let dMouth = 999;
      let dForehead = 999;
      let dSternum = 999;
      let heightRelativeToChin = 0; // négatif = au-dessus du menton, positif = en dessous

      if (chin) {
        dChin = Math.min(
          Math.hypot(indexTip.x - chin.x, indexTip.y - chin.y),
          Math.hypot(palmCenter.x - chin.x, palmCenter.y - chin.y)
        ) / scale;
        heightRelativeToChin = (indexTip.y - chin.y) / scale;
      }
      if (mouth) {
        dMouth = Math.hypot(indexTip.x - mouth.x, indexTip.y - mouth.y) / scale;
      }
      if (forehead) {
        dForehead = Math.hypot(indexTip.x - forehead.x, indexTip.y - forehead.y) / scale;
      }
      if (sternum) {
        dSternum = Math.hypot(palmCenter.x - sternum.x, palmCenter.y - sternum.y) / scale;
      }

      handMetrics.push({
        index: i,
        wrist,
        indexTip,
        palmCenter,
        distToChin: Number(dChin.toFixed(3)),
        distToMouth: Number(dMouth.toFixed(3)),
        distToForehead: Number(dForehead.toFixed(3)),
        distToSternum: Number(dSternum.toFixed(3)),
        heightRelativeToChin: Number(heightRelativeToChin.toFixed(3))
      });
    }

    // 5. Distance et Relation Inter-Mains (Two Hands)
    let interHandDistance = 999;
    let verticalOrder = 'none';

    if (handMetrics.length >= 2) {
      const h0 = handMetrics[0];
      const h1 = handMetrics[1];
      interHandDistance = Math.hypot(h0.wrist.x - h1.wrist.x, h0.wrist.y - h1.wrist.y) / scale;
      verticalOrder = h0.wrist.y < h1.wrist.y ? 'hand0_above_hand1' : 'hand1_above_hand0';
    }

    return {
      chin,
      mouth,
      forehead,
      leftEye,
      rightEye,
      leftShoulder,
      rightShoulder,
      sternum,
      chest: sternum, // Alias direct pour les spécifications phonologiques
      scale: Number(scale.toFixed(4)),
      handMetrics,
      interHandDistance: Number(interHandDistance.toFixed(3)),
      verticalOrder
    };
  }
}

/**
 * Fonction pratique d'extraction du repère corporel
 */
export function extractBodyFrame(video = null, hands = [], other = {}) {
  const width = video?.videoWidth || 640;
  const height = video?.videoHeight || 480;
  return BodyFrame.extract({
    face: other?.face || null,
    pose: other?.pose || null,
    hands: hands || []
  }, width, height);
}

/**
 * Lissage temporel des ancres corporelles par Moyenne Mobile Exponentielle (EMA)
 * Évite le scintillement des ancres quand la détection visage est intermittente.
 * alpha = 0.25 : réponse rapide aux vrais mouvements, filtre le bruit frame-à-frame
 */
export class BodyFrameSmoother {
  constructor(alpha = 0.25) {
    this._alpha = alpha;
    this._prev = null;
  }

  /** Applique l'EMA sur le résultat brut de BodyFrame.extract() */
  smooth(raw) {
    if (!this._prev) {
      this._prev = { ...raw };
      return raw;
    }
    const a = this._alpha;
    const lerp = (p, r) => (p !== null && r !== null) ? p * (1 - a) + r * a : (r ?? p);
    const lerpPt = (p, r) => {
      if (!r) return p;
      if (!p) return r;
      return { x: lerp(p.x, r.x), y: lerp(p.y, r.y), z: lerp((p.z||0), (r.z||0)) };
    };

    const smoothed = {
      ...raw,
      scale:    lerp(this._prev.scale,    raw.scale),
      chin:     lerpPt(this._prev.chin,     raw.chin),
      mouth:    lerpPt(this._prev.mouth,    raw.mouth),
      forehead: lerpPt(this._prev.forehead, raw.forehead),
      leftEye:  lerpPt(this._prev.leftEye,  raw.leftEye),
      rightEye: lerpPt(this._prev.rightEye, raw.rightEye),
      sternum:  lerpPt(this._prev.sternum,  raw.sternum),
      chest:    lerpPt(this._prev.chest,    raw.chest),
    };

    this._prev = smoothed;
    return smoothed;
  }

  reset() { this._prev = null; }
}
