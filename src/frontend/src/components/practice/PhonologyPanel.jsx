import React from 'react';

export default function PhonologyPanel({ evaluationChecks }) {
  if (!evaluationChecks || evaluationChecks.length === 0) return null;
  const checks = evaluationChecks.filter(c => c.id !== 'presence');
  if (checks.length === 0) return null;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: '6px',
      borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px'
    }}>
      <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        Critères Phonologiques Complémentaires
      </span>
      {checks.map(check => (
        <div key={check.id} style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '6px 10px', borderRadius: '8px',
          background: check.passed ? 'rgba(16, 229, 153, 0.06)' : 'rgba(255, 180, 0, 0.08)',
          border: `1px solid ${check.passed ? 'rgba(16, 229, 153, 0.25)' : 'rgba(255, 180, 0, 0.3)'}`
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '72%' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>{check.label}</span>
            <span style={{ fontSize: '11px', color: check.passed ? '#10e599' : '#ffb400' }}>{check.hint}</span>
          </div>
          <span style={{
            fontSize: '11px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px',
            background: check.passed ? 'rgba(16, 229, 153, 0.2)' : 'rgba(255, 180, 0, 0.2)',
            color: check.passed ? '#10e599' : '#ffb400',
            border: `1px solid ${check.passed ? '#10e599' : '#ffb400'}`
          }}>
            {check.passed ? '✓ Validé' : `${Math.round(check.value * 100)}%`}
          </span>
        </div>
      ))}
    </div>
  );
}
