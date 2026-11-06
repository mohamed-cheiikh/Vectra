import React from 'react';
import { FINGER_SYMBOLS, EXPECTED_FINGER_STATES } from '../../data/constants.js';

export default function FingerGrid({ evalStatus, fingerMatches, detectedFingerStates, handshape }) {
  const hasHand = evalStatus !== 'no_hand' && Object.keys(detectedFingerStates).length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {Object.entries(FINGER_SYMBOLS).map(([key, item]) => {
        const isMatched = hasHand && Boolean(fingerMatches[key]);
        const expected = EXPECTED_FINGER_STATES[handshape]?.[key] || 'folded';
        const detected = detectedFingerStates[key] || 'folded';

        let cardBg = 'rgba(255, 255, 255, 0.03)';
        let cardBorder = 'rgba(255, 255, 255, 0.08)';
        let symbolColor = '#64748b';
        let badgeBg = 'rgba(255, 255, 255, 0.06)';
        let badgeColor = '#94a3b8';
        let badgeBorder = 'rgba(255, 255, 255, 0.12)';
        let badgeText = '⏳ En attente';
        let subText = `Cible: ${expected === 'extended' ? 'Tendu' : 'Plié'}`;

        if (hasHand) {
          const detectedLabel = detected === 'extended' ? 'Tendu' : (detected === 'across_palm' ? 'En travers' : 'Plié');
          if (isMatched) {
            cardBg = 'rgba(16, 229, 153, 0.08)'; cardBorder = 'rgba(16, 229, 153, 0.35)';
            symbolColor = '#10e599';
            badgeBg = 'rgba(16, 229, 153, 0.20)'; badgeColor = '#10e599'; badgeBorder = 'rgba(16, 229, 153, 0.45)';
            badgeText = '✓ Conforme'; subText = `Actuel: ${detectedLabel}`;
          } else {
            cardBg = 'rgba(255, 77, 109, 0.09)'; cardBorder = 'rgba(255, 77, 109, 0.35)';
            symbolColor = '#ff4d6d';
            badgeBg = 'rgba(255, 77, 109, 0.25)'; badgeColor = '#ff859d'; badgeBorder = 'rgba(255, 77, 109, 0.45)';
            if (detected === 'extended' && expected !== 'extended') badgeText = '✕ À Plier';
            else if (detected !== 'extended' && expected === 'extended') badgeText = '✕ À Tendre';
            else if (key === 'thumb' && expected === 'across_palm') badgeText = '✕ Rentrer le pouce';
            else badgeText = '✕ À Ajuster';
            subText = `Actuel: ${detectedLabel}`;
          }
        }

        return (
          <div key={key} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 12px', borderRadius: '10px',
            background: cardBg, border: `1px solid ${cardBorder}`, transition: 'all 0.2s ease'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '15px', color: symbolColor, fontWeight: 900 }}>{item.symbol}</span>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>{item.name}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: hasHand && !isMatched ? '#ff859d' : 'var(--text-ghost)' }}>
                {subText}
              </span>
              <span style={{
                padding: '2px 8px', borderRadius: '5px', fontSize: '12px', fontWeight: 800,
                background: badgeBg, color: badgeColor, border: `1px solid ${badgeBorder}`,
                display: 'flex', alignItems: 'center', gap: '3px'
              }}>
                {badgeText}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
