/**
 * SignCoach MR — Spécifications Déclaratives des Signes ASL (5 Paramètres Phonologiques)
 * Référence : Stokoe System & Dictionnaires ASL formels (ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars / Handspeak).
 * 
 * Paramètres phonologiques normalisés :
 * 1. Handshape (Configuration des doigts avec tolérance angulaire et états étendus/pliés)
 * 2. Location (Zone anatomique relative au corps : chin, forehead, chest, neutral_space)
 * 3. Palm Orientation (Orientation de la normale de paume par rapport au corps/caméra)
 * 4. Movement (Automate de trajectoire : double tapotement, cercle, élévation, hochement)
 * 5. Two-Hands Coordination (Relations bi-manuelles : stacked, touching, crossed, unimanual)
 */

export const SIGN_SPECIFICATIONS = {
  // =========================================================================
  // 1. WATER (Eau) — 1 main, forme W, 2 tapotements légers sur le menton
  // Source : Handspeak & Lifeprint (Dr. Bill Vicars, ASL University)
  // =========================================================================
  'WATER': {
    id: 'WATER',
    label: 'WATER (Eau)',
    type: 'word',
    twoHands: {
      required: false,
      relation: 'unimanual'
    },
    handshape: {
      baseShape: 'W',
      expectedFingers: {
        thumb: 'across_palm', // Le pouce est replié sur la paume ou tient l'auriculaire
        index: 'extended',
        middle: 'extended',
        ring: 'extended',
        pinky: 'folded'       // L'auriculaire DOIT être plié (distinction stricte avec main B / 5)
      },
      minSpreadRatio: 0.85
    },
    location: {
      targetAnchor: 'chin',       // Menton
      maxDistanceBodyScale: 0.45  // Distance normalisée par la distance oeil-menton ou inter-oculaire
    },
    palmOrientation: {
      target: 'palm_left',        // Paume orientée latéralement (vers la gauche pour main droite)
      toleranceDegrees: 55
    },
    movement: {
      type: 'double_tap',
      targetAnchor: 'chin',
      requiredTaps: 2,
      maxIntervalMs: 1400,
      contactThresholdBodyScale: 0.32
    },
    tutorTips: {
      handshape: "Dressez uniquement 3 doigts (Index, Majeur, Annulaire) en W. Repliez bien l'auriculaire.",
      location: "Approchez le côté de votre index contre votre menton.",
      movement: "Tapotez doucement le menton à deux reprises.",
      success: "Parfait ! Signe WATER exécuté avec la forme W et les 2 tapotements conformes au menton."
    },
    sources: "ASL-LEX 2.0 (ID: 2542), Lifeprint / Dr. Bill Vicars ('WATER Sign')"
  },

  // =========================================================================
  // 2. HELP (Aider / À l'aide) — 2 mains asymétriques : poing A posé sur paume B
  // Source : Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'HELP': {
    id: 'HELP',
    label: 'HELP (Aider)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'stacked',        // Main dominante posée directement SUR la main non-dominante
      maxInterHandDistanceBodyScale: 0.35, // Distance maximale entre le poing et la paume de soutien
      verticalOrder: 'active_above_support' // Le poing A est au-dessus de la paume B
    },
    handshape: {
      dominant: {
        baseShape: 'A',
        expectedFingers: {
          thumb: 'extended',      // Pouce dressé vers le haut (pouce levé)
          index: 'folded',
          middle: 'folded',
          ring: 'folded',
          pinky: 'folded'
        }
      },
      nonDominant: {
        baseShape: 'B',
        expectedFingers: {
          thumb: 'folded',
          index: 'extended',
          middle: 'extended',
          ring: 'extended',
          pinky: 'extended'
        }
      }
    },
    location: {
      targetAnchor: 'sternum',    // Devant le torse / poitrine
      maxDistanceBodyScale: 0.85
    },
    palmOrientation: {
      dominant: 'palm_left',      // Paume du poing tournée vers la gauche
      nonDominant: 'palm_upward'  // Paume de soutien tournée vers le haut (plateau)
    },
    movement: {
      type: 'upward_elevation',   // Élévation conjointe vers le haut
      minElevationDelta: 0.08,
      maxIntervalMs: 1600
    },
    tutorTips: {
      twoHands: "Placez votre main non dominante à plat en dessous et posez votre poing fermé dessus.",
      dominant: "Formez un poing compact avec le pouce dressé vers le haut (forme A).",
      support: "Gardez votre main de soutien bien plate, paume tournée vers le ciel.",
      movement: "Soulevez les deux mains ensemble vers le haut.",
      success: "Excellent ! Le poing A sur la main de soutien avec élévation est validé pour HELP."
    },
    sources: "ASL-LEX 2.0 (ID: 1109), Lifeprint ('HELP Sign')"
  },

  // =========================================================================
  // 3. THANK YOU (Merci) — 1 main B au menton puis s'éloignant vers l'avant
  // Source : Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'THANK_YOU': {
    id: 'THANK_YOU',
    label: 'THANK YOU (Merci)',
    type: 'word',
    twoHands: {
      required: false,
      relation: 'unimanual'
    },
    handshape: {
      baseShape: 'B',
      expectedFingers: {
        thumb: 'across_palm',
        index: 'extended',
        middle: 'extended',
        ring: 'extended',
        pinky: 'extended'
      }
    },
    location: {
      startAnchor: 'chin',        // Départ impératif aux lèvres / menton (pas front -> HELLO, pas poitrine -> PLEASE)
      maxStartDistanceBodyScale: 0.35,
      minHeightAboveChest: 0.15
    },
    palmOrientation: {
      start: 'palm_inward',       // Paume/doigts tournés vers le menton au départ
      end: 'palm_upward_forward'  // S'ouvre vers l'avant
    },
    movement: {
      type: 'forward_downward_arc',
      minDisplacementBodyScale: 0.22,
      direction: 'forward',
      maxIntervalMs: 1500
    },
    tutorTips: {
      location: "Placez le bout de vos 4 doigts joints directement contre vos lèvres ou votre menton.",
      handshape: "Gardez la main plate, 4 doigts bien serrés.",
      movement: "Avancez la main vers l'interlocuteur dans un mouvement fluide de remerciement.",
      contrast: "Attention : au front, c'est HELLO ; sur la poitrine, c'est PLEASE.",
      success: "Parfait ! Le geste de remerciement depuis le menton vers l'avant est validé pour THANK YOU."
    },
    sources: "ASL-LEX 2.0 (ID: 2320), Lifeprint ('THANK YOU Sign')"
  },

  // =========================================================================
  // 4. HELLO (Bonjour / Salut) — 1 main B à la tempe/front puis s'éloignant
  // Source : Lifeprint / Handspeak
  // =========================================================================
  'HELLO': {
    id: 'HELLO',
    label: 'HELLO (Bonjour)',
    type: 'word',
    twoHands: {
      required: false,
      relation: 'unimanual'
    },
    handshape: {
      baseShape: 'B',
      expectedFingers: {
        thumb: 'across_palm',
        index: 'extended',
        middle: 'extended',
        ring: 'extended',
        pinky: 'extended'
      }
    },
    location: {
      startAnchor: 'forehead',    // Doit être au niveau du front ou de la tempe
      maxStartDistanceBodyScale: 0.45,
      mustBeAboveEyes: true
    },
    palmOrientation: {
      target: 'palm_outward_forward'
    },
    movement: {
      type: 'salute_outward',
      minDisplacementBodyScale: 0.18,
      direction: 'outward_right',
      maxIntervalMs: 1400
    },
    tutorTips: {
      location: "Montez le bout de vos doigts au niveau de votre front ou tempe.",
      handshape: "Tendez les 4 doigts serrés (forme B).",
      movement: "Faites un salut militaire poli en écartant légèrement la main vers l'extérieur.",
      contrast: "Attention : si la main part du menton, c'est THANK YOU.",
      success: "Bravo ! Le salut poli au front est validé pour HELLO."
    },
    sources: "Lifeprint ('HELLO Sign'), Handspeak ASL Dictionary"
  },

  // =========================================================================
  // 5. PLEASE (S'il vous plaît) — 1 main plate B en cercles sur la poitrine
  // Source : Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'PLEASE': {
    id: 'PLEASE',
    label: 'PLEASE (S\'il vous plaît)',
    type: 'word',
    twoHands: {
      required: false,
      relation: 'unimanual'
    },
    handshape: {
      baseShape: 'B',             // Main plate ouverte (distinction avec poing fermé A de SORRY)
      expectedFingers: {
        thumb: 'across_palm',
        index: 'extended',
        middle: 'extended',
        ring: 'extended',
        pinky: 'extended'
      }
    },
    location: {
      targetAnchor: 'chest',      // Poitrine / sternum
      maxDistanceBodyScale: 0.40,
      mustBeBelowChin: true
    },
    palmOrientation: {
      target: 'palm_inward'       // Paume à plat tournée vers la poitrine
    },
    movement: {
      type: 'circular_motion',
      minCircularity: 0.40,
      minRadiusBodyScale: 0.08,
      maxIntervalMs: 2000
    },
    tutorTips: {
      location: "Posez votre paume à plat sur votre poitrine (sous le menton).",
      handshape: "Ouvrez bien votre main à plat (forme B). La main fermée en poing correspond à SORRY.",
      movement: "Décrivez des cercles calmes dans le sens horaire sur votre poitrine.",
      success: "Excellent ! La paume plate décrivant des cercles sur la poitrine est validée pour PLEASE."
    },
    sources: "ASL-LEX 2.0 (ID: 1812), Lifeprint ('PLEASE Sign')"
  },

  // =========================================================================
  // 6. SORRY (Désolé) — 1 main poing A/S en cercles sur la poitrine
  // Source : Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'SORRY': {
    id: 'SORRY',
    label: 'SORRY (Désolé)',
    type: 'word',
    twoHands: {
      required: false,
      relation: 'unimanual'
    },
    handshape: {
      baseShape: 'A',             // Poing fermé A avec le pouce replié ou dressé (distinction avec main plate de PLEASE)
      expectedFingers: {
        thumb: 'extended_or_across',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: {
      targetAnchor: 'chest',      // Poitrine
      maxDistanceBodyScale: 0.40,
      mustBeBelowChin: true
    },
    palmOrientation: {
      target: 'palm_inward'
    },
    movement: {
      type: 'circular_motion',
      minCircularity: 0.40,
      minRadiusBodyScale: 0.07,
      maxIntervalMs: 2000
    },
    tutorTips: {
      location: "Placez votre main au centre de votre poitrine.",
      handshape: "Fermez la main en poing (forme A). La main plate ouverte correspond à PLEASE.",
      movement: "Frottez doucement la poitrine en mouvements circulaires.",
      success: "Bravo ! Le poing fermé décrivant des cercles sur la poitrine est validé pour SORRY."
    },
    sources: "ASL-LEX 2.0 (ID: 2154), Lifeprint ('SORRY Sign')"
  },

  // =========================================================================
  // 7. NAME (Nom / S'appeler) — 2 mains en forme H se croisant en tapotant 2 fois
  // Source : Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'NAME': {
    id: 'NAME',
    label: 'NAME (Nom)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'crossed',        // Index et majeur des 2 mains se croisent en X
      maxInterHandDistanceBodyScale: 0.30
    },
    handshape: {
      dominant: {
        baseShape: 'H',
        expectedFingers: {
          thumb: 'folded',
          index: 'extended',
          middle: 'extended',
          ring: 'folded',
          pinky: 'folded'
        }
      },
      nonDominant: {
        baseShape: 'H',
        expectedFingers: {
          thumb: 'folded',
          index: 'extended',
          middle: 'extended',
          ring: 'folded',
          pinky: 'folded'
        }
      }
    },
    location: {
      targetAnchor: 'neutral_space',
      maxDistanceBodyScale: 0.70
    },
    palmOrientation: {
      target: 'palm_inward_side'
    },
    movement: {
      type: 'double_tap_cross',   // Tapotement croisé répété deux fois
      requiredTaps: 2,
      maxIntervalMs: 1500
    },
    tutorTips: {
      twoHands: "Ce signe requiert impérativement vos deux mains en forme H (Index et Majeur tendus collés).",
      handshape: "Tendez uniquement l'index et le majeur serrés, les autres doigts repliés.",
      movement: "Tapotez l'index et le majeur de votre main dominante deux fois en croix sur ceux de l'autre main.",
      success: "Superbe ! Vos deux mains en H tapotant en croix à 2 reprises sont validées pour NAME."
    },
    sources: "ASL-LEX 2.0 (ID: 1598), Lifeprint ('NAME Sign')"
  },

  // =========================================================================
  // 8. YES (Oui) — 1 main poing S devant le corps avec hochement de poignet
  // Source : Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'YES': {
    id: 'YES',
    label: 'YES (Oui)',
    type: 'word',
    twoHands: {
      required: false,
      relation: 'unimanual'
    },
    handshape: {
      baseShape: 'S',             // Poing fermé S
      expectedFingers: {
        thumb: 'across_fingers',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: {
      targetAnchor: 'neutral_space',
      maxDistanceBodyScale: 0.75
    },
    palmOrientation: {
      target: 'palm_forward'
    },
    movement: {
      type: 'wrist_nod',          // Hochement de haut en bas du poing
      requiredNods: 2,
      minNodAmplitude: 0.06,
      maxIntervalMs: 1600
    },
    tutorTips: {
      handshape: "Fermez complètement la main en poing (forme S).",
      location: "Placez votre poing devant vous à hauteur de poitrine.",
      movement: "Hochez le poignet de haut en bas deux fois, comme une tête qui dit oui.",
      success: "Parfait ! Le poing S avec hochement vertical du poignet est validé pour YES."
    },
    sources: "ASL-LEX 2.0 (ID: 2603), Lifeprint ('YES Sign')"
  }
};
