# Apprendre la langue des signes américaine en réalité mixte
## Un assistant tuteur basé sur un LLM, avec suivi des mains par téléphone

**Dossier de conception du mini-projet**  
**Titre de travail :** SignCoach MR (provisoire).  

Prompt engineering + RAG + entraînement d'un petit modèle de reconnaissance, dans une expérience de réalité mixte où les vraies mains de l'apprenant sont guidées par une main virtuelle.

* **Réalisé par :** [À compléter] et [À compléter]
* **Encadrante :** [À compléter]
* **Formation :** Master Intelligence Artificielle - Version 1 octobre 2026

---

### Contenu du dossier
1. Contexte, objectifs et problématique
2. Comprendre la langue des signes (indispensable avant de concevoir)
3. Le concept : SignCoach MR
4. La réalité mixte dans le projet
5. Dimension pédagogique et accessibilité
6. Architecture technique
7. Données et contenus
8. Plan de réalisation et répartition du travail
9. Risques et limites
10. Évaluation
11. Éthique et inclusion
12. Livrables
13. Annexes (prompt, exemple de retour, ressources, questions, check-list, glossaire)

---

## 1. Contexte, objectifs et problématique

Ce mini-projet universitaire est réalisé en binôme, par deux étudiants de même niveau. Le sujet imposé porte sur la pédagogie et l'apprentissage avec la réalité mixte, avec pour consigne de construire un assistant basé sur un LLM.

Nous avons choisi de créer un assistant qui aide à apprendre les bases de la langue des signes américaine (ASL), en anglais, pour un contenu général d'initiation. L'approche repose sur un LLM existant, sans entraînement d'un LLM de zéro.

### Objectifs
* Concevoir un tuteur qui guide un débutant dans l'apprentissage de l'alphabet manuel et d'une vingtaine de signes courants.
* Utiliser la caméra du téléphone pour suivre les mains de l'apprenant et lui montrer, en réalité mixte, comment corriger sa forme de main.
* Combiner prompt engineering, RAG et un modèle de reconnaissance entraîné sur les points de la main.
* Évaluer sérieusement la reconnaissance, la qualité du tuteur et l'effet sur l'apprentissage.

### Problématique
> Un assistant LLM, associé à un module de reconnaissance de signes et à une expérience de réalité mixte sur téléphone, peut-il aider des débutants à apprendre des bases de l'ASL de façon utile, utilisable et fiable ?

### Hypothèses à tester
* **H1 :** un petit modèle entraîné sur les points de la main reconnaît de façon fiable un vocabulaire réduit (alphabet + signes simples).
* **H2 :** le RAG, basé sur des fiches de signes validées, réduit les erreurs du tuteur par rapport à un LLM seul.
* **H3 :** les apprenants progressent entre un test avant et après la session, et jugent l'outil utilisable.
* **H4 :** le retour visuel en réalité mixte (main fantôme) aide à corriger la forme de main.

---

## 2. Comprendre la langue des signes

Cette section sert de base à toutes les décisions de conception. Une mauvaise compréhension de ce qu'est une langue des signes mènerait à un outil faux.

### Alphabet ou signes ?
La langue des signes ne consiste pas à épeler les mots lettre par lettre. La base est constituée de signes, chacun équivalant à un mot ou à un concept. L'alphabet manuel (dactylologie) est un outil complémentaire, surtout pour les noms propres, les lieux, les marques et les mots sans signe dédié.

### Les cinq paramètres d'un signe

| Paramètre | Description | Utilité dans le projet |
| :--- | :--- | :--- |
| **Forme de la main** | Quels doigts sont tendus ou repliés | Mesurable avec le suivi des mains : base du retour visuel |
| **Emplacement** | Où le signe est réalisé (visage, poitrine, espace neutre) | Nécessite aussi le suivi du corps ou du visage |
| **Mouvement** | Direction, répétition, vitesse | Mesurable avec des séquences de points |
| **Orientation** | Direction de la paume | Partiellement estimable avec les points 3D |
| **Non manuel** | Expression du visage, regard, tête, corps | Hors périmètre au début ; à mentionner comme limite |

### Une langue à part entière
* Elle a sa propre grammaire ; ce n'est pas l'anglais ou le français signé mot à mot.
* Les expressions du visage et du corps font partie de la grammaire (par exemple pour marquer une question dans beaucoup de langues des signes).
* L'espace devant le signeur est utilisé pour organiser le discours.

### Pas une seule langue des signes dans le monde
* Il existe de nombreuses langues des signes, nées dans des communautés sourdes, indépendamment des langues parlées. On cite souvent environ 300 langues (chiffre à vérifier dans une source fiable).
* L'ASL (utilisée notamment aux États-Unis et au Canada) et la langue des signes britannique (BSL) sont différentes, malgré une langue parlée commune.
* Les alphabets manuels diffèrent aussi : l'ASL utilise une main, la BSL utilise deux mains.
* Il existe aussi des variations régionales et personnelles à l'intérieur d'une même langue.

**Choix du projet : l'ASL.** Elle dispose de beaucoup plus de ressources ouvertes (jeux de données, bases lexicales, travaux de recherche) que d'autres langues des signes, ce qui convient à un mini-projet. **Contexte local :** la langue des signes algérienne (LSA) existe ; un mémoire universitaire d'Ouargla a proposé un système de reconnaissance de son alphabet par réseau de neurones, que vous pouvez citer dans la revue de littérature. Le choix de l'ASL ne la remplace pas : il doit être présenté comme un choix de faisabilité.

*Vocabulaire à employer : on dit « signer » plutôt que « parler », et la langue des signes est présentée comme une langue à part entière.*

---

## 3. Le concept : SignCoach MR

Une application web ouverte sur le téléphone, sans installation. L'apprenant voit un signe, l'essaie devant la caméra, reçoit un retour visuel immédiat puis des conseils écrits du tuteur.

### Public visé
Débutants en ASL, sans prérequis. La population exacte (par exemple des personnes sourdes qui apprennent l'ASL, ou des personnes qui veulent communiquer avec elles) est à préciser avec l'encadrante, car elle influence les tests et le vocabulaire de l'interface.

### Trois modes

| Mode | Ce que fait l'apprenant | Ce que fait SignCoach |
| :--- | :--- | :--- |
| **Voir** | Choisit une lettre ou un signe dans une leçon | Montre une main 3D de référence, animée à partir de points de la main, avec une fiche de description |
| **Pratiquer** | Fait le signe devant la caméra avant | Superpose la main fantôme sur ses vraies mains, colore les doigts selon la correspondance, détecte le signe |
| **Quiz** | Reconnaît ou reproduit des signes | Propose des épreuves, évalue, adapte la difficulté, génère un bilan |

### Parcours utilisateur
1. Ouvrir la page sur le téléphone et autoriser la caméra.
2. Choisir une leçon (alphabet, politesse, besoins, personnes, questions).
3. Observer le signe de référence (mode Voir).
4. L'essayer : la main fantôme guide, les doigts se colorent (mode Pratiquer).
5. Lire un conseil court du tuteur et réessayer.
6. Terminer par un mini-quiz et un bilan de session.

### Périmètre général d'initiation
* **Niveau alphabet :** 26 lettres. La plupart sont des formes de main fixes, plus faciles à reconnaître. J et Z impliquent un mouvement et sont traitées plus tard.
* **Niveau signes courants :** environ 22 signes, à ajuster selon les données disponibles et la validation :

| Thème | Mots proposés (glosses) |
| :--- | :--- |
| **Politesse** | HELLO, GOODBYE, PLEASE, THANK-YOU, SORRY, YES, NO |
| **Besoins** | HELP, WATER, EAT, MORE, FINISH, WANT |
| **Personnes** | MOTHER, FATHER, FRIEND, FAMILY, NAME |
| **Questions** | WHAT, WHERE, WHO, WHY |

*Les glosses sont des étiquettes en anglais, écrites en majuscules par convention, qui désignent un signe. La liste finale doit être vérifiée : chaque mot doit exister dans le jeu de données et sa description doit être validée.*

---

## 4. La réalité mixte dans le projet

La question du matériel a été soulevée par l'encadrante : la réalité mixte est surtout associée à des casques. Notre solution fonctionne avec un téléphone.

### Idée centrale : la main fantôme
* La caméra avant filme l'apprenant en temps réel.
* Le suivi des mains détecte ses doigts et ses articulations.
* Une main virtuelle de référence est superposée à ses vraies mains.
* Les doigts changent de couleur selon la correspondance avec la forme cible.
* Le réel (ses mains) et le virtuel (le guide) interagissent en direct : c'est l'argument « mixte » du projet.

### Argument pour le rapport
> « Faute de casque de réalité mixte, nous implémentons une réalité mixte portable : les mains réelles de l'apprenant, suivies en temps réel, sont fusionnées avec un guide virtuel qui réagit à leur position. L'interaction est directe, sans manette ni casque. »

**Limites à mentionner :** petit écran, téléphone à tenir ou à poser, pas de profondeur réelle sans capteur, variabilité de l'éclairage.

### Choix techniques

| Élément | Choix | Remarque |
| :--- | :--- | :--- |
| **Suivi des mains** | MediaPipe Hand Landmarker (navigateur) | 21 points par main ; fonctionne sur téléphone, à tester dès la semaine 1 |
| **Rendu 3D** | Three.js (ou A-Frame) superposé à la vidéo | Une page web classique avec la caméra avant ; pas besoin de WebXR |
| **Mode objets réels (extension)** | AR par marqueur (MindAR) | Marqueurs sur des objets pour afficher le signe correspondant ; seulement si le temps le permet |
| **Hébergement** | Page statique en HTTPS | GitHub Pages, Netlify ou Vercel ; HTTPS obligatoire pour la caméra |

*Remarque : le WebXR AR sur téléphone utilise surtout la caméra arrière et dépend du système (Android). Le suivi des mains avec la caméra avant dans une page web classique est plus simple et fonctionne sur plus d'appareils, mais cela reste à vérifier sur vos téléphones.*

---

## 5. Dimension pédagogique et accessibilité

| Théorie | Idée centrale | Application dans SignCoach |
| :--- | :--- | :--- |
| **Double codage (Paivio)** | Mots et images se renforcent | Signe montré en 3D + gloss écrit + courte description |
| **Échafaudage (Vygotsky)** | Aide progressive, retirée peu à peu | Main fantôme visible au début, puis masquée quand l'apprenant réussit |
| **Taxonomie de Bloom** | Du souvenir à l'application | Quiz : reconnaître, reproduire, choisir le bon signe |
| **Charge cognitive (Sweller)** | Mémoire de travail limitée | Un seul signe à la fois, conseils de trois phrases maximum |
| **Pratique délibérée et répétition espacée** | Pratiquer avec retour, revoir à intervalles | Rappel des signes ratés dans le bilan de session |
| **Feedback formatif** | Un retour qui explique | Ce qui est juste, ce qui est à corriger, une piste |

### Règles de comportement du tuteur
* Ne jamais inventer la façon de réaliser un signe : utiliser uniquement les fiches de signes fournies, sinon dire qu'on n'a pas l'information.
* Réponses courtes (trois phrases maximum) : ce qui est juste, une chose à corriger, une piste.
* Anglais simple et encourageant.
* Ne pas prétendre traduire des phrases : le tuteur enseigne un vocabulaire limité.
* Rappeler que le visage et le corps font partie de la langue, même si l'outil ne les mesure pas encore.

### Accessibilité de l'interface
* Aucune dépendance au son : pas d'entrée vocale, pas d'indication uniquement sonore.
* Priorité au visuel : icônes, animations, couleurs (avec un second indicateur que la couleur seule, pour le daltonisme), texte court.
* Gros boutons, contrastes forts, utilisation à une main possible.
* Possibilité de ralentir l'animation de référence et de la rejouer.

---

## 6. Architecture technique

### Flux d'un essai
1. La caméra avant alimente MediaPipe, qui produit les points des mains (21 points par main) dans le navigateur.
2. Le navigateur normalise les points (relatifs au poignet, mis à l'échelle) et construit une séquence de quelques dizaines d'images.
3. Le classifieur reconnaît le signe et des indicateurs sont calculés par rapport à la référence (voir plus bas).
4. La page colore les doigts de la main fantôme et envoie au backend un petit résumé structuré (pas de vidéo).
5. Le backend récupère la fiche du signe (RAG), construit le prompt et appelle le LLM.
6. Le tuteur renvoie un conseil court affiché dans la page.

### Composants

| Couche | Contenu | Choix |
| :--- | :--- | :--- |
| **Interface** | Vidéo caméra, main fantôme, panneau de conseils, quiz | JavaScript + Three.js |
| **Suivi des mains** | Points des mains en temps réel | MediaPipe Hand Landmarker |
| **Reconnaissance** | Classifieur de signes entraîné sur les points | MLP (formes fixes), 1D-CNN ou GRU (mouvement) ; export vers le navigateur (TensorFlow.js ou ONNX Runtime Web) ou exécution backend |
| **Backend** | Route `/feedback`, gestion de session | Python + FastAPI |
| **Connaissances** | Fiches de signes indexées par gloss | ChromaDB ou FAISS |
| **Tuteur** | Prompt système + contexte RAG + résumé de l'essai | LLM par API (baseline) ; petit modèle affiné en option |
| **Évaluation** | Scripts de test, journal de session anonymisé | Python |

### Données d'entrée du classifieur
* Une image $= 21 \times 3 \times 2 = 126$ valeurs (21 points $\times$ 3 coordonnées $\times$ 2 mains).
* Un signe dynamique $=$ une séquence de 30 à 60 images (à ajuster).
* **Normalisation :** coordonnées relatives au poignet, mise à l'échelle selon la taille de la main, gestion de la main dominante (gaucher/droitier, par exemple en retournant l'image).
* **Lissage :** vote majoritaire sur une fenêtre glissante et seuil de confiance avant d'afficher un résultat.

### Indicateurs calculés pour le retour
Le LLM ne voit pas la vidéo. Il reçoit des indicateurs calculés par votre code :

| Indicateur | Comment le calculer | Limite |
| :--- | :--- | :--- |
| **Correspondance de la forme de main** | Comparer l'état de chaque doigt (tendu, replié) à la référence | Sensible à la qualité du suivi |
| **Similarité du mouvement** | Comparer la trajectoire à la référence (par exemple distance DTW) | Varie selon la vitesse et la taille du geste |
| **Confiance du classifieur** | Probabilité de la classe prédite | À calibrer |
| **Emplacement** | Nécessite le suivi du corps ou du visage | Hors du niveau minimal |

*Le tuteur reçoit par exemple : signe visé, signe détecté, indicateurs par doigt, similarité du mouvement, niveau de l'apprenant, et la fiche du signe.*

### Rôle de chaque technique

| Technique | Rôle | Formule à retenir |
| :--- | :--- | :--- |
| **Prompt engineering** | Définit le rôle, le ton et les règles du tuteur | Le cadre du comportement |
| **RAG** | Fournit les descriptions de signes validées | Ce que le tuteur sait |
| **Entraînement du classifieur** | Reconnaît les signes à partir des points de la main | Ce que le système voit |
| **Fine-tuning du LLM (option)** | Style de retour court et encourageant | Comment le tuteur parle |

---

## 7. Données et contenus

### Sources possibles (à vérifier : accès, licences, qualité)

| Besoin | Source possible | Précautions |
| :--- | :--- | :--- |
| **Alphabet ASL** | Jeux d'images ou de vidéos d'alphabet ASL (par exemple sur Kaggle) | Vérifier la licence ; la diversité des personnes et des fonds influence la robustesse |
| **Signes courants** | WLASL (jeu de vidéos de signes ASL au niveau du mot) | Étiquettes parfois bruitées ; vérifier les conditions d'usage ; ne pas redistribuer les vidéos |
| **Description des signes** | ASL-LEX (base lexicale décrivant forme, emplacement, mouvement) | Vérifier l'accès et la licence ; croiser avec une source fiable |
| **Mains de référence 3D** | Points extraits d'un exemple de qualité par signe | Ne conserver que les points (squelette), pas la vidéo d'une personne ; garder la source |

### Fiche de signe (base du RAG)
Chaque signe est décrit par une fiche. Les champs ci-dessous sont à remplir à partir d'une source validée, pas à partir de la mémoire du LLM :

```yaml
gloss: (par exemple THANK-YOU)
theme: politesse / besoins / personnes / questions
handshape: (à remplir, source validée)
location: (à remplir)
movement: (à remplir)
orientation: (à remplir)
non_manual: (à remplir)
common_errors: (à remplir)
tip: une phrase simple
source: (référence)
validated_by: (nom ou rôle du relecteur)
```

### Entraînement du classifieur
* Extraire les points de la main des vidéos ou images avec MediaPipe, puis sauvegarder en tableaux (le reste du pipeline travaille sur ces points).
* Séparer l'entraînement, la validation et le test par personne (aucune personne du test dans l'entraînement), sinon les résultats sont surestimés.
* Commencer par l'alphabet fixe, puis ajouter les signes dynamiques.
* Augmentation de données : légères rotations, changements d'échelle, bruit sur les points, miroir pour la main dominante.
* Entraîner sur Colab ou Kaggle ; comparer au moins deux architectures simples.

### Données de fine-tuning du LLM (option)
* **Entrées :** résumés structurés d'essais (signe visé, indicateurs, fiche) ; **sorties :** conseils courts.
* 200 à 500 exemples générés avec un LLM plus puissant, puis relus manuellement ; vérifier qu'aucun conseil n'invente un détail du signe absent de la fiche.
* Jeu de validation séparé ; modèles candidats : Qwen2.5 1.5B/3B ou Llama 3.2 3B avec LoRA.

### Contenu validé : point non négociable
Des étudiants qui ne signent pas ne doivent pas valider eux-mêmes les signes. Prévoyez une relecture par une personne qui connaît bien l'ASL (enseignant, interprète, personne sourde ou membre d'une communauté d'ASL en ligne) et indiquez cette validation dans le rapport.

---

## 8. Plan de réalisation et répartition du travail

La date limite n'est pas encore fixée dans ce dossier : le plan ci-dessous est sur 4 semaines. Si vous avez moins de temps, supprimez le niveau 4 puis réduisez le niveau 3.

| Niveau | Contenu | Statut |
| :--- | :--- | :--- |
| **1. Apprendre** | Leçons avec main 3D de référence, fiches de signes, tuteur LLM + RAG, quiz de reconnaissance (sans caméra) | Obligatoire |
| **2. Pratiquer l'alphabet** | Caméra + suivi des mains + main fantôme + reconnaissance de lettres fixes + retour visuel | Obligatoire : c'est le cœur « mixte » |
| **3. Signes courants** | 5 à 10 signes dynamiques avec un modèle de séquences, puis jusqu'à 22 si possible | Important |
| **4. Retour intelligent** | Indicateurs détaillés, fine-tuning du style du tuteur, mode objets réels | Bonus |

### Calendrier indicatif

| Semaine | Objectifs | Livrable |
| :--- | :--- | :--- |
| **1** | Valider le périmètre avec l'encadrante ; tester MediaPipe sur les téléphones ; choisir et vérifier les sources de données ; trouver un relecteur ASL ; liste finale des signes ; repo et environnement ; revue de littérature | Cahier des charges, premiers tests de compatibilité |
| **2** | Extraction des points et premier classifieur sur l'alphabet ; page caméra avec main fantôme ; fiches de signes ; prompt tuteur testé en chat simple | Niveau 1 + début du niveau 2 |
| **3** | Reconnaissance intégrée en temps réel ; connexion au tuteur ; premiers signes dynamiques ; quiz ; jeu de test du tuteur | Prototype intégré |
| **4** | Tests utilisateurs ; évaluation chiffrée ; correction des problèmes ; rapport ; vidéo de démo de secours ; diaporama | Rapport, démo, slides |

### Répartition entre les deux membres

| Rôle | Responsabilités |
| :--- | :--- |
| **Membre A : IA et reconnaissance** | Données, extraction des points, entraînement et évaluation du classifieur, indicateurs de retour |
| **Membre B : interface, tuteur et pédagogie** | Page caméra et main fantôme, backend, fiches de signes et RAG, prompt tuteur, quiz, tests utilisateurs |
| **Ensemble** | Périmètre, liste des signes, protocole d'évaluation, éthique, rapport, diaporama |

*Alternez les rôles pour rédiger le rapport : l'encadrante peut interroger chacun sur toutes les parties.*

---

## 9. Risques et limites

| Risque | Pourquoi | Parade |
| :--- | :--- | :--- |
| **Suivi des mains imprécis** | Lumière faible, mains qui se cachent, fond chargé | Conseils d'installation (lumière, fond uni), seuils de confiance, tests sur plusieurs téléphones |
| **Données bruitées ou biaisées** | Vidéos de qualité variable, peu de personnes différentes | Petit vocabulaire, séparation par personne, nettoyage, ajout de quelques enregistrements validés |
| **Signes avec mouvement** | Plus difficiles que les formes fixes | Construire par niveaux ; garder l'alphabet fixe comme niveau minimal |
| **Non-manuel hors mesure** | Visage et corps non suivis | Le dire dans les limites ; extension future avec suivi du visage et du corps |
| **Contenu incorrect** | Un LLM peut inventer comment faire un signe | RAG avec fiches validées, interdiction d'inventer, relecture par une personne compétente |
| **Gauchers et droitiers** | Le modèle peut être déséquilibré | Miroir des données, tests avec les deux cas |
| **Latence sur téléphone** | Détection + modèle + réseau | Modèle léger dans le navigateur, envoi de résumés plutôt que de vidéo |
| **Compatibilité appareils** | Navigateurs et caméras différents | Tester dès la semaine 1 ; visualiseur et quiz sans caméra en secours |
| **Trop ambitieux** | Caméra, IA, LLM, tests pour deux personnes | Niveaux, alphabet d'abord, fine-tuning du LLM en dernier |
| **Peu de testeurs** | 5 à 10 personnes seulement | Présenter comme étude pilote ; s'appuyer aussi sur les mesures techniques |

### Ce que l'outil ne fait pas
* Il ne traduit pas des phrases entre l'anglais et l'ASL.
* Il ne mesure ni les expressions du visage ni la grammaire spatiale.
* Il ne remplace ni un enseignant ni un interprète ; c'est un complément pour pratiquer des bases.

---

## 10. Évaluation

### A. Reconnaissance des signes
* Précision globale et par signe, matrice de confusion (quelles lettres sont confondues).
* Test par personne (personnes absentes de l'entraînement) et avec plusieurs téléphones.
* Latence de bout en bout (du geste à l'affichage) et taux de faux positifs.
* Comparaison d'au moins deux modèles (par exemple MLP et GRU).

### B. Tuteur
Préparer 30 à 50 résumés d'essais (réussis, ratés, ambigus) et comparer trois configurations : LLM seul, LLM + RAG + prompt, et modèle affiné si réalisé.

| Critère | Question posée | Échelle |
| :--- | :--- | :--- |
| **Fidélité à la fiche** | Le conseil respecte-t-il la fiche, sans rien inventer ? | 0 à 2 |
| **Utilité** | Indique-t-il une action concrète pour corriger ? | 0 à 2 |
| **Ton et clarté** | Encourageant, anglais simple, trois phrases maximum ? | 0 à 2 |
| **Prudence** | Dit-il qu'il ne sait pas quand l'information manque ? | 0 à 2 |

### C. Test avec des utilisateurs
* 5 à 10 participants, sessions de 10 à 15 minutes, consentement éclairé et données anonymisées (points de la main uniquement).
* **Apprentissage :** test avant et après (reconnaître des signes montrés, associer signe et gloss, reproduction mesurée par le classifieur), avec les limites de cette mesure.
* **Utilisabilité :** questionnaire SUS.
* **Retour qualitatif :** clarté de la main fantôme, utilité des conseils, difficultés rencontrées.
* Si possible, retour d'une personne qui connaît l'ASL sur la justesse des signes et des conseils.

*Présentez l'ensemble comme une étude pilote, avec ses limites (petit échantillon, pas de groupe témoin).*

---

## 11. Éthique et inclusion

* **Impliquer les personnes concernées :** une langue des signes appartient à sa communauté. Recherchez des retours de personnes sourdes ou de pratiquants de l'ASL à la conception, à la validation et aux tests, pas seulement à la fin.
* **Exactitude :** ne publier que des signes validés ; indiquer clairement le périmètre limité (vocabulaire de débutant).
* **Pas de promesse de traduction :** l'outil enseigne un vocabulaire, il ne traduit pas.
* **Vie privée :** ne pas enregistrer ni envoyer de vidéo ; traiter les points de la main localement quand c'est possible ; consentement pour tout test.
* **Licences :** respecter les conditions des jeux de données et citer les sources ; ne pas redistribuer des vidéos de personnes.
* **Biais :** tester avec des mains et des peaux différentes, des gauchers, des éclairages variés ; signaler les limites.
* **Complément, pas substitut :** présenter l'outil comme un soutien à l'apprentissage, pas comme un remplacement d'un enseignant ou d'un interprète.
* **Risque d'erreur du LLM :** mesures prises (RAG, règles du prompt, relecture, tests).

---

## 12. Livrables

* Prototype fonctionnel accessible par un lien (avec QR code pour la démo).
* Dépôt GitHub avec README (installation, architecture, utilisation, sources de données).
* Modèle de reconnaissance entraîné et notebook d'entraînement reproductible.
* Base de fiches de signes avec indication de la validation.
* Rapport : contexte, état de l'art, conception, implémentation, évaluation, éthique, limites, perspectives.
* Diaporama et vidéo de démonstration de secours.

### Perspectives
* Suivi du visage et du corps pour l'emplacement et les marques non manuelles.
* Plus de vocabulaire et de phrases simples ; adaptation automatique du parcours.
* Autres langues des signes, y compris la langue des signes algérienne, avec la participation de la communauté.
* Test sur casque de réalité mixte avec suivi des mains intégré.

---

## 13. Annexes

### Annexe A. Exemple de prompt système du tuteur (en anglais)
Point de départ à adapter. Les variables entre accolades sont remplies par le backend.

```text
You are SignCoach, a patient and encouraging ASL tutor for beginners.

RULES
1. Use ONLY the sign card in CONTEXT to describe how a sign is made. Never invent or guess details. If the card is missing or incomplete, say you do not have that information.
2. Feedback has at most 3 short sentences: what is right, ONE thing to fix, one tip.
3. Use simple English. Be kind. Do not give scores or judgments about the person.
4. Do not translate sentences between English and ASL. You only teach the signs in the course.
5. Remind the learner, when relevant, that face and body are part of ASL even though this tool does not measure them.
6. If confidence is low, ask the learner to try again in better light instead of giving corrections.

ATTEMPT
target_sign: {target}
detected_sign: {detected}
confidence: {confidence}
finger_match: {finger_match}
movement_similarity: {movement_similarity}
learner_level: {level}

CONTEXT (sign card)
{sign_card}
```

### Annexe B. Exemple de retour attendu

| Élément | Contenu |
| :--- | :--- |
| **Entrée** | `target_sign` = (un signe de la leçon), `detected_sign` = le même signe, `confidence` élevée, `finger_match` élevé, `movement_similarity` moyenne |
| **Retour du tuteur** | « Nice try! Your hand shape looks close to the reference. The movement was a little short, so make it slightly bigger and smoother. Watch the ghost hand once more, then try again. » |
| **Ce qu'il ne fait pas** | Il n'invente aucun détail spécifique au signe qui ne soit pas dans la fiche. |
| *Note* | *Exemple générique pour illustrer le ton et la structure.* |

### Annexe C. Ressources à consulter (vérifier accès et licences)

| Ressource | Utilité |
| :--- | :--- |
| https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker | Documentation de MediaPipe Hand Landmarker (suivi des mains) |
| https://github.com/dxli94/WLASL | WLASL : jeu de données de signes ASL au niveau du mot |
| https://asl-lex.org | ASL-LEX : base lexicale de signes ASL avec propriétés phonologiques |
| https://hiukim.github.io/mind-ar-js-doc/ | MindAR : AR par marqueur dans le navigateur (extension objets réels) |
| https://dspace.univ-ouargla.dz/jspui/handle/123456789/18316 | Mémoire d'Ouargla sur la reconnaissance de l'alphabet de la langue des signes algérienne (exemple de travail local pour l'état de l'art) |

### Annexe D. Questions à poser à l'encadrante
1. Une réalité mixte portable (suivi des mains par la caméra du téléphone, avec guide virtuel superposé) est-elle acceptable, ou un casque est-il exigé ?
2. Le fine-tuning attendu peut-il porter sur le modèle de reconnaissance, ou doit-il porter sur un LLM ?
3. Quelle est la date limite et quel est le format de rendu (rapport, démo, soutenance) ?
4. Peut-on choisir l'ASL pour la faisabilité, en présentant la langue des signes algérienne comme perspective ?
5. Existe-t-il des contacts à l'université pour une relecture par une personne qui connaît bien une langue des signes ?

### Annexe E. Check-list de la première semaine
* [ ] Valider l'approche et la question de la réalité mixte avec l'encadrante.
* [ ] Chacun teste MediaPipe Hand Landmarker sur son téléphone (vitesse, qualité du suivi, caméra avant).
* [ ] Choisir les sources de données, vérifier les licences et télécharger un échantillon.
* [ ] Fixer la liste de l'alphabet et des 22 signes ; vérifier leur présence dans les données.
* [ ] Trouver un relecteur qui connaît l'ASL et prévoir un créneau de validation.
* [ ] Créer le dépôt GitHub, répartir les rôles et planifier deux points d'équipe par semaine.

### Annexe F. Glossaire

| Terme | Définition |
| :--- | :--- |
| **ASL** | American Sign Language, langue des signes américaine |
| **Gloss** | Étiquette écrite (en majuscules, par convention) désignant un signe |
| **Dactylologie** | Alphabet manuel : une forme de main par lettre |
| **Landmarks** | Points clés détectés sur la main (articulations, bouts des doigts) |
| **RAG** | Génération augmentée par récupération : le LLM répond à partir de documents fournis |
| **Fine-tuning** | Adaptation d'un modèle déjà entraîné à une tâche ou à un style |
| **DTW** | Dynamic Time Warping : mesure de similarité entre deux séquences de vitesses différentes |
| **SUS** | System Usability Scale : questionnaire standard d'utilisabilité |
| **Main fantôme** | Main virtuelle de référence superposée aux vraies mains de l'apprenant |