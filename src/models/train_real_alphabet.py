"""
SignCoach MR — Entraînement Haute Performance sur Dataset ASL Réel (36k+ Échantillons)
Architecture MLP optimisée, extraction des poses canoniques médianes réelles,
et export des poids vers JSON pour inférence JavaScript ultra-rapide (< 0.1 ms).
"""

import os
import csv
import json
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix

LETTERS = [chr(65 + i) for i in range(26)] # A-Z (26 lettres)

def load_real_dataset(csv_path: str):
    X = []
    y = []
    poses_by_class = {i: [] for i in range(26)}

    with open(csv_path, 'r', encoding='utf-8') as f:
        reader = csv.reader(f)
        for row in reader:
            if not row or not row[0].strip():
                continue
            label = int(row[0].strip())
            coords = [float(x.strip()) for x in row[1:]]
            if len(coords) == 42:
                X.append(coords)
                y.append(label)
                poses_by_class[label].append(coords)

    X = np.array(X, dtype=np.float32)
    y = np.array(y, dtype=np.int32)
    return X, y, poses_by_class

def compute_canonical_poses(poses_by_class):
    canonical = {}
    for i in range(26):
        letter = LETTERS[i]
        class_samples = np.array(poses_by_class[i], dtype=np.float32)
        if len(class_samples) > 0:
            median_pose = np.median(class_samples, axis=0)
            # Normaliser pour que le max abs soit exactement 1.0 ou borné
            max_val = np.max(np.abs(median_pose))
            if max_val > 0:
                median_pose = median_pose / max_val
            canonical[letter] = [round(float(v), 5) for v in median_pose]
        else:
            canonical[letter] = [0.0] * 42
    return canonical

def augment_sample(coords_42):
    pts = coords_42.reshape(21, 2).copy()
    # 1. Légère rotation aléatoire (-8 à +8 degrés)
    deg = np.random.uniform(-8.0, 8.0)
    rad = np.radians(deg)
    c, s = np.cos(rad), np.sin(rad)
    rot = np.array([[c, -s], [s, c]], dtype=np.float32)
    pts = np.dot(pts, rot)

    # 2. Légère échelle aléatoire (0.92 à 1.08)
    scale = np.random.uniform(0.92, 1.08)
    pts = pts * scale

    # 3. Petit jitter gaussien
    noise = np.random.normal(0, 0.012, pts.shape).astype(np.float32)
    pts = pts + noise

    # Renormaliser par rapport au max abs
    max_val = np.max(np.abs(pts))
    if max_val > 0:
        pts = pts / max_val
    return pts.flatten()

def main():
    csv_path = os.path.join("data", "raw", "keypoint_asl_real.csv")
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Fichier introuvable: {csv_path}")

    print(f"Chargement du dataset réel : {csv_path}...")
    X, y, poses_by_class = load_real_dataset(csv_path)
    print(f"Données chargées : {len(X)} échantillons sur {len(LETTERS)} classes.")

    # Calcul et sauvegarde des poses canoniques médianes issues des vraies mains
    canonical_poses = compute_canonical_poses(poses_by_class)
    for target_dir in ["models", os.path.join("src", "frontend", "public", "models")]:
        os.makedirs(target_dir, exist_ok=True)
        out_canon = os.path.join(target_dir, "canonical_hands.json")
        with open(out_canon, "w", encoding="utf-8") as f:
            json.dump(canonical_poses, f, indent=2)
        print(f"Poses canoniques réelles sauvegardées dans : {out_canon}")

    # Division Train / Val stratifiée
    X_train, X_val, y_train, y_val = train_test_split(
        X, y, test_size=0.15, random_state=42, stratify=y
    )
    print(f"Split : Train = {len(X_train)}, Val = {len(X_val)}")

    # Augmentation légère du train set (ajouter 30% d'échantillons perturbés)
    n_aug = int(len(X_train) * 0.3)
    aug_indices = np.random.choice(len(X_train), n_aug, replace=False)
    X_aug = [augment_sample(X_train[i]) for i in aug_indices]
    y_aug = [y_train[i] for i in aug_indices]

    X_train_full = np.vstack([X_train, np.array(X_aug, dtype=np.float32)])
    y_train_full = np.concatenate([y_train, np.array(y_aug, dtype=np.int32)])
    print(f"Après augmentation : {len(X_train_full)} échantillons d'entraînement.")

    # Entraînement du MLP (128, 64, 32)
    print("Entraînement du modèle MLP haute précision (128 -> 64 -> 32 -> 26)...")
    clf = MLPClassifier(
        hidden_layer_sizes=(128, 64, 32),
        activation="relu",
        solver="adam",
        alpha=0.0001,
        batch_size=64,
        learning_rate_init=0.001,
        max_iter=300,
        early_stopping=True,
        n_iter_no_change=20,
        random_state=42,
        verbose=False
    )
    clf.fit(X_train_full, y_train_full)
    print(f"Entraînement terminé en {clf.n_iter_} époques. Perte finale = {clf.loss_:.4f}")

    # Évaluation sur le jeu de validation réel tenu à l'écart
    val_preds = clf.predict(X_val)
    acc = accuracy_score(y_val, val_preds)
    print(f"\n==================================================")
    print(f"ACCURACY GLOBALE SUR MAINS RÉELLES : {acc * 100:.2f}%")
    print(f"==================================================\n")
    print(classification_report(y_val, val_preds, target_names=LETTERS, digits=4))

    # Export des poids pour le moteur JavaScript
    layers = []
    for w, b in zip(clf.coefs_, clf.intercepts_):
        layers.append({
            "weights": [[round(float(val), 6) for val in row] for row in w],
            "biases": [round(float(val), 6) for val in b]
        })

    model_export = {
        "model_type": "MLPClassifier",
        "architecture": [42, 128, 64, 32, 26],
        "input_dim": 42,
        "classes": LETTERS,
        "accuracy_validation": round(float(acc), 4),
        "layers": layers
    }

    for target_dir in ["models", os.path.join("src", "frontend", "public", "models")]:
        os.makedirs(target_dir, exist_ok=True)
        out_weights = os.path.join(target_dir, "alphabet_weights.json")
        with open(out_weights, "w", encoding="utf-8") as f:
            json.dump(model_export, f)
        print(f"Poids exportés vers : {out_weights} ({os.path.getsize(out_weights) / 1024:.1f} KB)")

    print("\nModèle et poses canoniques prêts pour le frontend SignCoach MR !")

if __name__ == "__main__":
    main()
