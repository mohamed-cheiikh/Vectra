import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
  RefreshCw,
  Activity,
  Eye,
  AlertTriangle,
  Sun,
  Video,
  Box
} from 'lucide-react';
import {
  STATIC_ALPHABET,
  PRACTICE_WORDS,
  WORD_HANDSHAPES,
  WORD_VIDEOS,
  DESCRIPTIONS
} from '../data/constants.js';
import FingerGrid from './practice/FingerGrid.jsx';
import PhonologyPanel from './practice/PhonologyPanel.jsx';
import TutorCard from './practice/TutorCard.jsx';
import SignSelectorBar from './practice/SignSelectorBar.jsx';
import { StudyHand3DViewer } from '../three/study_hand_3d.js';
import { TemporalTracker } from '../recognition/temporal_tracker.js';
import { useCamera } from '../hooks/useCamera.js';
import { useRecognition } from '../hooks/useRecognition.js';
import { useTutor } from '../hooks/useTutor.js';
import { closeLandmarker } from '../recognition/mediapipe_loader.js';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import { audio } from '../engine/audio.js';
import XPToast from './XPToast.jsx';

export default function PracticeView({ onNavigateToStudy, initialSign = 'A', onSignChange }) {
  // ─── UI locale ─────────────────────────────────────────────────────────────
  const [selectedCategory, setSelectedCategory] = useState(
    PRACTICE_WORDS.includes(initialSign) ? 'words' : 'alphabet'
  );
  const [targetSign, setTargetSign] = useState(initialSign);
  const [isMirrored, setIsMirrored] = useState(true);
  // Squelette MR coloré sur la main réelle (vert/rouge) ON par défaut ; fantôme cible optionnel OFF par défaut
  const [isGhostActive, setIsGhostActive] = useState(false);
  const [showUserSkeleton, setShowUserSkeleton] = useState(true);
  const [pbrViewAngle, setPbrViewAngle] = useState('front');
  const [targetMediaMode, setTargetMediaMode] = useState('3d'); // '3d' | 'video'
  const [isPbrLoaded, setIsPbrLoaded] = useState(false);
  const [isDebugMode, setIsDebugMode] = useState(
    typeof window !== 'undefined' && (window.location.search.includes('debug=1') || Boolean(window.__DEBUG_MODE__))
  );
  const [systemFeedback, setSystemFeedback] = useState({
    type: 'idle',
    label: 'Caméra inactive',
    detail: "Activez la caméra pour commencer l'entraînement.",
    color: '#64748b'
  });

  // ─── Refs partagées ─────────────────────────────────────────────────────────
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const pbrCanvasRef = useRef(null);
  const pbrViewerRef = useRef(null);
  const targetSignRef = useRef(initialSign);

  const stateRef = useRef({
    handLandmarker: null,
    faceLandmarker: null,
    classifier: null,
    sequenceClassifier: null,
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

  const [xpEvent, setXPEvent] = useState(null);
  const [masteryMap, setMasteryMap] = useState({});

  useEffect(() => {
    const stats = Progress.getAll();
    const map = {};
    for (const [id, s] of Object.entries(stats)) {
      map[id] = s.avgScore || 0;
    }
    setMasteryMap(map);
  }, []);

  const targetVideoUrl = WORD_VIDEOS[targetSign] || WORD_VIDEOS[targetSign?.replace('_', '-')];

  // ─── Hook Tuteur IA ────────────────────────────────────────────────────────
  const {
    engineStatus,
    setEngineStatus,
    aiFeedback,
    isAiLoading,
    fetchTutorFeedback,
    clearAiFeedback,
    isBackendOnline,
  } = useTutor();

  // ─── Hook Reconnaissance ──────────────────────────────────────────────────
  const {
    detectedSign,
    detectedConfidence,
    evaluationChecks,
    fingerMatches,
    detectedFingerStates,
    evalStatus,
    matchPercent,
    tutorBadge,
    tutorMessage,
    isFaceTracked,
    inferenceLatency,
    fps,
    lightingLuminance,
    framingAdvice,
    handGeometry,
    startInference,
  } = useRecognition({
    stateRef,
    targetSignRef,
    isGhostActive,
    showUserSkeleton,
    setSystemFeedback,
  });

  // ─── Hook Caméra ──────────────────────────────────────────────────────────
  const {
    isCameraActive,
    cameraSource,
    availableCameras,
    cameraError,
    setCameraError,
    isStartingCamera,
    hardwareCameraInfo,
    handleStartCamera,
    handleCameraSourceChange,
  } = useCamera({
    videoRef,
    canvasRef,
    stateRef,
    targetSignRef,
    onCameraReady: () => startInference(videoRef.current, canvasRef.current),
    setEngineStatus,
    setSystemFeedback,
  });

  // ─── Progression & XP ────────────────────────────────────────────────────
  useEffect(() => {
    if (evalStatus === 'validated') {
      const evalResult = {
        status: 'validated',
        score: matchPercent / 100,
        checks: evaluationChecks,
      };
      Progress.update(targetSign, evalResult);
      const { newBadges } = Gamification.addXP(10, 'practice');
      Gamification.updateStreak();
      Gamification.recordValidationTime();
      window.dispatchEvent(new Event('signcoach-xp'));
      audio.playXP();
      if (newBadges && newBadges.length > 0) {
        audio.playStreak();
        const badgeDefs = Gamification.getBadgeDefs();
        const badgeLabel = (() => {
          const [id, level] = newBadges[0].split('_').reduce((acc, p, i, arr) =>
            i === arr.length - 1 ? [arr.slice(0, -1).join('_'), p] : acc, ['', '']);
          const def = badgeDefs.find(d => d.id === id);
          const tier = def?.tiers.find(t => String(t.level) === String(level));
          return def ? `${def.label} ${tier?.label || ''}` : newBadges[0];
        })();
        setXPEvent({ amount: 10, source: `Badge : ${badgeLabel}` });
      } else {
        setXPEvent({ amount: 10, source: targetSign.replace(/_/g, ' ') });
      }
      const t = setTimeout(() => setXPEvent(null), 2200);
      return () => clearTimeout(t);
    }
  }, [evalStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onXP = () => {
      const stats = Progress.getAll();
      const map = {};
      for (const [id, s] of Object.entries(stats)) map[id] = s.avgScore || 0;
      setMasteryMap(map);
    };
    window.addEventListener('signcoach-xp', onXP);
    return () => window.removeEventListener('signcoach-xp', onXP);
  }, []);

  useEffect(() => {
    targetSignRef.current = targetSign;
    if (!targetVideoUrl && targetMediaMode === 'video') {
      setTargetMediaMode('3d');
    }
  }, [targetSign, targetVideoUrl, targetMediaMode]);

  useEffect(() => {
    if (initialSign) {
      setTargetSign(initialSign);
      setSelectedCategory(PRACTICE_WORDS.includes(initialSign) ? 'words' : 'alphabet');
    }
  }, [initialSign]);

  // ─── Chargement des ressources partagées au montage ───────────────────────
  useEffect(() => {
    fetch('./models/canonical_hands.json')
      .then(r => r.json())
      .then(poses => { stateRef.current.canonicalPoses = poses; })
      .catch(err => console.warn('Erreur chargement poses:', err));

    fetch('./data/signs_catalog.json')
      .then(r => r.json())
      .then(catalog => { stateRef.current.catalogData = catalog; })
      .catch(() => {});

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
      closeLandmarker(stateRef.current.handLandmarker);
      closeLandmarker(stateRef.current.faceLandmarker);
      stateRef.current.handLandmarker = null;
      stateRef.current.faceLandmarker = null;
      if (pbrViewerRef.current) {
        pbrViewerRef.current.dispose();
        pbrViewerRef.current = null;
      }
    };
  }, []);

  // ─── Modèle 3D PBR Scan ──────────────────────────────────────────────────
  useEffect(() => {
    const handshapeKey = WORD_HANDSHAPES[targetSign] || targetSign;
    if (pbrCanvasRef.current) {
      if (!pbrViewerRef.current) {
        const viewer = new StudyHand3DViewer(pbrCanvasRef.current);
        pbrViewerRef.current = viewer;
        viewer.init().then(() => {
          if (!viewer._disposed) {
            setIsPbrLoaded(true);
            viewer.setLetterPose(handshapeKey);
          }
        });
      } else {
        pbrViewerRef.current.setLetterPose(handshapeKey);
      }
    }
  }, [targetSign]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const signs = selectedCategory === 'alphabet' ? STATIC_ALPHABET : PRACTICE_WORDS;
      const idx = signs.indexOf(targetSign);
      if (idx === -1) return;
      const next = e.key === 'ArrowRight'
        ? signs[(idx + 1) % signs.length]
        : signs[(idx - 1 + signs.length) % signs.length];
      handleSelectSign(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targetSign, selectedCategory]);

  const handlePbrAngleChange = (angle) => {
    setPbrViewAngle(angle);
    if (pbrViewerRef.current) {
      pbrViewerRef.current.setViewAngle(angle);
    }
  };

  const handleSelectSign = (sign) => {
    targetSignRef.current = sign;
    setTargetSign(sign);
    if (stateRef.current.temporalTracker) {
      stateRef.current.temporalTracker.reset();
    }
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

  // ─── Tuteur IA (backend FastAPI : RAG + Gemini / Groq / expert local) ─────
  // Le message local s'affiche à chaque frame ; le conseil IA est demandé une seule fois
  // par situation (signe validé, ou essai bloqué ~3,5 s) ou à la demande (bouton).
  const latestAttemptRef = useRef({});
  latestAttemptRef.current = {
    targetSign, evalStatus, evaluationChecks, fingerMatches,
    detectedSign, detectedConfidence, lightingLuminance,
  };
  const aiRequestedRef = useRef(new Set());

  const buildAttempt = useCallback(() => {
    const a = latestAttemptRef.current;
    const isWord = PRACTICE_WORDS.includes(a.targetSign);
    const checks = a.evaluationChecks || [];
    const handshapeCheck = checks.find(c => c.id === 'handshape');
    const movementCheck = checks.find(c => c.id === 'movement');
    let detected;
    if (isWord) {
      if (a.evalStatus === 'validated') detected = a.targetSign;
      else if (handshapeCheck?.passed) detected = WORD_HANDSHAPES[a.targetSign] || a.targetSign;
      else detected = 'UNKNOWN';
    } else {
      detected = a.detectedSign && a.detectedSign !== '—' ? a.detectedSign : 'UNKNOWN';
    }
    // Confiance de DÉTECTION (pas le score du geste) : MLP pour l'alphabet, suivi de main pour les mots ;
    // plafonnée si l'éclairage est trop faible (le tuteur demande alors d'ajuster la lumière).
    let confidence = isWord ? 0.9 : (a.detectedConfidence ? a.detectedConfidence / 100 : 0.9);
    if (a.lightingLuminance !== null && a.lightingLuminance !== undefined && a.lightingLuminance < 40) {
      confidence = Math.min(confidence, 0.5);
    }
    return {
      targetSign: a.targetSign,
      detectedSign: detected,
      confidence,
      fingerMatches: a.fingerMatches,
      movementSimilarity: isWord && movementCheck ? movementCheck.value : null,
    };
  }, []);

  const askTutor = useCallback(() => {
    if (latestAttemptRef.current.evalStatus === 'no_hand') return;
    fetchTutorFeedback(buildAttempt());
  }, [buildAttempt, fetchTutorFeedback]);

  // Changement de signe : on efface l'ancien conseil IA
  useEffect(() => {
    clearAiFeedback();
    aiRequestedRef.current = new Set();
  }, [targetSign, clearAiFeedback]);

  // Déclencheurs automatiques
  useEffect(() => {
    if (!isCameraActive || !isBackendOnline) return undefined;
    const key = `${targetSign}:${evalStatus}`;
    if (evalStatus === 'validated' && !aiRequestedRef.current.has(key)) {
      aiRequestedRef.current.add(key);
      askTutor();
      return undefined;
    }
    if (evalStatus === 'in_progress' && !aiRequestedRef.current.has(key)) {
      const t = setTimeout(() => {
        if (latestAttemptRef.current.evalStatus === 'in_progress') {
          aiRequestedRef.current.add(key);
          askTutor();
        }
      }, 3500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [evalStatus, targetSign, isCameraActive, isBackendOnline, askTutor]);

  return (
    <div className="practice-viewport-shell">
      {/* 1. Rail de sélection minimaliste */}
      <SignSelectorBar
        targetSign={targetSign}
        selectedCategory={selectedCategory}
        isCameraActive={isCameraActive}
        engineStatus={engineStatus}
        masteryMap={masteryMap}
        onSelectSign={handleSelectSign}
        onSelectCategory={(cat, defaultSign) => { setSelectedCategory(cat); handleSelectSign(defaultSign); }}
      />

      {/* 2. Cockpit Bento 3 Colonnes (Zero-Scroll Desktop) */}
      <div className="practice-bento-grid">

        {/* COLONNE GAUCHE : Tuteur + Score + 5 Doigts + Phonologie */}
        <aside className="practice-bento-diag">
          {/* Tuteur Intelligent (Toujours visible sans scroll) */}
          <TutorCard
            tutorBadge={tutorBadge}
            tutorMessage={tutorMessage}
            isValidated={isCurrentMatched}
            aiFeedback={aiFeedback && aiFeedback.sign === targetSign ? aiFeedback : null}
            isAiLoading={isAiLoading}
            isBackendOnline={isBackendOnline}
            canAsk={isCameraActive && evalStatus !== 'no_hand'}
            onAskAI={askTutor}
          />

          {/* Carte Précision & 5 Doigts */}
          <div className="studio-panel">
            <div className="studio-panel-head">
              <div>
                <h3 className="studio-panel-title">Alignement Doigts</h3>
                <span className="studio-panel-sub">Pose '{currentHandshape}'</span>
              </div>
              <span className={`score-pill ${matchPercent >= 72 ? 'high' : (matchPercent >= 40 ? 'mid' : '')}`}>
                {matchPercent}%
              </span>
            </div>

            <div className="score-gauge-track">
              <div
                className={`score-gauge-fill ${matchPercent >= 72 ? 'high' : (matchPercent >= 40 ? 'medium' : 'low')}`}
                style={{ width: `${matchPercent}%` }}
              />
            </div>

            <FingerGrid
              evalStatus={evalStatus}
              fingerMatches={fingerMatches}
              detectedFingerStates={detectedFingerStates}
              handshape={currentHandshape}
            />

            <PhonologyPanel evaluationChecks={evaluationChecks} />
          </div>
        </aside>

        {/* COLONNE CENTRALE : Caméra MR & Contrôles */}
        <section className="practice-bento-camera">
          <div className={`camera-stage-box ${isCurrentMatched ? 'validated' : ''}`}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="camera-video-el"
              style={{ transform: isMirrored ? 'scaleX(-1)' : 'none' }}
            />

            <canvas
              ref={canvasRef}
              className="camera-canvas-el"
              style={{ transform: isMirrored ? 'scaleX(-1)' : 'none' }}
            />

            {/* Luminosité faible */}
            {isCameraActive && lightingLuminance !== null && lightingLuminance < 40 && (
              <div className="cam-lowlight-bar">
                <Sun size={13} color="#fbbf24" />
                <span>Éclairage faible — augmentez la lumière</span>
              </div>
            )}

            {/* Erreur Caméra */}
            {cameraError && (
              <div className="cam-overlay-state">
                <div className="cam-state-icon error"><AlertTriangle size={26} /></div>
                <h3 className="cam-state-title">Erreur d'accès à la caméra</h3>
                <p className="cam-state-desc">{cameraError}</p>
                <button
                  className="btn-primary"
                  onClick={() => { setCameraError(null); handleStartCamera(); }}
                >
                  <RefreshCw size={15} />
                  <span>Réessayer</span>
                </button>
              </div>
            )}

            {/* Chargement Modèles */}
            {isStartingCamera && !cameraError && (
              <div className="cam-overlay-state">
                <div className="cam-spinner" />
                <span className="cam-state-title" style={{ fontSize: '14px' }}>
                  Initialisation MediaPipe & Three.js...
                </span>
              </div>
            )}

            {/* Écran d'accueil */}
            {!isCameraActive && !isStartingCamera && !cameraError && (
              <div className="cam-overlay-state">
                <div className="cam-state-icon"><Camera size={26} color="var(--accent)" /></div>
                <h3 className="cam-state-title">Studio Réalité Mixte</h3>
                <p className="cam-state-desc">
                  Suivi local des mains en temps réel (aucune vidéo envoyée).
                </p>
                <button className="btn-primary" onClick={() => handleStartCamera()}>
                  <Camera size={16} />
                  <span>Démarrer la Caméra</span>
                </button>
              </div>
            )}

            {/* HUD Supérieur Minimal */}
            {isCameraActive && (
              <div className="cam-hud-top">
                <div className="cam-fps-pill">
                  <Activity size={12} color="var(--accent)" />
                  <span>{fps} FPS • {inferenceLatency}ms</span>
                </div>

                <div
                  className={`cam-status-pill ${isCurrentMatched ? 'validated' : ''}`}
                  style={{ borderColor: systemFeedback.color || 'var(--border-strong)' }}
                >
                  <span className="cam-status-dot" style={{ background: systemFeedback.color || '#3b82f6' }} />
                  <span>{systemFeedback.label}</span>
                </div>
              </div>
            )}

            {/* Mode Debug HUD */}
            {isCameraActive && isDebugMode && (
              <div className="cam-debug-hud">
                <div className="cam-debug-title">Debug Phonologique (?debug=1)</div>
                <div>Flux : <strong>{hardwareCameraInfo || 'Standard'}</strong></div>
                <div>Visage : <strong style={{ color: isFaceTracked ? '#22c55e' : '#f59e0b' }}>{isFaceTracked ? 'Suivi actif' : 'Absent'}</strong></div>
                <div>Luminosité : <strong>{lightingLuminance ?? '—'}/255</strong></div>
                <div>Statut : <strong>{evalStatus} ({matchPercent}%)</strong></div>
                {handGeometry && (
                  <div title="t : position du pouce sur la ligne des articulations (0 = index, 1 = auriculaire). Seuils dans recognition/handshape_geometry.js">
                    Pouce t=<strong>{handGeometry.thumbT}</strong> · prof.=<strong>{handGeometry.thumbDepth}</strong>
                    {handGeometry.fistThumb ? <> · lu : <strong>{handGeometry.fistThumb}</strong></> : null}
                    {' '}· index↓=<strong>{handGeometry.indexDown}</strong>
                  </div>
                )}
                {framingAdvice && <div className="cam-debug-warn">{framingAdvice}</div>}
                <div className="cam-debug-checks">
                  {evaluationChecks.map(c => (
                    <div key={c.id} className={c.passed ? 'ok' : 'ko'}>
                      <span>{c.id}</span>
                      <span>{c.value.toFixed(2)}/{c.threshold}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bannière inférieure concise */}
            {isCameraActive && (
              <div className="cam-hud-bottom">
                <span className="cam-hud-hint">{systemFeedback.detail || tutorMessage}</span>
                <span className={`cam-hud-pct ${isCurrentMatched ? 'ok' : ''}`}>{matchPercent}%</span>
              </div>
            )}
          </div>

          {/* Barre d'outils caméra compacte */}
          <div className="cam-toolbar">
            <div className="cam-toolbar-btns">
              <button
                onClick={() => setIsMirrored(!isMirrored)}
                className={`toolbar-toggle ${isMirrored ? 'active' : ''}`}
              >
                Miroir : {isMirrored ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setShowUserSkeleton(!showUserSkeleton)}
                className={`toolbar-toggle ${showUserSkeleton ? 'active' : ''}`}
              >
                Squelette MR : {showUserSkeleton ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setIsGhostActive(!isGhostActive)}
                className={`toolbar-toggle ${isGhostActive ? 'active' : ''}`}
              >
                Fantôme Cible : {isGhostActive ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setIsDebugMode(!isDebugMode)}
                className={`toolbar-toggle ${isDebugMode ? 'active' : ''}`}
              >
                Debug
              </button>
            </div>

            {availableCameras.length > 1 && (
              <select
                value={cameraSource}
                onChange={(e) => handleCameraSourceChange(e.target.value)}
                className="cam-select"
                aria-label="Source caméra"
              >
                <option value="user">Caméra Avant</option>
                <option value="environment">Caméra Arrière</option>
                {availableCameras.map(c => (
                  <option key={c.deviceId} value={c.deviceId}>{c.label || 'Caméra'}</option>
                ))}
              </select>
            )}
          </div>
        </section>

        {/* COLONNE DROITE : Cible 3D / Vidéo */}
        <aside className="practice-bento-target">
          <div className="studio-panel studio-panel-full">
            <div className="target-head-row">
              <div>
                <span className="target-kicker">Cible Demandée</span>
                <h2 className="target-heading">{targetSign.replace(/_/g, ' ')}</h2>
              </div>

              <div className="angle-switch">
                {targetVideoUrl && (
                  <button
                    onClick={() => setTargetMediaMode(targetMediaMode === 'video' ? '3d' : 'video')}
                    className={`angle-btn ${targetMediaMode === 'video' ? 'active' : ''}`}
                    title="Basculer entre Vidéo ASL et Main 3D"
                  >
                    {targetMediaMode === 'video' ? <Box size={12} /> : <Video size={12} />}
                  </button>
                )}
                {targetMediaMode === '3d' && ['front', 'side', 'top'].map((ang) => (
                  <button
                    key={ang}
                    onClick={() => handlePbrAngleChange(ang)}
                    className={`angle-btn ${pbrViewAngle === ang ? 'active' : ''}`}
                  >
                    {ang === 'front' ? 'Face' : ang === 'side' ? 'Profil' : 'Haut'}
                  </button>
                ))}
              </div>
            </div>

            {/* Viewport 3D ou Vidéo de référence */}
            <div className="target-viewport-box">
              {targetMediaMode === 'video' && targetVideoUrl && (
                <video
                  src={targetVideoUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              )}
              <div style={{ display: targetMediaMode === 'video' && targetVideoUrl ? 'none' : 'block', width: '100%', height: '100%', position: 'relative' }}>
                <canvas
                  ref={pbrCanvasRef}
                  style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' }}
                  aria-label={`Visualiseur 3D de ${targetSign}`}
                />
                {!isPbrLoaded && (
                  <div className="target-loading-hint">Chargement 3D...</div>
                )}
                <div className="target-orbit-pill">Glisser pour pivoter 360°</div>
              </div>
            </div>

            <p className="target-desc">
              {DESCRIPTIONS[targetSign] || "Reproduisez la configuration exacte de la main face à la caméra."}
            </p>

            <button
              onClick={() => onNavigateToStudy && onNavigateToStudy(targetSign)}
              className="btn-ghost w-full"
              style={{ justifyContent: 'center', fontSize: '12px', padding: '7px 12px' }}
            >
              <Eye size={14} />
              <span>Fiche complète (3D & Vidéo)</span>
            </button>
          </div>
        </aside>

      </div>

      <XPToast xpEvent={xpEvent} />
    </div>
  );
}
