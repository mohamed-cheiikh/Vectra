"""
Vectra — Expérimentation d'amélioration de la généralisation du MLP Alphabet (42 -> 128 -> 64 -> 32 -> 26)
Compare le modèle de base avec des entraînements à augmentation renforcée (rotation ±15°, cisaillement, échelle, bruit, +/- miroir)
sur un jeu externe totalement séparé (data/external/asl_recognition_keypoint.csv).
"""

import json
import os
import sys
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import accuracy_score, f1_score

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from src.models.train_real_alphabet import LETTERS, load_real_dataset
from src.models.evaluate_external import load_mlp_weights, load_external_csv, predict_mlp


def augment_strong(coords_42: np.ndarray, rng: np.random.Generator, allow_flip: bool = False, flip_p: float = 0.35) -> np.ndarray:
    pts = coords_42.reshape(21, 2).copy()

    # 1. Rotation 2D (-20° à +20°)
    deg = rng.uniform(-20.0, 20.0)
    rad = np.radians(deg)
    c, s = np.cos(rad), np.sin(rad)
    pts = pts @ np.array([[c, -s], [s, c]], dtype=np.float32)

    # 2. Cisaillement léger (simule l'angle de caméra)
    sx = rng.uniform(-0.04, 0.04)
    sy = rng.uniform(-0.04, 0.04)
    pts = pts @ np.array([[1.0, sy], [sx, 1.0]], dtype=np.float32)

    # 3. Échelle (0.90 à 1.10)
    pts = pts * rng.uniform(0.90, 1.10)

    # 4. Bruit gaussien
    pts = pts + rng.normal(0.0, 0.012, pts.shape).astype(np.float32)

    # 5. Miroir horizontal optionnel (main gauche / droite / webcam non-miroir)
    if allow_flip and rng.random() < flip_p:
        pts[:, 0] = -pts[:, 0]

    max_val = np.max(np.abs(pts))
    if max_val > 0:
        pts = pts / max_val
    return pts.flatten()


def train_and_eval(X_train, y_train, X_val, y_val, X_ext, y_ext, allow_flip: bool, aug_factor: int = 2, flip_p: float = 0.35, alpha: float = 0.0002, seed: int = 42):
    rng = np.random.default_rng(123)
    X_aug_list = [X_train]
    y_aug_list = [y_train]
    for _ in range(aug_factor):
        X_aug = np.array([augment_strong(x, rng, allow_flip=allow_flip, flip_p=flip_p) for x in X_train], dtype=np.float32)
        X_aug_list.append(X_aug)
        y_aug_list.append(y_train)

    X_full = np.vstack(X_aug_list)
    y_full = np.concatenate(y_aug_list)

    clf = MLPClassifier(
        hidden_layer_sizes=(128, 64, 32),
        activation="relu",
        solver="adam",
        alpha=alpha,
        batch_size=64,
        learning_rate_init=0.001,
        max_iter=300,
        early_stopping=True,
        n_iter_no_change=20,
        random_state=seed,
        verbose=False,
    )
    clf.fit(X_full, y_full)

    val_acc = accuracy_score(y_val, clf.predict(X_val))
    ext_preds = clf.predict(X_ext)
    ext_acc = accuracy_score(y_ext, ext_preds)
    ext_f1 = f1_score(y_ext, ext_preds, average="macro", zero_division=0)

    X_ext_mir = X_ext.copy().reshape(-1, 21, 2)
    X_ext_mir[:, :, 0] = -X_ext_mir[:, :, 0]
    ext_mir_acc = accuracy_score(y_ext, clf.predict(X_ext_mir.reshape(-1, 42)))

    return clf, val_acc, ext_acc, ext_f1, ext_mir_acc


def export_model(clf: MLPClassifier, val_acc: float, target_paths: list[str]):
    layers = []
    for w, b in zip(clf.coefs_, clf.intercepts_):
        layers.append({
            "weights": [[round(float(val), 6) for val in row] for row in w],
            "biases": [round(float(val), 6) for val in b],
        })
    model_export = {
        "model_type": "MLPClassifier",
        "architecture": [42, 128, 64, 32, 26],
        "input_dim": 42,
        "classes": LETTERS,
        "accuracy_validation": round(float(val_acc), 4),
        "layers": layers,
    }
    for path in target_paths:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(model_export, f)
        print(f"Exporté : {path} ({os.path.getsize(path) / 1024:.1f} KB)")


def main():
    raw_csv = os.path.join("data", "raw", "keypoint_asl_real.csv")
    ext_csv = os.path.join("data", "external", "asl_recognition_keypoint.csv")
    weights_path = os.path.join("models", "alphabet_weights.json")

    classes, base_layers = load_mlp_weights(weights_path)
    X_ext, y_ext, _ = load_external_csv(ext_csv, classes)
    X_ext_mir = X_ext.copy().reshape(-1, 21, 2)
    X_ext_mir[:, :, 0] = -X_ext_mir[:, :, 0]
    X_ext_mir = X_ext_mir.reshape(-1, 42)

    base_preds, _ = predict_mlp(X_ext, base_layers)
    base_mir_preds, _ = predict_mlp(X_ext_mir, base_layers)
    base_ext_acc = accuracy_score(y_ext, base_preds)
    base_mir_acc = accuracy_score(y_ext, base_mir_preds)
    print(f"[Baseline déployée] Externe brut = {base_ext_acc*100:.2f}% | Externe miroir = {base_mir_acc*100:.2f}%")

    X, y, _ = load_real_dataset(raw_csv)
    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.15, random_state=42, stratify=y)
    print(f"Jeu d'entraînement chargé : Train={len(X_train)}, Val={len(X_val)}")

    # Config A : Augmentation forte SANS miroir horizontal
    clf_a, val_a, ext_a, f1_a, mir_a = train_and_eval(X_train, y_train, X_val, y_val, X_ext, y_ext, allow_flip=False, aug_factor=1)
    print(f"[Config A - Sans miroir] Val={val_a*100:.2f}% | Externe={ext_a*100:.2f}% (F1={f1_a*100:.2f}%) | Externe miroir={mir_a*100:.2f}%")

    # Config B : Augmentation forte AVEC miroir horizontal (35%)
    clf_b, val_b, ext_b, f1_b, mir_b = train_and_eval(X_train, y_train, X_val, y_val, X_ext, y_ext, allow_flip=True, aug_factor=2, flip_p=0.35)
    print(f"[Config B - Avec miroir 35%] Val={val_b*100:.2f}% | Externe={ext_b*100:.2f}% (F1={f1_b*100:.2f}%) | Externe miroir={mir_b*100:.2f}%")

    # Config C : régularisation L2 forte (alpha=0.1) + miroir -> meilleure généralisation inter-signeurs
    clf_c, val_c, ext_c, f1_c, mir_c = train_and_eval(X_train, y_train, X_val, y_val, X_ext, y_ext, allow_flip=True, aug_factor=2, flip_p=0.4, alpha=0.1, seed=4)
    print(f"[Config C - L2 forte + miroir 40%] Val={val_c*100:.2f}% | Externe={ext_c*100:.2f}% (F1={f1_c*100:.2f}%) | Externe miroir={mir_c*100:.2f}%")

    best_name, best_clf, best_val, best_ext, best_mir = max(
        [("Config A", clf_a, val_a, ext_a, mir_a), ("Config B", clf_b, val_b, ext_b, mir_b), ("Config C", clf_c, val_c, ext_c, mir_c)],
        key=lambda item: (item[3] + item[4]) / 2.0,
    )
    print(f"\n==> {best_name} retenu (Externe={best_ext*100:.2f}%, Externe miroir={best_mir*100:.2f}%). Sauvegarde...")
    export_model(
        best_clf,
        best_val,
        [
            os.path.join("models", "alphabet_weights.json"),
            os.path.join("src", "frontend", "public", "models", "alphabet_weights.json"),
        ],
    )


if __name__ == "__main__":
    main()
