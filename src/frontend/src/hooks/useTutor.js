import { useState, useEffect } from 'react';

// URL du backend tutor (configurable via variable d'environnement Vite)
// Par défaut : '/api', relayé par le serveur Vite vers FastAPI (voir vite.config.js).
// Même origine que la page → pas de blocage « mixed content » en HTTPS, y compris sur téléphone.
const BACKEND_URL = import.meta.env?.VITE_BACKEND_URL || '/api';

/**
 * useTutor
 *
 * Gère la communication avec le backend tuteur :
 *  - État du message tuteur renvoyé par le backend
 *  - État du statut moteur IA
 *  - Fonction d'appel POST /feedback
 *
 * Note : dans la version actuelle, le message tuteur affiché dans l'UI
 * provient directement de la logique locale (useRecognition). Ce hook
 * est prévu pour les appels backend enrichis (explication LLM, Groq, etc.)
 * et peut être câblé à volonté depuis PracticeView.
 *
 * @returns {{ tutorMessage: string, engineStatus: string, fetchTutorFeedback: function }}
 */
export function useTutor() {
  const [tutorMessage, setTutorMessage] = useState('');
  const [engineStatus, setEngineStatus] = useState('Moteur Prêt');
  const [isBackendOnline, setIsBackendOnline] = useState(false);

  useEffect(() => {
    // Skip probe when page is HTTPS but backend URL is HTTP (mixed-content block)
    const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const isHttpBackend = BACKEND_URL.startsWith('http://');
    if (isHttpsPage && isHttpBackend) return;

    const probe = () => {
      fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(3000) })
        .then(r => { if (r.ok) setIsBackendOnline(true); })
        .catch(() => setIsBackendOnline(false));
    };
    probe();
    const id = setInterval(probe, 30000);
    return () => clearInterval(id);
  }, []);

  /**
   * Appelle le backend /feedback pour obtenir un retour LLM enrichi.
   *
   * @param {string} targetSign            - signe cible (ex. 'A', 'HELLO')
   * @param {string} detectedSign          - signe détecté localement
   * @param {number} confidence            - score de confiance [0, 1]
   * @param {object} fingerMatches         - { thumb, index, middle, ring, pinky }
   * @param {number|null} movementSimilarity - similarité de mouvement [0, 1] ou null
   * @returns {Promise<string|null>}        - message enrichi ou null en cas d'erreur
   */
  const fetchTutorFeedback = async (
    targetSign,
    detectedSign,
    confidence,
    fingerMatches,
    movementSimilarity = null
  ) => {
    setEngineStatus('Consultation IA...');
    try {
      const response = await fetch(`${BACKEND_URL}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_sign: targetSign,
          detected_sign: detectedSign,
          confidence,
          finger_matches: fingerMatches,
          movement_similarity: movementSimilarity,
        }),
      });

      if (!response.ok) {
        throw new Error(`Backend /feedback a retourné HTTP ${response.status}`);
      }

      const data = await response.json();
      const message = data?.message || data?.feedback || '';
      if (message) {
        setTutorMessage(message);
      }
      setEngineStatus('Studio Opérationnel');
      return message || null;
    } catch (err) {
      console.warn('[useTutor] Erreur appel backend feedback :', err);
      setEngineStatus('Mode hors ligne');
      setIsBackendOnline(false);
      return null;
    }
  };

  return {
    tutorMessage,
    engineStatus,
    setEngineStatus,
    fetchTutorFeedback,
    isBackendOnline,
  };
}
