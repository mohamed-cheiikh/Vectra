/**
 * SignCoach MR — Application Complète de Pratique & Réalité Mixte (Phase 4)
 * Combine :
 *  1. MediaPipe Tasks-Vision (HandLandmarker)
 *  2. Moteur d'Inférence Léger Alphabet (AlphabetClassifier)
 *  3. Moteur 3D Three.js Main Fantôme (GhostHandScene)
 *  4. Double Indicateur d'Accessibilité (Daltonisme)
 */

import {
  FilesetResolver,
  HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

import { AlphabetClassifier } from "./src/recognition/classifier.js";
import { GhostHandScene } from "./src/three/ghost_hand.js";
import { StudyHand3DViewer } from "./src/three/study_hand_3d.js";
import { normalizeLandmarks } from "./src/utils/normalize.js";

// Alphabet statique (24 lettres)
const STATIC_ALPHABET = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K',
  'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y', 'Z'
];

const DESCRIPTIONS = {
  'A': "Poing fermé, le pouce reste dressé verticalement sur le côté de l'index.",
  'B': "Quatre doigts tendus et serrés vers le haut, le pouce replié en travers de la paume.",
  'C': "Tous les doigts courbés formant un demi-cercle (la lettre C).",
  'D': "Index pointé vers le haut, les trois autres doigts forment un cercle touchant le pouce.",
  'E': "Les quatre doigts repliés vers le bas, les ongles reposant sur le pouce courbé sous eux.",
  'F': "Le pouce et l'index se touchent en formant un cercle (signe OK), les trois autres doigts sont tendus.",
  'G': "Index et pouce parallèles pointant horizontalement sur le côté.",
  'H': "Index et majeur tendus ensemble horizontalement, les autres repliés.",
  'I': "Seul l'auriculaire est dressé vers le haut, les autres doigts fermés en poing.",
  'J': "L'auriculaire dressé décrit une courbe en forme de J dans l'air.",
  'K': "Index vers le haut, majeur vers l'avant, le pouce coincé entre les deux.",
  'L': "L'index et le pouce forment un angle droit (la lettre L).",
  'M': "Trois doigts (index, majeur, annulaire) repliés par-dessus le pouce.",
  'N': "Deux doigts (index et majeur) repliés par-dessus le pouce.",
  'O': "Tous les bouts des doigts touchent le pouce pour former la lettre O.",
  'P': "Comme la lettre K, mais la main pointe vers le bas.",
  'Q': "Comme la lettre G, mais la main pointe vers le bas.",
  'R': "L'index et le majeur sont croisés l'un sur l'autre et tendus vers le haut.",
  'S': "Poing serré, le pouce est replié par-dessus les doigts fermés.",
  'T': "Le pouce est glissé entre l'index et le majeur repliés.",
  'U': "Index et majeur tendus ensemble et collés vers le haut.",
  'V': "Index et majeur tendus et écartés en V (signe de la victoire).",
  'W': "Index, majeur et annulaire tendus et écartés vers le haut (3 doigts).",
  'X': "Index recourbé en forme de crochet, les autres doigts fermés.",
  'Y': "Pouce et auriculaire étendus vers l'extérieur (signe shaka / téléphone).",
  'Z': "L'index pointé trace le tracé en zigzag de la lettre Z dans l'air."
};

const WORD_VIDEOS = {
  'HELLO': '/videos/signs/hello.mp4',
  'THANK_YOU': '/videos/signs/thank_you.mp4',
  'THANK-YOU': '/videos/signs/thank_you.mp4',
  'PLEASE': '/videos/signs/please.mp4',
  'HELP': '/videos/signs/help.mp4',
  'YES': '/videos/signs/yes.mp4',
  'WATER': '/videos/signs/water.mp4',
  'NAME': '/videos/signs/name.mp4',
  'SORRY': '/videos/signs/sorry.mp4'
};

const PHONOLOGY_TRANSLATIONS = {
  // Emplacements (Locations)
  'neutral_space': 'Espace neutre (devant le torse)',
  'forehead': 'Front / Tempe (salut poli)',
  'chin': 'Menton / Lèvres',
  'chest': 'Poitrine / Cœur',
  'mouth': 'Bouche',
  'non_dominant_palm': 'Paume de la main non dominante',

  // Orientations
  'outward': "Vers l'avant (interlocuteur)",
  'inward': 'Vers soi / corps',
  'palm_forward': "Vers l'avant (face à la caméra)",
  'palm_inward': 'Vers soi / poitrine',
  'palm_inward_to_forward': "Vers soi puis vers l'avant",
  'palm_upward_base': 'Paume tournée vers le haut',
  'palm_left': 'Paume orientée vers le côté',

  // Mouvements
  'none': 'Statique (aucun mouvement)',
  'static': 'Statique (aucun mouvement)',
  'outward_slight_arc': 'Arc léger vers l\'avant (salut militaire poli)',
  'chin_to_forward': 'Départ du menton vers l\'avant (merci)',
  'forward_downward_arc': 'Arc fluide vers l\'avant et le bas (merci)',
  'rubbing_chest_circular': 'Mouvement circulaire frottant sur la poitrine (s\'il vous plaît)',
  'circular_clockwise': 'Cercles réguliers dans le sens horaire sur la poitrine',
  'rubbing_fist_circular_chest': 'Poing frottant en cercles sur la poitrine (désolé)',
  'upward_elevation': 'Soulèvement vertical du poing sur la paume de soutien (aide)',
  'double_tap_chin': 'Deux tapotements légers sur le menton (eau)',
  'nodding_down_twice': 'Deux hochements verticaux du poignet (oui)',
  'tapping_fingers_cross': 'Deux tapotements croisés des doigts en croix (nom)',
  'snapping_closure_twice': 'Double claquement des doigts sur le pouce (non)',
  'outward_flick': 'Mouvement sec d\'ouverture vers l\'extérieur (fini)',

  // Configurations de mains
  'one_hand': '1 main dominante',
  'two_hands_symmetric': '2 mains symétriques',
  'two_hands_asymmetric': '2 mains (main dominante active + main d\'appui passive)'
};

const PRACTICE_WORDS = [
  'HELLO', 'THANK_YOU', 'PLEASE', 'HELP',
  'SORRY', 'NAME', 'WATER', 'YES'
];

const WORD_HANDSHAPES = {
  'HELLO': 'B',
  'THANK_YOU': 'B',
  'THANK-YOU': 'B',
  'PLEASE': 'B',
  'HELP': 'A',
  'SORRY': 'A',
  'NAME': 'H',
  'WATER': 'W',
  'YES': 'S'
};

const state = {
  handLandmarker: null,
  classifier: null,
  ghostHand: null,
  canonicalPoses: null,
  catalogData: null,
  selectedPracticeCategory: 'alphabet', // 'alphabet' ou 'words'
  selectedStudyCategory: 'alphabet', // 'alphabet' ou 'words'
  selectedStudySignId: 'A',
  study3dViewer: null,
  quizState: null,
  isCameraRunning: false,
  isMirrored: true,
  numHands: 1,
  delegate: 'GPU',
  minConfidence: 0.5,
  currentMode: 'practice', // 'practice', 'study', ou 'quiz'
  targetLetter: 'A',
  lastVideoTime: -1,
  // Gestion Multi-Caméra & Flux
  activeStream: null,
  currentCameraSource: 'user',
  availableCameras: [],
  // Métriques
  fpsHistory: [],
  lastFrameTimestamp: performance.now(),
  currentFps: 0,
  // Tuteur Intelligent
  lastTutorCallTimestamp: 0,
  isTutorRequestInFlight: false
};

const DOM = {
  webcam: document.getElementById('webcam'),
  canvas: document.getElementById('output_canvas'),
  stageOverlay: document.getElementById('startOverlay'),
  btnStartCamera: document.getElementById('btnStartCamera'),
  insecureNotice: document.getElementById('insecureContextNotice'),
  btnSwitchHttps: document.getElementById('btnSwitchHttps'),
  btnGoLocalhost: document.getElementById('btnGoLocalhost'),
  cameraSelect: document.getElementById('cameraSelect'),
  cameraSelectLive: document.getElementById('cameraSelectLive'),
  btnQuickSwitchCam: document.getElementById('btnQuickSwitchCam'),
  liveHud: document.getElementById('liveHud'),
  metricFps: document.getElementById('metricFps'),
  metricDetected: document.getElementById('metricDetected'),
  metricScore: document.getElementById('metricScore'),
  hudTargetLetter: document.getElementById('hudTargetLetter'),
  guidancePill: document.getElementById('guidancePill'),
  navModePractice: document.getElementById('navModePractice'),
  navModeStudy: document.getElementById('navModeStudy'),
  navModeQuiz: document.getElementById('navModeQuiz'),
  viewPractice: document.getElementById('viewPractice'),
  viewStudy: document.getElementById('viewStudy'),
  viewQuiz: document.getElementById('viewQuiz'),
  // Mode Voir (Étude & Fiches RAG)
  btnStudyTabAlphabet: document.getElementById('btnStudyTabAlphabet'),
  btnStudyTabWords: document.getElementById('btnStudyTabWords'),
  studyCarousel: document.getElementById('studyCarousel'),
  studyCanvasWrapper: document.getElementById('studyCanvasWrapper'),
  studyCanvas3d: document.getElementById('studyCanvas3d'),
  studyModelStatus: document.getElementById('studyModelStatus'),
  studyLoadingSpinner: document.getElementById('studyLoadingSpinner'),
  studyVideoWrapper: document.getElementById('studyVideoWrapper'),
  studyVideoPlayer: document.getElementById('studyVideoPlayer'),
  btnVideoTogglePlay: document.getElementById('btnVideoTogglePlay'),
  btnVideoSpeedSlow: document.getElementById('btnVideoSpeedSlow'),
  btnVideoSpeedNormal: document.getElementById('btnVideoSpeedNormal'),
  study3dControls: document.getElementById('study3dControls'),
  studyViewerHint: document.getElementById('studyViewerHint'),
  btnAngleFront: document.getElementById('btnAngleFront'),
  btnAngleSide: document.getElementById('btnAngleSide'),
  btnAngleTop: document.getElementById('btnAngleTop'),
  btnResetView: document.getElementById('btnResetView'),
  studyGloss: document.getElementById('studyGloss'),
  studyThemeBadge: document.getElementById('studyThemeBadge'),
  studyDominantHand: document.getElementById('studyDominantHand'),
  studyLocation: document.getElementById('studyLocation'),
  studyOrientation: document.getElementById('studyOrientation'),
  studyMovement: document.getElementById('studyMovement'),
  studyDescription: document.getElementById('studyDescription'),
  studyMistakesList: document.getElementById('studyMistakesList'),
  studyTipsList: document.getElementById('studyTipsList'),
  studySource: document.getElementById('studySource'),
  btnPracticeThisSign: document.getElementById('btnPracticeThisSign'),
  // Mode Quiz (Évaluation & Bilan Leitner)
  quizProgressBadge: document.getElementById('quizProgressBadge'),
  quizScoreBadge: document.getElementById('quizScoreBadge'),
  quizQuestionCard: document.getElementById('quizQuestionCard'),
  quizPromptTitle: document.getElementById('quizPromptTitle'),
  quizPreviewCanvas: document.getElementById('quizPreviewCanvas'),
  quizOptionsGrid: document.getElementById('quizOptionsGrid'),
  quizFeedbackBox: document.getElementById('quizFeedbackBox'),
  btnNextQuizQuestion: document.getElementById('btnNextQuizQuestion'),
  quizSummaryCard: document.getElementById('quizSummaryCard'),
  quizFinalPercent: document.getElementById('quizFinalPercent'),
  quizMasteredList: document.getElementById('quizMasteredList'),
  quizReviewList: document.getElementById('quizReviewList'),
  btnRestartQuiz: document.getElementById('btnRestartQuiz'),
  btnBackToPractice: document.getElementById('btnBackToPractice'),
  btnPracticeTabAlphabet: document.getElementById('btnPracticeTabAlphabet'),
  btnPracticeTabWords: document.getElementById('btnPracticeTabWords'),
  lettersCarousel: document.getElementById('lettersCarousel'),
  tipDescription: document.getElementById('tipDescription'),
  accMatchPercent: document.getElementById('accMatchPercent'),
  matchProgressBar: document.getElementById('matchProgressBar'),
  tutorCard: document.getElementById('tutorCard'),
  tutorStatusBadge: document.getElementById('tutorStatusBadge'),
  tutorMessage: document.getElementById('tutorMessage'),
  chips: {
    thumb: document.getElementById('chipThumb'),
    index: document.getElementById('chipIndex'),
    middle: document.getElementById('chipMiddle'),
    ring: document.getElementById('chipRing'),
    pinky: document.getElementById('chipPinky')
  },
  icons: {
    thumb: document.getElementById('iconThumb'),
    index: document.getElementById('iconIndex'),
    middle: document.getElementById('iconMiddle'),
    ring: document.getElementById('iconRing'),
    pinky: document.getElementById('iconPinky')
  },
  engineStatus: document.getElementById('engineStatus'),
  numHandsSelect: document.getElementById('numHandsSelect'),
  btnToggleMirror: document.getElementById('btnToggleMirror'),
  btnToggleGhost: document.getElementById('btnToggleGhost'),
  btnRunBenchmark: document.getElementById('btnRunBenchmark'),
  btnExportReport: document.getElementById('btnExportReport'),
  logOutput: document.getElementById('logOutput'),
  btnClearLog: document.getElementById('btnClearLog')
};

function log(msg) {
  const timestamp = new Date().toLocaleTimeString();
  DOM.logOutput.textContent = `[${timestamp}] ${msg}\n` + DOM.logOutput.textContent;
}

// 0. Vérification du Contexte Sécurisé & Énumération Caméras
function checkSecureContext() {
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const isHttps = window.location.protocol === 'https:';
  const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  if (!hasMediaDevices && !isHttps && !isLocal) {
    if (DOM.insecureNotice) DOM.insecureNotice.style.display = 'flex';
    if (DOM.btnStartCamera) {
      DOM.btnStartCamera.disabled = true;
      DOM.btnStartCamera.style.opacity = '0.5';
    }
    log('⚠️ Contexte non sécurisé (HTTP sur IP). Les navigateurs bloquent getUserMedia. Passez en HTTPS.');
    return false;
  }
  return true;
}

async function enumerateCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(d => d.kind === 'videoinput');
    state.availableCameras = videoDevices;

    const populateSelect = (selectEl) => {
      if (!selectEl) return;
      const currentSelected = selectEl.value;
      selectEl.innerHTML = '';

      // Options génériques par orientation
      const optUser = document.createElement('option');
      optUser.value = 'user';
      optUser.textContent = '📸 Caméra Frontale / Selfie (Webcam PC)';
      selectEl.appendChild(optUser);

      const optEnv = document.createElement('option');
      optEnv.value = 'environment';
      optEnv.textContent = '🔄 Caméra Arrière (Téléphone Mobile)';
      selectEl.appendChild(optEnv);

      // Appareils physiques détectés
      videoDevices.forEach((dev, idx) => {
        const opt = document.createElement('option');
        opt.value = dev.deviceId;
        const label = dev.label || `Caméra vidéo ${idx + 1}`;
        opt.textContent = `📹 ${label}`;
        selectEl.appendChild(opt);
      });

      if (currentSelected && [...selectEl.options].some(o => o.value === currentSelected)) {
        selectEl.value = currentSelected;
      }
    };

    populateSelect(DOM.cameraSelect);
    populateSelect(DOM.cameraSelectLive);
    log(`Caméras disponibles détectées : ${videoDevices.length} périphérique(s).`);
  } catch (err) {
    log(`Notice énumération : ${err.message}`);
  }
}

function setMirror(enabled) {
  state.isMirrored = enabled;
  DOM.webcam.classList.toggle('mirror-mode', enabled);
  DOM.canvas.classList.toggle('mirror-mode', enabled);
  DOM.btnToggleMirror.classList.toggle('active', enabled);
  DOM.btnToggleMirror.textContent = enabled ? 'Miroir Activé' : 'Miroir Désactivé';
}

// 1. Initialisation des Moteurs (MediaPipe + Classifier + Three.js)
async function initEngines() {
  if (DOM.engineStatus) {
    DOM.engineStatus.textContent = 'Chargement moteurs...';
    DOM.engineStatus.style.color = '#38bdf8';
  }

  // 1.1 Initialisation Three.js Ghost Hand
  try {
    state.ghostHand = new GhostHandScene(DOM.canvas);
    await state.ghostHand.loadCanonicalPoses('./models/canonical_hands.json');
    state.ghostHand.setPoseByLetter(state.targetLetter);
    drawTargetMiniPreview(state.targetLetter);
  } catch (err) {
    log(`Erreur Three.js GhostHand: ${err.message}`);
  }

  // 1.2 Initialisation du Classifier MLP
  try {
    state.classifier = new AlphabetClassifier('./models/alphabet_weights.json');
    await state.classifier.load();
  } catch (err) {
    log(`Erreur Classifier: ${err.message}`);
  }

  // 1.3 Initialisation MediaPipe HandLandmarker avec fallback GPU -> CPU
  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    try {
      state.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: state.numHands,
        minHandDetectionConfidence: state.minConfidence,
        minHandPresenceConfidence: state.minConfidence,
        minTrackingConfidence: state.minConfidence
      });
      log('MediaPipe initialisé avec accélération GPU.');
    } catch (gpuErr) {
      log(`GPU non supporté (${gpuErr.message}), bascule sur CPU...`);
      state.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "CPU"
        },
        runningMode: "VIDEO",
        numHands: state.numHands,
        minHandDetectionConfidence: state.minConfidence,
        minHandPresenceConfidence: state.minConfidence,
        minTrackingConfidence: state.minConfidence
      });
      log('MediaPipe initialisé en mode CPU.');
    }

    if (DOM.engineStatus) {
      DOM.engineStatus.textContent = 'Moteurs Prêts';
      DOM.engineStatus.style.color = '#10b981';
    }
    log('MediaPipe, Classifier et Three.js opérationnels.');
  } catch (err) {
    if (DOM.engineStatus) {
      DOM.engineStatus.textContent = 'Erreur Moteur';
      DOM.engineStatus.style.color = '#ef4444';
    }
    log(`Erreur Init MediaPipe: ${err.message}`);
  }
}

// 2. Gestion de Flux Vidéo & Démarrage Caméra
async function getCameraStream(source) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("L'API média n'est pas disponible dans ce contexte. Veuillez passer en HTTPS ou ouvrir sur http://localhost:5173.");
  }

  // Arrêter l'ancien flux si actif
  if (state.activeStream) {
    state.activeStream.getTracks().forEach(t => t.stop());
    state.activeStream = null;
  }

  let videoConstraints;
  if (!source || source === 'user') {
    videoConstraints = { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } };
    setMirror(true);
  } else if (source === 'environment') {
    videoConstraints = { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } };
    setMirror(false); // La caméra arrière n'a pas besoin de miroir
  } else {
    // deviceId explicite
    videoConstraints = { deviceId: { exact: source }, width: { ideal: 640 }, height: { ideal: 480 } };
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: false
    });
  } catch (err) {
    // Si facingMode exact ou deviceId échoue, fallback doux sur facingMode simple
    if (source === 'environment') {
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false
      });
    }
    throw err;
  }
}

async function startCamera(source = null) {
  try {
    const selectedSource = source || DOM.cameraSelect?.value || 'user';
    state.currentCameraSource = selectedSource;

    DOM.engineStatus.textContent = 'Connexion caméra...';
    const stream = await getCameraStream(selectedSource);
    state.activeStream = stream;
    DOM.webcam.srcObject = stream;

    await new Promise(r => { DOM.webcam.onloadedmetadata = () => { DOM.webcam.play(); r(); }; });

    state.isCameraRunning = true;
    if (DOM.stageOverlay) DOM.stageOverlay.style.display = 'none';
    if (DOM.liveHud) DOM.liveHud.style.display = 'flex';
    if (DOM.btnRunBenchmark) DOM.btnRunBenchmark.disabled = false;
    if (DOM.btnExportReport) DOM.btnExportReport.disabled = false;

    // Ré-énumérer maintenant que la permission a révélé les labels de toutes les caméras
    try {
      await enumerateCameras();
      if (DOM.cameraSelect) DOM.cameraSelect.value = selectedSource;
      if (DOM.cameraSelectLive) DOM.cameraSelectLive.value = selectedSource;
    } catch (e) {
      log(`Avertissement énumération : ${e.message}`);
    }

    resizeViewports();
    window.addEventListener('resize', resizeViewports);

    if (DOM.engineStatus) {
      DOM.engineStatus.textContent = 'Caméra Active';
      DOM.engineStatus.style.color = '#10b981';
    }

    log(`Caméra connectée [${selectedSource}]. Démarrage de la réalité mixte.`);
    requestAnimationFrame(renderLoop);
  } catch (err) {
    log(`Erreur Caméra : ${err.message}`);
    alert(`Caméra inaccessible : ${err.message}\n\nSi vous êtes sur mobile ou réseau local, veillez à utiliser https:// ou ouvrez sur http://localhost sur votre PC.`);
  }
}

async function switchCamera(newSource) {
  if (!newSource) return;
  log(`Basculement vers la caméra : ${newSource}...`);
  try {
    const stream = await getCameraStream(newSource);
    state.activeStream = stream;
    DOM.webcam.srcObject = stream;
    state.currentCameraSource = newSource;

    if (DOM.cameraSelect) DOM.cameraSelect.value = newSource;
    if (DOM.cameraSelectLive) DOM.cameraSelectLive.value = newSource;

    await new Promise(r => { DOM.webcam.onloadedmetadata = () => { DOM.webcam.play(); r(); }; });
    resizeViewports();
    if (DOM.engineStatus) {
      DOM.engineStatus.textContent = 'Caméra Active';
      DOM.engineStatus.style.color = '#10b981';
    }
    log(`Caméra active modifiée avec succès : ${newSource}`);
  } catch (err) {
    log(`Échec du changement de caméra : ${err.message}`);
    alert(`Impossible d'activer cette caméra : ${err.message}`);
  }
}

function quickCycleCamera() {
  const options = DOM.cameraSelectLive ? [...DOM.cameraSelectLive.options].map(o => o.value) : ['user', 'environment'];
  if (options.length <= 1) return;
  const currentIdx = options.indexOf(state.currentCameraSource);
  const nextIdx = (currentIdx + 1) % options.length;
  const nextSource = options[nextIdx];
  switchCamera(nextSource);
}

function resizeViewports() {
  if (!DOM.webcam.videoWidth) return;
  const w = DOM.webcam.videoWidth;
  const h = DOM.webcam.videoHeight;
  DOM.canvas.width = w;
  DOM.canvas.height = h;
  state.ghostHand.resize(w, h);
}

// 3. Boucle Principale de Réalité Mixte (Render Loop)
function renderLoop() {
  if (!state.isCameraRunning) return;

  const now = performance.now();
  const delta = now - state.lastFrameTimestamp;
  state.lastFrameTimestamp = now;

  // Calcul FPS lissé
  if (delta > 0) {
    state.fpsHistory.push(1000 / delta);
    if (state.fpsHistory.length > 20) state.fpsHistory.shift();
    state.currentFps = state.fpsHistory.reduce((a, b) => a + b, 0) / state.fpsHistory.length;
    if (DOM.metricFps) DOM.metricFps.textContent = state.currentFps.toFixed(1);
  }

  // Traitement d'inférence MediaPipe (uniquement si la vidéo est active et prête)
  if (state.handLandmarker && DOM.webcam && DOM.webcam.readyState >= 2 && DOM.webcam.currentTime !== state.lastVideoTime) {
    state.lastVideoTime = DOM.webcam.currentTime;
    try {
      const results = state.handLandmarker.detectForVideo(DOM.webcam, now);

      if (results && results.landmarks && results.landmarks.length > 0) {
        if (DOM.guidancePill) DOM.guidancePill.style.display = 'none';
        const userLandmarks = results.landmarks[0];
        const normCoords42 = normalizeLandmarks(userLandmarks, DOM.canvas.width, DOM.canvas.height);

        let pred = null;
        // Inférence locale AlphabetClassifier (< 0.1 ms)
        if (state.classifier && normCoords42) {
          pred = state.classifier.predict(normCoords42);
          if (DOM.metricDetected) DOM.metricDetected.textContent = pred.predictedClass;
          if (DOM.metricScore) DOM.metricScore.textContent = `${(pred.confidence * 100).toFixed(0)}%`;
        }

        // Récupération de la pose cible canonique pour la lettre ou le mot actif
        if (state.ghostHand && state.ghostHand.canonicalPoses) {
          const targetHandshape = WORD_HANDSHAPES[state.targetLetter] || state.targetLetter;
          const targetCoords42 = state.ghostHand.canonicalPoses[targetHandshape];

          if (targetCoords42) {
            // Évaluation de correspondance doigt par doigt & latérale
            if (normCoords42) {
              const thumbX = userLandmarks[2].x;
              const pinkyX = userLandmarks[17].x;
              const flipX = (pinkyX >= thumbX) ? 1 : -1;
              const evalRes = state.ghostHand.evaluateFingerMatches(normCoords42, targetCoords42, flipX);
              const isClassMatched = pred && (
                pred.predictedClass === state.targetLetter ||
                pred.rawClass === state.targetLetter ||
                pred.predictedClass === targetHandshape ||
                pred.rawClass === targetHandshape
              ) && pred.confidence >= 0.65;

              if (isClassMatched) {
                state.ghostHand.fingerMatches = { thumb: true, index: true, middle: true, ring: true, pinky: true };
                updateAccessibilityHud(
                  { thumb: true, index: true, middle: true, ring: true, pinky: true },
                  100,
                  true
                );
              } else {
                updateAccessibilityHud(evalRes.matches, evalRes.matchPercentage, false);
              }

              // Appel RAG / Tuteur Intelligent (Phase 6)
              requestTutorFeedback(
                state.targetLetter,
                pred ? pred.predictedClass : targetHandshape,
                pred ? pred.confidence : 0.8,
                evalRes.matches
              );
            }

            // Superposition Three.js synchronisée
            state.ghostHand.updateSuperimposed(targetCoords42, userLandmarks, DOM.canvas.width, DOM.canvas.height);
          }
        }
      } else {
        // Aucune main détectée : TOUT MASQUER pour garder l'écran propre
        if (DOM.guidancePill) DOM.guidancePill.style.display = 'block';
        if (DOM.metricDetected) DOM.metricDetected.textContent = '—';
        if (DOM.metricScore) DOM.metricScore.textContent = '0%';
        resetAccessibilityHud();

        if (state.ghostHand) {
          const targetHandshape = WORD_HANDSHAPES[state.targetLetter] || state.targetLetter;
          if (state.currentMode === 'study') {
            const targetCoords42 = state.ghostHand.canonicalPoses?.[targetHandshape];
            if (targetCoords42) {
              state.ghostHand.updateGuideMode(targetCoords42, DOM.canvas.width, DOM.canvas.height);
            }
          } else {
            state.ghostHand.hideAll();
          }
        }
      }
    } catch (detectErr) {
      console.warn('Erreur détection vidéo:', detectErr);
    }
  }

  // Rendu de la scène 3D Three.js
  if (state.ghostHand && typeof state.ghostHand.render === 'function') {
    state.ghostHand.render();
  }

  requestAnimationFrame(renderLoop);
}

// 4. Double Indicateur d'Accessibilité (Daltonisme)
function updateAccessibilityHud(matches, matchPercentage, isSuccess = false) {
  DOM.accMatchPercent.textContent = `${matchPercentage}% Correspondance`;
  DOM.matchProgressBar.style.width = `${matchPercentage}%`;
  if (isSuccess || matchPercentage >= 80) {
    DOM.accMatchPercent.style.color = '#10b981';
    DOM.matchProgressBar.style.background = '#10b981';
  } else {
    DOM.accMatchPercent.style.color = '#38bdf8';
    DOM.matchProgressBar.style.background = 'linear-gradient(90deg, #38bdf8, #10b981)';
  }

  for (const [finger, isMatch] of Object.entries(matches)) {
    const chip = DOM.chips[finger];
    const icon = DOM.icons[finger];
    if (!chip || !icon) continue;

    chip.classList.toggle('matched', isMatch);
    icon.textContent = isMatch ? '✓' : '✕';
  }
}

function resetAccessibilityHud() {
  DOM.accMatchPercent.textContent = '0% Correspondance';
  DOM.accMatchPercent.style.color = '#38bdf8';
  DOM.matchProgressBar.style.width = '0%';
  DOM.matchProgressBar.style.background = 'linear-gradient(90deg, #38bdf8, #10b981)';
  for (const finger of Object.keys(DOM.chips)) {
    if (DOM.chips[finger]) DOM.chips[finger].classList.remove('matched');
    if (DOM.icons[finger]) DOM.icons[finger].textContent = '—';
  }
}

// 4.1 Appel API Tuteur Intelligent & RAG (Phase 6)
async function requestTutorFeedback(target, detected, confidence, fingerMatches) {
  if (state.isTutorRequestInFlight) return;
  const now = performance.now();
  if (now - state.lastTutorCallTimestamp < 1500) return; // Fréquence de 1.5s max

  state.lastTutorCallTimestamp = now;
  state.isTutorRequestInFlight = true;

  try {
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const backendUrl = isLocal ? 'http://localhost:8000/feedback' : `http://${window.location.hostname}:8000/feedback`;

    const res = await fetch(backendUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target_sign: target,
        detected_sign: detected || 'UNKNOWN',
        confidence: Number(confidence.toFixed(2)),
        finger_matches: fingerMatches,
        learner_level: 'beginner'
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (DOM.tutorMessage) DOM.tutorMessage.textContent = data.tutor_feedback;
      if (DOM.tutorStatusBadge) {
        if (data.is_success) {
          DOM.tutorStatusBadge.textContent = 'Signe Validé !';
          DOM.tutorStatusBadge.style.color = '#10b981';
          DOM.tutorStatusBadge.style.background = 'rgba(16, 185, 129, 0.2)';
        } else {
          DOM.tutorStatusBadge.textContent = 'Conseil Actif';
          DOM.tutorStatusBadge.style.color = '#38bdf8';
          DOM.tutorStatusBadge.style.background = 'rgba(56, 189, 248, 0.2)';
        }
      }
    }
  } catch (err) {
    if (DOM.tutorStatusBadge) {
      DOM.tutorStatusBadge.textContent = 'Mode Autonome';
      DOM.tutorStatusBadge.style.color = '#94a3b8';
    }
  } finally {
    state.isTutorRequestInFlight = false;
  }
}

// 4.1 Dessin Vectoriel Invariant de la Pose de la Main (Réutilisable pour les 3 modes)
function drawHandPoseOnCanvas(canvas, coords, scaleMultiplier = 0.36, verticalOffset = 0.65) {
  if (!canvas || !coords || coords.length !== 42) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 5], [5, 9], [9, 13], [13, 17], [17, 0],
    [2, 3], [3, 4],
    [5, 6], [6, 7], [7, 8],
    [9, 10], [10, 11], [11, 12],
    [13, 14], [14, 15], [15, 16],
    [17, 18], [18, 19], [19, 20]
  ];

  const scale = Math.min(w, h) * scaleMultiplier;
  const cx = w / 2;
  const cy = h * verticalOffset;

  const pts = [];
  for (let i = 0; i < 21; i++) {
    const px = cx + coords[i * 2] * scale;
    const py = cy + coords[i * 2 + 1] * scale;
    pts.push({ x: px, y: py });
  }

  // Liens des os (Bleu ciel lumineux)
  ctx.lineWidth = Math.max(2, Math.round(w / 70));
  ctx.strokeStyle = '#38bdf8';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [i, j] of HAND_CONNECTIONS) {
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[j].x, pts[j].y);
    ctx.stroke();
  }

  // Articulations (Pouce vert émeraude, reste cyan/bleu ciel)
  const radius = Math.max(2.6, Math.round(w / 55));
  for (let i = 0; i < 21; i++) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, i === 0 ? radius * 1.3 : radius, 0, 2 * Math.PI);
    ctx.fillStyle = i <= 4 ? '#10b981' : '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawTargetMiniPreview(signId) {
  const canvas = document.getElementById('targetMiniCanvas');
  const poses = state.canonicalPoses || state.ghostHand?.canonicalPoses;
  if (!canvas || !poses) return;
  const handshapeKey = WORD_HANDSHAPES[signId] || signId;
  if (!poses[handshapeKey]) return;
  drawHandPoseOnCanvas(canvas, poses[handshapeKey], 0.36, 0.65);
}

// 5. Gestion du Carrousel des Signes (Mode Pratiquer)
function buildLettersCarousel() {
  if (!DOM.lettersCarousel) return;
  DOM.lettersCarousel.innerHTML = '';
  const isAlphabet = (state.selectedPracticeCategory !== 'words');

  if (DOM.btnPracticeTabAlphabet) DOM.btnPracticeTabAlphabet.classList.toggle('active', isAlphabet);
  if (DOM.btnPracticeTabWords) DOM.btnPracticeTabWords.classList.toggle('active', !isAlphabet);

  const items = isAlphabet ? STATIC_ALPHABET : PRACTICE_WORDS;

  items.forEach(signId => {
    const btn = document.createElement('button');
    btn.className = `letter-btn ${signId === state.targetLetter ? 'active' : ''}`;
    btn.textContent = signId.replace('_', ' ');
    btn.addEventListener('click', () => selectLetter(signId));
    DOM.lettersCarousel.appendChild(btn);
  });
}

function selectLetter(signId) {
  state.targetLetter = signId;
  const isWord = PRACTICE_WORDS.includes(signId) || Boolean(WORD_HANDSHAPES[signId]);
  const handshapePose = WORD_HANDSHAPES[signId] || signId;

  if (DOM.hudTargetLetter) {
    DOM.hudTargetLetter.textContent = signId.replace('_', ' ');
  }

  // Description pédagogique validée
  if (DOM.tipDescription) {
    if (isWord && state.catalogData) {
      const card = state.catalogData[signId] || state.catalogData[signId.replace('_', '-')];
      DOM.tipDescription.textContent = card?.handshape?.description || card?.tutor_tips?.[0] || "Reproduisez la configuration de main face à la caméra.";
    } else {
      DOM.tipDescription.textContent = DESCRIPTIONS[signId] || "Faites le signe face à la caméra.";
    }
  }

  if (state.ghostHand) {
    state.ghostHand.setPoseByLetter(handshapePose);
  }
  if (state.classifier) {
    state.classifier.resetHistory();
  }

  drawTargetMiniPreview(handshapePose);
  buildLettersCarousel();
  log(`Signe cible d'entraînement sélectionné : ${signId} (configuration main : ${handshapePose})`);
}

// 6. Mode Voir (Fiches Validées & Modèle 3D FSP Réaliste)
function ensureStudy3DViewer() {
  if (!state.study3dViewer && DOM.studyCanvas3d) {
    if (DOM.studyLoadingSpinner) DOM.studyLoadingSpinner.style.display = 'flex';
    if (DOM.studyModelStatus) DOM.studyModelStatus.textContent = 'Chargement 3D...';

    state.study3dViewer = new StudyHand3DViewer(DOM.studyCanvas3d);
    state.study3dViewer.init().then(() => {
      if (DOM.studyLoadingSpinner) DOM.studyLoadingSpinner.style.display = 'none';
      if (DOM.studyModelStatus) DOM.studyModelStatus.textContent = '3D Prêt';
      if (state.selectedStudySignId) {
        state.study3dViewer.setLetterPose(state.selectedStudySignId);
      }
    });
  }
}

function updateAngleBtns(activeAngle) {
  DOM.btnAngleFront?.classList.toggle('active', activeAngle === 'front');
  DOM.btnAngleSide?.classList.toggle('active', activeAngle === 'side');
  DOM.btnAngleTop?.classList.toggle('active', activeAngle === 'top');
}

function initStudyView() {
  if (!DOM.studyCarousel) return;
  DOM.studyCarousel.innerHTML = '';
  const isAlphabet = (state.selectedStudyCategory !== 'words');
  
  if (DOM.btnStudyTabAlphabet) DOM.btnStudyTabAlphabet.classList.toggle('active', isAlphabet);
  if (DOM.btnStudyTabWords) DOM.btnStudyTabWords.classList.toggle('active', !isAlphabet);

  let signKeys = [];
  if (isAlphabet) {
    signKeys = STATIC_ALPHABET;
  } else {
    // Les 8 signes de vocabulaire authentiques validés (WLASL / SignSchool)
    signKeys = ['HELLO', 'THANK_YOU', 'PLEASE', 'HELP', 'SORRY', 'NAME', 'WATER', 'YES'];
  }

  signKeys.forEach(signId => {
    const btn = document.createElement('button');
    btn.className = `letter-btn ${signId === state.selectedStudySignId ? 'active' : ''}`;
    btn.textContent = signId.replace('_', ' ');
    btn.addEventListener('click', () => selectStudySign(signId));
    DOM.studyCarousel.appendChild(btn);
  });
}

function selectStudySign(signId) {
  state.selectedStudySignId = signId;
  const sign = state.catalogData?.[signId] || state.catalogData?.[signId.replace('_', '-')] || state.catalogData?.[signId.replace('-', '_')];

  // Mettre à jour l'état visuel du carousel
  if (DOM.studyCarousel) {
    const btns = DOM.studyCarousel.querySelectorAll('.letter-btn');
    btns.forEach(b => {
      const bText = b.textContent.replace(' ', '_');
      b.classList.toggle('active', bText === signId || b.textContent === signId);
    });
  }

  // Remplissage des métadonnées avec traductions linguistiques
  if (DOM.studyGloss) DOM.studyGloss.textContent = sign?.gloss || signId.replace('_', ' ');
  if (DOM.studyThemeBadge) {
    const themeMap = {
      'alphabet': 'Alphabet Manuel (A-Z)',
      'politeness': 'Politesse & Salutations',
      'needs': 'Besoins & Entraide',
      'people': 'Identité & Personnes',
      'questions': 'Questions'
    };
    DOM.studyThemeBadge.textContent = themeMap[sign?.theme] || (sign?.theme === 'alphabet' ? 'Alphabet Manuel' : 'Vocabulaire ASL');
  }
  
  if (DOM.studyDominantHand) {
    DOM.studyDominantHand.textContent = PHONOLOGY_TRANSLATIONS[sign?.dominant_hand] || sign?.dominant_hand || '1 main dominante';
  }
  if (DOM.studyLocation) {
    DOM.studyLocation.textContent = PHONOLOGY_TRANSLATIONS[sign?.location] || sign?.location || 'Espace neutre';
  }
  if (DOM.studyOrientation) {
    DOM.studyOrientation.textContent = PHONOLOGY_TRANSLATIONS[sign?.orientation] || sign?.orientation || "Vers l'avant";
  }
  if (DOM.studyMovement) {
    DOM.studyMovement.textContent = PHONOLOGY_TRANSLATIONS[sign?.movement] || sign?.movement || 'Statique';
  }
  
  if (DOM.studyDescription) {
    DOM.studyDescription.textContent = sign?.handshape?.description || DESCRIPTIONS[signId] || "Positionnez votre main selon le modèle affiché.";
  }
  
  // Liste des erreurs fréquentes
  if (DOM.studyMistakesList) {
    DOM.studyMistakesList.innerHTML = '';
    const mistakes = sign?.common_mistakes || [
      "Replier le pouce ou les doigts de manière désordonnée.",
      "Vérifiez l'alignement des articulations face à l'objectif."
    ];
    mistakes.forEach(m => {
      const li = document.createElement('li');
      li.textContent = m;
      DOM.studyMistakesList.appendChild(li);
    });
  }

  // Liste des conseils du tuteur
  if (DOM.studyTipsList) {
    DOM.studyTipsList.innerHTML = '';
    const tips = sign?.tutor_tips || [
      "Détendez vos épaules et gardez le coude stable.",
      "Vérifiez la lisibilité des phalanges pour votre interlocuteur."
    ];
    tips.forEach(t => {
      const li = document.createElement('li');
      li.textContent = t;
      DOM.studyTipsList.appendChild(li);
    });
  }

  if (DOM.studySource) DOM.studySource.textContent = sign?.validation?.source || 'WLASL / SignSchool / SpreadTheSign';

  // Affichage : Vidéo Authentique pour le vocabulaire, Modèle 3D FSP pour l'Alphabet
  const videoUrl = WORD_VIDEOS[signId] || WORD_VIDEOS[signId.replace('_', '-')];

  if (videoUrl) {
    // Cas d'un mot de vocabulaire -> Démonstrateur Vidéo Authentique exclusif
    if (DOM.studyVideoWrapper) DOM.studyVideoWrapper.style.display = 'flex';
    if (DOM.studyCanvasWrapper) DOM.studyCanvasWrapper.style.display = 'none';
    if (DOM.study3dControls) DOM.study3dControls.style.display = 'none';

    if (DOM.studyPoseBadge) {
      DOM.studyPoseBadge.textContent = `Démonstrateur ASL Officiel : ${signId.replace('_', ' ')}`;
      DOM.studyPoseBadge.style.color = '#10b981';
      DOM.studyPoseBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
    }
    if (DOM.studyViewerHint) {
      DOM.studyViewerHint.textContent = '💡 Démonstration authentique (SignSchool / WLASL) — Contrôlez la vitesse à 0.75x ou 1.0x';
    }
    if (DOM.studyVideoPlayer) {
      const currentSrc = DOM.studyVideoPlayer.getAttribute('src');
      if (currentSrc !== videoUrl) {
        DOM.studyVideoPlayer.src = videoUrl;
      }
      DOM.studyVideoPlayer.currentTime = 0;
      DOM.studyVideoPlayer.play().catch(() => {});
      if (DOM.btnVideoTogglePlay) DOM.btnVideoTogglePlay.textContent = '⏸️ Pause';
    }
  } else {
    // Cas d'une lettre de l'alphabet (A-Z) -> Modèle 3D FSP Réaliste avec rotation 360°
    if (DOM.studyVideoWrapper) {
      DOM.studyVideoWrapper.style.display = 'none';
      if (DOM.studyVideoPlayer) DOM.studyVideoPlayer.pause();
    }
    if (DOM.studyCanvasWrapper) DOM.studyCanvasWrapper.style.display = 'flex';
    if (DOM.study3dControls) DOM.study3dControls.style.display = 'flex';

    if (DOM.studyPoseBadge) {
      DOM.studyPoseBadge.textContent = `Pose 3D Réaliste (FSP Scan) : ${signId}`;
      DOM.studyPoseBadge.style.color = '#38bdf8';
      DOM.studyPoseBadge.style.borderColor = 'rgba(56, 189, 248, 0.4)';
    }
    if (DOM.studyViewerHint) {
      DOM.studyViewerHint.textContent = '💡 Faites glisser à la souris ou au doigt pour faire pivoter la main à 360°';
    }

    ensureStudy3DViewer();
    if (state.study3dViewer) {
      state.study3dViewer.setLetterPose(signId);
    }
  }
}

// 7. Mode Quiz & Évaluation (Bilan de Session Leitner)
function startNewQuizSession() {
  const lettersPool = [...STATIC_ALPHABET];
  // Mélanger pour choisir 5 questions uniques
  const shuffled = lettersPool.sort(() => 0.5 - Math.random());
  const selectedTargets = shuffled.slice(0, 5);

  const questions = selectedTargets.map(targetId => {
    // 3 distracteurs différents
    const distractors = lettersPool.filter(l => l !== targetId).sort(() => 0.5 - Math.random()).slice(0, 3);
    const options = [targetId, ...distractors].sort(() => 0.5 - Math.random());
    return {
      targetId,
      options,
      correctId: targetId
    };
  });

  state.quizState = {
    currentQuestionIndex: 0,
    totalQuestions: questions.length,
    score: 0,
    questions,
    answered: false,
    masteredSigns: [],
    reviewSigns: []
  };

  if (DOM.quizSummaryCard) DOM.quizSummaryCard.style.display = 'none';
  if (DOM.quizQuestionCard) DOM.quizQuestionCard.style.display = 'flex';
  renderCurrentQuizQuestion();
}

function renderCurrentQuizQuestion() {
  if (!state.quizState) return;
  const q = state.quizState.questions[state.quizState.currentQuestionIndex];
  state.quizState.answered = false;

  if (DOM.quizProgressBadge) {
    DOM.quizProgressBadge.textContent = `Question ${state.quizState.currentQuestionIndex + 1} / ${state.quizState.totalQuestions}`;
  }
  if (DOM.quizScoreBadge) {
    DOM.quizScoreBadge.textContent = `Score : ${state.quizState.score} / ${state.quizState.currentQuestionIndex}`;
  }
  if (DOM.quizPromptTitle) {
    DOM.quizPromptTitle.textContent = "Quelle est cette lettre en dactylologie ASL ?";
  }

  // Dessiner la pose de la main correspondante sur le canvas Quiz
  if (DOM.quizPreviewCanvas) {
    const poses = state.canonicalPoses || state.ghostHand?.canonicalPoses;
    if (poses && poses[q.targetId]) {
      drawHandPoseOnCanvas(DOM.quizPreviewCanvas, poses[q.targetId], 0.38, 0.65);
    }
  }

  // Générer les 4 boutons de choix
  if (DOM.quizOptionsGrid) {
    DOM.quizOptionsGrid.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'quiz-option-btn';
      btn.textContent = opt;
      btn.addEventListener('click', () => handleQuizAnswer(opt, btn));
      DOM.quizOptionsGrid.appendChild(btn);
    });
  }

  if (DOM.quizFeedbackBox) DOM.quizFeedbackBox.style.display = 'none';
  if (DOM.btnNextQuizQuestion) DOM.btnNextQuizQuestion.style.display = 'none';
}

function handleQuizAnswer(selectedOption, clickedBtn) {
  if (!state.quizState || state.quizState.answered) return;
  state.quizState.answered = true;

  const q = state.quizState.questions[state.quizState.currentQuestionIndex];
  const isCorrect = (selectedOption === q.correctId);

  // Désactiver tous les boutons et révéler les couleurs
  if (DOM.quizOptionsGrid) {
    const allBtns = DOM.quizOptionsGrid.querySelectorAll('.quiz-option-btn');
    allBtns.forEach(btn => {
      btn.disabled = true;
      if (btn.textContent === q.correctId) {
        btn.classList.add('correct');
      }
    });
  }

  if (isCorrect) {
    state.quizState.score++;
    state.quizState.masteredSigns.push(q.targetId);
    clickedBtn.classList.add('correct');
    if (DOM.quizFeedbackBox) {
      DOM.quizFeedbackBox.style.display = 'block';
      DOM.quizFeedbackBox.style.background = 'rgba(16, 185, 129, 0.15)';
      DOM.quizFeedbackBox.style.border = '1px solid #10b981';
      DOM.quizFeedbackBox.style.color = '#34d399';
      DOM.quizFeedbackBox.innerHTML = `✓ Exact ! C'est bien la lettre <strong>${q.targetId}</strong>.`;
    }
  } else {
    state.quizState.reviewSigns.push(q.targetId);
    clickedBtn.classList.add('incorrect');
    if (DOM.quizFeedbackBox) {
      DOM.quizFeedbackBox.style.display = 'block';
      DOM.quizFeedbackBox.style.background = 'rgba(239, 68, 68, 0.15)';
      DOM.quizFeedbackBox.style.border = '1px solid #ef4444';
      DOM.quizFeedbackBox.style.color = '#f87171';
      const desc = state.catalogData?.[q.targetId]?.handshape?.description || DESCRIPTIONS[q.targetId] || '';
      DOM.quizFeedbackBox.innerHTML = `✕ Incorrect. La bonne réponse est <strong>${q.targetId}</strong>.<br><span style="font-size: 0.85rem; color: #cbd5e1; font-weight: normal; margin-top: 4px; display: block;">${desc}</span>`;
    }
  }

  if (DOM.quizScoreBadge) {
    DOM.quizScoreBadge.textContent = `Score : ${state.quizState.score} / ${state.quizState.currentQuestionIndex + 1}`;
  }
  if (DOM.btnNextQuizQuestion) DOM.btnNextQuizQuestion.style.display = 'inline-flex';
}

function showQuizSummary() {
  if (!state.quizState) return;
  if (DOM.quizQuestionCard) DOM.quizQuestionCard.style.display = 'none';
  if (DOM.quizSummaryCard) DOM.quizSummaryCard.style.display = 'flex';

  const total = state.quizState.totalQuestions;
  const score = state.quizState.score;
  const percent = Math.round((score / total) * 100);

  if (DOM.quizFinalPercent) DOM.quizFinalPercent.textContent = `${percent}%`;

  // Badges Maîtrisés (Leitner Boîte 2)
  if (DOM.quizMasteredList) {
    DOM.quizMasteredList.innerHTML = '';
    if (state.quizState.masteredSigns.length === 0) {
      DOM.quizMasteredList.innerHTML = '<span style="color: #94a3b8; font-size: 0.85rem;">Aucun signe validé sur cette session.</span>';
    } else {
      state.quizState.masteredSigns.forEach(s => {
        const badge = document.createElement('span');
        badge.className = 'spaced-badge mastered';
        badge.textContent = `✓ ${s} (Maîtrisé)`;
        DOM.quizMasteredList.appendChild(badge);
      });
    }
  }

  // Badges À Réviser (Leitner Boîte 1 - Répétition Espacée)
  if (DOM.quizReviewList) {
    DOM.quizReviewList.innerHTML = '';
    if (state.quizState.reviewSigns.length === 0) {
      DOM.quizReviewList.innerHTML = '<span style="color: #34d399; font-size: 0.85rem;">Parfait ! Vous avez réussi 100% des questions.</span>';
    } else {
      state.quizState.reviewSigns.forEach(s => {
        const badge = document.createElement('span');
        badge.className = 'spaced-badge review';
        badge.textContent = `🔄 ${s} (À réviser à J+1)`;
        DOM.quizReviewList.appendChild(badge);
      });
    }
  }
}

// 8. Navigation & Changement Global de Mode
function switchMode(mode) {
  state.currentMode = mode;
  
  // Navigation
  if (DOM.navModePractice) {
    DOM.navModePractice.classList.toggle('active', mode === 'practice');
    DOM.navModePractice.setAttribute('aria-selected', mode === 'practice' ? 'true' : 'false');
  }
  if (DOM.navModeStudy) {
    DOM.navModeStudy.classList.toggle('active', mode === 'study');
    DOM.navModeStudy.setAttribute('aria-selected', mode === 'study' ? 'true' : 'false');
  }
  if (DOM.navModeQuiz) {
    DOM.navModeQuiz.classList.toggle('active', mode === 'quiz');
    DOM.navModeQuiz.setAttribute('aria-selected', mode === 'quiz' ? 'true' : 'false');
  }

  // Vues conteneurs
  if (DOM.viewPractice) DOM.viewPractice.style.display = (mode === 'practice') ? 'block' : 'none';
  if (DOM.viewStudy) DOM.viewStudy.style.display = (mode === 'study') ? 'block' : 'none';
  if (DOM.viewQuiz) DOM.viewQuiz.style.display = (mode === 'quiz') ? 'block' : 'none';

  if (mode !== 'study' && DOM.studyVideoPlayer) {
    DOM.studyVideoPlayer.pause();
  }

  if (mode === 'practice') {
    if (DOM.webcam) DOM.webcam.style.display = 'block';
    selectLetter(state.targetLetter);
    log('Mode Pratiquer activé (Webcam & Feedback temps réel).');
  } else if (mode === 'study') {
    if (DOM.webcam) DOM.webcam.style.display = 'none';
    ensureStudy3DViewer();
    initStudyView();
    selectStudySign(state.selectedStudySignId || 'A');
    setTimeout(() => {
      state.study3dViewer?.onResize();
    }, 60);
    log('Mode Voir activé (Fiches de signes ASL & Démonstrateurs Authentiques).');
  } else if (mode === 'quiz') {
    if (DOM.webcam) DOM.webcam.style.display = 'none';
    startNewQuizSession();
    log('Mode Quiz & Évaluation activé.');
  }
}

// 9. Chargement Asynchrone des Poses & Catalogue RAG
async function loadCatalogAndPoses() {
  try {
    const posesRes = await fetch('./models/canonical_hands.json');
    if (posesRes.ok) {
      state.canonicalPoses = await posesRes.json();
      log(`Poses canoniques préchargées (${Object.keys(state.canonicalPoses).length} lettres).`);
      drawTargetMiniPreview(state.targetLetter);
    }
  } catch (err) {
    console.warn("Poses canoniques non chargées :", err);
  }

  try {
    const catRes = await fetch('./data/signs_catalog.json');
    if (catRes.ok) {
      state.catalogData = await catRes.json();
      log(`Catalogue RAG chargé (${Object.keys(state.catalogData).length} fiches validées).`);
      selectLetter(state.targetLetter);
    }
  } catch (err) {
    console.warn("Catalogue RAG non chargé :", err);
  }
}

// 10. Événements et Contrôles
DOM.btnStartCamera.addEventListener('click', () => {
  const chosenSource = DOM.cameraSelect?.value || 'user';
  initEngines().then(() => startCamera(chosenSource));
});

// Sélecteurs de caméra
if (DOM.cameraSelect) {
  DOM.cameraSelect.addEventListener('change', (e) => {
    state.currentCameraSource = e.target.value;
  });
}

if (DOM.cameraSelectLive) {
  DOM.cameraSelectLive.addEventListener('change', (e) => {
    switchCamera(e.target.value);
  });
}

if (DOM.btnQuickSwitchCam) {
  DOM.btnQuickSwitchCam.addEventListener('click', () => {
    quickCycleCamera();
  });
}

// Boutons d'aide au contexte sécurisé
if (DOM.btnSwitchHttps) {
  DOM.btnSwitchHttps.addEventListener('click', () => {
    window.location.protocol = 'https:';
  });
}

if (DOM.btnGoLocalhost) {
  DOM.btnGoLocalhost.addEventListener('click', () => {
    window.location.href = window.location.href.replace(window.location.hostname, 'localhost');
  });
}

// Changement dynamique de périphériques (ex: brancher une webcam USB)
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    log('Événement matériel : changement de périphériques vidéo détecté.');
    enumerateCameras();
  });
}

DOM.btnToggleMirror.addEventListener('click', () => {
  setMirror(!state.isMirrored);
});

DOM.btnToggleGhost.addEventListener('click', () => {
  state.ghostHand.isSuperimposed = !state.ghostHand.isSuperimposed;
  DOM.btnToggleGhost.classList.toggle('active', state.ghostHand.isSuperimposed);
  DOM.btnToggleGhost.textContent = state.ghostHand.isSuperimposed ? 'Superposée' : 'Guide';
});

// Écouteurs de Mode
if (DOM.navModePractice) {
  DOM.navModePractice.addEventListener('click', () => switchMode('practice'));
}

if (DOM.navModeStudy) {
  DOM.navModeStudy.addEventListener('click', () => switchMode('study'));
}

if (DOM.navModeQuiz) {
  DOM.navModeQuiz.addEventListener('click', () => switchMode('quiz'));
}

// Onglets Mode Voir
if (DOM.btnStudyTabAlphabet) {
  DOM.btnStudyTabAlphabet.addEventListener('click', () => {
    state.selectedStudyCategory = 'alphabet';
    initStudyView();
    selectStudySign('A');
  });
}

if (DOM.btnStudyTabWords) {
  DOM.btnStudyTabWords.addEventListener('click', () => {
    state.selectedStudyCategory = 'words';
    initStudyView();
    selectStudySign('HELLO');
  });
}

// Contrôles Vidéo Démonstrateur ASL
if (DOM.btnVideoTogglePlay) {
  DOM.btnVideoTogglePlay.addEventListener('click', () => {
    if (!DOM.studyVideoPlayer) return;
    if (DOM.studyVideoPlayer.paused) {
      DOM.studyVideoPlayer.play();
      DOM.btnVideoTogglePlay.textContent = '⏸️ Pause';
    } else {
      DOM.studyVideoPlayer.pause();
      DOM.btnVideoTogglePlay.textContent = '▶️ Lecture';
    }
  });
}

if (DOM.btnVideoSpeedSlow) {
  DOM.btnVideoSpeedSlow.addEventListener('click', () => {
    if (!DOM.studyVideoPlayer) return;
    DOM.studyVideoPlayer.playbackRate = 0.75;
    DOM.btnVideoSpeedSlow.classList.add('active');
    DOM.btnVideoSpeedNormal?.classList.remove('active');
  });
}

if (DOM.btnVideoSpeedNormal) {
  DOM.btnVideoSpeedNormal.addEventListener('click', () => {
    if (!DOM.studyVideoPlayer) return;
    DOM.studyVideoPlayer.playbackRate = 1.0;
    DOM.btnVideoSpeedNormal.classList.add('active');
    DOM.btnVideoSpeedSlow?.classList.remove('active');
  });
}


// Onglets Catégorie Mode Pratiquer (Alphabet vs Vocabulaire)
if (DOM.btnPracticeTabAlphabet) {
  DOM.btnPracticeTabAlphabet.addEventListener('click', () => {
    state.selectedPracticeCategory = 'alphabet';
    selectLetter('A');
  });
}

if (DOM.btnPracticeTabWords) {
  DOM.btnPracticeTabWords.addEventListener('click', () => {
    state.selectedPracticeCategory = 'words';
    selectLetter('HELLO');
  });
}

// Bouton S'entraîner à la caméra depuis Mode Voir
if (DOM.btnPracticeThisSign) {
  DOM.btnPracticeThisSign.addEventListener('click', () => {
    if (STATIC_ALPHABET.includes(state.selectedStudySignId)) {
      state.selectedPracticeCategory = 'alphabet';
      state.targetLetter = state.selectedStudySignId;
    } else {
      state.selectedPracticeCategory = 'words';
      state.targetLetter = state.selectedStudySignId;
    }
    switchMode('practice');
  });
}

// Boutons Mode Quiz
if (DOM.btnNextQuizQuestion) {
  DOM.btnNextQuizQuestion.addEventListener('click', () => {
    state.quizState.currentQuestionIndex++;
    if (state.quizState.currentQuestionIndex < state.quizState.totalQuestions) {
      renderCurrentQuizQuestion();
    } else {
      showQuizSummary();
    }
  });
}

if (DOM.btnRestartQuiz) {
  DOM.btnRestartQuiz.addEventListener('click', () => startNewQuizSession());
}

if (DOM.btnBackToPractice) {
  DOM.btnBackToPractice.addEventListener('click', () => switchMode('practice'));
}

// Contrôles d'angle de la caméra 3D
if (DOM.btnAngleFront) {
  DOM.btnAngleFront.addEventListener('click', () => {
    state.study3dViewer?.setViewAngle('front');
    updateAngleBtns('front');
  });
}

if (DOM.btnAngleSide) {
  DOM.btnAngleSide.addEventListener('click', () => {
    state.study3dViewer?.setViewAngle('side');
    updateAngleBtns('side');
  });
}

if (DOM.btnAngleTop) {
  DOM.btnAngleTop.addEventListener('click', () => {
    state.study3dViewer?.setViewAngle('top');
    updateAngleBtns('top');
  });
}

if (DOM.btnResetView) {
  DOM.btnResetView.addEventListener('click', () => {
    state.study3dViewer?.setViewAngle('front');
    updateAngleBtns('front');
  });
}

DOM.btnClearLog.addEventListener('click', () => { DOM.logOutput.textContent = ''; });

// Initialisation du Curseur Magnétique Fluide (Butter.video / Huyml / Awwwards inspiration)
function initCustomCursor() {
  const dot = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  if (!dot || !ring || !window.matchMedia('(pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    dot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
  }, { passive: true });

  const interactiveSelectors = 'button, a, .letter-btn, .finger-chip, .quiz-option-card, .metric-pill, input, select';
  document.addEventListener('mouseover', (e) => {
    if (e.target.closest(interactiveSelectors)) {
      ring.classList.add('is-hovering');
    }
  }, { passive: true });

  document.addEventListener('mouseout', (e) => {
    if (e.target.closest(interactiveSelectors)) {
      ring.classList.remove('is-hovering');
    }
  }, { passive: true });

  function renderCursor() {
    ringX += (mouseX - ringX) * 0.16;
    ringY += (mouseY - ringY) * 0.16;
    ring.style.transform = `translate(${ringX}px, ${ringY}px)`;
    requestAnimationFrame(renderCursor);
  }
  renderCursor();
}

// Initialisation au chargement
buildLettersCarousel();
setMirror(true);
checkSecureContext();
enumerateCameras();
loadCatalogAndPoses();
initCustomCursor();
