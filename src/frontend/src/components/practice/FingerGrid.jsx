import React from 'react';
import { FINGER_SYMBOLS, EXPECTED_FINGER_STATES } from '../../data/constants.js';

const SHORT_NAMES = {
  thumb: 'Pouce',
  index: 'Index',
  middle: 'Maj.',
  ring: 'Ann.',
  pinky: 'Auric.'
};

export default function FingerGrid({ evalStatus, fingerMatches, detectedFingerStates, handshape }) {
  const hasHand = evalStatus !== 'no_hand' && Object.keys(detectedFingerStates).length > 0;

  return (
    <div className="finger-compact-grid">
      {Object.entries(FINGER_SYMBOLS).map(([key, item]) => {
        const isMatched = hasHand && Boolean(fingerMatches[key]);
        const expected = EXPECTED_FINGER_STATES[handshape]?.[key] || 'folded';
        const detected = detectedFingerStates[key] || 'folded';

        let stateClass = 'idle';
        let stateLabel = expected === 'extended' ? 'Tendre' : 'Plier';

        if (hasHand) {
          if (isMatched) {
            stateClass = 'matched';
            stateLabel = 'OK';
          } else {
            stateClass = 'mismatch';
            if (detected === 'extended' && expected !== 'extended') stateLabel = 'Plier';
            else if (detected !== 'extended' && expected === 'extended') stateLabel = 'Tendre';
            else stateLabel = 'Ajuster';
          }
        }

        return (
          <div key={key} className={`finger-compact-chip ${stateClass}`} title={`${item.name}: ${stateLabel}`}>
            <span className="finger-compact-sym">{item.symbol}</span>
            <span className="finger-compact-name">{SHORT_NAMES[key] || item.name}</span>
            <span className="finger-compact-state">{stateLabel}</span>
          </div>
        );
      })}
    </div>
  );
}
