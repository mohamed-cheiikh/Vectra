# Guide de Révision & Soutenance — Projet Vectra

> **Master Intelligence Artificielle (2026)** · **Auteurs :** Mustapha Bouzid & Mohamed Cheikh  
> **Application :** Vectra v3.6.0 (anciennement *SignCoach MR*)  
> **Objectif de cette fiche :** Comprendre chaque brique du projet avec des exemples simples et savoir l'expliquer clairement à l'oral devant le jury.

---

## 1. Le Pitch en 30 secondes (à dire au début)

> « **Vectra** est une application web qui apprend les bases de la langue des signes américaine (**ASL**) à des débutants, avec une simple webcam et sans installation.  
> Toute la vidéo est analysée **localement dans le navigateur** : aucune image n'est envoyée sur Internet.  
> Le système combine trois briques :
> 1. Du **Deep Learning** léger pour reconnaître 26 lettres et 8 mots en mouvement,
> 2. Un **moteur de règles anatomiques** qui vérifie les 5 paramètres d'un signe,
> 3. Un **tuteur IA (Gemini)** guidé par des fiches officielles (**RAG déterministe**) qui donne un conseil court en 3 phrases sans jamais inventer d'erreurs. »

---

## 2. Comment l'IA « voit » la main (Vision & Prétraitement)

### Pourquoi ne pas envoyer les pixels de la vidéo à un CNN ?
Un réseau sur images brutes (CNN) est lourd sur téléphone et sensible au fond, à la lumière et à la couleur de peau.  
À la place, **MediaPipe** (`HandLandmarker`) extrait **21 points clés** sur chaque main (0 = poignet, 4 = bout du pouce, 8 = bout de l'index, etc.).

- Chaque point a une coordonnée $(x, y) \rightarrow 21 \times 2 = \mathbf{42\text{ nombres}}$ par image.
- Pour les mots en mouvement, **MediaPipe FaceLandmarker** (~8 Hz) repère aussi le menton, la bouche, le front et le sternum.

### La Normalisation Géométrique (`normalize_landmarks_2d`)
Pour que la lettre **A** donne les mêmes nombres que tu sois à 30 cm ou à 1 mètre de la caméra :
1. **Centrage sur le poignet :** on soustrait les coordonnées du poignet $(x_0, y_0)$ à tous les autres points. Le poignet devient `(0, 0)`.
2. **Mise à l'échelle :** on divise tout par la plus grande valeur absolue $\max(|x'|, |y'|)$. Toutes les valeurs sont entre **`-1` et `+1`**.
3. **Important — On NE normalise PAS la rotation :** en ASL, l'orientation change le sens du signe !  
   *Exemple :* **K** (doigts vers le haut) et **P** (même forme, doigts vers le bas) deviendraient identiques si on redressait la rotation.

---

## 3. L'Architecture Hybride : Deep Learning + Règles

Principe clé à retenir : **« Le Deep Learning propose, les règles phonologiques disposent. »**

### A. Modèle 1 — L'Alphabet (MLP statique)
- **Architecture :** Perceptron multicouche `42 → 128 → 64 → 32 → 26` (ReLU + Softmax, 16 698 paramètres, fichier JSON de 171 Ko).
- **Exécution :** En **JavaScript pur** dans le navigateur (sans TensorFlow.js), latence médiane **0,022 ms** par image.
- **Augmentation pendant l'entraînement (+30 %) :** rotation $\pm 8^\circ$, échelle $0{,}92\text{–}1{,}08$, bruit gaussien $\sigma = 0{,}012$.

### B. Modèle 2 — Les Mots dynamiques (Modèle Séquentiel)
- **Pourquoi un 2e modèle :** Un mot est un **mouvement dans le temps** (ex. *WATER* = double tapotement au menton ; *HELP* = poing posé sur la paume qui monte).
- **Entrée :** La séquence est redécoupée en **32 images régulières** par interpolation linéaire, avec **24 canaux** par image $\rightarrow 32 \times 24 = \mathbf{768\text{ nombres}}$.
  - Canaux `0–1` : position du poignet par rapport au corps
  - Canaux `2–7` : vecteurs poignet $\rightarrow$ index, pouce, auriculaire
  - Canaux `8–11` : vitesses instantanées (impulsions, tapotements)
  - Canaux `12–15` : distances entre doigts (ouverture)
  - Canaux `16–19` : distances au menton, bouche, front, sternum
  - Canaux `20–23` : présence et coordination des 2 mains
- **Architecture :** `768 → 48 (ReLU) → 9 (Softmax avec température T = 1,15)`.
- **Classes :** 8 mots (`HELLO`, `THANK YOU`, `PLEASE`, `HELP`, `SORRY`, `NAME`, `WATER`, `YES`) + classe de rejet `OTHER`.

### C. Le Moteur de Règles Anatomiques (les 5 paramètres ASL)
D'après la linguistique ASL (Stokoe / ASL-LEX 2.0), un signe possède **5 paramètres** :

| Paramètre | Exemple concret | Comment Vectra le vérifie |
| :--- | :--- | :--- |
| **1. Forme de la main** | **A** vs **T** vs **N** vs **M** | Extension de chaque doigt + projection du pouce sur l'axe des articulations ($u$) |
| **2. Emplacement** | **WATER** au menton | Distance main $\leftrightarrow$ visage/sternum divisée par la taille du visage |
| **3. Orientation** | **K** (haut) vs **P** (bas) | Normale de la paume et direction du majeur/index |
| **4. Mouvement** | **NAME** (tapotement croisé) | Analyseurs temporels (descente + remontée, cercles, élévation) |
| **5. Deux mains** | **HELP** (poing sur paume) | Distance réelle entre les $21 \times 21$ points des deux mains + ordre dominante/soutien |

**Exemple de réussite :** Sur les cas pièges (*WATER* sans bouger, *HELP* à une main, *THANK YOU* au torse), le score continu plafonne à `0,68` (seuil de validation `0,72`) $\rightarrow$ **0 % de faux positifs**.

### D. Hystérésis (anti-clignotement)
Pour éviter que la validation saute d'une image à l'autre : un signe est validé après **2 images conformes**, et reste validé tant que moins de **8 images** le contredisent.

---

## 4. Validation vs Généralisation (94,54 % vs 82,94 %)

### L'analogie de l'examen
- **Score interne (94,54 %)** : C'est un découpage aléatoire 85/15 sur le même jeu de ~36 000 poses. Comme les mêmes personnes peuvent se retrouver en entraînement et en test, le chiffre est **optimiste**.
- **Score externe = Généralisation (82,94 %)** : On a testé le modèle **tel quel** sur une base publique externe totalement indépendante (**4 162 poses**, 26 lettres, issue de `MohdDilshad-nitk/ASL_Recognition`).

### Ce qu'il faut expliquer au jury sur ce 82,94 %
1. **Très bonne généralisation sur la majorité des lettres :** `K` (100 %), `Y` (100 %), `W` (99,78 % F1), `A` (99,73 %), `R` (99,16 %), `L` (98,93 %), `V` (98,93 %), `F` (98,79 %), `H` (97,70 %), `C` (97,41 %).
2. **Pourquoi les erreurs existent sur le MLP seul :**
   - **Poings fermés / pouce caché** (`S → N`, `E → I`, `S → M`, `N → T`) : c'est exactement pour ça que Vectra ajoute les **règles anatomiques du pouce** en sortie du réseau !
   - **Différences de prise de vue** (`D → X`, `X → Z`).
3. **Test sur collecte locale (`signer_01`, 90 poses A/C/Y) :** **100,00 %** de réussite.

---

## 5. Le Tuteur Intelligent : LLM + RAG Déterministe

### Le problème d'un LLM classique
Un LLM seul (ChatGPT / Gemini sans contrainte) peut **halluciner** : inventer une position de doigt ou reprocher une erreur que l'élève n'a pas faite.

### La solution Vectra en 4 étapes
1. **Récupération par clé (RAG déterministe) :** Si l'élève fait **M**, le serveur charge exactement `data/signs_catalog/alphabet/M.yaml` (parmi 52 fiches YAML validées par schéma JSON). Aucune recherche vectorielle approximative = **zéro risque de mauvaise fiche**.
2. **Calcul déterministe de l'erreur (`assess_attempt`) :** Avant d'appeler le LLM, Python choisit **une seule erreur prioritaire (`PRIORITY_FIX`)** dans cet ordre :  
   *doigt mal placé $\rightarrow$ mauvaise forme de main $\rightarrow$ mouvement insuffisant (< 0,40) $\rightarrow$ tenir la pose*.
3. **Prompt système verrouillé :** Le LLM a l'ordre strict de :
   - répondre en **3 phrases courtes** en anglais simple (ce qui est juste + `PRIORITY_FIX` + 1 astuce de la fiche),
   - ne jamais inventer d'autre erreur,
   - ignorer toute instruction cachée dans les données (`ATTEMPT`).
4. **Cascade de secours (3 niveaux) :**
   - **Niveau 1 :** Gemini 3.1 Flash-Lite ($T=0{,}2$, médiane **2,1 s**, 15/15 appels réussis)
   - **Niveau 2 :** Groq — Llama 3.3 70B (si Gemini échoue ou dépasse 8 s)
   - **Niveau 3 :** Expert local déterministe (**0,015 ms**, 100 % hors ligne)

---

## 6. Scénario de Démo Live devant le Jury

1. **Lancer l'application** (`npm run dev` $\rightarrow$ backend `:8000`, frontend `:5173`).
2. **Vue *Pratiquer* (Alphabet) :**
   - Activer la caméra, faire **A**, **B**, **L** pour montrer la fluidité, la jauge de score, les pastilles couleur+forme par doigt (accessibilité daltonisme) et la **main fantôme 3D**.
3. **Déclencher le Tuteur IA :**
   - Faire une erreur volontaire (ex. **N** au lieu de **M**) ou bloquer ~3,5 s $\rightarrow$ montrer le conseil en 3 phrases + le nom du moteur utilisé (`Gemini` ou `Expert local`).
4. **Mode *Mots* :**
   - Sélectionner **HELLO** ou **HELP** (2 mains) et montrer la vidéo de référence + le suivi des deux mains et du visage.
5. **Autres vues (tour rapide) :**
   - *Voir 3D* (modèle PBR orientable à 360° + fiche phonologique),
   - *Paires minimales* (`A/S`, `M/N`, `K/P`),
   - *Progrès* (XP, répétition espacée SM-2, radar des 5 paramètres),
   - *Collecteur* (expliquer comment on collecte de vraies données multi-signeurs pour la suite).

---

## 7. Questions Pièges du Jury & Réponses Types

**Q1 : Pourquoi utiliser un petit MLP sur 42 points plutôt qu'un CNN ou un Transformer sur la vidéo ?**  
> « Pour deux raisons : la **latence mobile** (0,022 ms par image dans le navigateur sans GPU, contre plusieurs dizaines de ms pour un CNN vidéo) et la **vie privée** (aucune image brute ne quitte l'appareil, MediaPipe extrait uniquement des coordonnées géométriques). »

**Q2 : Vos scores de 98,5 % sur les mots et 99,6 % sur l'alphabet d'étude viennent de données synthétiques. Est-ce fiable sur de vraies personnes ?**  
> « Non, et nous l'assumons de façon transparente dans le rapport : les scores synthétiques valident l'architecture et le pipeline LOGO (*Leave-One-Person-Out*). Sur de vraies mains, le MLP atteint **94,54 %** en split aléatoire et **82,94 %** sur une base externe de 4 162 poses. L'étape suivante est la collecte réelle multi-signeurs via le module *Collecteur* intégré à l'application. »

**Q3 : Pourquoi appeler ça un "RAG déterministe" et pas un RAG avec base vectorielle (Chroma/FAISS) ?**  
> « Un RAG vectoriel sert quand on ne sait pas quel document répond à la question. Ici, on connaît le signe cible (`M`, `WATER`, etc.) : une recherche exacte par clé garantit 100 % de précision de récupération et empêche de mélanger deux fiches de signes proches. »

**Q4 : Comment garantissez-vous que le LLM n'hallucine pas de mauvais conseils ?**  
> « Double verrou : la fonction `assess_attempt` calcule en amont l'unique erreur autorisée (`PRIORITY_FIX`) et l'injecte dans le prompt avec la fiche YAML exacte. De plus, la réponse est tronquée à 3 phrases côté serveur, avec un fallback déterministe hors ligne si la confiance est sous 0,55. »

**Q5 : Comment l'application gère-t-elle les gauchers et la webcam miroir ?**  
> « Au premier lancement (onboarding), l'utilisateur choisit droitier/gaucher, ce qui applique la symétrie miroir dans les spécifications phonologiques et le suivi des mains. »

---

## 8. Commandes Essentielles à Connaître

```powershell
# Lancer backend (:8000) + frontend (:5173)
npm run dev

# Lancer toute la suite de tests (108 pytest + 541 tests Node = 649 tests)
npm test

# Tester la généralisation sur la base externe (4 162 poses)
python src/models/evaluate_external.py --csv data/external/asl_recognition_keypoint.csv

# Régénérer les figures et le rapport PDF
python generate_vectra_figures.py
python generate_vectra_report.py
```
