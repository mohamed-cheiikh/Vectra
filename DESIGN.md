---
version: alpha
name: signcoach-mr
description: Système de design spatial et réaliste pour l'assistant d'apprentissage ASL en réalité mixte SignCoach MR.
colors:
  background-primary: "#06080f"
  background-surface: "#0d1322"
  background-elevated: "#151e34"
  foreground-primary: "#f8fafc"
  foreground-secondary: "#94a3b8"
  foreground-tertiary: "#64748b"
  primary: "#00f0ff"
  primary-muted: "#0284c7"
  accent-success: "#10e599"
  accent-warning: "#f59e0b"
  accent-danger: "#ff4d6d"
  border-subtle: "rgba(255, 255, 255, 0.08)"
  border-active: "rgba(0, 240, 255, 0.45)"
typography:
  sans:
    fontFamily: Outfit, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif
  mono:
    fontFamily: "JetBrains Mono", monospace
  display:
    fontFamily: Outfit, sans-serif
    fontSize: clamp(2rem, 1.6rem + 2vw, 3.4rem)
    lineHeight: 1.08
    fontWeight: 800
    letterSpacing: -0.03em
rounded:
  base: 12px
  hud: 16px
  card: 22px
  pill: 9999px
spacing:
  xs: 8px
  sm: 12px
  md: 20px
  lg: 32px
  xl: 48px
---

## Overview
SignCoach MR fusionne la vision par ordinateur en temps réel (MediaPipe), la superposition spatiale Three.js et la pédagogie guidée par IA. Le langage visuel puise dans l'esthétique minimaliste spatiale (visionOS, Linear, Butter.video) tout en conservant une lisibilité absolue pour les débutants et une stricte accessibilité pour le daltonisme.

## Colors
- **Fond Spatial Obscur (`#06080f`)** : Assure un contraste maximal avec les landmarks colorés et la vidéo de la caméra.
- **Cyan Spatial (`#00f0ff`)** : Accompagne le tracking actif, la main fantôme et les états interactifs primaires.
- **Vert Bio-Validé (`#10e599`)** : Confirmation sans ambiguïté des poses exactes avec luminance forte.
- **Bordures Subtiles en Verre (`border-subtle`)** : Délimitent sans saturer visuellement l'écran.

## Typography
- `Outfit` comme police géométrique pour l'affichage, les en-têtes et les cartes, offrant une présence technologique chaleureuse.
- `JetBrains Mono` réservée à la télémétrie (FPS, coordonnées de repères, confiance, temps de calcul en ms).
- Utilisation de `text-balance` sur les titres et `text-pretty` sur les conseils du tuteur pour un rythme de lecture fluide.

## Layout
- Grille fluide avec marges généreuses s'adaptant de 360px (smartphone vertical en main) jusqu'au moniteur 4K ultrawide.
- Scène centrale immersive (Viewport MR) encadrée par un HUD spatial à profondeur optique.
- Navigation par pilule flottante avec indicateur fluide de sélection active.

## Elevation & Depth
- Cartes en verre dépoli avec `backdrop-filter: blur(16px)` et bordures luminescentes de 1px.
- Effets d'éclairage réactifs au pointeur (micro-lueur radiale suivant la souris sur desktop).
- Ombres douces multicouches pour dissocier le flux vidéo réel des calques virtuels d'interface.

## Shapes
- Angles biseautés et courbures douces (`rounded.hud` = 16px, `rounded.card` = 22px) évitant l'effet rectangulaire rigide.
- Puces d'état en pilule (`rounded.pill`) pour les métriques de reconnaissance et badges linguistiques.

## Components
- **Spatial Navbar** : Sélecteur de mode tactile avec micro-animations de glissement.
- **Camera Stage MR** : Rendu vidéo optimisé avec guide de positionnement de la main et overlay 3D Three.js.
- **Universal Finger Status (Daltonisme)** : Chaque doigt est associé à la fois à une forme géométrique universelle (cercle, triangle, losange, carré, hexagone) et à une validation textuelle, interdisant la couleur comme seul canal d'information.
- **3D Study Viewer** : Visualiseur de main PBR avec rotation 360°, animations de signes ASL et presets d'angles (Face, Profil, Dessus).
- **Adaptive Tutor Card** : Retours bienveillants du LLM en temps réel dans un encadré typographique épuré.

## Do's and Don'ts
- **DO** : Animer uniquement sur `transform` et `opacity` à 60 fps pour préserver les performances de MediaPipe sur mobile.
- **DO** : Respecter `prefers-reduced-motion` en désactivant le lissage inertiel et les particules.
- **DO** : Fournir une alternative textuelle et géométrique claire pour tout indicateur de correspondance gestuelle.
- **DON'T** : Ne jamais utiliser de dégradés multicolores saturés ou de text-shadows flous qui polluent la vue de la caméra.
- **DON'T** : Ne jamais bloquer l'interaction utilisateur lors du chargement des modèles 3D ou du HandLandmarker.
