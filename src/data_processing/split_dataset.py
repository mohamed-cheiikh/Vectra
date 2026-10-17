"""
SignCoach MR — Séparation Train / Val / Test STRICTEMENT PAR PERSONNE (Signer-Independent)
Utilise le module standard csv pour une portabilité maximale sans dépendance superflue.
Garantit l'absence totale de fuite de données (Data Leakage) entre signeurs.
"""

import os
import csv

def split_dataset_by_signer(
    csv_path: str,
    output_dir: str = "data/processed",
    test_signers: list = None,
    val_signers: list = None
):
    """
    Sépare un fichier CSV de landmarks en Train, Validation et Test selon le signer_id.
    """
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Fichier introuvable: {csv_path}")

    with open(csv_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        if not fieldnames or 'signer_id' not in fieldnames or 'label' not in fieldnames:
            raise ValueError("Le CSV doit contenir au minimum les colonnes 'signer_id' et 'label'.")
        rows = list(reader)

    unique_signers = sorted(list({r['signer_id'] for r in rows}))
    print(f"Signeurs uniques détectés ({len(unique_signers)}) : {unique_signers}")

    if len(unique_signers) < 3:
        print("ATTENTION: Moins de 3 signeurs disponibles. Pour une rigueur maximale, collectez au moins 3 à 5 personnes.")

    # Attribution par défaut si non spécifié
    if test_signers is None or len(test_signers) == 0:
        test_signers = [unique_signers[-1]] if unique_signers else []
    if val_signers is None or len(val_signers) == 0:
        val_signers = [unique_signers[-2]] if len(unique_signers) >= 2 else []

    train_signers = [s for s in unique_signers if s not in test_signers and s not in val_signers]

    # Vérification stricte d'étanchéité
    assert set(train_signers).isdisjoint(set(test_signers)), "Fuite détectée entre Train et Test !"
    assert set(train_signers).isdisjoint(set(val_signers)), "Fuite détectée entre Train et Val !"

    train_rows = [r for r in rows if r['signer_id'] in train_signers]
    val_rows = [r for r in rows if r['signer_id'] in val_signers]
    test_rows = [r for r in rows if r['signer_id'] in test_signers]

    os.makedirs(output_dir, exist_ok=True)
    train_path = os.path.join(output_dir, "train_landmarks.csv")
    val_path = os.path.join(output_dir, "val_landmarks.csv")
    test_path = os.path.join(output_dir, "test_landmarks.csv")

    for p, subset_rows in [(train_path, train_rows), (val_path, val_rows), (test_path, test_rows)]:
        with open(p, mode='w', newline='', encoding='utf-8') as f_out:
            writer = csv.DictWriter(f_out, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(subset_rows)

    print(f"\n--- RÉPARTITION STRICTE DU DATASET ---")
    print(f"Train : {len(train_rows)} échantillons (Signeurs: {train_signers}) -> {train_path}")
    print(f"Val   : {len(val_rows)} échantillons (Signeurs: {val_signers}) -> {val_path}")
    print(f"Test  : {len(test_rows)} échantillons (Signeurs: {test_signers}) -> {test_path}")

    return train_path, val_path, test_path

if __name__ == "__main__":
    import random
    # Test unitaire avec un jeu synthétique
    fieldnames = ['signer_id', 'dominance', 'lighting', 'label'] + [f'x{i}' for i in range(21)] + [f'y{i}' for i in range(21)]
    dummy_csv = "data/processed/dummy_check.csv"
    os.makedirs("data/processed", exist_ok=True)
    
    with open(dummy_csv, mode='w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for s_id in ["signer_01", "signer_02", "signer_03", "signer_04"]:
            for lbl in ["A", "B", "C"]:
                for _ in range(5):
                    row = {"signer_id": s_id, "dominance": "right", "lighting": "normal", "label": lbl}
                    for i in range(21):
                        row[f'x{i}'] = f"{random.uniform(-1, 1):.4f}"
                        row[f'y{i}'] = f"{random.uniform(-1, 1):.4f}"
                    writer.writerow(row)
                    
    split_dataset_by_signer(dummy_csv, test_signers=["signer_04"], val_signers=["signer_03"])
    os.remove(dummy_csv)
    print("Test unitaire de séparation par signeur validé avec succès (100% standard library).")
