import React from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';

export default function TutorCard({ tutorBadge, tutorMessage, isValidated }) {
  return (
    <div className={`tutor-card-compact ${isValidated ? 'validated' : ''}`}>
      <div className="tutor-card-top">
        <div className="tutor-card-label">
          {isValidated
            ? <CheckCircle2 size={14} color="var(--success)" />
            : <Sparkles size={14} color="var(--accent)" />}
          <span>Tuteur SignCoach</span>
        </div>
        <span className={`tutor-status-pill ${isValidated ? 'validated' : ''}`}>
          {tutorBadge}
        </span>
      </div>
      <p className="tutor-card-msg">
        {tutorMessage}
      </p>
    </div>
  );
}
