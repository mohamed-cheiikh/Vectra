import { useState, useEffect } from 'react';
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';
import { MEDIAPIPE_WASM_URL } from '../data/constants.js';
import { AlphabetClassifier } from '../recognition/classifier.js';
import { SequenceClassifier } from '../recognition/sequence_classifier.js';
import { GhostHandScene } from '../three/ghost_hand.js';

/**
 * useCamera
 *
 * Gère tout le cycle de vie caméra :
 *  - Énumération des périphériques vidéo disponibles
 *  - Initialisation de MediaPipe HandLandmarker + FaceLandmarker
 *  - Initialisation du GhostHandScene Three.js
 *  - Démarrage / arrêt du flux vidéo
 *  - Changement de source caméra à chaud
 *
 * @param {object} params
 * @param {React.RefObject}  params.videoRef        - ref sur l'élément <video>
 * @param {React.RefObject}  params.canvasRef       - ref sur le canvas WebGL Three.js
 * @param {React.RefObject}  params.stateRef        - ref mutable partagée (handLandmarker, ghostHand, …)
 * @param {React.RefObject}  params.targetSignRef   - ref sur le signe cible courant
 * @param {function}         params.onCameraReady   - callback appelé quand la caméra est prête (démarre la boucle RAF)
 * @param {function}         params.setEngineStatus - setter pour afficher le statut moteur dans PracticeView
 * @param {function}         params.setSystemFeedback - setter pour le bandeau feedback
 */
export function useCamera({
  videoRef,
  canvasRef,
  stateRef,
  targetSignRef,
  onCameraReady,
  setEngineStatus,
  setSystemFeedback,
}) {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraSource, setCameraSource] = useState('user');
  const [availableCameras, setAvailableCameras] = useState([]);
  const [cameraError, setCameraError] = useState(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [hardwareCameraInfo, setHardwareCameraInfo] = useState('');

  // Énumération des caméras disponibles au montage
  useEffect(() => {
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then(devices => {
        const cams = devices.filter(d => d.kind === 'videoinput');
        setAvailableCameras(cams);
      }).catch(() => {});
    }
  }, []);

  /**
   * Démarre la caméra et initialise tous les moteurs MediaPipe / Three.js.
   * @param {string|null} sourceOverride - deviceId ou facingMode optionnel
   */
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
      // --- GhostHand Three.js ---
      if (!stateRef.current.ghostHand && canvasRef.current) {
        stateRef.current.ghostHand = new GhostHandScene(canvasRef.current);
        await stateRef.current.ghostHand.loadCanonicalPoses('./models/canonical_hands.json');
        stateRef.current.canonicalPoses = stateRef.current.ghostHand.canonicalPoses;
        stateRef.current.ghostHand.setPoseByLetter(targetSignRef.current);
      }

      // --- Classificateur Alphabet MLP ---
      if (!stateRef.current.classifier) {
        stateRef.current.classifier = new AlphabetClassifier('./models/alphabet_weights.json');
        await stateRef.current.classifier.load();
      }

      // --- Classificateur Séquentiel (Phase 3) ---
      if (!stateRef.current.sequenceClassifier) {
        stateRef.current.sequenceClassifier = new SequenceClassifier('./models/sequence_model_weights.json');
        await stateRef.current.sequenceClassifier.load();
      }

      // --- MediaPipe HandLandmarker ---
      if (!stateRef.current.handLandmarker) {
        const vision = await FilesetResolver.forVisionTasks(
          MEDIAPIPE_WASM_URL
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

      // --- MediaPipe FaceLandmarker (facultatif — dégradé gracieux) ---
      if (!stateRef.current.faceLandmarker) {
        try {
          const vision = await FilesetResolver.forVisionTasks(
            MEDIAPIPE_WASM_URL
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

      // --- Contraintes flux vidéo ---
      // Uniquement des valeurs « ideal » : des minimums (ex. 30 FPS) rejettent les webcams
      // qui tombent à 15 FPS en basse lumière (OverconstrainedError → caméra jamais ouverte).
      const source = (chosenSource === 'user' || chosenSource === 'environment')
        ? { facingMode: chosenSource }
        : { deviceId: { exact: chosenSource } };
      const constraints = {
        video: { ...source, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } },
        audio: false
      };

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (constraintErr) {
        if (constraintErr.name !== 'OverconstrainedError') throw constraintErr;
        // Dernier recours : n'importe quelle caméra disponible.
        console.warn('[Camera] Contraintes non satisfaites, repli sur la caméra par défaut :', constraintErr.constraint);
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      stateRef.current.activeStream = stream;

      // Info matérielle flux réel
      const videoTrack = stream.getVideoTracks()[0];
      const actualSettings = videoTrack ? videoTrack.getSettings() : {};
      const hwInfo = `${actualSettings.width || 640}x${actualSettings.height || 480} @ ${actualSettings.frameRate ? Math.round(actualSettings.frameRate) : 30} FPS`;
      console.log(`[Camera Hardware] Flux actif : ${hwInfo}`);
      setHardwareCameraInfo(hwInfo);

      if (!videoRef.current) {
        // Sans élément <video>, onloadedmetadata ne se déclenche jamais : on échoue explicitement.
        stream.getTracks().forEach(t => t.stop());
        stateRef.current.activeStream = null;
        throw new Error("élément vidéo absent (la vue doit monter <video> avant d'activer la caméra)");
      }
      {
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
          // Démarre la boucle de rendu / inférence
          if (onCameraReady) onCameraReady();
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

  /**
   * Arrête le flux caméra actif et annule la boucle RAF.
   */
  const handleStopCamera = () => {
    if (stateRef.current.activeStream) {
      stateRef.current.activeStream.getTracks().forEach(t => t.stop());
      stateRef.current.activeStream = null;
    }
    if (stateRef.current.animFrameId) {
      cancelAnimationFrame(stateRef.current.animFrameId);
      stateRef.current.animFrameId = null;
    }
    setIsCameraActive(false);
    setEngineStatus('Moteur Prêt');
  };

  /**
   * Change la source caméra à chaud (si la caméra est active, redémarre le flux).
   * @param {string} newSource - deviceId ou facingMode
   */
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

  return {
    isCameraActive,
    setIsCameraActive,
    cameraSource,
    availableCameras,
    cameraError,
    setCameraError,
    isStartingCamera,
    hardwareCameraInfo,
    handleStartCamera,
    handleStopCamera,
    handleCameraSourceChange,
  };
}
