"""Les tests restent hors-ligne : on neutralise les clés LLM (même si .env en contient)
pour tester le tuteur déterministe sans consommer de quota ni dépendre du réseau."""
import pytest
from src.backend.tutor import tutor


@pytest.fixture(autouse=True)
def offline_tutor(monkeypatch):
    monkeypatch.setattr(tutor, "gemini_key", "")
    monkeypatch.setattr(tutor, "groq_key", "")
