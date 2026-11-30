import React, { useState, useEffect } from 'react';
import { STATIC_ALPHABET, PRACTICE_WORDS } from '../../data/constants.js';
import { Gamification } from '../../engine/gamification.js';

function masteryDotColor(score) {
  if (!score) return null;
  if (score >= 0.8) return '#22c55e';
  if (score >= 0.5) return '#f59e0b';
  return '#ef4444';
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

  const signsList = selectedCategory === 'alphabet' ? STATIC_ALPHABET : PRACTICE_WORDS;

  return (
    <div className="sign-selector-bar">
      {/* Category Switch + Status */}
      <div className="selector-left">
        <div className="cat-switch">
          {[
            { id: 'alphabet', label: 'Alphabet (A-Z)', defaultSign: 'A' },
            { id: 'words', label: `Mots (${PRACTICE_WORDS.length})`, defaultSign: 'HELLO' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => onSelectCategory(tab.id, tab.defaultSign)}
              className={`cat-switch-btn ${selectedCategory === tab.id ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="status-chip hide-md" title={engineStatus}>
          <span className={`status-dot ${isCameraActive ? 'live' : ''}`} />
          <span>{isCameraActive ? 'Live' : 'Prêt'}</span>
          <span className="level-tag">Niv.{gameState.level}</span>
        </div>
      </div>

      {/* Sign Rail */}
      <div className="sign-rail" role="listbox" aria-label="Sélection du signe">
        {signsList.map(s => {
          const isTarget = s === targetSign;
          const dotColor = masteryDotColor(masteryMap[s]);
          return (
            <button
              key={s}
              onClick={() => onSelectSign(s)}
              className={`sign-rail-pill ${isTarget ? 'active' : ''}`}
            >
              <span>{s.replace(/_/g, ' ')}</span>
              {dotColor && (
                <span className="mastery-dot" style={{ background: dotColor }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
