/**
 * Progress — Suivi par signe + par paramètre phonologique
 * Debounce 500ms sur status=validated pour éviter le flood localStorage
 */

import { SRS } from './srs.js';

const PARAM_NAMES = ['handshape', 'location', 'orientation', 'movement', 'two_hands'];

const CHECK_ID_TO_PARAM = {
  finger_alignment: 'handshape',
  handshape: 'handshape',
  location: 'location',
  orientation: 'orientation',
  movement: 'movement',
  two_hands: 'two_hands',
};

function defaultSignStats() {
  return {
    attempts: 0,
    successes: 0,
    avgScore: 0,
    paramScores: { handshape: 0, location: 0, orientation: 0, movement: 0, two_hands: 0 },
  };
}

export const Progress = {
  _lastUpdateTime: 0,

  update(signId, evalResult) {
    if (evalResult.status !== 'validated') return;
    const now = Date.now();
    if (now - this._lastUpdateTime < 500) return;
    this._lastUpdateTime = now;

    const store = SRS.getStore();
    if (!store.signs) store.signs = {};
    if (!store.signStats) store.signStats = {};
    if (!store.signStats[signId]) store.signStats[signId] = defaultSignStats();

    const stats = store.signStats[signId];
    if (!stats.paramScores) {
      stats.paramScores = { handshape: 0, location: 0, orientation: 0, movement: 0, two_hands: 0 };
    }
    stats.attempts += 1;
    stats.successes += 1;

    // Rolling average score
    const prevAvg = stats.avgScore || 0;
    stats.avgScore = prevAvg + (evalResult.score - prevAvg) / stats.successes;

    // Per-parameter scores from checks array (supports check.param or check.id)
    if (evalResult.checks && evalResult.checks.length > 0) {
      for (const check of evalResult.checks) {
        const param = check.param || CHECK_ID_TO_PARAM[check.id];
        if (PARAM_NAMES.includes(param)) {
          const prev = stats.paramScores[param] || 0;
          const val = typeof check.value === 'number' ? check.value : (check.passed ? 1.0 : 0.0);
          stats.paramScores[param] = prev + (val - prev) / stats.successes;
        }
      }
    }

    SRS.recordResult(signId, evalResult.score);
  },

  updateReceptive(signId, correct) {
    const score = correct ? 1.0 : 0.2;
    SRS.recordResult(signId, score);

    const store = SRS.getStore();
    if (!store.signStats) store.signStats = {};
    if (!store.signStats[signId]) store.signStats[signId] = defaultSignStats();
    const stats = store.signStats[signId];
    stats.attempts += 1;
    if (correct) {
      stats.successes += 1;
      const prevAvg = stats.avgScore || 0;
      stats.avgScore = prevAvg + (score - prevAvg) / stats.successes;
    }
    SRS.saveStore();
  },

  updateMinimalPair(signId, score) {
    SRS.recordResult(signId, score);

    const store = SRS.getStore();
    if (!store.signStats) store.signStats = {};
    if (!store.signStats[signId]) store.signStats[signId] = defaultSignStats();
    const stats = store.signStats[signId];
    stats.attempts += 1;
    if (score >= 0.6) {
      stats.successes += 1;
      const prevAvg = stats.avgScore || 0;
      stats.avgScore = prevAvg + (score - prevAvg) / stats.successes;
    }
    SRS.saveStore();
  },

  getAll() {
    const store = SRS.getStore();
    return store.signStats || {};
  },

  getSignStats(signId) {
    const store = SRS.getStore();
    return (store.signStats || {})[signId] || defaultSignStats();
  },

  reset() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('signcoach_progress_v1');
    }
    SRS._store = null;
  },
};
