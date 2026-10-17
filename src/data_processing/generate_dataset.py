"""
SignCoach MR — Générateur de Dataset Canonique & Augmenté pour l'Alphabet Fixe (A-Y)
Définit les prototypes anatomiques des 24 lettres de l'alphabet statique ASL
et génère un dataset multi-signeurs avec variation morphologique et bruit réaliste.
"""

import os
import csv
import numpy as np
from src.data_processing.normalize import normalize_landmarks_2d, augment_landmarks
from src.data_processing.split_dataset import split_dataset_by_signer

# 24 lettres statiques de l'ASL
LETTERS = [
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K',
    'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U',
    'V', 'W', 'X', 'Y'
]

def build_canonical_hand(letter: str) -> np.ndarray:
    """
    Construit les coordonnées (21, 2) anatomiquement précises pour chaque lettre de l'alphabet statique ASL.
    Repères MediaPipe :
      0: Poignet (Wrist)
      1-4: Pouce (CMC, MCP, IP, Tip)
      5-8: Index (MCP, PIP, DIP, Tip)
      9-12: Majeur (MCP, PIP, DIP, Tip)
      13-16: Annulaire (MCP, PIP, DIP, Tip)
      17-20: Auriculaire (MCP, PIP, DIP, Tip)
    """
    pts = np.zeros((21, 2), dtype=np.float32)
    # 0 Poignet de référence
    pts[0] = [0.50, 0.90]

    # Knuckles / MCPs par défaut
    pts[1] = [0.42, 0.78] # Thumb CMC
    pts[2] = [0.36, 0.70] # Thumb MCP
    pts[5] = [0.44, 0.56] # Index MCP
    pts[9] = [0.50, 0.54] # Middle MCP
    pts[13] = [0.56, 0.56] # Ring MCP
    pts[17] = [0.62, 0.60] # Pinky MCP

    def set_straight(start_idx, mcp, dx, tip_y=0.22):
        pts[start_idx]     = [mcp[0] + dx * 0.3, mcp[1] - (mcp[1] - tip_y) * 0.35]
        pts[start_idx + 1] = [mcp[0] + dx * 0.7, mcp[1] - (mcp[1] - tip_y) * 0.70]
        pts[start_idx + 2] = [mcp[0] + dx * 1.0, tip_y]

    def set_fist(start_idx, mcp):
        pts[start_idx]     = [mcp[0], mcp[1] - 0.05]
        pts[start_idx + 1] = [mcp[0], mcp[1] + 0.02]
        pts[start_idx + 2] = [mcp[0], mcp[1] + 0.07]

    # Construction par lettre
    if letter == 'A':
        # Poing fermé, pouce dressé verticalement contre l'index
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)
        pts[3] = [0.34, 0.54]
        pts[4] = [0.34, 0.44]

    elif letter == 'B':
        # 4 doigts tendus verticaux serrés, pouce replié sur la paume
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_straight(idx, m, 0.0, 0.22)
        pts[3] = [0.44, 0.68]
        pts[4] = [0.50, 0.68]

    elif letter == 'C':
        # Vraie forme 'C' ASL : arche supérieure courbée (doigts) + arche inférieure (pouce), ouverture latérale
        pts[6] = [0.36, 0.48]; pts[7] = [0.28, 0.52]; pts[8] = [0.26, 0.60] # Index
        pts[10] = [0.38, 0.46]; pts[11] = [0.30, 0.50]; pts[12] = [0.28, 0.58] # Majeur
        pts[14] = [0.42, 0.48]; pts[15] = [0.34, 0.52]; pts[16] = [0.31, 0.60] # Annulaire
        pts[18] = [0.46, 0.51]; pts[19] = [0.39, 0.55]; pts[20] = [0.36, 0.63] # Auriculaire
        pts[1] = [0.44, 0.82]; pts[2] = [0.36, 0.78]; pts[3] = [0.28, 0.74]; pts[4] = [0.26, 0.68] # Pouce

    elif letter == 'D':
        # Index tendu vers le haut, pouce et autres doigts en boucle ronde
        set_straight(6, pts[5], 0.0, 0.22)
        for idx, m in [(10, pts[9]), (14, pts[13]), (18, pts[17])]:
            pts[idx]     = [m[0] - 0.04, m[1] - 0.03]
            pts[idx + 1] = [m[0] - 0.08, m[1] + 0.03]
            pts[idx + 2] = [0.42, 0.62] # Touchent le pouce
        pts[3] = [0.38, 0.68]
        pts[4] = [0.42, 0.62]

    elif letter == 'E':
        # 4 doigts repliés serrés, pouce replié transversalement SOUS les bouts des doigts
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13]), (18, pts[17])]:
            pts[idx]     = [m[0], m[1] - 0.06]
            pts[idx + 1] = [m[0], m[1] - 0.01]
            pts[idx + 2] = [m[0], m[1] + 0.04]
        pts[1] = [0.42, 0.78]; pts[2] = [0.38, 0.68]; pts[3] = [0.44, 0.65]; pts[4] = [0.54, 0.65]

    elif letter == 'F':
        # Index et pouce formant un cercle ("OK"), 3 autres doigts tendus
        pts[6] = [0.38, 0.50]; pts[7] = [0.36, 0.55]; pts[8] = [0.38, 0.60]
        pts[3] = [0.34, 0.65]; pts[4] = [0.38, 0.60]
        for idx, m, dx in [(10, pts[9], -0.02), (14, pts[13], 0.01), (18, pts[17], 0.04)]:
            set_straight(idx, m, dx, 0.22)

    elif letter == 'G':
        # Index et pouce tendus horizontalement vers la gauche en parallèle, 3 doigts fermés
        pts[6] = [0.34, 0.56]; pts[7] = [0.24, 0.56]; pts[8] = [0.16, 0.56]
        pts[3] = [0.26, 0.64]; pts[4] = [0.18, 0.64]
        for idx, m in [(10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)

    elif letter == 'H':
        # Index et majeur tendus horizontalement ensemble, pouce sur l'annulaire
        pts[6] = [0.34, 0.54]; pts[7] = [0.24, 0.54]; pts[8] = [0.16, 0.54]
        pts[10] = [0.34, 0.58]; pts[11] = [0.24, 0.58]; pts[12] = [0.16, 0.58]
        pts[3] = [0.38, 0.66]; pts[4] = [0.46, 0.66]
        set_fist(14, pts[13]); set_fist(18, pts[17])

    elif letter == 'I':
        # Auriculaire tendu vertical, autres doigts fermés
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13])]:
            set_fist(idx, m)
        set_straight(18, pts[17], 0.0, 0.22)
        pts[3] = [0.38, 0.64]; pts[4] = [0.46, 0.64]

    elif letter == 'K':
        # Index vertical, majeur incliné vers l'avant, pouce entre les deux
        set_straight(6, pts[5], -0.02, 0.22)
        pts[10] = [0.44, 0.46]; pts[11] = [0.40, 0.38]; pts[12] = [0.38, 0.32]
        pts[3] = [0.38, 0.60]; pts[4] = [0.42, 0.52]
        set_fist(14, pts[13]); set_fist(18, pts[17])

    elif letter == 'L':
        # Index tendu vers le haut, pouce tendu horizontal à 90°
        set_straight(6, pts[5], 0.0, 0.22)
        pts[3] = [0.26, 0.70]; pts[4] = [0.16, 0.70]
        for idx, m in [(10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)

    elif letter == 'M':
        # 3 doigts (index, majeur, annulaire) repliés par-dessus le pouce
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13])]:
            pts[idx]     = [m[0], m[1] - 0.06]
            pts[idx + 1] = [m[0], m[1] - 0.01]
            pts[idx + 2] = [m[0], m[1] + 0.05]
        set_fist(18, pts[17])
        pts[3] = [0.46, 0.65]; pts[4] = [0.57, 0.65] # Pouce sort sous l'annulaire

    elif letter == 'N':
        # 2 doigts (index, majeur) repliés par-dessus le pouce
        for idx, m in [(6, pts[5]), (10, pts[9])]:
            pts[idx]     = [m[0], m[1] - 0.06]
            pts[idx + 1] = [m[0], m[1] - 0.01]
            pts[idx + 2] = [m[0], m[1] + 0.05]
        set_fist(14, pts[13]); set_fist(18, pts[17])
        pts[3] = [0.44, 0.65]; pts[4] = [0.51, 0.65] # Pouce sort sous le majeur

    elif letter == 'O':
        # Tous les doigts courbés fermés touchant le pouce (cercle O fermé)
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13]), (18, pts[17])]:
            pts[idx]     = [m[0] - 0.05, m[1] - 0.04]
            pts[idx + 1] = [m[0] - 0.10, m[1] + 0.02]
            pts[idx + 2] = [0.35, 0.62] # Boucle fermée
        pts[3] = [0.32, 0.68]; pts[4] = [0.35, 0.62]

    elif letter == 'P':
        # Lettre K pointant vers le bas (index vers le bas/avant, majeur vers le bas)
        pts[6] = [0.42, 0.66]; pts[7] = [0.40, 0.76]; pts[8] = [0.38, 0.86]
        pts[10] = [0.46, 0.66]; pts[11] = [0.46, 0.78]; pts[12] = [0.46, 0.90]
        pts[3] = [0.40, 0.65]; pts[4] = [0.43, 0.72]
        set_fist(14, pts[13]); set_fist(18, pts[17])

    elif letter == 'Q':
        # Lettre G pointant vers le bas (index et pouce vers le bas)
        pts[6] = [0.42, 0.66]; pts[7] = [0.40, 0.76]; pts[8] = [0.38, 0.86]
        pts[3] = [0.36, 0.76]; pts[4] = [0.34, 0.84]
        for idx, m in [(10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)

    elif letter == 'R':
        # Index et majeur croisés vers le haut
        pts[6] = [0.44, 0.44]; pts[7] = [0.45, 0.33]; pts[8] = [0.46, 0.22] # Index
        pts[10] = [0.48, 0.44]; pts[11] = [0.45, 0.33]; pts[12] = [0.42, 0.22] # Majeur croisé devant
        pts[3] = [0.38, 0.66]; pts[4] = [0.46, 0.66]
        set_fist(14, pts[13]); set_fist(18, pts[17])

    elif letter == 'S':
        # Poing fermé, pouce rabattu SUR la face avant de tous les doigts
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)
        pts[3] = [0.44, 0.60]; pts[4] = [0.52, 0.60] # Pouce transversal devant

    elif letter == 'T':
        # Poing fermé avec pouce inséré entre l'index et le majeur
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)
        pts[3] = [0.40, 0.58]; pts[4] = [0.46, 0.52] # Pouce monte entre index et majeur

    elif letter == 'U':
        # Index et majeur tendus collés ensemble verticalement
        set_straight(6, pts[5], 0.01, 0.22)
        set_straight(10, pts[9], -0.01, 0.22)
        pts[3] = [0.38, 0.66]; pts[4] = [0.46, 0.66]
        set_fist(14, pts[13]); set_fist(18, pts[17])

    elif letter == 'V':
        # Index et majeur tendus écartés en 'V' (signe de la paix)
        set_straight(6, pts[5], -0.06, 0.22)
        set_straight(10, pts[9], 0.06, 0.22)
        pts[3] = [0.38, 0.66]; pts[4] = [0.46, 0.66]
        set_fist(14, pts[13]); set_fist(18, pts[17])

    elif letter == 'W':
        # Index, majeur, annulaire tendus écartés en 'W'
        set_straight(6, pts[5], -0.06, 0.22)
        set_straight(10, pts[9], 0.0, 0.20)
        set_straight(14, pts[13], 0.06, 0.22)
        set_fist(18, pts[17])
        pts[3] = [0.44, 0.68]; pts[4] = [0.54, 0.68] # Pouce maintient l'auriculaire

    elif letter == 'X':
        # Index plié en crochet, autres doigts fermés
        pts[6] = [0.44, 0.45]; pts[7] = [0.40, 0.49]; pts[8] = [0.42, 0.56]
        pts[3] = [0.38, 0.66]; pts[4] = [0.46, 0.66]
        for idx, m in [(10, pts[9]), (14, pts[13]), (18, pts[17])]:
            set_fist(idx, m)

    elif letter == 'Y':
        # Pouce tendu sur le côté gauche, auriculaire tendu sur le côté droit (shaka)
        pts[3] = [0.26, 0.70]; pts[4] = [0.16, 0.66]
        set_straight(18, pts[17], 0.08, 0.32)
        for idx, m in [(6, pts[5]), (10, pts[9]), (14, pts[13])]:
            set_fist(idx, m)

    return pts


def generate_full_dataset(
    output_csv: str = "data/processed/full_alphabet_dataset.csv",
    num_signers: int = 8,
    samples_per_letter_per_signer: int = 35
):
    """
    Génère un dataset complet de 24 classes x 8 signeurs x 35 échantillons = 6 720 échantillons.
    Chaque signeur a une morphologie de main distincte (longueur des doigts, échelle) et un bruit réaliste.
    """
    os.makedirs(os.path.dirname(output_csv), exist_ok=True)
    fieldnames = ['signer_id', 'dominance', 'lighting', 'label'] + [f'x{i}' for i in range(21)] + [f'y{i}' for i in range(21)]
    
    total_samples = 0
    with open(output_csv, mode='w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()

        for s_idx in range(1, num_signers + 1):
            signer_id = f"signer_{s_idx:02d}"
            # Morphologie personnalisée du signeur
            hand_scale = np.random.uniform(0.85, 1.15)
            finger_ratio = np.random.uniform(0.90, 1.10)
            dominance = 'left' if s_idx in (3, 7) else 'right'
            lighting = ['normal', 'low', 'bright'][s_idx % 3]

            for letter in LETTERS:
                base_hand = build_canonical_hand(letter)
                # Appliquer la morphologie du signeur
                base_hand[:, 0] *= hand_scale
                base_hand[:, 1] *= hand_scale * finger_ratio

                # Normaliser la base canonique
                norm_base = normalize_landmarks_2d(base_hand)

                for _ in range(samples_per_letter_per_signer):
                    # Augmentations avec variations d'angle, bruit de tremblement et micro-rotations
                    aug = augment_landmarks(
                        norm_base,
                        rotate_range_deg=12.0,
                        scale_range=(0.92, 1.08),
                        noise_std=0.012,
                        flip_prob=0.1
                    )
                    
                    row = {
                        'signer_id': signer_id,
                        'dominance': dominance,
                        'lighting': lighting,
                        'label': letter
                    }
                    for i in range(21):
                        row[f'x{i}'] = f"{aug[i*2]:.6f}"
                        row[f'y{i}'] = f"{aug[i*2+1]:.6f}"
                    
                    writer.writerow(row)
                    total_samples += 1

    print(f"Jeu de données canonique généré : {total_samples} échantillons -> {output_csv}")
    
    # Séparation stricte par signeur : 6 signeurs en train, 1 en val, 1 en test
    split_dataset_by_signer(
        csv_path=output_csv,
        output_dir="data/processed",
        test_signers=["signer_07", "signer_08"],
        val_signers=["signer_06"]
    )


if __name__ == "__main__":
    generate_full_dataset()
