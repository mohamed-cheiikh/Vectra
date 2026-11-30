/**
 * SignCoach MR — Automate Temporel & Analyseur de Trajectoires Dynamiques
 * Gère une fenêtre glissante (~75 frames, ~2.5s) et évalue les mouvements ASL :
 * cercles (PLEASE, SORRY, FAMILY), double tapotement (WATER, EAT, HOME, MORE, FRIEND, SCHOOL, WORK),
 * tapotement croisé (NAME), élévation (HELP), hochement (YES), arc vers l'avant (THANK_YOU, HELLO, GOOD),
 * inclinaison (DRINK), retournement (BAD, HOT), agitation (PLAY, COLD), ouverture (BOOK), claquement (NO),
 * basculement (FINISH), maintien statique (LOVE).
 */

import { SIGN_SPECIFICATIONS } from './sign_specifications.js';

export class TemporalTracker {
  constructor(windowCapacity = 75) {
    this.capacity = windowCapacity;
    this.history = [];
    this.tapState = { lastContact: false, tapCount: 0, lastTapTime: 0 };
    this.nodState = { peakCount: 0, lastPeakTime: 0, lastDir: 0 };
  }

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
      const s = body?.scale || 0.18;
      metrics = {
        wrist: lms[0],
        thumbTip: lms[4],
        indexTip: lms[8],
        palmCenter: lms[9],
        distToChin: body?.chin ? Math.hypot(lms[8].x - body.chin.x, lms[8].y - body.chin.y) / s : 1.0,
        distToMouth: body?.mouth ? Math.hypot(lms[8].x - body.mouth.x, lms[8].y - body.mouth.y) / s : 1.0,
        distToForehead: body?.forehead ? Math.hypot(lms[8].x - body.forehead.x, lms[8].y - body.forehead.y) / s : 1.0,
        distToSternum: body?.sternum ? Math.hypot(lms[9].x - body.sternum.x, lms[9].y - body.sternum.y) / s : 1.0
      };
    }

    if (metrics && primaryHand) {
      const lms = primaryHand.landmarks || primaryHand;
      metrics.thumbTip = metrics.thumbTip || lms[4];
      metrics.middleTip = metrics.middleTip || lms[12];
      metrics.handSize = Math.hypot(lms[9].x - lms[0].x, lms[9].y - lms[0].y);
    }

    this.history.push({
      timestamp,
      primaryHand,
      secondaryHand,
      body,
      metrics
    });
  }

  reset() {
    this.history = [];
    this.tapState = { lastContact: false, tapCount: 0, lastTapTime: 0 };
    this.nodState = { peakCount: 0, lastPeakTime: 0, lastDir: 0 };
  }

  update(hands = [], body = null, timestamp = performance.now()) {
    return this.pushFrame({ timestamp, hands, body });
  }

  getMotionSummary(signSpecOrKey) {
    let spec = signSpecOrKey;
    if (typeof signSpecOrKey === 'string') {
      spec = SIGN_SPECIFICATIONS[signSpecOrKey] || { movement: { type: 'none' } };
    }
    return this.evaluateMotion(spec);
  }

  evaluateMotion(signSpec) {
    if (!signSpec || !signSpec.movement || signSpec.movement.type === 'none') {
      return { isCompleted: true, motionProgress: 1.0, motionType: 'none' };
    }

    const motionType = signSpec.movement.type;

    if (this.history.length < 6) {
      return { isCompleted: false, motionProgress: 0.25, motionType, hint: 'Stabilisation...' };
    }

    switch (motionType) {
      case 'double_tap': {
        if (signSpec.twoHands?.required) {
          return this.analyzeTwoHandsTap(signSpec.movement.contactThresholdBodyScale || 0.35);
        }
        const anchor = signSpec.movement.targetAnchor || signSpec.location?.targetAnchor || 'chin';
        const distKey = anchor === 'mouth' ? 'distToMouth' : 'distToChin';
        return this.analyzeDoubleTap(distKey, signSpec.movement.contactThresholdBodyScale || 0.50);
      }

      case 'double_tap_cross':
        return this.analyzeDoubleTapCross();

      case 'circular_motion':
        return this.analyzeCircularMotion(signSpec.movement.minRadiusBodyScale || 0.04);

      case 'upward_elevation':
        return this.analyzeUpwardElevation(signSpec.movement.minElevationDelta || 0.05);

      case 'wrist_nod':
        return this.analyzeWristNod(signSpec.movement.minNodAmplitude || 0.03);

      case 'forward_downward_arc':
      case 'salute_outward':
        return this.analyzeForwardArc(motionType);

      case 'tilting_to_mouth':
        return this.analyzeTiltOrFlip(motionType, 0.035);

      case 'flip_downward':
      case 'outward_flick':
        return this.analyzeTiltOrFlip(motionType, 0.04);

      case 'shake_lateral':
      case 'shake_body':
        return this.analyzeShake(motionType);

      case 'open_outward':
        return this.analyzeOpenOutward();

      case 'snapping_closure':
        return this.analyzeSnappingClosure();

      case 'static':
        return {
          isCompleted: this.history.length >= 10,
          motionProgress: Math.min(1.0, this.history.length / 10),
          motionType: 'static'
        };

      default:
        return { isCompleted: true, motionProgress: 0.90, motionType };
    }
  }

  /**
   * Détecteur de double tapotement sur ancre (WATER au menton, EAT à la bouche, HOME)
   */
  analyzeDoubleTap(distKey = 'distToChin', threshold = 0.50) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 2200 && f.metrics);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.30, tapCount: 0, motionType: 'double_tap' };
    }

    let taps = 0;
    let inContact = false;
    let lastTapTimestamp = 0;

    for (let i = 0; i < recent.length; i++) {
      const d = recent[i].metrics?.[distKey] ?? 999;
      const isClose = d <= threshold;

      if (isClose && !inContact) {
        if (recent[i].timestamp - lastTapTimestamp > 130) {
          taps++;
          lastTapTimestamp = recent[i].timestamp;
        }
        inContact = true;
      } else if (!isClose && inContact && d > threshold * 1.15) {
        inContact = false;
      }
    }

    // Secours : oscillation douce devant la zone
    if (taps < 2) {
      const dists = recent.map(f => f.metrics?.[distKey] ?? 999).filter(d => d < 1.2);
      if (dists.length >= 8) {
        let osc = 0;
        let dir = 0;
        for (let i = 1; i < dists.length; i++) {
          const delta = dists[i] - dists[i - 1];
          if (delta < -0.025 && dir !== -1) { dir = -1; osc++; }
          else if (delta > 0.025 && dir !== 1) { dir = 1; }
        }
        if (osc >= 2) taps = 2;
        else if (osc === 1 && taps === 0) taps = 1;
      }
    }

    const isCompleted = taps >= 2;
    const motionProgress = isCompleted ? 1.0 : (taps === 1 ? 0.65 : 0.30);

    return {
      isCompleted,
      motionProgress,
      tapCount: taps,
      motionType: 'double_tap'
    };
  }

  /**
   * Détecteur de double tapotement entre 2 mains (MORE, FRIEND, SCHOOL, WORK)
   */
  analyzeTwoHandsTap(thresholdBodyScale = 0.35) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 2200 && f.primaryHand && f.secondaryHand);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.30, tapCount: 0, motionType: 'double_tap' };
    }

    let taps = 0;
    let inContact = false;
    let lastTapTimestamp = 0;

    for (let i = 0; i < recent.length; i++) {
      const h1 = recent[i].primaryHand.landmarks || recent[i].primaryHand;
      const h2 = recent[i].secondaryHand.landmarks || recent[i].secondaryHand;
      if (!h1 || !h2) continue;

      const scale = recent[i].body?.scale || 0.20;
      const tipDist = Math.hypot(h1[8].x - h2[8].x, h1[8].y - h2[8].y) / scale;
      const palmDist = Math.hypot(h1[9].x - h2[9].x, h1[9].y - h2[9].y) / scale;
      const d = Math.min(tipDist, palmDist);

      const isClose = d <= thresholdBodyScale * 1.4;
      if (isClose && !inContact) {
        if (recent[i].timestamp - lastTapTimestamp > 140) {
          taps++;
          lastTapTimestamp = recent[i].timestamp;
        }
        inContact = true;
      } else if (!isClose && inContact && d > thresholdBodyScale * 1.65) {
        inContact = false;
      }
    }

    const isCompleted = taps >= 2;
    return {
      isCompleted,
      motionProgress: isCompleted ? 1.0 : (taps === 1 ? 0.65 : 0.30),
      tapCount: taps,
      motionType: 'double_tap'
    };
  }

  /**
   * Détecteur de tapotement croisé entre 2 mains (NAME).
   *
   * Dans NAME, les doigts H de la main dominante tapent EN TRAVERS des doigts de l'autre main :
   * les bouts des index ne se rapprochent presque pas (l'ancien critère « bouts d'index < 0,18 »
   * ne voyait donc pas les taps). On suit plutôt l'écart VERTICAL entre les doigts des deux mains,
   * normalisé par la taille de la main : chaque tap = descente puis remontée d'au moins TAP_AMPLITUDE.
   * L'ancien critère (rapprochement des bouts) est gardé en secours.
   */
  analyzeDoubleTapCross() {
    const TAP_AMPLITUDE = 0.12;   // en longueurs de paume
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 2600 && f.primaryHand && f.secondaryHand);
    if (recent.length < 6) {
      return { isCompleted: false, motionProgress: 0.30, tapCount: 0, motionType: 'double_tap_cross' };
    }

    const fingerY = (lms) => (lms[6].y + lms[10].y + lms[7].y + lms[11].y) / 4;
    const palmLen = (lms) => Math.hypot(lms[9].x - lms[0].x, lms[9].y - lms[0].y) || 0.1;

    // 1) Taps verticaux (descente / remontée de la main dominante sur l'autre)
    let tapsVertical = 0;
    let inContact = false;
    let peak = null;
    let trough = null;
    let lastTapTs = 0;
    let crossedFrames = 0;
    for (const frame of recent) {
      const h1 = frame.primaryHand.landmarks || frame.primaryHand;
      const h2 = frame.secondaryHand.landmarks || frame.secondaryHand;
      if (!h1 || !h2) continue;
      const scale = (palmLen(h1) + palmLen(h2)) / 2;
      const gap = Math.abs(fingerY(h2) - fingerY(h1)) / scale;

      // Doigts croisés (en X) : angle entre les deux index > ~30°
      const v1x = h1[8].x - h1[5].x, v1y = h1[8].y - h1[5].y;
      const v2x = h2[8].x - h2[5].x, v2y = h2[8].y - h2[5].y;
      const cos = Math.abs(v1x * v2x + v1y * v2y) / ((Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)) || 1);
      if (cos < 0.87) crossedFrames++;

      if (peak === null) { peak = gap; trough = gap; continue; }
      if (!inContact) {
        peak = Math.max(peak, gap);
        if (gap <= peak - TAP_AMPLITUDE && frame.timestamp - lastTapTs > 140) {
          tapsVertical++;
          lastTapTs = frame.timestamp;
          inContact = true;
          trough = gap;
        }
      } else {
        trough = Math.min(trough, gap);
        if (gap >= trough + TAP_AMPLITUDE) {
          inContact = false;
          peak = gap;
        }
      }
    }

    // 2) Secours : rapprochement des bouts d'index (ancien critère)
    let tapsTips = 0;
    let close = false;
    let lastTs = 0;
    for (const frame of recent) {
      const h1 = frame.primaryHand.landmarks || frame.primaryHand;
      const h2 = frame.secondaryHand.landmarks || frame.secondaryHand;
      const tipDist = Math.hypot(h1[8].x - h2[8].x, h1[8].y - h2[8].y);
      if (tipDist < 0.18 && !close) {
        if (frame.timestamp - lastTs > 160) { tapsTips++; lastTs = frame.timestamp; }
        close = true;
      } else if (close && tipDist > 0.22) {
        close = false;
      }
    }

    const taps = Math.max(tapsVertical, tapsTips);
    const isCrossed = crossedFrames >= recent.length * 0.4;
    const isCompleted = taps >= 2;
    return {
      isCompleted,
      motionProgress: isCompleted ? 1.0 : (taps === 1 ? 0.65 : 0.30),
      tapCount: taps,
      isCrossed,
      motionType: 'double_tap_cross'
    };
  }

  /**
   * Détecteur de mouvement circulaire robuste au bruit (PLEASE, SORRY, FAMILY)
   * Calcule l'angle balayé autour du centroïde de la trajectoire (insensible au jitter frame-à-frame).
   */
  analyzeCircularMotion(minRadius = 0.03) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 2200 && f.metrics?.palmCenter);
    if (recent.length < 10) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'circular_motion' };
    }

    const pts = recent.map(f => f.metrics.palmCenter);
    let minX = 999, maxX = -999, minY = 999, maxY = -999;
    let sumX = 0, sumY = 0;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      sumX += p.x;
      sumY += p.y;
    }

    const cx = sumX / pts.length;
    const cy = sumY / pts.length;
    const width = maxX - minX;
    const height = maxY - minY;
    const aspect = width > 0 && height > 0 ? width / height : 0;

    // Angle balayé autour du centroïde (élimine le bruit des vecteurs différentiels)
    let sweptAngle = 0;
    let prevVec = null;
    for (let i = 0; i < pts.length; i++) {
      const vx = pts[i].x - cx;
      const vy = pts[i].y - cy;
      const r = Math.hypot(vx, vy);
      if (r < 0.008) continue;

      if (prevVec) {
        const cross = prevVec.x * vy - prevVec.y * vx;
        const dot = prevVec.x * vx + prevVec.y * vy;
        sweptAngle += Math.atan2(cross, dot);
      }
      prevVec = { x: vx, y: vy };
    }

    const minSpan = Math.max(0.025, Math.min(minRadius, 0.04) * 0.75);
    const hasGoodSpan = (width >= minSpan && height >= minSpan);
    const hasCircularAspect = (aspect >= 0.25 && aspect <= 4.0);
    const hasRotation = Math.abs(sweptAngle) >= Math.PI * 0.65;

    const isCompleted = hasGoodSpan && hasCircularAspect && hasRotation;
    const angleProgress = Math.min(1.0, Math.abs(sweptAngle) / (Math.PI * 0.65));
    const motionProgress = isCompleted ? 1.0 : Math.max(0.35, Number((angleProgress * 0.7).toFixed(2)));

    return {
      isCompleted,
      motionProgress,
      motionType: 'circular_motion'
    };
  }

  /**
   * Détecteur d'élévation verticale (HELP)
   */
  analyzeUpwardElevation(minElevation = 0.05) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1800 && f.metrics?.wrist);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'upward_elevation' };
    }

    let maxYSoFar = -1;
    let maxUpwardDelta = 0;
    for (let i = 0; i < recent.length; i++) {
      const y = recent[i].metrics.wrist.y;
      if (y > maxYSoFar) maxYSoFar = y;
      const delta = maxYSoFar - y;
      if (delta > maxUpwardDelta) maxUpwardDelta = delta;
    }

    const req = Math.min(minElevation, 0.055);
    const isCompleted = (maxUpwardDelta >= req);
    const motionProgress = isCompleted ? 1.0 : Math.max(0.30, Math.min(0.85, maxUpwardDelta / req));

    return {
      isCompleted,
      motionProgress,
      motionType: 'upward_elevation'
    };
  }

  /**
   * Détecteur de hochement de poignet (YES)
   */
  analyzeWristNod(minAmplitude = 0.03) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 2000 && f.metrics?.wrist && f.metrics?.palmCenter);
    if (recent.length < 10) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'wrist_nod' };
    }

    const ys = recent.map(f => f.metrics.palmCenter.y);
    let minY = 999, maxY = -999;
    for (const y of ys) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    let nods = 0;
    let dir = 0;
    const stepThresh = Math.max(0.008, minAmplitude * 0.25);
    for (let i = 1; i < ys.length; i++) {
      const diff = ys[i] - ys[i - 1];
      if (diff > stepThresh && dir !== 1) {
        dir = 1;
        nods++;
      } else if (diff < -stepThresh && dir !== -1) {
        dir = -1;
      }
    }

    const hasSpan = (maxY - minY) >= 0.025;
    const isCompleted = hasSpan && nods >= 2;
    const motionProgress = isCompleted ? 1.0 : (nods >= 1 ? 0.65 : 0.35);

    return {
      isCompleted,
      motionProgress,
      motionType: 'wrist_nod'
    };
  }

  /**
   * Détecteur d'arc vers l'avant / salut (THANK_YOU, HELLO, GOOD)
   */
  analyzeForwardArc(type) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1800 && f.metrics?.palmCenter);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.40, motionType: type };
    }

    const end = recent[recent.length - 1].metrics;
    let maxDisp = 0;
    let maxScaleRatio = 1.0;
    for (let i = 0; i < recent.length - 2; i++) {
      const st = recent[i].metrics;
      const disp = Math.hypot(end.palmCenter.x - st.palmCenter.x, end.palmCenter.y - st.palmCenter.y);
      if (disp > maxDisp) maxDisp = disp;
      if (st.handSize > 0.02 && end.handSize > 0.02) {
        const ratio = end.handSize / st.handSize;
        if (ratio > maxScaleRatio) maxScaleRatio = ratio;
      }
    }

    const isCompleted = maxDisp >= 0.045 || maxScaleRatio >= 1.18;
    const motionProgress = isCompleted ? 1.0 : Math.max(0.35, Math.min(0.85, maxDisp / 0.045));

    return {
      isCompleted,
      motionProgress,
      motionType: type
    };
  }

  /**
   * Détecteur d'inclinaison / basculement (DRINK, BAD, HOT, FINISH)
   */
  analyzeTiltOrFlip(type, minDisp = 0.035) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1800 && f.metrics?.indexTip && f.metrics?.wrist);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.40, motionType: type };
    }

    const angles = recent.map(f => Math.atan2(f.metrics.indexTip.y - f.metrics.wrist.y, f.metrics.indexTip.x - f.metrics.wrist.x));
    let minA = 999, maxA = -999;
    let minY = 999, maxY = -999;
    for (let i = 0; i < angles.length; i++) {
      if (angles[i] < minA) minA = angles[i];
      if (angles[i] > maxA) maxA = angles[i];
      const y = recent[i].metrics.indexTip.y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const angleSpan = maxA - minA;
    const ySpan = maxY - minY;
    const isCompleted = angleSpan >= 0.35 || ySpan >= minDisp;
    return {
      isCompleted,
      motionProgress: isCompleted ? 1.0 : Math.max(0.35, Math.min(0.85, Math.max(angleSpan / 0.35, ySpan / minDisp))),
      motionType: type
    };
  }

  /**
   * Détecteur d'agitation latérale / tremblement (PLAY, COLD)
   */
  analyzeShake(type) {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 2000 && f.metrics?.palmCenter);
    if (recent.length < 10) {
      return { isCompleted: false, motionProgress: 0.35, motionType: type };
    }

    const xs = recent.map(f => f.metrics.palmCenter.x);
    let shakes = 0;
    let dir = 0;
    for (let i = 1; i < xs.length; i++) {
      const dx = xs[i] - xs[i - 1];
      if (dx > 0.010 && dir !== 1) { dir = 1; shakes++; }
      else if (dx < -0.010 && dir !== -1) { dir = -1; }
    }

    const isCompleted = shakes >= 2;
    return {
      isCompleted,
      motionProgress: isCompleted ? 1.0 : (shakes >= 1 ? 0.65 : 0.35),
      motionType: type
    };
  }

  /**
   * Détecteur d'ouverture symétrique vers l'extérieur (BOOK)
   */
  analyzeOpenOutward() {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1800 && f.primaryHand && f.secondaryHand);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'open_outward' };
    }

    const h1Start = recent[0].primaryHand.landmarks || recent[0].primaryHand;
    const h2Start = recent[0].secondaryHand.landmarks || recent[0].secondaryHand;
    const h1End = recent[recent.length - 1].primaryHand.landmarks || recent[recent.length - 1].primaryHand;
    const h2End = recent[recent.length - 1].secondaryHand.landmarks || recent[recent.length - 1].secondaryHand;

    const dStart = Math.hypot(h1Start[8].x - h2Start[8].x, h1Start[8].y - h2Start[8].y);
    const dEnd = Math.hypot(h1End[8].x - h2End[8].x, h1End[8].y - h2End[8].y);
    const opening = dEnd - dStart;

    const isCompleted = opening >= 0.04;
    return {
      isCompleted,
      motionProgress: isCompleted ? 1.0 : Math.max(0.35, Math.min(0.85, opening / 0.04)),
      motionType: 'open_outward'
    };
  }

  /**
   * Détecteur de pincement / claquement répété (NO)
   */
  analyzeSnappingClosure() {
    const now = this.history[this.history.length - 1]?.timestamp || performance.now();
    const recent = this.history.filter(f => now - f.timestamp < 1800 && f.metrics?.thumbTip && f.metrics?.indexTip);
    if (recent.length < 8) {
      return { isCompleted: false, motionProgress: 0.35, motionType: 'snapping_closure' };
    }

    const dists = recent.map(f => {
      const s = f.body?.scale || 0.20;
      return Math.hypot(f.metrics.indexTip.x - f.metrics.thumbTip.x, f.metrics.indexTip.y - f.metrics.thumbTip.y) / s;
    });

    let snaps = 0;
    let closed = false;
    for (const d of dists) {
      if (d < 0.22 && !closed) { snaps++; closed = true; }
      else if (d > 0.30 && closed) { closed = false; }
    }

    const isCompleted = snaps >= 1;
    return {
      isCompleted,
      motionProgress: isCompleted ? 1.0 : 0.45,
      motionType: 'snapping_closure'
    };
  }
}
