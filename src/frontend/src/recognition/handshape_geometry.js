/**
 * SignCoach MR — Géométrie de la main dans le REPÈRE DE LA MAIN (indépendant de la rotation,
 * de l'échelle, de la distance à la caméra et de la main gauche/droite).
 *
 *   axe u : base de l'index (5) → base de l'auriculaire (17)   (« ligne des articulations »)
 *   axe v : poignet (0) → base du majeur (9)                    (« direction de la paume »)
 *
 * Sert à trois corrections (approche utilisée par les projets ASL de référence, ex. arXiv 2408.09311 :
 * un classifieur puis des règles anatomiques sur le pouce) :
 *   1. Position du pouce pour les lettres « poing fermé » A, S, T, N, M, E
 *      → entre QUELS doigts passe le pouce (T : index|majeur, N : majeur|annulaire, M : annulaire|auriculaire).
 *   2. Orientation de l'index pour les paires qui ne diffèrent que par la direction (K/P, G/Q, U/H).
 *   3. Tolérance sur le pouce : « sur le côté » vs « en travers de la paume ».
 *
 * Tous les seuils sont regroupés dans GEOMETRY_THRESHOLDS pour pouvoir les ajuster
 * (mode debug : ?debug=1 affiche les valeurs mesurées).
 */

export const GEOMETRY_THRESHOLDS = {
  // Position du bout du pouce sur la ligne des articulations : 0 = index, 1 = auriculaire.
  thumbSideMaxT: -0.08,        // A : pouce à l'extérieur, contre le côté de l'index
  tuckedCenters: { T: 0.17, N: 0.50, M: 0.83 },
  ambiguityMargin: 0.06,       // zone d'incertitude autour des frontières T|N (0.335) et N|M (0.665)
  thumbFrontDepth: -0.10,      // S : pouce nettement DEVANT les doigts (z plus proche de la caméra)
  thumbBehindDepth: 0.05,      // T/N/M : pouce sous les doigts
  eThumbLowAlong: -0.30,       // E : pouce bas, sous les bouts des doigts repliés
  // Orientation (composante « vers le bas » de l'index, -1 = vers le haut, +1 = vers le bas)
  pointsDownMin: 0.15,         // P, Q
  thumbToMiddleMax: 0.75,      // P / K : le pouce touche le majeur (distance / longueur de paume)
  pThumbMaxT: 0.45,            // P : bout du pouce du côté index/majeur (V : pouce sur annulaire/auriculaire)
  pointsUpMax: -0.35,          // K, U
  horizontalMaxAbs: 0.60,      // G, H
};

const FIST_LETTERS = ['A', 'E', 'M', 'N', 'S', 'T'];
export const isFistLetter = (l) => FIST_LETTERS.includes(l);

/** Paires de lettres qui ne diffèrent que par l'orientation de la main. */
export const ORIENTATION_PAIRS = { P: 'K', K: 'P', Q: 'G', G: 'Q', H: 'U', U: 'H' };

function px(lm, w, h) {
  return { x: lm.x * w, y: lm.y * h, z: (lm.z || 0) * w };
}

/**
 * Mesures du pouce et de l'index dans le repère de la main.
 * @returns {null | {t, along, depth, indexDown, palmLen}}
 */
export function handFrameFeatures(landmarks, width = 640, height = 480) {
  if (!landmarks || landmarks.length !== 21) return null;
  const P = (i) => px(landmarks[i], width, height);
  const wrist = P(0), idxMcp = P(5), midMcp = P(9), pinkyMcp = P(17);
  const thumbTip = P(4), idxPip = P(6), midPip = P(10), idxTip = P(8), midTip = P(12);

  const ux = pinkyMcp.x - idxMcp.x, uy = pinkyMcp.y - idxMcp.y;
  const knuckleLen = Math.hypot(ux, uy);
  const vx = midMcp.x - wrist.x, vy = midMcp.y - wrist.y;
  const palmLen = Math.hypot(vx, vy);
  if (knuckleLen < 1e-6 || palmLen < 1e-6) return null;

  // Position latérale du pouce le long de la ligne des articulations
  const rx = thumbTip.x - idxMcp.x, ry = thumbTip.y - idxMcp.y;
  const t = (rx * ux + ry * uy) / (knuckleLen * knuckleLen);

  // Hauteur du pouce par rapport à la ligne des articulations, dans la direction de la paume
  const mx = (idxMcp.x + pinkyMcp.x) / 2, my = (idxMcp.y + pinkyMcp.y) / 2;
  const along = ((thumbTip.x - mx) * vx + (thumbTip.y - my) * vy) / (palmLen * palmLen);

  // Profondeur : > 0 si le pouce est DERRIÈRE les phalanges de l'index et du majeur
  const depth = (thumbTip.z - (idxPip.z + midPip.z) / 2) / palmLen;

  // Direction de l'index dans l'image (y vers le bas) : composante verticale normalisée
  const dx = idxTip.x - idxMcp.x, dy = idxTip.y - idxMcp.y;
  const indexDown = dy / (Math.hypot(dx, dy) || 1);
  // Majeur et paume : pour P, c'est surtout le majeur et la paume qui pointent vers le bas
  // (l'index, lui, peut pointer vers l'avant, vers la caméra, et paraître court).
  const mdx = midTip.x - midMcp.x, mdy = midTip.y - midMcp.y;
  const middleDown = mdy / (Math.hypot(mdx, mdy) || 1);
  const palmDown = vy / palmLen;
  // Pouce contre le majeur (K, P) : distance bout du pouce ↔ articulation du majeur
  const thumbToMiddle = Math.hypot(thumbTip.x - midPip.x, thumbTip.y - midPip.y) / palmLen;

  return { t, along, depth, indexDown, middleDown, palmDown, thumbToMiddle, palmLen };
}

/**
 * Lettre « poing fermé » suggérée par la position du pouce.
 * @returns {{ letter: string|null, certain: boolean }}
 */
export function classifyFistThumb(f) {
  const T = GEOMETRY_THRESHOLDS;
  if (!f) return { letter: null, certain: false };
  if (f.t < T.thumbSideMaxT) return { letter: 'A', certain: f.t < T.thumbSideMaxT - 0.08 };
  if (f.along < T.eThumbLowAlong && f.t > 0 && f.t < 1.1) return { letter: 'E', certain: f.along < T.eThumbLowAlong - 0.1 };
  if (f.depth < T.thumbFrontDepth) return { letter: 'S', certain: f.depth < T.thumbFrontDepth - 0.08 };
  // Zone de transition A | T (pouce contre l'index mais pas encore glissé dessous) : incertain
  if (f.t < 0.10) return { letter: 'T', certain: false };

  // Pouce glissé sous les doigts : centre le plus proche (T | N | M)
  const tt = Math.max(0, Math.min(1.1, f.t));
  let best = null, bestD = Infinity, second = Infinity;
  for (const [letter, c] of Object.entries(T.tuckedCenters)) {
    const d = Math.abs(tt - c);
    if (d < bestD) { second = bestD; bestD = d; best = letter; } else if (d < second) { second = d; }
  }
  // Près d'une frontière entre deux lettres : on ne tranche pas
  const certain = (second - bestD) > 2 * T.ambiguityMargin;
  return { letter: best, certain };
}

/** L'orientation de l'index correspond-elle à la lettre ? (null = lettre sans contrainte d'orientation) */
export function orientationMatches(letter, f) {
  if (!f) return null;
  const T = GEOMETRY_THRESHOLDS;
  switch (letter) {
    case 'P':
      // Main tournée vers le bas : majeur OU paume OU index orienté vers le sol
      return Math.max(f.indexDown, f.middleDown, f.palmDown) >= T.pointsDownMin;
    case 'Q':
      return Math.max(f.indexDown, f.palmDown) >= T.pointsDownMin;
    case 'K':
    case 'U':
      return f.indexDown <= T.pointsUpMax && f.palmDown < T.pointsDownMin;
    case 'G':
    case 'H':
      return Math.abs(f.indexDown) <= T.horizontalMaxAbs;
    default:
      return null;
  }
}

export const ORIENTATION_HINTS = {
  P: "Pour 'P', faites la forme de K mais orientez la main vers le bas (index pointé vers le sol).",
  Q: "Pour 'Q', faites la forme de G mais orientez l'index et le pouce vers le bas.",
  K: "Pour 'K', gardez l'index et le majeur pointés vers le haut.",
  U: "Pour 'U', gardez l'index et le majeur collés et pointés vers le haut.",
  G: "Pour 'G', tenez l'index à l'horizontale, parallèle au pouce.",
  H: "Pour 'H', tenez l'index et le majeur à l'horizontale.",
};

export const FIST_THUMB_HINTS = {
  A: "Pour 'A', posez le pouce contre le côté de l'index (à l'extérieur du poing).",
  S: "Pour 'S', croisez le pouce DEVANT les doigts repliés.",
  T: "Pour 'T', glissez le pouce entre l'index et le majeur.",
  N: "Pour 'N', glissez le pouce sous l'index et le majeur (il ressort entre le majeur et l'annulaire).",
  M: "Pour 'M', glissez le pouce sous trois doigts (il ressort entre l'annulaire et l'auriculaire).",
  E: "Pour 'E', repliez le bout des doigts vers le bas sur le pouce, plié sous eux.",
};

/**
 * Politique de vérification du pouce par lettre :
 *  - 'any' : le pouce touche/croise les doigts — sa position est jugée par les règles ci-dessus, pas par « tendu/plié »
 *  - 'out' : pouce écarté ou sur le côté (pas en travers de la paume)
 *  - 'in'  : pouce replié en travers de la paume
 */
export const THUMB_POLICY = {
  A: 'any', E: 'any', M: 'any', N: 'any', S: 'any', T: 'any', O: 'any', X: 'any',
  C: 'any', D: 'any', F: 'any', K: 'any', P: 'any',
  G: 'out', L: 'out', Q: 'out', Y: 'out',
  B: 'in', I: 'in', J: 'in', U: 'in', V: 'in', W: 'in', R: 'in', H: 'in', Z: 'in',
};

/** Le pouce est-il « sur le côté / écarté » (pas en travers de la paume) ? */
export function thumbIsOut(f) {
  return Boolean(f) && f.t < 0.25;
}

/** Le pouce est-il replié devant la paume ? */
export function thumbIsIn(f) {
  return Boolean(f) && f.t > 0.05;
}
