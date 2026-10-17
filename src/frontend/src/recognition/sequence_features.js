/**
 * SignCoach MR — Extracteur de Caractéristiques Séquentielles Invariantes (Phase 3)
 * Inspiré des architectures de pointe Kaggle GISLR (Google Isolated Sign Language Recognition).
 * 
 * Normalisations :
 * 1. Échantillonnage temporel invariant : interpolation linéaire à T = 32 frames.
 * 2. Repère corporel invariant : coordonnées centrées sur le menton / sternum et normalisées par l'échelle corporelle.
 * 3. Caractéristiques cinématiques : vitesses instantanées (dx/dt, dy/dt), distances par paires et angles articulaires.
 * 4. Support gaucher / miroir automatique.
 */

export const SEQUENCE_LENGTH = 32;
export const VOCAB_CLASSES = [
  'HELLO', 'THANK_YOU', 'PLEASE', 'HELP',
  'SORRY', 'NAME', 'WATER', 'YES', 'OTHER'
];

/**
 * Interpole une séquence temporelle de frames à une longueur fixe T = 32
 */
export function resampleSequence(frames, targetLength = SEQUENCE_LENGTH) {
  if (!frames || frames.length === 0) return [];
  if (frames.length === targetLength) return frames;
  if (frames.length === 1) {
    return Array.from({ length: targetLength }, () => frames[0]);
  }

  const resampled = [];
  const srcLen = frames.length;

  for (let i = 0; i < targetLength; i++) {
    const srcIdx = (i / (targetLength - 1)) * (srcLen - 1);
    const low = Math.floor(srcIdx);
    const high = Math.min(srcLen - 1, Math.ceil(srcIdx));
    const alpha = srcIdx - low;

    if (low === high || alpha === 0) {
      resampled.push(frames[low]);
    } else {
      // Interpolation linéaire entre frames[low] et frames[high]
      const fLow = frames[low];
      const fHigh = frames[high];

      const interpHands = [];
      const numHands = Math.max(fLow.hands?.length || 0, fHigh.hands?.length || 0);

      for (let h = 0; h < numHands; h++) {
        const hLow = fLow.hands?.[h] || fHigh.hands?.[h];
        const hHigh = fHigh.hands?.[h] || fLow.hands?.[h];
        if (!hLow && !hHigh) continue;

        const lmsLow = hLow.landmarks || hLow;
        const lmsHigh = hHigh.landmarks || hHigh;

        if (Array.isArray(lmsLow) && Array.isArray(lmsHigh)) {
          const blended = [];
          for (let p = 0; p < 21; p++) {
            const p1 = lmsLow[p] || { x: 0.5, y: 0.5, z: 0 };
            const p2 = lmsHigh[p] || { x: 0.5, y: 0.5, z: 0 };
            blended.push({
              x: p1.x + (p2.x - p1.x) * alpha,
              y: p1.y + (p2.y - p1.y) * alpha,
              z: (p1.z || 0) + ((p2.z || 0) - (p1.z || 0)) * alpha
            });
          }
          interpHands.push(blended);
        }
      }

      resampled.push({
        timestamp: fLow.timestamp + (fHigh.timestamp - fLow.timestamp) * alpha,
        hands: interpHands,
        body: fLow.body || fHigh.body
      });
    }
  }

  return resampled;
}

/**
 * Extrait le vecteur de descripteurs normalisé (32 frames x 24 caractéristiques = 768 flottants)
 */
export function extractSequenceFeatures(rawFrames, isLeftHanded = false) {
  const frames = resampleSequence(rawFrames, SEQUENCE_LENGTH);
  const features = new Float32Array(SEQUENCE_LENGTH * 24);
  const flipX = isLeftHanded ? -1 : 1;

  for (let t = 0; t < SEQUENCE_LENGTH; t++) {
    const f = frames[t];
    const prevF = t > 0 ? frames[t - 1] : f;
    const dt = Math.max(0.016, ((f.timestamp - prevF.timestamp) || 33) / 1000);

    const primaryHand = f.hands?.[0]?.landmarks || f.hands?.[0] || null;
    const secondaryHand = f.hands?.[1]?.landmarks || f.hands?.[1] || null;
    const prevPrimary = prevF.hands?.[0]?.landmarks || prevF.hands?.[0] || primaryHand;

    const body = f.body || null;
    const anchor = body?.chin || body?.sternum || { x: 0.5, y: 0.5, z: 0 };
    const scale = body?.scale || 0.20;

    const offset = t * 24;

    if (primaryHand && primaryHand.length === 21) {
      const wrist = primaryHand[0];
      const indexTip = primaryHand[8];
      const middleTip = primaryHand[12];
      const thumbTip = primaryHand[4];
      const pinkyTip = primaryHand[20];

      // 1. Position du poignet relative à l'ancre corporelle
      features[offset + 0] = ((wrist.x - anchor.x) * flipX) / scale;
      features[offset + 1] = (wrist.y - anchor.y) / scale;

      // 2. Position du bout de l'index relative au poignet
      features[offset + 2] = ((indexTip.x - wrist.x) * flipX) / scale;
      features[offset + 3] = (indexTip.y - wrist.y) / scale;

      // 3. Position du bout du pouce relative au poignet
      features[offset + 4] = ((thumbTip.x - wrist.x) * flipX) / scale;
      features[offset + 5] = (thumbTip.y - wrist.y) / scale;

      // 4. Position du bout de l'auriculaire relative au poignet
      features[offset + 6] = ((pinkyTip.x - wrist.x) * flipX) / scale;
      features[offset + 7] = (pinkyTip.y - wrist.y) / scale;

      // 5. Vitesses instantanées du poignet et de l'index
      if (prevPrimary) {
        features[offset + 8] = (((wrist.x - prevPrimary[0].x) * flipX) / dt) / scale;
        features[offset + 9] = ((wrist.y - prevPrimary[0].y) / dt) / scale;
        features[offset + 10] = (((indexTip.x - prevPrimary[8].x) * flipX) / dt) / scale;
        features[offset + 11] = ((indexTip.y - prevPrimary[8].y) / dt) / scale;
      }

      // 6. Distances clés intra-main (ouverture, écartements)
      features[offset + 12] = Math.hypot(thumbTip.x - pinkyTip.x, thumbTip.y - pinkyTip.y) / scale;
      features[offset + 13] = Math.hypot(indexTip.x - pinkyTip.x, indexTip.y - pinkyTip.y) / scale;
      features[offset + 14] = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y) / scale;
      features[offset + 15] = Math.hypot(indexTip.x - middleTip.x, indexTip.y - middleTip.y) / scale;

      // 7. Distances aux cibles anatomiques (Menton, Bouche, Front, Poitrine)
      features[offset + 16] = body?.chin ? Math.hypot(indexTip.x - body.chin.x, indexTip.y - body.chin.y) / scale : 1.0;
      features[offset + 17] = body?.mouth ? Math.hypot(indexTip.x - body.mouth.x, indexTip.y - body.mouth.y) / scale : 1.0;
      features[offset + 18] = body?.forehead ? Math.hypot(indexTip.x - body.forehead.x, indexTip.y - body.forehead.y) / scale : 1.0;
      features[offset + 19] = body?.sternum ? Math.hypot(wrist.x - body.sternum.x, wrist.y - body.sternum.y) / scale : 1.0;

      // 8. Coordination 2 mains
      if (secondaryHand && secondaryHand.length === 21) {
        features[offset + 20] = 1.0; // Présence 2ème main
        features[offset + 21] = Math.hypot(wrist.x - secondaryHand[0].x, wrist.y - secondaryHand[0].y) / scale;
        features[offset + 22] = ((wrist.y - secondaryHand[0].y) / scale); // Ordre vertical
        features[offset + 23] = Math.hypot(indexTip.x - secondaryHand[8].x, indexTip.y - secondaryHand[8].y) / scale; // Croisement
      } else {
        features[offset + 20] = 0.0;
        features[offset + 21] = 2.0;
        features[offset + 22] = 0.0;
        features[offset + 23] = 2.0;
      }
    }
  }

  return features;
}
