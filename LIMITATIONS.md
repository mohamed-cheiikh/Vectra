# SignCoach MR — Limitations Techniques, Métriques Mesurées & Considérations Phonologiques

Ce document recense avec transparence scientifique et rigueur d'ingénierie les performances mesurées, la provenance des données, et les limites physiques et algorithmiques du système **SignCoach MR**.

---

## 1. Métriques Mesurées vs Estimations Théoriques

Les performances ci-dessous ont été mesurées sur banc de test automatisé (suite d'évaluation Phase 4, 168 séquences de validation, 405 séquences d'entraînement).

> ⚠️ **Données synthétiques.** Ces chiffres proviennent de signeurs *virtuels* générés par `train_sequence_model.py` / `generate_dataset.py`. Ils valident le pipeline, **pas** la reconnaissance sur de vraies personnes (hypothèse H1) : une collecte réelle avec consentement (`CollectorView`) reste à faire.
>
> Les fiches de signes (`data/signs_catalog/`) sont également marquées `PENDING_HUMAN_REVIEW` : elles s'appuient sur ASL-LEX 2.0 / Lifeprint mais n'ont pas encore été relues par une personne qui connaît l'ASL.

| Paramètre / Métrique | Valeur Mesurée (Banc de Test) | Valeur Estimée / Spécification | Méthode de Mesure | Statut |
| :--- | :--- | :--- | :--- | :--- |
| **Rappel moyen (Recall)** | **98.5 %** | $\ge 85.0\ \%$ | Leave-One-Person-Out sur 3 signeurs **virtuels** (données synthétiques) | **À CONFIRMER sur vrais signeurs** |
| **Précision moyenne** | **98.5 %** | $\ge 85.0\ \%$ | 9 classes (8 mots ASL + OTHER) | **CONFORME** |
| **Faux Positifs sur Négatifs Ciblés** | **0.0 %** | $\le 3.0\ \%$ | Tests unitaires ciblés (D1: WATER, D2: HELP, D3: THANK YOU) | **CONFORME** |
| **Latence d'inférence (Médiane)** | **0.58 ms** | $\le 10.0\text{ ms}$ | `performance.now()` sur CPU standard (1 cœur JS) | **CONFORME** |
| **Latence d'inférence (P95)** | **1.04 ms** | $\le 20.0\text{ ms}$ | Percentile 95 sur 500 inférences consécutives | **CONFORME** |
| **Latence d'inférence (P99)** | **2.50 ms** | $\le 35.0\text{ ms}$ | Percentile 99 incluant les allocations mémoire | **CONFORME** |
| **Débit d'inférence Laptop** | **1724 FPS** | $\ge 24\text{ FPS}$ | Débit maximal calculé ($1000 / \text{latence}$) | **CONFORME** |
| **Débit d'inférence Mobile (estimé)** | **~690 FPS (estimation)** | $\ge 15\text{ FPS}$ | Facteur $\times 2.5$ appliqué au débit laptop — **non mesuré sur téléphone** | **ESTIMATION** |
| **Cadence Flux Caméra Web** | **30 FPS réel** | $60\text{ FPS}$ idéal | `MediaStreamTrack.getSettings().frameRate` (limitation capteur USB standard) | **DOCUMENTÉ** |
| **Résolution flux actif** | **1280x720 (HD)** | $1280\times 720$ | `videoTrack.getSettings().width / height` | **CONFORME** |
| **Blocage par le pouce seul (E1)** | **0 faux négatifs** | 0 blocage | Seuil handshape $\ge 0.62$, poids du pouce abaissé à $0.15$ | **CONFORME** |
| **Contradictions d'UI (E6)** | **0 contradiction** | 0 toléré | Dérivation unique et partagée pour badge et sous-titre | **CONFORME** |
| **Alphabet — modèle déployé** | **94,54 %** | — | MLP 42→128→64→32→26, jeu réel, découpage **aléatoire** 85/15 (pas par personne) | **DOCUMENTÉ** |
| **Alphabet — modèle synthétique** | **99,64 %** | — | MLP 42→20→10→24, 8 signeurs virtuels, test sur 2 signeurs (1 680 poses) ; **non utilisé** par l'app | **DOCUMENTÉ** |
| **Latence tuteur Gemini** | **≈ 2 s à > 20 s** | — | Mesurée le 30/11/2026 ; repli Groq puis expert local après `LLM_TIMEOUT_SECONDS` (8 s) | **DOCUMENTÉ** |

---

## 2. Données Utilisées & Provenance Phonologique

### 2.1. Source de Vérité Phonologique : ASL-LEX 2.0
Toutes les spécifications gestuelles (`sign_specifications.js`) ont été alignées sur le dictionnaire phonologique de référence **ASL-LEX 2.0** (Sehyr et al., 2021) :
- **HELLO** : Forme B (doigts tendus et serrés), emplacement tempe/front, mouvement de salut vers l'extérieur (*salute_outward*).
- **THANK YOU** : Forme B, contact initial menton/lèvres, extension vers l'interlocuteur (*forward_downward_arc*).
- **PLEASE** : Forme B, paume face au torse, contact sternum avec frottement circulaire (*circular_motion*).
- **HELP** : Main dominante A (poing avec pouce dressé), main non dominante B (paume vers le haut à plat), élévation conjointe (*upward_elevation*).
- **SORRY** : Forme A (poing fermé), paume face au torse, cercles répétés sur la poitrine.
- **NAME** : Forme H sur les deux mains (index + majeur tendus), croisement orthogonal avec double tapotement (*double_tap_cross*).
- **WATER** : Forme W (index, majeur, annulaire tendus en éventail), tapotement répété du menton avec l'index (*double_tap*).
- **YES** : Forme S (poing fermé), hochement du poignet vers le bas (*wrist_nod*).

### 2.2. Jeu de Données Séquentielles & Licence
- **Format** : Séquences temporelles de coordonnées 3D de landmarks (21 points par main + repères corporels faciaux/sternaux), excluant tout flux vidéo brut pour la préservation de la vie privée.
- **Multi-signeurs** : Variations morphologiques (échelles corporelles $0.85$ à $1.15$), 3 signeurs virtuels distincts pour l'entraînement LOGO, vitesses d'exécution temporelle ($0.8\times$ à $1.3\times$).
- **Données d'évaluation complémentaires** : Compatible avec les schémas d'extraction de *PopSign ASL v1.0* (licence CC BY 4.0, Georgia Tech) et *ASL Citizen* (Microsoft Research).

---

## 3. Architecture Hybride (Fusion Règles Phonologiques + ML Séquentiel)

Le système implémente une barrière de validation étanche :
1. **Priorité absolue aux règles phonologiques obligatoires** :
   - L'emplacement anatomique (ex. menton pour WATER, poitrine pour PLEASE).
   - Le mouvement requis (ex. hochement pour YES, élévation pour HELP).
   - La relation bi-manuelle (ex. mains jointes pour HELP).
   Si l'un de ces critères échoue, le score global est **strictement plafonné à 0.68** (puis multiplié par $0.45 + 0.55 \times$ ratio du critère échoué), et le statut reste `searching`. Le modèle IA **ne peut jamais forcer la validation d'un geste mal placé ou statique**.
2. **Apport du modèle séquentiel ML** :
   - Le classifieur 1D (< 50k paramètres) évalue la fluidité cinématique globale sur une fenêtre temporelle glissante rééchantillonnée à 32 frames.
   - Il apporte la tolérance nécessaire face aux variations individuelles de posture sans jamais abaisser les exigences de sécurité phonologique.

---

## 4. Limites Physiques & Environnementales Restantes

1. **Caméras d'ordinateurs portables à faible coût :**
   - La majorité des webcams intégrées sur PC portables sont limitées à **30 FPS réels** (voire 15 FPS en basse lumière pour compenser l'exposition).
   - Les mouvements ultra-rapides ($< 80\text{ ms}$) peuvent subir un flou cinétique de capteur. L'extrapolation de vitesse vectorielle ($\le 100\text{ ms}$) atténue cette perte, mais une cadence caméra $\ge 30\text{ FPS}$ reste requise.
2. **Éclairage inférieur à 40 Lux (Pénombre) :**
   - Le bruit de capteur CMOS empêche MediaPipe d'extraire les phalanges avec confiance. Un indicateur de luminosité en temps réel alerte l'utilisateur en cas de sous-exposition.
3. **Occlusions géométriques sévères dans l'axe de visée :**
   - Lors du signe HELP, si la main dominante masque à 100 % la main de soutien depuis une caméra placée en contre-plongée, le second squelette peut être temporairement masqué. Le système tolère cette occlusion dès lors que le contact et l'élévation conjointe ont été initiés.
4. **Alphabet Statique vs Lettres Dynamiques (J et Z) :**
   - Les lettres J et Z décrivent des trajectoires dans l'air et sont traitées via le pipeline dynamique de séquences, tandis que les 24 autres lettres reposent sur le classifieur statique invariant.
