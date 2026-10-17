# SignCoach MR 🤟✨
> **Assistant tuteur d'ASL en réalité mixte portable sur smartphone avec MediaPipe, Three.js et tuteur LLM/RAG.**

Projet de Master Intelligence Artificielle (2026).

---

## 🎯 Concept du Projet
SignCoach MR est une application web sans installation qui permet aux débutants d'apprendre l'ASL (American Sign Language) :
1. **Suivi des mains par caméra avant :** MediaPipe Hand Landmarker extrait en temps réel 21 repères 3D ($< 25$ ms).
2. **Main Fantôme 3D :** Un guide virtuel Three.js superposé aux mains réelles colore les doigts en direct et affiche un indicateur de forme accessible (daltonisme).
3. **Reconnaissance locale :** Un MLP ultra-léger ($< 50$ Ko) classifie l'alphabet manuel dans le navigateur en $< 2$ ms.
4. **Tuteur Pédagogique LLM :** Un backend FastAPI alimenté par Gemini Flash ou Groq produit un retour bienveillant et synthétique ($\le 3$ phrases) à partir de fiches de signes sourcées et validées.

---

## 🏗️ Structure du Dépôt

```text
signcoach-mr/
├── data/
│   ├── raw/                 # Données brutes (hors git)
│   ├── processed/           # Coordonnées landmarks extraites
│   ├── our_collected/       # Données multi-signeurs internes avec consentement
│   └── signs_catalog/       # Fiches YAML des 26 lettres et ~22 signes validés
├── models/
│   ├── checkpoints/         # Poids PyTorch / Keras
│   └── web_exported/        # Modèles .onnx et tfjs pour le navigateur
├── notebooks/               # Notebooks d'exploration, d'entraînement et de métriques
├── src/
│   ├── backend/             # API FastAPI, validation Pydantic, RAG, prompt tuteur
│   └── frontend/            # Application Web Vite + Vanilla JS + Three.js
├── evaluation/              # Questionnaires SUS, protocoles de test et scripts statistiques
└── docs/                    # Rapport académique, slides et script de démo
```

---

## 🚀 Démarrage Rapide

### Prérequis
- Python 3.10+
- Node.js 18+
- Navigateur moderne avec support WebGL (Chrome Android ou Safari iOS)
- Caméra avant (selfie) active

### 1. Backend FastAPI
```bash
cd src/backend
python -m venv .venv
source .venv/bin/activate  # Sur Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp ../../.env.example .env # Renseigner votre clé GEMINI_API_KEY ou GROQ_API_KEY
uvicorn app.api.routes:app --reload --port 8000
```

### 2. Frontend Web
```bash
cd src/frontend
npm install
npm run dev
```

---

## 📜 Conventions de Code & Git
- **Branches :** `main` (stable), `dev` (intégration), `feat/<nom>` (nouvelle fonctionnalité).
- **Messages de commit :** Norme [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`).
- **Formatage :** Ruff / Black pour Python, Prettier / ESLint pour JavaScript.

---

## ⚖️ Licence
Ce projet est développé dans un cadre académique. Les modèles et jeux de données tiers respectent leurs licences respectives (MSR-LA, CC BY 4.0, GPL-2.0, CC BY-NC 4.0).
