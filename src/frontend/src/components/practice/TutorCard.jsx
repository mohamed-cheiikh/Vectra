import React from 'react';

export default function TutorCard({ tutorBadge, tutorMessage, isValidated }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-light)',
      borderRadius: '20px',
      padding: '16px',
      backdropFilter: 'blur(20px)',
      display: 'flex',
      alignItems: 'center',
      gap: '12px'
    }}>
      <div style={{
        width: '42px', height: '42px', borderRadius: '12px',
        background: 'rgba(0, 240, 255, 0.15)', border: '1px solid var(--primary)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '20px', flexShrink: 0
      }}>
        🤖
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
          <span style={{ fontSize: '12px', fontWeight: 800, color: '#fff' }}>Tuteur Intelligent</span>
          <span style={{ fontSize: '12px', fontWeight: 700, color: isValidated ? '#10e599' : 'var(--primary)' }}>
            {tutorBadge}
          </span>
        </div>
        <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: 1.45 }}>
          {tutorMessage}
        </p>
      </div>
    </div>
  );
}
