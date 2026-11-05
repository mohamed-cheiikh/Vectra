/**
 * Gamification — XP, séries quotidiennes, 8 badges
 * Partage le store signcoach_progress_v1 avec SRS et Progress
 */

import { SRS } from './srs.js';

const BADGE_DEFS = [
  { id: 'first_sign',      label: 'Premier Signe',      icon: 'Award',      check: (s, store) => Object.values(s).some(v => v.successes >= 1) },
  { id: 'alphabet_master', label: 'Maître Alphabet',     icon: 'Star',       check: (s) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').every(l => s[l]?.avgScore >= 0.8) },
  { id: 'week_streak',     label: 'Semaine Parfaite',    icon: 'Flame',      check: (s, store) => store.streak >= 7 },
  { id: 'receptive_pro',   label: 'Pro de l\'Écoute',    icon: 'Headphones', check: (s, store) => (store.xpSources?.receptive || 0) >= 100 },
  { id: 'minimal_pair',    label: 'Expert Paires',       icon: 'GitMerge',   check: (s, store) => (store.xpSources?.minimalPairs || 0) >= 200 },
  { id: 'phonology_ace',   label: 'As de Phonologie',   icon: 'Target',     check: (s) => Object.values(s).some(v => v.paramScores && Object.values(v.paramScores).every(p => p >= 0.9)) },
  { id: 'speed_signer',    label: 'Signeur Rapide',      icon: 'Zap',        check: (s, store) => { const t = store.recentValidationTimes || []; if (t.length < 3) return false; const last3 = t.slice(-3); return (last3[2] - last3[0]) < 9000; } },
  { id: 'full_vocab',      label: 'Vocabulaire Complet', icon: 'BookOpen',   check: (s) => ['HELLO','THANK_YOU','PLEASE','HELP','SORRY','NAME','WATER','YES','MORE','I_LOVE_YOU','HOME','FAMILY','SCHOOL','FRIEND'].every(w => s[w]?.successes >= 1) },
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
      if (!store.badges.includes(def.id) && def.check(allStats, store)) {
        store.badges.push(def.id);
        newBadges.push(def.id);
      }
    }
    if (newBadges.length > 0) SRS.saveStore();
    return newBadges;
  },

  getState() {
    const store = SRS.getStore();
    return {
      xp: store.xp || 0,
      level: store.level || 1,
      streak: store.streak || 0,
      badges: store.badges || [],
      xpSources: store.xpSources || { practice: 0, receptive: 0, minimalPairs: 0 },
    };
  },

  getBadgeDefs() {
    return BADGE_DEFS;
  },

  recordValidationTime() {
    const store = SRS.getStore();
    if (!store.recentValidationTimes) store.recentValidationTimes = [];
    store.recentValidationTimes.push(Date.now());
    if (store.recentValidationTimes.length > 10) store.recentValidationTimes.shift();
    SRS.saveStore();
  },
};
