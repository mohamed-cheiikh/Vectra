import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Headphones, RefreshCw, CheckCircle2, XCircle, Play, MapPin, Move, Users } from 'lucide-react';
import { STATIC_ALPHABET, PRACTICE_WORDS, WORD_VIDEOS, WORD_HANDSHAPES, DESCRIPTIONS } from '../data/constants.js';
import { SIGN_SPECIFICATIONS } from '../recognition/sign_specifications.js';
import { SRS } from '../engine/srs.js';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import { audio } from '../engine/audio.js';
import { StudyHand3DViewer } from '../three/study_hand_3d.js';
import XPToast from './XPToast.jsx';

function shuffle(arr) { return [...arr].sort(() => 0.5 - Math.random()); }

const LOCATION_LABELS = {
  forehead: 'Front / tempe',
  chin: 'Menton / lèvres',
  chest: 'Poitrine',
  mouth: 'Bouche',
  neutral_space: 'Espace neutre',
  non_dominant_palm: 'Paume de support',
  cheek: 'Joue',
};

const MOVEMENT_LABELS = {
  none: null, static: null,
  outward_slight_arc: 'Arc vers l\'avant',
  forward_downward_arc: 'Arc avant-bas',
  circular_clockwise: 'Cercles horaires',
  rubbing_fist_circular_chest: 'Cercles sur poitrine',
  rubbing_chest_circular: 'Cercles sur poitrine',
  upward_elevation: 'Soulèvement vers le haut',
  double_tap_chin: 'Double tapotement menton',
  nodding_down_twice: 'Double hochement bas',
  tapping_fingers_cross: 'Doigts croisés tapotent',
  double_tap: 'Double tapotement',
  circular_motion: 'Mouvement circulaire',
  touch_together: 'Mains se rejoignent',
  circular_outward: 'Cercle vers l\'extérieur',
  double_clap: 'Double frappe',
  hook_cross: 'Index en crochet croisés',
  chin_to_forward: 'Du menton vers l\'avant',
  flip_downward: 'Retournement vers le bas',
  tilting_to_mouth: 'Inclinaison vers la bouche',
  shake_lateral: 'Agitation latérale',
  shake_body: 'Tremblement corps',
  open_outward: 'Ouverture vers l\'extérieur',
  outward_flick: 'Pivot sec vers le bas',
  tilting_wrist_back: 'Inclinaison du poignet (boire)',
  wrist_waggle_side_to_side: 'Agitation latérale du poignet',
  shivering_toward_body: 'Frisson vers le corps',
  crossing_arms_onto_chest: 'Bras croisés sur la poitrine',
  opening_palms_outward: 'Ouverture des paumes (livre)',
  snapping_closure_twice: 'Double claquement de doigts',
  snapping_closure: 'Claquement index+majeur sur pouce',
  wrist_tap_twice: 'Double tapotement de poignet',
};

export default function ListenView({ onSelectPracticeSign }) {
  const [mode, setMode] = useState('words');
  const [currentSign, setCurrentSign] = useState(null);
  const [choices, setChoices] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [isCorrect, setIsCorrect] = useState(null);
  const [xpEvent, setXPEvent] = useState(null);
  const [sessionScore, setSessionScore] = useState({ correct: 0, total: 0 });
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [isReplaying, setIsReplaying] = useState(false);
  const [is3DLoaded, setIs3DLoaded] = useState(false);
  const [catalog, setCatalog] = useState({});

  const canvas3DRef = useRef(null);
  const viewer3DRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => {
    fetch('./data/signs_catalog.json').then(r => r.json()).then(setCatalog).catch(() => {});
  }, []);

  // Init 3D viewer once on mount — canvas is always in DOM so this runs reliably
  useEffect(() => {
    if (!canvas3DRef.current || viewer3DRef.current) return;
    const viewer = new StudyHand3DViewer(canvas3DRef.current);
    viewer3DRef.current = viewer;
    viewer.init().then(() => setIs3DLoaded(true));
    return () => {
      if (answerTimerRef.current) clearTimeout(answerTimerRef.current);
      viewer3DRef.current?.dispose();
      viewer3DRef.current = null;
    };
  }, []);

  const pickQuestion = useCallback((currentMode) => {
    const pool = currentMode === 'words' ? PRACTICE_WORDS : STATIC_ALPHABET;
    const dueList = shuffle(SRS.getToReview().filter(id => pool.includes(id)));
    const signId = dueList.length > 0
      ? dueList[0]
      : pool[Math.floor(Math.random() * pool.length)];

    const distractors = shuffle(pool.filter(id => id !== signId)).slice(0, 3);
    const opts = shuffle([signId, ...distractors]);
    setCurrentSign(signId);
    setChoices(opts);
    setRevealed(false);
    setIsCorrect(null);
  }, []);

  useEffect(() => {
    pickQuestion(mode);
  }, [mode, pickQuestion]);

  // Keyboard shortcuts: 1-4 pick answer, Space replays video
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); handleReplay(); return; }
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < choices.length && !revealed) handleAnswer(choices[idx]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Update 3D pose for non-video signs
  useEffect(() => {
    if (!currentSign || !viewer3DRef.current) return;
    const hasVideo = mode === 'words' && WORD_VIDEOS[currentSign];
    if (!hasVideo) {
      const handshapeKey = WORD_HANDSHAPES[currentSign] || currentSign;
      viewer3DRef.current.setLetterPose(handshapeKey);
    }
  }, [currentSign, mode, is3DLoaded]);

  const answerTimerRef = useRef(null);

  const handleAnswer = (opt) => {
    if (revealed) return;
    const correct = opt === currentSign;
    setRevealed(true);
    setIsCorrect(correct);
    setSessionScore(s => ({ correct: s.correct + (correct ? 1 : 0), total: s.total + 1 }));

    Progress.updateReceptive(currentSign, correct);
    if (correct) {
      const newStreak = consecutiveCorrect + 1;
      setConsecutiveCorrect(newStreak);
      const isMilestone = newStreak > 0 && newStreak % 5 === 0;
      const xpAmount = isMilestone ? 15 : 5;
      Gamification.addXP(xpAmount, 'receptive');
      Gamification.updateStreak();
      Gamification.recordValidationTime();
      window.dispatchEvent(new Event('signcoach-xp'));
      setXPEvent({ amount: xpAmount, source: isMilestone ? `🔥 Série de ${newStreak} !` : 'Écoute' });
      audio.playSuccess();
      if (isMilestone) setTimeout(() => audio.playStreak?.(), 100);
    } else {
      setConsecutiveCorrect(0);
      audio.playError();
    }

    if (answerTimerRef.current) clearTimeout(answerTimerRef.current);
    answerTimerRef.current = setTimeout(() => pickQuestion(mode), 1500);
  };

  const handleReplay = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play();
      setIsReplaying(true);
      setTimeout(() => setIsReplaying(false), 1200);
    }
  };

  const hasVideo = mode === 'words' && currentSign && WORD_VIDEOS[currentSign];

  // Derived movement data for non-video words
  const catEntry = currentSign ? (catalog[currentSign] || catalog[currentSign.replace(/_/g, '-')] || {}) : {};
  const signDesc = currentSign ? DESCRIPTIONS[currentSign] : null;
  const locLabel = LOCATION_LABELS[catEntry.location] || null;
  const movLabel = MOVEMENT_LABELS[catEntry.movement] || null;
  const isTwoHands = catEntry.dominant_hand?.startsWith('two_hands') || false;
  const showMovCard = mode === 'words' && !hasVideo && currentSign && (signDesc || movLabel || locLabel || isTwoHands);

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '0 16px 60px' }}>

      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)', borderRadius: '9999px', fontSize: '12px', color: 'var(--accent,#00f0ff)', fontWeight: 600, marginBottom: '6px' }}>
          <Headphones size={14} />
          <span>Mode Réceptif — Identifier le Signe</span>
        </div>
        <h2 style={{ fontSize: 'clamp(1.4rem, 2.5vw, 2rem)', fontWeight: 800, margin: '0 0 8px' }}>
          Écoute Active
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
          Regarde le signe et identifie-le parmi les 4 options.
        </p>
      </div>

      {/* Mode toggle */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
        {[
          { id: 'words', label: `Mots (${PRACTICE_WORDS.length})` },
          { id: 'alphabet', label: 'Alphabet' }
        ].map(m => (
          <button key={m.id} onClick={() => setMode(m.id)}
            style={{ padding: '8px 18px', borderRadius: '20px', border: mode === m.id ? '1px solid var(--accent,#00f0ff)' : '1px solid rgba(255,255,255,0.1)', background: mode === m.id ? 'rgba(0,240,255,0.1)' : 'transparent', color: mode === m.id ? 'var(--accent,#00f0ff)' : 'var(--text-muted)', cursor: 'pointer', fontSize: '13px', fontWeight: 600, transition: 'all 0.2s' }}>
            {m.label}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '10px' }}>
          {consecutiveCorrect >= 3 && (
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#ff7849', padding: '2px 8px', borderRadius: '20px', background: 'rgba(255,120,73,0.15)', border: '1px solid rgba(255,120,73,0.3)' }}>
              🔥 {consecutiveCorrect}
            </span>
          )}
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Score : <strong style={{ color: 'var(--text)' }}>{sessionScore.correct}/{sessionScore.total}</strong>
          </span>
        </div>
      </div>

      {/* Sign display */}
      <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', padding: '24px', marginBottom: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', minHeight: showMovCard ? 'auto' : '300px', justifyContent: 'center', position: 'relative' }}>

        {/* 3D canvas — always mounted so the viewer initialises on first render */}
        <div style={{ visibility: hasVideo ? 'hidden' : 'visible', position: hasVideo ? 'absolute' : 'relative', pointerEvents: hasVideo ? 'none' : 'auto' }}>
          <div style={{ position: 'relative', width: '240px', height: '240px', borderRadius: '16px', overflow: 'hidden', background: '#030509', border: '1px solid rgba(56,189,248,0.2)' }}>
            <canvas
              ref={canvas3DRef}
              style={{ width: '100%', height: '100%', display: 'block' }}
              aria-label="Pose 3D de la main"
            />
            {!is3DLoaded && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                Chargement 3D…
              </div>
            )}
            {mode === 'words' && currentSign && (
              <div style={{ position: 'absolute', bottom: '6px', left: '50%', transform: 'translateX(-50%)', fontSize: '10px', color: 'rgba(255,255,255,0.35)', whiteSpace: 'nowrap' }}>
                forme : {WORD_HANDSHAPES[currentSign] || currentSign}
              </div>
            )}
          </div>
        </div>

        {/* Video layer — shown on top when the sign has a video */}
        {hasVideo && (
          <>
            <video ref={videoRef} src={WORD_VIDEOS[currentSign]} autoPlay loop muted playsInline
              style={{ maxHeight: '220px', maxWidth: '100%', borderRadius: '12px', objectFit: 'contain' }} />
            <button onClick={handleReplay} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px', transition: 'all 0.2s' }}>
              <Play size={12} /> {isReplaying ? 'En cours...' : 'Rejouer'}
            </button>
          </>
        )}

        {/* Movement card — shown for words without video so the user understands the motion */}
        {showMovCard && (
          <div style={{ width: '100%', maxWidth: '300px', background: 'rgba(0,240,255,0.04)', border: '1px solid rgba(0,240,255,0.15)', borderRadius: '12px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {/* Tags */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              {isTwoHands && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', padding: '2px 7px', borderRadius: '20px', background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)', color: '#fbbf24' }}>
                  <Users size={9} /> 2 mains
                </span>
              )}
              {locLabel && catEntry.location !== 'neutral_space' && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', padding: '2px 7px', borderRadius: '20px', background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.25)', color: '#38bdf8' }}>
                  <MapPin size={9} /> {locLabel}
                </span>
              )}
              {movLabel && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', padding: '2px 7px', borderRadius: '20px', background: 'rgba(16,229,153,0.1)', border: '1px solid rgba(16,229,153,0.25)', color: '#10e599' }}>
                  <Move size={9} /> {movLabel}
                </span>
              )}
            </div>
            {/* Full description */}
            {signDesc && (
              <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.72)', lineHeight: 1.55 }}>
                {signDesc}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Answer choices */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
        {choices.map(opt => {
          let borderColor = 'rgba(255,255,255,0.1)';
          let bg = 'rgba(255,255,255,0.03)';
          let textColor = 'var(--text)';
          if (revealed) {
            if (opt === currentSign) { borderColor = 'rgba(16,229,153,0.6)'; bg = 'rgba(16,229,153,0.12)'; textColor = '#10e599'; }
          }
          return (
            <button key={opt} onClick={() => handleAnswer(opt)} disabled={revealed}
              style={{ padding: '14px 10px', borderRadius: '12px', border: `1px solid ${borderColor}`, background: bg, color: textColor, cursor: revealed ? 'default' : 'pointer', fontSize: '14px', fontWeight: 600, textAlign: 'center', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '17px' }}>{opt.replace(/_/g, ' ')}</span>
              {revealed && opt === currentSign && <CheckCircle2 size={16} color="#10e599" />}
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {revealed && (
        <>
          <div style={{ textAlign: 'center', padding: '12px', borderRadius: '12px', background: isCorrect ? 'rgba(16,229,153,0.1)' : 'rgba(255,77,109,0.1)', border: `1px solid ${isCorrect ? 'rgba(16,229,153,0.3)' : 'rgba(255,77,109,0.3)'}`, marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            {isCorrect
              ? <><CheckCircle2 size={18} color="#10e599" /> <span style={{ color: '#10e599', fontWeight: 600 }}>Correct ! +5 XP</span></>
              : <><XCircle size={18} color="#ff4d6d" /> <span style={{ color: '#ff4d6d', fontWeight: 600 }}>C'était : {currentSign?.replace(/_/g, ' ')}</span></>
            }
          </div>
          {!isCorrect && SIGN_SPECIFICATIONS[currentSign]?.tutorTips?.contrast && (
            <div style={{ padding: '8px 12px', borderRadius: '10px', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)', marginBottom: '12px', fontSize: '12px', color: '#fbbf24' }}>
              💡 {SIGN_SPECIFICATIONS[currentSign].tutorTips.contrast}
            </div>
          )}
          {DESCRIPTIONS[currentSign] && (
            <div style={{ padding: '8px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', marginBottom: '12px', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {DESCRIPTIONS[currentSign]}
            </div>
          )}
        </>
      )}

      {/* Skip */}
      <div style={{ textAlign: 'center' }}>
        <button onClick={() => pickQuestion(mode)} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px' }}>
          <RefreshCw size={12} /> Passer
        </button>
      </div>

      <XPToast xpEvent={xpEvent} />
    </div>
  );
}
