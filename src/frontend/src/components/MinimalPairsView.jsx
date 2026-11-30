import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, GitMerge, CheckCircle2, Trophy, ChevronRight, XCircle } from 'lucide-react';
import { PRACTICE_WORDS, STATIC_ALPHABET } from '../data/constants.js';
import { Gamification } from '../engine/gamification.js';
import { Progress } from '../engine/progress.js';
import { SRS } from '../engine/srs.js';
import { useCamera } from '../hooks/useCamera.js';
import { evaluateAlphabetSign } from '../recognition/alphabet_evaluator.js';
import { evaluateSign } from '../recognition/sign_evaluator.js';
import { extractBodyFrame } from '../recognition/body_frame.js';
import { TemporalTracker } from '../recognition/temporal_tracker.js';
import { audio } from '../engine/audio.js';
import XPToast from './XPToast.jsx';
import { safeGet } from '../utils/storage.js';
import { closeLandmarker } from '../recognition/mediapipe_loader.js';

const ALL_MINIMAL_PAIRS = [
  { pair: ['A', 'S'],             param: 'handshape',   hint: 'Position du pouce' },
  { pair: ['C', 'O'],             param: 'handshape',   hint: 'Degré de courbure' },
  { pair: ['M', 'N'],             param: 'handshape',   hint: 'Pouce sous 3 doigts (M) vs sous 2 doigts (N)' },
  { pair: ['U', 'V'],             param: 'handshape',   hint: 'Doigts serrés vs écartés' },
  { pair: ['R', 'U'],             param: 'handshape',   hint: "Croisement de l'index" },
  { pair: ['K', 'P'],             param: 'orientation', hint: 'Main vers le haut vs vers le bas' },
  { pair: ['G', 'H'],             param: 'handshape',   hint: 'Index seul vs index+majeur' },
  { pair: ['HELLO', 'THANK_YOU'], param: 'location',    hint: 'Tempe vs menton/lèvres' },
  { pair: ['WATER', 'PLEASE'],    param: 'location',    hint: 'Menton vs sternum' },
  { pair: ['SORRY', 'PLEASE'],    param: 'movement',    hint: 'Cercle (poing) vs frottement (main plate)' },
  { pair: ['MORE', 'SCHOOL'],     param: 'two_hands',   hint: 'Mains jointes vs frappe' },
  { pair: ['HELP', 'YES'],        param: 'handshape',   hint: 'Poing A avec soutien vs poing seul' },
  { pair: ['EAT', 'DRINK'],       param: 'handshape',   hint: 'O pincé à la bouche vs C qui s\'incline' },
  { pair: ['GOOD', 'BAD'],        param: 'movement',    hint: 'Paume tournée vers le haut vs vers le bas' },
  { pair: ['WORK', 'COLD'],       param: 'movement',    hint: 'Tapotement de poignet vs tremblement' },
  { pair: ['LOVE', 'COLD'],       param: 'location',    hint: 'Bras croisés sur poitrine vs tremblement devant soi' },
  { pair: ['PLAY', 'I_LOVE_YOU'], param: 'movement',    hint: 'Agitation latérale vs statique' },
  { pair: ['YES', 'NO'],         param: 'handshape',   hint: 'Poing S (hochement) vs index+majeur H (claquement)' },
  { pair: ['NO', 'NAME'],        param: 'movement',    hint: 'Même forme H — claquement pouce vs tapotement croisé' },
  { pair: ['FINISH', 'BOOK'],    param: 'movement',    hint: 'Ouverture vive vers l\'extérieur vs ouverture douce de livre' },
];

// Seules les paires dont les deux signes sont proposés dans l'application (lettres + 8 mots avec vidéo)
const MINIMAL_PAIRS = ALL_MINIMAL_PAIRS.filter(({ pair }) =>
  pair.every(sign => STATIC_ALPHABET.includes(sign) || PRACTICE_WORDS.includes(sign)));

const PARAM_LABELS = {
  handshape:   'Forme de main',
  location:    'Localisation',
  orientation: 'Orientation',
  movement:    'Mouvement',
  two_hands:   'Deux mains',
};

const PARAM_COLORS = {
  handshape:   '#38bdf8',
  location:    '#a78bfa',
  orientation: '#fb923c',
  movement:    '#34d399',
  two_hands:   '#f472b6',
};

const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,5],[5,9],[9,13],[13,17],[17,0],
  [2,3],[3,4],[5,6],[6,7],[7,8],[9,10],[10,11],[11,12],
  [13,14],[14,15],[15,16],[17,18],[18,19],[19,20]
];

function drawSkeleton(canvas, landmarks) {
  if (!canvas || !landmarks || landmarks.length === 0) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  for (const lms of landmarks) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(56,189,248,0.8)';
    ctx.lineCap = 'round';
    for (const [i, j] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(lms[i].x * w, lms[i].y * h);
      ctx.lineTo(lms[j].x * w, lms[j].y * h);
      ctx.stroke();
    }
    for (let i = 0; i < 21; i++) {
      ctx.beginPath();
      ctx.arc(lms[i].x * w, lms[i].y * h, i === 0 ? 5 : 3, 0, 2 * Math.PI);
      ctx.fillStyle = i <= 4 ? '#10b981' : '#38bdf8';
      ctx.fill();
    }
  }
}

export default function MinimalPairsView({ onSelectPracticeSign }) {
  const [pairIndex, setPairIndex] = useState(0);
  const [activeSide, setActiveSide] = useState(0);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [matchPercent, setMatchPercent] = useState(0);
  const [evalStatus, setEvalStatus] = useState('no_hand');
  const [cameraError, setCameraError] = useState(null);
  const [xpEvent, setXPEvent] = useState(null);
  const [showSummary, setShowSummary] = useState(false);
  const [sidesCompleted, setSidesCompleted] = useState([false, false]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    handLandmarker: null,
    classifier: null,
    sequenceClassifier: null,
    activeStream: null,
    animFrameId: null,
    temporalTracker: null,
    consecutiveValidFrames: 0,
    lastVideoTime: -1,
  });
  const targetSignRef = useRef(MINIMAL_PAIRS[0].pair[0]);
  const pairIndexRef = useRef(0);
  const activeSideRef = useRef(0);
  const evalStatusRef = useRef('no_hand');
  const sidesCompletedRef = useRef([false, false]);
  const advancingRef = useRef(false);

  const startEvalLoop = useCallback(() => {
    if (!videoRef.current || !stateRef.current.handLandmarker) return;
    const video = videoRef.current;

    const loop = () => {
      stateRef.current.animFrameId = requestAnimationFrame(loop);
      if (!video || video.readyState < 2 || video.currentTime === stateRef.current.lastVideoTime) return;
      stateRef.current.lastVideoTime = video.currentTime;

      const now = performance.now();
      let results;
      try {
        results = stateRef.current.handLandmarker.detectForVideo(video, now);
      } catch (_) { return; }

      const lmsArray = results?.landmarks?.length > 0 ? results.landmarks : null;

      // Update overlay skeleton
      if (canvasRef.current) {
        canvasRef.current.width = video.videoWidth || 640;
        canvasRef.current.height = video.videoHeight || 480;
        if (lmsArray) drawSkeleton(canvasRef.current, lmsArray);
        else {
          const ctx = canvasRef.current.getContext('2d');
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
      }

      if (!lmsArray) {
        setEvalStatus('no_hand');
        setMatchPercent(0);
        stateRef.current.consecutiveValidFrames = 0;
        return;
      }

      const currentPairIdx = pairIndexRef.current;
      const currentSide = activeSideRef.current;
      const targetSign = MINIMAL_PAIRS[currentPairIdx].pair[currentSide];
      const isWord = PRACTICE_WORDS.includes(targetSign);

      let evalResult;
      if (!isWord) {
        evalResult = evaluateAlphabetSign({
          landmarks: lmsArray[0],
          targetLetter: targetSign,
          classifier: stateRef.current.classifier,
          canvasWidth: video.videoWidth || 640,
          canvasHeight: video.videoHeight || 480,
        });
      } else {
        if (!stateRef.current.temporalTracker) {
          stateRef.current.temporalTracker = new TemporalTracker();
        }
        const bodyFrame = extractBodyFrame(video, lmsArray, { face: null });
        stateRef.current.temporalTracker.update(lmsArray, bodyFrame, now);
        const motionSummary = stateRef.current.temporalTracker.getMotionSummary(targetSign);
        const frameContext = {
          hands: lmsArray,
          body: bodyFrame,
          rawClassifierPred: null,
          sequencePred: null,
        };
        const isLeftHanded = safeGet('signcoach_lefty') === 'true';
        evalResult = evaluateSign(frameContext, targetSign, motionSummary, isLeftHanded);
      }

      const pct = Math.round((evalResult.score || 0) * 100);
      setMatchPercent(pct);

      // Hysteresis: require 2 consecutive validated frames
      if (evalResult.status === 'validated') {
        stateRef.current.consecutiveValidFrames = (stateRef.current.consecutiveValidFrames || 0) + 1;
      } else {
        stateRef.current.consecutiveValidFrames = 0;
      }

      const finalStatus = stateRef.current.consecutiveValidFrames >= 2 ? 'validated' : evalResult.status;
      setEvalStatus(finalStatus);
      evalStatusRef.current = finalStatus;

      if (finalStatus === 'validated' && !advancingRef.current && !sidesCompletedRef.current[currentSide]) {
        advancingRef.current = true;
        const newSides = [...sidesCompletedRef.current];
        newSides[currentSide] = true;
        sidesCompletedRef.current = newSides;
        setSidesCompleted([...newSides]);
        setScore(s => ({ correct: s.correct + 1, total: s.total + 1 }));
        SRS.recordResult(targetSign, 1.0);
        Progress.updateMinimalPair(targetSign, 1.0);

        audio.playSuccess();
        const bothDone = newSides[0] && newSides[1];
        if (bothDone) {
          Gamification.addXP(20, 'minimalPairs');
          Gamification.updateStreak();
          Gamification.recordValidationTime();
          window.dispatchEvent(new Event('signcoach-xp'));
          audio.playXP();
          setXPEvent({ amount: 20, source: 'Paires minimales' });
          setTimeout(() => setXPEvent(null), 2200);

          setTimeout(() => {
            const nextIdx = pairIndexRef.current + 1;
            if (nextIdx >= MINIMAL_PAIRS.length) {
              setShowSummary(true);
            } else {
              pairIndexRef.current = nextIdx;
              setPairIndex(nextIdx);
              activeSideRef.current = 0;
              setActiveSide(0);
              sidesCompletedRef.current = [false, false];
              setSidesCompleted([false, false]);
              stateRef.current.consecutiveValidFrames = 0;
              stateRef.current.temporalTracker = null;
              targetSignRef.current = MINIMAL_PAIRS[nextIdx].pair[0];
            }
            advancingRef.current = false;
            setMatchPercent(0);
            setEvalStatus('no_hand');
          }, 1500);
        } else {
          // Switch to the other side
          const nextSide = currentSide === 0 ? 1 : 0;
          setTimeout(() => {
            activeSideRef.current = nextSide;
            setActiveSide(nextSide);
            stateRef.current.consecutiveValidFrames = 0;
            stateRef.current.temporalTracker = null;
            targetSignRef.current = MINIMAL_PAIRS[currentPairIdx].pair[nextSide];
            advancingRef.current = false;
            setMatchPercent(0);
            setEvalStatus('no_hand');
          }, 1200);
        }
      }
    };
    loop();
  }, []);

  const noCanvasRef = useRef(null); // pas de main fantôme dans cette vue
  const { isCameraActive, handleStartCamera, handleStopCamera, isStartingCamera } = useCamera({
    videoRef,
    canvasRef: noCanvasRef,
    stateRef,
    targetSignRef,
    onCameraReady: startEvalLoop,
    setEngineStatus: () => {},
    setSystemFeedback: (fb) => {
      if (fb?.type === 'error') setCameraError(fb.detail || 'Erreur caméra');
    },
  });

  // Arrêt de la caméra au démontage UNIQUEMENT. handleStopCamera est recréée à chaque rendu :
  // la mettre en dépendance arrêtait la caméra à chaque mise à jour d'état.
  const stopCameraRef = useRef(handleStopCamera);
  stopCameraRef.current = handleStopCamera;
  useEffect(() => {
    return () => {
      stopCameraRef.current();
      if (stateRef.current.animFrameId) cancelAnimationFrame(stateRef.current.animFrameId);
      // Libère la mémoire WASM/GPU des modèles MediaPipe à chaque sortie de la vue
      closeLandmarker(stateRef.current.handLandmarker);
      closeLandmarker(stateRef.current.faceLandmarker);
      stateRef.current.handLandmarker = null;
      stateRef.current.faceLandmarker = null;
    };
  }, []);

  // Restart when pairIndex changes
  useEffect(() => {
    pairIndexRef.current = pairIndex;
    activeSideRef.current = activeSide;
    sidesCompletedRef.current = sidesCompleted;
  });

  // ArrowRight/N skips to next pair
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'n') {
        const nextIdx = pairIndexRef.current + 1;
        if (nextIdx >= MINIMAL_PAIRS.length) { setShowSummary(true); return; }
        pairIndexRef.current = nextIdx;
        setPairIndex(nextIdx);
        activeSideRef.current = 0;
        setActiveSide(0);
        sidesCompletedRef.current = [false, false];
        setSidesCompleted([false, false]);
        setMatchPercent(0);
        setEvalStatus('no_hand');
        stateRef.current.consecutiveValidFrames = 0;
        stateRef.current.temporalTracker = null;
        targetSignRef.current = MINIMAL_PAIRS[nextIdx].pair[0];
        advancingRef.current = false;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentPair = MINIMAL_PAIRS[pairIndex];
  const paramColor = PARAM_COLORS[currentPair.param] || '#00f0ff';

  const statusColor = evalStatus === 'validated' ? '#10e599'
    : evalStatus === 'in_progress' ? '#fbbf24'
    : 'var(--text-muted)';

  const statusLabel = evalStatus === 'validated' ? 'Validé !'
    : evalStatus === 'in_progress' ? 'Presque...'
    : evalStatus === 'searching' ? 'En cours...'
    : 'En attente de main';

  if (showSummary) {
    return (
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '40px 16px', textAlign: 'center' }}>
        <Trophy size={48} color="#fbbf24" style={{ marginBottom: '16px' }} />
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '8px' }}>Félicitations !</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
          Vous avez complété toutes les paires minimales.
        </p>
        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '16px', padding: '24px', marginBottom: '24px' }}>
          <div style={{ fontSize: '3rem', fontWeight: 900, color: '#10e599' }}>
            {score.correct}/{score.total * 2 || MINIMAL_PAIRS.length * 2}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '4px' }}>signes validés</div>
        </div>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => { setShowSummary(false); setPairIndex(0); setActiveSide(0); setSidesCompleted([false, false]); setScore({ correct: 0, total: 0 }); pairIndexRef.current = 0; activeSideRef.current = 0; sidesCompletedRef.current = [false, false]; }}
            style={{ padding: '12px 28px', borderRadius: '12px', background: 'var(--accent,#00f0ff)', color: '#0a0a10', fontWeight: 700, border: 'none', cursor: 'pointer', fontSize: '15px' }}>
            Recommencer
          </button>
          {onSelectPracticeSign && (
            <button
              onClick={() => onSelectPracticeSign(MINIMAL_PAIRS[0].pair[0])}
              style={{ padding: '12px 28px', borderRadius: '12px', background: 'transparent', color: 'var(--accent,#00f0ff)', fontWeight: 700, border: '1px solid rgba(0,240,255,0.4)', cursor: 'pointer', fontSize: '15px' }}>
              Pratiquer avec caméra →
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '0 16px 60px' }}>

      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: `rgba(${paramColor === '#38bdf8' ? '56,189,248' : '167,139,250'},0.1)`, border: `1px solid ${paramColor}44`, borderRadius: '9999px', fontSize: '12px', color: paramColor, fontWeight: 600, marginBottom: '6px' }}>
          <GitMerge size={14} />
          <span>Paires Minimales — {PARAM_LABELS[currentPair.param]}</span>
        </div>
        <h2 style={{ fontSize: 'clamp(1.3rem,2.5vw,1.8rem)', fontWeight: 800, margin: '0 0 4px' }}>
          Différenciation Phonologique
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
          Paire {pairIndex + 1}/{MINIMAL_PAIRS.length} · {currentPair.hint}
        </p>
      </div>

      {/* Pair cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
        {currentPair.pair.map((sign, idx) => {
          const isActive = activeSide === idx && isCameraActive;
          const isDone = sidesCompleted[idx];
          return (
            <div key={sign} style={{
              padding: '16px', borderRadius: '14px',
              border: isDone
                ? '2px solid rgba(16,229,153,0.6)'
                : isActive
                  ? `2px solid ${paramColor}`
                  : '1px solid rgba(255,255,255,0.08)',
              background: isDone
                ? 'rgba(16,229,153,0.08)'
                : isActive
                  ? `rgba(${paramColor === '#38bdf8' ? '56,189,248' : '167,139,250'},0.07)`
                  : 'rgba(255,255,255,0.03)',
              textAlign: 'center',
              transition: 'all 0.3s',
            }}>
              <div style={{ fontSize: '28px', fontWeight: 900, marginBottom: '4px', color: isDone ? '#10e599' : isActive ? paramColor : 'var(--text)' }}>
                {sign.replace('_', ' ')}
              </div>
              <div style={{ fontSize: '11px', color: isDone ? '#10e599' : 'var(--text-muted)' }}>
                {isDone ? '✓ Validé' : isActive ? 'En cours' : 'En attente'}
              </div>
              <div style={{ marginTop: '6px', display: 'inline-block', padding: '2px 8px', borderRadius: '20px', background: `${paramColor}22`, color: paramColor, fontSize: '11px', fontWeight: 600 }}>
                {PARAM_LABELS[currentPair.param]}
              </div>
              {onSelectPracticeSign && isDone && (
                <div style={{ marginTop: '8px' }}>
                  <button onClick={() => onSelectPracticeSign(sign)}
                    style={{ padding: '3px 10px', borderRadius: '8px', border: '1px solid rgba(16,229,153,0.4)', background: 'transparent', color: '#10e599', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}>
                    Pratiquer
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Camera area */}
      <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '16px', overflow: 'hidden', marginBottom: '16px', position: 'relative', minHeight: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* La vidéo reste toujours montée : useCamera y attache le flux AVANT de passer isCameraActive à true. */}
        <video ref={videoRef} autoPlay muted playsInline
          style={{ width: '100%', display: isCameraActive ? 'block' : 'none', transform: 'scaleX(-1)' }} />
        <canvas ref={canvasRef}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', transform: 'scaleX(-1)', display: isCameraActive ? 'block' : 'none' }} />
        {!isCameraActive ? (
          <div style={{ textAlign: 'center', padding: '32px' }}>
            {cameraError
              ? <><XCircle size={32} color="#ff4d6d" style={{ marginBottom: '12px' }} /><p style={{ color: '#ff4d6d', fontSize: '14px' }}>{cameraError}</p></>
              : <><Camera size={32} color="var(--text-muted)" style={{ marginBottom: '12px' }} /><p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '16px' }}>Activez la caméra pour pratiquer les deux signes de la paire.</p></>
            }
            <button
              onClick={() => { setCameraError(null); handleStartCamera(); }}
              disabled={isStartingCamera}
              style={{ padding: '10px 24px', borderRadius: '12px', background: 'var(--accent,#00f0ff)', color: '#0a0a10', fontWeight: 700, border: 'none', cursor: isStartingCamera ? 'wait' : 'pointer', fontSize: '14px' }}>
              {isStartingCamera ? 'Chargement...' : 'Activer Caméra'}
            </button>
          </div>
        ) : (
          <>
            {/* Status overlay */}
            <div style={{ position: 'absolute', bottom: '12px', left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '20px', background: 'rgba(10,10,16,0.75)', backdropFilter: 'blur(8px)', border: `1px solid ${statusColor}44`, whiteSpace: 'nowrap' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: statusColor }} />
              <span style={{ color: statusColor, fontSize: '12px', fontWeight: 600 }}>{statusLabel}</span>
              {isCameraActive && (
                <button onClick={handleStopCamera}
                  style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '11px' }}>
                  Arrêter
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Match progress bar */}
      {isCameraActive && (
        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>Signe cible : <strong style={{ color: 'var(--text)' }}>{currentPair.pair[activeSide].replace('_', ' ')}</strong></span>
            <span style={{ color: matchPercent >= 70 ? '#10e599' : 'var(--text-muted)' }}>{matchPercent}%</span>
          </div>
          <div style={{ height: '6px', borderRadius: '3px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: '3px', width: `${matchPercent}%`, background: matchPercent >= 80 ? '#10e599' : matchPercent >= 50 ? '#fbbf24' : '#38bdf8', transition: 'width 0.1s, background 0.3s' }} />
          </div>
        </div>
      )}

      {/* Pair navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Score : <strong style={{ color: 'var(--text)' }}>{score.correct} signes validés</strong>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {MINIMAL_PAIRS.map((_, i) => (
            <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: i < pairIndex ? '#10e599' : i === pairIndex ? paramColor : 'rgba(255,255,255,0.15)', transition: 'all 0.3s' }} />
          ))}
        </div>
        <button
          onClick={() => {
            const nextIdx = pairIndex + 1;
            if (nextIdx >= MINIMAL_PAIRS.length) { setShowSummary(true); return; }
            pairIndexRef.current = nextIdx;
            setPairIndex(nextIdx);
            activeSideRef.current = 0;
            setActiveSide(0);
            sidesCompletedRef.current = [false, false];
            setSidesCompleted([false, false]);
            setMatchPercent(0);
            setEvalStatus('no_hand');
            stateRef.current.consecutiveValidFrames = 0;
            stateRef.current.temporalTracker = null;
            targetSignRef.current = MINIMAL_PAIRS[nextIdx].pair[0];
            advancingRef.current = false;
          }}
          style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px' }}>
          Suivant <ChevronRight size={12} />
        </button>
      </div>

      <XPToast xpEvent={xpEvent} />
    </div>
  );
}
