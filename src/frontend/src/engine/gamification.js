/**
 * Gamification — XP, séries quotidiennes, badges progressifs à 3 paliers
 * Partage le store signcoach_progress_v1 avec SRS et Progress
 */

import { SRS } from './srs.js';
import { PRACTICE_WORDS } from '../data/constants.js';

// Each badge has up to 3 tiers. The stored badge ID is `${id}_${tier.level}`.
// Legacy single badges (level 1 only) are migrated automatically.
const BADGE_DEFS = [
  {
    id: 'first_sign', label: 'Premier Signe', icon: 'Award',
    tiers: [
      { level: 1, label: 'Départ', threshold: 1 },
      { level: 2, label: 'Habitué', threshold: 5 },
      { level: 3, label: 'Vétéran', threshold: 20 },
    ],
    check: (s, store, tier) => Object.values(s).filter(v => v.successes >= 1).length >= tier.threshold,
    getValue: (s) => Object.values(s).filter(v => v.successes >= 1).length,
  },
  {
    id: 'alphabet_master', label: 'Maître Alphabet', icon: 'Star',
    tiers: [
      { level: 1, label: 'Bronze', threshold: 0.6 },
      { level: 2, label: 'Argent', threshold: 0.75 },
      { level: 3, label: 'Or', threshold: 0.9 },
    ],
    check: (s, tier) => {
      const scores = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => s[l]?.avgScore || 0);
      return scores.every(sc => sc >= tier.threshold);
    },
    getValue: (s) => {
      const scores = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => s[l]?.avgScore || 0);
      return Math.round(Math.min(...scores) * 100);
    },
  },
  {
    id: 'week_streak', label: 'Série Quotidienne', icon: 'Flame',
    tiers: [
      { level: 1, label: '3 jours', threshold: 3 },
      { level: 2, label: '7 jours', threshold: 7 },
      { level: 3, label: '30 jours', threshold: 30 },
    ],
    check: (s, store, tier) => (store.streak || 0) >= tier.threshold,
    getValue: (s, store) => store.streak || 0,
  },
  {
    id: 'receptive_pro', label: "Pro de l'Écoute", icon: 'Headphones',
    tiers: [
      { level: 1, label: 'Bronze', threshold: 50 },
      { level: 2, label: 'Argent', threshold: 200 },
      { level: 3, label: 'Or', threshold: 500 },
    ],
    check: (s, store, tier) => (store.xpSources?.receptive || 0) >= tier.threshold,
    getValue: (s, store) => store.xpSources?.receptive || 0,
  },
  {
    id: 'minimal_pair', label: 'Expert Paires', icon: 'GitMerge',
    tiers: [
      { level: 1, label: 'Bronze', threshold: 50 },
      { level: 2, label: 'Argent', threshold: 200 },
      { level: 3, label: 'Or', threshold: 500 },
    ],
    check: (s, store, tier) => (store.xpSources?.minimalPairs || 0) >= tier.threshold,
    getValue: (s, store) => store.xpSources?.minimalPairs || 0,
  },
  {
    id: 'phonology_ace', label: 'As de Phonologie', icon: 'Target',
    tiers: [
      { level: 1, label: 'Bronze', threshold: 1 },
      { level: 2, label: 'Argent', threshold: 3 },
      { level: 3, label: 'Or', threshold: 7 },
    ],
    check: (s, store, tier) => {
      const perfectSigns = Object.values(s).filter(v =>
        v.paramScores && Object.values(v.paramScores).every(p => p >= 0.9)
      ).length;
      return perfectSigns >= tier.threshold;
    },
    getValue: (s) => Object.values(s).filter(v =>
      v.paramScores && Object.values(v.paramScores).every(p => p >= 0.9)
    ).length,
  },
  {
    id: 'speed_signer', label: 'Signeur Rapide', icon: 'Zap',
    tiers: [
      { level: 1, label: 'Bronze', threshold: 9000 },
      { level: 2, label: 'Argent', threshold: 7000 },
      { level: 3, label: 'Or', threshold: 5000 },
    ],
    check: (s, store, tier) => {
      const t = store.recentValidationTimes || [];
      if (t.length < 3) return false;
      const last3 = t.slice(-3);
      return (last3[2] - last3[0]) < tier.threshold;
    },
    getValue: (s, store) => {
      const t = store.recentValidationTimes || [];
      if (t.length < 3) return null;
      const last3 = t.slice(-3);
      return last3[2] - last3[0];
    },
  },
  {
    id: 'full_vocab', label: 'Vocabulaire Complet', icon: 'BookOpen',
    tiers: [
      { level: 1, label: 'Bronze', threshold: 3 },
      { level: 2, label: 'Argent', threshold: 5 },
      { level: 3, label: 'Or', threshold: PRACTICE_WORDS.length }, // les 8 mots
    ],
    check: (s, store, tier) => PRACTICE_WORDS.filter(w => s[w]?.successes >= 1).length >= tier.threshold,
    getValue: (s) => PRACTICE_WORDS.filter(w => s[w]?.successes >= 1).length,
  },
];

export const Gamification = {
  addXP(amount, source = 'practice') {
    const store = SRS.getStore();
    store.xp = (store.xp || 0) + amount;
    store.level = 1 + Math.floor(store.xp / 100);
    if (!store.xpSources) store.xpSources = { practice: 0, receptive: 0, minimalPairs: 0 };
    store.xpSources[source] = (store.xpSources[source] || 0) + amount;
    SRS.saveStore();
    const newBadges = this.checkBadges(store.signStats || {});
    return { total: store.xp, level: store.level, newBadges };
  },

  updateStreak() {
    const store = SRS.getStore();
    const now = Date.now();
    const lastMs = store.lastActivity || 0;
    const todayDay = Math.floor(now / 86400000);
    const lastDay = Math.floor(lastMs / 86400000);
    const diff = todayDay - lastDay;
    if (diff === 0) {
      // same day — no change
    } else if (diff === 1) {
      store.streak = (store.streak || 0) + 1;
    } else {
      store.streak = 1;
    }
    store.lastActivity = now;
    SRS.saveStore();
  },

  checkBadges(allStats) {
    const store = SRS.getStore();
    if (!store.badges) store.badges = [];
    const newBadges = [];
    for (const def of BADGE_DEFS) {
      for (const tier of def.tiers) {
        const tierId = `${def.id}_${tier.level}`;
        if (!store.badges.includes(tierId) && def.check(allStats, store, tier)) {
          store.badges.push(tierId);
          newBadges.push(tierId);
        }
      }
    }
    if (newBadges.length > 0) SRS.saveStore();
    return newBadges;
  },

  getState() {
    const store = SRS.getStore();
    const todayDay = Math.floor(Date.now() / 86400000);
    const dailyValidations = store.dailyCountDay === todayDay ? (store.dailyValidations || 0) : 0;
    return {
      xp: store.xp || 0,
      level: store.level || 1,
      streak: store.streak || 0,
      badges: store.badges || [],
      xpSources: store.xpSources || { practice: 0, receptive: 0, minimalPairs: 0 },
      lastActivity: store.lastActivity || 0,
      dailyValidations,
    };
  },

  getBadgeDefs() {
    return BADGE_DEFS;
  },

  getBadgeProgress(allStats) {
    const store = SRS.getStore();
    return BADGE_DEFS.map(def => {
      const unlockedTierLevels = new Set((store.badges || [])
        .filter(b => b.startsWith(`${def.id}_`))
        .map(b => parseInt(b.split('_').pop(), 10)));
      const nextTier = def.tiers.find(t => !unlockedTierLevels.has(t.level));
      const current = def.getValue ? def.getValue(allStats, store) : null;
      return { id: def.id, current, nextTier: nextTier || null };
    });
  },

  recordValidationTime() {
    const store = SRS.getStore();
    if (!store.recentValidationTimes) store.recentValidationTimes = [];
    const now = Date.now();
    store.recentValidationTimes.push(now);
    if (store.recentValidationTimes.length > 10) store.recentValidationTimes.shift();

    // Daily validation counter — resets on day change
    const todayDay = Math.floor(now / 86400000);
    if (store.dailyCountDay !== todayDay) {
      store.dailyCountDay = todayDay;
      store.dailyValidations = 0;
    }
    store.dailyValidations = (store.dailyValidations || 0) + 1;

    SRS.saveStore();
  },
};
