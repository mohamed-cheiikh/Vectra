/**
 * SignCoach MR — Automate Temporel & Analyseur de Trajectoires Dynamiques (Phase 2 & 3)
 * Gère une fenêtre glissante (~60 frames, 2s) avec lissage One-Euro,
 * et évalue les mouvements : double tapotement (WATER, NAME), cercles (PLEASE, SORRY),
 * élévation (HELP), et hochement (YES).
 */

import { SIGN_SPECIFICATIONS } from './sign_specifications.js';

export class TemporalTracker {
  constructor(windowCapacity = 75) {
    this.capacity = windowCapacity;
    this.history = []; // Array<{ timestamp, hands, body, metrics }>
    this.tapState = { lastContact: false, tapCount: 0, lastTapTime: 0 };
    this.nodState = { peakCount: 0, lastPeakTime: 0, lastDir: 0 };
  }

  /**
   * Ajoute une frame au tampon glissant avec horodatage
   */
  pushFrame({ timestamp = performance.now(), hands = [], body = null }) {
    if (this.history.length >= this.capacity) {
      this.history.shift();
    }

    const primaryHand = hands[0] || null;
    const secondaryHand = hands[1] || null;

    let metrics = null;
    if (body && body.handMetrics && body.handMetrics[0]) {
      metrics = body.handMetrics[0];
    } else if (primaryHand) {
      const lms = primaryHand.landmarks || primaryHand;
      metrics = {
        wrist: lms[0],
        indexTip: lms[8],
        palmCenter: lms[9],
        distToChin: body?.chin ? Math.hypot(lms[8].x - body.chin.x, lms[8].y - body.chin.y) / (body.scale || 0.15) : 1.0,
        distToForehead: body?.forehead ? Math.hypot(lms[8].x - body.forehead.x, lms[8].y - body.forehead.y) / (body.scale || 0.15) : 1.0,
        distToSternum: body?.sternum ? Math.hypot(lms[9].x - body.sternum.x, lms[9].y - body.sternum.y) / (body.scale || 0.15) : 1.0
      };
    }

    this.history.push({
      timestamp,
      primaryHand,
      secondaryHand,
      body,
      metrics
    });
  }

  /**
   * Réinitialise l'historique lors d'un changement de signe
   */
  reset() {
    this.history = [];
    this.tapState = { lastContact: false, tapCount: 0, lastTapTime: 0 };
    this.nodState = { peakCount: 0, lastPeakTime: 0, lastDir: 0 };
  }

  /**
   * Alias de mise à jour fluide par frame
   */
  update(hands = [], body = null, timestamp = performance.now()) {
    return this.pushFrame({ timestamp, hands, body });
  }

  /**
   * Résumé du mouvement pour le signe cible
   */
  getMotionSummary(signSpecOrKey) {
    let spec = signSpecOrKey;
    if (typeof signSpecOrKey === 'string') {
      spec = SIGN_SPECIFICATIONS[signSpecOrKey] || { movement: { type: 'none' } };
    }
    return this.evaluateMotion(spec);
  }

  /**
   * Analyse le mouvement selon le signe cible
   * @param {Object} signSpec Spécification du signe
   * @returns {Object} { isCompleted, motionProgress, tapCount, motionType }
   */
  evaluateMotion(signSpec) {
    if (!signSpec || !signSpec.movement || signSpec.movement.type === 'none') {
      return { isCompleted: true, motionProgress: 1.0, motionType: 'none' };
    }

    const motionType = signSpec.movement.type;

    if (this.history.length < 8) {
      return { isCompleted: false, motionProgress: 0.25, motionType, hint: 'Stabilisation...' };
    }

    switch (motionType) {
      case 'double_tap':
        return this.analyzeDoubleTap('distToChin', signSpec.movement.contactThresholdBodyScale || 0.42);

      case 'double_tap_cross':
        return this.analyzeDoubleTapCross();

      case 'circular_motion':
        return this.analyzeCircularMotion(signSpec.movement.minRadiusBodyScale || 0.06);

      case 'upward_elevation':
        return this.analyzeUpwardElevation(signSpec.movement.minElevationDelta || 0.06);

      case 'wrist_nod':
        return this.analyzeWristNod(signSpec.movement.minNodAmplitude || 0.05);

      case 'forward_downward_arc':
      case 'salute_outward':
        return this.analyzeForwardArc(motionType);

      default:
        return { isCompleted: true, motionProgress: 0.90, motionType };
    }
  }

  /**
   * Détecteur de double tapotement (ex: WATER au menton)
   */
  analyzeDoubleTap(distKey = 'distToChin', threshold = 0.38) {
    const now = performance.now();
    // Fenêtre temporelle récente (1.6 seconde max)
    const recent = this.history.filter(f => now - f.timestamp < 1600 && f.metrics);
    if (recent.length < 10) {
      return { isCompleted: false, motionProgress: 0.30, tapCount: 0 };
    }

    let taps = 0;
    let inContact = false;
    let lastTapTimestamp = 0;

    for (let i = 0; i < recent.length; i++) {
      const d = recent[i].metrics?.[distKey] ?? 999;
      const isClose = d <= threshold;

      if (isClose && !inContact) {
        // Début de contact
        if (recent[i].timestamp - lastTapTimestamp > 150) { // Anti-rebond 150ms
          taps++;
          lastTapTimestamp = recent[i].timestamp;
        }
        inContact = true;
      } else if (!isClose && inContact) {
        // Relâchement (doigt s'éloigne du menton)
        if (d > threshold * 1.20) {
          inContact = false;
        }
      }
    }

    // Le signe est complété dès que 2 tapotements sont identifiés
    const isCompleted = taps >= 2;
    const motionProgress = isCompleted ? 1.0 : (taps === 1 ? 0.65 : 0.25);

    return {
      isCompleted,
      motionProgress,
      tapCount: taps,
      motionType: 'double_tap'
    };
  }

  /**
   * Détecteur de tapotement croisé entre 2 mains (ex: NAME)
   */
  analyzeDoubleTapCross() {
    const now = performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1600 && f.primaryHand && f.secondaryHand);
    if (recent.length < 10) {
      return { isCompleted: false, motionProgress: 0.30, tapCount: 0 };
    }

    let taps = 0;
    let inContact = false;
    let lastTapTimestamp = 0;

    for (let i = 0; i < recent.length; i++) {
      const h1 = recent[i].primaryHand.landmarks || recent[i].primaryHand;
      const h2 = recent[i].secondaryHand.landmarks || recent[i].secondaryHand;
      if (!h1 || !h2) continue;

      // Distance entre les bouts des index des deux mains
      const tipDist = Math.hypot(h1[8].x - h2[8].x, h1[8].y - h2[8].y);
      const isClose = tipDist < 0.16;

      if (isClose && !inContact) {
        if (recent[i].timestamp - lastTapTimestamp > 200) {
          taps++;
          lastTapTimestamp = recent[i].timestamp;
        }
        inContact = true;
      } else if (!isClose && inContact && tipDist > 0.22) {
        inContact = false;
      }
    }

    const isCompleted = taps >= 2;
    const motionProgress = isCompleted ? 1.0 : (taps === 1 ? 0.65 : 0.25);

    return {
      isCompleted,
      motionProgress,
      tapCount: taps,
      motionType: 'double_tap_cross'
    };
  }

  /**
   * Détecteur de mouvement circulaire sur la poitrine (ex: PLEASE, SORRY)
   */
  analyzeCircularMotion(minRadius = 0.05) {
    const now = performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1800 && f.metrics?.palmCenter);
    if (recent.length < 15) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'circular_motion' };
    }

    const pts = recent.map(f => f.metrics.palmCenter);
    let minX = 999, maxX = -999, minY = 999, maxY = -999;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const width = maxX - minX;
    const height = maxY - minY;
    const aspect = width > 0 && height > 0 ? width / height : 0;

    // Calcul de l'aire signée / courbure cumulée
    let windingAngle = 0;
    for (let i = 2; i < pts.length; i++) {
      const v1x = pts[i - 1].x - pts[i - 2].x;
      const v1y = pts[i - 1].y - pts[i - 2].y;
      const v2x = pts[i].x - pts[i - 1].x;
      const v2y = pts[i].y - pts[i - 1].y;

      const cross = v1x * v2y - v1y * v2x;
      const dot = v1x * v2x + v1y * v2y;
      windingAngle += Math.atan2(cross, dot);
    }

    const hasGoodSpan = (width >= minRadius * 0.75 && height >= minRadius * 0.75);
    const hasCircularAspect = (aspect >= 0.35 && aspect <= 2.5);
    const hasRotation = Math.abs(windingAngle) >= Math.PI * 0.8; // Au moins 3/8 de tour complet

    const isCompleted = hasGoodSpan && hasCircularAspect && hasRotation;
    const motionProgress = isCompleted ? 1.0 : (hasGoodSpan && Math.abs(windingAngle) > 0.7 ? 0.70 : 0.40);

    return {
      isCompleted,
      motionProgress,
      motionType: 'circular_motion'
    };
  }

  /**
   * Détecteur d'élévation verticale (ex: HELP)
   */
  analyzeUpwardElevation(minElevation = 0.06) {
    const now = performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1500 && f.metrics?.wrist);
    if (recent.length < 12) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'upward_elevation' };
    }

    const startY = recent[0].metrics.wrist.y;
    const endY = recent[recent.length - 1].metrics.wrist.y;
    // Sur l'écran, monter correspond à une diminution de Y
    const upwardDelta = startY - endY;

    const isCompleted = (upwardDelta >= minElevation);
    const motionProgress = isCompleted ? 1.0 : Math.max(0.30, Math.min(0.85, upwardDelta / minElevation));

    return {
      isCompleted,
      motionProgress,
      motionType: 'upward_elevation'
    };
  }

  /**
   * Détecteur de hochement de poignet (ex: YES)
   */
  analyzeWristNod(minAmplitude = 0.04) {
    const now = performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1600 && f.metrics?.wrist && f.metrics?.indexTip);
    if (recent.length < 12) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'wrist_nod' };
    }

    // Calcul de l'angle du vecteur poignet -> indexTip
    const angles = recent.map(f => {
      const w = f.metrics.wrist;
      const t = f.metrics.indexTip;
      return Math.atan2(t.y - w.y, t.x - w.x);
    });

    let nods = 0;
    let dir = 0; // 1 = descend, -1 = monte
    for (let i = 1; i < angles.length; i++) {
      const diff = angles[i] - angles[i - 1];
      if (diff > minAmplitude * 0.7 && dir !== 1) {
        dir = 1;
        nods++;
      } else if (diff < -minAmplitude * 0.7 && dir !== -1) {
        dir = -1;
      }
    }

    const isCompleted = nods >= 2;
    const motionProgress = isCompleted ? 1.0 : (nods === 1 ? 0.65 : 0.35);

    return {
      isCompleted,
      motionProgress,
      motionType: 'wrist_nod'
    };
  }

  /**
   * Détecteur d'arc vers l'avant (ex: THANK_YOU, HELLO)
   */
  analyzeForwardArc(type) {
    const now = performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1500 && f.metrics?.indexTip);
    if (recent.length < 10) {
      return { isCompleted: false, motionProgress: 0.40, motionType: type };
    }

    const start = recent[0].metrics.indexTip;
    const end = recent[recent.length - 1].metrics.indexTip;

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const displacement = Math.hypot(dx, dy);

    const isCompleted = displacement >= 0.06;
    const motionProgress = isCompleted ? 1.0 : Math.max(0.35, displacement / 0.06);

    return {
      isCompleted,
      motionProgress,
      motionType: type
    };
  }
}
