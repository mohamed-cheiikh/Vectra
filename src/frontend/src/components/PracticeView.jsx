import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  Check, 
  X, 
  RefreshCw, 
  Cpu, 
  Layers, 
  Activity, 
  Sparkles, 
  RotateCcw, 
  Eye, 
  Sliders, 
  Compass, 
  ArrowRight,
  ShieldCheck,
  Video,
  Play,
  Pause,
  AlertTriangle
} from 'lucide-react';
import { 
  STATIC_ALPHABET, 
  PRACTICE_WORDS, 
  WORD_HANDSHAPES, 
  WORD_VIDEOS,
  DESCRIPTIONS, 
  FINGER_SYMBOLS, 
  EXPECTED_FINGER_STATES 
} from '../data/constants.js';
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';
import { AlphabetClassifier } from '../recognition/classifier.js';
import { evaluateVocabularyGesture } from '../recognition/vocabulary.js';
import { evaluateSign } from '../recognition/sign_evaluator.js';
import { evaluateAlphabetSign } from '../recognition/alphabet_evaluator.js';
import { extractBodyFrame } from '../recognition/body_frame.js';
import { TemporalTracker } from '../recognition/temporal_tracker.js';
import { SIGN_SPECIFICATIONS } from '../recognition/sign_specifications.js';
import { GhostHandScene } from '../three/ghost_hand.js';
import { StudyHand3DViewer } from '../three/study_hand_3d.js';
import { normalizeLandmarks } from '../utils/normalize.js';
import { SequenceClassifier } from '../recognition/sequence_classifier.js';

export default function PracticeView({ onNavigateToStudy, initialSign = 'A', onSignChange }) {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('alphabet'); // 'alphabet' | 'words'
  const [targetSign, setTargetSign] = useState(initialSign);
  const [detectedSign, setDetectedSign] = useState('—');
  const [targetConfidence, setTargetConfidence] = useState(0);
  const [detectedConfidence, setDetectedConfidence] = useState(0);
  const [fps, setFps] = useState('0.0');
  const [fingerMatches, setFingerMatches] = useState({
    thumb: false, index: false, middle: false, ring: false, pinky: false
  });
  const [detectedFingerStates, setDetectedFingerStates] = useState({});
  const [evaluationChecks, setEvaluationChecks] = useState([]);
  const [evalStatus, setEvalStatus] = useState('no_hand'); // 'no_hand' | 'searching' | 'in_progress' | 'validated'
  const [matchPercent, setMatchPercent] = useState(0);
  const [tutorMessage, setTutorMessage] = useState("Positionnez vos mains face à la caméra pour débuter.");
  const [tutorBadge, setTutorBadge] = useState("En attente de main...");
  const [twoHandsInfo, setTwoHandsInfo] = useState(null);
  const [isMirrored, setIsMirrored] = useState(true);
  const [isGhostActive, setIsGhostActive] = useState(true);
  const [showUserSkeleton, setShowUserSkeleton] = useState(true);
  const [cameraSource, setCameraSource] = useState('user');
  const [availableCameras, setAvailableCameras] = useState([]);
  const [engineStatus, setEngineStatus] = useState('Moteur Prêt');
  const [pbrViewAngle, setPbrViewAngle] = useState('front');
  const [isPbrLoaded, setIsPbrLoaded] = useState(false);
  const [isPlayingTargetVideo, setIsPlayingTargetVideo] = useState(true);
  const [targetVideoSpeed, setTargetVideoSpeed] = useState(1.0);
  const [cameraError, setCameraError] = useState(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [inferenceLatency, setInferenceLatency] = useState(0);
  const [isDebugMode, setIsDebugMode] = useState(
    typeof window !== 'undefined' && (window.location.search.includes('debug=1') || Boolean(window.__DEBUG_MODE__))
  );
  const [hardwareCameraInfo, setHardwareCameraInfo] = useState('');
  const [lightingLuminance, setLightingLuminance] = useState(null);
  const [framingAdvice, setFramingAdvice] = useState(null);
  const [isFaceTracked, setIsFaceTracked] = useState(false);
  const [systemFeedback, setSystemFeedback] = useState({
    type: 'idle',
    label: 'Caméra inactive',
    detail: 'Activez la caméra pour commencer l\'entraînement en réalité mixte.',
    color: '#64748b'
  });

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const pbrCanvasRef = useRef(null);
  const pbrViewerRef = useRef(null);
  const targetVideoRef = useRef(null);
  const targetSignRef = useRef(initialSign);

  const isWordTarget = selectedCategory === 'words' || PRACTICE_WORDS.includes(targetSign) || Boolean(WORD_VIDEOS[targetSign] || WORD_VIDEOS[targetSign?.replace('_', '-')]);
  const targetVideoUrl = WORD_VIDEOS[targetSign] || WORD_VIDEOS[targetSign?.replace('_', '-')];

  const handleTargetVideoSpeed = (speed) => {
    setTargetVideoSpeed(speed);
    if (targetVideoRef.current) {
      targetVideoRef.current.playbackRate = speed;
    }
  };

  const toggleTargetVideoPlay = () => {
    if (targetVideoRef.current) {
      if (targetVideoRef.current.paused) {
        targetVideoRef.current.play();
        setIsPlayingTargetVideo(true);
      } else {
        targetVideoRef.current.pause();
        setIsPlayingTargetVideo(false);
      }
    }
  };

  const evalStatusRef = useRef(evalStatus);
  const isGhostActiveRef = useRef(isGhostActive);
  const showUserSkeletonRef = useRef(showUserSkeleton);

  useEffect(() => {
    targetSignRef.current = targetSign;
  }, [targetSign]);

  useEffect(() => {
    evalStatusRef.current = evalStatus;
  }, [evalStatus]);

  useEffect(() => {
    isGhostActiveRef.current = isGhostActive;
  }, [isGhostActive]);

  useEffect(() => {
    showUserSkeletonRef.current = showUserSkeleton;
  }, [showUserSkeleton]);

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

  const stateRef = useRef({
    handLandmarker: null,
    classifier: null,
    ghostHand: null,
    temporalTracker: new TemporalTracker(),
    canonicalPoses: null,
    catalogData: null,
    activeStream: null,
    animFrameId: null,
    lastFrameTime: performance.now(),
    lastInferenceTime: performance.now(),
    inferenceFpsHistory: [],
    lastInferenceLatency: 0,
    missedHandFrames: 0,
    consecutiveValidFrames: 0,
    consecutiveInvalidFrames: 0
  });

  // 1. Initialiser poses canoniques, catalogue et caméras
  useEffect(() => {
    fetch('./models/canonical_hands.json')
      .then(r => r.json())
      .then(poses => {
        stateRef.current.canonicalPoses = poses;
      })
      .catch(err => console.warn('Erreur chargement poses:', err));

    fetch('./data/signs_catalog.json')
      .then(r => r.json())
      .then(catalog => {
        stateRef.current.catalogData = catalog;
      })
      .catch(() => {});

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then(devices => {
        const cams = devices.filter(d => d.kind === 'videoinput');
        setAvailableCameras(cams);
      }).catch(() => {});
    }

    return () => {
      if (stateRef.current.activeStream) {
        stateRef.current.activeStream.getTracks().forEach(t => t.stop());
        stateRef.current.activeStream = null;
      }
      if (stateRef.current.animFrameId) {
        cancelAnimationFrame(stateRef.current.animFrameId);
        stateRef.current.animFrameId = null;
      }
      if (stateRef.current.ghostHand) {
        stateRef.current.ghostHand.dispose();
        stateRef.current.ghostHand = null;
      }
      if (stateRef.current.handLandmarker) {
        if (typeof stateRef.current.handLandmarker.close === 'function') {
          stateRef.current.handLandmarker.close();
        }
        stateRef.current.handLandmarker = null;
      }
      if (pbrViewerRef.current) {
        pbrViewerRef.current.dispose();
        pbrViewerRef.current = null;
      }
    };
  }, []);

  // Synchronisation signe initial
  useEffect(() => {
    if (initialSign) {
      setTargetSign(initialSign);
      if (PRACTICE_WORDS.includes(initialSign)) {
        setSelectedCategory('words');
      } else {
        setSelectedCategory('alphabet');
      }
    }
  }, [initialSign]);

  // 2. Initialisation et mise à jour dynamique du Modèle 3D PBR Scan Réaliste (Alphabet)
  useEffect(() => {
    if (isWordTarget) return;
    const handshapeKey = WORD_HANDSHAPES[targetSign] || targetSign;
    if (pbrCanvasRef.current) {
      if (!pbrViewerRef.current) {
        const viewer = new StudyHand3DViewer(pbrCanvasRef.current);
        pbrViewerRef.current = viewer;
        viewer.init().then(() => {
          setIsPbrLoaded(true);
          viewer.setLetterPose(handshapeKey);
        });
      } else {
        pbrViewerRef.current.setLetterPose(handshapeKey);
      }
    }
  }, [targetSign, isWordTarget]);

  const handlePbrAngleChange = (angle) => {
    setPbrViewAngle(angle);
    if (pbrViewerRef.current) {
      pbrViewerRef.current.setViewAngle(angle);
    }
  };

  // 3. Changement fluide de source caméra
  const handleCameraSourceChange = async (newSource) => {
    setCameraSource(newSource);
    if (isCameraActive) {
      if (stateRef.current.activeStream) {
        stateRef.current.activeStream.getTracks().forEach(t => t.stop());
        stateRef.current.activeStream = null;
      }
      if (stateRef.current.animFrameId) {
        cancelAnimationFrame(stateRef.current.animFrameId);
        stateRef.current.animFrameId = null;
      }
      handleStartCamera(newSource);
    }
  };

  // 4. Démarrage de la Caméra & Moteurs MediaPipe / Three.js avec gestion robuste des permissions
  const handleStartCamera = async (sourceOverride = null) => {
    setIsStartingCamera(true);
    setCameraError(null);
    setEngineStatus('Initialisation modèles & caméra...');
    setSystemFeedback({
      type: 'loading',
      label: 'Initialisation des modèles...',
      detail: 'Chargement des moteurs MediaPipe Tasks Vision et Three.js en local',
      color: 'var(--primary)'
    });

    const chosenSource = sourceOverride || cameraSource;
    try {
      if (!stateRef.current.ghostHand && canvasRef.current) {
        stateRef.current.ghostHand = new GhostHandScene(canvasRef.current);
        await stateRef.current.ghostHand.loadCanonicalPoses('./models/canonical_hands.json');
        stateRef.current.canonicalPoses = stateRef.current.ghostHand.canonicalPoses;
        stateRef.current.ghostHand.setPoseByLetter(targetSign);
      }

      if (!stateRef.current.classifier) {
        stateRef.current.classifier = new AlphabetClassifier('./models/alphabet_weights.json');
        await stateRef.current.classifier.load();
      }

      if (!stateRef.current.sequenceClassifier) {
        stateRef.current.sequenceClassifier = new SequenceClassifier('./models/sequence_model_weights.json');
        await stateRef.current.sequenceClassifier.load();
      }

      if (!stateRef.current.handLandmarker) {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
        );
        stateRef.current.handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.35,
          minHandPresenceConfidence: 0.35,
          minTrackingConfidence: 0.35
        });
      }

      if (!stateRef.current.faceLandmarker) {
        try {
          const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
          );
          stateRef.current.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
              delegate: "GPU"
            },
            runningMode: "VIDEO",
            numFaces: 1,
            minFaceDetectionConfidence: 0.35,
            minFacePresenceConfidence: 0.35,
            minTrackingConfidence: 0.35
          });
          console.log("[MediaPipe] FaceLandmarker temps réel initialisé avec succès.");
        } catch (faceErr) {
          console.warn("[MediaPipe] FaceLandmarker indisponible, utilisation du fallback corporel :", faceErr);
        }
      }

      let constraints = {
        video: {
          facingMode: chosenSource,
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 60, min: 30 }
        },
        audio: false
      };
      if (chosenSource !== 'user' && chosenSource !== 'environment') {
        constraints = {
          video: {
            deviceId: { exact: chosenSource },
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
            frameRate: { ideal: 60, min: 30 }
          },
          audio: false
        };
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      stateRef.current.activeStream = stream;

      const videoTrack = stream.getVideoTracks()[0];
      const actualSettings = videoTrack ? videoTrack.getSettings() : {};
      const hwInfo = `${actualSettings.width || 640}x${actualSettings.height || 480} @ ${actualSettings.frameRate ? Math.round(actualSettings.frameRate) : 30} FPS`;
      console.log(`[Camera Hardware] Flux actif : ${hwInfo}`);
      setHardwareCameraInfo(hwInfo);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          const w = videoRef.current.videoWidth || actualSettings.width || 640;
          const h = videoRef.current.videoHeight || actualSettings.height || 480;
          if (canvasRef.current) {
            canvasRef.current.width = w;
            canvasRef.current.height = h;
          }
          if (stateRef.current.ghostHand) {
            stateRef.current.ghostHand.resize(w, h);
          }
          setIsCameraActive(true);
          setIsStartingCamera(false);
          setEngineStatus('Studio Opérationnel');
          setSystemFeedback({
            type: 'camera_ready',
            label: 'Caméra prête',
            detail: 'Placez votre main au centre du champ pour commencer.',
            color: '#38bdf8'
          });
          startRenderLoop();
        };
      }
    } catch (err) {
      console.error('Erreur démarrage caméra / moteurs:', err);
      setIsStartingCamera(false);
      let userMsg = "Impossible d'activer la caméra.";
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        userMsg = "Permission d'accès à la caméra refusée par le navigateur. Veuillez autoriser la webcam dans les paramètres de votre navigateur.";
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        userMsg = "Aucun périphérique webcam détecté sur votre système.";
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        userMsg = "La caméra est déjà utilisée par une autre application. Fermez-la puis réessayez.";
      } else {
        userMsg = `Erreur caméra : ${err.message || 'Échec initialisation'}`;
      }
      setCameraError(userMsg);
      setEngineStatus('Erreur Caméra');
      setSystemFeedback({
        type: 'error',
        label: 'Erreur Caméra',
        detail: userMsg,
        color: '#ff4d6d'
      });
    }
  };

  // 5. Boucle Principale de Détection & Synchronisation Cible (Source Unique : evaluateSign)
  const startRenderLoop = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    let lastVideoTime = -1;

    const render = () => {
      const now = performance.now();

      try {
        if (stateRef.current.handLandmarker && video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;

          // Mesure FPS d'inférence réelle & latence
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
            const avgFps = (stateRef.current.inferenceFpsHistory.reduce((a, b) => a + b, 0) / stateRef.current.inferenceFpsHistory.length).toFixed(1);
            setFps(avgFps);
          }

          // Mesure périodique de luminosité (~toutes les 20 frames)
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
              const imgData = stateRef.current.lumCtx.getImageData(0, 0, 16, 12).data;
              let totalLum = 0;
              const pxCount = imgData.length / 4;
              for (let i = 0; i < imgData.length; i += 4) {
                totalLum += 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
              }
              setLightingLuminance(Math.round(totalLum / pxCount));
            } catch (lumErr) {}
          }

          // Extrapolation adaptative des landmarks pour mouvements rapides (E4)
          let effectiveLandmarks = (results && results.landmarks && results.landmarks.length > 0)
            ? results.landmarks
            : null;

          if (effectiveLandmarks && effectiveLandmarks.length > 0) {
            const dt = now - (stateRef.current.lastSeenLandmarksTime || now);
            if (dt > 0 && dt < 200 && stateRef.current.lastSeenLandmarks) {
              stateRef.current.landmarkVelocities = effectiveLandmarks[0].map((pt, idx) => {
                const prev = stateRef.current.lastSeenLandmarks[0]?.[idx] || pt;
                return {
                  vx: (pt.x - prev.x) / dt,
                  vy: (pt.y - prev.y) / dt
                };
              });
            }
            stateRef.current.lastSeenLandmarks = effectiveLandmarks;
            stateRef.current.lastSeenLandmarksTime = now;
          } else {
            // Si la main a été perdue brièvement (<= 100ms), extrapolation avec les vitesses estimées
            const lostDt = now - (stateRef.current.lastSeenLandmarksTime || 0);
            if (lostDt <= 100 && stateRef.current.lastSeenLandmarks && stateRef.current.landmarkVelocities) {
              const extrapolatedHand = stateRef.current.lastSeenLandmarks[0].map((pt, idx) => {
                const vel = stateRef.current.landmarkVelocities[idx];
                return {
                  x: pt.x + (vel ? vel.vx * lostDt : 0),
                  y: pt.y + (vel ? vel.vy * lostDt : 0),
                  z: pt.z || 0
                };
              });
              effectiveLandmarks = [extrapolatedHand];
            }
          }

          if (effectiveLandmarks && effectiveLandmarks.length > 0) {
            stateRef.current.missedHandFrames = 0;
            const lms = effectiveLandmarks[0];
            const lms2 = effectiveLandmarks.length > 1 ? effectiveLandmarks[1] : null;
            const currentTarget = targetSignRef.current;
            const handshapeKey = WORD_HANDSHAPES[currentTarget] || currentTarget;
            const targetCoords42 = stateRef.current.canonicalPoses?.[handshapeKey] || stateRef.current.ghostHand?.canonicalPoses?.[handshapeKey];

            // 1. Détection Visage / Tête en temps réel (MediaPipe FaceLandmarker)
            let faceDetections = null;
            if (stateRef.current.faceLandmarker && video && video.readyState >= 2) {
              try {
                faceDetections = stateRef.current.faceLandmarker.detectForVideo(video, now);
                if (faceDetections && faceDetections.faceLandmarks && faceDetections.faceLandmarks.length > 0) {
                  stateRef.current.lastSeenFace = faceDetections.faceLandmarks[0];
                  stateRef.current.lastSeenFaceTime = now;
                }
              } catch (faceErr) {}
            }

            let activeFaceLandmarks = (faceDetections && faceDetections.faceLandmarks && faceDetections.faceLandmarks.length > 0)
              ? faceDetections.faceLandmarks[0]
              : null;

            // Mémoire temporelle du visage (maintien si occlusion fugitive <= 800ms)
            if (!activeFaceLandmarks && stateRef.current.lastSeenFace && (now - (stateRef.current.lastSeenFaceTime || 0)) < 800) {
              activeFaceLandmarks = stateRef.current.lastSeenFace;
            }

            setIsFaceTracked(Boolean(activeFaceLandmarks));

            // 2. Contexte corporel normalisé avec VRAI VISAGE temps réel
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

            // 3. Évaluation STRICTEMENT SÉPARÉE : ALPHABET vs VOCABULAIRE
            let evalResult = null;

            if (isWordTarget) {
              // =========================================================================
              // MODE VOCABULAIRE (8 MOTS) : Règles phonologiques + IA séquentielle + Vrai visage
              // =========================================================================
              if (!stateRef.current.temporalTracker) {
                stateRef.current.temporalTracker = new TemporalTracker();
              }
              stateRef.current.temporalTracker.update(results.landmarks, bodyFrame, now);
              const motionSummary = stateRef.current.temporalTracker.getMotionSummary(currentTarget);

              // Inférence IA Séquentielle si disponible (Phase 3)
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

              evalResult = evaluateSign(frameContext, currentTarget, motionSummary);
            } else {
              // =========================================================================
              // MODE ALPHABET (26 LETTRES) : Dactylologie dédiée (MLP + Configuration doigts)
              // =========================================================================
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

            // 5. Hystérésis de validation temporelle (Phase 3)
            let finalStatus = evalResult.status;
            if (evalResult.status === 'validated') {
              stateRef.current.consecutiveValidFrames = (stateRef.current.consecutiveValidFrames || 0) + 1;
              stateRef.current.consecutiveInvalidFrames = 0;
              if (stateRef.current.consecutiveValidFrames < 3 && evalResult.score < 0.90) {
                finalStatus = 'in_progress';
              }
            } else {
              stateRef.current.consecutiveInvalidFrames = (stateRef.current.consecutiveInvalidFrames || 0) + 1;
              stateRef.current.consecutiveValidFrames = 0;
              if (evalStatusRef.current === 'validated' && stateRef.current.consecutiveInvalidFrames < 6) {
                finalStatus = 'validated';
              }
            }

            // 6. Alerte bords d'image affinée (E9) :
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

            // 7. Dérivation stricte de TOUS les éléments d'UI à partir de evalResult
            setEvalStatus(finalStatus);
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

            // Synchronisation du bandeau feedback avec hystérésis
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

            // 8. Superposition 3D Three.js Main Fantôme (Ghost Hand & Squelette)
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
            // Aucune main visible sur cette frame (>150ms pour effacer)
            stateRef.current.missedHandFrames = (stateRef.current.missedHandFrames || 0) + 1;
            
            if (stateRef.current.missedHandFrames > 5) {
              const currentTarget = targetSignRef.current;
              const isWord = PRACTICE_WORDS.includes(currentTarget);
              const emptyResult = isWord
                ? evaluateSign({ hands: [], body: null }, currentTarget, null)
                : evaluateAlphabetSign({ landmarks: null, targetLetter: currentTarget, classifier: null });

              setEvalStatus('no_hand');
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

      if (stateRef.current.ghostHand && typeof stateRef.current.ghostHand.render === 'function') {
        stateRef.current.ghostHand.render();
      }

      stateRef.current.animFrameId = requestAnimationFrame(render);
    };

    render();
  };

  const handleSelectSign = (sign) => {
    targetSignRef.current = sign;
    setTargetSign(sign);
    if (onSignChange) onSignChange(sign);
    const handshape = WORD_HANDSHAPES[sign] || sign;
    if (pbrViewerRef.current) {
      pbrViewerRef.current.setLetterPose(handshape);
    }
    if (stateRef.current.ghostHand) {
      stateRef.current.ghostHand.setPoseByLetter(handshape);
    }
  };

  const currentHandshape = WORD_HANDSHAPES[targetSign] || targetSign;
  const isCurrentMatched = evalStatus === 'validated';

  return (
    <div className="practice-studio" style={{ width: '100%', maxWidth: '1600px', margin: '0 auto', padding: '0 20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* 1. Barre Supérieure : Rail de Sélection Rapide des Signes */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        flexWrap: 'wrap', 
        gap: '16px',
        background: 'rgba(13, 19, 34, 0.65)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        padding: '12px 20px',
        backdropFilter: 'blur(16px)'
      }}>
        {/* Titre & Statut */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(0, 240, 255, 0.15)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontWeight: 800 }}>
            🤟
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: '#fff' }}>
              Studio Réalité Mixte
            </h1>
            <span style={{ fontSize: '11px', color: 'var(--text-ghost)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isCameraActive ? '#10e599' : '#64748b' }} />
              {engineStatus}
            </span>
          </div>
        </div>

        {/* Onglets Catégorie */}
        <div style={{ display: 'flex', background: 'rgba(6, 8, 15, 0.7)', padding: '4px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
          <button
            onClick={() => { setSelectedCategory('alphabet'); handleSelectSign('A'); }}
            style={{
              padding: '6px 14px',
              borderRadius: '7px',
              border: 'none',
              background: selectedCategory === 'alphabet' ? 'var(--primary)' : 'transparent',
              color: selectedCategory === 'alphabet' ? '#040810' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            Alphabet (A-Z)
          </button>
          <button
            onClick={() => { setSelectedCategory('words'); handleSelectSign('HELLO'); }}
            style={{
              padding: '6px 14px',
              borderRadius: '7px',
              border: 'none',
              background: selectedCategory === 'words' ? 'var(--primary)' : 'transparent',
              color: selectedCategory === 'words' ? '#040810' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            Vocabulaire (8 signes)
          </button>
        </div>

        {/* Rail de sélection fluide des lettres */}
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', maxWidth: '100%', padding: '4px 0', scrollbarWidth: 'none' }}>
          {(selectedCategory === 'alphabet' ? STATIC_ALPHABET : PRACTICE_WORDS).map(s => {
            const isTarget = s === targetSign;
            return (
              <button
                key={s}
                onClick={() => handleSelectSign(s)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: isTarget ? '1.5px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.08)',
                  background: isTarget ? 'rgba(0, 240, 255, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  color: isTarget ? '#fff' : 'var(--text-muted)',
                  fontWeight: 800,
                  fontSize: '13px',
                  cursor: 'pointer',
                  flexShrink: 0,
                  boxShadow: isTarget ? '0 0 12px rgba(0, 240, 255, 0.3)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                {s.replace('_', ' ')}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Cockpit Tri-Panels Studio : Diagnostic Temps Réel (Gauche) + Caméra MR (Centre) + Cible 3D PBR (Droite) */}
      <div className="practice-studio-grid">
        
        {/* COLONNE GAUCHE : Diagnostic & Guidage Doigts (WCAG AA) + Tuteur Intelligent */}
        <div className="practice-col-diag">
          
          {/* CARTE 1 : Matrice de Précision Doigt par Doigt (100% Synchronisée CIBLE) */}
          <div style={{ 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border-light)', 
            borderRadius: '20px', 
            padding: '20px', 
            backdropFilter: 'blur(20px)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: 800, margin: 0, color: '#fff', textTransform: 'uppercase' }}>
                  Alignement par Doigt (Norme WCAG AA)
                </h3>
                <span style={{ fontSize: '11px', color: 'var(--text-ghost)' }}>
                  {isWordTarget 
                    ? `Signe de vocabulaire '${targetSign.replace('_', ' ')}' (Configuration de base '${currentHandshape}')`
                    : `Comparaison en direct avec la pose '${currentHandshape}'`}
                </span>
              </div>
              <div style={{ 
                padding: '4px 12px', 
                borderRadius: '9999px', 
                fontSize: '13px', 
                fontWeight: 900,
                background: matchPercent >= 80 ? 'rgba(16, 229, 153, 0.2)' : 'rgba(0, 240, 255, 0.12)',
                color: matchPercent >= 80 ? '#10e599' : 'var(--primary)',
                border: `1px solid ${matchPercent >= 80 ? '#10e599' : 'rgba(0, 240, 255, 0.3)'}`
              }}>
                {matchPercent}% Cible
              </div>
            </div>

            {/* Barre de progression cible */}
            <div style={{ width: '100%', height: '6px', borderRadius: '9999px', background: 'rgba(255, 255, 255, 0.06)', overflow: 'hidden' }}>
              <div style={{ 
                width: `${matchPercent}%`, 
                height: '100%', 
                background: matchPercent >= 80 ? '#10e599' : 'linear-gradient(90deg, #00f0ff, #10e599)',
                transition: 'width 0.2s ease-out'
              }} />
            </div>

            {/* Indicateur spécifique pour les signes bi-manuels (HELP, NAME) */}
            {isWordTarget && twoHandsInfo && twoHandsInfo.required && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: '10px',
                background: twoHandsInfo.passed ? 'rgba(16, 229, 153, 0.12)' : 'rgba(255, 180, 0, 0.12)',
                border: `1px solid ${twoHandsInfo.passed ? 'rgba(16, 229, 153, 0.4)' : 'rgba(255, 180, 0, 0.45)'}`,
                transition: 'all 0.2s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '15px' }}>👐</span>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>Geste à 2 Mains Requis</span>
                </div>
                <span style={{
                  padding: '2px 8px',
                  borderRadius: '5px',
                  fontSize: '12px',
                  fontWeight: 800,
                  background: twoHandsInfo.passed ? 'rgba(16, 229, 153, 0.25)' : 'rgba(255, 180, 0, 0.25)',
                  color: twoHandsInfo.passed ? '#10e599' : '#ffb400',
                  border: `1px solid ${twoHandsInfo.passed ? '#10e599' : '#ffb400'}`
                }}>
                  {twoHandsInfo.passed ? '✓ Coordonnées' : (twoHandsInfo.activeCount >= 2 ? '⚠️ Trop écartées' : '✕ 2ème Main Requise')}
                </span>
              </div>
            )}

            {/* Grille des 5 Doigts avec Diagnostic Précis & Actions Correctives */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {Object.entries(FINGER_SYMBOLS).map(([key, item]) => {
                const hasHand = evalStatus !== 'no_hand' && Object.keys(detectedFingerStates).length > 0;
                const isMatched = hasHand && Boolean(fingerMatches[key]);
                const expected = EXPECTED_FINGER_STATES[currentHandshape]?.[key] || 'folded';
                const detected = detectedFingerStates[key] || 'folded';

                let cardBg = 'rgba(255, 255, 255, 0.03)';
                let cardBorder = 'rgba(255, 255, 255, 0.08)';
                let symbolColor = '#64748b';
                let badgeBg = 'rgba(255, 255, 255, 0.06)';
                let badgeColor = '#94a3b8';
                let badgeBorder = 'rgba(255, 255, 255, 0.12)';
                let badgeText = '⏳ En attente';
                let subText = `Cible: ${expected === 'extended' ? 'Tendu' : 'Plié'}`;

                if (hasHand) {
                  const detectedLabel = detected === 'extended' ? 'Tendu' : (detected === 'across_palm' ? 'En travers' : 'Plié');
                  if (isMatched) {
                    cardBg = 'rgba(16, 229, 153, 0.08)';
                    cardBorder = 'rgba(16, 229, 153, 0.35)';
                    symbolColor = '#10e599';
                    badgeBg = 'rgba(16, 229, 153, 0.20)';
                    badgeColor = '#10e599';
                    badgeBorder = 'rgba(16, 229, 153, 0.45)';
                    badgeText = '✓ Conforme';
                    subText = `Actuel: ${detectedLabel}`;
                  } else {
                    cardBg = 'rgba(255, 77, 109, 0.09)';
                    cardBorder = 'rgba(255, 77, 109, 0.35)';
                    symbolColor = '#ff4d6d';
                    badgeBg = 'rgba(255, 77, 109, 0.25)';
                    badgeColor = '#ff859d';
                    badgeBorder = 'rgba(255, 77, 109, 0.45)';

                    if (detected === 'extended' && expected !== 'extended') {
                      badgeText = '✕ À Plier';
                    } else if (detected !== 'extended' && expected === 'extended') {
                      badgeText = '✕ À Tendre';
                    } else if (key === 'thumb' && expected === 'across_palm') {
                      badgeText = '✕ Rentrer le pouce';
                    } else {
                      badgeText = '✕ À Ajuster';
                    }
                    subText = `Actuel: ${detectedLabel}`;
                  }
                }

                return (
                  <div
                    key={key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      background: cardBg,
                      border: `1px solid ${cardBorder}`,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '15px', color: symbolColor, fontWeight: 900 }}>
                        {item.symbol}
                      </span>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>
                        {item.name}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: hasHand && !isMatched ? '#ff859d' : 'var(--text-ghost)' }}>
                        {subText}
                      </span>
                      <span style={{ 
                        padding: '2px 8px', 
                        borderRadius: '5px', 
                        fontSize: '12px', 
                        fontWeight: 800,
                        background: badgeBg,
                        color: badgeColor,
                        border: `1px solid ${badgeBorder}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px'
                      }}>
                        {badgeText}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Critères Phonologiques Complémentaires (Emplacement, Orientation, Mouvement) */}
            {evaluationChecks && evaluationChecks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Critères Phonologiques Complémentaires
                </span>
                {evaluationChecks.filter(c => c.id !== 'presence').map((check) => (
                  <div
                    key={check.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      background: check.passed ? 'rgba(16, 229, 153, 0.06)' : 'rgba(255, 180, 0, 0.08)',
                      border: `1px solid ${check.passed ? 'rgba(16, 229, 153, 0.25)' : 'rgba(255, 180, 0, 0.3)'}`
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '72%' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>
                        {check.label}
                      </span>
                      <span style={{ fontSize: '11px', color: check.passed ? '#10e599' : '#ffb400' }}>
                        {check.hint}
                      </span>
                    </div>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '2px 6px',
                      borderRadius: '4px',
                      background: check.passed ? 'rgba(16, 229, 153, 0.2)' : 'rgba(255, 180, 0, 0.2)',
                      color: check.passed ? '#10e599' : '#ffb400',
                      border: `1px solid ${check.passed ? '#10e599' : '#ffb400'}`
                    }}>
                      {check.passed ? '✓ Validé' : `${Math.round(check.value * 100)}%`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CARTE 2 : Tuteur IA SignCoach en Direct */}
          <div style={{ 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border-light)', 
            borderRadius: '20px', 
            padding: '16px', 
            backdropFilter: 'blur(20px)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(0, 240, 255, 0.15)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
              🤖
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#fff' }}>Tuteur Intelligent</span>
                <span style={{ fontSize: '12px', fontWeight: 700, color: isCurrentMatched ? '#10e599' : 'var(--primary)' }}>
                  {tutorBadge}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: 1.45 }}>
                {tutorMessage}
              </p>
            </div>
          </div>

        </div>

        {/* COLONNE CENTRALE : Scène Caméra MR & Superposition 3D */}
        <div className="practice-col-camera">
          
          <div style={{ 
            position: 'relative', 
            width: '100%', 
            aspectRatio: '4 / 3', 
            borderRadius: '24px', 
            overflow: 'hidden', 
            background: '#020408', 
            border: `1.5px solid ${isCurrentMatched ? 'rgba(16, 229, 153, 0.5)' : 'rgba(255, 255, 255, 0.12)'}`,
            boxShadow: isCurrentMatched ? '0 0 40px rgba(16, 229, 153, 0.25)' : '0 12px 40px rgba(0, 0, 0, 0.6)',
            transition: 'border-color 0.3s ease, box-shadow 0.3s ease'
          }}>
            
            {/* Vidéo Webcam */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                background: '#020408',
                transform: isMirrored ? 'scaleX(-1)' : 'none'
              }}
            />

            {/* Canvas WebGL Three.js Ghost Hand & Landmarks */}
            <canvas
              ref={canvasRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                pointerEvents: 'none',
                zIndex: 2,
                transform: isMirrored ? 'scaleX(-1)' : 'none'
              }}
            />

            {/* Écran d'accueil, Erreur Caméra ou Chargement Modèles */}
            {cameraError && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', background: 'rgba(6, 8, 15, 0.95)', backdropFilter: 'blur(16px)', zIndex: 12, padding: '28px', textAlign: 'center' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(255, 77, 109, 0.15)', border: '1px solid #ff4d6d', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4d6d' }}>
                  <AlertTriangle size={32} />
                </div>
                <div style={{ maxWidth: '420px' }}>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 8px', color: '#fff' }}>
                    Erreur d'accès à la caméra
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1', lineHeight: 1.5 }}>
                    {cameraError}
                  </p>
                </div>
                <button
                  onClick={() => { setCameraError(null); handleStartCamera(); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '12px 24px',
                    borderRadius: '12px',
                    background: 'var(--primary)',
                    border: 'none',
                    color: '#040810',
                    fontWeight: 800,
                    fontSize: '14px',
                    cursor: 'pointer'
                  }}
                >
                  <RefreshCw size={16} />
                  <span>Réessayer l'autorisation</span>
                </button>
              </div>
            )}

            {isStartingCamera && !cameraError && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', background: 'rgba(6, 8, 15, 0.92)', backdropFilter: 'blur(16px)', zIndex: 11 }}>
                <div style={{ width: '44px', height: '44px', border: '3px solid rgba(0, 240, 255, 0.2)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#fff' }}>
                  Initialisation des modèles et de la caméra...
                </span>
              </div>
            )}

            {!isCameraActive && !isStartingCamera && !cameraError && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', background: 'rgba(6, 8, 15, 0.88)', backdropFilter: 'blur(16px)', zIndex: 10, padding: '24px', textAlign: 'center' }}>
                <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(0, 240, 255, 0.15)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Camera size={32} color="var(--primary)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 6px', color: '#fff' }}>
                    Activer l'Espace Spatial MR
                  </h3>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', maxWidth: '380px', lineHeight: 1.5 }}>
                    La caméra permet la superposition en direct du squelette 3D et le calcul anatomique de vos gestes en local.
                  </p>
                </div>
                <button
                  onClick={() => handleStartCamera()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '14px 28px',
                    borderRadius: '14px',
                    background: 'var(--primary)',
                    border: 'none',
                    color: '#040810',
                    fontWeight: 800,
                    fontSize: '15px',
                    cursor: 'pointer',
                    boxShadow: '0 0 25px rgba(0, 240, 255, 0.4)',
                    transition: 'transform 0.15s ease'
                  }}
                >
                  <Camera size={18} />
                  <span>Démarrer la Caméra</span>
                </button>
              </div>
            )}

            {/* HUD Supérieur intégré au viewport */}
            {isCameraActive && (
              <div style={{ position: 'absolute', top: '16px', left: '16px', right: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 5, pointerEvents: 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 14px', background: 'rgba(6, 8, 15, 0.75)', border: '1px solid rgba(255, 255, 255, 0.12)', borderRadius: '9999px', backdropFilter: 'blur(10px)', color: '#fff', fontSize: '12px', fontWeight: 700, fontFamily: 'monospace' }}>
                    <Activity size={14} color="var(--primary)" />
                    <span>{fps} FPS ({inferenceLatency}ms)</span>
                  </div>

                  {isWordTarget && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: 'rgba(6, 8, 15, 0.75)', border: `1px solid ${isFaceTracked ? 'rgba(16, 229, 153, 0.4)' : 'rgba(255, 180, 0, 0.4)'}`, borderRadius: '9999px', backdropFilter: 'blur(10px)', color: '#fff', fontSize: '11px', fontWeight: 700 }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: isFaceTracked ? '#10e599' : '#ffb400' }} />
                      <span>{isFaceTracked ? 'Tête / Visage Suivis' : 'Visage Non Détecté'}</span>
                    </div>
                  )}
                </div>

                {/* Badge Standardisé Dérivé Strictement d'evaluateSign */}
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px', 
                  padding: '6px 14px', 
                  background: 'rgba(6, 8, 15, 0.88)', 
                  border: `1.5px solid ${systemFeedback.color || '#38bdf8'}`, 
                  borderRadius: '12px', 
                  backdropFilter: 'blur(12px)',
                  boxShadow: systemFeedback.type === 'sign_recognized' ? '0 0 16px rgba(16, 229, 153, 0.35)' : 'none',
                  transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
                }}>
                  <span style={{ 
                    width: '8px', 
                    height: '8px', 
                    borderRadius: '50%', 
                    background: systemFeedback.color || '#38bdf8', 
                    boxShadow: `0 0 8px ${systemFeedback.color || '#38bdf8'}` 
                  }} />
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#fff', letterSpacing: '-0.01em' }}>
                    {systemFeedback.label}
                  </span>
                  {twoHandsInfo && twoHandsInfo.required && (
                    <span style={{ 
                      padding: '2px 8px', 
                      borderRadius: '6px', 
                      fontSize: '12px', 
                      fontWeight: 800,
                      background: twoHandsInfo.passed ? 'rgba(16, 229, 153, 0.25)' : 'rgba(255, 180, 0, 0.25)',
                      color: twoHandsInfo.passed ? '#10e599' : '#ffb400',
                      border: `1px solid ${twoHandsInfo.passed ? '#10e599' : '#ffb400'}`
                    }}>
                      {twoHandsInfo.passed ? '👐 2 Mains OK' : '👐 2ème Main Requise'}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Mode Debug HUD (Activé via ?debug=1 ou bouton toolbar) */}
            {isCameraActive && isDebugMode && (
              <div style={{
                position: 'absolute',
                top: '58px',
                left: '16px',
                background: 'rgba(2, 6, 23, 0.94)',
                border: '1.5px solid var(--primary)',
                borderRadius: '12px',
                padding: '12px',
                color: '#38bdf8',
                fontFamily: 'monospace',
                fontSize: '12px',
                zIndex: 20,
                maxWidth: '300px',
                backdropFilter: 'blur(10px)',
                pointerEvents: 'none',
                boxShadow: '0 8px 32px rgba(0,0,0,0.8)'
              }}>
                <div style={{ fontWeight: 800, borderBottom: '1px solid rgba(0, 240, 255, 0.3)', paddingBottom: '4px', marginBottom: '6px', color: '#fff' }}>
                  🛠️ HUD DEBUG (?debug=1)
                </div>
                <div>Flux Caméra : <strong style={{ color: '#fff' }}>{hardwareCameraInfo || 'Flux standard'}</strong></div>
                <div>Visage / Tête : <strong style={{ color: isFaceTracked ? '#10e599' : '#ffb400' }}>{isFaceTracked ? 'Détecté (Suivi Actif)' : 'Non Détecté'}</strong></div>
                <div>Luminosité : <strong style={{ color: lightingLuminance !== null && lightingLuminance < 50 ? '#ffb400' : '#fff' }}>{lightingLuminance !== null ? `${lightingLuminance}/255` : 'Calcul...'}</strong></div>
                <div>FPS Inférence : <strong style={{ color: '#fff' }}>{fps}</strong> FPS</div>
                <div>Latence Détection : <strong style={{ color: '#fff' }}>{inferenceLatency}</strong> ms</div>
                <div>Statut Automate : <strong style={{ color: evalStatus === 'validated' ? '#10e599' : '#ffb400' }}>{evalStatus}</strong></div>
                <div>Score Continu : <strong style={{ color: '#fff' }}>{(matchPercent / 100).toFixed(3)}</strong> ({matchPercent}%)</div>
                {framingAdvice && (
                  <div style={{ marginTop: '6px', padding: '4px 6px', background: 'rgba(255, 180, 0, 0.15)', border: '1px solid #ffb400', borderRadius: '6px', color: '#ffb400', fontSize: '10px' }}>
                    💡 {framingAdvice}
                  </div>
                )}
                <div style={{ marginTop: '8px', fontWeight: 800, color: 'var(--primary)', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '4px' }}>
                  Checks Phonologiques :
                </div>
                {evaluationChecks.map(c => (
                  <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginTop: '2px', color: c.passed ? '#10e599' : '#ff859d' }}>
                    <span>{c.id}</span>
                    <span>{c.value.toFixed(2)} / {c.threshold} ({c.passed ? 'PASS' : 'FAIL'})</span>
                  </div>
                ))}
              </div>
            )}

            {/* Bannière d'orientation inférieure */}
            {isCameraActive && (
              <div style={{ position: 'absolute', bottom: '16px', left: '16px', right: '16px', background: 'rgba(6, 8, 15, 0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '12px', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 5 }}>
                <span style={{ fontSize: '12px', color: '#e2e8f0', fontWeight: 600 }}>
                  💡 {systemFeedback.detail || tutorMessage}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 800, color: isCurrentMatched ? '#10e599' : 'var(--primary)' }}>
                  {matchPercent}% Précision Cible
                </span>
              </div>
            )}
          </div>

          {/* Barre d'outils et réglages caméra sous la vidéo */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', background: 'rgba(13, 19, 34, 0.5)', padding: '10px 16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={() => setIsMirrored(!isMirrored)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.1)', background: isMirrored ? 'rgba(0, 240, 255, 0.15)' : 'transparent', color: isMirrored ? 'var(--primary)' : 'var(--text-muted)', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                aria-label="Inverser le mode miroir"
              >
                Miroir : {isMirrored ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setIsGhostActive(!isGhostActive)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.1)', background: isGhostActive ? 'rgba(0, 240, 255, 0.15)' : 'transparent', color: isGhostActive ? 'var(--primary)' : 'var(--text-muted)', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                aria-label="Activer ou désactiver la main fantôme 3D"
              >
                Main Fantôme 3D : {isGhostActive ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setShowUserSkeleton(!showUserSkeleton)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.1)', background: showUserSkeleton ? 'rgba(0, 240, 255, 0.15)' : 'transparent', color: showUserSkeleton ? 'var(--primary)' : 'var(--text-muted)', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                aria-label="Activer ou désactiver le squelette utilisateur"
              >
                Squelette : {showUserSkeleton ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setIsDebugMode(!isDebugMode)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.1)', background: isDebugMode ? 'rgba(56, 189, 248, 0.25)' : 'transparent', color: isDebugMode ? '#38bdf8' : 'var(--text-muted)', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                aria-label="Activer le mode debug phonologique"
              >
                Mode Debug : {isDebugMode ? 'ON' : 'OFF'}
              </button>
            </div>

            {availableCameras.length > 1 && (
              <select
                value={cameraSource}
                onChange={(e) => handleCameraSourceChange(e.target.value)}
                style={{ padding: '6px 10px', background: '#06080f', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                aria-label="Sélectionner la source caméra"
              >
                <option value="user">📸 Caméra Avant</option>
                <option value="environment">🔄 Caméra Arrière</option>
                {availableCameras.map(c => (
                  <option key={c.deviceId} value={c.deviceId}>{c.label || 'Caméra'}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* COLONNE DROITE : Configuration Cible Demandée (Modèle 3D PBR Scan) */}
        <div className="practice-col-target">
          
          {/* CARTE 1 : Fiche Cible avec Modèle 3D PBR Scan Réaliste */}
          <div style={{ 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border-light)', 
            borderRadius: '20px', 
            padding: '18px', 
            backdropFilter: 'blur(20px)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Configuration Cible Demandée
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                  <h2 style={{ fontSize: '2rem', fontWeight: 900, margin: '2px 0 0', color: '#fff', letterSpacing: '-0.02em' }}>
                    {targetSign.replace('_', ' ')}
                  </h2>
                  <span style={{ 
                    fontSize: '12px', 
                    color: isWordTarget ? '#10e599' : 'rgba(56, 189, 248, 0.95)', 
                    background: isWordTarget ? 'rgba(16, 229, 153, 0.12)' : 'rgba(56, 189, 248, 0.12)', 
                    border: `1px solid ${isWordTarget ? 'rgba(16, 229, 153, 0.35)' : 'rgba(56, 189, 248, 0.28)'}`, 
                    padding: '2px 8px', 
                    borderRadius: '6px', 
                    fontWeight: 700 
                  }}>
                    {isWordTarget ? 'Vidéo Référence ASL' : 'Modèle 3D PBR Scan'}
                  </span>
                </div>
              </div>

              {/* Contrôles d'angle 3D (Alphabet) ou Badge Vidéo (Mots) */}
              {isWordTarget ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(6, 8, 15, 0.6)', padding: '5px 10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <Video size={14} color="#10e599" />
                  <span style={{ fontSize: '12px', color: '#10e599', fontWeight: 700 }}>Démonstration Vidéo</span>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '4px', background: 'rgba(6, 8, 15, 0.6)', padding: '3px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  {['front', 'side', 'top'].map((ang) => (
                    <button
                      key={ang}
                      onClick={() => handlePbrAngleChange(ang)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '5px',
                        fontSize: '12px',
                        fontWeight: 700,
                        border: 'none',
                        background: pbrViewAngle === ang ? 'var(--primary)' : 'transparent',
                        color: pbrViewAngle === ang ? '#040810' : 'var(--text-ghost)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {ang === 'front' ? 'Face' : ang === 'side' ? 'Profil' : 'Dessus'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Viewport Média Cible : Vidéo Démo synchronisée OU Modèle 3D PBR Scan pour Alphabet */}
            <div style={{ 
              width: '100%', 
              height: '320px', 
              position: 'relative', 
              borderRadius: '16px', 
              overflow: 'hidden', 
              background: isWordTarget 
                ? '#020408' 
                : 'radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.15) 0%, rgba(3, 7, 18, 0.95) 80%)',
              border: isWordTarget 
                ? '1px solid rgba(16, 229, 153, 0.35)' 
                : '1px solid rgba(0, 240, 255, 0.25)',
              boxShadow: 'inset 0 0 35px rgba(0, 0, 0, 0.8)'
            }}>
              
              {/* Si mot de vocabulaire : Lecteur Vidéo haute performance avec miroir synchronisé */}
              {isWordTarget && targetVideoUrl && (
                <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                  <video
                    ref={targetVideoRef}
                    key={targetVideoUrl}
                    src={targetVideoUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    style={{ 
                      width: '100%', 
                      height: '100%', 
                      objectFit: 'cover',
                      transform: isMirrored ? 'scaleX(-1)' : 'none',
                      transition: 'transform 0.2s ease'
                    }}
                  />
                  {/* Contrôles Vidéo flottants (0.5x, 0.75x, 1x) */}
                  <div style={{ position: 'absolute', bottom: '10px', left: '12px', right: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(6, 8, 15, 0.88)', backdropFilter: 'blur(12px)', padding: '6px 14px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.12)', zIndex: 3 }}>
                    <button
                      onClick={toggleTargetVideoPlay}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: '12px' }}
                      aria-label={isPlayingTargetVideo ? 'Mettre en pause' : 'Lancer la vidéo'}
                    >
                      {isPlayingTargetVideo ? <Pause size={14} color="var(--primary)" /> : <Play size={14} color="var(--primary)" />}
                      <span>{isPlayingTargetVideo ? 'Pause' : 'Lecture'}</span>
                    </button>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {[0.5, 0.75, 1.0].map(spd => (
                        <button
                          key={spd}
                          onClick={() => handleTargetVideoSpeed(spd)}
                          style={{ 
                            padding: '3px 8px', 
                            borderRadius: '6px', 
                            border: 'none', 
                            background: targetVideoSpeed === spd ? 'var(--primary)' : 'rgba(255, 255, 255, 0.08)', 
                            color: targetVideoSpeed === spd ? '#040810' : '#fff', 
                            fontSize: '12px', 
                            fontWeight: 700, 
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Si alphabet : Viewport 3D PBR Réaliste Interactif (OrbitControls 360°) */}
              <div style={{ width: '100%', height: '100%', display: isWordTarget ? 'none' : 'block', position: 'relative' }}>
                <canvas 
                  ref={pbrCanvasRef} 
                  style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' }}
                  aria-label={`Visualiseur 3D PBR réaliste de la pose cible ${targetSign}`}
                />
                
                {/* Indication interactive */}
                <div style={{ position: 'absolute', bottom: '8px', left: '10px', right: '10px', textAlign: 'center', pointerEvents: 'none' }}>
                  <span style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.85)', background: 'rgba(6, 8, 15, 0.85)', padding: '4px 12px', borderRadius: '9999px', backdropFilter: 'blur(8px)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    ↺ Rotation 360° interactive (glisser pour inspecter)
                  </span>
                </div>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.5, color: '#cbd5e1' }}>
              {DESCRIPTIONS[targetSign] || "Reproduisez la configuration exacte de la main face à la caméra."}
            </p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                onClick={() => onNavigateToStudy && onNavigateToStudy(targetSign)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: 'var(--primary)',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Eye size={14} />
                <span>Ouvrir dans l'Encyclopédie 3D</span>
              </button>
              {isWordTarget && (
                <span style={{ fontSize: '11px', color: 'var(--text-ghost)' }}>
                  Source : ASL University / Lifeprint
                </span>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
