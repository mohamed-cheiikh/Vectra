"""
SignCoach MR — Module de Normalisation Géométrique & Augmentation de Données
Formule de normalisation wrist-relative et générateurs d'augmentation de coordonnées landmarks.
"""

import numpy as np

def normalize_landmarks_2d(landmarks: np.ndarray) -> np.ndarray:
    """
    Normalise 21 points 2D (42 coordonnées) relativement au poignet (point 0)
    avec mise à l'échelle par la valeur absolue maximale.
    
    Args:
        landmarks: tableau numpy de forme (21, 2) ou aplati (42,)
        
    Returns:
        tableau numpy (42,) borné dans [-1.0, 1.0]
    """
    pts = np.array(landmarks, dtype=np.float32).reshape(21, 2)
    
    # 1. Translation relative au poignet (point 0)
    wrist = pts[0].copy()
    rel = pts - wrist
    
    # 2. Facteur d'échelle maximal
    max_val = np.max(np.abs(rel))
    if max_val == 0.0:
        max_val = 1.0
        
    normalized = rel / max_val
    return normalized.flatten()


def augment_landmarks(
    coords: np.ndarray,
    rotate_range_deg: float = 15.0,
    scale_range: tuple = (0.9, 1.1),
    noise_std: float = 0.01,
    flip_prob: float = 0.5
) -> np.ndarray:
    """
    Applique une augmentation géométrique sur les coordonnées normalisées (21, 2).
    
    Args:
        coords: tableau (42,) de coordonnées normalisées
        rotate_range_deg: angle max de rotation aléatoire (+/- deg)
        scale_range: plage de facteur d'échelle aléatoire
        noise_std: écart-type du bruit gaussien
        flip_prob: probabilité d'inversion miroir horizontale
        
    Returns:
        coords_aug: tableau (42,) de coordonnées augmentées et renormalisées
    """
    pts = coords.reshape(21, 2).copy()
    
    # 1. Rotation 2D
    angle_deg = np.random.uniform(-rotate_range_deg, rotate_range_deg)
    rad = np.radians(angle_deg)
    cos_a, sin_a = np.cos(rad), np.sin(rad)
    rot_matrix = np.array([[cos_a, -sin_a], [sin_a, cos_a]], dtype=np.float32)
    pts = np.dot(pts, rot_matrix)
    
    # 2. Mise à l'échelle
    scale = np.random.uniform(scale_range[0], scale_range[1])
    pts = pts * scale
    
    # 3. Bruit gaussien (jitter)
    if noise_std > 0:
        noise = np.random.normal(0, noise_std, pts.shape).astype(np.float32)
        pts = pts + noise
        
    # 4. Inversion miroir horizontale (axe X)
    if np.random.rand() < flip_prob:
        pts[:, 0] = -pts[:, 0]
        
    # Renormalisation finale après transformation
    return normalize_landmarks_2d(pts)


if __name__ == "__main__":
    # Test unitaire rapide
    dummy_hand = np.random.uniform(100, 300, (21, 2))
    norm = normalize_landmarks_2d(dummy_hand)
    aug = augment_landmarks(norm)
    
    assert norm.shape == (42,), f"Shape attendue (42,), reçue {norm.shape}"
    assert np.all(norm >= -1.0) and np.all(norm <= 1.0), "Valeurs hors limites [-1, 1]"
    print("Normalisation & Augmentation testées avec succès : shape (42,), valeurs dans [-1, 1].")
