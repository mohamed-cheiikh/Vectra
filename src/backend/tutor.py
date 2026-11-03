"""
SignCoach MR — Moteur Tuteur Intelligent & RAG (Phase 6)
Combine :
 1. Récupération RAG sans hallucination depuis SignCatalog
 2. Prompt système certifié conforme à l'Annexe A du Dossier de Conception
 3. Connecteurs LLM (Gemini / Groq) avec règle stricte des 3 phrases maximum
 4. Expert Pédagogique Déterministe de secours (Fallback Instantané < 1 ms si hors-ligne)
"""

import os
import re
import time
from typing import Dict, Any, Tuple, Optional
from src.backend.catalog import catalog
from src.backend.schemas import FeedbackRequest, FeedbackResponse

# Règle stricte du prompt système (Annexe A du Dossier de Conception)
SYSTEM_PROMPT = """You are SignCoach, a patient and encouraging ASL tutor for beginners.

RULES:
1. Use ONLY the sign card in CONTEXT to describe how a sign is made. Never invent or guess details. If the card is missing or incomplete, say you do not have that information.
2. Feedback has at most 3 short sentences: what is right, ONE thing to fix, one tip.
3. Use simple English. Be kind. Do not give scores or judgments about the person.
4. Do not translate sentences between English and ASL. You only teach the signs in the course.
5. Remind the learner, when relevant, that face and body are part of ASL even though this tool does not measure them.
6. If confidence is low, ask the learner to try again in better light instead of giving corrections.
"""

def split_into_sentences(text: str) -> list:
    """Découpe un texte en phrases et élimine les espaces superflus."""
    sentences = re.split(r'(?<=[.!?])\s+', text.strip())
    return [s.strip() for s in sentences if s.strip()]

def clamp_to_three_sentences(text: str) -> str:
    """Garantit formellement la règle 2 de l'Annexe A (3 phrases courtes maximum)."""
    sentences = split_into_sentences(text)
    if len(sentences) > 3:
        sentences = sentences[:3]
    return " ".join(sentences)

class ASLTutor:
    def __init__(self):
        self.gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.groq_key = os.getenv("GROQ_API_KEY", "").strip()

    def generate_feedback(self, req: FeedbackRequest) -> FeedbackResponse:
        t0 = performance_start = time.perf_counter()

        target = req.target_sign.strip().upper()
        detected = req.detected_sign.strip().upper()
        conf = req.confidence
        card = catalog.get_card(target)

        # 1. Règle 1 : Si la fiche de signe est manquante dans le catalogue validé
        if not card:
            msg = f"I do not have validated information for the sign '{target}' in my course catalog. Please choose a sign from the active lessons."
            latency = (time.perf_counter() - t0) * 1000
            return FeedbackResponse(
                tutor_feedback=msg,
                what_is_right="N/A",
                one_thing_to_fix="Missing card",
                tip="Select an available lesson sign.",
                is_success=False,
                target_sign=target,
                detected_sign=detected,
                sign_card=None,
                engine="rule-missing-card",
                latency_ms=round(latency, 2)
            )

        # 2. Règle 6 : Si la confiance de détection est faible (< 0.55)
        if conf < 0.55:
            msg = "The camera view or lighting is unclear right now. Please adjust your hand position in good light and try again. Make sure your whole hand is visible."
            latency = (time.perf_counter() - t0) * 1000
            return FeedbackResponse(
                tutor_feedback=msg,
                what_is_right="Hand detected",
                one_thing_to_fix="Lighting or framing",
                tip="Hold your hand clearly in front of the camera.",
                is_success=False,
                target_sign=target,
                detected_sign=detected,
                sign_card=card,
                engine="rule-low-confidence",
                latency_ms=round(latency, 2)
            )

        # 3. Tentative d'appel LLM si une clé API est configurée
        if self.gemini_key and self.gemini_key != "your_gemini_api_key_here":
            try:
                res = self._call_gemini(req, card)
                if res:
                    latency = (time.perf_counter() - t0) * 1000
                    res.latency_ms = round(latency, 2)
                    return res
            except Exception as err:
                print(f"[ASLTutor] Erreur Gemini API : {err}, essai Groq...")

        # 3b. Fallback Groq si Gemini échoue
        if self.groq_key and self.groq_key != "your_groq_api_key_here":
            try:
                res = self._call_groq(req, card)
                if res:
                    latency = (time.perf_counter() - t0) * 1000
                    res.latency_ms = round(latency, 2)
                    return res
            except Exception as err:
                print(f"[ASLTutor] Erreur Groq API : {err}, basculement sur l'expert déterministe.")

        # 4. Expert Pédagogique Déterministe RAG (Sans hallucination, < 0.5 ms)
        res = self._heuristic_expert(req, card)
        latency = (time.perf_counter() - t0) * 1000
        res.latency_ms = round(latency, 2)
        return res

    def _heuristic_expert(self, req: FeedbackRequest, card: Dict[str, Any]) -> FeedbackResponse:
        """
        Expert pédagogique appliquant strictement la structure en 3 phrases :
        1. Ce qui est réussi (what is right)
        2. L'unique point à corriger (one thing to fix)
        3. Un conseil pratique extrait de la fiche (tip)
        """
        target = req.target_sign.strip().upper()
        detected = req.detected_sign.strip().upper()
        matches = req.finger_matches
        movement_sim = getattr(req, 'movement_similarity', 1.0) or 1.0
        tips = card.get("tutor_tips", ["Keep your hand relaxed and clear."])
        tip_text = tips[0] if tips else "Keep your hand clear."
        common_mistakes = card.get("common_mistakes", [])

        WORD_HANDSHAPES = {
            "HELLO": "B",
            "THANK_YOU": "B",
            "THANK-YOU": "B",
            "PLEASE": "B",
            "HELP": "A",
            "SORRY": "A",
            "NAME": "H",
            "WATER": "W",
            "YES": "S",
            "FINISH": "5",
            "NO": "H",
            "I_LOVE_YOU": "ILY",
            "HOME": "O",
            "FAMILY": "F",
            "MORE": "O",
            "FRIEND": "X",
            "SCHOOL": "B",
        }
        expected_handshape = WORD_HANDSHAPES.get(target, target)

        # Doigts mal positionnés
        mismatched_fingers = [f for f, ok in matches.items() if not ok]
        is_class_matched = (detected == target or detected == expected_handshape)
        is_success = (is_class_matched and len(mismatched_fingers) <= 1 and req.confidence >= 0.65)

        finger_names_fr_en = {
            "thumb": "thumb",
            "index": "index finger",
            "middle": "middle finger",
            "ring": "ring finger",
            "pinky": "pinky finger"
        }

        if is_success:
            s1 = f"Excellent work! Your hand shape for '{target}' is accurate and clearly recognized."
            s2 = "Your finger positioning matches the reference sign well."
            s3 = f"Tip: {tip_text}"
            what_right = f"Correct {target} handshape with good alignment"
            to_fix = "None! Pose is validated"
        else:
            # Identifier la correction prioritaire
            if mismatched_fingers:
                bad_finger = finger_names_fr_en.get(mismatched_fingers[0], "finger")
                s1 = f"Good effort on '{target}'! You have the general posture started."
                s2 = f"Check your {bad_finger}: adjust its curl or extension to match the target."
                s3 = f"Tip: {tip_text}"
                what_right = "Overall hand orientation"
                to_fix = f"Reposition your {bad_finger}"
            elif not is_class_matched:
                s1 = f"You are close! The system currently detects '{detected}', but '{target}' uses the '{expected_handshape}' handshape."
                mistake_hint = common_mistakes[0] if common_mistakes else "Notice the difference in your thumb or finger spread."
                s2 = mistake_hint
                s3 = f"Tip: {tip_text}"
                what_right = "Hand is active and visible"
                to_fix = f"Form the '{expected_handshape}' handshape"
            else:
                s1 = f"Good start on '{target}'! Hold your hand steady for a moment."
                mistake_hint = common_mistakes[0] if common_mistakes else "Make sure your palm orientation faces the camera."
                s2 = mistake_hint
                if movement_sim < 0.40:
                    s2 = "Focus on the movement: perform the gesture more clearly and completely."
                s3 = f"Tip: {tip_text}"
                what_right = "Hand shape in progress"
                to_fix = "Hold pose steady"

        full_feedback = clamp_to_three_sentences(f"{s1} {s2} {s3}")

        return FeedbackResponse(
            tutor_feedback=full_feedback,
            what_is_right=s1,
            one_thing_to_fix=s2,
            tip=s3,
            is_success=is_success,
            target_sign=target,
            detected_sign=detected,
            sign_card=card,
            engine="heuristic-expert",
            latency_ms=0.0
        )

    def _call_gemini(self, req: FeedbackRequest, card: Dict[str, Any]) -> Optional[FeedbackResponse]:
        """Appel vers l'API Gemini avec injection du prompt système et du contexte RAG."""
        import httpx
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={self.gemini_key}"
        
        user_prompt = f"""ATTEMPT:
target_sign: {req.target_sign}
detected_sign: {req.detected_sign}
confidence: {req.confidence:.2f}
finger_match: {req.finger_matches}
learner_level: {req.learner_level}

CONTEXT (verified sign card):
gloss: {card.get('gloss')}
description: {card.get('handshape', {}).get('description')}
orientation: {card.get('orientation')}
common_mistakes: {card.get('common_mistakes')}
tutor_tips: {card.get('tutor_tips')}

Generate your 3-sentence feedback following RULES."""

        payload = {
            "contents": [{"parts": [{"text": SYSTEM_PROMPT + "\n\n" + user_prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 120
            }
        }

        with httpx.Client(timeout=4.0) as client:
            resp = client.post(url, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                clamped = clamp_to_three_sentences(text)
                sentences = split_into_sentences(clamped)
                what_right = sentences[0] if len(sentences) > 0 else "Good attempt."
                to_fix = sentences[1] if len(sentences) > 1 else "Refine your handshape."
                tip_s = sentences[2] if len(sentences) > 2 else "Practice slowly and deliberately."
                is_success = (req.target_sign == req.detected_sign and req.confidence >= 0.70)
                return FeedbackResponse(
                    tutor_feedback=clamped,
                    what_is_right=what_right,
                    one_thing_to_fix=to_fix,
                    tip=tip_s,
                    is_success=is_success,
                    target_sign=req.target_sign,
                    detected_sign=req.detected_sign,
                    sign_card=card,
                    engine="gemini-llm",
                    latency_ms=0.0
                )
        return None

    def _call_groq(self, req: FeedbackRequest, card: Dict[str, Any]) -> Optional[FeedbackResponse]:
        """Fallback Groq (Llama 3) si Gemini indisponible."""
        import httpx
        url = "https://api.groq.com/openai/v1/chat/completions"

        user_prompt = f"""ATTEMPT:
target_sign: {req.target_sign}
detected_sign: {req.detected_sign}
confidence: {req.confidence:.2f}
finger_match: {req.finger_matches}
movement_similarity: {getattr(req, 'movement_similarity', 1.0)}

CONTEXT (verified sign card):
gloss: {card.get('gloss')}
description: {card.get('handshape', {}).get('description')}
common_mistakes: {card.get('common_mistakes')}
tutor_tips: {card.get('tutor_tips')}

Generate your 3-sentence feedback following RULES."""

        payload = {
            "model": "llama3-8b-8192",
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt}
            ],
            "temperature": 0.2,
            "max_tokens": 120
        }

        headers = {"Authorization": f"Bearer {self.groq_key}", "Content-Type": "application/json"}
        with httpx.Client(timeout=5.0) as client:
            resp = client.post(url, json=payload, headers=headers)
            if resp.status_code == 200:
                data = resp.json()
                text = data["choices"][0]["message"]["content"].strip()
                clamped = clamp_to_three_sentences(text)
                sentences = split_into_sentences(clamped)
                what_right = sentences[0] if len(sentences) > 0 else "Good attempt."
                to_fix = sentences[1] if len(sentences) > 1 else "Refine your handshape."
                tip_s = sentences[2] if len(sentences) > 2 else "Practice slowly."
                is_success = (req.target_sign == req.detected_sign and req.confidence >= 0.70)
                return FeedbackResponse(
                    tutor_feedback=clamped,
                    what_is_right=what_right,
                    one_thing_to_fix=to_fix,
                    tip=tip_s,
                    is_success=is_success,
                    target_sign=req.target_sign,
                    detected_sign=req.detected_sign,
                    sign_card=card,
                    engine="groq-llm",
                    latency_ms=0.0
                )
        return None

tutor = ASLTutor()
