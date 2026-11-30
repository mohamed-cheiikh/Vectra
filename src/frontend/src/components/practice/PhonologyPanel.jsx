import React from 'react';

const SHORT_LABELS = {
  two_hands: '2 Mains',
  handshape: 'Forme',
  location: 'Position',
  orientation: 'Paume',
  movement: 'Mouvement',
  sequence_model: 'IA Séq.',
  alphabet_mlp: 'IA MLP',
  finger_alignment: 'Doigts'
};

export default function PhonologyPanel({ evaluationChecks }) {
  if (!evaluationChecks || evaluationChecks.length === 0) return null;
  const checks = evaluationChecks.filter(c => c.id !== 'presence');
  if (checks.length === 0) return null;

  return (
    <div className="phonology-compact-panel">
      <div className="phonology-compact-header">Paramètres Phonologiques</div>
      <div className="phonology-compact-list">
        {checks.map(check => (
          <div
            key={check.id}
            className={`phonology-compact-row ${check.passed ? 'passed' : 'pending'}`}
            title={check.hint}
          >
            <div className="phonology-row-left">
              <span className="phonology-row-title">{SHORT_LABELS[check.id] || check.label}</span>
              <span className="phonology-row-hint">{check.hint}</span>
            </div>
            <span className={`phonology-row-badge ${check.passed ? 'passed' : 'pending'}`}>
              {check.passed ? 'OK' : `${Math.round(check.value * 100)}%`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
