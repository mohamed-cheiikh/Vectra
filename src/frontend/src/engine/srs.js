/**
 * SRS — Spaced Repetition System (algorithme SM-2)
 * Stockage dans localStorage sous la clé signcoach_progress_v1
 */

import { STATIC_ALPHABET, PRACTICE_WORDS } from '../data/constants.js';

const STORAGE_KEY = 'signcoach_progress_v1';

function loadStore() {
  try {
    const raw = (typeof localStorage !== 'undefined' ? localStorage : null)?.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { v: 1, signs: {}, xp: 0, level: 1, streak: 0, lastActivity: 0, badges: [], xpSources: { practice: 0, receptive: 0, minimalPairs: 0 }, recentValidationTimes: [] };
}

function saveStore(store) {
  try {
    (typeof localStorage !== 'undefined' ? localStorage : null)?.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (_) {}
}

function defaultSignEntry() {
  return { easiness: 2.5, interval: 1, repetitions: 0, nextReview: Date.now(), lastScore: 0 };
}

export const SRS = {
  _store: null,

  _load() {
    if (!this._store) this._store = loadStore();
    return this._store;
  },

  _save() {
    saveStore(this._store);
  },

  initSign(signId) {
    const store = this._load();
    if (!store.signs[signId]) {
      store.signs[signId] = defaultSignEntry();
      this._save();
    }
  },

  recordResult(signId, score) {
    const store = this._load();
    if (!store.signs[signId]) store.signs[signId] = defaultSignEntry();
    const entry = store.signs[signId];

    const quality = Math.min(5, Math.max(0, Math.floor(score * 5)));
    entry.lastScore = score;

    if (quality >= 3) {
      entry.repetitions += 1;
      if (entry.repetitions === 1) {
        entry.interval = 1;
      } else if (entry.repetitions === 2) {
        entry.interval = 6;
      } else {
        entry.interval = Math.round(entry.interval * entry.easiness);
      }
      // SM-2 easiness update
      entry.easiness = Math.max(1.3, entry.easiness + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    } else {
      entry.repetitions = 0;
      entry.interval = 1;
      entry.easiness = Math.max(1.3, entry.easiness - 0.2);
    }

    entry.nextReview = Date.now() + entry.interval * 86400000;
    this._save();
  },

  getToReview() {
    const store = this._load();
    const now = Date.now();
    return Object.entries(store.signs)
      // Ignore les signes qui ne sont plus proposés (anciens mots sans vidéo encore en mémoire)
      .filter(([id, e]) => e.nextReview <= now && (STATIC_ALPHABET.includes(id) || PRACTICE_WORDS.includes(id)))
      .sort((a, b) => a[1].nextReview - b[1].nextReview)
      .map(([id]) => id);
  },

  getStats(signId) {
    const store = this._load();
    return store.signs[signId] || defaultSignEntry();
  },

  // Expose store reference for Progress / Gamification
  getStore() {
    return this._load();
  },

  saveStore() {
    this._save();
  }
};
