import React from 'react';
import { Sparkles, CheckCircle2, Bot, Loader2 } from 'lucide-react';

/**
 * Carte tuteur : message local instantané (moteur phonologique) + conseil du tuteur IA
 * (backend RAG : Gemini → Groq → expert local), avec le moteur réellement utilisé.
 */
export default function TutorCard({
  tutorBadge,
  tutorMessage,
  isValidated,
  aiFeedback = null,
  isAiLoading = false,
  isBackendOnline = false,
  canAsk = false,
  onAskAI,
}) {
  return (
    <div className={`tutor-card-compact ${isValidated ? 'validated' : ''}`}>
      <div className="tutor-card-top">
        <div className="tutor-card-label">
          {isValidated
            ? <CheckCircle2 size={14} color="var(--success)" />
            : <Sparkles size={14} color="var(--accent)" />}
          <span>Tuteur Vectra</span>
        </div>
        <span className={`tutor-status-pill ${isValidated ? 'validated' : ''}`}>
          {tutorBadge}
        </span>
      </div>
      <p className="tutor-card-msg">
        {tutorMessage}
      </p>

      <div className="tutor-ai-block" aria-live="polite">
        <div className="tutor-ai-head">
          <span className="tutor-ai-title">
            <Bot size={13} /> Conseil du tuteur IA
            {aiFeedback && (
              <span className="tutor-ai-engine" title={aiFeedback.latencyMs != null ? `${Math.round(aiFeedback.latencyMs)} ms` : undefined}>
                {aiFeedback.engineLabel}
              </span>
            )}
          </span>
          <button
            type="button"
            className="tutor-ai-btn"
            onClick={onAskAI}
            disabled={!isBackendOnline || !canAsk || isAiLoading}
            title={!isBackendOnline ? 'Backend FastAPI non joignable (npm run backend)' : 'Demander un conseil au tuteur IA'}
          >
            {isAiLoading ? <Loader2 size={12} className="spin" /> : null}
            {isAiLoading ? 'Analyse…' : 'Demander'}
          </button>
        </div>
        <p className="tutor-ai-msg">
          {aiFeedback
            ? aiFeedback.message
            : !isBackendOnline
              ? 'Tuteur IA hors ligne : lancez le backend (npm run backend) pour recevoir des conseils détaillés.'
              : isAiLoading
                ? 'Le tuteur analyse votre essai…'
                : 'Le tuteur IA donne un conseil quand le signe est validé ou si vous bloquez quelques secondes.'}
        </p>
      </div>
    </div>
  );
}
