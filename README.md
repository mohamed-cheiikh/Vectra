<p align="center"><img src="src/frontend/public/brand/vectra-logo.svg" width="96" alt="Logo Vectra"></p>

# Vectra
> **Assistant Tuteur d'ASL en Réalité Mixte sur Smartphone & Web**  
> *Suivi des Mains MediaPipe, Main Fantôme 3D Three.js, Évaluation Phonologique 5 Paramètres & Tuteur Pédagogique LLM / RAG.*

---

## 👥 Auteurs & Contexte Académique

* **Projet :** Mini-Projet Master Intelligence Artificielle (2026)
* **Auteurs :** **Mustapha Bouzid** ([@Mus4ever](https://github.com/Mus4ever)) & **Mohamed Cheikh** ([@mohamed-cheiikh](https://github.com/mohamed-cheiikh))
* **Dépôt GitHub :** [https://github.com/mohamed-cheiikh/Mini-Projet](https://github.com/mohamed-cheiikh/Mini-Projet)

---

## 📌 Présentation Générale

**Vectra** (anciennement *SignCoach MR*) est une application web progressive et immersive sans installation qui permet aux débutants d'apprendre les bases de la **langue des signes américaine (ASL)** (*American Sign Language*).

L'application combine vision par ordinateur en temps réel, réalité mixte web (Three.js), reconnaissance hybride (règles phonologiques + réseaux de neurones légers) et un tuteur pédagogique intelligent alimenté par un LLM (Gemini 3.1 Flash-Lite / Groq Llama 3.3, configurables via `.env`) couplé à une récupération déterministe des fiches de signes.

---

## ⚡ Démarrage Rapide (Lancer & Tester en 2 minutes)

**Prérequis :** Node.js 18+ et Python 3.10+.

```bash
# 1. Cloner et entrer dans le dossier
git clone https://github.com/mohamed-cheiikh/Mini-Projet.git
cd Mini-Projet

# 2. Installer les dépendances (racine, frontend et backend)
npm install
npm run install:all
python -m pip install -r src/backend/requirements.txt

# 3. Lancer l'application complète (Backend :8000 + Frontend :5173)
npm run dev
```

* Ouvrir **`https://localhost:5173`** dans Chrome ou Edge (accepter l'avertissement du certificat HTTPS auto-signé une seule fois pour autoriser la webcam).
* **Sans clé API :** le tuteur pédagogique bascule automatiquement sur l'expert local déterministe (`< 1 ms`). Pour activer Gemini/Groq, copier `.env.example` vers `.env` et renseigner `GEMINI_API_KEY`.
* **Lancer tous les tests :** `npm test` (exécute les 108 tests `pytest` puis toutes les suites Node.js).

```mermaid
flowchart TD
    subgraph Frontend ["Frontend Web Client (React 19 + Vite + Three.js)"]
        Cam[Webcam / Caméra Selfie Mobile] --> MP[MediaPipe Hand & Face Landmarker]
        MP --> Norm[Normalisation Repère Corporel & Échelle Invariante]
        Norm --> Eval[Moteur d'Évaluation Hybride SignCoach]
        
        subgraph EvalEngine ["Moteur d'Évaluation Hybride"]
            Eval --> Phono[Évaluateur Phonologique 5 Paramètres]
            Eval --> MLP[Classifieur Statique Alphabet MLP]
            Eval --> Seq[Classifieur Séquentiel Temporel 1D]
            Eval --> Track[TemporalTracker : Vitesse, Arc, Taps]
        end

        EvalEngine --> Overlay[Three.js Ghost Hand 3D PBR Overlay]
        EvalEngine --> UI[Badges & Scores Continus en Temps Réel]
    end

    subgraph Backend ["Backend FastAPI (Python 3.10+)"]
        UI -->|Résumé Phonologique JSON| API["/feedback Endpoint"]
        API --> RAG[Catalogue de fiches YAML]
        RAG --> TutorEngine[Moteur Tuteur LLM & Heuristique Fallback]
        TutorEngine -->|Gemini Flash / Groq| LLM[Tuteur LLM Guidé : Règle des 3 Phrases]
        LLM --> Feedback[Retour Pédagogique Structuré & Empathique]
    end

    Feedback --> Frontend
```

---

## ✨ Fonctionnalités Majeures

### 1. Suivi des Mains & du Corps Haute Performance
* **MediaPipe Hand Landmarker :** Détection temps réel de **21 points clés 3D** par main ($< 25\text{ ms}$).
* **Normalisation Corporelle Invariante :** Utilisation d'un référentiel anatomique normalisé (menton, yeux, sternum via FaceLandmarker/Pose) rendant le score invariant à la distance caméra, à la position de l'utilisateur et à l'échelle du corps.

### 2. Main Fantôme 3D & Réalité Mixte (Three.js)
* **Ghost Hand Interactive :** Superposition en réalité mixte d'une main 3D virtuelle semi-transparente directement sur la vidéo de l'utilisateur.
* **Coloration Phalangienne Dynamique :** Chaque doigt change de couleur en direct selon sa conformité (Vert = Conforme, Rouge = Erreur de flexion, Cyan = Neutre).
* **Modèle PBR Réaliste 3D :** Intégration d'un mesh 3D ultra-détaillé (`hand_animated_v6.glb`) avec textures PBR 1K (diffuse, normales inverses, rugosité) et contrôles d'orbite à 360°.

### 3. Évaluation Phonologique 5 Paramètres (Système de Stokoe & ASL-LEX 2.0)
Conformément à la linguistique de l'ASL, chaque geste est validé selon ses composantes fondamentales :
1. **Forme de la main (*Handshape*) :** Flexion/extension relative des 5 doigts et angle du pouce.
2. **Emplacement (*Location*) :** Position anatomique absolue par rapport aux ancres corporelles (menton, tempe, torse, espace neutre).
3. **Orientation de la paume (*Orientation*) :** Vecteur normal de la paume calculé à partir du plan des métacarpes.
4. **Mouvement (*Movement*) :** Cinématique spatiotemporelle continue (arc, tapotements répétés, hochements, élévation).
5. **Coordination bimanuelle (*Two-Hands*) :** Synchronisation et distance relative pour les signes à deux mains (HELP, NAME).

### 4. IA Hybride & Score Continu Anti-Contradiction
* **Tolérance Morphologique (E1) :** Poids adapté du pouce pour éliminer les faux négatifs dus au bruit caméra sans compromettre la sécurité gestuelle.
* **Score Continu et Monotone (E2 & E7) :** Score fluide dans $[0.0, 1.0]$. En cas d'échec sur un paramètre obligatoire, le score est strictement plafonné ($< 0.68$) avec rétroaction immédiate.
* **Garantie Zéro Contradiction (E6) :** Synchronisation stricte de la source de vérité entre badges, jauges et conseils du tuteur.

### 5. Tuteur Pédagogique RAG & LLM (Backend FastAPI)
* **RAG Déterministe :** Récupération exclusive des spécifications gestuelles depuis les fiches YAML (`data/signs_catalog/`). Les fiches sont marquées `PENDING_HUMAN_REVIEW` tant qu'un relecteur ASL ne les a pas validées.
* **Prompt Engineering Certifié (Annexe A) :** Règle absolue des **3 phrases maximum** :
  1. Ce qui est réussi (*Ce qui va bien*).
  2. La priorité unique à corriger (*Le point clé*).
  3. Un conseil d'encouragement bienveillant (*L'astuce*).
* **Double Moteur Robuste :** Connecteurs Gemini (`GEMINI_MODEL`, défaut `gemini-3.1-flash-lite`) et Groq (`GROQ_MODEL`, défaut `llama-3.3-70b-versatile`) avec basculement automatique sur un expert heuristique local ($< 1\text{ ms}$) en cas d'erreur ou de dépassement de `LLM_TIMEOUT_SECONDS`.
* **Branché dans l'interface :** dans la vue Pratiquer, le conseil IA est demandé automatiquement quand le signe est validé ou après ~3,5 s de blocage, ou à la demande (bouton « Demander ») ; le moteur réellement utilisé est affiché.

---

## 🖥️ Les Vues de l'Application

| Vue (onglet) | Composant | Description |
| :--- | :--- | :--- |
| **Pratiquer** | `PracticeView.jsx` | Entraînement caméra en direct : squelette coloré, main fantôme 3D, score continu, 5 paramètres, **conseil du tuteur IA** (Gemini → Groq → expert local) avec le moteur utilisé affiché. |
| **Voir 3D** | `StudyView.jsx` | Encyclopédie : modèle 3D PBR à 360° (lettres) et vidéos de référence (8 mots), fiche phonologique. |
| **Écouter** | `ListenView.jsx` | Compréhension : identifier le signe montré parmi 4 choix (répétition espacée SM-2). |
| **Paires** | `MinimalPairsView.jsx` | Paires minimales (ex. A / S) pour distinguer des signes proches, avec la caméra. |
| **Quiz** | `QuizView.jsx` | QCM alphabet / vocabulaire avec score et séries. |
| **Progrès** | `ProgressView.jsx` | XP, niveaux, badges, maîtrise par signe, révisions du jour. |
| Menu « ⋯ » | `CollectorView.jsx`, `ComponentCanvas.jsx`, `AboutView.jsx` | Collecteur de données multi-signeurs, canvas de composants UI, page « À propos & limites ». |

### Mots proposés dans l'application
L'application ne propose que les **8 mots** qui ont à la fois une **vidéo de référence** et le **modèle séquentiel** :
**HELLO, THANK YOU, PLEASE, HELP, SORRY, NAME, WATER, YES** (`PRACTICE_WORDS` dans `src/frontend/src/data/constants.js`).
Les 18 autres fiches (I LOVE YOU, FAMILY, EAT…) restent dans le catalogue (`ALL_CATALOG_WORDS`, backend et tests) mais ne sont plus affichées :
sans vidéo ni données d'entraînement, leur reconnaissance n'était pas fiable.

### Règles anatomiques après le classifieur (alphabet)
Comme dans les projets ASL de référence (ex. *sign-language-processing*, arXiv 2408.09311), le réseau de neurones est complété par des règles géométriques calculées **dans le repère de la main** (`src/recognition/handshape_geometry.js`), donc indépendantes de la rotation, de la distance et de la main gauche/droite :

| Lettres | Règle |
|---|---|
| **M / N / T / A / S / E** | Position du bout du pouce le long de la ligne des articulations (0 = index, 1 = auriculaire) : T ≈ entre index et majeur, N ≈ entre majeur et annulaire, M ≈ entre annulaire et auriculaire, A = sur le côté. Un pouce clairement placé pour une autre lettre **refuse** la validation même si le réseau dit oui. |
| **P / K, Q / G, H / U** | Orientation de l'index (vers le bas pour P et Q, vers le haut pour K et U, horizontal pour G et H). P est validé même si le réseau prédit K. |
| **Pouce (toutes les lettres et mots)** | Jugé « sur le côté » ou « en travers de la paume » au lieu de « tendu / plié » : plus de faux « pouce incorrect » pour A, HELP, SORRY, P, K. |

**Ajuster les seuils avec votre main :** ouvrez `https://localhost:5173/?debug=1`, puis dans Pratiquer le panneau debug affiche `t` (position du pouce), la profondeur et la lettre lue. Les seuils sont dans `GEOMETRY_THRESHOLDS` (`handshape_geometry.js`). Les tests `tests/test_handshape_rules.mjs` vérifient ces règles.

### Ajouter un mot plus tard (piste recommandée)
1. Enregistrer **3 à 5 répétitions** du mot avec `CollectorView` (menu ⋯ → Collecteur), par 2 à 3 personnes.
2. Le reconnaître par **DTW** (*Dynamic Time Warping* : comparaison de la trajectoire avec ces enregistrements), une méthode qui fonctionne avec très peu d'exemples (ex. github.com/mammhoud/Sign-Language-Recognition--MediaPipe-DTW), ou réentraîner `train_sequence_model.py`.
3. Ajouter une vidéo de référence dans `public/videos/signs/` puis le mot dans `PRACTICE_WORDS`.

Autre option étudiée : le modèle gagnant du concours Kaggle *Isolated Sign Language Recognition* (250 signes, licence MIT). Il exige les points MediaPipe *Holistic* (visage + corps + mains) et ne contient que 6 de nos 8 mots (pas HELP, SORRY, NAME).

---

## 📊 Métriques Mesurées

> ⚠️ **Lire avant de citer un chiffre.** Les résultats de reconnaissance proviennent soit de **données synthétiques** (signeurs virtuels générés par script), soit d'un **découpage aléatoire** d'un jeu réel (mêmes personnes en entraînement et en test). Aucun n'est encore une mesure sur de **nouvelles** personnes réelles (hypothèse H1) : la collecte avec consentement (`CollectorView`) reste à faire.

### Alphabet (classifieur statique)

| Modèle | Données | Protocole | Exactitude | Utilisé par l'app ? |
| :--- | :--- | :--- | :--- | :--- |
| **MLP 42→128→64→32→26** (`train_real_alphabet.py` / `improve_alphabet_model.py`) | Jeu réel de points clés (`data/raw/keypoint_asl_real.csv`) + évaluation externe (`data/external/asl_recognition_keypoint.csv`, 4 162 poses) | Découpage stratifié 85/15 + généralisation externe sur 2 moitiés | **92,02 %** (interne) / **~91,8 %** externe (**92,05 %** exporté) | ✅ **Oui** (`public/models/alphabet_weights.json`) |
| MLP 42→20→10→24 (`train_alphabet.py`) | **Synthétique** : 8 signeurs virtuels × 35 × 24 lettres (`generate_dataset.py`) | Par signeur virtuel (test = 2 signeurs, 1 680 poses) | 99,64 % (test) | ❌ Non (`models/web_exported/`) |

### Mots (classifieur séquentiel, 8 mots + OTHER)

| Métrique | Valeur | Méthode | Statut |
| :--- | :--- | :--- | :--- |
| Rappel moyen | **98,5 %** | Leave-One-Person-Out sur **3 signeurs virtuels** (données synthétiques) | Pipeline validé, H1 à confirmer |
| Faux positifs sur négatifs ciblés (D1, D2, D3) | **0 %** | `test_evaluate_sign.js` (+ test backend D1) | ✅ |
| Latence d'inférence médiane / P95 | **0,58 ms / ~1 ms** | `performance.now()`, 500 inférences, 1 cœur JS | ✅ |
| Débit laptop | ~1 700–1 800 FPS (inférence seule) | Mesuré (`test_phase4_evaluation.js`) | ✅ |
| Débit mobile | ~700 FPS | **Estimation** (facteur ×2,5), non mesurée sur téléphone | Estimation |

### Tuteur IA et tests

| Métrique | Valeur | Remarque |
| :--- | :--- | :--- |
| Latence Gemini (`gemini-3.1-flash-lite`) | **≈ 2 s à > 20 s**, très variable | Mesurée le 30/11/2026 ; au-delà de `LLM_TIMEOUT_SECONDS` (8 s), repli Groq puis expert local |
| Latence expert local (repli) | < 1 ms | Aucun réseau nécessaire |
| Tests backend (pytest) | **108 / 108 réussis** | Taux de réussite, pas une couverture de code |
| Tests frontend (Node) | **8 suites, 0 échec** | idem |

---

## 📄 Rapport technique

Le rapport complet ([`Vectra_Rapport_Technique.pdf`](Vectra_Rapport_Technique.pdf) : 21 pages, figures, captures d'application et extraits de code des fonctionnalités principales) est généré à partir des mesures du dépôt :

```bash
python generate_vectra_figures.py          # figures (docs/report/figures)
node src/frontend/tests/bench_latency.mjs  # latences (docs/report/latency_metrics.json)
python generate_vectra_report.py           # PDF
```

---

## 📂 Architecture Détaillée du Répertoire

```text
Vectra/
├── .env.example                               # Modèle de configuration d'environnement (Backend + LLM)
├── .gitignore                                 # Règles d'exclusion Git (caches, raw data volumineuse, dist)
├── DESIGN.md                                  # Spécifications visuelles, palette Cyberpunk / Glassmorphism
├── LIMITATIONS.md                             # Métriques réelles mesurées, limites physiques et éthique
├── PLAN_CORRECTIONS.md                        # Plan et suivi des corrections du 30/11/2026
├── legacy/                                    # Ancien code vanilla JS (non utilisé, conservé)
├── Plan.md                                    # Feuille de route et découpage des phases techniques
├── README.md                                  # Documentation complète du projet (présent document)
├── dossier_de_conception_signcoach_mr.md      # Dossier académique complet (357 lignes d'analyse)
│
├── data/
│   ├── datasheet.md                           # Fiche descriptive de la provenance des données
│   ├── our_collected/                         # Données multi-signeurs collectées
│   ├── processed/                             # Coordonnées landmarks traitées et normalisées
│   ├── raw/                                   # Données brutes (ex: keypoint_asl_real.csv)
│   └── signs_catalog/                         # Source de vérité phonologique ASL
│       ├── schema.yaml                        # Schéma de validation strict des fiches
│       ├── alphabet/                          # 26 fiches YAML (A.yaml à Z.yaml)
│       └── words/                             # 26 fiches de mots (HELLO, WATER, etc.)
│
├── docs/                                      # Documents administratifs et formulaires de consentement
│   ├── asl_reviewer_contact_template.md       # Trame de contact pour relecteurs ASL qualifiés
│   ├── consent_form_template.md               # Formulaire de consentement RGPD / Éthique
│   └── report/                                # Rapports et présentations académiques
│
├── models/
│   ├── canonical_hands.json                   # Poses moyennes de référence des 26 lettres de l'alphabet
│   ├── alphabet_weights.json                  # Poids entraînés du réseau MLP Alphabet
│   ├── sequence_model_weights.json            # Poids entraînés du modèle séquentiel 1D pour les mots
│   └── web_exported/                          # Fichiers exportés pour l'inférence Web
│       ├── alphabet_mlp.onnx                  # Modèle ONNX ultra-léger (6.8 Ko)
│       ├── alphabet_weights.json              # Version sérialisée JSON (45 Ko)
│       └── evaluation_metrics.json            # Métriques et matrices d'évaluation
│
├── notebooks/                                 # Notebooks d'expérimentation et d'analyse
│
└── src/
    ├── backend/                               # API FastAPI & Moteur RAG / Tuteur
    │   ├── main.py                            # Serveur FastAPI, routes REST et middleware CORS
    │   ├── catalog.py                         # Chargeur et validateur des fiches YAML
    │   ├── tutor.py                           # Tuteur LLM (Gemini/Groq) + fallback heuristique
    │   ├── schemas.py                         # Schémas de validation des requêtes Pydantic
    │   ├── train_sequence_model.py            # Entraînement et exportation du modèle séquentiel
    │   ├── requirements.txt                   # Dépendances Python (fastapi, uvicorn, pydantic...)
    │   └── tests/
    │       └── test_tutor.py                  # 108 tests automatisés du backend et du tuteur
    │
    ├── data_processing/                       # Scripts de traitement de données
    │   ├── normalize.py                       # Algorithmes de centrage et normalisation géométrique
    │   ├── generate_dataset.py                # Synthétiseur de variations cinématiques multi-signeurs
    │   ├── generate_sign_cards.py             # Générateur des fiches YAML et du catalogue JSON
    │   ├── split_dataset.py                   # Découpage stratifié et validation croisée LOGO
    │   └── explore_dataset.py                 # Analyse statistique des distributions de repères
    │
    ├── models/                                # Entraînement des modèles PyTorch
    │   ├── train_alphabet.py                  # Entraînement du MLP Alphabet sur données synthétiques
    │   └── train_real_alphabet.py             # Pipeline d'entraînement sur points clés réels
    │
    └── frontend/                              # Application Web React 19 + Vite + Three.js
        ├── index.html                         # Point d'entrée HTML
        ├── vite.config.js                     # Configuration Vite (proxy, build, alias)
        ├── package.json                       # Dépendances Node.js (React, Lucide, Three...)
        ├── style.css                          # Thème global Glassmorphism & Cyberpunk
        │
        ├── public/                            # Actifs statiques publics
        │   ├── data/signs_catalog.json        # Catalogue compilé de tous les signes
        │   ├── mediapipe/                     # WASM + modèles .task MediaPipe en local (démo hors ligne)
        │   ├── models/
        │   │   ├── hand_animated_v6.glb       # Modèle 3D PBR de la main humaine (11 Mo)
        │   │   ├── canonical_hands.json       # Repères anatomiques de référence
        │   │   ├── alphabet_weights.json      # Poids MLP pour inférence en JS pur
        │   │   └── sequence_model_weights.json# Poids du modèle séquentiel
        │   ├── textures/                      # Textures PBR (diffuse, normals inverse, roughness)
        │   └── videos/signs/                  # Vidéos de référence ASL haute qualité
        │
        ├── src/                               # Code source React
        │   ├── main.jsx                       # Montant principal React 19
        │   ├── App.jsx                        # Gestionnaire d'état et navigation entre vues
        │   ├── components/                    # Composants d'interface utilisateur
        │   │   ├── Navbar.jsx                 # Barre de navigation supérieure
        │   │   ├── PracticeView.jsx           # Vue pratique avec caméra et 3D PBR
        │   │   ├── StudyView.jsx              # Vue étude encyclopédique 360°
        │   │   ├── QuizView.jsx               # Vue quiz d'évaluation
        │   │   ├── CollectorView.jsx          # Vue collecteur de données
        │   │   ├── ComponentCanvas.jsx        # Vue canvas de composants
        │   │   └── CustomCursor.jsx           # Curseur animé interactif
        │   ├── recognition/                   # Cœur algorithmique de reconnaissance
        │   │   ├── sign_evaluator.js          # Évaluateur phonologique 5 paramètres central
        │   │   ├── alphabet_evaluator.js      # Évaluateur spécifique de l'alphabet (A-Z)
        │   │   ├── sign_specifications.js     # Spécifications phonologiques des gestes
        │   │   ├── temporal_tracker.js        # Détecteur cinématique de mouvements spatiotemporels
        │   │   ├── body_frame.js              # Normalisation par repère corporel invariant
        │   │   ├── classifier.js              # Inférence locale du MLP Alphabet
        │   │   ├── sequence_classifier.js     # Inférence du modèle séquentiel
        │   │   ├── sequence_features.js       # Extraction des caractéristiques cinématiques (42D)
        │   │   ├── vocabulary.js              # Extraction des états des 5 doigts (3D)
        │   │   └── mediapipe_loader.js        # Chargement MediaPipe local → CDN, GPU → CPU
        │   ├── three/                         # Moteurs de rendu 3D Three.js
        │   │   ├── ghost_hand.js              # Rendu de la main fantôme superposée en RA
        │   │   └── study_hand_3d.js           # Rendu PBR réaliste avec textures et ombrages
        │   └── utils/
        │       ├── normalize.js               # Utilitaires de normalisation géométrique
        │       └── storage.js                 # localStorage protégé + délai réseau compatible Safari
        │
        └── tests/                             # Suites de tests de validation (Node.js)
            ├── test_evaluate_sign.js          # Tests phonologiques & cas négatifs obligatoires
            ├── test_alphabet_evaluator.js     # Validation des 26 lettres de l'alphabet
            ├── test_phase4_evaluation.js      # Évaluation multi-signeurs & Leave-One-Person-Out
            ├── test_classifier_parity.js      # Parité d'inférence et benchmark de latence
            └── test_recognition_suite.js      # Validation du pipeline réel et robustesse
```

---

## 🚀 Installation & Démarrage Rapide

### Prérequis Système
* **Node.js :** Version 18.x ou 20.x+
* **Python :** Version 3.10 ou 3.11+
* **Navigateur :** Google Chrome, Microsoft Edge, Safari iOS ou Chrome Android (support WebGL & Webcam requis).

---

### 1. Cloner le Dépôt

```bash
git clone https://github.com/mohamed-cheiikh/Mini-Projet.git
cd Mini-Projet
```

---

### 2. Démarrer le Backend FastAPI (Optionnel mais recommandé pour le Tuteur IA)

Le backend héberge le tuteur pédagogique RAG et sert de relai vers Gemini ou Groq :

```bash
# Se placer dans le dossier backend
cd src/backend

# Créer un environnement virtuel Python
python -m venv .venv

# Activer l'environnement virtuel
# Sur Linux / macOS :
source .venv/bin/activate
# Sur Windows (PowerShell) :
.venv\Scripts\Activate.ps1
# Sur Windows (CMD) :
.venv\Scripts\activate.bat

# Installer les dépendances
pip install -r requirements.txt

# Configurer les clés API (depuis la racine)
# Copier .env.example vers .env et renseigner GEMINI_API_KEY (et/ou GROQ_API_KEY)
# LLM_TIMEOUT_SECONDS (défaut 8) : délai avant repli Gemini → Groq → expert local
# (Sans clé, le backend utilise directement l'expert local, sans erreur.)
# ⚠️ Ne jamais committer .env (il est dans .gitignore).

# Lancer le serveur backend DEPUIS LA RACINE du dépôt (imports « src.backend... »)
cd ../..
python -m uvicorn src.backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Le backend démarre sur **`http://localhost:8000`**.  
Documentation Swagger interactive accessible sur **`http://localhost:8000/docs`**.

---

### 3. Démarrer le Frontend Web (React 19 + Vite)

Dans un second terminal :

```bash
cd src/frontend

# Installer les dépendances
npm install

# (Après une mise à jour de @mediapipe/tasks-vision) recopier le runtime WASM local
npm run sync:mediapipe

# Lancer le serveur de développement Vite
npm run dev
```

L'application s'ouvre sur **`https://localhost:5173`** (certificat HTTPS auto-signé : acceptez l'avertissement du navigateur une fois, sinon la caméra est bloquée — idem sur téléphone via `https://<IP-du-PC>:5173`).  
Autorisez l'accès à la webcam. Le tuteur IA passe par `/api` (proxy Vite → FastAPI :8000) : lancez le backend pour l'activer.

> Démarrage tout-en-un depuis la racine : `npm install`, puis `npm run install:all`, puis `npm run dev` (backend + frontend).
> MediaPipe (WASM + modèles) est servi en local depuis `public/mediapipe/` : la démo fonctionne sans Internet (seul le tuteur Gemini/Groq en a besoin).

---

## 🧪 Exécution des Suites de Tests

Le projet dispose de tests pour le backend Python et pour le moteur d'inférence JavaScript. Pour tout lancer d'un coup depuis la racine :

```bash
npm test   # pytest + toutes les suites Node (code de sortie ≠ 0 en cas d'échec)
```

### 1. Tests Backend (Pytest — 108 tests)

Depuis la racine du projet :

```bash
python -m pytest
```

*Résultat attendu :* `108 passed` (Validation du catalogue RAG, conformité du prompt à l'Annexe A, gestion des erreurs, absence d'hallucination, latence).

---

### 2. Tests Frontend & Phonologiques (Node.js — 8 suites)

Depuis le dossier `src/frontend` :

```bash
cd src/frontend

# 1. Évaluateur Phonologique & Cas Négatifs Obligatoires (D1, D2, D3)
node test_evaluate_sign.js

# 2. Évaluateur de l'Alphabet Manuel (A à Z)
node test_alphabet_evaluator.js

# 3. Évaluation Multi-Signeurs (Leave-One-Person-Out CV) & Latence
node test_phase4_evaluation.js

# 4. Parité et Cadence du Classifieur
node test_classifier_parity.js

# 5. Suite Complète de Validation du Pipeline Réel
node test_recognition_suite.js
```

*Résultats attendus :* 100% des tests réussis, 0 échec.

---

### 3. Compilation de Production (Vite Build)

Pour vérifier la conformité du bundle web sans aucune erreur de typage ou de module :

```bash
cd src/frontend
npm run build
```

*Génère un bundle optimisé dans `src/frontend/dist/` avec code splitting (`react`, `mediapipe`, `three`).*

---

## 🧠 Principes Pédagogiques & Règle des 3 Phrases

Vectra respecte scrupuleusement la charte pédagogique établie dans le **Dossier de Conception (Annexe A)** :

```text
RULES:
1. Use ONLY the sign card in CONTEXT to describe how a sign is made. Never invent or guess details.
2. Feedback has at most 3 short sentences: what is right, ONE thing to fix, one tip.
3. Use simple English. Be kind. Do not give scores or judgments about the person.
4. Do not translate sentences between English and ASL. You only teach the signs in the course.
5. Remind the learner that face and body are part of ASL.
6. If confidence is low, ask the learner to adjust lighting instead of giving false corrections.
```

Exemple de retour généré :
> *"Great handshape! Move your hand slightly higher so your fingers touch near your chin. Keep your hand relaxed as you tap."*

---

## ⚖️ Éthique, Inclusion & Respect de la Communauté Sourde

* **Choix Linguistique :** L'ASL est abordée comme une langue vivante à part entière avec sa propre grammaire et phonologie, et non comme une simple transposition mot-à-mot de l'anglais.
* **Respect de la Vie Privée :** Zéro flux vidéo n'est envoyé sur un serveur. Tout le traitement de vision (MediaPipe) s'effectue localement dans la mémoire vive du navigateur. Seuls des résumés symboliques textuels de conformation sont transmis à l'API du tuteur.
* **Consultation Communautaire :** Un formulaire de consentement et une trame d'entretien avec des locuteurs natifs sourds sont formalisés dans le dossier `docs/`.

---

## 📜 Licence

Ce projet est sous licence académique libre [MIT](LICENSE). Les jeux de données tiers respectent les licences de leurs créateurs respectifs (*ASL-LEX 2.0*, *PopSign CC BY 4.0*, *MediaPipe Apache 2.0*).
