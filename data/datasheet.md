# Fiche Technique du Jeu de Données (Datasheet for Dataset)
*Conforme aux recommandations de Gebru et al. (2021) pour la transparence en IA.*

---

## 1. Motivation
- **Pourquoi ce jeu de données a-t-il été créé ?**  
  Le benchmark public d'alphabet ASL (Kaggle `grassknoted`) souffre d'un biais majeur de signeur unique sur fond artificiel, tandis que les benchmarks de compétition (Google `asl-signs`) ne couvrent que des mots isolés sans l'alphabet manuel. Pour tester rigoureusement la généralisation à de nouvelles personnes (hypothèse H1), une collecte interne multi-signeurs avec consentement explicite est indispensable.
- **Qui l'a créé ?**  
  Le binôme d'étudiants du Master Intelligence Artificielle (SignCoach MR).

---

## 2. Composition
- **Quels types d'instances composent le dataset ?**  
  Des vecteurs numériques de 42 coordonnées flottantes ($21 \text{ repères} \times (x, y)$), normalisées relativement au poignet et bornées dans $[-1.0, 1.0]$.
- **Combien d'instances au total ?**  
  - Objectif : 24 classes (A à Y, excluant J et Z dynamiques).
  - Au minimum 30 échantillons par classe par signeur.
  - Multi-signeurs : 5 à 10 signeurs distincts (soit $\ge 3 600$ instances au total).
- **Y a-t-il des données sensibles ou des images brutes ?**  
  **Non.** Aucune vidéo ni image RGB n'est conservée. Seuls les points articulaires anonymisés sont stockés.

---

## 3. Processus de Collecte
- **Comment les données ont-elles été acquises ?**  
  Via la vue de collecte de l'application (`CollectorView.jsx`, menu « ⋯ » → Collecteur), exécutée sur smartphone avec caméra frontale, utilisant l'API `@mediapipe/tasks-vision`.
- **Mécanisme de consentement :**  
  Chaque participant a pris connaissance du formulaire de consentement éclairé (`docs/consent_form_template.md`) avant sa session.
- **Variabilité environnementale :**  
  3 conditions d'éclairage répertoriées (`normal`, `low`, `bright`), 2 latéralités (`right`, `left`), et au moins 2 modèles de smartphones différents.

---

## 4. Prétraitement et Nettoyage
- **Translation :** Centrage au repère du poignet : $x'_i = x_i - x_0$, $y'_i = y_i - y_0$.
- **Mise à l'échelle :** Division par la valeur absolue maximale : $x''_i = x'_i / \max(|x'|, |y'|)$.
- **Filtrage qualité :** Rejet automatique des frames où aucun repère n'atteint un seuil de présence de $0.5$.

---

## 5. Utilisations Recommandées et Interdites
- **Recommandé :** Entraînement et évaluation de modèles de classification de la forme de la main (MLP, k-NN) pour l'apprentissage de l'alphabet dactylologique ASL.
- **Interdit :** Tentative de réidentification biométrique des personnes, usage commercial, prétention de traduction continue ou médicale.
