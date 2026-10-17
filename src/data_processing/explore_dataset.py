"""
SignCoach MR — Script d'Analyse Exploratoire des Données (EDA)
Contrôle de la distribution des classes, vérification des valeurs manquantes et calcul des statistiques de dispersion.
"""

import os
import csv
from collections import Counter
import numpy as np

def explore_dataset(csv_path: str):
    """
    Analyse un fichier de landmarks et affiche un rapport d'audit qualité.
    """
    if not os.path.exists(csv_path):
        print(f"Fichier non trouvé : {csv_path}")
        return

    with open(csv_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    total_samples = len(rows)
    print("=" * 60)
    print(f"RAPPORT D'ANALYSE EXPLORATOIRE : {os.path.basename(csv_path)}")
    print("=" * 60)
    print(f"Nombre total d'échantillons : {total_samples}")

    if total_samples == 0:
        print("Le jeu de données est vide.")
        return

    # 1. Distribution par signeur
    signers = [r['signer_id'] for r in rows if 'signer_id' in r]
    signer_counts = Counter(signers)
    print(f"\n[1] Distribution par Signeur ({len(signer_counts)} signeurs) :")
    for s, c in signer_counts.items():
        print(f"  - {s:15s} : {c:5d} échantillons ({c/total_samples*100:.1f}%)")

    # 2. Distribution par classe (Label)
    labels = [r['label'] for r in rows if 'label' in r]
    label_counts = Counter(labels)
    print(f"\n[2] Distribution par Classe ({len(label_counts)} classes) :")
    for lbl in sorted(label_counts.keys()):
        c = label_counts[lbl]
        print(f"  - Lettre {lbl:2s} : {c:4d} échantillons ({c/total_samples*100:.1f}%)")

    # 3. Contrôle des valeurs manquantes et plages de coordonnées
    coord_cols = [c for c in rows[0].keys() if (c.startswith('x') or c.startswith('y')) and c[1:].isdigit()]
    nan_count = 0
    out_of_bounds = 0
    all_vals = []

    for r in rows:
        for c in coord_cols:
            val_str = r.get(c, '')
            if val_str is None or val_str.strip() == '':
                nan_count += 1
            else:
                try:
                    val = float(val_str)
                    all_vals.append(val)
                    if val < -1.05 or val > 1.05: # Tolérance légère de précision float
                        out_of_bounds += 1
                except ValueError:
                    nan_count += 1

    print(f"\n[3] Intégrité Numérique des Repères ({len(coord_cols)} colonnes) :")
    print(f"  - Valeurs manquantes / invalides : {nan_count}")
    print(f"  - Valeurs hors de l'intervalle [-1, 1] : {out_of_bounds}")
    
    if all_vals:
        arr = np.array(all_vals)
        print(f"  - Min : {arr.min():.4f}, Max : {arr.max():.4f}, Moyenne : {arr.mean():.4f}, Écart-type : {arr.std():.4f}")

    print("=" * 60)
    print("Statut : " + ("VALIDE [OK]" if nan_count == 0 and out_of_bounds == 0 else "ATTENTION [WARN]"))
    print("=" * 60)

if __name__ == "__main__":
    import random
    dummy_csv = "data/processed/eda_sample.csv"
    fieldnames = ['signer_id', 'dominance', 'lighting', 'label'] + [f'x{i}' for i in range(21)] + [f'y{i}' for i in range(21)]
    os.makedirs("data/processed", exist_ok=True)
    with open(dummy_csv, mode='w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for s_id in ["signer_01", "signer_02"]:
            for lbl in ["A", "B"]:
                for _ in range(15):
                    row = {"signer_id": s_id, "dominance": "right", "lighting": "normal", "label": lbl}
                    for i in range(21):
                        row[f'x{i}'] = f"{random.uniform(-1, 1):.4f}"
                        row[f'y{i}'] = f"{random.uniform(-1, 1):.4f}"
                    writer.writerow(row)
    explore_dataset(dummy_csv)
    os.remove(dummy_csv)
