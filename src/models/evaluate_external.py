"""
Vectra — Évaluation de généralisation sur base de données externe (Alphabet A-Z)
Charge les poids déployés (models/alphabet_weights.json) et évalue l'accuracy
et les métriques par lettre sur un dataset externe (CSV de landmarks ou dossier d'images).
"""

import argparse
import csv
import json
import os
import sys
from collections import Counter

import numpy as np
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

# Ajouter la racine du projet au path pour réutiliser normalize_landmarks_2d
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from src.data_processing.normalize import normalize_landmarks_2d


def load_mlp_weights(weights_path: str):
    """Charge les poids du MLP exportés en JSON."""
    with open(weights_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data["classes"], data["layers"]


def predict_mlp(X: np.ndarray, layers: list) -> tuple[np.ndarray, np.ndarray]:
    """
    Exécute la passe avant exacte du MLP (ReLU sur couches cachées, Softmax en sortie).
    Reproduit fidèlement l'inférence JavaScript du navigateur.
    """
    h = X.astype(np.float32)
    for idx, layer in enumerate(layers):
        W = np.array(layer["weights"], dtype=np.float32)
        b = np.array(layer["biases"], dtype=np.float32)
        z = np.dot(h, W) + b
        if idx < len(layers) - 1:
            h = np.maximum(0.0, z)  # ReLU
        else:
            # Softmax numériquement stable
            z_shift = z - np.max(z, axis=1, keepdims=True)
            exp_z = np.exp(z_shift)
            probs = exp_z / np.sum(exp_z, axis=1, keepdims=True)
    preds = np.argmax(probs, axis=1)
    return preds, np.max(probs, axis=1)


def load_external_csv(csv_path: str, classes: list[str], mirror_left: bool = False):
    """
    Charge un CSV externe de landmarks.
    Supporte :
    - Format keypoint.csv : label_int_ou_lettre, x0, y0, ..., x20, y20 (+ colonnes vides éventuelles)
    - Format Collecteur Vectra : signer_id, dominance, lighting, label, x0, y0, ..., x20, y20
    """
    class_to_idx = {c: i for i, c in enumerate(classes)}
    X_list, y_list = [], []
    skipped = 0

    with open(csv_path, "r", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        for row in reader:
            # Nettoyer les cellules vides en fin de ligne
            clean = [c.strip() for c in row if c.strip() != ""]
            if not clean:
                continue

            # Ignorer l'en-tête éventuel
            if clean[0].lower() in ("signer_id", "label", "class"):
                continue

            # Détecter format Collecteur Vectra (45+ colonnes : signer_id, dominance, lighting, label, 42 coords)
            if len(clean) >= 46 and clean[3].upper() in class_to_idx:
                dominance = clean[1].lower()
                label_idx = class_to_idx[clean[3].upper()]
                coords_raw = clean[4:46]
                is_left = dominance == "left"
            else:
                # Format standard : label (int ou lettre), puis 42 coordonnées
                raw_label = clean[0]
                if raw_label.isdigit():
                    label_idx = int(raw_label)
                    if label_idx < 0 or label_idx >= len(classes):
                        skipped += 1
                        continue
                elif raw_label.upper() in class_to_idx:
                    label_idx = class_to_idx[raw_label.upper()]
                else:
                    skipped += 1
                    continue

                if len(clean) < 43:
                    skipped += 1
                    continue
                coords_raw = clean[1:43]
                is_left = False

            try:
                coords = np.array([float(v) for v in coords_raw], dtype=np.float32)
            except ValueError:
                skipped += 1
                continue

            if coords.shape != (42,):
                skipped += 1
                continue

            if mirror_left and is_left:
                pts = coords.reshape(21, 2)
                pts[:, 0] = -pts[:, 0]
                coords = pts.flatten()

            # Appliquer exactement la normalisation Vectra (wrist-relative + max abs)
            coords_norm = normalize_landmarks_2d(coords)
            X_list.append(coords_norm)
            y_list.append(label_idx)

    return np.array(X_list, dtype=np.float32), np.array(y_list, dtype=np.int32), skipped


def evaluate(X: np.ndarray, y: np.ndarray, classes: list[str], layers: list, title: str):
    """Calcule et affiche l'accuracy, le rapport par lettre et les principales confusions."""
    if len(X) == 0:
        print(f"[{title}] Aucun échantillon valide à évaluer.")
        return

    preds, confs = predict_mlp(X, layers)
    acc = accuracy_score(y, preds)

    present_labels = sorted(set(y.tolist()))
    present_names = [classes[i] for i in present_labels]

    print("=" * 64)
    print(f"ÉVALUATION EXTERNE : {title}")
    print(f"Échantillons : {len(X)} | Classes présentes : {len(present_labels)}/26")
    print(f"ACCURACY GLOBALE (GÉNÉRALISATION) : {acc * 100:.2f}%")
    print(f"Confiance moyenne : {np.mean(confs) * 100:.2f}%")
    print("=" * 64)
    print(
        classification_report(
            y,
            preds,
            labels=present_labels,
            target_names=present_names,
            digits=4,
            zero_division=0,
        )
    )

    # Top 10 des confusions
    cm = confusion_matrix(y, preds, labels=list(range(len(classes))))
    confusions = []
    for i in range(len(classes)):
        for j in range(len(classes)):
            if i != j and cm[i, j] > 0:
                confusions.append((int(cm[i, j]), classes[i], classes[j]))
    confusions.sort(reverse=True)

    print("Top 10 confusions (Réel -> Prédit) :")
    for count, real_c, pred_c in confusions[:10]:
        print(f"  {real_c} -> {pred_c} : {count}")

    # Distribution des classes
    counts = Counter(y.tolist())
    print(f"\nMin/Max échantillons par classe présente : {min(counts.values())} / {max(counts.values())}\n")


def main():
    parser = argparse.ArgumentParser(description="Évaluation externe du MLP alphabet Vectra.")
    parser.add_argument(
        "--csv",
        type=str,
        default=os.path.join("data", "external", "asl_recognition_keypoint.csv"),
        help="Chemin vers le CSV externe de landmarks.",
    )
    parser.add_argument(
        "--weights",
        type=str,
        default=os.path.join("models", "alphabet_weights.json"),
        help="Chemin vers les poids JSON du modèle déployé.",
    )
    parser.add_argument(
        "--mirror-left",
        action="store_true",
        help="Inverse l'axe X pour les échantillons annotés main gauche (Left).",
    )
    args = parser.parse_args()

    classes, layers = load_mlp_weights(args.weights)
    X, y, skipped = load_external_csv(args.csv, classes, mirror_left=args.mirror_left)
    if skipped > 0:
        print(f"Note : {skipped} lignes ignorées (hors classes A-Z ou format invalide).")
    evaluate(X, y, classes, layers, title=os.path.basename(args.csv))


if __name__ == "__main__":
    main()
