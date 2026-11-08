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
      maxDistanceBodyScale: 0.55  // Distance normalisée élargie pour tolérer la variabilité naturelle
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
      contactThresholdBodyScale: 0.42
    },
    tutorTips: {
      handshape: "Dressez uniquement 3 doigts (Index, Majeur, Annulaire) en W. Repliez bien l'auriculaire.",
      location: "Approchez le côté de votre index contre votre menton.",
      movement: "Tapotez doucement le menton à deux reprises.",
      contrast: "Attention : même double tapotement que PLEASE mais au MENTON (non sur la poitrine).",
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
      maxDistanceBodyScale: 1.0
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
      contrast: "Attention : c'est le seul signe de base à 2 mains avec soulèvement. YES est un poing seul qui hoche.",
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
      maxStartDistanceBodyScale: 0.45,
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
      maxStartDistanceBodyScale: 0.55,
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
      maxDistanceBodyScale: 0.50,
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
      contrast: "Attention : même endroit que SORRY mais main OUVERTE plate (non en poing). WATER est au menton.",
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
      maxDistanceBodyScale: 0.50,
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
      contrast: "Attention : même endroit que PLEASE mais main FERMÉE en poing (non plate).",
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
      contrast: "Attention : seul signe à 2 mains en H — ne pas confondre avec FRIEND (doigts en crochet) ou SCHOOL (double frappe).",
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
      contrast: "Attention : HELP utilise aussi un poing mais avec 2 mains et un soulèvement vers le haut, non un hochement.",
      success: "Parfait ! Le poing S avec hochement vertical du poignet est validé pour YES."
    },
    sources: "ASL-LEX 2.0 (ID: 2603), Lifeprint ('YES Sign')"
  },

  // =========================================================================
  // I_LOVE_YOU — 1 main, ILY (pouce + index + auriculaire étendus)
  // Source : ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars
  // =========================================================================
  'I_LOVE_YOU': {
    id: 'I_LOVE_YOU',
    label: 'I LOVE YOU (Je t\'aime)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'Y',
      expectedFingers: {
        thumb: 'extended',
        index: 'extended',
        middle: 'folded',
        ring: 'folded',
        pinky: 'extended'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_forward', toleranceDegrees: 50 },
    movement: { type: 'none' },
    tutorTips: {
      handshape: "Tendez le pouce, l'index ET l'auriculaire. Les deux doigts du milieu restent fermement repliés.",
      location: "Tenez la main devant vous, paume vers votre interlocuteur.",
      contrast: "Attention : statique paume vers l'avant — différent de PLAY (forme Y avec agitation) ou LOVE (croix sur poitrine).",
      success: "Parfait ! Signe I LOVE YOU (ILY) validé avec la bonne configuration des trois doigts."
    },
    sources: "ASL-LEX 2.0, Lifeprint / Dr. Bill Vicars ('I LOVE YOU Sign')"
  },

  // =========================================================================
  // HOME — 1 main, forme O pincée, mouvement bouche → joue
  // Source : ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars
  // =========================================================================
  'HOME': {
    id: 'HOME',
    label: 'HOME (Maison)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'O',
      expectedFingers: {
        thumb: 'folded',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'chin', maxDistanceBodyScale: 0.50 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 55 },
    movement: { type: 'double_tap', targetAnchor: 'chin', requiredTaps: 2, maxIntervalMs: 1600, contactThresholdBodyScale: 0.45 },
    tutorTips: {
      handshape: "Pincez tous les bouts des doigts contre le pouce — forme O serrée.",
      location: "Approchez la main du coin de la bouche / menton.",
      movement: "Tapotez deux fois près du menton/joue.",
      contrast: "Attention : même forme O que EAT/MORE mais le mouvement part de la bouche vers la JOUE (non tapotements au menton).",
      success: "Excellent ! Signe HOME validé avec la forme O et le double tapotement au menton."
    },
    sources: "ASL-LEX 2.0, Lifeprint / Dr. Bill Vicars ('HOME Sign')"
  },

  // =========================================================================
  // FAMILY — 2 mains symétriques en F, mouvement circulaire vers l'extérieur
  // Source : ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars
  // =========================================================================
  'FAMILY': {
    id: 'FAMILY',
    label: 'FAMILY (Famille)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'symmetric',
      maxInterHandDistanceBodyScale: 0.70
    },
    handshape: {
      baseShape: 'F',
      expectedFingers: {
        thumb: 'folded',
        index: 'folded',
        middle: 'extended',
        ring: 'extended',
        pinky: 'extended'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 60 },
    movement: { type: 'circular_motion', minCircularity: 0.45, minRadius: 0.10 },
    tutorTips: {
      handshape: "Forme F : pouce et index se touchent en cercle, les 3 autres doigts sont tendus.",
      location: "Commencez les deux mains devant la poitrine, paumes se faisant face.",
      movement: "Décrivez un grand cercle vers l'extérieur avec les deux mains simultanément.",
      twoHands: "Les deux mains doivent bouger ensemble et symétriquement.",
      contrast: "Attention : deux mains F en cercle — différent de FRIEND (index X) ou MORE (deux O qui se tapotent).",
      success: "Bravo ! Signe FAMILY validé avec les deux mains en F et le mouvement circulaire."
    },
    sources: "ASL-LEX 2.0, Lifeprint / Dr. Bill Vicars ('FAMILY Sign')"
  },

  // =========================================================================
  // MORE — 2 mains symétriques en O plat, tapotements des bouts de doigts
  // Source : ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars
  // =========================================================================
  'MORE': {
    id: 'MORE',
    label: 'MORE (Plus / Encore)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'touching',
      maxInterHandDistanceBodyScale: 0.30
    },
    handshape: {
      baseShape: 'O',
      expectedFingers: {
        thumb: 'folded',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 60 },
    movement: { type: 'double_tap', requiredTaps: 2, maxIntervalMs: 1400, contactThresholdBodyScale: 0.25 },
    tutorTips: {
      handshape: "Pincez tous les bouts des doigts des deux mains (forme O plat).",
      location: "Gardez les deux mains devant la poitrine à hauteur confortable.",
      movement: "Tapotez les bouts des doigts des deux mains l'un contre l'autre deux fois.",
      twoHands: "Les deux mains doivent se rejoindre au centre.",
      contrast: "Attention : deux mains en O qui se tapotent — différent de SCHOOL (claque paume) et FRIEND (index en X).",
      success: "Parfait ! Signe MORE validé avec les deux formes O en tapotement."
    },
    sources: "ASL-LEX 2.0, Lifeprint / Dr. Bill Vicars ('MORE Sign')"
  },

  // =========================================================================
  // FRIEND — 2 mains, index en X (crochet), accrochage et échange
  // Source : ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars
  // =========================================================================
  'FRIEND': {
    id: 'FRIEND',
    label: 'FRIEND (Ami / Amie)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'touching',
      maxInterHandDistanceBodyScale: 0.35
    },
    handshape: {
      baseShape: 'X',
      expectedFingers: {
        thumb: 'folded',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 65 },
    movement: { type: 'double_tap', requiredTaps: 2, maxIntervalMs: 1800, contactThresholdBodyScale: 0.30 },
    tutorTips: {
      handshape: "Recourbez l'index de chaque main en crochet (forme X), les autres doigts repliés.",
      location: "Tenez les deux mains devant vous à hauteur de poitrine.",
      movement: "Accrochez les deux index et échangez leur position (retournez les mains).",
      twoHands: "Les deux index se croisent et s'accrochent mutuellement.",
      contrast: "Attention : deux index en crochet qui s'accrochent — différent de NAME (index+majeur en H croisés).",
      success: "Excellent ! Signe FRIEND validé avec les deux index en X s'accrochant mutuellement."
    },
    sources: "ASL-LEX 2.0, Lifeprint / Dr. Bill Vicars ('FRIEND Sign')"
  },

  // =========================================================================
  // SCHOOL — 2 mains asymétriques, main dominante claque sur paume support
  // Source : ASL-LEX 2.0 / Lifeprint Dr. Bill Vicars
  // =========================================================================
  'SCHOOL': {
    id: 'SCHOOL',
    label: 'SCHOOL (École)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'stacked',
      maxInterHandDistanceBodyScale: 0.35
    },
    handshape: {
      baseShape: 'B',
      expectedFingers: {
        thumb: 'folded',
        index: 'extended',
        middle: 'extended',
        ring: 'extended',
        pinky: 'extended'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_upward', toleranceDegrees: 60 },
    movement: { type: 'double_tap', requiredTaps: 2, maxIntervalMs: 1400, contactThresholdBodyScale: 0.35 },
    tutorTips: {
      handshape: "Les deux mains ouvertes (forme B), paume de la main support vers le haut.",
      location: "Maintenez les deux mains devant vous à hauteur de poitrine.",
      movement: "Clappez la main dominante sur la paume immobile deux fois.",
      twoHands: "La main non-dominante est le 'pupitre', la main dominante claque dessus.",
      contrast: "Attention : claque sur paume support (B) — différent de MORE (deux O se tapotent ensemble).",
      success: "Parfait ! Signe SCHOOL validé avec le double claquement sur la paume d'appui."
    },
    sources: "ASL-LEX 2.0, Lifeprint / Dr. Bill Vicars ('SCHOOL Sign')"
  },

  // =========================================================================
  // EAT (Manger) — 1 main, forme O pincée, double tapotement vers la bouche
  // Source : ASL-LEX 2.0 (ID: 0558), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'EAT': {
    id: 'EAT',
    label: 'EAT (Manger)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'O',
      expectedFingers: {
        thumb: 'folded',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'mouth', maxDistanceBodyScale: 0.45 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 55 },
    movement: {
      type: 'double_tap',
      targetAnchor: 'mouth',
      requiredTaps: 2,
      maxIntervalMs: 1400,
      contactThresholdBodyScale: 0.42
    },
    tutorTips: {
      handshape: "Regroupez les bouts de tous les doigts contre le pouce — forme O pincée comme si vous teniez de la nourriture.",
      location: "Approchez la main pincée vers votre bouche.",
      movement: "Tapotez doucement deux fois vers la bouche.",
      contrast: "Attention : forme O à la bouche comme EAT — DRINK utilise une forme C et incline comme pour boire dans un verre.",
      success: "Bravo ! Signe EAT validé avec la forme O et le double tapotement vers la bouche."
    },
    sources: "ASL-LEX 2.0 (ID: 0558), Lifeprint / Dr. Bill Vicars ('EAT Sign')"
  },

  // =========================================================================
  // DRINK (Boire) — 1 main, forme C courbée, inclinaison vers la bouche
  // Source : ASL-LEX 2.0 (ID: 0537), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'DRINK': {
    id: 'DRINK',
    label: 'DRINK (Boire)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'C',
      expectedFingers: {
        thumb: 'extended',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      },
      minSpreadRatio: 0.60
    },
    location: { targetAnchor: 'mouth', maxDistanceBodyScale: 0.55 },
    palmOrientation: { target: 'palm_left', toleranceDegrees: 60 },
    movement: {
      type: 'tilting_to_mouth',
      minTiltDegrees: 30,
      maxIntervalMs: 1600
    },
    tutorTips: {
      handshape: "Courbez tous les doigts en forme de C, comme si vous teniez un verre.",
      location: "Tenez la forme C devant votre bouche.",
      movement: "Inclinez la main vers la bouche comme si vous buviez dans un verre.",
      contrast: "Attention : même zone bouche que EAT mais forme C (non O) et inclinaison (non tapotement).",
      success: "Parfait ! Signe DRINK validé avec la forme C et l'inclinaison vers la bouche."
    },
    sources: "ASL-LEX 2.0 (ID: 0537), Lifeprint / Dr. Bill Vicars ('DRINK Sign')"
  },

  // =========================================================================
  // GOOD (Bien / Bon) — 1 main B au menton, arc vers l'avant-bas
  // Source : ASL-LEX 2.0 (ID: 0944), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'GOOD': {
    id: 'GOOD',
    label: 'GOOD (Bien)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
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
    location: { targetAnchor: 'chin', maxDistanceBodyScale: 0.50 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 50 },
    movement: {
      type: 'forward_downward_arc',
      minDisplacementBodyScale: 0.20,
      direction: 'forward',
      maxIntervalMs: 1500
    },
    tutorTips: {
      handshape: "Main plate ouverte (forme B), doigts serrés.",
      location: "Placez le bout des doigts contre le menton.",
      movement: "Avancez la main vers l'avant et légèrement vers le bas, comme pour présenter quelque chose de bien.",
      contrast: "Contrairement à THANK YOU, le mouvement finit plus bas devant vous.",
      success: "Bravo ! Signe GOOD validé avec la main plate partant du menton vers l'avant."
    },
    sources: "ASL-LEX 2.0 (ID: 0944), Lifeprint / Dr. Bill Vicars ('GOOD Sign')"
  },

  // =========================================================================
  // BAD (Mauvais) — 1 main B à la bouche, retournement vers le bas
  // Source : ASL-LEX 2.0 (ID: 0135), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'BAD': {
    id: 'BAD',
    label: 'BAD (Mauvais)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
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
    location: { targetAnchor: 'mouth', maxDistanceBodyScale: 0.50 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 55 },
    movement: {
      type: 'flip_downward',
      minFlipDegrees: 90,
      maxIntervalMs: 1400
    },
    tutorTips: {
      handshape: "Main plate (forme B), doigts serrés, paume vers vous au départ.",
      location: "Placez la main plate près de la bouche.",
      movement: "Retournez la main vers le bas d'un mouvement net — paume finit vers le bas.",
      contrast: "GOOD part du menton vers l'avant ; BAD part de la bouche et se retourne.",
      success: "Parfait ! Signe BAD validé avec le retournement de la main depuis la bouche."
    },
    sources: "ASL-LEX 2.0 (ID: 0135), Lifeprint / Dr. Bill Vicars ('BAD Sign')"
  },

  // =========================================================================
  // WORK (Travailler) — 2 mains, poings S, tapotement poignet sur poignet
  // Source : ASL-LEX 2.0 (ID: 2561), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'WORK': {
    id: 'WORK',
    label: 'WORK (Travailler)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'stacked',
      maxInterHandDistanceBodyScale: 0.40,
      verticalOrder: 'active_above_support'
    },
    handshape: {
      baseShape: 'S',
      expectedFingers: {
        thumb: 'across_fingers',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_down', toleranceDegrees: 55 },
    movement: {
      type: 'double_tap',
      requiredTaps: 2,
      maxIntervalMs: 1400,
      contactThresholdBodyScale: 0.35
    },
    tutorTips: {
      handshape: "Fermez les deux mains en poings (forme S).",
      location: "Tenez les deux poings devant vous, paume vers le bas.",
      movement: "Tapotez le poignet dominant sur le poignet non-dominant deux fois.",
      twoHands: "La main dominante tape sur le dessus du poignet de support.",
      contrast: "Attention : deux poings S, poignets qui se tapotent — différent de SCHOOL (paume B) ou MORE (doigts O).",
      success: "Excellent ! Signe WORK validé avec le double tapotement poignet sur poignet."
    },
    sources: "ASL-LEX 2.0 (ID: 2561), Lifeprint / Dr. Bill Vicars ('WORK Sign')"
  },

  // =========================================================================
  // PLAY (Jouer) — 1 main Y (pouce + auriculaire), agitation latérale
  // Source : ASL-LEX 2.0 (ID: 1830), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'PLAY': {
    id: 'PLAY',
    label: 'PLAY (Jouer)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'Y',
      expectedFingers: {
        thumb: 'extended',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'extended'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_forward', toleranceDegrees: 55 },
    movement: {
      type: 'shake_lateral',
      minShakeAmplitude: 0.06,
      requiredShakes: 2,
      maxIntervalMs: 1600
    },
    tutorTips: {
      handshape: "Tendez uniquement le pouce et l'auriculaire (forme Y / hang loose). Les 3 doigts du milieu sont repliés.",
      location: "Tenez la main devant vous à hauteur de poitrine.",
      movement: "Agitez la main de gauche à droite deux fois (mouvement de poignet détendu).",
      contrast: "Attention : I_LOVE_YOU utilise aussi la forme Y mais elle est statique — PLAY nécessite l'agitation latérale.",
      success: "Bravo ! Signe PLAY validé avec la forme Y et l'agitation latérale."
    },
    sources: "ASL-LEX 2.0 (ID: 1830), Lifeprint / Dr. Bill Vicars ('PLAY Sign')"
  },

  // =========================================================================
  // HOT (Chaud) — 1 main C en griffe près de la bouche, retournement vers le bas
  // Source : ASL-LEX 2.0 (ID: 1136), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'HOT': {
    id: 'HOT',
    label: 'HOT (Chaud)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'C',
      expectedFingers: {
        thumb: 'extended',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'mouth', maxDistanceBodyScale: 0.50 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 55 },
    movement: {
      type: 'flip_downward',
      minFlipDegrees: 80,
      maxIntervalMs: 1400
    },
    tutorTips: {
      handshape: "Courbez les doigts en griffe C devant la bouche.",
      location: "Placez la main près de la bouche, comme si vous souffliez sur quelque chose de chaud.",
      movement: "Retournez la main vers le bas d'un seul mouvement — comme pour éloigner la chaleur.",
      contrast: "COLD utilise deux poings S qui tremblent ; HOT est une griffe qui se retourne.",
      success: "Parfait ! Signe HOT validé avec la griffe C et le retournement depuis la bouche."
    },
    sources: "ASL-LEX 2.0 (ID: 1136), Lifeprint / Dr. Bill Vicars ('HOT Sign')"
  },

  // =========================================================================
  // COLD (Froid) — 2 mains poings S, tremblement latéral du corps
  // Source : ASL-LEX 2.0 (ID: 0394), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'COLD': {
    id: 'COLD',
    label: 'COLD (Froid)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'symmetric',
      maxInterHandDistanceBodyScale: 0.80
    },
    handshape: {
      baseShape: 'S',
      expectedFingers: {
        thumb: 'across_fingers',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'chest', maxDistanceBodyScale: 0.70 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 60 },
    movement: {
      type: 'shake_body',
      minShakeAmplitude: 0.05,
      requiredShakes: 3,
      maxIntervalMs: 2000
    },
    tutorTips: {
      handshape: "Fermez les deux mains en poings serrés (forme S).",
      location: "Tenez les deux poings de chaque côté de la poitrine.",
      movement: "Tremblez les deux poings de haut en bas, comme si vous aviez froid.",
      twoHands: "Les deux mains tremblent ensemble simultanément.",
      contrast: "HOT est une griffe près de la bouche ; COLD sont deux poings qui tremblent.",
      success: "Bravo ! Signe COLD validé avec les deux poings S tremblant simultanément."
    },
    sources: "ASL-LEX 2.0 (ID: 0394), Lifeprint / Dr. Bill Vicars ('COLD Sign')"
  },

  // =========================================================================
  // LOVE (Amour) — 2 mains croisées sur la poitrine, bras croisés statiques
  // Source : ASL-LEX 2.0 (ID: 1382), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'LOVE': {
    id: 'LOVE',
    label: 'LOVE (Amour)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'crossed',
      maxInterHandDistanceBodyScale: 0.60
    },
    handshape: {
      baseShape: 'A',
      expectedFingers: {
        thumb: 'extended_or_across',
        index: 'folded',
        middle: 'folded',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'chest', maxDistanceBodyScale: 0.45 },
    palmOrientation: { target: 'palm_inward', toleranceDegrees: 60 },
    movement: { type: 'static', minHoldMs: 600 },
    tutorTips: {
      handshape: "Fermez les deux mains en poings (forme A ou X — les bras croisés).",
      location: "Croisez les deux bras sur la poitrine, poings vers les épaules opposées.",
      movement: "Maintenez la position croisée sur la poitrine un instant.",
      twoHands: "Le bras dominant se croise par-dessus le bras non-dominant.",
      contrast: "I LOVE YOU utilise une seule main avec 3 doigts tendus ; LOVE croise les deux bras.",
      success: "Parfait ! Signe LOVE validé avec les deux bras croisés sur la poitrine."
    },
    sources: "ASL-LEX 2.0 (ID: 1382), Lifeprint / Dr. Bill Vicars ('LOVE Sign')"
  },

  // =========================================================================
  // BOOK (Livre) — 2 mains plates B symétriques, ouverture vers l'extérieur
  // Source : ASL-LEX 2.0 (ID: 0252), Lifeprint / Dr. Bill Vicars
  // =========================================================================
  'BOOK': {
    id: 'BOOK',
    label: 'BOOK (Livre)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'symmetric',
      maxInterHandDistanceBodyScale: 0.70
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
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_upward', toleranceDegrees: 55 },
    movement: {
      type: 'open_outward',
      minOpeningBodyScale: 0.18,
      maxIntervalMs: 1600
    },
    tutorTips: {
      handshape: "Les deux mains plates (forme B), paumes vers le haut, jointes au centre.",
      location: "Tenez les deux mains plates devant vous, côté pouce se touchant.",
      movement: "Ouvrez les deux mains vers l'extérieur comme les deux pages d'un livre qu'on ouvre.",
      twoHands: "Les deux mains s'ouvrent symétriquement, comme un livre.",
      contrast: "Attention : deux mains B qui s'OUVRENT — différent de SCHOOL (claque) ou MORE (tapotement O).",
      success: "Excellent ! Signe BOOK validé avec l'ouverture symétrique des deux mains plates."
    },
    sources: "ASL-LEX 2.0 (ID: 0252), Lifeprint / Dr. Bill Vicars ('BOOK Sign')"
  },

  // NO — 1 main, index+majeur claquent sur le pouce, espace neutre
  'NO': {
    id: 'NO',
    label: 'NO (Non)',
    type: 'word',
    twoHands: { required: false, relation: 'unimanual' },
    handshape: {
      baseShape: 'H',
      expectedFingers: {
        thumb: 'extended',
        index: 'extended',
        middle: 'extended',
        ring: 'folded',
        pinky: 'folded'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.70 },
    palmOrientation: { target: 'palm_forward', toleranceDegrees: 50 },
    movement: {
      type: 'snapping_closure',
      requiredSnaps: 2,
      maxIntervalMs: 1200,
      contactThresholdBodyScale: 0.08
    },
    tutorTips: {
      handshape: "Dressez l'index et le majeur tendus, pouce également tendu vers l'avant.",
      location: "Tenez la main devant vous en espace neutre.",
      movement: "Faites claquer rapidement l'index et le majeur contre le pouce, deux fois.",
      contrast: "Attention : il faut DEUX doigts (index + majeur) sur le pouce, pas l'index seul.",
      success: "Parfait ! Signe NO validé avec le double claquement index+majeur sur pouce."
    },
    sources: "ASL-LEX 2.0 (ID: 1500), Lifeprint / Dr. Bill Vicars ('NO Sign')"
  },

  // FINISH (Terminé) — 2 mains 5 en espace neutre, bascule rapide vers l'extérieur
  'FINISH': {
    id: 'FINISH',
    label: 'FINISH (Terminé)',
    type: 'word',
    twoHands: {
      required: true,
      relation: 'symmetric',
      maxInterHandDistanceBodyScale: 0.80
    },
    handshape: {
      baseShape: 'B',
      expectedFingers: {
        thumb: 'extended',
        index: 'extended',
        middle: 'extended',
        ring: 'extended',
        pinky: 'extended'
      }
    },
    location: { targetAnchor: 'neutral_space', maxDistanceBodyScale: 0.90 },
    palmOrientation: { target: 'palm_forward', toleranceDegrees: 55 },
    movement: {
      type: 'outward_flick',
      requiredFlicks: 1,
      maxIntervalMs: 1000
    },
    tutorTips: {
      handshape: "Ouvrez les deux mains, tous les doigts écartés, paumes vers vous.",
      location: "Tenez les deux mains ouvertes devant votre poitrine.",
      movement: "Tournez vivement les deux mains vers l'extérieur en un mouvement net et décisif.",
      twoHands: "Les deux mains effectuent le mouvement simultanément.",
      contrast: "Attention : FINISH utilise les deux mains ouvertes — différent de GOOD (1 main B) ou PLEASE (paume plate).",
      success: "Bravo ! Signe FINISH validé avec le basculement vif des deux mains ouvertes."
    },
    sources: "ASL-LEX 2.0 (ID: 0817), Lifeprint / Dr. Bill Vicars ('FINISH Sign')"
  },
};
