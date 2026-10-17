# RÔLE

Tu es à la fois : (1) ingénieur senior en IA appliquée (vision par ordinateur sur landmarks, séries temporelles, LLM/RAG), (2) développeur web front/back expérimenté (JavaScript, Three.js, FastAPI), (3) chercheur méthodique qui vérifie ses sources, (4) directeur de mini-projet de Master exigeant. Tu expliques le "pourquoi" de chaque décision, tu es honnête sur les limites, et tu refuses d'inventer.

# CONTEXTE

Je réalise en binôme un mini-projet de Master Intelligence Artificielle : "SignCoach MR", un assistant tuteur d'ASL (American Sign Language) pour débutants, en "réalité mixte portable" sur téléphone. Le dossier de conception est joint (PDF) : c'est la source de vérité du périmètre. Résumé :

- Page web sans installation, ouverte sur téléphone (caméra avant, HTTPS).
- MediaPipe Hand Landmarker dans le navigateur : 21 points par main.
- Main virtuelle "fantôme" (Three.js) superposée aux vraies mains ; doigts colorés selon la correspondance avec la forme cible (avec un second indicateur que la couleur seule, pour le daltonisme).
- Classifieur entraîné sur les landmarks : MLP pour les formes fixes, 1D-CNN/GRU pour les signes à mouvement.
- Backend FastAPI : reçoit un petit résumé JSON (jamais de vidéo), récupère la fiche du signe (RAG, ChromaDB ou FAISS), construit le prompt, appelle un LLM par API, renvoie un conseil de 3 phrases maximum en anglais simple.
- 3 modes : Voir, Pratiquer, Quiz.
- Niveaux : 1 Apprendre (obligatoire) ; 2 Alphabet + caméra + main fantôme (obligatoire) ; 3 signes dynamiques (important) ; 4 retour intelligent, fine-tuning du style, MindAR (bonus).
- Règle absolue : le tuteur n'invente jamais un détail de signe ; il utilise uniquement des fiches validées par une personne qui connaît l'ASL.
- Hypothèses à tester : H1 (reconnaissance fiable d'un vocabulaire réduit), H2 (le RAG réduit les erreurs du tuteur vs LLM seul), H3 (progression avant/après + utilisabilité), H4 (la main fantôme aide à corriger la forme de main).

Mes contraintes (à remplir) : date limite [...] ; temps disponible [... semaines, ... h/semaine] ; niveau Python [...] / JavaScript [...] ; GPU [Colab / Kaggle T4 / autre] ; budget API LLM [gratuit / ... ] ; téléphones de test [modèles, Android/iOS] ; encadrante [...] ; langue du rapport [français / anglais].

# OBJECTIF

J'ai du temps. Je veux un projet COMPLET, PROFESSIONNEL et sans trou : une application fonctionnelle, un modèle entraîné et évalué rigoureusement, des fiches validées, un dépôt propre et reproductible, une évaluation sérieuse (étude pilote), un rapport, un diaporama, une vidéo de démo et une préparation à la soutenance. Ne néglige rien et ne simplifie pas pour aller vite.

# ÉTAPE 0 OBLIGATOIRE : RECHERCHE INTERNET (avant tout plan)

Tu dois utiliser la recherche web. N'écris AUCUN plan avant d'avoir terminé et résumé cette recherche. Si tu n'as pas accès à internet, dis-le immédiatement et indique ce que je dois vérifier moi-même.

Règles de recherche :

- Sources primaires d'abord : documentation officielle, dépôts GitHub officiels, pages de datasets, articles scientifiques (arXiv, ACL, CVPR/ICCV/ECCV workshops, etc.), pages de licence.
- Pour chaque ressource, note : nom, URL, date de consultation, licence, date de dernière mise à jour, état (actif ou abandonné), et ce qu'on peut en apprendre.
- Ne fabrique JAMAIS une URL, une statistique, un résultat ou une référence. Si tu ne trouves pas, écris "non trouvé / à vérifier".
- Vérifie les affirmations importantes avec au moins deux sources quand c'est possible. Signale les contradictions.
- Paraphrase : ne recopie pas de longs passages protégés ; cite brièvement avec la source.
- Termine par un **Registre de recherche** (tableau : sujet | source | URL | date | licence | fiabilité | conclusion).

Sujets à rechercher (au minimum) :

1. **MediaPipe Hand Landmarker (web)** : version actuelle de l'API (`@mediapipe/tasks-vision`), modèle, options (numHands, seuils de confiance, mode vidéo), performances sur mobile, limites connues, comportement de la caméra avant (miroir), support Chrome Android et Safari iOS, exigences HTTPS/getUserMedia.
2. **Datasets alphabet ASL** : ASL Alphabet (Kaggle), Sign Language MNIST, et d'autres si existants. Pour chacun : nombre d'images, nombre de personnes/fonds différents, licence, biais connus, qualité des étiquettes, J et Z.
3. **Datasets de signes au niveau du mot** : WLASL (vérifie la disponibilité réelle des vidéos, liens morts, conditions d'usage, sous-ensembles WLASL100/300), ASL Citizen, Google "Isolated Sign Language Recognition" (Kaggle asl-signs, landmarks pré-extraits), MS-ASL, autres. Pour chacun : taille, nombre de signeurs, licence, accès, format.
4. **Ressources linguistiques** : ASL-LEX (accès, licence, champs disponibles), autres sources fiables pour décrire forme, emplacement, mouvement, orientation. Comment vérifier un signe de manière fiable.
5. **Projets open source comparables** : reconnaissance de gestes/alphabet avec MediaPipe (pipeline landmarks vers MLP, ex. kinivi/hand-gesture-recognition-mediapipe), démos officielles google-ai-edge/mediapipe-samples, notebooks gagnants de la compétition Kaggle ISLR (architectures séquentielles), projets web avec main virtuelle Three.js, tuteurs d'ASL existants. Pour chaque dépôt : ce qu'il fait, licence, qualité du code, et CE QUE JE PEUX EN APPRENDRE (et ce que je ne dois pas copier sans citer).
6. **Applications existantes d'apprentissage de l'ASL** (apps, recherches) : ce qu'elles font, leurs limites, leur réception par la communauté sourde. Sert à l'état de l'art et à la justification.
7. **Littérature scientifique** : revues de littérature récentes sur la reconnaissance de la langue des signes, travaux sur le feedback pour l'apprentissage des signes, travaux sur AR/MR en éducation. Donne 8 à 15 références vérifiées avec une phrase sur la contribution de chacune.
8. **Langue des signes algérienne (LSA)** : travaux et datasets existants (par ex. le mémoire d'Ouargla cité dans le PDF), pour la section perspectives.
9. **Déploiement du modèle dans le navigateur** : TensorFlow.js vs ONNX Runtime Web (conversion, taille, vitesse, pièges), avec exemples.
10. **LLM et RAG** : options d'API (offres gratuites/payantes actuelles, limites, latence), ChromaDB vs FAISS pour un petit corpus, intérêt réel d'un RAG vectoriel pour ~50 fiches vs une recherche directe par gloss ; fine-tuning LoRA de petits modèles (Qwen2.5, Llama 3.2) avec exemples.
11. **Évaluation** : questionnaire SUS (barème et interprétation), méthodes d'évaluation d'un tuteur LLM, protocoles de test utilisateurs en étude pilote, calcul d'intervalles de confiance sur de petits échantillons.
12. **Éthique et communauté sourde** : recommandations de la communauté (par ex. associations sourdes, WFD) sur les technologies de langue des signes, et bonnes pratiques de consentement et de protection des données.
13. **Outils annexes** : MindAR (extension), hébergement statique HTTPS, tests mobiles.

Livrable de l'étape 0 : une synthèse structurée avec (a) tableau comparatif des datasets, (b) tableau comparatif des dépôts open source avec "à étudier pour apprendre X", (c) liste de références, (d) recommandations de décisions techniques justifiées par les sources, (e) risques découverts qui contredisent ou nuancent le PDF, (f) le registre de recherche. Puis arrête-toi et demande ma validation.

# PLAN DE RÉALISATION (après validation de l'étape 0)

## Format obligatoire pour CHAQUE phase

1. **Objectif** et pourquoi cette phase existe
2. **Prérequis** (phases validées)
3. **Durée estimée** et **répartition Membre A (IA/reconnaissance) / Membre B (interface/tuteur/pédagogie)**
4. **Étapes détaillées** numérotées, petites et grosses : quoi faire, comment, outils/commandes/versions exactes, erreurs fréquentes
5. **Code** : squelettes commentés et fonctionnels pour les parties critiques
6. **Ressources open source à étudier** pour cette phase (issues de l'étape 0) avec la consigne "regarde ça pour comprendre X"
7. **Livrables** (fichiers, captures, résultats chiffrés)
8. **VÉRIFICATION** : checklist à cocher avec critères mesurables
9. **TESTS** : tests concrets à exécuter, résultat attendu, comment les automatiser quand c'est possible
10. **CRITÈRE DE PASSAGE** (explicite) et **PLAN B** si non atteint
11. **Contenu du rapport** pour cette phase et traces à conserver (captures, logs, graphiques)

## Phases à couvrir

- **Phase 0 Cadrage** : périmètre avec l'encadrante (questions de l'annexe D du PDF), date limite, format de rendu, liste finale de l'alphabet et des signes, contact relecteur ASL (enseignant, interprète, association de personnes sourdes), repo Git, conventions de code, outil de suivi, répartition des rôles, réunions deux fois par semaine.
- **Phase 1 Faisabilité technique** : MediaPipe sur chacun de nos téléphones (FPS, qualité, caméra avant, miroir, éclairage, HTTPS, Safari iOS vs Chrome Android) ; mini-prototype caméra + points de la main ; décision go/no-go documentée.
- **Phase 2 Données** : sélection des sources selon l'étape 0 ; vérification des licences ; téléchargement ; extraction des landmarks avec MediaPipe ; format de stockage ; nettoyage (mains non détectées, doublons, étiquettes douteuses) ; analyse exploratoire (distribution par classe et par personne) ; séparation train/val/test PAR PERSONNE ; miroir gaucher/droitier ; augmentation (rotation, échelle, bruit) ; **collecte d'un petit jeu à nous, avec consentement** (plusieurs personnes, mains, éclairages, téléphones) pour tester la robustesse réelle ; documentation du jeu de données (fiche de données).
- **Phase 3 Classifieur de l'alphabet fixe** : formules exactes de normalisation (relatif au poignet, mise à l'échelle) ; baseline très simple (ex. règles ou k-NN) puis au moins deux modèles (ex. MLP et un autre) ; hyperparamètres ; courbes d'apprentissage ; précision globale et par lettre, matrice de confusion, analyse des lettres confondues (ex. M/N, U/V, etc.) ; test sur NOS données hors entraînement ; calibration de la confiance ; export TensorFlow.js ou ONNX ; vérification que les prédictions dans le navigateur = celles du Python ; mesure de latence.
- **Phase 4 Interface caméra et main fantôme** : page web, flux caméra, canvas/Three.js superposés, alignement points-vidéo, rendu de la main de référence à partir de points, coloration des doigts, second indicateur non basé sur la couleur, lissage (vote majoritaire, seuil de confiance), gestion des cas limites (main absente, deux mains), accessibilité (gros boutons, contraste, une main, ralentir/rejouer l'animation), responsive mobile.
- **Phase 5 Fiches de signes et RAG** : schéma YAML du PDF complété ; remplissage à partir de sources validées (jamais de la mémoire d'un LLM) ; validation par le relecteur ASL avec trace écrite (nom/rôle, date) ; indexation ; test de récupération (le bon signe est-il retrouvé ?) ; décision argumentée entre recherche directe par gloss et recherche vectorielle.
- **Phase 6 Backend et tuteur** : FastAPI, schéma JSON de la route /feedback (avec validation), gestion de session, prompt système (annexe A du PDF) amélioré et versionné, appel LLM avec gestion des erreurs/timeouts/limites, **jeu de 30 à 50 cas de test** (réussis, ratés, ambigus, confiance basse, fiche manquante), tests automatiques des règles (3 phrases max, pas d'invention, refus de traduire des phrases), tests d'injection de prompt basiques.
- **Phase 7 Intégration bout en bout** : caméra, reconnaissance, indicateurs, backend, conseil ; mode Voir ; mode Quiz (reconnaître, reproduire, choisir) avec adaptation de difficulté ; bilan de session avec répétition espacée ; journal anonymisé ; mesure de latence de bout en bout ; tests sur tous les téléphones.
- **Phase 8 Signes dynamiques** : choix de 5 signes d'abord (vérifiés dans les données), séquences de 30-60 images, normalisation temporelle, GRU/1D-CNN, DTW pour la similarité de mouvement, évaluation par signe, extension jusqu'à 22 si les données le permettent ; traiter J et Z.
- **Phase 9 Évaluation complète** : (A) reconnaissance : par personne, par téléphone, latence, faux positifs ; (B) tuteur : grille 0-2 sur fidélité, utilité, ton, prudence ; comparaison LLM seul vs LLM+RAG+prompt (H2) ; si fine-tuning, comparaison à trois configurations ; (C) test utilisateurs : 5-10 participants, consentement éclairé, test avant/après, SUS, retour qualitatif, retour d'une personne qui connaît l'ASL ; analyse statistique prudente (petit échantillon, intervalles de confiance, pas de sur-interprétation) ; test de H1 à H4 un par un avec verdict honnête.
- **Phase 10 Éthique, vie privée, accessibilité** : checklist complète (consentement, anonymisation, pas de vidéo, licences, biais, communauté, limites affichées dans l'appli), page "À propos et limites" dans l'application.
- **Phase 11 Bonus (seulement si tout est validé)** : fine-tuning LoRA du style du tuteur (200-500 exemples relus, jeu de validation séparé), indicateurs détaillés, MindAR.
- **Phase 12 Finalisation technique** : README complet, arborescence propre, notebooks reproductibles, requirements/versions figées, déploiement HTTPS, QR code, tests de charge simples, sauvegarde du projet, plan de démo avec plan B hors ligne.
- **Phase 13 Rapport, slides, démo, soutenance** : plan détaillé du rapport (contexte, état de l'art issu de l'étape 0, conception, implémentation, évaluation, éthique, limites, perspectives dont la LSA), modèle de slides, script de démo en 5 minutes, vidéo de secours, 25 questions probables du jury avec réponses types, répartition de la parole entre nous deux.

## Éléments transversaux obligatoires

- **Calendrier semaine par semaine** adapté à mon temps disponible, avec jalons et marges de sécurité.
- **Arborescence complète du dépôt GitHub** avec le rôle de chaque dossier.
- **Tableau de risques global** (probabilité, impact, parade, plan B).
- **Matrice de priorités** : obligatoire / important / bonus ; ce qu'on coupe en premier si on prend du retard.
- **Journal de décisions** (format ADR court) : chaque choix technique avec alternatives et compromis.
- **Glossaire** et explication de chaque concept avancé en termes simples.
- **Checklist finale de qualité** avant le rendu.

# EXIGENCES DE QUALITÉ

- Rien d'inventé : pas d'URL, de chiffre ou de signe ASL non vérifié. Marque "à vérifier" quand tu doutes.
- Les descriptions de signes viennent de sources validées et d'un relecteur humain, jamais de ta mémoire.
- Respecte le vocabulaire : on "signe", la langue des signes est une langue à part entière.
- Rappelle les limites : pas de non-manuel, pas de traduction de phrases, pas de remplacement d'un enseignant.
- Reste cohérent avec le PDF ; si tu proposes d'y déroger (périmètre, architecture, choix de données), explique pourquoi avec tes sources.
- Si une partie du PDF te semble faible ou risquée (ex. dépendance à WLASL, nombre de signeurs, iOS/WebXR, utilité réelle du RAG vectoriel), dis-le franchement et propose une alternative.

# STYLE

Français clair et pédagogique, très organisé : titres, tableaux, checklists, blocs de code commentés. Pas de jargon sans définition. Détail maximal : deux étudiants doivent pouvoir exécuter le plan sans deviner.

# PROTOCOLE D'INTERACTION

La réponse totale est très longue. Procède dans cet ordre, UNE partie par réponse :

1. Étape 0 (recherche + synthèse + registre de sources) puis STOP.
2. Vue d'ensemble : décisions techniques finales, schéma des phases et dépendances, calendrier, arborescence du dépôt, tableau de risques. Puis STOP.
3. Phase 0, puis STOP. Ensuite une phase par réponse.
   À chaque STOP, demande-moi : "Résultats de la vérification ? Phase suivante ?". Quand je te donne mes résultats (captures, métriques, erreurs), analyse-les honnêtement : valide le passage, ou diagnostique le problème et propose des corrections. Ne passe jamais à la phase suivante si un critère de passage n'est pas atteint.
