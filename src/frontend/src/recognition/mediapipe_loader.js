/**
 * Chargement robuste de MediaPipe Tasks Vision.
 *
 * 1. Fichiers LOCAUX d'abord (public/mediapipe/) : la démo fonctionne sans Internet.
 * 2. Délégué GPU d'abord, puis CPU si WebGL2 est indisponible ou si le GPU est sur liste noire.
 * 3. CDN officiels en dernier recours (si les fichiers locaux manquent).
 */
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  MEDIAPIPE_WASM_LOCAL,
  MEDIAPIPE_WASM_URL,
  HAND_MODEL_LOCAL,
  HAND_MODEL_CDN,
  FACE_MODEL_LOCAL,
  FACE_MODEL_CDN,
} from '../data/constants.js';

const filesetCache = new Map();

function getFileset(wasmPath) {
  if (!filesetCache.has(wasmPath)) {
    const p = FilesetResolver.forVisionTasks(wasmPath);
    // En cas d'échec, on retire la promesse du cache pour permettre un nouvel essai.
    p.catch(() => filesetCache.delete(wasmPath));
    filesetCache.set(wasmPath, p);
  }
  return filesetCache.get(wasmPath);
}

async function createWithFallbacks(TaskClass, sources, options, label) {
  let lastError = null;
  for (const { wasm, model } of sources) {
    for (const delegate of ['GPU', 'CPU']) {
      try {
        const vision = await getFileset(wasm);
        const task = await TaskClass.createFromOptions(vision, {
          ...options,
          baseOptions: { modelAssetPath: model, delegate },
        });
        console.log(`[MediaPipe] ${label} prêt (${delegate}, ${wasm.startsWith('http') ? 'CDN' : 'local'}).`);
        return task;
      } catch (err) {
        lastError = err;
        console.warn(`[MediaPipe] ${label} : échec ${delegate} avec ${model}`, err);
      }
    }
  }
  throw lastError || new Error(`${label} indisponible`);
}

const SOURCES = (localModel, cdnModel) => [
  { wasm: MEDIAPIPE_WASM_LOCAL, model: localModel },
  { wasm: MEDIAPIPE_WASM_URL, model: cdnModel },
];

export function createHandLandmarker(options = {}) {
  return createWithFallbacks(
    HandLandmarker,
    SOURCES(HAND_MODEL_LOCAL, HAND_MODEL_CDN),
    {
      runningMode: 'VIDEO',
      numHands: 2,
      // Seuils relevés : 0.35 produisait des mains fantômes (squelette sans main visible)
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.5,
      ...options,
    },
    'HandLandmarker',
  );
}

export function createFaceLandmarker(options = {}) {
  return createWithFallbacks(
    FaceLandmarker,
    SOURCES(FACE_MODEL_LOCAL, FACE_MODEL_CDN),
    {
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.35,
      minFacePresenceConfidence: 0.35,
      minTrackingConfidence: 0.35,
      ...options,
    },
    'FaceLandmarker',
  );
}

/** Ferme proprement un landmarker (libère la mémoire WASM / GPU). */
export function closeLandmarker(task) {
  try {
    if (task && typeof task.close === 'function') task.close();
  } catch (err) {
    console.warn('[MediaPipe] Fermeture impossible :', err);
  }
}
