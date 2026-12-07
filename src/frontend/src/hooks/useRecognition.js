import { useState, useRef, useEffect } from 'react';
import { safeGet } from '../utils/storage.js';
import { PRACTICE_WORDS, WORD_HANDSHAPES } from '../data/constants.js';
import { evaluateSign, mirrorLandmarks, orderHandsForSign, requiresTwoHands } from '../recognition/sign_evaluator.js';
import { evaluateAlphabetSign } from '../recognition/alphabet_evaluator.js';
import { extractBodyFrame, BodyFrameSmoother } from '../recognition/body_frame.js';
import { TemporalTracker } from '../recognition/temporal_tracker.js';

/**
 * Compute average luminance from a 16×12 CanvasRenderingContext2D already
 * drawn with the current video frame.
 */
export function measureLuminance16x12(ctx) {
  const imgData = ctx.getImageData(0, 0, 16, 12).data;
  let total = 0;
  const pxCount = imgData.length / 4;
  for (let i = 0; i < imgData.length; i += 4) {
    total += 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
  }
  return Math.round(total / pxCount);
}

/**
 * useRecognition
 *
 * Boucle temps réel optimisée :
 *  - HandLandmarker exécuté sur chaque nouvelle frame vidéo
 *  - FaceLandmarker exécuté uniquement en mode Mots et throttlé à ~8 Hz avec lissage EMA
 *  - Télémétrie FPS/latence throttlé à 4 Hz et UI mise à jour sans re-renders superflus
 *  - Réinitialisation automatique du TemporalTracker au changement de signe
 */
export function useRecognition({
  stateRef,
  targetSignRef,
  isGhostActive,
  showUserSkeleton,
  setSystemFeedback,
}) {
  const [detectedSign, setDetectedSign] = useState('—');
  const [detectedConfidence, setDetectedConfidence] = useState(0);
  const [fingerMatches, setFingerMatches] = useState({
    thumb: false, index: false, middle: false, ring: false, pinky: false
  });
  const [detectedFingerStates, setDetectedFingerStates] = useState({});
  const [evaluationChecks, setEvaluationChecks] = useState([]);
  const [evalStatus, setEvalStatus] = useState('no_hand');
  const [matchPercent, setMatchPercent] = useState(0);
  const [targetConfidence, setTargetConfidence] = useState(0);
  const [tutorBadge, setTutorBadge] = useState("En attente de main...");
  const [tutorMessage, setTutorMessage] = useState("Positionnez vos mains face à la caméra pour débuter.");
  const [twoHandsInfo, setTwoHandsInfo] = useState(null);
  const [isFaceTracked, setIsFaceTracked] = useState(false);
  const [inferenceLatency, setInferenceLatency] = useState(0);
  const [fps, setFps] = useState('0.0');
  const [lightingLuminance, setLightingLuminance] = useState(null);
  const [framingAdvice, setFramingAdvice] = useState(null);
  const [handGeometry, setHandGeometry] = useState(null); // mesures du pouce / orientation (mode debug)

  const evalStatusRef = useRef('no_hand');
  const isGhostActiveRef = useRef(isGhostActive);
  const showUserSkeletonRef = useRef(showUserSkeleton);
  const bodySmootherRef = useRef(new BodyFrameSmoother(0.35));
  // Préférence gaucher : lue une fois puis mise à jour par événement (pas de lecture du stockage à chaque frame)
  const isLeftHandedRef = useRef(safeGet('signcoach_lefty') === 'true');
  useEffect(() => {
    const onLefty = () => { isLeftHandedRef.current = safeGet('signcoach_lefty') === 'true'; };
    window.addEventListener('signcoach-lefty', onLefty);
    return () => window.removeEventListener('signcoach-lefty', onLefty);
  }, []);

  evalStatusRef.current = evalStatus;
  isGhostActiveRef.current = isGhostActive;
  showUserSkeletonRef.current = showUserSkeleton;

  const feedbackHistoryRef = useRef({
    current: { type: 'camera_ready', label: 'Caméra prête' },
    candidate: null,
    candidateCount: 0
  });

  const updateHysteresisFeedback = (candidate) => {
    if (!candidate) return;
    const hist = feedbackHistoryRef.current;
    if (hist.current.type === candidate.type && hist.current.label === candidate.label) {
      if (hist.current.detail !== candidate.detail) {
        hist.current = candidate;
        setSystemFeedback(candidate);
      }
      hist.candidate = null;
      hist.candidateCount = 0;
      return;
    }
    if (hist.candidate && hist.candidate.type === candidate.type && hist.candidate.label === candidate.label) {
      hist.candidateCount++;
      if (hist.candidateCount >= 2) {
        hist.current = candidate;
        hist.candidate = null;
        hist.candidateCount = 0;
        setSystemFeedback(candidate);
      }
    } else {
      hist.candidate = candidate;
      hist.candidateCount = 1;
    }
  };

  const startInference = (video, canvas) => {
    if (!video || !canvas) return;

    let lastVideoTime = -1;
    let lastTargetSeen = targetSignRef.current;
    let lastTelemetryPush = 0;
    let lastUiPush = 0;
    let lastFaceDetectTime = 0;
    let lastFaceTrackedState = false;

    const render = () => {
      const now = performance.now();

      try {
        if (
          stateRef.current.handLandmarker &&
          video &&
          video.readyState >= 2 &&
          video.currentTime !== lastVideoTime
        ) {
          lastVideoTime = video.currentTime;

          // Reset propre du tracker si l'utilisateur change de signe cible
          const currentTarget = targetSignRef.current;
          if (currentTarget !== lastTargetSeen) {
            lastTargetSeen = currentTarget;
            if (stateRef.current.temporalTracker) {
              stateRef.current.temporalTracker.reset();
            }
            bodySmootherRef.current.reset();
            stateRef.current.consecutiveValidFrames = 0;
            stateRef.current.consecutiveInvalidFrames = 0;
          }

          // 1. Inférence HandLandmarker
          const infStart = performance.now();
          const results = stateRef.current.handLandmarker.detectForVideo(video, now);
          const handDuration = performance.now() - infStart;

          // Calcul FPS glissant + mise à jour télémétrie throttlé à 4 Hz
          const infDelta = now - (stateRef.current.lastInferenceTime || now);
          stateRef.current.lastInferenceTime = now;
          if (infDelta > 0 && infDelta < 500) {
            stateRef.current.inferenceFpsHistory.push(1000 / infDelta);
            if (stateRef.current.inferenceFpsHistory.length > 15) {
              stateRef.current.inferenceFpsHistory.shift();
            }
          }
          if (now - lastTelemetryPush > 250) {
            lastTelemetryPush = now;
            setInferenceLatency(Math.round(handDuration));
            if (stateRef.current.inferenceFpsHistory.length > 0) {
              const avgFps = (
                stateRef.current.inferenceFpsHistory.reduce((a, b) => a + b, 0) /
                stateRef.current.inferenceFpsHistory.length
              ).toFixed(1);
              setFps(avgFps);
            }
          }

          // Luminance (1 fois toutes les 30 frames)
          stateRef.current.lumFrameCount = (stateRef.current.lumFrameCount || 0) + 1;
          if (stateRef.current.lumFrameCount % 30 === 0) {
            if (!stateRef.current.lumCanvas) {
              stateRef.current.lumCanvas = document.createElement('canvas');
              stateRef.current.lumCanvas.width = 16;
              stateRef.current.lumCanvas.height = 12;
              stateRef.current.lumCtx = stateRef.current.lumCanvas.getContext('2d', { willReadFrequently: true });
            }
            try {
              stateRef.current.lumCtx.drawImage(video, 0, 0, 16, 12);
              setLightingLuminance(measureLuminance16x12(stateRef.current.lumCtx));
            } catch (_lumErr) {}
          }

          // Filtre anti-fantômes : on rejette les détections peu fiables ou géométriquement absurdes
          let effectiveLandmarks = null;
          if (results && results.landmarks && results.landmarks.length > 0) {
            const kept = results.landmarks.filter((hand, i) => {
              if (!hand || hand.length < 21) return false;
              const score = results.handedness?.[i]?.[0]?.score;
              if (typeof score === 'number' && score < 0.7) return false;
              let minX = 1, maxX = 0, minY = 1, maxY = 0;
              for (const p of hand) {
                if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
                if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
              }
              // Fausse main collée au bord de l'image (poignet/paume sur la bordure) : rejetée
              const EDGE = 0.03;
              // (le bas de l'image est toléré pour le poignet : signes sur la poitrine)
              const onEdge = (p) => p.x < EDGE || p.x > 1 - EDGE || p.y < EDGE;
              if (onEdge(hand[0]) || onEdge(hand[9]) || hand[9].y > 1 - EDGE) return false;
              if (hand.filter((p) => p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1).length >= 4) return false;
              const w = maxX - minX, h = maxY - minY;
              if (w < 0.04 || h < 0.04) return false;       // trop petit : bruit
              if (w > 0.95 && h > 0.95) return false;       // remplit tout l'écran : artefact
              const aspect = w / h;
              if (aspect > 6 || aspect < 1 / 6) return false; // forme dégénérée
              return true;
            });
            effectiveLandmarks = kept.length > 0 ? kept : null;
          }

          // Confirmation : une main doit être vue 3 images d'affilée avant d'être affichée/évaluée
          if (effectiveLandmarks) {
            stateRef.current.seenHandFrames = (stateRef.current.seenHandFrames || 0) + 1;
            if (stateRef.current.seenHandFrames < 3 && evalStatusRef.current === 'no_hand') {
              effectiveLandmarks = null;
            }
          } else {
            stateRef.current.seenHandFrames = 0;
          }

          // Signes à deux mains : quand une main en cache une autre (HELP : poing posé sur la paume),
          // MediaPipe perd la 2e main quelques images. On garde sa dernière position ~450 ms
          // pour ne pas afficher « 2ème main requise » à chaque occultation.
          if (PRACTICE_WORDS.includes(currentTarget) && requiresTwoHands(currentTarget)) {
            if (effectiveLandmarks && effectiveLandmarks.length >= 2) {
              stateRef.current.lastTwoHands = { hands: effectiveLandmarks.slice(0, 2), time: now };
            } else if (effectiveLandmarks && effectiveLandmarks.length === 1 && stateRef.current.lastTwoHands
                       && now - stateRef.current.lastTwoHands.time < 450) {
              const seen = effectiveLandmarks[0];
              const [p0, p1] = stateRef.current.lastTwoHands.hands;
              const dist = (h) => Math.hypot(h[0].x - seen[0].x, h[0].y - seen[0].y);
              const other = dist(p0) <= dist(p1) ? p1 : p0;   // la main qui a disparu
              effectiveLandmarks = [seen, other];
            }
          }

          // Signes à deux mains : [dominante, soutien] dans un ordre STABLE d'une image à l'autre
          // (MediaPipe renvoie les mains dans un ordre arbitraire).
          if (effectiveLandmarks && effectiveLandmarks.length > 1 && PRACTICE_WORDS.includes(currentTarget)) {
            effectiveLandmarks = orderHandsForSign(effectiveLandmarks, currentTarget, stateRef.current.lastPrimaryWrist || null);
          }
          if (effectiveLandmarks && effectiveLandmarks[0]) {
            stateRef.current.lastPrimaryWrist = effectiveLandmarks[0][0];
          }

          if (effectiveLandmarks && effectiveLandmarks.length > 0) {
            stateRef.current.missedHandFrames = 0;
            const lms = effectiveLandmarks[0];
            const lms2 = effectiveLandmarks.length > 1 ? effectiveLandmarks[1] : null;
            const handshapeKey = WORD_HANDSHAPES[currentTarget] || currentTarget;
            const targetCoords42 = stateRef.current.canonicalPoses?.[handshapeKey] || stateRef.current.ghostHand?.canonicalPoses?.[handshapeKey];
            const isWordTarget = PRACTICE_WORDS.includes(currentTarget);
            const isLeftHanded = isLeftHandedRef.current;

            // 2. Évaluation rapide : ALPHABET vs VOCABULAIRE
            let evalResult = null;
            let frameGuide = null;

            if (isWordTarget) {
              // FaceLandmarker uniquement en mode Mots et throttlé à ~8 Hz (toutes les 120ms)
              if (stateRef.current.faceLandmarker && (now - lastFaceDetectTime >= 120)) {
                lastFaceDetectTime = now;
                try {
                  const faceDetections = stateRef.current.faceLandmarker.detectForVideo(video, now);
                  if (faceDetections && faceDetections.faceLandmarks && faceDetections.faceLandmarks.length > 0) {
                    stateRef.current.lastSeenFace = faceDetections.faceLandmarks[0];
                    stateRef.current.lastSeenFaceTime = now;
                  }
                } catch (_faceErr) {}
              }

              const activeFaceLandmarks = (stateRef.current.lastSeenFace && (now - (stateRef.current.lastSeenFaceTime || 0)) < 1200)
                ? stateRef.current.lastSeenFace
                : null;

              const trackedFaceNow = Boolean(activeFaceLandmarks);
              if (trackedFaceNow !== lastFaceTrackedState) {
                lastFaceTrackedState = trackedFaceNow;
                setIsFaceTracked(trackedFaceNow);
              }

              const rawBodyFrame = extractBodyFrame(video, effectiveLandmarks, {
                face: activeFaceLandmarks ? { faceLandmarks: [activeFaceLandmarks] } : null
              });
              const bodyFrame = bodySmootherRef.current.smooth(rawBodyFrame);

              if (bodyFrame && bodyFrame.chin && activeFaceLandmarks) {
                if (bodyFrame.chin.y < 0.14) {
                  frameGuide = "Inclinez légèrement la caméra vers le bas : votre tête est trop haute.";
                }
              } else if (!activeFaceLandmarks) {
                frameGuide = "Placez votre visage dans le cadre pour un suivi précis des emplacements.";
              }

              if (!stateRef.current.temporalTracker) {
                stateRef.current.temporalTracker = new TemporalTracker();
              }
              stateRef.current.temporalTracker.update(effectiveLandmarks, bodyFrame, now);
              const motionSummary = stateRef.current.temporalTracker.getMotionSummary(currentTarget);

              let seqPred = null;
              if (stateRef.current.sequenceClassifier && stateRef.current.temporalTracker.history.length >= 12) {
                const rawFrames = stateRef.current.temporalTracker.history.map(item => ({
                  timestamp: item.timestamp,
                  hands: item.primaryHand ? [item.primaryHand, item.secondaryHand].filter(Boolean) : [],
                  body: item.body
                }));
                seqPred = stateRef.current.sequenceClassifier.predict(rawFrames, isLeftHanded);
              }

              evalResult = evaluateSign({
                hands: effectiveLandmarks,
                body: bodyFrame,
                rawClassifierPred: null,
                sequencePred: seqPred
              }, currentTarget, motionSummary, isLeftHanded);
            } else {
              // MODE ALPHABET : Zéro FaceLandmarker -> ultra-rapide (< 15ms)
              const evalLms = isLeftHanded ? mirrorLandmarks(lms) : lms;
              evalResult = evaluateAlphabetSign({
                landmarks: evalLms,
                targetLetter: currentTarget,
                classifier: stateRef.current.classifier,
                canvasWidth: video.videoWidth || 640,
                canvasHeight: video.videoHeight || 480
              });
            }

            // 3. Hystérésis de validation temporelle
            let finalStatus = evalResult.status;
            if (evalResult.status === 'validated') {
              stateRef.current.consecutiveValidFrames = (stateRef.current.consecutiveValidFrames || 0) + 1;
              stateRef.current.consecutiveInvalidFrames = 0;
              if (stateRef.current.consecutiveValidFrames < 2 && evalResult.score < 0.78) {
                finalStatus = 'in_progress';
              }
            } else {
              stateRef.current.consecutiveInvalidFrames = (stateRef.current.consecutiveInvalidFrames || 0) + 1;
              stateRef.current.consecutiveValidFrames = 0;
              if (evalStatusRef.current === 'validated' && stateRef.current.consecutiveInvalidFrames < 8) {
                finalStatus = 'validated';
              }
            }

            // 4. Alerte bords d'image affinée
            let boundaryWarning = false;
            const wristPt = lms[0];
            const palmPt = lms[9];
            const isChestSign = ['PLEASE', 'SORRY', 'HELP', 'YES', 'COLD', 'LOVE'].includes(currentTarget);

            if (wristPt.x < 0.03 || wristPt.x > 0.97 || palmPt.x < 0.03 || palmPt.x > 0.97) {
              boundaryWarning = true;
            } else if (wristPt.y < 0.03 || palmPt.y < 0.03) {
              boundaryWarning = true;
            } else if (!isChestSign && wristPt.y > 0.97) {
              boundaryWarning = true;
            }

            const hint = boundaryWarning
              ? "Mains proches du bord : centrez vos mains dans l'image."
              : evalResult.primaryHint;

            // 5. Superposition Three.js SYNCHRONE à chaque frame vidéo (dimension logique vidéo, indépendant du DPR)
            const videoW = video.videoWidth || 640;
            const videoH = video.videoHeight || 480;
            if (stateRef.current.ghostHand) {
              stateRef.current.ghostHand.updateSuperimposed(
                targetCoords42,
                lms,
                videoW,
                videoH,
                lms2,
                {
                  showGhost: isGhostActiveRef.current && Boolean(targetCoords42),
                  showUserSkeleton: showUserSkeletonRef.current,
                  fingerMatches: evalResult.fingerMatches
                }
              );
            }

            // 6. Mise à jour UI React throttlé (~14 Hz) ou immédiate sur changement d'état
            const statusChanged = finalStatus !== evalStatusRef.current;
            if (statusChanged || now - lastUiPush >= 70) {
              lastUiPush = now;
              setEvalStatus(finalStatus);
              evalStatusRef.current = finalStatus;
              setMatchPercent(Math.round(evalResult.score * 100));
              setTargetConfidence(Math.round(evalResult.score * 100));
              setFingerMatches(evalResult.fingerMatches);
              setDetectedFingerStates(evalResult.fingerStates || {});
              setEvaluationChecks(evalResult.checks || []);
              setTwoHandsInfo(evalResult.twoHands);
              setTutorBadge(evalResult.tutorBadge);
              setTutorMessage(hint);
              setFramingAdvice(frameGuide);
              setHandGeometry(evalResult.geometry || null);

              if (!isWordTarget && evalResult.predictedClass && evalResult.predictedClass !== '—') {
                setDetectedSign(evalResult.predictedClass);
                setDetectedConfidence(evalResult.confidence || 0);
              }

              let statusCandidate = null;
              if (finalStatus === 'validated') {
                statusCandidate = {
                  type: 'sign_recognized',
                  label: `Validé : ${currentTarget.replace(/_/g, ' ')}`,
                  detail: hint,
                  color: '#22c55e'
                };
              } else if (finalStatus === 'in_progress') {
                statusCandidate = {
                  type: 'sign_in_progress',
                  label: evalResult.tutorBadge || 'Geste en cours...',
                  detail: hint,
                  color: '#3b82f6'
                };
              } else {
                statusCandidate = {
                  type: 'sign_uncertain',
                  label: evalResult.tutorBadge || 'Ajustement requis',
                  detail: hint,
                  color: '#f59e0b'
                };
              }
              updateHysteresisFeedback(statusCandidate);
            }
          } else {
            // Aucune main visible — masquer immédiatement le squelette/fantôme
            if (stateRef.current.ghostHand) {
              stateRef.current.ghostHand.hideAll();
            }
            stateRef.current.missedHandFrames = (stateRef.current.missedHandFrames || 0) + 1;

            if (stateRef.current.missedHandFrames > 2 && evalStatusRef.current !== 'no_hand') {
              stateRef.current.seenHandFrames = 0;
              stateRef.current.consecutiveValidFrames = 0;
              const isWord = PRACTICE_WORDS.includes(currentTarget);
              const emptyResult = isWord
                ? evaluateSign({ hands: [], body: null }, currentTarget, null)
                : evaluateAlphabetSign({ landmarks: null, targetLetter: currentTarget, classifier: null });

              setEvalStatus('no_hand');
              evalStatusRef.current = 'no_hand';
              setDetectedSign('—');
              setDetectedConfidence(0);
              setTargetConfidence(0);
              setMatchPercent(0);
              setTwoHandsInfo(null);
              setFingerMatches({ thumb: false, index: false, middle: false, ring: false, pinky: false });
              setDetectedFingerStates({});
              setEvaluationChecks(emptyResult.checks || []);
              setTutorBadge(emptyResult.tutorBadge);
              setTutorMessage(emptyResult.primaryHint);
              updateHysteresisFeedback({
                type: 'camera_ready',
                label: 'Caméra prête',
                detail: emptyResult.primaryHint,
                color: '#64748b'
              });
              if (stateRef.current.temporalTracker) {
                stateRef.current.temporalTracker.reset();
              }
            }
          }
        }
      } catch (err) {
        console.warn('Erreur détection vidéo:', err);
      }

      if (stateRef.current.ghostHand && typeof stateRef.current.ghostHand.render === 'function') {
        stateRef.current.ghostHand.render();
      }

      stateRef.current.animFrameId = requestAnimationFrame(render);
    };

    render();
  };

  const stopInference = () => {
    if (stateRef.current.animFrameId) {
      cancelAnimationFrame(stateRef.current.animFrameId);
      stateRef.current.animFrameId = null;
    }
  };

  return {
    detectedSign,
    detectedConfidence,
    fingerMatches,
    detectedFingerStates,
    evaluationChecks,
    evalStatus,
    matchPercent,
    targetConfidence,
    tutorBadge,
    tutorMessage,
    twoHandsInfo,
    isFaceTracked,
    inferenceLatency,
    fps,
    lightingLuminance,
    framingAdvice,
    handGeometry,
    startInference,
    stopInference,
  };
}
