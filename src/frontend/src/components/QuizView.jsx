import React, { useState, useEffect, useRef } from 'react';
import { STATIC_ALPHABET, PRACTICE_WORDS, DESCRIPTIONS, WORD_HANDSHAPES, WORD_VIDEOS } from '../data/constants.js';
import { SIGN_SPECIFICATIONS } from '../recognition/sign_specifications.js';
import { SRS } from '../engine/srs.js';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import { audio } from '../engine/audio.js';
import { StudyHand3DViewer } from '../three/study_hand_3d.js';
import XPToast from './XPToast.jsx';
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

function generateQuizQuestions(category) {
  const pool = category === 'vocabulary' ? [...PRACTICE_WORDS] : [...STATIC_ALPHABET];
  const dueList = SRS.getToReview().filter(id => pool.includes(id));
  const prioritized = [...dueList];
  const remaining = pool.filter(id => !dueList.includes(id)).sort(() => 0.5 - Math.random());
  const targets = [...prioritized, ...remaining].slice(0, 5);

  return targets.map(targetId => {
    const distractors = pool.filter(l => l !== targetId).sort(() => 0.5 - Math.random()).slice(0, 3);
    const options = [targetId, ...distractors].sort(() => 0.5 - Math.random());
    return { targetId, options, correctId: targetId };
  });
}

export default function QuizView({ canonicalPoses = {}, onSelectPracticeSign }) {
  const [quizCategory, setQuizCategory] = useState('alphabet'); // 'alphabet' | 'vocabulary'
  const [questions, setQuestions] = useState(() => generateQuizQuestions('alphabet'));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [masteredSigns, setMasteredSigns] = useState([]);
  const [reviewSigns, setReviewSigns] = useState([]);
  const [dueCount, setDueCount] = useState(() => {
    return SRS.getToReview().filter(id => STATIC_ALPHABET.includes(id)).length;
  });
  const [is3DLoaded, setIs3DLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [xpEvent, setXPEvent] = useState(null);

  const canvas3DRef = useRef(null);
  const viewer3DRef = useRef(null);
  const videoRef = useRef(null);

  const currentQ = questions[currentIndex];

  // Initialiser ou rattacher le visualiseur 3D dès que le canvas est monté
  useEffect(() => {
    if (!canvas3DRef.current) return;
    if (!viewer3DRef.current) {
      const viewer = new StudyHand3DViewer(canvas3DRef.current);
      viewer3DRef.current = viewer;
      viewer.init().then(() => {
        setIs3DLoaded(true);
        if (currentQ) {
          const handshapeKey = WORD_HANDSHAPES[currentQ.targetId] || currentQ.targetId;
          viewer.setLetterPose(handshapeKey);
        }
      });
    }
  }, [currentQ]);

  // Nettoyage au démontage du composant
  useEffect(() => {
    return () => {
      viewer3DRef.current?.dispose();
      viewer3DRef.current = null;
    };
  }, []);

  // Initialiser une nouvelle session de 5 questions — SRS-driven
  const startNewQuiz = (category = quizCategory) => {
    const pool = category === 'vocabulary' ? [...PRACTICE_WORDS] : [...STATIC_ALPHABET];
    const dueList = SRS.getToReview().filter(id => pool.includes(id));
    setDueCount(dueList.length);

    setQuestions(generateQuizQuestions(category));
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setIsFinished(false);
    setMasteredSigns([]);
    setReviewSigns([]);
    setVideoError(false);
  };

  // Mettre à jour la pose 3D et réinitialiser la vidéo à chaque nouvelle question
  useEffect(() => {
    setVideoError(false);
    if (!currentQ || !viewer3DRef.current) return;
    const handshapeKey = WORD_HANDSHAPES[currentQ.targetId] || currentQ.targetId;
    viewer3DRef.current.setLetterPose(handshapeKey);
  }, [currentQ, is3DLoaded]);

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
      Gamification.updateStreak();
      Gamification.recordValidationTime();
      window.dispatchEvent(new Event('signcoach-xp'));
      setXPEvent({ amount: 5, source: currentQ.targetId });
      setTimeout(() => setXPEvent(null), 2200);
      setScore(prev => prev + 1);
      setMasteredSigns(prev => [...prev, currentQ.targetId]);
      audio.playSuccess();
    } else {
      setReviewSigns(prev => [...prev, currentQ.targetId]);
      audio.playError();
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

  // Keyboard: 1-4 picks an option, Enter advances after selection
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' && selectedOption !== null) { handleNext(); return; }
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < 4 && currentQ && selectedOption === null) {
        const opt = currentQ.options[idx];
        if (opt) handleSelectOption(opt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedOption, currentIndex, questions.length, currentQ]);

  const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  const videoSrc = currentQ ? (WORD_VIDEOS[currentQ.targetId] || WORD_VIDEOS[currentQ.targetId.replace(/_/g, '-')]) : null;
  const hasVideo = quizCategory === 'vocabulary' && !!videoSrc && !videoError;

  return (
    <div className="quiz-container" style={{ width: '100%', maxWidth: '840px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px', padding: '0 16px' }}>

      {/* En-tête du Quiz */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '9999px', fontSize: '12px', color: '#fbbf24', fontWeight: 600, marginBottom: '6px' }}>
            <Award size={14} />
            <span>Évaluation Interactive & Répétition Espacée</span>
          </div>
          <h2 style={{ fontSize: 'clamp(1.4rem, 2.5vw, 2rem)', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {quizCategory === 'vocabulary' ? 'Quiz Vocabulaire ASL' : 'Quiz Dactylologie ASL'}
            {dueCount > 0 && (
              <span style={{ padding: '2px 10px', borderRadius: '20px', background: 'rgba(0,240,255,0.15)', color: 'var(--accent, #00f0ff)', fontSize: '13px', fontWeight: 600 }}>
                {dueCount} à réviser (SRS)
              </span>
            )}
          </h2>
        </div>
        {/* Category toggle */}
        <div style={{ display: 'flex', background: 'rgba(6, 8, 15, 0.7)', padding: '4px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
          {[{ id: 'alphabet', label: 'Alphabet A–Z' }, { id: 'vocabulary', label: `Vocabulaire (${PRACTICE_WORDS.length})` }].map(tab => (
            <button key={tab.id} onClick={() => { setQuizCategory(tab.id); startNewQuiz(tab.id); }}
              style={{ padding: '6px 14px', borderRadius: '7px', border: 'none', background: quizCategory === tab.id ? 'var(--primary, #00f0ff)' : 'transparent', color: quizCategory === tab.id ? '#040810' : 'var(--text-muted)', fontWeight: 700, fontSize: '12px', cursor: 'pointer', transition: 'all 0.2s ease' }}>
              {tab.label}
            </button>
          ))}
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

      {/* Vue Question — conservée dans le DOM pour préserver le contexte WebGL Three.js */}
      <div style={{
        display: !isFinished && currentQ ? 'flex' : 'none',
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
          {quizCategory === 'vocabulary'
            ? 'Quel signe de vocabulaire correspond à cette description ?'
            : 'Quelle lettre dactylologique correspond à cette pose de main ?'}
        </h3>
        {quizCategory === 'vocabulary' && currentQ && DESCRIPTIONS[currentQ.targetId] && (
          <div style={{ padding: '14px 20px', borderRadius: '12px', background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.25)', fontSize: '14px', color: '#e2e8f0', lineHeight: 1.6, maxWidth: '540px', textAlign: 'center', fontStyle: 'italic' }}>
            {DESCRIPTIONS[currentQ.targetId]}
          </div>
        )}

        {/* Zone Aperçu — Vidéo si disponible et fonctionnelle, sinon 3D */}
        <div style={{ position: 'relative', width: '240px', height: '240px' }}>
          {hasVideo && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 2, borderRadius: '20px', overflow: 'hidden', background: '#030509', border: '1px solid rgba(56,189,248,0.2)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
              <video
                ref={videoRef}
                key={currentQ.targetId}
                src={videoSrc}
                autoPlay
                loop
                muted
                playsInline
                onError={() => {
                  console.warn(`[QuizView] Échec chargement vidéo ${videoSrc}, repli vers 3D`);
                  setVideoError(true);
                }}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
          )}
          <div style={{
            position: 'absolute', inset: 0, zIndex: 1,
            borderRadius: '20px', background: '#030509',
            border: '1px solid rgba(56,189,248,0.2)',
            overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
            visibility: hasVideo ? 'hidden' : 'visible'
          }}>
            <canvas
              ref={canvas3DRef}
              style={{ width: '100%', height: '100%', display: 'block' }}
              aria-label="Pose 3D réaliste de la main"
            />
            {!is3DLoaded && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                Chargement 3D…
              </div>
            )}
            {quizCategory === 'vocabulary' && !hasVideo && currentQ && (
              <div style={{ position: 'absolute', bottom: '6px', left: '50%', transform: 'translateX(-50%)', fontSize: '10px', color: 'rgba(255,255,255,0.4)', whiteSpace: 'nowrap', pointerEvents: 'none' }}>
                forme : {WORD_HANDSHAPES[currentQ.targetId] || currentQ.targetId}
              </div>
            )}
            {quizCategory === 'alphabet' && (
              <div style={{ position: 'absolute', bottom: '6px', right: '8px', fontSize: '10px', color: 'rgba(255,255,255,0.3)', pointerEvents: 'none' }}>
                glisser pour tourner
              </div>
            )}
          </div>
        </div>

        {/* Grille des 4 Choix */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px', width: '100%', maxWidth: '540px' }}>
          {currentQ && currentQ.options.map(opt => {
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
                  padding: quizCategory === 'vocabulary' ? '12px 16px' : '16px 20px',
                  borderRadius: '14px',
                  background: btnBg,
                  border: btnBorder,
                  color: textColor,
                  cursor: hasAnswered ? 'default' : 'pointer',
                  fontSize: '18px',
                  fontWeight: 700,
                  transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  boxShadow: isSelected ? '0 4px 12px rgba(0,0,0,0.3)' : 'none',
                  gap: '10px'
                }}
              >
                <span style={{ fontSize: quizCategory === 'vocabulary' ? '15px' : '24px', fontWeight: 900 }}>{opt.replace(/_/g, ' ')}</span>
                {quizCategory === 'alphabet' && (
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
                    {DESCRIPTIONS[opt]?.split(',')[0] || `Lettre ${opt}`}
                  </span>
                )}
                {hasAnswered && isCorrectAnswer && <CheckCircle2 size={20} color="#10b981" style={{ flexShrink: 0 }} />}
                {hasAnswered && isSelected && !isCorrectAnswer && <XCircle size={20} color="#ef4444" style={{ flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>

        {/* Keyboard shortcut hint */}
        {selectedOption === null && (
          <div style={{ fontSize: '11px', color: 'var(--text-ghost, rgba(255,255,255,0.3))', textAlign: 'center' }}>
            Raccourcis clavier : touches <kbd style={{ padding: '1px 5px', borderRadius: '4px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>1</kbd>–<kbd style={{ padding: '1px 5px', borderRadius: '4px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>4</kbd> pour choisir
          </div>
        )}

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
                {quizCategory === 'vocabulary'
                  ? <>C'est le signe <strong>{currentQ.correctId.replace(/_/g, ' ')}</strong>{DESCRIPTIONS[currentQ.correctId] ? ` : ${DESCRIPTIONS[currentQ.correctId]}` : '.'}</>
                  : <>C'est la lettre <strong>{currentQ.correctId}</strong> : {DESCRIPTIONS[currentQ.correctId] || 'Pose dactylologique spécifique.'}</>
                }
                {selectedOption !== currentQ.correctId && quizCategory === 'vocabulary' && SIGN_SPECIFICATIONS[currentQ.correctId]?.tutorTips?.contrast && (
                  <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.3)', fontSize: '13px', color: '#fde68a' }}>
                    ⚠️ {SIGN_SPECIFICATIONS[currentQ.correctId].tutorTips.contrast}
                  </div>
                )}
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

      {/* Écran Bilan de Session Leitner */}
      {isFinished && (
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
              Vous avez correctement identifié {score} {quizCategory === 'vocabulary' ? 'mots' : 'signes'} sur {questions.length}. Le système SRS adapte vos futures sessions en conséquence.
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

      <XPToast xpEvent={xpEvent} />
    </div>
  );
}
