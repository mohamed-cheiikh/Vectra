import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Headphones, RefreshCw, CheckCircle2, XCircle, Play } from 'lucide-react';
import { STATIC_ALPHABET, PRACTICE_WORDS, WORD_VIDEOS, DESCRIPTIONS } from '../data/constants.js';
import { SRS } from '../engine/srs.js';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import XPToast from './XPToast.jsx';

// Reuse hand drawing from QuizView pattern
const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,5],[5,9],[9,13],[13,17],[17,0],
  [2,3],[3,4],[5,6],[6,7],[7,8],[9,10],[10,11],[11,12],
  [13,14],[14,15],[15,16],[17,18],[18,19],[19,20]
];

function drawHandPose(canvas, coords) {
  if (!canvas || !coords || coords.length !== 42) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const scale = Math.min(w, h) * 0.38;
  const cx = w / 2, cy = h * 0.65;
  const pts = [];
  for (let i = 0; i < 21; i++) pts.push({ x: cx + coords[i*2]*scale, y: cy + coords[i*2+1]*scale });
  ctx.lineWidth = Math.max(3, Math.round(w/60));
  ctx.strokeStyle = '#38bdf8';
  ctx.lineCap = 'round';
  for (const [i,j] of HAND_CONNECTIONS) {
    ctx.beginPath(); ctx.moveTo(pts[i].x,pts[i].y); ctx.lineTo(pts[j].x,pts[j].y); ctx.stroke();
  }
  for (let i = 0; i < 21; i++) {
    const r = Math.max(3, Math.round(w/45));
    ctx.beginPath(); ctx.arc(pts[i].x,pts[i].y, i===0?r*1.3:r, 0, 2*Math.PI);
    ctx.fillStyle = i<=4?'#10b981':'#38bdf8'; ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=1.5; ctx.stroke();
  }
}

function shuffle(arr) { return [...arr].sort(() => 0.5 - Math.random()); }

export default function ListenView({ onSelectPracticeSign }) {
  const [mode, setMode] = useState('words'); // 'words' | 'alphabet'
  const [currentSign, setCurrentSign] = useState(null);
  const [choices, setChoices] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [isCorrect, setIsCorrect] = useState(null);
  const [canonicalPoses, setCanonicalPoses] = useState({});
  const [xpEvent, setXPEvent] = useState(null);
  const [sessionScore, setSessionScore] = useState({ correct: 0, total: 0 });
  const [isReplaying, setIsReplaying] = useState(false);

  const canvasRef = useRef(null);
  const videoRef = useRef(null);

  // Load canonical poses for alphabet
  useEffect(() => {
    fetch('./models/canonical_hands.json')
      .then(r => r.json())
      .then(d => setCanonicalPoses(d))
      .catch(() => {});
  }, []);

  const pickQuestion = useCallback((currentMode) => {
    const pool = currentMode === 'words' ? PRACTICE_WORDS : STATIC_ALPHABET;
    const dueList = SRS.getToReview().filter(id => pool.includes(id));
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

  // Draw hand pose for alphabet / words without video
  useEffect(() => {
    if (!currentSign) return;
    const hasVideo = mode === 'words' && WORD_VIDEOS[currentSign];
    if (!hasVideo && canvasRef.current && canonicalPoses[currentSign]) {
      drawHandPose(canvasRef.current, canonicalPoses[currentSign]);
    }
  }, [currentSign, canonicalPoses, mode]);

  const handleAnswer = (opt) => {
    if (revealed) return;
    const correct = opt === currentSign;
    setRevealed(true);
    setIsCorrect(correct);
    setSessionScore(s => ({ correct: s.correct + (correct?1:0), total: s.total + 1 }));

    Progress.updateReceptive(currentSign, correct);
    if (correct) {
      Gamification.addXP(5, 'receptive');
      setXPEvent({ amount: 5, source: 'Écoute' });
      setTimeout(() => setXPEvent(null), 2200);
    }

    // Auto-advance after 1500ms
    setTimeout(() => pickQuestion(mode), 1500);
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
        {[{ id:'words', label:'Mots (8)' }, { id:'alphabet', label:'Alphabet' }].map(m => (
          <button key={m.id} onClick={() => setMode(m.id)}
            style={{ padding: '8px 18px', borderRadius: '20px', border: mode===m.id?'1px solid var(--accent,#00f0ff)':'1px solid rgba(255,255,255,0.1)', background: mode===m.id?'rgba(0,240,255,0.1)':'transparent', color: mode===m.id?'var(--accent,#00f0ff)':'var(--text-muted)', cursor: 'pointer', fontSize: '13px', fontWeight: 600, transition: 'all 0.2s' }}>
            {m.label}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--text-muted)', alignSelf: 'center' }}>
          Score : <strong style={{ color: 'var(--text)' }}>{sessionScore.correct}/{sessionScore.total}</strong>
        </div>
      </div>

      {/* Sign display */}
      <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', padding: '24px', marginBottom: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', minHeight: '280px', justifyContent: 'center' }}>
        {hasVideo ? (
          <>
            <video ref={videoRef} src={WORD_VIDEOS[currentSign]} autoPlay loop muted playsInline
              style={{ maxHeight: '220px', maxWidth: '100%', borderRadius: '12px', objectFit: 'contain' }} />
            <button onClick={handleReplay} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px', transition: 'all 0.2s' }}>
              <Play size={12} /> {isReplaying ? 'En cours...' : 'Rejouer'}
            </button>
          </>
        ) : (
          <canvas ref={canvasRef} width={200} height={200}
            style={{ borderRadius: '12px', background: 'rgba(255,255,255,0.03)' }} />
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
            else if (opt === choices.find(c => c !== currentSign && c === opt)) { borderColor = 'rgba(255,77,109,0.5)'; bg = 'rgba(255,77,109,0.1)'; textColor = '#ff4d6d'; }
          }
          return (
            <button key={opt} onClick={() => handleAnswer(opt)} disabled={revealed}
              style={{ padding: '14px 10px', borderRadius: '12px', border: `1px solid ${borderColor}`, background: bg, color: textColor, cursor: revealed?'default':'pointer', fontSize: '14px', fontWeight: 600, textAlign: 'center', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '18px' }}>{opt.replace('_',' ')}</span>
              {revealed && opt === currentSign && <CheckCircle2 size={16} color="#10e599" />}
            </button>
          );
        })}
      </div>

      {/* Feedback */}
      {revealed && (
        <div style={{ textAlign: 'center', padding: '12px', borderRadius: '12px', background: isCorrect?'rgba(16,229,153,0.1)':'rgba(255,77,109,0.1)', border: `1px solid ${isCorrect?'rgba(16,229,153,0.3)':'rgba(255,77,109,0.3)'}`, marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          {isCorrect
            ? <><CheckCircle2 size={18} color="#10e599" /> <span style={{ color: '#10e599', fontWeight: 600 }}>Correct ! +5 XP</span></>
            : <><XCircle size={18} color="#ff4d6d" /> <span style={{ color: '#ff4d6d', fontWeight: 600 }}>C'était : {currentSign?.replace('_',' ')}</span></>
          }
        </div>
      )}

      {/* Skip button */}
      <div style={{ textAlign: 'center' }}>
        <button onClick={() => pickQuestion(mode)} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px' }}>
          <RefreshCw size={12} /> Passer
        </button>
      </div>

      <XPToast xpEvent={xpEvent} />
    </div>
  );
}
