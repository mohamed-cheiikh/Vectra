# Plan de corrections — SignCoach MR (30/11/2026)

Ce plan reprend **tous** les problèmes relevés lors de l'audit. Chaque ligne indique le problème, la correction prévue et les fichiers touchés. Une sauvegarde complète de l'état d'avant se trouve dans `backup_avant_corrections/sauvegarde.tar`.

Légende : 🔴 bloquant démo · 🟠 moyen · 📄 rapport · ⚠️ sécurité

---

## A. Backend (FastAPI)

| # | Problème | Correction | Fichiers |
|---|----------|------------|----------|
| 2 🔴 | `jsonschema` absent de `requirements.txt` → le backend plante après `pip install -r` | Ajouter `jsonschema>=4.23` (et `httpx2` n'est pas requis) | `src/backend/requirements.txt` |
| 4 🔴 | Gemini lent/irrégulier (2 s à 30 s) ; timeout fixe 6 s → repli fréquent et 6 s d'attente | Timeout configurable `GEMINI_TIMEOUT` (défaut 8 s) ; réponse locale immédiate côté UI puis remplacement par le conseil IA quand il arrive (voir B) ; `maxOutputTokens` relevé pour éviter les réponses coupées | `src/backend/tutor.py`, `.env.example` |
| 7 🟠 | Le tuteur valide WATER avec `movement_similarity=0.3` (mouvement ignoré dans `is_success`) — contredit le test négatif D1 | `is_success` exige aussi un mouvement suffisant (≥ 0.40) pour les signes en mouvement ; test pytest ajouté | `src/backend/tutor.py`, `src/backend/tests/test_tutor.py` |
| 8a 🟠 | `WORD_HANDSHAPES` du backend : 16 mots sur 26, valeurs différentes du frontend (ILY/Y, 5/B) | Table unique sur les 26 mots, identique au frontend ; I_LOVE_YOU = `ILY`, FINISH = `5` des deux côtés ; test de cohérence backend ↔ frontend | `src/backend/tutor.py`, `src/frontend/src/data/constants.js`, tests |

## B. Frontend — tuteur IA

| # | Problème | Correction | Fichiers |
|---|----------|------------|----------|
| 1 🔴 | `fetchTutorFeedback` n'est jamais appelé : Gemini n'est jamais utilisé par l'interface | Appel automatique (une fois par signe) à la validation et après ~3 s de blocage sur un même essai, + bouton « Demander au tuteur IA » ; affichage du conseil IA et du moteur utilisé (Gemini / Groq / expert local) dans la carte tuteur | `src/frontend/src/hooks/useTutor.js`, `PracticeView.jsx`, `practice/TutorCard.jsx`, `style.css` |
| 3 🔴 | Réponse mal lue (`data.message` au lieu de `data.tutor_feedback`) | Lecture de `tutor_feedback` + `engine` + `latency_ms` | `useTutor.js` |
| 7b 🟠 | `confidence` en 0–100 → erreur 422 ; `learner_level`/`session_id` jamais envoyés | Conversion en 0–1 et bornage ; envoi de `learner_level` et d'un `session_id` anonyme | `useTutor.js` |
| 10b 🟠 | `AbortSignal.timeout` absent sur vieux Safari → plantage | Helper `timeoutSignal()` avec `AbortController` + `setTimeout` | `useTutor.js` |

## C. Frontend — robustesse démo

| # | Problème | Correction | Fichiers |
|---|----------|------------|----------|
| 5 🔴 | MediaPipe (WASM + modèles `.task`) chargé depuis Internet | Copie locale dans `public/mediapipe/` (WASM depuis `node_modules`, modèles `.task` officiels Google) ; chargement local d'abord, CDN en secours | `public/mediapipe/**`, `src/data/constants.js`, `useCamera.js`, `CollectorView.jsx`, `MinimalPairsView.jsx` |
| 5b 🔴 | Pas de repli CPU si le GPU échoue | `try { GPU } catch { CPU }` pour la main et le visage | idem |
| 6 🔴 | Service worker qui met en cache le code de dev et `/api/*` | Enregistrement seulement en production (et désinscription en dev) ; `/api/`, `/src/`, `/@vite`, `/node_modules/` jamais mis en cache ; HTML en « réseau d'abord » ; version de cache alignée | `public/sw.js`, `index.html` |
| 9 🟠 | `localStorage` sans protection → écran blanc si stockage bloqué ; lecture à chaque frame | Helper `safeStorage` utilisé partout ; préférence gaucher lue une fois puis mise à jour par événement | `src/utils/storage.js` (nouveau), `App.jsx`, `Navbar.jsx`, `OnboardingModal.jsx`, `ProgressView.jsx`, `MinimalPairsView.jsx`, `useRecognition.js`, `engine/*.js` |
| 10 🟠 | Fuites : caméra non coupée en quittant CollectorView ; modèles MediaPipe jamais fermés | Flux caméra gardé dans une ref et arrêté au démontage ; `.close()` des landmarkers (Practice, MinimalPairs, Collector) ; `dispose()` complet du modèle 3D | `CollectorView.jsx`, `MinimalPairsView.jsx`, `PracticeView.jsx`, `three/study_hand_3d.js` |
| 10c 🟠 | `video.play()` non protégé ; démarrage caméra pouvant rester bloqué | `.play().catch()` + délai maximum | `useCamera.js` |
| 8b 🟠 | Pas de pose ILY ni 5 → main fantôme fausse pour I LOVE YOU / FINISH | Ajout des poses `ILY` et `5` dans `canonical_hands.json` ; repli 3D propre | `public/models/canonical_hands.json`, `models/canonical_hands.json`, `study_hand_3d.js` |
| 8c 🟠 | Seuls 8 mots ont le modèle séquentiel | Badge « IA séquentielle » sur ces 8 mots dans le sélecteur (recommandés pour la démo) | `practice/SignSelectorBar.jsx` |
| 19 · | Métadonnées : `user-scalable=no` (contraire à WCAG), og:image inexistante ; onglets de navigation sans nom accessible | Zoom autorisé, balises mortes retirées, `aria-label` sur les onglets | `index.html`, `Navbar.jsx` |

## D. Documentation et code mort

| # | Problème | Correction | Fichiers |
|---|----------|------------|----------|
| 11 🟠 | README obsolète (5 vues qui n'existent plus, chiffres non sourcés) | Vues réelles, chiffres honnêtes (synthétique vs réel), installation corrigée, liste des 8 mots de démo | `README.md`, `LIMITATIONS.md` |
| 11b · | Code mort : `app.js`, `collector.js`, `collector.html`, `canvas.html`, `test_edge.html`, `alphabet_mlp.onnx` inutilisé côté public | Déplacés dans `legacy/` (rien n'est supprimé) | `legacy/` |

## E. Rapport `SignCoach_MR_Rapport_Expert.pdf` (régénéré depuis `generate_pdf_report.py`)

| # | Problème | Correction |
|---|----------|------------|
| 12 📄 | Deux modèles mélangés : 99,64 % appartient au petit MLP 42→20→10→24 (données synthétiques), alors que l'app utilise le MLP 42→128→64→32→26 (94,54 %, données réelles) | Section 4 réécrite : les deux modèles sont décrits séparément avec leurs vrais chiffres ; le modèle déployé est clairement identifié |
| 13 📄 | « Séparation stricte des individus » faux (découpage aléatoire stratifié par lettre) ; 1 680 ≠ 15 % de 36 000 | Description exacte du protocole ; effectifs corrigés |
| 14 📄 | LOGO 98,5 % obtenu sur signeurs **virtuels**, H1 déclarée « VALIDÉE » | Mention « données synthétiques » partout ; H1 « partiellement soutenue — à confirmer sur vrais signeurs » |
| 15 📄 | 99,2 % (figure 3) vs 98,5 % ; « 20/24 lettres F1 parfait » (réel : 17/24) ; « < 0,1 ms » vs 0,58 ms | Chiffres unifiés et lus depuis les fichiers de métriques |
| 16 📄 | Exactitudes train = val = test identiques (0,99643) | Signalé comme limite à expliquer (petit jeu synthétique, peu de variance) |
| 17 📄 | « Couverture tests 100 % » (c'est un taux de réussite) ; FPS mobile estimé présenté comme mesuré ; latence Gemini ~650 ms non mesurée | « Taux de réussite des tests » ; « estimation » explicite ; latence Gemini mesurée réellement |
| 18 📄 | Table des matières avec mauvais numéros ; symboles ∈ ≤ → ‖ absents ; « CONFORM/E » coupé ; « Confidentiel » / « Master 2 » incohérents | TOC calculée automatiquement ; police DejaVu intégrée pour les symboles ; colonnes élargies ; en-têtes cohérents |

## F. Sécurité

| # | Problème | Correction |
|---|----------|------------|
| ⚠️ | Clé Gemini partagée dans la conversation | Clé uniquement dans `.env` (ignoré par Git) ; **à régénérer par vous après la soutenance** (je ne peux pas le faire à votre place) |

## G. Vérification finale

1. `pytest` backend (102 + nouveaux tests) — 2. les 8 suites Node + nouveau test de cohérence — 3. `vite build` — 4. test navigateur des 6 vues — 5. appel réel Gemini via `/api/feedback` — 6. relecture visuelle du nouveau PDF.

---

## H. Bilan d'exécution (30/11/2026)

**Tous les points A à F sont corrigés.** Résultats de la vérification :

| Vérification | Résultat |
|---|---|
| pytest backend | ✅ **108 / 108** (6 nouveaux tests : D1, mouvement, 26 mots, cohérence backend ↔ frontend, ILY) |
| Suites Node frontend (`npm test`) | ✅ 8 suites, 0 échec |
| `vite build` | ✅ OK |
| Navigateur (build de production + proxy `/api`) | ✅ vues OK, backend détecté en ligne, carte « Conseil du tuteur IA », ★ sur les 8 mots |
| Appel réel `/api/feedback` → Gemini | ✅ `gemini-llm` en ~1 s ; WATER sans tapotement → non validé avec la bonne correction |
| Rapport PDF régénéré | ✅ 20 pages, symboles affichés, table des matières exacte, figures régénérées depuis les métriques |
| Modèles entraînés | ✅ inchangés (vérifié par empreinte MD5) |

**Mesures refaites pour le rapport** (dans `docs/report/measured_metrics.json`) :
- LOGO séquentiel reproduit : 98,5 / 97,0 / 100,0 % → **98,52 %** (l'ancienne figure annonçait 99,2 %).
- MLP alphabet synthétique réentraîné : 99,76 / 99,52 / **99,70 %** → les valeurs identiques 99,643 % ne sont pas reproduites (signalé dans le rapport).
- Gemini : 10 appels, **7 réussis** (1 erreur 503 « surchargé », 2 délais dépassés), médiane **1,6 s**, max 30 s.

**Corrections découvertes en cours de route** (en plus de l'audit) :
- Le générateur du rapport lisait ses figures dans un dossier d'un autre PC (`C:\Users\bouzi\...`) → nouveau script `generate_report_charts.py`.
- Le rapport annonçait une augmentation « miroir » qui n'existe pas dans le code → corrigé (miroir appliqué à l'inférence pour les gauchers).
- Le rapport disait que J et Z sont traités par le modèle séquentiel → faux (évalués sur la forme seulement) ; ajouté aux limites.
- LIMITATIONS.md citait un poids du pouce de 0,04 et un plafond de 0,62 → le code utilise 0,15 et 0,68.
- Le tuteur affichait « the camera reads UNKNOWN » quand aucune forme n'est reconnue → formulation corrigée.

**Ce qui reste hors de ma portée (à faire par vous) :**
1. ⚠️ **Régénérer la clé Gemini** après la soutenance (elle a été partagée dans la conversation).
2. Tester la caméra en direct sur votre PC et sur téléphone (pas de webcam dans mon environnement) ; accepter le certificat HTTPS auto-signé une fois.
3. Le service worker n'a pas pu être vérifié dans le navigateur intégré (il y refuse l'enregistrement, déjà avant les changements) : vérifier dans Chrome avec `npm run build` puis `npm run preview`.
4. Pour valider H1 : collecter de vrais signeurs (`CollectorView`) et réévaluer avec un découpage par personne ; sauvegarder le rapport par lettre du modèle déployé (le jeu `keypoint_asl_real.csv` n'est pas dans le dépôt).
5. Supprimer `backup_avant_corrections/` quand vous aurez vérifié que tout vous convient (il est ignoré par Git).
