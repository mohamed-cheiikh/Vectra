import { useState, useEffect, useRef, useCallback } from 'react';
import { safeGet, safeSet, timeoutSignal } from '../utils/storage.js';

// URL du backend tutor (configurable via variable d'environnement Vite)
// Par défaut : '/api', relayé par le serveur Vite vers FastAPI (voir vite.config.js).
// Même origine que la page → pas de blocage « mixed content » en HTTPS, y compris sur téléphone.
const BACKEND_URL = import.meta.env?.VITE_BACKEND_URL || '/api';

// Le LLM peut mettre plusieurs secondes : le backend se replie lui-même sur Groq puis
// sur l'expert local (LLM_TIMEOUT_SECONDS), on lui laisse donc un peu plus de marge.
const FEEDBACK_TIMEOUT_MS = 20000;

const ENGINE_LABELS = {
  'gemini-llm': 'Gemini',
  'groq-llm': 'Groq Llama',
  'heuristic-expert': 'Expert local',
  'rule-low-confidence': 'Règle : faible confiance',
  'rule-missing-card': 'Règle : fiche absente',
};

/** Identifiant de session anonyme (aucune donnée personnelle), stable pendant la visite. */
function getSessionId() {
  let id = safeGet('signcoach_session_id');
  if (!id) {
    id = `s-${Math.random().toString(36).slice(2, 10)}`;
    safeSet('signcoach_session_id', id);
  }
  return id;
}

/** Niveau de l'apprenant attendu par le backend ('beginner' | 'intermediate'). */
function getLearnerLevel() {
  try {
    const xp = JSON.parse(safeGet('signcoach_progress_v1', '{}'))?.xp || 0;
    return xp >= 500 ? 'intermediate' : 'beginner';
  } catch {
    return 'beginner';
  }
}

/**
 * useTutor — communication avec le tuteur pédagogique (FastAPI : RAG + Gemini/Groq + expert local).
 *
 * Le message local (useRecognition) s'affiche immédiatement à chaque frame ;
 * le conseil du tuteur IA arrive ensuite (quelques secondes) et s'affiche à part,
 * avec le moteur qui l'a produit (Gemini, Groq ou expert local de secours).
 */
export function useTutor() {
  const [aiFeedback, setAiFeedback] = useState(null); // { message, engine, engineLabel, latencyMs, sign }
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [engineStatus, setEngineStatus] = useState('Moteur Prêt');
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    // Page HTTPS + backend HTTP = requête bloquée (mixed content) : inutile de sonder.
    const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const isHttpBackend = BACKEND_URL.startsWith('http://');
    if (isHttpsPage && isHttpBackend) return undefined;

    const probe = () => {
      fetch(`${BACKEND_URL}/health`, { signal: timeoutSignal(3000), cache: 'no-store' })
        .then(r => setIsBackendOnline(r.ok))
        .catch(() => setIsBackendOnline(false));
    };
    probe();
    const id = setInterval(probe, 30000);
    return () => clearInterval(id);
  }, []);

  /**
   * Appelle POST /feedback.
   * @param {object} attempt
   * @param {string} attempt.targetSign       signe cible (ex. 'A', 'HELLO')
   * @param {string} attempt.detectedSign     signe / forme détecté localement
   * @param {number} attempt.confidence       confiance — accepte [0,1] ou un pourcentage [0,100]
   * @param {object} attempt.fingerMatches    { thumb, index, middle, ring, pinky } (booléens)
   * @param {number|null} attempt.movementSimilarity  [0,1] ou null pour un signe statique
   * @returns {Promise<object|null>} réponse du tuteur ou null
   */
  const fetchTutorFeedback = useCallback(async ({
    targetSign,
    detectedSign,
    confidence,
    fingerMatches,
    movementSimilarity = null,
  }) => {
    if (inFlightRef.current) return null; // une seule requête à la fois
    inFlightRef.current = true;
    setIsAiLoading(true);
    setEngineStatus('Consultation IA...');

    // Le backend exige une confiance dans [0, 1] (sinon HTTP 422).
    let conf = Number(confidence) || 0;
    if (conf > 1) conf /= 100;
    conf = Math.min(1, Math.max(0, conf));
    const move = movementSimilarity === null || movementSimilarity === undefined
      ? null
      : Math.min(1, Math.max(0, Number(movementSimilarity) || 0));
    const fingers = {};
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      fingers[f] = Boolean(fingerMatches?.[f]);
    }

    try {
      const response = await fetch(`${BACKEND_URL}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: timeoutSignal(FEEDBACK_TIMEOUT_MS),
        body: JSON.stringify({
          target_sign: targetSign,
          detected_sign: detectedSign || '—',
          confidence: conf,
          finger_matches: fingers,
          movement_similarity: move,
          learner_level: getLearnerLevel(),
          session_id: getSessionId(),
        }),
      });

      if (!response.ok) {
        throw new Error(`Backend /feedback a retourné HTTP ${response.status}`);
      }

      const data = await response.json();
      const message = data?.tutor_feedback || '';
      const result = {
        message,
        engine: data?.engine || 'unknown',
        engineLabel: ENGINE_LABELS[data?.engine] || data?.engine || 'IA',
        latencyMs: data?.latency_ms ?? null,
        isSuccess: Boolean(data?.is_success),
        sign: targetSign,
      };
      if (message) setAiFeedback(result);
      setIsBackendOnline(true);
      setEngineStatus(`Tuteur IA : ${result.engineLabel}`);
      return result;
    } catch (err) {
      console.warn('[useTutor] Erreur appel backend feedback :', err);
      setEngineStatus('Tuteur IA hors ligne');
      setIsBackendOnline(false);
      return null;
    } finally {
      inFlightRef.current = false;
      setIsAiLoading(false);
    }
  }, []);

  const clearAiFeedback = useCallback(() => setAiFeedback(null), []);

  return {
    aiFeedback,
    isAiLoading,
    engineStatus,
    setEngineStatus,
    fetchTutorFeedback,
    clearAiFeedback,
    isBackendOnline,
  };
}
