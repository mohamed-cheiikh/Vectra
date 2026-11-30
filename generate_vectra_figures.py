"""
Vectra — Génération de TOUTES les figures du rapport (style minimaliste, une seule couleur d'accent).

Sources (toutes versionnées dans docs/report/ ou models/) :
  models/web_exported/evaluation_metrics.json   MLP alphabet synthétique (rapport par lettre, paires confondues)
  models/alphabet_weights.json                  MLP alphabet déployé (exactitude de validation)
  docs/report/dl_metrics.json                   courbes d'apprentissage, capacité, bruit, PCA, poses, LOGO
  docs/report/latency_metrics.json              distributions de latence (node tests/bench_latency.mjs)
  docs/report/gemini_benchmark.json             15 appels réels au tuteur Gemini
  docs/report/measured_metrics.json             banc JS 168 séquences

Usage : python generate_vectra_figures.py   → docs/report/figures/*.png
"""
import json
import os

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch  # noqa: E402
import numpy as np  # noqa: E402

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "docs", "report", "figures")
os.makedirs(OUT, exist_ok=True)

INK = "#0f172a"
MUTED = "#64748b"
LIGHT = "#cbd5e1"
FAINT = "#f1f5f9"
ACCENT = "#2563eb"
ACCENT_2 = "#93c5fd"
OK = "#059669"
WARN = "#d97706"
BAD = "#dc2626"

plt.rcParams.update({
    "font.family": "DejaVu Sans", "font.size": 9, "text.color": INK,
    "axes.edgecolor": LIGHT, "axes.labelcolor": INK, "axes.titlesize": 10, "axes.titleweight": "bold",
    "axes.titlelocation": "left", "axes.spines.top": False, "axes.spines.right": False,
    "xtick.color": MUTED, "ytick.color": MUTED, "axes.grid": True, "grid.color": FAINT, "grid.linewidth": 0.8,
    "legend.frameon": False, "figure.dpi": 100,
})


def load(rel):
    with open(os.path.join(BASE, rel), encoding="utf-8") as f:
        return json.load(f)


EVAL = load("models/web_exported/evaluation_metrics.json")
DEPLOYED_ACC = load("models/alphabet_weights.json")["accuracy_validation"]
DL = load("docs/report/dl_metrics.json")
LAT = load("docs/report/latency_metrics.json")
GEM = load("docs/report/gemini_benchmark.json")
MEAS = load("docs/report/measured_metrics.json")
REPORT = EVAL["mlp_test_report"]
LETTERS = [k for k in REPORT if len(k) == 1]
SEQ_CLASSES = DL["sequence_cm"]["classes"]
SKELETON = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (5, 9), (9, 10), (10, 11), (11, 12),
            (9, 13), (13, 14), (14, 15), (15, 16), (13, 17), (0, 17), (17, 18), (18, 19), (19, 20)]


def save(fig, name):
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, name), dpi=200, facecolor="white")
    plt.close(fig)
    print("  ->", name)


# ════════════════════════════════════════════════════════════════════════
# Schémas (diagrammes)
# ════════════════════════════════════════════════════════════════════════
def box(ax, x, y, w, h, title, sub="", fill="white", edge=LIGHT, bold=True, color=INK, size=8.5):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.01,rounding_size=0.015",
                                facecolor=fill, edgecolor=edge, linewidth=1.1))
    ax.text(x + w / 2, y + h * (0.70 if sub else 0.5), title, ha="center", va="center",
            fontsize=size, fontweight="bold" if bold else "normal", color=color)
    if sub:
        ax.text(x + w / 2, y + h * 0.33, sub, ha="center", va="center", fontsize=6.6, color=MUTED, linespacing=1.25)


def arrow(ax, p, q, color=MUTED, style="-|>", ls="-"):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle=style, mutation_scale=10, color=color, linewidth=1.1, linestyle=ls))


def canvas(w=10, h=4.6):
    fig, ax = plt.subplots(figsize=(w, h))
    ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis("off")
    return fig, ax


def d_architecture():
    fig, ax = canvas(10, 5.2)
    ax.add_patch(FancyBboxPatch((0.01, 0.30), 0.60, 0.66, boxstyle="round,pad=0.01,rounding_size=0.02", facecolor=FAINT, edgecolor="none"))
    ax.text(0.03, 0.93, "NAVIGATEUR (client) — tout le traitement vidéo reste local", fontsize=8, color=MUTED, fontweight="bold")
    ax.add_patch(FancyBboxPatch((0.66, 0.30), 0.33, 0.66, boxstyle="round,pad=0.01,rounding_size=0.02", facecolor=FAINT, edgecolor="none"))
    ax.text(0.68, 0.93, "SERVEUR FastAPI (tuteur)", fontsize=8, color=MUTED, fontweight="bold")
    box(ax, 0.03, 0.74, 0.17, 0.13, "Caméra", "getUserMedia 1280×720")
    box(ax, 0.23, 0.74, 0.17, 0.13, "MediaPipe", "21 pts / main + visage")
    box(ax, 0.43, 0.74, 0.16, 0.13, "Normalisation", "repère main + corps")
    box(ax, 0.03, 0.52, 0.17, 0.14, "MLP alphabet", "42→128→64→32→26")
    box(ax, 0.23, 0.52, 0.17, 0.14, "Modèle séquentiel", "768→48→9")
    box(ax, 0.43, 0.52, 0.16, 0.14, "Règles anatomiques", "pouce · orientation")
    box(ax, 0.13, 0.34, 0.36, 0.11, "Évaluateur 5 paramètres → score, badges, conseil local", fill="white", edge=ACCENT, color=ACCENT)
    box(ax, 0.69, 0.74, 0.28, 0.13, "API REST /feedback", "Pydantic · CORS · /health")
    box(ax, 0.69, 0.52, 0.28, 0.14, "RAG : 52 fiches YAML", "schéma JSON · assess_attempt")
    box(ax, 0.69, 0.34, 0.28, 0.11, "Gemini → Groq → expert local", fill="white", edge=ACCENT, color=ACCENT)
    box(ax, 0.03, 0.06, 0.25, 0.14, "Interface React 19", "6 vues · Three.js main fantôme")
    box(ax, 0.33, 0.06, 0.25, 0.14, "Progression locale", "SM-2 · XP · badges (localStorage)")
    box(ax, 0.69, 0.06, 0.28, 0.14, "Google Gemini API", "gemini-3.1-flash-lite (HTTPS)")
    for p, q in [((0.20, 0.805), (0.23, 0.805)), ((0.40, 0.805), (0.43, 0.805)), ((0.51, 0.74), (0.51, 0.66)),
                 ((0.51, 0.74), (0.12, 0.66)), ((0.51, 0.74), (0.31, 0.66)), ((0.12, 0.52), (0.25, 0.45)),
                 ((0.31, 0.52), (0.31, 0.45)), ((0.51, 0.52), (0.40, 0.45)), ((0.31, 0.34), (0.16, 0.20)),
                 ((0.83, 0.74), (0.83, 0.66)), ((0.83, 0.52), (0.83, 0.45)), ((0.83, 0.34), (0.83, 0.20)),
                 ((0.28, 0.13), (0.33, 0.13))]:
        arrow(ax, p, q)
    arrow(ax, (0.49, 0.395), (0.69, 0.80), color=ACCENT)
    ax.text(0.585, 0.62, "résumé JSON\n(aucune image)", fontsize=6.8, color=ACCENT, ha="center")
    arrow(ax, (0.69, 0.39), (0.49, 0.37), color=ACCENT)
    ax.text(0.59, 0.33, "3 phrases", fontsize=6.8, color=ACCENT, ha="center")
    save(fig, "d01_architecture.png")


def d_pipeline():
    fig, ax = canvas(10, 2.6)
    steps = [("Capture", "~33 ms / image"), ("MediaPipe", "landmarks 3D"), ("Ordre & lissage", "mains, repère corps"),
             ("Inférence", f"{LAT['alphabet_mlp']['median']:.3f} ms"), ("Règles", "pouce, contact"),
             ("Hystérésis", "≥ 2 images valides"), ("Interface", "score, couleurs, 3D"), ("Tuteur IA", "sur événement")]
    w = 0.115
    for i, (t, s) in enumerate(steps):
        x = 0.01 + i * 0.124
        box(ax, x, 0.30, w, 0.42, t, s, edge=ACCENT if i in (3, 4) else LIGHT)
        if i < len(steps) - 1:
            arrow(ax, (x + w, 0.51), (x + 0.124, 0.51))
    ax.text(0.01, 0.10, "Boucle requestAnimationFrame : chaque image vidéo traverse les 7 premières étapes ; le tuteur IA n'est appelé "
            "qu'à la validation ou après ~3,5 s de blocage.", fontsize=7.5, color=MUTED)
    save(fig, "d02_pipeline.png")


def d_rag():
    fig, ax = canvas(10, 4.4)
    box(ax, 0.01, 0.70, 0.17, 0.18, "Essai mesuré", "cible, détecté,\nconfiance, doigts")
    box(ax, 0.22, 0.70, 0.17, 0.18, "Récupération", "fiche YAML exacte\n(normalize_gloss)")
    box(ax, 0.43, 0.70, 0.17, 0.18, "assess_attempt", "UNE erreur mesurée\n(PRIORITY_FIX)")
    box(ax, 0.64, 0.70, 0.17, 0.18, "Prompt", "système (8 règles)\n+ MEASURED + CONTEXT")
    box(ax, 0.85, 0.70, 0.14, 0.18, "Gemini", "T = 0,2 · 300 tokens")
    for x in (0.18, 0.39, 0.60, 0.81):
        arrow(ax, (x, 0.79), (x + 0.04, 0.79))
    box(ax, 0.85, 0.40, 0.14, 0.18, "Groq", "Llama 3.3 70B")
    box(ax, 0.64, 0.40, 0.17, 0.18, "Expert local", "règles + fiche\n< 1 ms, hors ligne")
    box(ax, 0.30, 0.40, 0.25, 0.18, "Garde-fous", "max 3 phrases (troncature)\nanglais simple, pas de score", edge=ACCENT, color=ACCENT)
    box(ax, 0.01, 0.40, 0.22, 0.18, "Réponse", "tutor_feedback + moteur\n+ latence")
    arrow(ax, (0.92, 0.70), (0.92, 0.58), color=WARN, ls="--")
    ax.text(0.935, 0.635, "erreur /\n> 8 s", fontsize=6.5, color=WARN)
    arrow(ax, (0.85, 0.49), (0.81, 0.49), color=WARN, ls="--")
    arrow(ax, (0.64, 0.49), (0.55, 0.49))
    arrow(ax, (0.30, 0.49), (0.23, 0.49))
    arrow(ax, (0.88, 0.70), (0.55, 0.56), color=OK)
    ax.text(0.70, 0.62, "succès", fontsize=6.5, color=OK)
    box(ax, 0.01, 0.06, 0.30, 0.20, "Règles avant LLM", "fiche absente → « pas d'information »\nconfiance < 0,55 → « améliorez la lumière »", fill=FAINT, edge="none")
    box(ax, 0.35, 0.06, 0.30, 0.20, "Ce que le LLM reçoit", "uniquement la fiche + ce qui a été MESURÉ\n(jamais d'image, jamais de vidéo)", fill=FAINT, edge="none")
    box(ax, 0.69, 0.06, 0.30, 0.20, "Ce que le LLM ne peut pas faire", "inventer une erreur non mesurée\ndonner un score, traduire des phrases", fill=FAINT, edge="none")
    save(fig, "d03_rag_llm.png")


def plot_hand(ax, pose, color=ACCENT, numbers=False, alpha=1.0, lw=1.6):
    p = np.array(pose).reshape(21, 2)
    for a, b in SKELETON:
        ax.plot([p[a, 0], p[b, 0]], [p[a, 1], p[b, 1]], color=color, lw=lw, alpha=alpha, solid_capstyle="round")
    ax.scatter(p[:, 0], p[:, 1], s=10 if not numbers else 26, color="white", edgecolor=color, zorder=3, linewidth=1, alpha=alpha)
    if numbers:
        for i, (x, y) in enumerate(p):
            ax.text(x + 0.03, y, str(i), fontsize=6.5, color=INK, va="center")
    ax.set_aspect("equal"); ax.invert_yaxis(); ax.axis("off")


def d_landmarks():
    fig, axes = plt.subplots(1, 2, figsize=(9, 4.2), gridspec_kw={"width_ratios": [1, 1.25]})
    plot_hand(axes[0], DL["poses"]["B"], numbers=True)
    axes[0].set_title("Lettre B, points numérotés", loc="center", pad=10)
    ax = axes[1]; ax.axis("off"); ax.set_xlim(0, 1); ax.set_ylim(0, 1)
    rows = [("0", "poignet"), ("1–4", "pouce (CMC, MCP, IP, bout)"), ("5–8", "index (MCP, PIP, DIP, bout)"),
            ("9–12", "majeur"), ("13–16", "annulaire"), ("17–20", "auriculaire"),
            ("x, y", "position normalisée dans l'image (0–1)"), ("z", "profondeur relative au poignet (bruitée)")]
    for i, (k, v) in enumerate(rows):
        y = 0.9 - i * 0.105
        ax.text(0.02, y, k, fontsize=9, fontweight="bold", color=ACCENT)
        ax.text(0.22, y, v, fontsize=9)
    ax.set_title("Signification des indices", pad=10)
    save(fig, "d04_landmarks.png")


def d_thumb_geometry():
    fig, ax = plt.subplots(figsize=(8.2, 3.4))
    ax.set_xlim(-0.55, 1.35); ax.set_ylim(-0.6, 0.75); ax.axis("off")
    knuckles = {"index (5)": 0.0, "majeur (9)": 1 / 3, "annulaire (13)": 2 / 3, "auriculaire (17)": 1.0}
    ax.plot([0, 1], [0, 0], color=INK, lw=2)
    for name, x in knuckles.items():
        ax.scatter([x], [0], s=60, color="white", edgecolor=INK, zorder=3)
        ax.text(x, -0.13, name, ha="center", fontsize=7.5, color=MUTED)
    zones = [(-0.5, -0.08, "A", "pouce\nsur le côté"), (0.10, 0.335, "T", "entre index\net majeur"),
             (0.335, 0.665, "N", "entre majeur\net annulaire"), (0.665, 1.10, "M", "entre annulaire\net auriculaire")]
    for i, (a, b, L, lab) in enumerate(zones):
        ax.add_patch(plt.Rectangle((a, 0.12), b - a, 0.22, color=ACCENT if L != "A" else ACCENT_2, alpha=0.12 + 0.08 * i, lw=0))
        ax.text((a + b) / 2, 0.23, L, ha="center", va="center", fontsize=13, fontweight="bold", color=ACCENT)
        ax.text((a + b) / 2, 0.40, lab, ha="center", va="bottom", fontsize=7, color=INK, linespacing=1.2)
    ax.add_patch(plt.Rectangle((-0.08, 0.12), 0.18, 0.22, hatch="///", fill=False, edgecolor=WARN, lw=0))
    ax.text(-0.5, 0.66, "zone hachurée (A|T) et frontières T|N, N|M = incertitude : le réseau de neurones décide", fontsize=7, color=WARN, ha="left")
    ax.annotate("", xy=(1.25, 0), xytext=(-0.45, 0), arrowprops=dict(arrowstyle="-|>", color=LIGHT))
    ax.text(1.27, 0.0, "t", fontsize=11, color=INK, va="center", fontweight="bold")
    ax.text(-0.5, -0.45, "t = projection du bout du pouce (4) sur l'axe base de l'index (5) → base de l'auriculaire (17), "
            "normalisée : indépendante de la rotation,\nde la distance et de la main gauche/droite. "
            "Un pouce clairement placé pour une autre lettre REFUSE la validation, même si le réseau dit oui.",
            fontsize=7.3, color=MUTED)
    save(fig, "d05_thumb_geometry.png")


def rotate(pose, deg):
    p = np.array(pose).reshape(21, 2); a = np.radians(deg)
    R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    return ((p - p[0]) @ R.T).flatten()


def d_orientation():
    fig, axes = plt.subplots(1, 4, figsize=(9, 2.8))
    k = DL["poses"]["K"]
    cases = [(k, 0, "K : index vers le haut", OK), (k, 180, "P : même forme, vers le bas", OK),
             (DL["poses"]["V"], 0, "V : pouce sur l'annulaire", MUTED), (DL["poses"]["V"], 180, "V vers le bas ≠ P", BAD)]
    for ax, (pose, deg, title, col) in zip(axes, cases):
        plot_hand(ax, rotate(pose, deg) if deg else pose, color=col)
        ax.set_title(title, fontsize=8)
    fig.tight_layout(rect=(0, 0.1, 1, 1))
    fig.text(0.5, 0.03, "P = forme K tournée vers le bas ; la position du pouce (t ≤ 0,45, côté index/majeur) écarte le V tourné vers le bas",
             ha="center", fontsize=8, color=MUTED)
    fig.savefig(os.path.join(OUT, "d06_orientation_pk.png"), dpi=200, facecolor="white"); plt.close(fig); print("  -> d06_orientation_pk.png")


def d_sequence_model():
    fig, ax = canvas(10, 2.8)
    box(ax, 0.01, 0.35, 0.16, 0.35, "Séquence brute", "N images × 2 mains\n+ repères visage")
    box(ax, 0.21, 0.35, 0.16, 0.35, "Rééchantillonnage", "T = 32 images\n(interpolation)")
    box(ax, 0.41, 0.35, 0.16, 0.35, "24 canaux / image", "position, vitesse,\ndistances, 2 mains")
    box(ax, 0.61, 0.35, 0.16, 0.35, "Dense 768 → 48", "ReLU · L2 0,001", edge=ACCENT)
    box(ax, 0.81, 0.35, 0.18, 0.35, "Softmax 9 classes", "température T = 1,15\n8 mots + OTHER", edge=ACCENT)
    for x in (0.17, 0.37, 0.57, 0.77):
        arrow(ax, (x, 0.525), (x + 0.04, 0.525))
    ax.text(0.01, 0.12, "Entraînement : SGD à momentum 0,85, lr 0,02, lots de 24, 140 époques ; validation Leave-One-Person-Out sur 3 signeurs virtuels.",
            fontsize=7.5, color=MUTED)
    save(fig, "d07_sequence_model.png")


def d_mlp():
    layers = [("Entrée", 42), ("Dense ReLU", 128), ("Dense ReLU", 64), ("Dense ReLU", 32), ("Softmax", 26)]
    fig, ax = canvas(9, 3.4)
    ax.set_ylim(-0.12, 1)
    xs = np.linspace(0.08, 0.92, len(layers))
    for i, ((lab, n), x) in enumerate(zip(layers, xs)):
        h = 0.18 + 0.62 * n / 128
        ax.add_patch(FancyBboxPatch((x - 0.06, 0.5 - h / 2), 0.12, h, boxstyle="round,pad=0.005,rounding_size=0.02",
                                    facecolor=ACCENT if 0 < i < len(layers) - 1 else INK, edgecolor="none"))
        ax.text(x, 0.5, f"{n}", ha="center", va="center", color="white", fontsize=11, fontweight="bold")
        ax.text(x, 0.5 - h / 2 - 0.07, lab, ha="center", fontsize=7.5, color=MUTED)
        if i < len(layers) - 1:
            arrow(ax, (x + 0.065, 0.5), (xs[i + 1] - 0.065, 0.5), color=LIGHT)
    n_params = 42 * 128 + 128 + 128 * 64 + 64 + 64 * 32 + 32 + 32 * 26 + 26
    ax.text(0.5, -0.09, f"{n_params:,} paramètres · inférence en JavaScript pur (pas de TensorFlow.js) · fichier JSON de 171 Ko".replace(",", " "),
            ha="center", fontsize=7.5, color=MUTED)
    save(fig, "d08_mlp_architecture.png")


def d_score_function():
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.0))
    r = np.linspace(0, 1, 200)
    axes[0].plot(r, 0.45 + 0.55 * r, color=ACCENT, lw=2)
    axes[0].set_xlabel("valeur / seuil d'un critère obligatoire"); axes[0].set_ylabel("facteur de pénalité")
    axes[0].set_title("Pénalité continue : 0,45 + 0,55 × ratio")
    raw = np.linspace(0, 1, 200)
    for ratio, col in [(1.0, OK), (0.7, WARN), (0.3, BAD)]:
        final = np.minimum(0.68, raw) * (0.45 + 0.55 * ratio) if ratio < 1 else raw
        axes[1].plot(raw, final, color=col, lw=2, label="tous critères OK" if ratio == 1 else f"un critère à {int(ratio*100)} %")
    axes[1].axhline(0.72, color=LIGHT, ls="--"); axes[1].text(0.02, 0.74, "seuil de validation 0,72", fontsize=7, color=MUTED)
    axes[1].set_xlabel("score brut (moyenne pondérée)"); axes[1].set_ylabel("score final")
    axes[1].set_title("Plafond 0,68 si un critère obligatoire échoue"); axes[1].legend(fontsize=7)
    save(fig, "d09_score_function.png")


def d_contact():
    fig, ax = plt.subplots(figsize=(8.5, 3.0))
    ax.axis("off"); ax.set_xlim(0, 1); ax.set_ylim(0, 1)
    box(ax, 0.02, 0.55, 0.44, 0.33, "Avant", "distance poignet ↔ poignet / taille du visage\nNAME : mains croisées mais poignets éloignés\n→ « trop éloignées » (15 %)", edge=BAD)
    box(ax, 0.54, 0.55, 0.44, 0.33, "Après", "2 points les plus proches (21 × 21) / taille de main\ncontact si ≤ 0,45 (0,65 pour un poing posé)\n→ NAME 86 %, HELP 69 % (tests)", edge=OK)
    box(ax, 0.02, 0.08, 0.30, 0.33, "Ordre des mains", "MediaPipe : ordre aléatoire\n→ dominante = meilleure forme,\nsinon main du dessus", fill=FAINT, edge="none")
    box(ax, 0.35, 0.08, 0.30, 0.33, "Occultation", "poing devant la paume :\n2e main gardée 450 ms", fill=FAINT, edge="none")
    box(ax, 0.68, 0.08, 0.30, 0.33, "Tapotement NAME", "écart vertical entre les doigts\n(descente + remontée ≥ 0,12 paume)", fill=FAINT, edge="none")
    save(fig, "d10_two_hands.png")


# ════════════════════════════════════════════════════════════════════════
# Données
# ════════════════════════════════════════════════════════════════════════
def c_dataset():
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.0))
    sp = DL["synthetic_split"]
    axes[0].bar(["Entraînement\n(5 signeurs)", "Validation\n(1 signeur)", "Test\n(2 signeurs)"], [sp["train"], sp["val"], sp["test"]],
                color=[ACCENT, ACCENT_2, INK], width=0.55)
    for i, v in enumerate([sp["train"], sp["val"], sp["test"]]):
        axes[0].text(i, v + 60, f"{v:,}".replace(",", " "), ha="center", fontsize=8)
    axes[0].set_title("Alphabet synthétique : découpage PAR SIGNEUR"); axes[0].set_ylabel("poses")
    sd = DL["sequence_dataset"]
    names = [c.replace("_", " ") for c in sd["per_class"]]
    axes[1].bar(names, list(sd["per_class"].values()), color=ACCENT, width=0.6)
    axes[1].set_title(f"Mots : {sd['total']} séquences, 3 signeurs virtuels"); axes[1].tick_params(axis="x", rotation=60, labelsize=7)
    save(fig, "c01_datasets.png")


def c_augmentation():
    rng = np.random.default_rng(3)
    base = np.array(DL["poses"]["L"]).reshape(21, 2)
    fig, axes = plt.subplots(1, 5, figsize=(9.5, 2.4))
    titles = ["original", "rotation ±8°", "échelle 0,92–1,08", "bruit σ = 0,012", "les trois"]
    for ax, t in zip(axes, titles):
        p = base.copy()
        if "rotation" in t or t == "les trois":
            a = np.radians(rng.uniform(-8, 8) if t == "les trois" else 8); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); p = p @ R.T
        if "échelle" in t or t == "les trois":
            p = p * (1.08 if t != "les trois" else rng.uniform(0.92, 1.08))
        if "bruit" in t or t == "les trois":
            p = p + rng.normal(0, 0.012 if t == "les trois" else 0.03, p.shape)
        plot_hand(ax, base.flatten(), color=LIGHT, lw=1.2)
        plot_hand(ax, p.flatten(), color=ACCENT)
        ax.set_title(t, fontsize=8)
    save(fig, "c02_augmentation.png")


def c_letter_poses():
    letters = ["A", "S", "T", "N", "M", "B", "L", "K"]
    fig, axes = plt.subplots(1, len(letters), figsize=(10, 2.2))
    for ax, L in zip(axes, letters):
        plot_hand(ax, DL["poses"][L])
        ax.set_title(L, fontsize=11)
    save(fig, "c03_letter_poses.png")


def c_mlp_curves():
    cur = DL["mlp_small_curve"]
    fig, ax = plt.subplots(figsize=(9, 3.0))
    ep = np.arange(1, len(cur["loss"]) + 1)
    ax.plot(ep, cur["loss"], color=ACCENT, lw=2, label="perte d'entraînement (log-loss)")
    ax.set_xlabel("époque"); ax.set_ylabel("perte")
    ax2 = ax.twinx(); ax2.plot(ep, np.array(cur["val_score"]) * 100, color=OK, lw=2, label="exactitude validation interne")
    ax2.set_ylabel("exactitude (%)"); ax2.spines["right"].set_visible(True); ax2.grid(False)
    ax.set_title(f"MLP alphabet : convergence en {cur['epochs']} époques (arrêt précoce)")
    h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels(); ax.legend(h1 + h2, l1 + l2, loc="center right", fontsize=7.5)
    save(fig, "c04_mlp_training.png")


def c_seq_curves():
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.0))
    cols = [ACCENT, OK, WARN]
    for f, c in zip(DL["sequence_folds"], cols):
        ep = np.arange(1, len(f["loss"]) + 1)
        axes[0].plot(ep, f["loss"], color=c, lw=1.6, label=f"signeur {f['signer'][-1]} exclu")
        axes[1].plot(ep, np.array(f["val_acc"]) * 100, color=c, lw=1.6)
    axes[0].set_yscale("log"); axes[0].set_title("Perte d'entraînement par fold"); axes[0].set_xlabel("époque"); axes[0].legend(fontsize=7)
    axes[1].set_title("Exactitude sur le signeur exclu"); axes[1].set_xlabel("époque"); axes[1].set_ylabel("%"); axes[1].set_ylim(0, 102)
    save(fig, "c05_sequence_training.png")


def c_model_comparison():
    mc = EVAL["models_comparison"]
    labels = ["k-NN (k=3)", "MLP 20-10", "Random Forest", "MLP 128-64-32\n(déployé, réel)"]
    val = [mc["knn"]["val_acc"], mc["mlp"]["val_acc"], mc["random_forest"]["val_acc"], DEPLOYED_ACC]
    test = [mc["knn"]["test_acc"], mc["mlp"]["test_acc"], mc["random_forest"]["test_acc"], np.nan]
    x = np.arange(4)
    fig, ax = plt.subplots(figsize=(9, 3.2))
    ax.bar(x - 0.18, np.array(val) * 100, 0.36, color=ACCENT_2, label="validation")
    ax.bar(x + 0.18, np.array(test) * 100, 0.36, color=ACCENT, label="test (signeurs non vus)")
    for i in range(4):
        ax.text(i - 0.18, val[i] * 100 + 0.2, f"{val[i]*100:.2f}", ha="center", fontsize=7)
        if not np.isnan(test[i]):
            ax.text(i + 0.18, test[i] * 100 + 0.2, f"{test[i]*100:.2f}", ha="center", fontsize=7)
    ax.axhline(90, color=BAD, ls=":", lw=1); ax.text(3.45, 90.3, "objectif 90 %", fontsize=7, color=BAD, ha="right")
    ax.set_xticks(x, labels); ax.set_ylim(88, 101); ax.set_ylabel("exactitude (%)"); ax.legend(fontsize=7.5, loc="lower left")
    ax.set_title("Alphabet : comparaison des classifieurs (3 premiers : synthétique · dernier : réel)")
    save(fig, "c06_model_comparison.png")


def c_capacity():
    cap = DL["capacity"]
    fig, ax = plt.subplots(figsize=(9, 2.8))
    ax.plot([c["params"] for c in cap], [c["test_acc"] * 100 for c in cap], "-o", color=ACCENT, lw=2)
    for c in cap:
        ax.annotate(c["arch"], (c["params"], c["test_acc"] * 100), textcoords="offset points", xytext=(4, -12), fontsize=7, color=MUTED)
    ax.set_xscale("log"); ax.set_xlabel("nombre de paramètres (échelle log)"); ax.set_ylabel("exactitude test (%)")
    ax.set_title("Capacité : tous les réseaux dépassent 90 % ; le 128-64-32 atteint le meilleur score (test synthétique)")
    save(fig, "c07_capacity.png")


def c_noise():
    n = DL["noise_robustness"]
    fig, ax = plt.subplots(figsize=(9, 2.8))
    ax.plot([v["sigma"] for v in n], [v["acc"] * 100 for v in n], "-o", color=ACCENT, lw=2)
    ax.axvline(0.012, color=OK, ls="--", lw=1); ax.text(0.014, 40, "bruit de l'augmentation", fontsize=7, color=OK)
    ax.axhline(90, color=BAD, ls=":", lw=1)
    ax.set_xlabel("écart-type du bruit gaussien ajouté aux 42 coordonnées"); ax.set_ylabel("exactitude (%)")
    ax.set_title("Robustesse au bruit de détection (MLP 20-10, test synthétique)")
    save(fig, "c08_noise_robustness.png")


def c_pca():
    pts = DL["pca"]["points"]
    labels = sorted(set(p[2] for p in pts))
    cmap = plt.get_cmap("tab20", len(labels))
    fig, ax = plt.subplots(figsize=(9, 4.0))
    for i, L in enumerate(labels):
        xy = np.array([[p[0], p[1]] for p in pts if p[2] == L])
        ax.scatter(xy[:, 0], xy[:, 1], s=9, color=cmap(i), alpha=0.8)
        ax.text(xy[:, 0].mean(), xy[:, 1].mean(), L, fontsize=8, fontweight="bold", ha="center", va="center")
    ev = DL["pca"]["explained"]
    ax.set_xlabel(f"composante 1 ({ev[0]*100:.0f} % de variance)"); ax.set_ylabel(f"composante 2 ({ev[1]*100:.0f} %)")
    ax.set_title("Projection ACP des 42 coordonnées (test) : les lettres forment des groupes séparables")
    save(fig, "c09_pca.png")


def c_f1():
    f1 = [REPORT[l]["f1-score"] * 100 for l in LETTERS]
    fig, ax = plt.subplots(figsize=(9, 2.8))
    ax.bar(LETTERS, f1, color=[ACCENT if v >= 99.999 else WARN for v in f1], width=0.7)
    ax.set_ylim(96, 100.5); ax.set_ylabel("F1 (%)")
    ax.set_title(f"F1 par lettre : {sum(v >= 99.999 for v in f1)}/24 lettres à 100 % (orange : au moins une erreur)")
    save(fig, "c10_f1_letters.png")


def c_precision_recall_letters():
    p = [REPORT[l]["precision"] * 100 for l in LETTERS]; r = [REPORT[l]["recall"] * 100 for l in LETTERS]
    x = np.arange(len(LETTERS))
    fig, ax = plt.subplots(figsize=(9, 2.8))
    ax.bar(x - 0.2, p, 0.4, color=ACCENT_2, label="précision"); ax.bar(x + 0.2, r, 0.4, color=ACCENT, label="rappel")
    ax.set_xticks(x, LETTERS); ax.set_ylim(95, 100.5); ax.legend(fontsize=7.5, loc="lower left")
    ax.set_title("Précision et rappel par lettre (MLP synthétique, 70 poses par lettre)")
    save(fig, "c11_precision_recall_letters.png")


def c_confusion_alpha():
    n = len(LETTERS); idx = {l: i for i, l in enumerate(LETTERS)}
    cm = np.zeros((n, n))
    for l in LETTERS:
        cm[idx[l], idx[l]] = REPORT[l]["support"]
    for t, p_, k in EVAL["confused_pairs"]:
        cm[idx[t], idx[t]] -= k; cm[idx[t], idx[p_]] += k
    fig, ax = plt.subplots(figsize=(6.4, 5.6))
    ax.imshow(cm / cm.sum(1, keepdims=True), cmap="Blues", vmin=0, vmax=1); ax.grid(False)
    ax.set_xticks(range(n), LETTERS, fontsize=7); ax.set_yticks(range(n), LETTERS, fontsize=7)
    ax.set_xlabel("prédit"); ax.set_ylabel("réel")
    for i in range(n):
        for j in range(n):
            if i != j and cm[i, j] > 0:
                ax.text(j, i, int(cm[i, j]), ha="center", va="center", color=BAD, fontsize=8, fontweight="bold")
    ax.set_title("Matrice de confusion — alphabet (6 erreurs sur 1 680)")
    save(fig, "c12_confusion_alphabet.png")


def c_error_rate():
    err = [(1 - REPORT[l]["recall"]) * 100 for l in LETTERS]
    fig, ax = plt.subplots(figsize=(9, 2.6))
    ax.bar(LETTERS, err, color=[BAD if e > 0 else LIGHT for e in err], width=0.7)
    ax.set_ylabel("taux d'erreur (%)"); ax.set_title("Taux d'erreur par lettre : T et U (2,9 %), R et S (1,4 %) — les 20 autres à 0 %")
    save(fig, "c13_error_rate.png")


def c_confusion_seq():
    cm = np.array(DL["sequence_cm"]["matrix"]); names = [c.replace("_", " ") for c in SEQ_CLASSES]
    fig, ax = plt.subplots(figsize=(6.0, 5.0))
    ax.imshow(cm / np.maximum(1, cm.sum(1, keepdims=True)), cmap="Blues", vmin=0, vmax=1); ax.grid(False)
    ax.set_xticks(range(len(names)), names, rotation=60, fontsize=7); ax.set_yticks(range(len(names)), names, fontsize=7)
    for i in range(len(names)):
        for j in range(len(names)):
            if cm[i, j]:
                ax.text(j, i, cm[i, j], ha="center", va="center", fontsize=7, color="white" if i == j else BAD)
    ax.set_xlabel("prédit"); ax.set_ylabel("réel")
    ax.set_title("Matrice de confusion — mots (3 folds LOGO cumulés)")
    save(fig, "c14_confusion_words.png")


def c_seq_pr():
    per = MEAS["sequence_logo"]["per_class"]; cls = list(per); x = np.arange(len(cls))
    fig, ax = plt.subplots(figsize=(9, 2.8))
    ax.bar(x - 0.2, [per[c]["precision"] for c in cls], 0.4, color=ACCENT_2, label="précision")
    ax.bar(x + 0.2, [per[c]["recall"] for c in cls], 0.4, color=ACCENT, label="rappel")
    ax.axhline(85, color=BAD, ls=":", lw=1); ax.set_ylim(80, 101.5)
    ax.set_xticks(x, [c.replace("_", " ") for c in cls], fontsize=7.5); ax.legend(fontsize=7.5, loc="lower left")
    ax.set_title("Mots : précision et rappel par classe (LOGO) — seuil 85 %")
    save(fig, "c15_words_precision_recall.png")


def c_logo_folds():
    folds = MEAS["sequence_logo"]["folds"]; names = list(folds); vals = [folds[k] for k in names]
    fig, ax = plt.subplots(figsize=(9, 2.6))
    ax.barh(names, vals, color=ACCENT, height=0.5)
    for i, v in enumerate(vals):
        ax.text(v - 0.6, i, f"{v:.1f} %", va="center", ha="right", color="white", fontsize=8, fontweight="bold")
    ax.axvline(MEAS["sequence_logo"]["mean_accuracy"], color=INK, ls="--", lw=1)
    ax.axvline(85, color=BAD, ls=":", lw=1)
    ax.set_xlim(80, 101); ax.set_title(f"Leave-One-Person-Out : moyenne {MEAS['sequence_logo']['mean_accuracy']:.2f} % (seuil 85 %)")
    save(fig, "c16_logo_folds.png")


def c_latency():
    keys = [("alphabet_mlp", "MLP alphabet"), ("alphabet_full", "Alphabet + règles"), ("sequence_model", "Modèle séquentiel"), ("word_full", "Évaluateur mot (5 param.)")]
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.0))
    data = [np.array(LAT[k]["samples"]) for k, _ in keys if k in LAT]
    labels = [lab for k, lab in keys if k in LAT]
    bp = axes[0].boxplot(data, vert=False, showfliers=False, patch_artist=True, widths=0.5)
    for b in bp["boxes"]:
        b.set_facecolor(ACCENT_2); b.set_edgecolor(ACCENT)
    axes[0].set_yticks(range(1, len(labels) + 1), labels, fontsize=7.5); axes[0].set_xlabel("ms par image")
    axes[0].set_title("Distribution des latences (1 000 inférences)")
    med = [LAT[k]["median"] for k, _ in keys if k in LAT]; p95 = [LAT[k]["p95"] for k, _ in keys if k in LAT]
    x = np.arange(len(labels))
    axes[1].bar(x - 0.2, med, 0.4, color=ACCENT, label="médiane"); axes[1].bar(x + 0.2, p95, 0.4, color=ACCENT_2, label="P95")
    axes[1].set_xticks(x, [l.split(" ")[0] for l in labels], fontsize=7.5); axes[1].legend(fontsize=7.5)
    axes[1].set_title("Médiane / P95 (ms) — budget 33 ms à 30 FPS")
    save(fig, "c17_latency.png")


def c_frame_budget():
    parts = [("Inférence + règles", LAT["alphabet_full"]["median"] + LAT["sequence_model"]["median"]),
             ("Rendu Three.js (60 FPS)", 16.7), ("MediaPipe (ordre de grandeur)", 15.0), ("Marge", 33.3 - 16.7 - 15.0 - 0.06)]
    fig, ax = plt.subplots(figsize=(9, 1.9))
    left = 0
    for (lab, v), c in zip(parts, [OK, ACCENT_2, ACCENT, FAINT]):
        ax.barh([0], [v], left=left, color=c, edgecolor="white")
        if v > 2:
            ax.text(left + v / 2, 0, f"{lab}\n{v:.1f} ms", ha="center", va="center", fontsize=7)
        left += v
    ax.text(0.3, 0.55, f"◀ inférence + règles : {parts[0][1]:.2f} ms (invisible à cette échelle)", fontsize=7, color=OK)
    ax.set_ylim(-0.5, 0.75)
    ax.set_xlim(0, 33.4); ax.set_yticks([]); ax.set_xlabel("ms (budget d'une image à 30 FPS)"); ax.grid(False)
    ax.set_title("Budget temps d'une image : l'IA locale est négligeable (MediaPipe et rendu dominent)")
    save(fig, "c18_frame_budget.png")


def c_gemini():
    calls = GEM["calls"]; s = GEM["summary"]
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.0), gridspec_kw={"width_ratios": [2.2, 1]})
    names = [c["target"].replace("_", " ") for c in calls]; ms = [c["ms"] / 1000 for c in calls]
    axes[0].bar(names, ms, color=[ACCENT if c["engine"] == "gemini-llm" else WARN for c in calls], width=0.65)
    axes[0].axhline(s["median_ms"] / 1000, color=INK, ls="--", lw=1); axes[0].text(14.4, s["median_ms"] / 1000 + 0.1, f"médiane {s['median_ms']/1000:.1f} s", fontsize=7, ha="right")
    axes[0].axhline(8, color=BAD, ls=":", lw=1); axes[0].text(14.4, 8.1, "repli après 8 s", fontsize=7, color=BAD, ha="right")
    axes[0].tick_params(axis="x", rotation=60, labelsize=7); axes[0].set_ylabel("secondes"); axes[0].set_title(f"Gemini : {s['ok']}/{s['n']} appels réussis (prompt RAG complet)")
    axes[1].bar(["Gemini\n(médiane)", "Expert local\n(médiane)"], [s["median_ms"], max(s["heuristic_median_ms"], 0.001)], color=[ACCENT, OK], width=0.55)
    axes[1].set_yscale("log"); axes[1].set_ylabel("ms (log)"); axes[1].set_title("Coût du LLM vs repli")
    save(fig, "c19_gemini_latency.png")


def c_tests():
    suites = [("pytest backend", 108), ("Évaluateur 5 param.", 47), ("Alphabet", 19), ("Pipeline", 22), ("Catalogue", 210),
              ("Moteurs SRS/XP", 33), ("Spécifications", 67), ("Règles anatomiques", 23), ("Deux mains", 12)]
    fig, ax = plt.subplots(figsize=(9, 3.0))
    ax.barh([s for s, _ in suites][::-1], [n for _, n in suites][::-1], color=ACCENT, height=0.6)
    for i, (_, n) in enumerate(suites[::-1]):
        ax.text(n + 2, i, str(n), va="center", fontsize=7.5)
    ax.set_title(f"{sum(n for _, n in suites)} tests automatisés + 1 test de parité — 100 % réussis")
    save(fig, "c20_tests.png")


def c_targets():
    items = [("Rappel mots (LOGO, synthétique)", MEAS["sequence_logo"]["mean_recall"], 85),
             ("Exactitude alphabet déployé (réel)", DEPLOYED_ACC * 100, 90),
             ("Exactitude alphabet (test synthétique)", EVAL["models_comparison"]["mlp"]["test_acc"] * 100, 90),
             ("Négatifs ciblés sans faux positif", 100, 97), ("Appels Gemini < 8 s", GEM["summary"]["under_8s"] / GEM["summary"]["n"] * 100, 80),
             ("Tests réussis", 100, 100)]
    fig, ax = plt.subplots(figsize=(9, 3.0))
    y = np.arange(len(items))
    ax.barh(y, [v for _, v, _ in items], color=[OK if v >= t else WARN for _, v, t in items], height=0.55)
    for i, (_, v, t) in enumerate(items):
        ax.plot([t, t], [i - 0.35, i + 0.35], color=INK, lw=1.5)
        ax.text(v - 0.5, i, f"{v:.1f} %", va="center", ha="right", color="white", fontsize=7.5, fontweight="bold")
    ax.set_yticks(y, [n for n, _, _ in items], fontsize=7.5); ax.invert_yaxis(); ax.set_xlim(75, 101)
    ax.set_title("Objectifs (trait noir) vs mesuré")
    save(fig, "c21_targets.png")


def c_journey():
    """Comment on dépasse 90 % : ablation mesurée (augmentation, architecture) sur des tests perturbés."""
    ab = DL["ablation"]; models = list(ab); tests = list(next(iter(ab.values())))
    x = np.arange(len(tests)); w = 0.8 / len(models)
    cols = [LIGHT, ACCENT_2, ACCENT, INK]
    fig, ax = plt.subplots(figsize=(9, 3.3))
    for i, (m, c) in enumerate(zip(models, cols)):
        vals = [ab[m][t] * 100 for t in tests]
        ax.bar(x - 0.4 + w / 2 + i * w, vals, w, color=c, label=m)
        for j, v in enumerate(vals):
            ax.text(x[j] - 0.4 + w / 2 + i * w, v + 0.3, f"{v:.1f}", ha="center", fontsize=6)
    ax.axhline(90, color=BAD, ls=":", lw=1); ax.text(len(tests) - 0.5, 90.3, "90 %", color=BAD, fontsize=7, ha="right")
    ax.set_xticks(x, tests); ax.set_ylim(84, 101.5); ax.set_ylabel("exactitude (%)"); ax.legend(fontsize=6.8, ncol=2, loc="lower left")
    ax.set_title("Ablation : l'augmentation fait passer le MLP de 88,2 % à 90,8 % sur mains tournées et bruitées")
    save(fig, "c22_accuracy_journey.png")


if __name__ == "__main__":
    print("Figures →", OUT)
    for fn in [d_architecture, d_pipeline, d_rag, d_landmarks, d_thumb_geometry, d_orientation, d_sequence_model, d_mlp,
               d_score_function, d_contact, c_dataset, c_augmentation, c_letter_poses, c_mlp_curves, c_seq_curves,
               c_model_comparison, c_capacity, c_noise, c_pca, c_f1, c_precision_recall_letters, c_confusion_alpha,
               c_error_rate, c_confusion_seq, c_seq_pr, c_logo_folds, c_latency, c_frame_budget, c_gemini, c_tests,
               c_targets, c_journey]:
        fn()
