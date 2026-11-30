// Fichiers WASM MediaPipe : DOIVENT correspondre à la version npm de @mediapipe/tasks-vision
// (package.json), sinon l'API JS et le runtime WASM divergent.
// Copie locale (public/mediapipe/, resynchronisée par `npm run sync:mediapipe`) utilisée en priorité :
// la démo fonctionne sans Internet. Le CDN ne sert que de secours.
export const MEDIAPIPE_WASM_LOCAL = '/mediapipe/wasm';
export const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.1/wasm';
export const HAND_MODEL_LOCAL = '/mediapipe/models/hand_landmarker.task';
export const HAND_MODEL_CDN = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
export const FACE_MODEL_LOCAL = '/mediapipe/models/face_landmarker.task';
export const FACE_MODEL_CDN = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export const STATIC_ALPHABET = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K',
  'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y', 'Z'
];

export const COLLECTOR_ALPHABET = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K',
  'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y'
];

export const DESCRIPTIONS = {
  'A': "Poing fermé, le pouce reste dressé verticalement sur le côté de l'index.",
  'B': "Quatre doigts tendus et serrés vers le haut, le pouce replié en travers de la paume.",
  'C': "Tous les doigts courbés formant un demi-cercle (la lettre C).",
  'D': "Index pointé vers le haut, les trois autres doigts forment un cercle touchant le pouce.",
  'E': "Les quatre doigts repliés vers le bas, les ongles reposant sur le pouce courbé sous eux.",
  'F': "Le pouce et l'index se touchent en formant un cercle (signe OK), les trois autres doigts sont tendus.",
  'G': "Index et pouce parallèles pointant horizontalement sur le côté.",
  'H': "Index et majeur tendus ensemble horizontalement, les autres repliés.",
  'I': "Seul l'auriculaire est dressé vers le haut, les autres doigts fermés en poing.",
  'J': "L'auriculaire dressé décrit une courbe en forme de J dans l'air.",
  'K': "Index vers le haut, majeur vers l'avant, le pouce coincé entre les deux.",
  'L': "L'index et le pouce forment un angle droit (la lettre L).",
  'M': "Trois doigts (index, majeur, annulaire) repliés par-dessus le pouce.",
  'N': "Deux doigts (index et majeur) repliés par-dessus le pouce.",
  'O': "Tous les bouts des doigts touchent le pouce pour former la lettre O.",
  'P': "Comme la lettre K, mais la main pointe vers le bas.",
  'Q': "Comme la lettre G, mais la main pointe vers le bas.",
  'R': "L'index et le majeur sont croisés l'un sur l'autre et tendus vers le haut.",
  'S': "Poing serré, le pouce est replié par-dessus les doigts fermés.",
  'T': "Le pouce est glissé entre l'index et le majeur repliés.",
  'U': "Index et majeur tendus ensemble et collés vers le haut.",
  'V': "Index et majeur tendus et écartés en V (signe de la victoire).",
  'W': "Index, majeur et annulaire tendus et écartés vers le haut (3 doigts).",
  'X': "Index recourbé en forme de crochet, les autres doigts fermés.",
  'Y': "Pouce et auriculaire étendus vers l'extérieur (signe shaka / téléphone).",
  'Z': "L'index pointé trace le tracé en zigzag de la lettre Z dans l'air.",
  'MORE': "Les deux mains en O plat se rejoignent deux fois par tapotement devant la poitrine.",
  'I_LOVE_YOU': "Pouce, index et auriculaire tendus simultanément (signe ILY classique).",
  'HOME': "Main en O pincé tapote d'abord le coin de la bouche puis la joue.",
  'FAMILY': "Deux mains en F décrivent un cercle vers l'extérieur.",
  'SCHOOL': "La main dominante plate frappe deux fois la paume de la main non-dominante.",
  'FRIEND': "Les deux index en crochet (X) s'accrochent et échangent leur position.",
  'EAT': "Main en O plat (doigts pincés) tapote légèrement les lèvres — geste de porter de la nourriture à la bouche.",
  'DRINK': "Main en C, pouce vers les lèvres, s'incline comme pour boire dans un verre.",
  'GOOD': "Main plate (B) part du menton vers l'avant, paume vers le haut.",
  'BAD': "Main plate (B) part de la bouche et se retourne vers le bas.",
  'WORK': "Les deux poings (S) se tapent l'un sur l'autre au niveau du poignet — geste de travail répété.",
  'PLAY': "Main en Y (pouce + auriculaire tendus) s'agite de gauche à droite — mouvement détendu de poignet.",
  'HOT': "Main en griffe devant la bouche qui se retourne brusquement vers le bas.",
  'COLD': "Les deux poings (S) se rapprochent du corps en tremblant — frisson de froid.",
  'LOVE': "Les deux bras croisés (poings S) se pressent contre la poitrine — étreinte.",
  'BOOK': "Les deux mains plates (B) paumes jointes s'écartent comme on ouvre un livre.",
  'NO': "Index et majeur claquent deux fois sur le pouce tendu — pince horizontale rapide.",
  'FINISH': "Les deux mains ouvertes (5) basculement vif paumes vers l'extérieur — signe de fin net."
};

export const WORD_VIDEOS = {
  'HELLO': '/videos/signs/hello.mp4',
  'THANK_YOU': '/videos/signs/thank_you.mp4',
  'THANK-YOU': '/videos/signs/thank_you.mp4',
  'PLEASE': '/videos/signs/please.mp4',
  'HELP': '/videos/signs/help.mp4',
  'YES': '/videos/signs/yes.mp4',
  'WATER': '/videos/signs/water.mp4',
  'NAME': '/videos/signs/name.mp4',
  'SORRY': '/videos/signs/sorry.mp4'
};

// Mots proposés dans l'application : UNIQUEMENT ceux qui ont une vidéo de référence
// ET qui sont appris par le modèle séquentiel (reconnaissance fiable).
// Les 18 autres fiches restent dans le catalogue (backend, tests) mais ne sont plus proposées
// tant qu'elles n'ont ni vidéo ni données d'entraînement (voir README « Ajouter un mot »).
export const PRACTICE_WORDS = [
  'HELLO', 'THANK_YOU', 'PLEASE', 'HELP',
  'SORRY', 'NAME', 'WATER', 'YES'
];

// Vocabulaire complet du catalogue (26 fiches YAML), conservé pour le backend et les tests.
export const ALL_CATALOG_WORDS = [
  ...PRACTICE_WORDS,
  'I_LOVE_YOU', 'HOME', 'FAMILY', 'MORE', 'FRIEND', 'SCHOOL',
  'EAT', 'DRINK', 'GOOD', 'BAD', 'WORK', 'PLAY', 'HOT', 'COLD', 'LOVE', 'BOOK',
  'NO', 'FINISH'
];

// Words that the SequenceClassifier model can actually recognize.
// The other 16 vocabulary words fall through to 'OTHER' and use
// phonological spec evaluation only (no sequence model support).
export const VOCAB_9_CLASSES = [
  'HELLO', 'THANK_YOU', 'PLEASE', 'HELP',
  'SORRY', 'NAME', 'WATER', 'YES',
];

export const WORD_HANDSHAPES = {
  'HELLO': 'B',
  'THANK_YOU': 'B',
  'THANK-YOU': 'B',
  'PLEASE': 'B',
  'HELP': 'A',
  'SORRY': 'A',
  'NAME': 'H',
  'WATER': 'W',
  'YES': 'S',
  'I_LOVE_YOU': 'ILY',
  'HOME': 'O',
  'FAMILY': 'F',
  'MORE': 'O',
  'FRIEND': 'X',
  'SCHOOL': 'B',
  'EAT': 'O',
  'DRINK': 'C',
  'GOOD': 'B',
  'BAD': 'B',
  'WORK': 'S',
  'PLAY': 'Y',
  'HOT': 'C',
  'COLD': 'S',
  'LOVE': 'S',
  'BOOK': 'B',
  'NO': 'H',
  'FINISH': '5'
};

export const PHONOLOGY_TRANSLATIONS = {
  // Emplacements (Locations)
  'neutral_space': 'Espace neutre (devant le torse)',
  'forehead': 'Front / Tempe (salut poli)',
  'chin': 'Menton / Lèvres',
  'chest': 'Poitrine / Cœur',
  'mouth': 'Bouche',
  'non_dominant_palm': 'Paume de la main non dominante',

  // Orientations
  'outward': "Vers l'avant (interlocuteur)",
  'inward': 'Vers soi / corps',
  'palm_forward': "Vers l'avant (face à la caméra)",
  'palm_inward': 'Vers soi / poitrine',
  'palm_inward_to_forward': "Vers soi puis vers l'avant",
  'palm_upward_base': 'Paume tournée vers le haut',
  'palm_left': 'Paume orientée vers le côté',

  // Mouvements
  'none': 'Statique (aucun mouvement)',
  'static': 'Statique (aucun mouvement)',
  'outward_slight_arc': 'Arc léger vers l\'avant (salut militaire poli)',
  'chin_to_forward': 'Départ du menton vers l\'avant (merci)',
  'forward_downward_arc': 'Arc fluide vers l\'avant et le bas (merci)',
  'rubbing_chest_circular': 'Mouvement circulaire frottant sur la poitrine (s\'il vous plaît)',
  'circular_clockwise': 'Cercles réguliers dans le sens horaire sur la poitrine',
  'rubbing_fist_circular_chest': 'Poing frottant en cercles sur la poitrine (désolé)',
  'upward_elevation': 'Soulèvement vertical du poing sur la paume de soutien (aide)',
  'double_tap_chin': 'Deux tapotements légers sur le menton (eau)',
  'nodding_down_twice': 'Deux hochements verticaux du poignet (oui)',
  'tapping_fingers_cross': 'Deux tapotements croisés des doigts en croix (nom)',
  'snapping_closure_twice': 'Double claquement des doigts sur le pouce (non)',
  'snapping_closure': 'Claquement des doigts index+majeur sur le pouce',
  'outward_flick': 'Mouvement sec d\'ouverture vers l\'extérieur (fini)',
  'double_tap': 'Deux tapotements répétés',
  'circular_motion': 'Mouvement circulaire',
  'touch_together': 'Deux mains se rejoignent en tapotement (plus)',
  'circular_outward': 'Rotation circulaire vers l\'extérieur (famille)',
  'double_clap': 'Double frappe mains (école)',
  'hook_cross': 'Croisement des index en crochet (ami)',
  'cheek': 'Joue / Côté du visage',
  'palm_upward': 'Paume tournée vers le haut (plateau d\'appui)',
  'tilting_wrist_back': 'Inclinaison du poignet vers l\'arrière (boire)',
  'wrist_waggle_side_to_side': 'Agitation latérale du poignet (Y main)',
  'shivering_toward_body': 'Tremblement / frisson vers le corps (froid)',
  'crossing_arms_onto_chest': 'Bras croisés pressés sur la poitrine (amour)',
  'opening_palms_outward': 'Ouverture des deux paumes vers l\'extérieur (livre)',
  'wrist_tap_twice': 'Double tapotement de poignet',

  // Configurations de mains
  'one_hand': '1 main dominante',
  'two_hands_symmetric': '2 mains symétriques',
  'two_hands_asymmetric': '2 mains (main dominante active + main d\'appui passive)',
  'touching': '2 mains se touchant / se rejoignant',
  'symmetric': '2 mains en miroir'
};

// Symboles universels pour personnes daltoniennes (norme WCAG 2.2 AA non-basée sur la couleur)
export const FINGER_SYMBOLS = {
  thumb: { name: 'Pouce', symbol: '◆', label: 'Losange' },
  index: { name: 'Index', symbol: '▲', label: 'Triangle' },
  middle: { name: 'Majeur', symbol: '●', label: 'Cercle' },
  ring: { name: 'Annulaire', symbol: '■', label: 'Carré' },
  pinky: { name: 'Auriculaire', symbol: '★', label: 'Étoile' }
};

export const EXPECTED_FINGER_STATES = {
  'A': { thumb: 'extended', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'B': { thumb: 'folded', index: 'extended', middle: 'extended', ring: 'extended', pinky: 'extended' },
  'C': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'D': { thumb: 'folded', index: 'extended', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'E': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'F': { thumb: 'folded', index: 'folded', middle: 'extended', ring: 'extended', pinky: 'extended' },
  'G': { thumb: 'extended', index: 'extended', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'H': { thumb: 'folded', index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' },
  'I': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'extended' },
  'J': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'extended' },
  'K': { thumb: 'extended', index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' },
  'L': { thumb: 'extended', index: 'extended', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'M': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'N': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'O': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'P': { thumb: 'extended', index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' },
  'Q': { thumb: 'extended', index: 'extended', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'R': { thumb: 'folded', index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' },
  'S': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'T': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'U': { thumb: 'folded', index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' },
  'V': { thumb: 'folded', index: 'extended', middle: 'extended', ring: 'folded', pinky: 'folded' },
  'W': { thumb: 'folded', index: 'extended', middle: 'extended', ring: 'extended', pinky: 'folded' },
  'X': { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' },
  'Y': { thumb: 'extended', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'extended' },
  'Z': { thumb: 'folded', index: 'extended', middle: 'folded', ring: 'folded', pinky: 'folded' },
  // Formes de main des mots qui ne sont pas des lettres
  'ILY': { thumb: 'extended', index: 'extended', middle: 'folded', ring: 'folded', pinky: 'extended' },
  '5': { thumb: 'extended', index: 'extended', middle: 'extended', ring: 'extended', pinky: 'extended' }
};

// Le modèle 3D (GLB) ne contient que des animations de lettres : forme la plus proche
// pour les formes de main qui n'en ont pas (la main fantôme, elle, utilise la vraie pose).
export const HANDSHAPE_3D_FALLBACK = { 'ILY': 'Y', '5': 'B' };
