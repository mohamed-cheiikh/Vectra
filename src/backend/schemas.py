"""
SignCoach MR — Schémas de Données Pydantic pour l'API Backend (Phase 6)
Validation stricte des requêtes/réponses d'inférence et de retour pédagogique.
Respect absolu de la vie privée : aucun flux vidéo ni image n'est transmis,
seul un résumé structuré de l'essai (lettre, confiance, booléens de doigts).
"""

from typing import Dict, Optional, Any, List
from pydantic import BaseModel, Field

class FingerMatches(BaseModel):
    thumb: bool = Field(True, description="Pouce bien positionné")
    index: bool = Field(True, description="Index bien positionné")
    middle: bool = Field(True, description="Majeur bien positionné")
    ring: bool = Field(True, description="Annulaire bien positionné")
    pinky: bool = Field(True, description="Auriculaire bien positionné")

class FeedbackRequest(BaseModel):
    target_sign: str = Field(..., description="Signe ou lettre cible visé par l'apprenant (ex: 'A', 'HELLO')")
    detected_sign: str = Field(..., description="Signe ou lettre prédit par le modèle de reconnaissance (ex: 'B', 'A')")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Niveau de confiance de la détection entre 0.0 et 1.0")
    finger_matches: Dict[str, bool] = Field(..., description="Correspondance booléenne des 5 doigts")
    movement_similarity: Optional[float] = Field(None, ge=0.0, le=1.0, description="Similarité dynamique si signe en mouvement")
    learner_level: Optional[str] = Field("beginner", description="Niveau de l'apprenant ('beginner', 'intermediate')")
    session_id: Optional[str] = Field(None, description="Identifiant anonymisé de session d'apprentissage")

class FeedbackResponse(BaseModel):
    tutor_feedback: str = Field(..., description="Retour du tuteur en 3 phrases maximum, bienveillant et précis")
    what_is_right: str = Field(..., description="Ce qui est bien réussi dans la pose de main")
    one_thing_to_fix: str = Field(..., description="L'unique point prioritaire à corriger")
    tip: str = Field(..., description="Conseil pratique tiré de la fiche de signe validée")
    is_success: bool = Field(..., description="True si le signe est réussi et validé")
    target_sign: str = Field(...)
    detected_sign: str = Field(...)
    sign_card: Optional[Dict[str, Any]] = Field(None, description="Extrait de la fiche de signe officielle validée (RAG)")
    engine: str = Field(..., description="Moteur ayant généré le retour ('gemini-llm', 'groq-llama', 'heuristic-expert')")
    latency_ms: float = Field(..., description="Latence de génération du retour en millisecondes")

class SignCardSummary(BaseModel):
    gloss: str
    type: str
    theme: str
    dominant_hand: str
    description: str
    common_mistakes: List[str]
    tutor_tips: List[str]
    source: str
