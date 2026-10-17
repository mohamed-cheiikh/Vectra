/**
 * SignCoach MR — Collecteur Multi-Signeurs & Normalisation Géométrique (Phase 2)
 */

import {
  FilesetResolver,
  HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

export { normalizeLandmarks } from "./src/utils/normalize.js";

// Alphabet fixe (24 lettres, J et Z exclus car dynamiques)
const STATIC_ALPHABET = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K',
  'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y'
];

const state = {
  handLandmarker: null,
  video: null,
  canvas: null,
  ctx: null,
  isCameraRunning: false,
  isRecording: false,
  currentClass: 'A',
  collectedDataset: [], // Lignes prêtes pour l'export
  classCounts: {},
  latestLandmarks: null,
  lastVideoTime: -1
};

// Initialiser le compteur de classes
STATIC_ALPHABET.forEach(letter => { state.classCounts[letter] = 0; });

const DOM = {
  webcam: document.getElementById('webcam'),
  canvas: document.getElementById('output_canvas'),
  stageOverlay: document.getElementById('startOverlay'),
  btnStartCamera: document.getElementById('btnStartCamera'),
  insecureNotice: document.getElementById('insecureContextNotice'),
  btnSwitchHttps: document.getElementById('btnSwitchHttps'),
  btnGoLocalhost: document.getElementById('btnGoLocalhost'),
  cameraSelect: document.getElementById('cameraSelect'),
  liveHud: document.getElementById('liveHud'),
  recBadge: document.getElementById('recBadge'),
  hudTarget: document.getElementById('hudTarget'),
  hudCount: document.getElementById('hudCount'),
  hudQuality: document.getElementById('hudQuality'),
  signerId: document.getElementById('signerId'),
  handDominance: document.getElementById('handDominance'),
  lightingCond: document.getElementById('lightingCond'),
  classesGrid: document.getElementById('classesGrid'),
  btnCaptureBurst: document.getElementById('btnCaptureBurst'),
  lblCurrentClass: document.getElementById('lblCurrentClass'),
  btnExportCSV: document.getElementById('btnExportCSV'),
  totalSamplesCount: document.getElementById('totalSamplesCount'),
  sessionSummary: document.getElementById('sessionSummary'),
  logOutput: document.getElementById('logOutput')
};

function log(msg) {
  const t = new Date().toLocaleTimeString();
  DOM.logOutput.textContent = `[${t}] ${msg}\n` + DOM.logOutput.textContent;
}

function checkSecureContext() {
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const isHttps = window.location.protocol === 'https:';
  const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  if (!hasMediaDevices && !isHttps && !isLocal) {
    if (DOM.insecureNotice) DOM.insecureNotice.style.display = 'flex';
    if (DOM.btnStartCamera) DOM.btnStartCamera.disabled = true;
    log('⚠️ Contexte non sécurisé détecté (HTTP sur IP). Passez en HTTPS pour accéder à la caméra.');
    return false;
  }
  return true;
}

async function enumerateCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(d => d.kind === 'videoinput');
    if (DOM.cameraSelect) {
      DOM.cameraSelect.innerHTML = '';
      const optUser = document.createElement('option');
      optUser.value = 'user';
      optUser.textContent = '📸 Caméra Frontale (Webcam PC / Selfie)';
      DOM.cameraSelect.appendChild(optUser);

      const optEnv = document.createElement('option');
      optEnv.value = 'environment';
      optEnv.textContent = '🔄 Caméra Arrière (Téléphone Mobile)';
      DOM.cameraSelect.appendChild(optEnv);

      videoDevices.forEach((dev, idx) => {
        const opt = document.createElement('option');
        opt.value = dev.deviceId;
        opt.textContent = `📹 ${dev.label || 'Caméra ' + (idx + 1)}`;
        DOM.cameraSelect.appendChild(opt);
      });
    }
  } catch (err) {
    log(`Notice caméras : ${err.message}`);
  }
}

// 1. Initialisation de la grille des lettres
function renderClassesGrid() {
  DOM.classesGrid.innerHTML = '';
  STATIC_ALPHABET.forEach(letter => {
    const btn = document.createElement('button');
    btn.className = `class-btn ${letter === state.currentClass ? 'selected' : ''} ${state.classCounts[letter] >= 30 ? 'done' : ''}`;
    btn.textContent = letter;
    btn.addEventListener('click', () => selectClass(letter));
    DOM.classesGrid.appendChild(btn);
  });
}

function selectClass(letter) {
  state.currentClass = letter;
  DOM.lblCurrentClass.textContent = letter;
  DOM.hudTarget.textContent = letter;
  DOM.hudCount.textContent = state.classCounts[letter];
  renderClassesGrid();
  log(`Lettre sélectionnée : ${letter} (${state.classCounts[letter]} échantillons déjà capturés)`);
}

// 2. Normalisation géométrique invariante (déléguée à src/utils/normalize.js)


// 3. Initialisation MediaPipe
async function initMediaPipe() {
  log('Chargement de MediaPipe HandLandmarker...');
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );

  state.handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  });

  log('MediaPipe prêt.');
}

// 4. Démarrage de la Caméra
async function startCamera() {
  try {
    const targetSource = DOM.cameraSelect?.value || 'user';
    let videoConstraints;
    if (targetSource === 'user') {
      videoConstraints = { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } };
      DOM.webcam.classList.add('mirror-mode');
      DOM.canvas.classList.add('mirror-mode');
    } else if (targetSource === 'environment') {
      videoConstraints = { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } };
      DOM.webcam.classList.remove('mirror-mode');
      DOM.canvas.classList.remove('mirror-mode');
    } else {
      videoConstraints = { deviceId: { exact: targetSource }, width: { ideal: 640 }, height: { ideal: 480 } };
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: false
    });
    DOM.webcam.srcObject = stream;
    await new Promise(r => { DOM.webcam.onloadedmetadata = () => { DOM.webcam.play(); r(); }; });

    state.isCameraRunning = true;
    if (DOM.stageOverlay) DOM.stageOverlay.style.display = 'none';
    if (DOM.liveHud) DOM.liveHud.style.display = 'flex';
    if (DOM.btnCaptureBurst) DOM.btnCaptureBurst.disabled = false;

    if (DOM.canvas && DOM.webcam) {
      DOM.canvas.width = DOM.webcam.videoWidth;
      DOM.canvas.height = DOM.webcam.videoHeight;
    }

    await enumerateCameras();
    log(`Caméra active [${targetSource}].`);
    requestAnimationFrame(renderLoop);
  } catch (err) {
    log(`Erreur Caméra : ${err.message}`);
    alert(`Caméra inaccessible : ${err.message}\n\nVérifiez que vous utilisez https:// ou http://localhost.`);
  }
}

// 5. Boucle de rendu
function renderLoop() {
  if (!state.isCameraRunning) return;

  const now = performance.now();
  if (state.handLandmarker && DOM.webcam.currentTime !== state.lastVideoTime) {
    state.lastVideoTime = DOM.webcam.currentTime;
    const results = state.handLandmarker.detectForVideo(DOM.webcam, now);

    const ctx = DOM.canvas.getContext('2d');
    ctx.clearRect(0, 0, DOM.canvas.width, DOM.canvas.height);

    if (results.landmarks && results.landmarks.length > 0) {
      state.latestLandmarks = results.landmarks[0];
      DOM.hudQuality.textContent = 'Valide';
      DOM.hudQuality.style.color = '#10b981';

      // Dessin des repères
      for (const pt of state.latestLandmarks) {
        ctx.beginPath();
        ctx.arc(pt.x * DOM.canvas.width, pt.y * DOM.canvas.height, 4, 0, 2 * Math.PI);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
      }
    } else {
      state.latestLandmarks = null;
      DOM.hudQuality.textContent = 'Aucune main';
      DOM.hudQuality.style.color = '#ef4444';
    }
  }

  requestAnimationFrame(renderLoop);
}

// 6. Capture en rafale de 30 frames
async function captureBurst() {
  if (state.isRecording) return;
  state.isRecording = true;
  DOM.btnCaptureBurst.disabled = true;
  DOM.recBadge.style.display = 'block';

  log(`Début enregistrement pour '${state.currentClass}' (30 frames)...`);

  let captured = 0;
  const targetCount = 30;

  while (captured < targetCount) {
    await new Promise(resolve => setTimeout(resolve, 60)); // ~16 FPS d'échantillonnage

    if (state.latestLandmarks) {
      const normalized = normalizeLandmarks(state.latestLandmarks);
      if (normalized) {
        state.collectedDataset.push({
          signer_id: DOM.signerId.value.trim() || 'anonymous',
          dominance: DOM.handDominance.value,
          lighting: DOM.lightingCond.value,
          label: state.currentClass,
          coords: normalized
        });
        captured++;
        state.classCounts[state.currentClass]++;
        DOM.hudCount.textContent = state.classCounts[state.currentClass];
      }
    }
  }

  state.isRecording = false;
  DOM.recBadge.style.display = 'none';
  DOM.btnCaptureBurst.disabled = false;
  DOM.btnExportCSV.disabled = false;
  DOM.totalSamplesCount.textContent = state.collectedDataset.length;

  updateSessionSummary();
  renderClassesGrid();
  log(`Fin de capture : 30 frames enregistrées pour '${state.currentClass}'.`);
}

function updateSessionSummary() {
  const done = Object.values(state.classCounts).filter(c => c >= 30).length;
  DOM.sessionSummary.textContent = `${done}/${STATIC_ALPHABET.length} lettres complétées`;
}

// 7. Exportation au format CSV standard
function exportCSV() {
  if (state.collectedDataset.length === 0) return;

  let csv = 'signer_id,dominance,lighting,label';
  for (let i = 0; i < 21; i++) {
    csv += `,x${i},y${i}`;
  }
  csv += '\n';

  for (const row of state.collectedDataset) {
    csv += `${row.signer_id},${row.dominance},${row.lighting},${row.label},${row.coords.join(',')}\n`;
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const signer = DOM.signerId.value.trim() || 'signer';
  a.download = `our_collected_data_${signer}_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  log(`Jeu de données exporté (${state.collectedDataset.length} lignes).`);
}

// 8. Événements (exécutés uniquement sur collector.html)
if (DOM.signerId) {
  if (DOM.btnStartCamera) {
    DOM.btnStartCamera.addEventListener('click', () => {
      initMediaPipe().then(startCamera);
    });
  }

  if (DOM.btnCaptureBurst) DOM.btnCaptureBurst.addEventListener('click', captureBurst);
  if (DOM.btnExportCSV) DOM.btnExportCSV.addEventListener('click', exportCSV);

  if (DOM.btnSwitchHttps) {
    DOM.btnSwitchHttps.addEventListener('click', () => { window.location.protocol = 'https:'; });
  }
  if (DOM.btnGoLocalhost) {
    DOM.btnGoLocalhost.addEventListener('click', () => {
      window.location.href = window.location.href.replace(window.location.hostname, 'localhost');
    });
  }

  // Application du mode miroir caméra selfie
  if (DOM.webcam) DOM.webcam.classList.add('mirror-mode');
  if (DOM.canvas) DOM.canvas.classList.add('mirror-mode');

  renderClassesGrid();
  checkSecureContext();
  enumerateCameras();

  // Initialisation du Curseur Magnétique
  const dot = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  if (dot && ring && window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let mouseX = window.innerWidth / 2, mouseY = window.innerHeight / 2;
    let ringX = mouseX, ringY = mouseY;
    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    }, { passive: true });
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest('button, a, input, select, .class-btn')) ring.classList.add('is-hovering');
    }, { passive: true });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest('button, a, input, select, .class-btn')) ring.classList.remove('is-hovering');
    }, { passive: true });
    function renderCursor() {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ring.style.transform = `translate(${ringX}px, ${ringY}px)`;
      requestAnimationFrame(renderCursor);
    }
    renderCursor();
  }
}
