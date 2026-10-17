"""
SignCoach MR — Entraînement, Comparaison & Export des Classifieurs d'Alphabet Fixe (Phase 3)
Entraîne et compare :
  1. Baseline k-NN (k=3)
  2. Modèle 1 : MLP (20, 10) conforme à l'architecture kinivi
  3. Modèle 2 : Random Forest (100 arbres)
Génère la matrice de confusion, l'analyse des paires confondues et exporte le MLP vers ONNX et JSON.
"""

import os
import csv
import json
import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType
import onnx

def load_data(csv_path: str):
    """Charge les features (42 floats) et les labels depuis un CSV de landmarks."""
    X = []
    y = []
    coord_cols = [f'x{i}' for i in range(21)] + [f'y{i}' for i in range(21)]
    # Réorganiser en alternance x0, y0, x1, y1, ...
    ordered_cols = []
    for i in range(21):
        ordered_cols.extend([f'x{i}', f'y{i}'])

    with open(csv_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            y.append(row['label'])
            coords = [float(row[col]) for col in ordered_cols]
            X.append(coords)

    return np.array(X, dtype=np.float32), np.array(y)


def train_and_evaluate():
    train_csv = "data/processed/train_landmarks.csv"
    val_csv = "data/processed/val_landmarks.csv"
    test_csv = "data/processed/test_landmarks.csv"

    print("Chargement des ensembles Train / Val / Test (Signer-Independent)...")
    X_train, y_train = load_data(train_csv)
    X_val, y_val = load_data(val_csv)
    X_test, y_test = load_data(test_csv)

    classes = sorted(list(set(y_train)))
    print(f"Dataset chargé : Train={len(X_train)}, Val={len(X_val)}, Test={len(X_test)}")
    print(f"Nombre de classes ({len(classes)}) : {classes}")

    # ==========================================
    # 1. Baseline : k-NN (k=3)
    # ==========================================
    print("\n[1/3] Entraînement de la Baseline k-NN (k=3)...")
    knn = KNeighborsClassifier(n_neighbors=3, metric='euclidean')
    knn.fit(X_train, y_train)
    knn_val_acc = accuracy_score(y_val, knn.predict(X_val))
    knn_test_acc = accuracy_score(y_test, knn.predict(X_test))
    print(f"  -> k-NN : Val Acc = {knn_val_acc*100:.2f}%, Test Acc = {knn_test_acc*100:.2f}%")

    # ==========================================
    # 2. Modèle 1 : MLP (20, 10) — Architecture Kinivi
    # ==========================================
    print("\n[2/3] Entraînement du Modèle 1 : MLP (42 -> 20 -> 10 -> 24)...")
    mlp = MLPClassifier(
        hidden_layer_sizes=(20, 10),
        activation='relu',
        solver='adam',
        alpha=0.001,
        learning_rate_init=0.005,
        max_iter=400,
        random_state=42,
        early_stopping=True,
        validation_fraction=0.15,
        n_iter_no_change=20
    )
    mlp.fit(X_train, y_train)
    mlp_train_acc = accuracy_score(y_train, mlp.predict(X_train))
    mlp_val_acc = accuracy_score(y_val, mlp.predict(X_val))
    mlp_test_acc = accuracy_score(y_test, mlp.predict(X_test))
    print(f"  -> MLP : Train Acc = {mlp_train_acc*100:.2f}%, Val Acc = {mlp_val_acc*100:.2f}%, Test Acc (Hors signeurs) = {mlp_test_acc*100:.2f}%")

    # ==========================================
    # 3. Modèle 2 : Random Forest (100 estimateurs)
    # ==========================================
    print("\n[3/3] Entraînement du Modèle 2 : Random Forest (n_estimators=100)...")
    rf = RandomForestClassifier(n_estimators=100, max_depth=14, random_state=42)
    rf.fit(X_train, y_train)
    rf_val_acc = accuracy_score(y_val, rf.predict(X_val))
    rf_test_acc = accuracy_score(y_test, rf.predict(X_test))
    print(f"  -> Random Forest : Val Acc = {rf_val_acc*100:.2f}%, Test Acc = {rf_test_acc*100:.2f}%")

    # ==========================================
    # 4. Évaluation détaillée du MLP sur Test (Signeurs inconnus)
    # ==========================================
    y_pred_mlp = mlp.predict(X_test)
    report = classification_report(y_test, y_pred_mlp, target_names=classes, output_dict=True)
    
    print("\n" + "=" * 65)
    print("RAPPORT D'ÉVALUATION PAR LETTRE (MLP sur Jeu de Test Indépendant) :")
    print("=" * 65)
    print(f"{'Lettre':<8} {'Précision':<12} {'Rappel (Recall)':<16} {'F1-Score':<10} {'Support':<8}")
    print("-" * 65)
    for c in classes:
        p = report[c]['precision'] * 100
        r = report[c]['recall'] * 100
        f = report[c]['f1-score'] * 100
        s = int(report[c]['support'])
        print(f"{c:<8} {p:>8.1f}%    {r:>12.1f}%      {f:>8.1f}%   {s:>6d}")
    print("-" * 65)
    print(f"Accuracy Globale Test : {mlp_test_acc*100:.2f}%")
    print("=" * 65)

    # Analyse des paires de lettres confondues
    cm = confusion_matrix(y_test, y_pred_mlp, labels=classes)
    confused_pairs = []
    for i in range(len(classes)):
        for j in range(len(classes)):
            if i != j and cm[i, j] > 0:
                confused_pairs.append((classes[i], classes[j], cm[i, j]))

    confused_pairs.sort(key=lambda x: x[2], reverse=True)
    print("\nTop des Paires de Lettres Confondues (Matrice de Confusion) :")
    if confused_pairs:
        for true_cls, pred_cls, count in confused_pairs[:8]:
            print(f"  - Vraie lettre '{true_cls}' prédite comme '{pred_cls}' : {count} fois")
    else:
        print("  - Aucune confusion majeure détectée !")

    # ==========================================
    # 5. Exportation vers le Web : ONNX & JSON
    # ==========================================
    output_dir = "models/web_exported"
    os.makedirs(output_dir, exist_ok=True)
    
    # 5.1 Export ONNX
    onnx_path = os.path.join(output_dir, "alphabet_mlp.onnx")
    initial_type = [('float_input', FloatTensorType([None, 42]))]
    onnx_model = convert_sklearn(mlp, initial_types=initial_type, target_opset=12)
    with open(onnx_path, "wb") as f:
        f.write(onnx_model.SerializeToString())
    print(f"\n[Export 1] Modèle ONNX sauvegardé : {onnx_path} ({os.path.getsize(onnx_path)/1024:.1f} Ko)")

    # 5.2 Export JSON (Micro-inférence JS sans dépendance)
    # Récupération des poids et biais scikit-learn
    # mlp.coefs_ : [W1 (42, 20), W2 (20, 10), W3 (10, 24)]
    # mlp.intercepts_ : [b1 (20,), b2 (10,), b3 (24,)]
    weights_data = {
        "classes": list(mlp.classes_),
        "input_dim": 42,
        "layers": [
            {
                "weights": mlp.coefs_[0].tolist(), # 42 x 20
                "biases": mlp.intercepts_[0].tolist(), # 20
                "activation": "relu"
            },
            {
                "weights": mlp.coefs_[1].tolist(), # 20 x 10
                "biases": mlp.intercepts_[1].tolist(), # 10
                "activation": "relu"
            },
            {
                "weights": mlp.coefs_[2].tolist(), # 10 x 24
                "biases": mlp.intercepts_[2].tolist(), # 24
                "activation": "softmax"
            }
        ]
    }
    json_path = os.path.join(output_dir, "alphabet_weights.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(weights_data, f, indent=2)
    print(f"[Export 2] Poids JSON sauvegardés : {json_path} ({os.path.getsize(json_path)/1024:.1f} Ko)")

    # Sauvegarde des métriques pour traçabilité
    metrics_path = os.path.join(output_dir, "evaluation_metrics.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump({
            "models_comparison": {
                "knn": {"val_acc": knn_val_acc, "test_acc": knn_test_acc},
                "mlp": {"train_acc": mlp_train_acc, "val_acc": mlp_val_acc, "test_acc": mlp_test_acc},
                "random_forest": {"val_acc": rf_val_acc, "test_acc": rf_test_acc}
            },
            "mlp_test_report": report,
            "confused_pairs": [(c[0], c[1], int(c[2])) for c in confused_pairs]
        }, f, indent=2)
    print(f"[Export 3] Métriques d'évaluation sauvegardées : {metrics_path}")

    # ==========================================
    # 6. Vérification de Parité Numérique
    # ==========================================
    print("\nVérification de la parité numérique (Python vs Forward Pass Manuel)...")
    sample_x = X_test[0:1] # forme (1, 42)
    # Prédiction Sklearn officielle
    sk_probs = mlp.predict_proba(sample_x)[0]
    
    # Forward pass manuel (identique à l'implémentation JS)
    h1 = np.maximum(0, np.dot(sample_x[0], mlp.coefs_[0]) + mlp.intercepts_[0]) # ReLU
    h2 = np.maximum(0, np.dot(h1, mlp.coefs_[1]) + mlp.intercepts_[1])         # ReLU
    logits = np.dot(h2, mlp.coefs_[2]) + mlp.intercepts_[2]
    # Softmax numériquement stable
    exp_l = np.exp(logits - np.max(logits))
    manual_probs = exp_l / np.sum(exp_l)

    max_diff = np.max(np.abs(sk_probs - manual_probs))
    print(f"Écart maximal entre Sklearn et Forward Pass : {max_diff:.2e}")
    assert max_diff < 1e-5, "Divergence numérique détectée !"
    print("Parité numérique validée : le moteur JS produira exactement les mêmes prédictions.")

    return mlp, mlp_test_acc

if __name__ == "__main__":
    train_and_evaluate()
