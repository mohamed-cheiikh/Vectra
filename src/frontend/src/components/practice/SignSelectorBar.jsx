import React, { useState, useEffect } from 'react';
import { STATIC_ALPHABET, PRACTICE_WORDS } from '../../data/constants.js';
import { Gamification } from '../../engine/gamification.js';

function masteryDotColor(score) {
  if (!score) return null;
  if (score >= 0.8) return '#10e599';
  if (score >= 0.5) return '#fbbf24';
  return '#ff4d6d';
}

export default function SignSelectorBar({
  targetSign,
  selectedCategory,
  isCameraActive,
  engineStatus,
  masteryMap = {},
  onSelectSign,
  onSelectCategory,
}) {
  const [gameState, setGameState] = useState(() => Gamification.getState());

  useEffect(() => {
    const onXP = () => setGameState(Gamification.getState());
    window.addEventListener('signcoach-xp', onXP);
    return () => window.removeEventListener('signcoach-xp', onXP);
  }, []);
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      flexWrap: 'wrap', gap: '16px',
      background: 'rgba(13, 19, 34, 0.65)', border: '1px solid rgba(255, 255, 255, 0.08)',
      borderRadius: '16px', padding: '12px 20px', backdropFilter: 'blur(16px)'
    }}>
      {/* Title & Status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(0, 240, 255, 0.15)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontWeight: 800 }}>
          🤟
        </div>
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: '#fff' }}>
            Studio Réalité Mixte
          </h1>
          <span style={{ fontSize: '11px', color: 'var(--text-ghost)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isCameraActive ? '#10e599' : '#64748b' }} />
            {engineStatus}
          </span>
        </div>
        {/* Streak & Level mini-badge */}
        <div style={{ display: 'flex', gap: '6px', marginLeft: '4px' }}>
          {gameState.streak > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 8px', borderRadius: '20px', background: 'rgba(255,120,73,0.15)', border: '1px solid rgba(255,120,73,0.35)', fontSize: '11px', fontWeight: 700, color: '#ff7849' }}>
              🔥 {gameState.streak}j
            </span>
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 8px', borderRadius: '20px', background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.25)', fontSize: '11px', fontWeight: 700, color: 'var(--primary,#00f0ff)' }}>
            Niv.{gameState.level}
          </span>
        </div>
      </div>

      {/* Category tabs */}
      <div style={{ display: 'flex', background: 'rgba(6, 8, 15, 0.7)', padding: '4px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
        {[
          { id: 'alphabet', label: 'Alphabet (A-Z)', defaultSign: 'A' },
          { id: 'words', label: `Mots (${PRACTICE_WORDS.length})`, defaultSign: 'HELLO' },
        ].map(tab => (
          <button key={tab.id}
            onClick={() => onSelectCategory(tab.id, tab.defaultSign)}
            style={{
              padding: '6px 14px', borderRadius: '7px', border: 'none',
              background: selectedCategory === tab.id ? 'var(--primary)' : 'transparent',
              color: selectedCategory === tab.id ? '#040810' : 'var(--text-muted)',
              fontWeight: 700, fontSize: '12px', cursor: 'pointer', transition: 'all 0.2s ease'
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sign rail */}
      <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', maxWidth: '100%', padding: '4px 0', scrollbarWidth: 'none' }}>
        {(selectedCategory === 'alphabet' ? STATIC_ALPHABET : PRACTICE_WORDS).map(s => {
          const isTarget = s === targetSign;
          return (
            <button key={s} onClick={() => onSelectSign(s)} style={{
              padding: '6px 12px', borderRadius: '8px', flexShrink: 0,
              border: isTarget ? '1.5px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.08)',
              background: isTarget ? 'rgba(0, 240, 255, 0.2)' : 'rgba(255, 255, 255, 0.03)',
              color: isTarget ? '#fff' : 'var(--text-muted)',
              fontWeight: 800, fontSize: '13px', cursor: 'pointer',
              boxShadow: isTarget ? '0 0 12px rgba(0, 240, 255, 0.3)' : 'none',
              transition: 'all 0.15s ease'
            }}>
                {s.replace(/_/g, ' ')}
              {masteryDotColor(masteryMap[s]) && (
                <span style={{ display: 'block', width: '5px', height: '5px', borderRadius: '50%', background: masteryDotColor(masteryMap[s]), margin: '2px auto 0' }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
