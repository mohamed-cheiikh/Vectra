import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  RefreshCw,
  Activity,
  Eye,
  AlertTriangle,
  Sun
} from 'lucide-react';
import {
  STATIC_ALPHABET,
  PRACTICE_WORDS,
  WORD_HANDSHAPES,
  WORD_VIDEOS,
  DESCRIPTIONS,
  FINGER_SYMBOLS,
  EXPECTED_FINGER_STATES,
  VOCAB_9_CLASSES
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
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import { audio } from '../engine/audio.js';
import XPToast from './XPToast.jsx';

export default function PracticeView({ onNavigateToStudy, initialSign = 'A', onSignChange }) {
  // ─── UI locale ─────────────────────────────────────────────────────────────
  const [selectedCategory, setSelectedCategory] = useState('alphabet');
  const [targetSign, setTargetSign] = useState(initialSign);
  const [isMirrored, setIsMirrored] = useState(true);
  const [isGhostActive, setIsGhostActive] = useState(true);
  const [showUserSkeleton, setShowUserSkeleton] = useState(true);
  const [pbrViewAngle, setPbrViewAngle] = useState('front');
  const [isPbrLoaded, setIsPbrLoaded] = useState(false);
  const [isPlayingTargetVideo, setIsPlayingTargetVideo] = useState(true);
  const [targetVideoSpeed, setTargetVideoSpeed] = useState(1.0);
  const [isDebugMode, setIsDebugMode] = useState(
    typeof window !== 'undefined' && (window.location.search.includes('debug=1') || Boolean(window.__DEBUG_MODE__))
  );
  const [systemFeedback, setSystemFeedback] = useState({
    type: 'idle',
    label: 'Caméra inactive',
    detail: "Activez la caméra pour commencer l'entraînement en réalité mixte.",
    color: '#64748b'
  });

  // ─── Refs partagées ─────────────────────────────────────────────────────────
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const pbrCanvasRef = useRef(null);
  const pbrViewerRef = useRef(null);
  const targetVideoRef = useRef(null);
  const targetSignRef = useRef(initialSign);

  // Ref mutable principale partagée entre hooks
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

  // Load mastery map on mount — updated after XP events (defined after evalStatus is declared below)
  useEffect(() => {
    const stats = Progress.getAll();
    const map = {};
    for (const [id, s] of Object.entries(stats)) {
      map[id] = s.avgScore || 0;
    }
    setMasteryMap(map);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Alphabet uniquement — pas de vocabulaire dans cette section
  const isWordTarget = false;
  const targetVideoUrl = WORD_VIDEOS[targetSign] || WORD_VIDEOS[targetSign?.replace('_', '-')];

  // ─── Hook Tuteur IA ────────────────────────────────────────────────────────
  const { engineStatus, setEngineStatus, fetchTutorFeedback } = useTutor();

  // ─── Hook Reconnaissance ──────────────────────────────────────────────────
  const {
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
    startInference,
    stopInference,
  } = useRecognition({
    stateRef,
    targetSignRef,
    selectedCategory,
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
    handleStopCamera,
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
        setXPEvent({ amount: 10, source: `🏅 Badge : ${badgeLabel}` });
      } else {
        setXPEvent({ amount: 10, source: targetSign.replace('_', ' ') });
      }
      const t = setTimeout(() => setXPEvent(null), 2200);
      return () => clearTimeout(t);
    }
  }, [evalStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresh mastery map after each XP event (after evalStatus is in scope)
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

  // ─── Synchronisation signe cible ─────────────────────────────────────────
  useEffect(() => {
    targetSignRef.current = targetSign;
  }, [targetSign]);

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

  // ─── Modèle 3D PBR Scan (Alphabet) ───────────────────────────────────────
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

  // ArrowLeft/Right navigate between signs in the current category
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

  // ─── Handlers UI ──────────────────────────────────────────────────────────
  const handlePbrAngleChange = (angle) => {
    setPbrViewAngle(angle);
    if (pbrViewerRef.current) {
      pbrViewerRef.current.setViewAngle(angle);
    }
  };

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

  // ─── Valeurs dérivées ─────────────────────────────────────────────────────
  const currentHandshape = WORD_HANDSHAPES[targetSign] || targetSign;
  const isCurrentMatched = evalStatus === 'validated';
  const isWordMode = PRACTICE_WORDS.includes(targetSign);
  const isUnrecognizedByClassifier = isWordMode && !VOCAB_9_CLASSES.includes(targetSign);

  // ─── Rendu ────────────────────────────────────────────────────────────────
  return (
    <div className="practice-studio" style={{ width: '100%', maxWidth: '1600px', margin: '0 auto', padding: '0 20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* 1. Barre Supérieure : Rail de Sélection Rapide des Signes */}
      <SignSelectorBar
        targetSign={targetSign}
        selectedCategory={selectedCategory}
        isCameraActive={isCameraActive}
        engineStatus={engineStatus}
        masteryMap={masteryMap}
        onSelectSign={handleSelectSign}
        onSelectCategory={(cat, defaultSign) => { setSelectedCategory(cat); handleSelectSign(defaultSign); }}
      />

      {/* 2. Cockpit Tri-Panels Studio */}
      <div className="practice-studio-grid">

        {/* COLONNE GAUCHE : Diagnostic & Guidage Doigts + Tuteur Intelligent */}
        <div className="practice-col-diag">

          {/* CARTE 1 : Matrice de Précision Doigt par Doigt */}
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
                  {`Comparaison en direct avec la pose '${currentHandshape}'`}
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

            {/* Grille des 5 Doigts */}
            <FingerGrid
              evalStatus={evalStatus}
              fingerMatches={fingerMatches}
              detectedFingerStates={detectedFingerStates}
              handshape={currentHandshape}
            />

            {/* Critères Phonologiques Complémentaires */}
            <PhonologyPanel evaluationChecks={evaluationChecks} />
          </div>

          {/* CARTE 2 : Tuteur IA SignCoach en Direct */}
          <TutorCard
            tutorBadge={tutorBadge}
            tutorMessage={tutorMessage}
            isValidated={isCurrentMatched}
          />

        </div>

        {/* COLONNE CENTRALE : Scène Caméra MR & Superposition 3D */}
        <div className="practice-col-camera">

          {/* Notice for signs outside the ML classifier's scope — phonological eval still active */}
          {isUnrecognizedByClassifier && (
            <div style={{ background: 'rgba(56,189,248,0.06)', border: '1px solid rgba(56,189,248,0.25)', borderRadius: '14px', padding: '14px 18px', marginBottom: '14px' }}>
              <p style={{ margin: '0 0 4px', fontSize: '13px', fontWeight: 700, color: '#38bdf8' }}>
                💡 Évaluation phonologique active
              </p>
              <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>
                <strong>{targetSign.replace(/_/g, ' ')}</strong> est évalué sur vos 5 paramètres phonologiques (forme, emplacement, orientation, mouvement, bi-manuels). Le classificateur ML n'est pas disponible pour ce signe — consultez le <strong>Mode Écoute</strong> ou <strong>Étude</strong> pour le voir en vidéo.
              </p>
            </div>
          )}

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

            {/* Avertissement éclairage insuffisant */}
            {isCameraActive && lightingLuminance !== null && lightingLuminance < 40 && (
              <div style={{
                position: 'absolute', bottom: 0, left: 0, right: 0,
                padding: '8px 14px', zIndex: 8,
                background: 'linear-gradient(0deg, rgba(251,191,36,0.18) 0%, transparent 100%)',
                display: 'flex', alignItems: 'center', gap: '8px',
                borderTop: '1px solid rgba(251,191,36,0.25)'
              }}>
                <Sun size={14} color="#fbbf24" />
                <span style={{ fontSize: '12px', color: '#fbbf24', fontWeight: 600 }}>
                  Éclairage insuffisant — améliorez la luminosité pour une meilleure détection
                </span>
              </div>
            )}

            {/* Erreur Caméra */}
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

            {/* Chargement Modèles */}
            {isStartingCamera && !cameraError && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', background: 'rgba(6, 8, 15, 0.92)', backdropFilter: 'blur(16px)', zIndex: 11 }}>
                <div style={{ width: '44px', height: '44px', border: '3px solid rgba(0, 240, 255, 0.2)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#fff' }}>
                  Initialisation des modèles et de la caméra...
                </span>
              </div>
            )}

            {/* Écran d'accueil */}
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

            {/* HUD Supérieur */}
            {isCameraActive && (
              <div style={{ position: 'absolute', top: '16px', left: '16px', right: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 5, pointerEvents: 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 14px', background: 'rgba(6, 8, 15, 0.75)', border: '1px solid rgba(255, 255, 255, 0.12)', borderRadius: '9999px', backdropFilter: 'blur(10px)', color: '#fff', fontSize: '12px', fontWeight: 700, fontFamily: 'monospace' }}>
                    <Activity size={14} color="var(--primary)" />
                    <span>{fps} FPS ({inferenceLatency}ms)</span>
                  </div>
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
                </div>
              </div>
            )}

            {/* Mode Debug HUD */}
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

          {/* Barre d'outils et réglages caméra */}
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
                    {targetSign}
                  </h2>
                  <span style={{
                    fontSize: '12px',
                    color: 'rgba(56, 189, 248, 0.95)',
                    background: 'rgba(56, 189, 248, 0.12)',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontWeight: 700
                  }}>
                    Modèle 3D PBR Scan
                  </span>
                </div>
              </div>

              {/* Contrôles d'angle 3D */}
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
            </div>

            {/* Viewport 3D PBR Réaliste Interactif */}
            <div style={{
              width: '100%',
              height: '320px',
              position: 'relative',
              borderRadius: '16px',
              overflow: 'hidden',
              background: 'radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.15) 0%, rgba(3, 7, 18, 0.95) 80%)',
              border: '1px solid rgba(0, 240, 255, 0.25)',
              boxShadow: 'inset 0 0 35px rgba(0, 0, 0, 0.8)'
            }}>
              <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                <canvas
                  ref={pbrCanvasRef}
                  style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' }}
                  aria-label={`Visualiseur 3D PBR réaliste de la pose cible ${targetSign}`}
                />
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
            </div>
          </div>

        </div>

      </div>

      <XPToast xpEvent={xpEvent} />
    </div>
  );
}
