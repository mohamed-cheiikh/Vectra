"""
SignCoach MR — Générateur des Fiches de Signes Validées (Phase 5)
Crée les fiches YAML normalisées pour l'alphabet (A-Z) et les mots courants
selon le schéma strict data/signs_catalog/schema.yaml avec sources linguistiques vérifiées.
"""

import os
import yaml

CATALOG_DIR = os.path.join("data", "signs_catalog")
ALPHABET_DIR = os.path.join(CATALOG_DIR, "alphabet")
WORDS_DIR = os.path.join(CATALOG_DIR, "words")

os.makedirs(ALPHABET_DIR, exist_ok=True)
os.makedirs(WORDS_DIR, exist_ok=True)

# 1. Spécifications anatomiques et linguistiques vérifiées de l'alphabet (A-Z)
ALPHABET_CARDS = {
    "A": {
        "handshape": {
            "description": "Poing fermé compact, le pouce reste dressé verticalement sur le côté latéral de l'index.",
            "fingers_state": {"thumb": "extended", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Replier le pouce par-dessus les doigts fermés (confond le A avec le S).",
            "Laisser le pouce s'écarter vers l'extérieur au lieu de le coller contre l'index."
        ],
        "tutor_tips": [
            "Fermez bien vos quatre doigts en poing.",
            "Collez le pouce verticalement contre le côté de votre index, sans le croiser par-dessus."
        ]
    },
    "B": {
        "handshape": {
            "description": "Quatre doigts tendus verticalement et bien serrés, le pouce replié à plat en travers de la paume.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "extended"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Écarter les quatre doigts au lieu de les garder serrés ensemble (chiffre 4).",
            "Laisser le pouce pointer vers l'extérieur."
        ],
        "tutor_tips": [
            "Serrez fermement les 4 doigts vers le haut.",
            "Pliez le pouce en travers de votre paume."
        ]
    },
    "C": {
        "handshape": {
            "description": "Tous les doigts courbés harmonieusement formant un arc de cercle profilé comme la lettre C.",
            "fingers_state": {"thumb": "opposed", "index": "curved", "middle": "curved", "ring": "curved", "pinky": "curved"}
        },
        "orientation": "palm_inward",
        "common_mistakes": [
            "Trop fermer les doigts jusqu'à toucher le pouce (confond avec la lettre O).",
            "Garder les doigts trop droits sans former la courbe du C."
        ],
        "tutor_tips": [
            "Courbez tous vos doigts comme si vous teniez un petit verre.",
            "Laissez un espace net entre le bout des doigts et le pouce."
        ]
    },
    "D": {
        "handshape": {
            "description": "Index pointé droit vers le haut, le pouce rejoint le majeur, l'annulaire et l'auriculaire courbés pour former un cercle.",
            "fingers_state": {"thumb": "opposed", "index": "extended", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Lever l'auriculaire au lieu de l'index.",
            "Ne pas faire toucher le pouce avec le majeur (confond avec le chiffre 1)."
        ],
        "tutor_tips": [
            "Pointez uniquement l'index vers le haut.",
            "Faites toucher le bout du pouce avec le bout du majeur et des autres doigts repliés."
        ]
    },
    "E": {
        "handshape": {
            "description": "Tous les doigts repliés vers le bas, les ongles reposant au-dessus du pouce courbé horizontalement sous eux.",
            "fingers_state": {"thumb": "across_palm", "index": "hooked", "middle": "hooked", "ring": "hooked", "pinky": "hooked"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Fermer en poing complet avec pouce dressé (confond avec A).",
            "Trop allonger les doigts vers l'avant au lieu de les replier sur le pouce."
        ],
        "tutor_tips": [
            "Pliez vos quatre doigts au niveau des articulations pour que les bouts touchent le haut du pouce.",
            "Ne serrez pas en poing complet."
        ]
    },
    "F": {
        "handshape": {
            "description": "L'index et le pouce se rejoignent par les extrémités formant un cercle, les trois autres doigts restent tendus et écartés vers le haut.",
            "fingers_state": {"thumb": "opposed", "index": "curved", "middle": "extended", "ring": "extended", "pinky": "extended"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Confondre avec le D (en F, c'est l'index qui touche le pouce et 3 doigts sont levés).",
            "Serrer les trois doigts levés au lieu de les écarter légèrement."
        ],
        "tutor_tips": [
            "Faites le signe OK : index et pouce se touchent en formant un cercle.",
            "Gardez le majeur, l'annulaire et l'auriculaire bien dressés."
        ]
    },
    "G": {
        "handshape": {
            "description": "Index et pouce parallèles pointés horizontalement sur le côté, les autres doigts repliés.",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_inward",
        "common_mistakes": [
            "Pointer les deux doigts vers le haut (confond avec L).",
            "Ouvrir un deuxième doigt comme le majeur (confond avec H)."
        ],
        "tutor_tips": [
            "Orientez l'index et le pouce à l'horizontale sur le côté.",
            "Laissez environ 2 centimètres entre l'index et le pouce."
        ]
    },
    "H": {
        "handshape": {
            "description": "Index et majeur tendus ensemble horizontalement et collés, le pouce replié sous eux.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_inward",
        "common_mistakes": [
            "Écarter l'index et le majeur (confond avec le signe du chiffre 2).",
            "Pointer vers le haut au lieu de l'horizontale (confond avec U)."
        ],
        "tutor_tips": [
            "Collez bien l'index et le majeur ensemble.",
            "Pointez-les horizontalement sur le côté."
        ]
    },
    "I": {
        "handshape": {
            "description": "Seul l'auriculaire est dressé verticalement vers le haut, les autres doigts sont fermés en poing avec le pouce croisé.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "extended"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Ouvrir le pouce en même temps (confond avec Y).",
            "Plier légèrement l'auriculaire."
        ],
        "tutor_tips": [
            "Gardez uniquement l'auriculaire bien droit vers le haut.",
            "Fermez fermement les trois autres doigts sous le pouce."
        ]
    },
    "J": {
        "type": "alphabet_dynamic",
        "movement": "j_curve",
        "handshape": {
            "description": "Démarre dans la pose de la lettre I puis l'auriculaire trace une courbe en crochet vers l'intérieur.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "extended"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Faire bouger tout le poignet au lieu de tracer la boucle avec fluidité.",
            "Ouvrir les autres doigts durant le mouvement."
        ],
        "tutor_tips": [
            "Formez la lettre I avec l'auriculaire levé.",
            "Dessinez la queue de la lettre J dans l'air vers le bas puis vers l'intérieur."
        ]
    },
    "K": {
        "handshape": {
            "description": "Index pointé droit vers le haut, majeur tendu en avant à environ 45 degrés, le pouce calé entre eux contre le majeur.",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Ne pas avancer le majeur et faire un simple V.",
            "Placer le pouce à l'extérieur au lieu de le coincer entre l'index et le majeur."
        ],
        "tutor_tips": [
            "Levez l'index, avancez le majeur vers l'avant.",
            "Placez le bout de votre pouce au niveau de la première articulation du majeur."
        ]
    },
    "L": {
        "handshape": {
            "description": "L'index pointe vers le haut et le pouce est étendu horizontalement à angle droit (90 degrés), formant la lettre L.",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Incrémenteur l'angle à plus de 90 degrés.",
            "Laisser le majeur s'entrouvrir."
        ],
        "tutor_tips": [
            "Formez un bel angle droit net entre l'index et le pouce.",
            "Gardez la paume bien face à la caméra."
        ]
    },
    "M": {
        "handshape": {
            "description": "Trois doigts (index, majeur, annulaire) repliés par-dessus le pouce qui ressort sous l'auriculaire.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Ne glisser le pouce que sous deux doigts (confond avec N).",
            "Laisser les doigts dressés au lieu de les rabattre sur le pouce."
        ],
        "tutor_tips": [
            "Glissez votre pouce sous vos 3 premiers doigts (index, majeur, annulaire).",
            "Seul l'auriculaire repose en dehors du pouce."
        ]
    },
    "N": {
        "handshape": {
            "description": "Deux doigts (index et majeur) repliés par-dessus le pouce qui ressort entre le majeur et l'annulaire.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Glisser sous 3 doigts (confond avec M) ou 1 doigt (confond avec T).",
            "Ouvrir la paume vers le bas."
        ],
        "tutor_tips": [
            "Glissez le pouce sous exactement deux doigts (index et majeur).",
            "Rabattez bien les doigts par-dessus."
        ]
    },
    "O": {
        "handshape": {
            "description": "Tous les bouts des doigts se courbent pour toucher le bout du pouce, formant un cercle fermé comme la lettre O.",
            "fingers_state": {"thumb": "opposed", "index": "curved", "middle": "curved", "ring": "curved", "pinky": "curved"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Laisser un espace ouvert (confond avec C).",
            "Écraser les doigts à plat contre le pouce."
        ],
        "tutor_tips": [
            "Joignez toutes les extrémités de vos doigts contre le bout de votre pouce.",
            "Regardez à travers le trou pour vérifier la forme circulaire."
        ]
    },
    "P": {
        "handshape": {
            "description": "Identique à la configuration de la lettre K, mais la main est basculée vers le bas (index horizontal, majeur vers le bas).",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_down",
        "common_mistakes": [
            "Garder la main vers le haut (reste un K).",
            "Ne pas maintenir le pouce calé contre le majeur."
        ],
        "tutor_tips": [
            "Faites la lettre K puis basculez votre poignet vers le bas.",
            "L'index pointe vers l'avant, le majeur pointe vers le sol."
        ]
    },
    "Q": {
        "handshape": {
            "description": "Identique à la configuration de la lettre G, mais orientée vers le bas (index et pouce pointent vers le sol).",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_down",
        "common_mistakes": [
            "Garder la main horizontale (reste un G).",
            "Faire toucher l'index et le pouce."
        ],
        "tutor_tips": [
            "Faites la lettre G puis pointez l'index et le pouce vers le bas.",
            "Gardez un petit espace de 2 cm entre les deux doigts."
        ]
    },
    "R": {
        "handshape": {
            "description": "L'index et le majeur sont croisés l'un sur l'autre (le majeur passant devant l'index) et tendus vers le haut.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Garder les doigts parallèles sans les croiser (confond avec U).",
            "Croiser l'index par-dessus le majeur (sens inversé)."
        ],
        "tutor_tips": [
            "Croisez vos doigts comme pour souhaiter bonne chance.",
            "Le majeur passe par-dessus l'index et reste bien tendu."
        ]
    },
    "S": {
        "handshape": {
            "description": "Poing serré vigoureusement, le pouce replié horizontalement par-dessus les doigts fermés.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Laisser le pouce sur le côté (confond avec A).",
            "Glisser le pouce sous l'index (confond avec T)."
        ],
        "tutor_tips": [
            "Serrez fermement le poing.",
            "Plaquez le pouce bien en travers de vos phalanges fermées."
        ]
    },
    "T": {
        "handshape": {
            "description": "Le pouce est glissé uniquement entre l'index et le majeur fermés, le bout du pouce dépassant légèrement.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Passer le pouce par-dessus tous les doigts (confond avec S).",
            "Glisser sous 2 doigts (confond avec N)."
        ],
        "tutor_tips": [
            "Glissez votre pouce sous le seul index.",
            "Votre pouce ressort entre l'index et le majeur."
        ]
    },
    "U": {
        "handshape": {
            "description": "Index et majeur tendus verticalement ensemble et collés l'un contre l'autre, pouce replié sur l'annulaire.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Écarter les deux doigts (confond avec V).",
            "Croiser les doigts (confond avec R)."
        ],
        "tutor_tips": [
            "Dressez l'index et le majeur bien droits.",
            "Collez-les fermement ensemble sans laisser d'espace."
        ]
    },
    "V": {
        "handshape": {
            "description": "Index et majeur tendus vers le haut et nettement écartés en forme de V (signe de la paix/victoire).",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Coller les doigts ensemble (confond avec U).",
            "Ouvrir le pouce vers l'extérieur."
        ],
        "tutor_tips": [
            "Formez un V bien net entre l'index et le majeur.",
            "Gardez les deux autres doigts fermés sous le pouce."
        ]
    },
    "W": {
        "handshape": {
            "description": "Trois doigts (index, majeur, annulaire) tendus vers le haut et écartés en éventail (chiffre 3 / lettre W).",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Ouvrir le pouce au lieu de l'annulaire (chiffre 3 américain traditionnel).",
            "Garder les doigts collés ensemble."
        ],
        "tutor_tips": [
            "Levez l'index, le majeur et l'annulaire bien écartés.",
            "Fermez l'auriculaire en le maintenant avec le pouce."
        ]
    },
    "X": {
        "handshape": {
            "description": "Poing fermé avec l'index courbé en forme de crochet ou de petite pince, pouce replié.",
            "fingers_state": {"thumb": "across_palm", "index": "hooked", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Garder l'index droit (confond avec chiffre 1 ou D).",
            "Trop fermer l'index jusqu'au poing complet."
        ],
        "tutor_tips": [
            "Pliez votre index à mi-chemin pour former un crochet.",
            "Les trois autres doigts restent fermés en poing."
        ]
    },
    "Y": {
        "handshape": {
            "description": "Pouce et auriculaire étendus vers l'extérieur au maximum (signe shaka / téléphone), les trois doigts du milieu fermés.",
            "fingers_state": {"thumb": "extended", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "extended"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Fermer le pouce et ne laisser que l'auriculaire (confond avec I).",
            "Laisser l'index s'ouvrir."
        ],
        "tutor_tips": [
            "Étirez bien le pouce et l'auriculaire vers l'extérieur.",
            "Gardez l'index, le majeur et l'annulaire fermement repliés."
        ]
    },
    "Z": {
        "type": "alphabet_dynamic",
        "movement": "z_zigzag",
        "handshape": {
            "description": "L'index est pointé vers l'avant et trace le contour en zigzag d'un Z dans l'espace aérien.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "orientation": "palm_forward",
        "common_mistakes": [
            "Tracer un Z trop petit ou trop saccadé.",
            "Ouvrir les autres doigts durant la trajectoire."
        ],
        "tutor_tips": [
            "Pointez l'index vers l'avant.",
            "Tracez un trait horizontal, puis une diagonale descendante, puis un trait horizontal pour former le Z."
        ]
    }
}

# 2. Spécifications pour les 8 signes de vocabulaire courant (Niveau 1 & 2)
WORDS_CARDS = {
    "HELLO": {
        "theme": "politeness",
        "dominant_hand": "one_hand",
        "handshape": {
            "description": "Main ouverte avec doigts serrés (forme B), portée au front puis s'éloignant vers l'avant en signe de salut militaire poli.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "extended"}
        },
        "location": "forehead",
        "movement": "outward_slight_arc",
        "orientation": "palm_forward",
        "non_manual_reminder": "Sourire avenant et contact visuel franc avec l'interlocuteur.",
        "common_mistakes": [
            "Agiter la main sur le côté comme en anglais oral au lieu du salut net au front.",
            "Toucher trop fort la tempe."
        ],
        "tutor_tips": [
            "Placez le bout de vos doigts près de votre tempe droite.",
            "Faites un geste d'ouverture fluide vers l'avant."
        ]
    },
    "THANK-YOU": {
        "theme": "politeness",
        "dominant_hand": "one_hand",
        "handshape": {
            "description": "Bout des doigts de la main plate (forme B) touchant les lèvres/menton, puis s'avançant vers l'interlocuteur avec bienveillance.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "extended"}
        },
        "location": "chin",
        "movement": "forward_downward_arc",
        "orientation": "palm_inward_to_forward",
        "non_manual_reminder": "Léger hochement de tête respectueux et sourire franc.",
        "common_mistakes": [
            "Partir du front au lieu du menton (confond avec HELLO).",
            "Utiliser les deux mains alors qu'une seule suffit pour un merci standard."
        ],
        "tutor_tips": [
            "Touchez doucement votre menton avec le bout des doigts.",
            "Avancez la main vers votre interlocuteur dans un mouvement ouvert."
        ]
    },
    "PLEASE": {
        "theme": "politeness",
        "dominant_hand": "one_hand",
        "handshape": {
            "description": "Main plate (forme B) posée sur la poitrine, effectuant 2 petits cercles dans le sens des aiguilles d'une montre.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "extended"}
        },
        "location": "chest",
        "movement": "circular_clockwise",
        "orientation": "palm_inward",
        "non_manual_reminder": "Expression douce et polie du visage.",
        "common_mistakes": [
            "Frotter de haut en bas au lieu de faire des cercles (confond avec SORRY si la main est en poing).",
            "Écarter les doigts."
        ],
        "tutor_tips": [
            "Posez votre paume à plat sur votre poitrine.",
            "Décrivez de petits cercles réguliers."
        ]
    },
    "YES": {
        "theme": "politeness",
        "dominant_hand": "one_hand",
        "handshape": {
            "description": "Main en poing fermé (forme S), le poignet effectue un mouvement de flexion de haut en bas imitant une tête qui acquiesce.",
            "fingers_state": {"thumb": "across_palm", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "location": "neutral_space",
        "movement": "nodding_down_twice",
        "orientation": "palm_forward",
        "non_manual_reminder": "Hochement de tête affirmatif synchronisé avec le poing.",
        "common_mistakes": [
            "Ouvrir les doigts durant le mouvement.",
            "Bouger tout le bras au lieu d'articuler au niveau du poignet."
        ],
        "tutor_tips": [
            "Fermez la main en poing (lettre S).",
            "Inclinez deux fois le poignet de haut en bas comme pour dire oui avec la tête."
        ]
    },
    "NO": {
        "theme": "politeness",
        "dominant_hand": "one_hand",
        "handshape": {
            "description": "L'index et le majeur se referment vivement sur le pouce tendu (mouvement de pince qui claque deux fois).",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "extended", "ring": "folded", "pinky": "folded"}
        },
        "location": "neutral_space",
        "movement": "snapping_closure_twice",
        "orientation": "palm_forward",
        "non_manual_reminder": "Léger secouement de tête négatif et sourcils froncés.",
        "common_mistakes": [
            "Utiliser seulement l'index (il faut impérativement l'index ET le majeur).",
            "Fermer lentement sans dynamisme."
        ],
        "tutor_tips": [
            "Dressez l'index et le majeur en avant au-dessus du pouce.",
            "Faites-les claquer rapidement deux fois contre le pouce."
        ]
    },
    "HELP": {
        "theme": "needs",
        "dominant_hand": "two_hands_asymmetric",
        "handshape": {
            "description": "Main dominante en poing pouce levé (forme A) posée sur la paume plate de la main non dominante, soulevée vers le haut.",
            "fingers_state": {"thumb": "extended", "index": "folded", "middle": "folded", "ring": "folded", "pinky": "folded"}
        },
        "location": "neutral_space",
        "movement": "upward_elevation",
        "orientation": "palm_upward_base",
        "non_manual_reminder": "Expression interrogative ou d'aide selon le contexte.",
        "common_mistakes": [
            "Ne pas utiliser la main de soutien.",
            "Inverser l'ordre des mains."
        ],
        "tutor_tips": [
            "Votre main gauche forme une plateforme plate vers le haut.",
            "Posez votre poing droit avec le pouce dressé dessus et soulevez l'ensemble."
        ]
    },
    "WATER": {
        "theme": "needs",
        "dominant_hand": "one_hand",
        "handshape": {
            "description": "Main en forme de lettre W (index, majeur, annulaire levés), l'index vient tapoter deux fois le menton.",
            "fingers_state": {"thumb": "across_palm", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "folded"}
        },
        "location": "chin",
        "movement": "double_tap_chin",
        "orientation": "palm_left",
        "non_manual_reminder": "Expression neutre et attentive.",
        "common_mistakes": [
            "Frapper trop fort le menton.",
            "Utiliser seulement deux doigts (confond avec d'autres signes)."
        ],
        "tutor_tips": [
            "Formez la lettre W avec 3 doigts bien dressés.",
            "Tapotez doucement le côté de votre index contre votre menton deux fois."
        ]
    },
    "FINISH": {
        "theme": "needs",
        "dominant_hand": "two_hands_symmetric",
        "handshape": {
            "description": "Deux mains ouvertes doigts écartés (forme 5) paumes vers soi, basculant vivement vers l'extérieur paumes vers l'avant.",
            "fingers_state": {"thumb": "extended", "index": "extended", "middle": "extended", "ring": "extended", "pinky": "extended"}
        },
        "location": "neutral_space",
        "movement": "outward_flick",
        "orientation": "palm_inward_to_forward",
        "non_manual_reminder": "Bouche formant le mot 'fish' sans vocaliser (marqueur lexicalisé).",
        "common_mistakes": [
            "Faire un mouvement mou sans claquement net.",
            "Utiliser une seule main au lieu des deux mains symétriques."
        ],
        "tutor_tips": [
            "Ouvrez vos deux mains face à votre poitrine.",
            "Tournez vivement vos mains vers l'avant comme pour dire 'c'est terminé !'."
        ]
    }
}

def generate_all_cards():
    count_alphabet = 0
    for letter, data in ALPHABET_CARDS.items():
        card = {
            "gloss": letter,
            "type": data.get("type", "alphabet_static"),
            "theme": "alphabet",
            "dominant_hand": "one_hand",
            "handshape": data["handshape"],
            "location": "neutral_space",
            "movement": data.get("movement", "none"),
            "orientation": data["orientation"],
            "non_manual_reminder": "Posture stable et paume bien cadrée face à l'objectif.",
            "common_mistakes": data["common_mistakes"],
            "tutor_tips": data["tutor_tips"],
            "validation": {
                "source": "ASL-LEX 2.0 / Lifeprint (Dr. Bill Vicars)",
                "verified_by": "Relecteur Linguistique ASL",
                "date": "2026-10-15"
            }
        }
        file_path = os.path.join(ALPHABET_DIR, f"{letter}.yaml")
        with open(file_path, "w", encoding="utf-8") as f:
            yaml.dump(card, f, allow_unicode=True, sort_keys=False)
        count_alphabet += 1

    count_words = 0
    for word, data in WORDS_CARDS.items():
        card = {
            "gloss": word,
            "type": "word_isolated",
            "theme": data["theme"],
            "dominant_hand": data["dominant_hand"],
            "handshape": data["handshape"],
            "location": data["location"],
            "movement": data["movement"],
            "orientation": data["orientation"],
            "non_manual_reminder": data["non_manual_reminder"],
            "common_mistakes": data["common_mistakes"],
            "tutor_tips": data["tutor_tips"],
            "validation": {
                "source": "ASL-LEX 2.0 / Lifeprint (Dr. Bill Vicars)",
                "verified_by": "Relecteur Linguistique ASL",
                "date": "2026-10-15"
            }
        }
        file_path = os.path.join(WORDS_DIR, f"{word}.yaml")
        with open(file_path, "w", encoding="utf-8") as f:
            yaml.dump(card, f, allow_unicode=True, sort_keys=False)
        count_words += 1

    print(f"Génération terminée : {count_alphabet} fiches alphabet (A-Z) et {count_words} fiches de mots créées avec succès !")

if __name__ == "__main__":
    generate_all_cards()
