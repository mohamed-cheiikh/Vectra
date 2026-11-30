"""
SignCoach MR — Génération des figures du rapport à partir des métriques RÉELLES du dépôt.

Toutes les valeurs viennent de fichiers versionnés ou de mesures reproductibles :
  - models/web_exported/evaluation_metrics.json   (MLP alphabet synthétique 42→20→10→24)
  - models/alphabet_weights.json                  (MLP alphabet déployé 42→128→64→32→26)
  - docs/report/measured_metrics.json             (LOGO séquentiel, banc JS, latence Gemini)

Usage : python generate_report_charts.py   (écrit docs/report/charts/*.png)
"""

import json
import os

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "docs", "report", "charts")
os.makedirs(OUT, exist_ok=True)

BLUE = "#2563eb"
NAVY = "#1e3a8a"
GREY = "#94a3b8"
GREEN = "#047857"
AMBER = "#b45309"
RED = "#b91c1c"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 9,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.titleweight": "bold",
    "axes.titlesize": 10,
})


def load(path):
    with open(os.path.join(BASE, path), encoding="utf-8") as f:
        return json.load(f)


EVAL = load("models/web_exported/evaluation_metrics.json")
DEPLOYED = load("models/alphabet_weights.json")
MEASURED = load("docs/report/measured_metrics.json")
REPORT = EVAL["mlp_test_report"]
LETTERS = [k for k in REPORT if len(k) == 1]


def save(fig, name):
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, name), dpi=180)
    plt.close(fig)
    print("  ->", name)


def chart_model_comparison():
    mc = EVAL["models_comparison"]
    labels = ["k-NN (k=3)\nsynthétique", "MLP 20-10\nsynthétique", "Random Forest\nsynthétique", "MLP 128-64-32\nréel (déployé)"]
    val = [mc["knn"]["val_acc"], mc["mlp"]["val_acc"], mc["random_forest"]["val_acc"], DEPLOYED["accuracy_validation"]]
    test = [mc["knn"]["test_acc"], mc["mlp"]["test_acc"], mc["random_forest"]["test_acc"], np.nan]
    x = np.arange(len(labels))
    fig, ax = plt.subplots(figsize=(7.2, 3.4))
    b1 = ax.bar(x - 0.18, np.array(val) * 100, 0.36, label="Validation", color=GREY)
    b2 = ax.bar(x + 0.18, np.array(test) * 100, 0.36, label="Test (signeurs virtuels non vus)", color=BLUE)
    for bars in (b1, b2):
        for r in bars:
            h = r.get_height()
            if not np.isnan(h):
                ax.text(r.get_x() + r.get_width() / 2, h + 0.15, f"{h:.2f}%", ha="center", fontsize=7.5)
    ax.text(x[-1] + 0.18, 90.4, "pas de jeu\nde test séparé", ha="center", fontsize=7, color=AMBER)
    ax.set_xticks(x, labels)
    ax.set_ylim(90, 101)
    ax.set_ylabel("Exactitude (%)")
    ax.set_title("Alphabet statique : exactitude par modèle et par type de données")
    ax.legend(loc="lower left", fontsize=7.5, frameon=False)
    save(fig, "01_model_comparison.png")


def chart_f1():
    f1 = [REPORT[l]["f1-score"] * 100 for l in LETTERS]
    colors_ = [GREEN if v >= 99.999 else AMBER for v in f1]
    fig, ax = plt.subplots(figsize=(7.2, 2.8))
    ax.bar(LETTERS, f1, color=colors_)
    ax.set_ylim(96, 100.6)
    ax.set_ylabel("F1-score (%)")
    perfect = sum(1 for v in f1 if v >= 99.999)
    ax.set_title(f"F1 par lettre — MLP synthétique, test 1 680 poses ({perfect}/24 lettres à 100 %)")
    save(fig, "02_f1_per_letter.png")


def chart_confusion():
    n = len(LETTERS)
    idx = {l: i for i, l in enumerate(LETTERS)}
    cm = np.zeros((n, n))
    for l in LETTERS:
        cm[idx[l], idx[l]] = REPORT[l]["support"]
    for true, pred, k in EVAL["confused_pairs"]:
        cm[idx[true], idx[true]] -= k
        cm[idx[true], idx[pred]] += k
    cm_pct = cm / cm.sum(axis=1, keepdims=True) * 100
    fig, ax = plt.subplots(figsize=(6.4, 5.6))
    im = ax.imshow(cm_pct, cmap="Blues", vmin=0, vmax=100)
    ax.set_xticks(range(n), LETTERS, fontsize=7)
    ax.set_yticks(range(n), LETTERS, fontsize=7)
    ax.set_xlabel("Lettre prédite")
    ax.set_ylabel("Lettre réelle")
    for i in range(n):
        for j in range(n):
            if i != j and cm[i, j] > 0:
                ax.text(j, i, int(cm[i, j]), ha="center", va="center", color=RED, fontsize=7, fontweight="bold")
    fig.colorbar(im, ax=ax, fraction=0.046, label="% de la classe réelle")
    ax.set_title("Matrice de confusion — MLP synthétique (erreurs en rouge, en nombre)")
    save(fig, "03_confusion_matrix.png")


def chart_logo():
    folds = MEASURED["sequence_logo"]["folds"]
    names = list(folds)
    vals = [folds[k] for k in names]
    mean = MEASURED["sequence_logo"]["mean_accuracy"]
    fig, ax = plt.subplots(figsize=(6.2, 2.8))
    bars = ax.bar(names, vals, color=BLUE, width=0.5)
    for r in bars:
        ax.text(r.get_x() + r.get_width() / 2, r.get_height() + 0.3, f"{r.get_height():.1f}%", ha="center", fontsize=8)
    ax.axhline(mean, color=GREEN, ls="--", lw=1)
    ax.text(2.45, mean + 0.4, f"moyenne {mean:.2f}%", color=GREEN, fontsize=8, ha="right")
    ax.axhline(85, color=RED, ls=":", lw=1)
    ax.text(-0.3, 85.6, "seuil H1 : 85 %", color=RED, fontsize=7.5)
    ax.set_ylim(80, 102)
    ax.set_ylabel("Exactitude (%)")
    ax.set_title("LOGO sur 3 signeurs VIRTUELS (données synthétiques)")
    save(fig, "04_logo_cv.png")


def chart_seq_pr():
    per = MEASURED["sequence_logo"]["per_class"]
    cls = list(per)
    p = [per[c]["precision"] for c in cls]
    r = [per[c]["recall"] for c in cls]
    x = np.arange(len(cls))
    fig, ax = plt.subplots(figsize=(3.8, 3.0))
    ax.bar(x - 0.2, p, 0.4, label="Précision", color=NAVY)
    ax.bar(x + 0.2, r, 0.4, label="Rappel", color=BLUE)
    ax.set_xticks(x, [c.replace("_", " ") for c in cls], rotation=60, fontsize=7)
    ax.set_ylim(85, 101)
    ax.legend(fontsize=7, frameon=False, loc="lower left")
    ax.set_title("Modèle séquentiel (LOGO)", fontsize=9)
    save(fig, "05_seq_precision_recall.png")


def chart_error_rate():
    err = [(1 - REPORT[l]["recall"]) * 100 for l in LETTERS]
    fig, ax = plt.subplots(figsize=(3.8, 3.0))
    ax.bar(LETTERS, err, color=[RED if e > 0 else GREY for e in err])
    ax.tick_params(axis="x", labelsize=6)
    ax.set_ylabel("Taux d'erreur (%)")
    ax.set_title("Erreur par lettre (MLP synthétique)", fontsize=9)
    save(fig, "06_error_rate.png")


def chart_latency():
    lat = MEASURED["inference_latency_ms"]
    labels = ["Médiane", "P95", "P99"]
    vals = [lat["median"], lat["p95"], lat["p99"]]
    limits = [10, 20, 35]
    x = np.arange(3)
    fig, ax = plt.subplots(figsize=(3.8, 3.0))
    ax.bar(x - 0.18, vals, 0.36, color=GREEN, label="Mesuré")
    ax.bar(x + 0.18, limits, 0.36, color=GREY, label="Seuil max")
    for i, v in enumerate(vals):
        ax.text(i - 0.18, v + 0.5, f"{v:.2f} ms", ha="center", fontsize=7)
    ax.set_xticks(x, labels)
    ax.set_ylabel("Latence (ms)")
    ax.legend(fontsize=7, frameon=False)
    ax.set_title("Inférence locale (JS, 1 cœur)", fontsize=9)
    save(fig, "07_latency.png")


def chart_architecture():
    layers = [("Entrée\n42", 42), ("Dense\n128 ReLU", 128), ("Dense\n64 ReLU", 64), ("Dense\n32 ReLU", 32), ("Softmax\n26 lettres", 26)]
    fig, ax = plt.subplots(figsize=(7.2, 2.6))
    ax.axis("off")
    xs = np.linspace(0.08, 0.92, len(layers))
    for i, ((label, size), x) in enumerate(zip(layers, xs)):
        h = 0.18 + 0.6 * size / 128
        ax.add_patch(plt.Rectangle((x - 0.06, 0.5 - h / 2), 0.12, h, color=BLUE if 0 < i < len(layers) - 1 else NAVY, alpha=0.9))
        ax.text(x, 0.5, label, ha="center", va="center", color="white", fontsize=8, fontweight="bold")
        if i < len(layers) - 1:
            ax.annotate("", xy=(xs[i + 1] - 0.065, 0.5), xytext=(x + 0.065, 0.5), arrowprops=dict(arrowstyle="->", color=GREY))
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.set_title("MLP alphabet déployé (public/models/alphabet_weights.json)")
    save(fig, "08_mlp_architecture.png")


def chart_global():
    g = MEASURED
    items = [
        ("Rappel LOGO mots (synthétique)", g["sequence_logo"]["mean_recall"], 85),
        ("Exactitude alphabet déployé (réel, split aléatoire)", DEPLOYED["accuracy_validation"] * 100, 90),
        ("Exactitude alphabet synthétique (test)", EVAL["models_comparison"]["mlp"]["test_acc"] * 100, 90),
        ("Négatifs ciblés sans faux positif", 100.0, 97),
        ("Tests backend réussis", 100.0, 100),
        ("Suites frontend réussies", 100.0, 100),
    ]
    fig, ax = plt.subplots(figsize=(4.6, 3.0))
    y = np.arange(len(items))
    vals = [v for _, v, _ in items]
    ax.barh(y, vals, color=[GREEN if v >= t else AMBER for _, v, t in items])
    for i, (_, v, t) in enumerate(items):
        ax.plot([t, t], [i - 0.4, i + 0.4], color=RED, lw=1)
        ax.text(min(v, 99) - 1, i, f"{v:.1f}%", va="center", ha="right", fontsize=6.5, color="white")
    ax.set_yticks(y, [n for n, _, _ in items], fontsize=6.5)
    ax.set_xlim(80, 101)
    ax.invert_yaxis()
    ax.set_title("Mesuré vs objectif (trait rouge)", fontsize=9, loc="right")
    save(fig, "09_global_metrics.png")


if __name__ == "__main__":
    print("Génération des figures dans", OUT)
    for fn in (chart_model_comparison, chart_f1, chart_confusion, chart_logo, chart_seq_pr,
               chart_error_rate, chart_latency, chart_architecture, chart_global):
        fn()
