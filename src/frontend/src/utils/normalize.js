/**
 * SignCoach MR — Normalisation Géométrique Invariante 2D (Poignet base + Max-Abs Scale)
 * Conforme à la convention Phase 2 et au modèle AlphabetClassifier MLP (Phase 3).
 */

export function normalizeLandmarks(landmarks, width = 640, height = 480) {
  if (!landmarks || landmarks.length !== 21) return null;

  // Conversion en coordonnées pixels selon les dimensions réelles de l'image (garantit l'invariance au ratio d'aspect)
  const pts = landmarks.map(pt => ({
    x: Math.min(Math.floor(pt.x * width), width - 1),
    y: Math.min(Math.floor(pt.y * height), height - 1)
  }));

  // Repère de base : poignet (landmark 0)
  const base_x = pts[0].x;
  const base_y = pts[0].y;

  // Translation relative au poignet
  const rel = pts.map(pt => ({
    x: pt.x - base_x,
    y: pt.y - base_y
  }));

  // Facteur d'échelle maximal absolu en pixels
  let maxVal = 0;
  for (const pt of rel) {
    if (Math.abs(pt.x) > maxVal) maxVal = Math.abs(pt.x);
    if (Math.abs(pt.y) > maxVal) maxVal = Math.abs(pt.y);
  }

  if (maxVal === 0) maxVal = 1; // Éviter division par 0

  // Normalisation bornée dans [-1.0, 1.0]
  const normalizedCoords = [];
  for (const pt of rel) {
    normalizedCoords.push(Number((pt.x / maxVal).toFixed(6)));
    normalizedCoords.push(Number((pt.y / maxVal).toFixed(6)));
  }

  return normalizedCoords; // Tableau plat de 42 valeurs [x0, y0, x1, y1, ..., x20, y20]
}
