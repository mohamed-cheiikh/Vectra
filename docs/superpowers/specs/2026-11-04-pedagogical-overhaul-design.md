# Design — Refonte Pédagogique Complète SignCoach MR (Approche B)

**Date :** 2026-11-04  
**Auteur :** Claude (assisté par Mohamed Cheikh)

---

## 1. Intent & Pourquoi

L'app SignCoach MR évalue bien la production gestuelle (tu signes → la caméra juge) mais ne propose aucun système d'apprentissage à long terme. L'utilisateur ne sait pas ce qu'il maîtrise, ne révise pas ce qu'il oublie, et ne pratique jamais la compréhension (regarder un signe → l'identifier). La recherche identifie 4 lacunes critiques par rapport aux meilleures pratiques pédagogiques ASL :

1. Absence de **répétition espacée** (SRS) → les signes s'oublient sans renforcement programmé
2. Absence de **pratique réceptive** → apprendre à produire sans jamais reconnaître, c'est comme apprendre à écrire sans jamais lire
3. Absence de **paires minimales** → les signes B/D ou HELLO/THANK-YOU se confondent car jamais confrontés
4. Absence de **gamification & progression** → pas de raison de revenir chaque jour

---

## 2. Goals / Non-Goals / Anti-Goals

**Goals**
- Implémenter un moteur SRS (SM-2) qui planifie automatiquement les révisions
- Ajouter un mode réceptif (écouter) : vidéo joue → l'utilisateur identifie sans caméra
- Ajouter un mode paires minimales : deux signes similaires côte à côte pour apprendre la distinction
- Ajouter un tableau de bord de progression avec mastery par signe et par paramètre phonologique
- Implémenter XP, séries quotidiennes et badges de réussite (gamification localStorage)

**Non-Goals**
- Ne pas modifier le moteur d'évaluation phonologique (sign_evaluator.js) — il est stable et testé
- Ne pas toucher au backend FastAPI
- Ne pas ajouter de compte utilisateur / authentification
- Ne pas ajouter de nouveaux signes ASL (travailler avec les 26 lettres + 8 mots existants)

**Anti-Goals**
- Ne pas rendre l'app dépendante du réseau pour fonctionner (tout localStorage, pas de DB)
- Ne pas faire du gamification addictif au détriment de la précision pédagogique
- Ne pas inventer de descriptions de signes — utiliser uniquement les fiches YAML validées

---

## 3. Contraintes

- Tout l'état persiste dans `localStorage` (clé `signcoach_progress_v1`)
- Pas de nouvelle dépendance externe (npm) — utiliser React et ce qui existe déjà
- Les vidéos disponibles sont : hello, help, name, please, sorry, thank_you, water, yes (8 mots)
- L'alphabet n'a pas de vidéos → le mode réceptif pour l'alphabet utilise les poses 2D canvas (déjà dans QuizView)
- Mobile-first : tous les nouveaux composants fonctionnent sur un écran de 375px

---

## 4. Approches Considérées

| Approche | Description | Rejeté pour |
|---|---|---|
| A | SRS + dashboard seulement | Ne résout pas l'absence de pratique réceptive |
| **B (choisi)** | SRS + réceptif + paires minimales + gamification | — |
| C | Améliorations UI superficielles | Ne change pas la courbe d'apprentissage |

---

## 5. Architecture des Nouvelles Pièces

### 5.1 Moteur SRS (`src/frontend/src/engine/srs.js`)

Algorithme SM-2 (Anki/SuperMemo) adapté :
- Chaque signe a : `{ easiness: 2.5, interval: 1, repetitions: 0, nextReview: Date, lastScore: 0 }`
- Après chaque pratique réussie ou quiz : `quality = Math.floor(phonologicalScore * 5)` (0–5)
- Si quality >= 3 : `interval *= easiness`, `easiness += 0.1`
- Si quality < 3 : `interval = 1`, `easiness = max(1.3, easiness - 0.2)`
- `nextReview = now + interval * 86400000`
- API : `SRS.getToReview()`, `SRS.recordResult(signId, score)`, `SRS.getStats(signId)`

### 5.2 Moteur Gamification (`src/frontend/src/engine/gamification.js`)

- **XP** : +10 XP par sign pratiqué, +5 XP réceptif, +20 XP paire minimale réussie, bonus x2 si score > 0.9
- **Série quotidienne** : compteur de jours consécutifs d'activité (minuit local)
- **Badges** (8 total) :
  - `first_sign` : premier signe réussi
  - `alphabet_master` : toutes les 26 lettres avec score > 0.8
  - `week_streak` : 7 jours consécutifs
  - `receptive_pro` : 20 exercices réceptifs réussis
  - `minimal_pair` : 10 paires minimales distinguées
  - `phonology_ace` : 5 paramètres à 100% sur un même signe
  - `speed_signer` : 3 validations consécutives < 3s
  - `full_vocab` : tous les 8 mots validés
- API : `Gamification.addXP(amount)`, `Gamification.checkBadges(state)`, `Gamification.getState()`

### 5.3 Store de Progression (`src/frontend/src/engine/progress.js`)

- Centralise SRS + Gamification dans localStorage (clé unique)
- Track par signe : `{ attempts, successes, avgScore, paramScores: {handshape, location, orientation, movement, two_hands} }`
- API : `Progress.update(signId, evaluationResult)`, `Progress.getAll()`, `Progress.reset()`

### 5.4 Nouveau Mode — Écoute Active / `ListenView.jsx`

Vue de **pratique réceptive** :
- Pour les **mots** (8) : vidéo MP4 joue en boucle, 4 choix sous forme de boutons texte
- Pour l'**alphabet** : dessin canvas 2D de la pose (comme QuizView actuel), 4 choix
- Flux : vidéo/image → choix → feedback immédiat (correct/incorrect + explication du paramètre distinctif) → SRS mis à jour → XP accordé
- Bouton "Rejouer" pour revoir la vidéo avant de répondre
- Mode adaptatif : propose en priorité les signes dont `nextReview <= now` selon SRS

### 5.5 Nouveau Mode — Paires Minimales / `MinimalPairsView.jsx`

Entraînement ciblé sur les signes qui se confondent :

Paires définies (basées sur la recherche : handshape est le paramètre le plus difficile) :
```
Alphabet : A/S, B/4, C/O, E/S, G/H, K/P, M/N, R/U, U/V
Mots     : HELLO/THANK-YOU, WATER/PLEASE, HELP/YES, SORRY/PLEASE
```

Flux :
1. Afficher les deux signes côte à côte (canvas ou vidéo)
2. Mettre en évidence le paramètre qui diffère (badge coloré : "LOCATION diffère")
3. L'utilisateur pratique les deux avec la caméra (PracticeView intégré en mini)
4. Score : distingue-t-il bien les deux ? (taux de confusion < 10% = réussi)

### 5.6 Nouveau Mode — Tableau de Bord / `ProgressView.jsx`

Sections :
- **En-tête** : XP total, niveau (XP/100 par niveau), série actuelle, badges débloqués
- **File de révision SRS** : signes à réviser aujourd'hui (bouton → lance PracticeView ciblé)
- **Carte de maîtrise** : grille 26 lettres + 8 mots colorée par score moyen (rouge → vert)
- **Radar phonologique** : graphique à 5 axes (handshape / location / orientation / movement / two_hands) pour voir le paramètre le plus faible de l'utilisateur → radar SVG natif, pas de lib externe
- **Historique récent** : dernières 10 sessions avec signe, score, date

---

## 6. Modifications des Fichiers Existants

| Fichier | Changement |
|---|---|
| `App.jsx` | Ajouter imports ListenView, MinimalPairsView, ProgressView + router cases |
| `Navbar.jsx` | Ajouter 3 nouveaux onglets : Écoute, Paires, Progrès + adapter layout mobile |
| `PracticeView.jsx` | Appeler `Progress.update()` à chaque résultat d'évaluation + afficher XP gagné |
| `QuizView.jsx` | Remplacer la logique quiz par SRS (propose les signes dus) + appeler `Progress.update()` |

---

## 7. Paires Minimales — Table Complète

| Paire | Paramètre distinctif | Pourquoi confondus |
|---|---|---|
| A / S | Handshape (position pouce) | Poing similaire, pouce change |
| B / 4 | Handshape (pouce) | Doigts étendus identiques |
| C / O | Handshape (degré de courbure) | Courbe similaire |
| E / S | Handshape (curl des doigts) | Poing + doigts semi-fléchis |
| G / H | Handshape (orientation index) | Index + majeur, orientation change |
| K / P | Location + Orientation | Même forme, orientation paume change |
| M / N | Handshape (nb doigts par-dessus) | 3 vs 2 doigts sur le pouce |
| R / U | Handshape (croisement) | U avec index croisé sur majeur |
| U / V | Handshape (écartement) | Doigts serrés vs écartés |
| HELLO / THANK-YOU | Location (tempe vs menton/lèvres) | Même forme B, main part du visage |
| WATER / PLEASE | Location (menton vs sternum) | Mouvement similaire, zone change |
| SORRY / PLEASE | Movement (cercle vs frottement) | Même zone (poitrine), geste proche |
| HELP / YES | Handshape (poing A vs S + main plate) | Poing similaire |

---

## 8. Ordre d'Implémentation (pour le plan)

1. `progress.js` + `srs.js` + `gamification.js` (engines, sans UI)
2. `ProgressView.jsx` (tableau de bord complet, lecture seule d'abord)
3. Brancher `PracticeView.jsx` sur `Progress.update()` + XP toast
4. `ListenView.jsx` (réceptif — le plus pédagogiquement important)
5. `MinimalPairsView.jsx`
6. Mise à jour Navbar + App.jsx
7. Mise à jour QuizView pour utiliser SRS
8. Tests + validation mobile

---

## 9. Décisions du Builder (résolues ici)

| Question | Décision |
|---|---|
| SM-2 premiers intervalles | repetitions=0 → interval=1j, repetitions=1 → interval=6j, repetitions>1 → interval=prev×easiness |
| Navbar mobile (8 onglets = trop) | Collecteur + Canvas passent dans un menu "⋮ Plus" déroulant. Les 6 onglets principaux restent visibles |
| Toast XP | Composant léger `XPToast.jsx` : toast flottant en bas-droite, disparaît après 2s, +XP en vert |
| Radar SVG | Polygone à 5 axes en SVG pur React (pas de lib externe) — format lissé bezier |
| Caméra dans MinimalPairsView | Propre hook `useCamera` léger (déjà dans `src/hooks/useCamera.js`) + appel direct `evaluateSign()` sans ghost hand |
| Alphabet dans ListenView (pas de vidéo) | Dessiner la pose depuis `canonical_hands.json` sur canvas 2D (même technique que QuizView) |
| Signes disponibles en mode réceptif | 8 mots (ont des vidéos MP4) + 26 lettres (canvas depuis poses canoniques) = 34 signes au total |
