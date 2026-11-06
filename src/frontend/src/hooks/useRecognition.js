import { useState, useRef } from 'react';
import { PRACTICE_WORDS, WORD_HANDSHAPES } from '../data/constants.js';
import { evaluateSign } from '../recognition/sign_evaluator.js';
import { evaluateAlphabetSign } from '../recognition/alphabet_evaluator.js';
import { extractBodyFrame } from '../recognition/body_frame.js';
import { TemporalTracker } from '../recognition/temporal_tracker.js';

/**
 * Compute average luminance from a 16×12 CanvasRenderingContext2D already
 * drawn with the current video frame. Separated so callers can test it.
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
 * Encapsule toute la logique de reconnaissance temps réel :
 *  - Boucle requestAnimationFrame
 *  - Inférence HandLandmarker + FaceLandmarker
 *  - Évaluation ALPHABET (evaluateAlphabetSign) et VOCABULAIRE (evaluateSign)
 *  - Hystérésis de validation temporelle
 *  - Mesure FPS / latence
 *  - Analyse luminosité périodique
 *  - Conseil de cadrage
 *  - Mise à jour Ghost Hand Three.js
 *
 * @param {object} params
 * @param {React.RefObject} params.stateRef          - ref mutable partagée (handLandmarker, ghostHand, …)
 * @param {React.RefObject} params.targetSignRef     - ref sur le signe cible courant
 * @param {string}          params.selectedCategory  - 'alphabet' | 'words'
 * @param {boolean}         params.isMirrored        - miroir activé (non utilisé dans la logique de détection)
 * @param {boolean}         params.isGhostActive     - afficher la main fantôme
 * @param {boolean}         params.showUserSkeleton  - afficher le squelette utilisateur
 * @param {function}        params.setSystemFeedback - setter pour le bandeau feedback global
 */
export function useRecognition({
  stateRef,
  targetSignRef,
  selectedCategory,
  isGhostActive,
  showUserSkeleton,
  setSystemFeedback,
}) {
  // --- États de reconnaissance ---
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

  // Refs internes (évitent les closures périmées dans la boucle RAF)
  const evalStatusRef = useRef('no_hand');
  const isGhostActiveRef = useRef(isGhostActive);
  const showUserSkeletonRef = useRef(showUserSkeleton);

  // Mise à jour synchrone des refs à chaque rendu
  evalStatusRef.current = evalStatus;
  isGhostActiveRef.current = isGhostActive;
  showUserSkeletonRef.current = showUserSkeleton;

  // --- Hystérésis du bandeau feedback ---
  const feedbackHistoryRef = useRef({
    current: { type: 'camera_ready', label: 'Caméra prête' },
    candidate: null,
    candidateCount: 0
  });

  const updateHysteresisFeedback = (candidate) => {
    if (!candidate) return;
    const hist = feedbackHistoryRef.current;
    if (hist.current.type === candidate.type && hist.current.label === candidate.label) {
      hist.candidate = null;
      hist.candidateCount = 0;
      return;
    }
    if (hist.candidate && hist.candidate.type === candidate.type && hist.candidate.label === candidate.label) {
      hist.candidateCount++;
      if (hist.candidateCount >= 3) {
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

  /**
   * Démarre la boucle d'inférence requestAnimationFrame.
   * @param {HTMLVideoElement} video  - élément vidéo actif
   * @param {HTMLCanvasElement} canvas - canvas Three.js
   */
  const startInference = (video, canvas) => {
    if (!video || !canvas) return;

    let lastVideoTime = -1;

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

          // Mesure latence et FPS d'inférence
          const infStart = performance.now();
          const results = stateRef.current.handLandmarker.detectForVideo(video, now);
          const infDuration = performance.now() - infStart;
          setInferenceLatency(Math.round(infDuration));

          const infDelta = now - (stateRef.current.lastInferenceTime || now);
          stateRef.current.lastInferenceTime = now;
          if (infDelta > 0 && infDelta < 500) {
            const currentFpsVal = 1000 / infDelta;
            stateRef.current.inferenceFpsHistory.push(currentFpsVal);
            if (stateRef.current.inferenceFpsHistory.length > 15) {
              stateRef.current.inferenceFpsHistory.shift();
            }
            const avgFps = (
              stateRef.current.inferenceFpsHistory.reduce((a, b) => a + b, 0) /
              stateRef.current.inferenceFpsHistory.length
            ).toFixed(1);
            setFps(avgFps);
          }

          // Luminance — sampled from a 16×12 downscale every 20 frames (not every frame)
          if (!stateRef.current.lumFrameCount) stateRef.current.lumFrameCount = 0;
          stateRef.current.lumFrameCount++;
          if (stateRef.current.lumFrameCount % 20 === 0) {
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

          // Landmarks effectifs — PAS d'extrapolation (causait des fantômes sans mains réelles)
          let effectiveLandmarks = (results && results.landmarks && results.landmarks.length > 0)
            ? results.landmarks
            : null;

          if (effectiveLandmarks && effectiveLandmarks.length > 0) {
            stateRef.current.lastSeenLandmarks = effectiveLandmarks;
            stateRef.current.lastSeenLandmarksTime = now;
          }

          if (effectiveLandmarks && effectiveLandmarks.length > 0) {
            stateRef.current.missedHandFrames = 0;
            const lms = effectiveLandmarks[0];
            const lms2 = effectiveLandmarks.length > 1 ? effectiveLandmarks[1] : null;
            const currentTarget = targetSignRef.current;
            const handshapeKey = WORD_HANDSHAPES[currentTarget] || currentTarget;
            const targetCoords42 = stateRef.current.canonicalPoses?.[handshapeKey] || stateRef.current.ghostHand?.canonicalPoses?.[handshapeKey];
            const isWordTarget = PRACTICE_WORDS.includes(currentTarget);

            // Détection Visage / Tête en temps réel (MediaPipe FaceLandmarker)
            let faceDetections = null;
            if (stateRef.current.faceLandmarker && video && video.readyState >= 2) {
              try {
                faceDetections = stateRef.current.faceLandmarker.detectForVideo(video, now);
                if (faceDetections && faceDetections.faceLandmarks && faceDetections.faceLandmarks.length > 0) {
                  stateRef.current.lastSeenFace = faceDetections.faceLandmarks[0];
                  stateRef.current.lastSeenFaceTime = now;
                }
              } catch (_faceErr) {}
            }

            let activeFaceLandmarks = (faceDetections && faceDetections.faceLandmarks && faceDetections.faceLandmarks.length > 0)
              ? faceDetections.faceLandmarks[0]
              : null;

            // Mémoire temporelle du visage (maintien si occlusion fugitive <= 800ms)
            if (!activeFaceLandmarks && stateRef.current.lastSeenFace && (now - (stateRef.current.lastSeenFaceTime || 0)) < 800) {
              activeFaceLandmarks = stateRef.current.lastSeenFace;
            }

            setIsFaceTracked(Boolean(activeFaceLandmarks));

            // Contexte corporel normalisé avec vrai visage temps réel
            const bodyFrame = extractBodyFrame(video, effectiveLandmarks, {
              face: activeFaceLandmarks ? { faceLandmarks: [activeFaceLandmarks] } : null
            });

            // Analyse de cadrage (visage + épaules)
            let frameGuide = null;
            if (bodyFrame && bodyFrame.chin) {
              if (bodyFrame.chin.y < 0.16) {
                frameGuide = "Inclinez légèrement la caméra vers le bas : votre tête est trop haute.";
              } else if (bodyFrame.leftShoulder && (bodyFrame.leftShoulder.x < 0.05 || bodyFrame.rightShoulder?.x > 0.95)) {
                frameGuide = "Reculez d'un pas pour bien cadrer vos deux épaules.";
              }
            } else if (isWordTarget && !activeFaceLandmarks) {
              frameGuide = "Cadrez votre tête face à la caméra pour le suivi précis du visage.";
            }
            setFramingAdvice(frameGuide);

            // Évaluation STRICTEMENT SÉPARÉE : ALPHABET vs VOCABULAIRE
            let evalResult = null;

            if (isWordTarget) {
              // MODE VOCABULAIRE (8 MOTS) : Règles phonologiques + IA séquentielle + Vrai visage
              if (!stateRef.current.temporalTracker) {
                stateRef.current.temporalTracker = new TemporalTracker();
              }
              stateRef.current.temporalTracker.update(results.landmarks, bodyFrame, now);
              const motionSummary = stateRef.current.temporalTracker.getMotionSummary(currentTarget);

              let seqPred = null;
              if (stateRef.current.sequenceClassifier && stateRef.current.temporalTracker.history.length >= 8) {
                const rawFrames = stateRef.current.temporalTracker.history.map(item => ({
                  timestamp: item.timestamp,
                  hands: item.primaryHand ? [item.primaryHand, item.secondaryHand].filter(Boolean) : [],
                  body: item.body
                }));
                seqPred = stateRef.current.sequenceClassifier.predict(rawFrames, false);
              }

              const frameContext = {
                hands: results.landmarks,
                body: bodyFrame,
                rawClassifierPred: null,
                sequencePred: seqPred
              };

              const isLeftHanded = localStorage.getItem('signcoach_lefty') === 'true';
              evalResult = evaluateSign(frameContext, currentTarget, motionSummary, isLeftHanded);
            } else {
              // MODE ALPHABET (26 LETTRES) : Dactylologie dédiée (MLP + Configuration doigts)
              evalResult = evaluateAlphabetSign({
                landmarks: lms,
                targetLetter: currentTarget,
                classifier: stateRef.current.classifier,
                canvasWidth: canvas.width,
                canvasHeight: canvas.height
              });

              if (evalResult.predictedClass && evalResult.predictedClass !== '—') {
                setDetectedSign(evalResult.predictedClass);
                setDetectedConfidence(evalResult.confidence || 0);
              }
            }

            // Hystérésis de validation temporelle (Phase 3)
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

            // Alerte bords d'image affinée (E9) :
            // Se déclenche seulement si les repères clés (poignet pt 0 ou paume pt 9)
            // sont à < 3% du bord latéral/supérieur, et ignore le bas du cadre pour les signes torse/poitrine.
            let boundaryWarning = false;
            const wristPt = lms[0];
            const palmPt = lms[9];
            const isChestSign = ['PLEASE', 'SORRY', 'HELP', 'YES'].includes(currentTarget);

            if (wristPt.x < 0.03 || wristPt.x > 0.97 || palmPt.x < 0.03 || palmPt.x > 0.97) {
              boundaryWarning = true;
            } else if (wristPt.y < 0.03 || palmPt.y < 0.03) {
              boundaryWarning = true;
            } else if (!isChestSign && wristPt.y > 0.97) {
              boundaryWarning = true;
            }

            // Mise à jour de tous les états d'UI dérivés de evalResult
            setEvalStatus(finalStatus);
            evalStatusRef.current = finalStatus;
            setMatchPercent(Math.round(evalResult.score * 100));
            setTargetConfidence(Math.round(evalResult.score * 100));
            setFingerMatches(evalResult.fingerMatches);
            setDetectedFingerStates(evalResult.fingerStates || {});
            setEvaluationChecks(evalResult.checks || []);
            setTwoHandsInfo(evalResult.twoHands);
            setTutorBadge(evalResult.tutorBadge);

            const hint = boundaryWarning
              ? "⚠️ Mains proches du bord : centrez vos mains dans l'image."
              : evalResult.primaryHint;
            setTutorMessage(hint);

            // Bandeau feedback avec hystérésis
            let statusCandidate = null;
            if (finalStatus === 'validated') {
              statusCandidate = {
                type: 'sign_recognized',
                label: `Signe validé : ${currentTarget.replace('_', ' ')}`,
                detail: hint,
                color: '#10e599'
              };
            } else if (finalStatus === 'in_progress') {
              statusCandidate = {
                type: 'sign_in_progress',
                label: evalResult.tutorBadge || 'Geste en cours...',
                detail: hint,
                color: '#00f0ff'
              };
            } else {
              statusCandidate = {
                type: 'sign_uncertain',
                label: evalResult.tutorBadge || 'Ajustement requis',
                detail: hint,
                color: '#ffb400'
              };
            }
            updateHysteresisFeedback(statusCandidate);

            // Superposition 3D Three.js Main Fantôme (Ghost Hand & Squelette)
            if (stateRef.current.ghostHand) {
              stateRef.current.ghostHand.updateSuperimposed(
                targetCoords42,
                lms,
                canvas.width,
                canvas.height,
                lms2,
                {
                  showGhost: isGhostActiveRef.current && Boolean(targetCoords42),
                  showUserSkeleton: showUserSkeletonRef.current,
                  fingerMatches: evalResult.fingerMatches
                }
              );
            }
          } else {
            // Aucune main visible — effacer IMMÉDIATEMENT (2 frames pour anti-flicker)
            stateRef.current.missedHandFrames = (stateRef.current.missedHandFrames || 0) + 1;

            if (stateRef.current.missedHandFrames > 2) {
              stateRef.current.lastSeenLandmarks = null;
              stateRef.current.lastSeenLandmarksTime = 0;
              stateRef.current.consecutiveValidFrames = 0;
              const currentTarget = targetSignRef.current;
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
              if (stateRef.current.ghostHand) {
                stateRef.current.ghostHand.hideAll();
              }
              if (stateRef.current.temporalTracker) {
                stateRef.current.temporalTracker.reset();
              }
            }
          }
        }
      } catch (err) {
        console.warn('Erreur détection vidéo:', err);
      }

      // Rendu Three.js (GhostHand)
      if (stateRef.current.ghostHand && typeof stateRef.current.ghostHand.render === 'function') {
        stateRef.current.ghostHand.render();
      }

      stateRef.current.animFrameId = requestAnimationFrame(render);
    };

    render();
  };

  /**
   * Arrête la boucle d'inférence.
   */
  const stopInference = () => {
    if (stateRef.current.animFrameId) {
      cancelAnimationFrame(stateRef.current.animFrameId);
      stateRef.current.animFrameId = null;
    }
  };

  return {
    // États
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
    // Actions
    startInference,
    stopInference,
  };
}
