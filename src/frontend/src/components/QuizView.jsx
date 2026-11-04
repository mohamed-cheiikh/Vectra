import React, { useState, useEffect, useRef } from 'react';
import { STATIC_ALPHABET, PRACTICE_WORDS, DESCRIPTIONS } from '../data/constants.js';
import { SRS } from '../engine/srs.js';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import { 
  Award, 
  HelpCircle, 
  CheckCircle2, 
  XCircle, 
  ArrowRight, 
  RotateCcw, 
  Sparkles,
  Target
} from 'lucide-react';

/**
 * Dessin invariant des 21 repères d'articulation de la main sur un canvas 2D
 */
function drawHandPose(canvas, coords) {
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

  const scale = Math.min(w, h) * 0.38;
  const cx = w / 2;
  const cy = h * 0.65;

  const pts = [];
  for (let i = 0; i < 21; i++) {
    const px = cx + coords[i * 2] * scale;
    const py = cy + coords[i * 2 + 1] * scale;
    pts.push({ x: px, y: py });
  }

  // Liens des os (Bleu ciel lumineux)
  ctx.lineWidth = Math.max(3, Math.round(w / 60));
  ctx.strokeStyle = '#38bdf8';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [i, j] of HAND_CONNECTIONS) {
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[j].x, pts[j].y);
    ctx.stroke();
  }

  // Articulations (Pouce vert émeraude, reste cyan)
  const radius = Math.max(3, Math.round(w / 45));
  for (let i = 0; i < 21; i++) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, i === 0 ? radius * 1.3 : radius, 0, 2 * Math.PI);
    ctx.fillStyle = i <= 4 ? '#10b981' : '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export default function QuizView({ canonicalPoses = {}, onSelectPracticeSign }) {
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [masteredSigns, setMasteredSigns] = useState([]);
  const [reviewSigns, setReviewSigns] = useState([]);
  const [dueCount, setDueCount] = useState(0);

  const canvasRef = useRef(null);

  // Initialiser une nouvelle session de 5 questions — SRS-driven
  const startNewQuiz = () => {
    const pool = [...STATIC_ALPHABET];
    const dueList = SRS.getToReview().filter(id => STATIC_ALPHABET.includes(id));
    setDueCount(dueList.length);

    // Prioritize due signs, fill with random if needed
    const prioritized = [...dueList];
    const remaining = pool.filter(id => !dueList.includes(id)).sort(() => 0.5 - Math.random());
    const targets = [...prioritized, ...remaining].slice(0, 5);

    const generated = targets.map(targetId => {
      const distractors = pool.filter(l => l !== targetId).sort(() => 0.5 - Math.random()).slice(0, 3);
      const options = [targetId, ...distractors].sort(() => 0.5 - Math.random());
      return { targetId, options, correctId: targetId };
    });

    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setIsFinished(false);
    setMasteredSigns([]);
    setReviewSigns([]);
  };

  useEffect(() => {
    startNewQuiz();
  }, []);

  const currentQ = questions[currentIndex];

  // Dessin sur canvas à chaque changement de question
  useEffect(() => {
    if (currentQ && canvasRef.current && canonicalPoses[currentQ.targetId]) {
      drawHandPose(canvasRef.current, canonicalPoses[currentQ.targetId]);
    }
  }, [currentQ, canonicalPoses]);

  const handleSelectOption = (opt) => {
    if (selectedOption !== null || !currentQ) return;
    setSelectedOption(opt);

    const isCorrect = opt === currentQ.correctId;
    const srsScore = isCorrect ? 1.0 : 0.2;
    SRS.recordResult(currentQ.targetId, srsScore);
    Progress.update(currentQ.targetId, {
      status: isCorrect ? 'validated' : 'searching',
      score: srsScore,
      checks: [],
    });
    if (isCorrect) {
      Gamification.addXP(5, 'practice');
      setScore(prev => prev + 1);
      setMasteredSigns(prev => [...prev, currentQ.targetId]);
    } else {
      setReviewSigns(prev => [...prev, currentQ.targetId]);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
    } else {
      setIsFinished(true);
    }
  };

  const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  return (
    <div className="quiz-container" style={{ width: '100%', maxWidth: '840px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px', padding: '0 16px' }}>
      
      {/* En-tête du Quiz */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '9999px', fontSize: '12px', color: '#fbbf24', fontWeight: 600, marginBottom: '6px' }}>
            <Award size={14} />
            <span>Évaluation Interactive & Répétition Espacée</span>
          </div>
          <h2 style={{ fontSize: 'clamp(1.4rem, 2.5vw, 2rem)', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            Quiz Dactylologie ASL
            {dueCount > 0 && (
              <span style={{ padding: '2px 10px', borderRadius: '20px', background: 'rgba(0,240,255,0.15)', color: 'var(--accent, #00f0ff)', fontSize: '13px', fontWeight: 600 }}>
                {dueCount} à réviser (SRS)
              </span>
            )}
          </h2>
        </div>

        {!isFinished && questions.length > 0 && (
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span style={{ padding: '6px 14px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', fontSize: '13px', fontWeight: 700, color: '#38bdf8' }}>
              Question {currentIndex + 1} / {questions.length}
            </span>
            <span style={{ padding: '6px 14px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '13px', fontWeight: 700, color: '#34d399' }}>
              Score : {score} / {questions.length}
            </span>
          </div>
        )}
      </div>

      {/* Vue Question ou Vue Résumé Final */}
      {!isFinished && currentQ ? (
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          background: 'var(--surface-card)', 
          border: '1px solid var(--border-subtle)', 
          borderRadius: 'var(--radius-xl)', 
          padding: '32px 24px',
          backdropFilter: 'blur(20px)',
          gap: '24px'
        }}>
          
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, textAlign: 'center', margin: 0, color: '#f8fafc' }}>
            Quelle lettre dactylologique correspond à cette pose de main ?
          </h3>

          {/* Zone Aperçu de la Pose */}
          <div style={{ 
            width: '200px', 
            height: '200px', 
            borderRadius: '20px', 
            background: '#030509', 
            border: '1px solid rgba(56, 189, 248, 0.25)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5), inset 0 0 20px rgba(56, 189, 248, 0.05)'
          }}>
            <canvas 
              ref={canvasRef} 
              width="200" 
              height="200" 
              style={{ width: '100%', height: '100%' }}
              aria-label="Aperçu géométrique de la pose de la main"
            />
          </div>

          {/* Grille des 4 Choix */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px', width: '100%', maxWidth: '540px' }}>
            {currentQ.options.map(opt => {
              const isSelected = selectedOption === opt;
              const isCorrectAnswer = opt === currentQ.correctId;
              const hasAnswered = selectedOption !== null;

              let btnBg = 'rgba(255, 255, 255, 0.03)';
              let btnBorder = '1px solid rgba(255, 255, 255, 0.08)';
              let textColor = '#ffffff';

              if (hasAnswered) {
                if (isCorrectAnswer) {
                  btnBg = 'rgba(16, 185, 129, 0.2)';
                  btnBorder = '2px solid #10b981';
                  textColor = '#34d399';
                } else if (isSelected && !isCorrectAnswer) {
                  btnBg = 'rgba(239, 68, 68, 0.2)';
                  btnBorder = '2px solid #ef4444';
                  textColor = '#f87171';
                }
              }

              return (
                <button
                  key={opt}
                  onClick={() => handleSelectOption(opt)}
                  disabled={hasAnswered}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    borderRadius: '14px',
                    background: btnBg,
                    border: btnBorder,
                    color: textColor,
                    cursor: hasAnswered ? 'default' : 'pointer',
                    fontSize: '18px',
                    fontWeight: 700,
                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    boxShadow: isSelected ? '0 4px 12px rgba(0,0,0,0.3)' : 'none'
                  }}
                >
                  <span style={{ fontSize: '24px', fontWeight: 900 }}>{opt}</span>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
                    {DESCRIPTIONS[opt]?.split(',')[0] || `Lettre ${opt}`}
                  </span>
                  {hasAnswered && isCorrectAnswer && <CheckCircle2 size={20} color="#10b981" />}
                  {hasAnswered && isSelected && !isCorrectAnswer && <XCircle size={20} color="#ef4444" />}
                </button>
              );
            })}
          </div>

          {/* Rétroaction explicative & Bouton Suivant */}
          {selectedOption !== null && (
            <div style={{ width: '100%', maxWidth: '540px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ 
                padding: '14px 18px', 
                borderRadius: '12px', 
                background: selectedOption === currentQ.correctId ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                border: `1px solid ${selectedOption === currentQ.correctId ? '#10b981' : '#ef4444'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                {selectedOption === currentQ.correctId ? (
                  <CheckCircle2 size={22} color="#10b981" style={{ flexShrink: 0 }} />
                ) : (
                  <XCircle size={22} color="#ef4444" style={{ flexShrink: 0 }} />
                )}
                <div style={{ fontSize: '14px', color: '#f1f5f9', lineHeight: 1.5 }}>
                  <strong>{selectedOption === currentQ.correctId ? 'Excellent !' : 'Incorrect.'}</strong>{' '}
                  C'est la lettre <strong>{currentQ.correctId}</strong> : {DESCRIPTIONS[currentQ.correctId] || 'Pose dactylologique spécifique.'}
                </div>
              </div>

              <button
                onClick={handleNext}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '14px 24px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                  border: 'none',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '15px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 16px rgba(14, 165, 233, 0.35)',
                  transition: 'transform 0.15s ease'
                }}
              >
                <span>{currentIndex + 1 < questions.length ? 'Question Suivante' : 'Voir mon Bilan de Session'}</span>
                <ArrowRight size={18} />
              </button>
            </div>
          )}

        </div>
      ) : (
        /* Écran Bilan de Session Leitner */
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          background: 'var(--surface-card)', 
          border: '1px solid var(--border-subtle)', 
          borderRadius: 'var(--radius-xl)', 
          padding: '40px 24px',
          backdropFilter: 'blur(20px)',
          gap: '24px',
          textAlign: 'center'
        }}>
          
          {/* Cercle Score */}
          <div style={{ 
            width: '120px', 
            height: '120px', 
            borderRadius: '50%', 
            background: percentage >= 80 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.15)',
            border: `3px solid ${percentage >= 80 ? '#10b981' : '#38bdf8'}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 0 30px ${percentage >= 80 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(56, 189, 248, 0.3)'}`
          }}>
            <span style={{ fontSize: '32px', fontWeight: 900, color: '#ffffff' }}>{percentage}%</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Précision</span>
          </div>

          <div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '0 0 8px', color: '#ffffff' }}>
              {percentage === 100 ? 'Score Parfait ! Félicitations !' : percentage >= 80 ? 'Très Bonne Maîtrise !' : 'Bon Début d\'Entraînement !'}
            </h3>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '15px', maxWidth: '480px' }}>
              Vous avez correctement identifié {score} signes sur {questions.length}. Le système Leitner adapte vos futures sessions en conséquence.
            </p>
          </div>

          {/* Bilan Signes Maîtrisés vs À Réviser */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', width: '100%', maxWidth: '600px', textAlign: 'left' }}>
            <div style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <span style={{ fontSize: '12px', color: '#34d399', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={14} /> Signes Maîtrisés ({masteredSigns.length})
              </span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                {masteredSigns.length > 0 ? masteredSigns.map(s => (
                  <span key={s} style={{ padding: '4px 10px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.2)', border: '1px solid #10b981', color: '#34d399', fontWeight: 700, fontSize: '14px' }}>
                    {s}
                  </span>
                )) : <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Aucun sur cette session</span>}
              </div>
            </div>

            <div style={{ padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <span style={{ fontSize: '12px', color: '#fbbf24', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Target size={14} /> Signes à Réviser ({reviewSigns.length})
              </span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                {reviewSigns.length > 0 ? reviewSigns.map(s => (
                  <button 
                    key={s} 
                    onClick={() => onSelectPracticeSign && onSelectPracticeSign(s)}
                    style={{ padding: '4px 10px', borderRadius: '6px', background: 'rgba(245, 158, 11, 0.2)', border: '1px solid #f59e0b', color: '#fbbf24', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}
                    title="Pratiquer ce signe immédiatement"
                  >
                    {s} 🎯
                  </button>
                )) : <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Aucun, félicitations !</span>}
              </div>
            </div>
          </div>

          {/* Boutons d'Action finaux */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '8px' }}>
            <button
              onClick={startNewQuiz}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 24px',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={16} />
              Recommencer un Quiz
            </button>

            {reviewSigns.length > 0 && (
              <button
                onClick={() => onSelectPracticeSign && onSelectPracticeSign(reviewSigns[0])}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '12px 24px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                  border: 'none',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 16px rgba(14, 165, 233, 0.35)'
                }}
              >
                <Target size={16} />
                Pratiquer le signe '{reviewSigns[0]}'
              </button>
            )}
          </div>

        </div>
      )}

    </div>
  );
}
