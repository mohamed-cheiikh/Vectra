"""
SignCoach MR — Application Backend FastAPI (Phase 6)
API REST haute performance pour le tuteur ASL, le RAG et les fiches de signes.
Conforme aux exigences d'éthique et de vie privée (zéro flux vidéo reçu).
"""

import os
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from src.backend.catalog import catalog
from src.backend.schemas import FeedbackRequest, FeedbackResponse
from src.backend.tutor import tutor

load_dotenv()

app = FastAPI(
    title="SignCoach MR — API Tuteur ASL & RAG",
    description="Backend pour le projet Master IA SignCoach MR. Fournit la récupération de fiches validées et les retours pédagogiques du tuteur LLM.",
    version="1.0.0"
)

# Configuration CORS pour autoriser l'accès depuis le frontend Vite (local & mobile)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # En développement, permet à la fois localhost et IP réseau mobile
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", tags=["Système"])
async def root():
    return {
        "service": "SignCoach MR Backend",
        "status": "online",
        "version": "1.0.0",
        "loaded_signs_count": len(catalog.cards),
        "docs_url": "/docs"
    }

@app.get("/health", tags=["Système"])
async def health_check():
    return {
        "status": "healthy",
        "catalog_loaded": len(catalog.cards) > 0,
        "total_signs": len(catalog.cards),
        "llm_provider": "gemini" if tutor.gemini_key and tutor.gemini_key != "your_gemini_api_key_here" else "heuristic-expert"
    }

@app.get("/signs", tags=["Catalogue RAG"])
async def get_all_signs():
    """Renvoie la liste des signes disponibles dans le catalogue avec leur résumé."""
    return {
        "count": len(catalog.cards),
        "alphabet": [c["gloss"] for c in catalog.list_alphabet_cards()],
        "words": [c["gloss"] for c in catalog.list_word_cards()],
        "signs": catalog.list_all_cards()
    }

@app.get("/signs/{gloss}", tags=["Catalogue RAG"])
async def get_sign_card(gloss: str):
    """Récupère la fiche détaillée et vérifiée d'un signe (ex: 'A', 'HELLO')."""
    card = catalog.get_card(gloss)
    if not card:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Fiche introuvable pour le signe '{gloss}'"
        )
    return card

@app.post("/feedback", response_model=FeedbackResponse, tags=["Tuteur Intelligent"])
async def tutor_feedback(request: FeedbackRequest):
    """
    Point d'entrée principal du tuteur pédagogique SignCoach MR.
    Reçoit un résumé JSON d'essai (signe cible, confiance, correspondances de doigts).
    Renvoie un retour structuré en 3 phrases maximum sans aucune hallucination.
    """
    try:
        response = tutor.generate_feedback(request)
        return response
    except Exception as err:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erreur interne du tuteur : {str(err)}"
        )

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("FASTAPI_PORT", 8000))
    host = os.getenv("FASTAPI_HOST", "0.0.0.0")
    print(f"Démarrage du serveur SignCoach MR sur http://{host}:{port}...")
    uvicorn.run("src.backend.main:app", host=host, port=port, reload=True)
