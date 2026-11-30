"""
SignCoach MR — Suite Complète de Tests Automatisés du Tuteur & RAG (Phase 6)
Vérifie rigoureusement :
 1. La validité des 52 fiches de signes (schema.yaml)
 2. La règle des 3 phrases courtes maximum (Annexe A)
 3. Le traitement des confiances faibles (Règle 6)
 4. Le comportement sur fiches manquantes (Règle 1 : aucune invention)
 5. Le ciblage anatomique précis des doigts erronés
 6. Plus de 40 cas de tests variés pour l'alphabet et le vocabulaire
"""

import re
import pytest
from fastapi.testclient import TestClient
from src.backend.main import app
from src.backend.catalog import catalog
from src.backend.tutor import tutor, split_into_sentences
from src.backend.schemas import FeedbackRequest

client = TestClient(app)

# 1. Vérification du Catalogue et du Schéma YAML
def test_catalog_has_all_cards():
    assert len(catalog.cards) >= 52, f"Attendu >= 52 fiches, trouvé {len(catalog.cards)}"
    # Vérifier l'alphabet A-Z
    for letter_code in range(65, 91):
        letter = chr(letter_code)
        card = catalog.get_card(letter)
        assert card is not None, f"Fiche manquante pour la lettre {letter}"
        assert card["gloss"] == letter
        assert card["theme"] == "alphabet"

    # Vérifier les mots clés (politesse/besoins)
    for word in ["HELLO", "THANK-YOU", "PLEASE", "YES", "NO", "HELP", "WATER", "FINISH"]:
        card = catalog.get_card(word)
        assert card is not None, f"Fiche manquante pour le mot {word}"
        assert card["theme"] in ["politeness", "needs", "people"]

    # Vérifier les nouveaux mots ajoutés (actions/basic/emotions)
    for word in ["EAT", "DRINK", "GOOD", "BAD", "WORK", "PLAY", "HOT", "COLD", "LOVE", "BOOK"]:
        card = catalog.get_card(word)
        assert card is not None, f"Fiche manquante pour le nouveau mot {word}"
        assert card["handshape"] is not None
        assert card["theme"] in ["needs", "basic", "actions", "emotions"]

# 2. Test des Règles Fondamentales du Tuteur (Annexe A)
def test_rule_1_missing_card_no_invention():
    """Règle 1 : Si la fiche est absente, le tuteur refuse d'inventer."""
    req = FeedbackRequest(
        target_sign="UNKNOWN_XYZ",
        detected_sign="UNKNOWN_XYZ",
        confidence=0.90,
        finger_matches={"thumb": True, "index": True, "middle": True, "ring": True, "pinky": True}
    )
    res = tutor.generate_feedback(req)
    assert not res.is_success
    assert "do not have validated information" in res.tutor_feedback.lower()
    sentences = split_into_sentences(res.tutor_feedback)
    assert len(sentences) <= 3

def test_rule_6_low_confidence():
    """Règle 6 : Si la confiance est faible (< 0.55), demander de réessayer avec un meilleur éclairage."""
    req = FeedbackRequest(
        target_sign="A",
        detected_sign="A",
        confidence=0.35,
        finger_matches={"thumb": False, "index": False, "middle": False, "ring": False, "pinky": False}
    )
    res = tutor.generate_feedback(req)
    assert not res.is_success
    assert "light" in res.tutor_feedback.lower() or "camera" in res.tutor_feedback.lower()
    sentences = split_into_sentences(res.tutor_feedback)
    assert len(sentences) <= 3

# 3. Batterie de 30+ Cas de Test sur les Lettres et Mots
TEST_CASES_LETTERS = [
    # Lettre Cible, Lettre Détectée, Confiance, Erreurs de doigts, Succès attendu
    ("A", "A", 0.95, {}, True),
    ("B", "B", 0.92, {}, True),
    ("C", "C", 0.98, {}, True),
    ("D", "D", 0.91, {}, True),
    ("E", "E", 0.89, {}, True),
    ("F", "F", 0.94, {}, True),
    ("G", "G", 0.93, {}, True),
    ("H", "H", 0.96, {}, True),
    ("I", "I", 0.95, {}, True),
    ("K", "K", 0.88, {}, True),
    ("L", "L", 0.97, {}, True),
    ("M", "M", 0.85, {}, True),
    ("N", "N", 0.87, {}, True),
    ("O", "O", 0.94, {}, True),
    ("P", "P", 0.98, {}, True),
    ("Q", "Q", 0.99, {}, True),
    ("R", "R", 0.92, {}, True),
    ("S", "S", 0.95, {}, True),
    ("T", "T", 0.90, {}, True),
    ("U", "U", 0.91, {}, True),
    ("V", "V", 0.96, {}, True),
    ("W", "W", 0.97, {}, True),
    ("X", "X", 0.94, {}, True),
    ("Y", "Y", 0.95, {}, True),
    # Cas d'erreurs ciblées (pouce sur A, index sur D, etc.)
    ("A", "S", 0.75, {"thumb": False}, False),
    ("B", "B", 0.80, {"thumb": False}, True), # 1 seul doigt toléré si conf >= 0.70
    ("C", "O", 0.72, {"index": False, "thumb": False}, False),
    ("D", "1", 0.68, {"thumb": False, "middle": False}, False),
    ("U", "V", 0.82, {"index": False, "middle": False}, False),
    ("V", "U", 0.78, {"index": False, "middle": False}, False),
    # Cas de vocabulaire — originaux
    ("HELLO", "HELLO", 0.90, {}, True),
    ("THANK-YOU", "THANK-YOU", 0.88, {}, True),
    ("PLEASE", "PLEASE", 0.85, {}, True),
    ("YES", "YES", 0.92, {}, True),
    ("NO", "NO", 0.91, {}, True),
    ("WATER", "WATER", 0.89, {}, True),
    # Cas de vocabulaire — nouveaux signes
    ("EAT", "EAT", 0.91, {}, True),
    ("DRINK", "DRINK", 0.88, {}, True),
    ("GOOD", "GOOD", 0.93, {}, True),
    ("BAD", "BAD", 0.86, {}, True),
    ("WORK", "WORK", 0.87, {}, True),
    ("PLAY", "PLAY", 0.90, {}, True),
    ("HOT", "HOT", 0.85, {}, True),
    ("COLD", "COLD", 0.89, {}, True),
    ("LOVE", "LOVE", 0.94, {}, True),
    ("BOOK", "BOOK", 0.91, {}, True),
]

@pytest.mark.parametrize("target, detected, conf, bad_fingers, expected_success", TEST_CASES_LETTERS)
def test_all_signs_feedback_rules(target, detected, conf, bad_fingers, expected_success):
    finger_matches = {
        "thumb": True, "index": True, "middle": True, "ring": True, "pinky": True
    }
    for bf in bad_fingers:
        finger_matches[bf] = False

    req = FeedbackRequest(
        target_sign=target,
        detected_sign=detected,
        confidence=conf,
        finger_matches=finger_matches
    )
    res = tutor.generate_feedback(req)

    # Règle 2 : Jamais plus de 3 phrases
    sentences = split_into_sentences(res.tutor_feedback)
    assert len(sentences) <= 3, f"Trop de phrases ({len(sentences)}) pour {target} : {res.tutor_feedback}"
    assert len(sentences) >= 1

    # Vérification du succès
    assert res.is_success == expected_success, f"Échec de validation succès pour {target}"
    assert res.target_sign == target
    assert res.sign_card is not None

# 4. Test des Endpoints FastAPI
def test_api_health():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["total_signs"] >= 52

def test_api_get_signs():
    response = client.get("/signs")
    assert response.status_code == 200
    data = response.json()
    assert data["count"] >= 52
    assert len(data["alphabet"]) == 26
    assert len(data["words"]) >= 26
    for word in ["HELLO", "THANK_YOU", "EAT", "DRINK", "GOOD", "BAD",
                 "WORK", "PLAY", "HOT", "COLD", "LOVE", "BOOK", "NO", "FINISH"]:
        assert word in data["words"], f"Expected vocabulary word '{word}' in /signs words list"

def test_api_get_single_sign():
    response = client.get("/signs/A")
    assert response.status_code == 200
    card = response.json()
    assert card["gloss"] == "A"
    assert "description" in card["handshape"]


def test_api_get_vocabulary_signs():
    for word in ["NO", "FINISH", "EAT", "DRINK"]:
        response = client.get(f"/signs/{word}")
        assert response.status_code == 200, f"/signs/{word} returned {response.status_code}"
        card = response.json()
        assert card["gloss"] == word
        assert "common_mistakes" in card
        assert "non_manual_reminder" in card
        assert "tutor_tips" in card

def test_api_feedback_post():
    payload = {
        "target_sign": "C",
        "detected_sign": "C",
        "confidence": 0.95,
        "finger_matches": {"thumb": True, "index": True, "middle": True, "ring": True, "pinky": True}
    }
    response = client.post("/feedback", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["is_success"] is True
    assert "C" in data["tutor_feedback"]
    assert len(split_into_sentences(data["tutor_feedback"])) <= 3


# 5. Régressions du tuteur heuristique
FRENCH_MARKERS = re.compile(r"[àâçéèêëîïôûùœ]|(le|la|les|des|vos|votre|pouce|doigts|main)", re.IGNORECASE)

@pytest.mark.parametrize("target, detected, conf, bad_fingers, expected_success", TEST_CASES_LETTERS)
def test_heuristic_feedback_is_english_with_three_parts(target, detected, conf, bad_fingers, expected_success):
    matches = {f: f not in bad_fingers for f in ["thumb", "index", "middle", "ring", "pinky"]}
    res = tutor._heuristic_expert(
        FeedbackRequest(target_sign=target, detected_sign=detected, confidence=conf, finger_matches=matches),
        catalog.get_card(target),
    )
    sentences = split_into_sentences(res.tutor_feedback)
    assert len(sentences) == 3, res.tutor_feedback
    assert sentences[2].startswith("Tip:"), "La 3e phrase (astuce) ne doit jamais être coupée"
    assert not FRENCH_MARKERS.search(res.tutor_feedback), f"Texte français dans le retour : {res.tutor_feedback}"


def test_tolerated_finger_error_is_still_reported():
    res = tutor._heuristic_expert(
        FeedbackRequest(target_sign="B", detected_sign="B", confidence=0.80,
                        finger_matches={"thumb": False, "index": True, "middle": True, "ring": True, "pinky": True}),
        catalog.get_card("B"),
    )
    assert res.is_success
    assert "thumb" in res.tutor_feedback and "across your palm" in res.tutor_feedback
    assert "nothing to fix" not in res.tutor_feedback.lower()


def test_gloss_dash_and_underscore_are_the_same_sign():
    assert catalog.get_card("THANK-YOU") is catalog.get_card("THANK_YOU") is not None
    assert catalog.get_card("thank you") is catalog.get_card("THANK_YOU")


# 7. Correctifs du 30/11/2026 ------------------------------------------------
import json as _json
import pathlib as _pathlib
from src.backend.tutor import WORD_HANDSHAPES


def _req(target, detected, conf=0.9, movement=None, bad=()):
    fm = {f: f not in bad for f in ("thumb", "index", "middle", "ring", "pinky")}
    return FeedbackRequest(target_sign=target, detected_sign=detected, confidence=conf,
                           finger_matches=fm, movement_similarity=movement)


def test_d1_water_static_is_not_validated():
    """Cas négatif D1 : WATER sans le tapotement ne doit jamais être validé par le tuteur."""
    res = tutor.generate_feedback(_req("WATER", "W", movement=0.30))
    assert res.is_success is False
    assert "movement" in res.one_thing_to_fix.lower()


def test_dynamic_sign_with_good_movement_is_validated():
    assert tutor.generate_feedback(_req("WATER", "W", movement=0.85)).is_success is True


def test_static_sign_ignores_movement_similarity():
    assert tutor.generate_feedback(_req("A", "A", movement=0.0)).is_success is True


def test_word_handshapes_cover_all_26_words():
    words = {c["gloss"] for c in catalog.list_word_cards()}
    assert set(WORD_HANDSHAPES) == words


def test_word_handshapes_match_frontend_constants():
    """Backend et frontend doivent utiliser exactement la même forme de main par mot."""
    src = (_pathlib.Path(__file__).resolve().parents[2] / "frontend" / "src" / "data" / "constants.js").read_text(encoding="utf-8")
    block = src[src.index("export const WORD_HANDSHAPES"):]
    block = block[block.index("{") + 1: block.index("}")]
    front = dict(re.findall(r"'([A-Z_\-]+)':\s*'([A-Z0-9]+)'", block))
    for word, shape in WORD_HANDSHAPES.items():
        assert front.get(word) == shape, f"{word}: backend={shape} frontend={front.get(word)}"


def test_i_love_you_accepts_ily_handshape():
    assert tutor.generate_feedback(_req("I_LOVE_YOU", "ILY")).is_success is True
