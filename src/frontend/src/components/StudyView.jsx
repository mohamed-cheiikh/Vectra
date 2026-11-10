import React, { useState, useEffect, useRef } from 'react';
import { StudyHand3DViewer } from '../three/study_hand_3d.js';
import {
  STATIC_ALPHABET,
  PRACTICE_WORDS,
  WORD_HANDSHAPES,
  WORD_VIDEOS,
  DESCRIPTIONS,
  FINGER_SYMBOLS
} from '../data/constants.js';
import { SIGN_SPECIFICATIONS } from '../recognition/sign_specifications.js';
import { SRS } from '../engine/srs.js';
import { 
  BookOpen, 
  Eye, 
  RotateCw, 
  Video, 
  Sparkles, 
  Compass, 
  Target, 
  ChevronRight, 
  Play, 
  Pause,
  Layers,
  Info
} from 'lucide-react';

export default function StudyView({ onSelectPracticeSign, initialSign = 'A' }) {
  const [category, setCategory] = useState('alphabet'); // 'alphabet' | 'words'
  const [selectedSign, setSelectedSign] = useState(initialSign);
  const [catalog, setCatalog] = useState({});
  const [viewAngle, setViewAngle] = useState('front');
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [isPlayingVideo, setIsPlayingVideo] = useState(true);
  const [is3DLoaded, setIs3DLoaded] = useState(false);
  const dueSet = new Set(SRS.getToReview());

  const canvas3DRef = useRef(null);
  const viewer3DRef = useRef(null);
  const videoRef = useRef(null);

  // Charger le catalogue pédagogique complet
  useEffect(() => {
    fetch('./data/signs_catalog.json')
      .then(res => res.json())
      .then(data => setCatalog(data))
      .catch(err => console.warn('[StudyView] Catalogue JSON non disponible:', err));
  }, []);

  const isWord = category === 'words' || PRACTICE_WORDS.includes(selectedSign);
  const videoUrl = WORD_VIDEOS[selectedSign] || WORD_VIDEOS[selectedSign.replace('_', '-')];
  const handshapeKey = WORD_HANDSHAPES[selectedSign] || selectedSign;
  const currentSignData = catalog[selectedSign] || catalog[selectedSign.replace('_', '-')] || {};
  const signSpec = SIGN_SPECIFICATIONS[selectedSign] || null;

  // Initialisation et cycle de vie Three.js — init once, update pose on sign change
  useEffect(() => {
    if (!canvas3DRef.current) return;
    if (!viewer3DRef.current) {
      const viewer = new StudyHand3DViewer(canvas3DRef.current);
      viewer3DRef.current = viewer;
      viewer.init().then(() => {
        setIs3DLoaded(true);
        if (!isWord) viewer.setLetterPose(handshapeKey);
      });
    } else if (!isWord) {
      viewer3DRef.current.setLetterPose(handshapeKey);
    }
    return () => {};
  }, [isWord, selectedSign, handshapeKey]);

  useEffect(() => {
    return () => {
      viewer3DRef.current?.dispose();
      viewer3DRef.current = null;
    };
  }, []);

  // Changement d'angle de caméra 3D
  const handleAngleChange = (angle) => {
    setViewAngle(angle);
    if (viewer3DRef.current) {
      viewer3DRef.current.setViewAngle(angle);
    }
  };

  // Contrôleur de vitesse vidéo
  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const toggleVideoPlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPlayingVideo(true);
      } else {
        videoRef.current.pause();
        setIsPlayingVideo(false);
      }
    }
  };

  const handleSelectSign = (sign) => {
    setSelectedSign(sign);
    if (viewer3DRef.current && !isWord) {
      viewer3DRef.current.setLetterPose(WORD_HANDSHAPES[sign] || sign);
    }
  };

  // ArrowLeft/Right navigate between signs, Space toggles video play
  useEffect(() => {
    const onKey = (e) => {
      const signs = category === 'alphabet' ? STATIC_ALPHABET : PRACTICE_WORDS;
      if (e.key === 'ArrowRight') {
        const idx = signs.indexOf(selectedSign);
        if (idx !== -1) handleSelectSign(signs[(idx + 1) % signs.length]);
      } else if (e.key === 'ArrowLeft') {
        const idx = signs.indexOf(selectedSign);
        if (idx !== -1) handleSelectSign(signs[(idx - 1 + signs.length) % signs.length]);
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        toggleVideoPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedSign, category]);

  return (
    <div className="study-container" style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%', maxWidth: '1440px', margin: '0 auto', padding: '0 16px' }}>
      
      {/* Barre supérieure : Sélecteur de Catégorie & Titre */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '9999px', fontSize: '12px', color: 'var(--color-primary-light)', fontWeight: 600, marginBottom: '8px' }}>
            <BookOpen size={14} />
            <span>Encyclopédie Visuelle & Anatomique ASL</span>
          </div>
          <h2 style={{ fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
            Explorer les Signes en 3D & Vidéo
          </h2>
        </div>

        {/* Boutons Catégorie */}
        <div style={{ display: 'flex', background: 'rgba(255, 255, 255, 0.04)', padding: '4px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <button
            onClick={() => { setCategory('alphabet'); setSelectedSign('A'); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 18px',
              borderRadius: '8px',
              border: 'none',
              background: category === 'alphabet' ? 'var(--color-primary)' : 'transparent',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
              transition: 'background 0.2s ease'
            }}
          >
            <Compass size={16} />
            Alphabet Dactylologique (3D)
          </button>
          <button
            onClick={() => { setCategory('words'); setSelectedSign('HELLO'); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 18px',
              borderRadius: '8px',
              border: 'none',
              background: category === 'words' ? 'var(--color-primary)' : 'transparent',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
              transition: 'background 0.2s ease'
            }}
          >
            <Video size={16} />
            Vocabulaire Courant (Vidéos)
          </button>
        </div>
      </div>

      {/* Carrousel horizontal fluide de sélection des signes */}
      <div 
        style={{ 
          display: 'flex', 
          gap: '10px', 
          overflowX: 'auto', 
          padding: '12px 4px', 
          scrollbarWidth: 'thin',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)'
        }}
      >
        {(category === 'alphabet' ? STATIC_ALPHABET : PRACTICE_WORDS).map(item => {
          const isSelected = item === selectedSign;
          const isDue = dueSet.has(item);
          return (
            <button
              key={item}
              onClick={() => handleSelectSign(item)}
              title={isDue ? `${item.replace(/_/g, ' ')} — révision SRS disponible` : undefined}
              style={{
                padding: '10px 18px',
                borderRadius: '12px',
                border: isSelected ? '1px solid var(--color-primary)' : isDue ? '1px solid rgba(0,240,255,0.35)' : '1px solid rgba(255, 255, 255, 0.08)',
                background: isSelected ? 'rgba(14, 165, 233, 0.18)' : isDue ? 'rgba(0,240,255,0.06)' : 'rgba(255, 255, 255, 0.03)',
                color: isSelected ? '#ffffff' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '15px',
                cursor: 'pointer',
                flexShrink: 0,
                boxShadow: isSelected ? '0 0 16px rgba(14, 165, 233, 0.3)' : 'none',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                position: 'relative',
              }}
            >
              {item.replace('_', ' ')}
              {isDue && !isSelected && (
                <span style={{ position: 'absolute', top: '4px', right: '4px', width: '6px', height: '6px', borderRadius: '50%', background: '#00f0ff', display: 'block' }} />
              )}
            </button>
          );
        })}
      </div>

      {/* Keyboard shortcut hint */}
      <div style={{ fontSize: '11px', color: 'var(--text-ghost, rgba(255,255,255,0.3))', textAlign: 'right', marginTop: '-16px' }}>
        <kbd style={{ padding: '1px 5px', borderRadius: '4px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>←</kbd> <kbd style={{ padding: '1px 5px', borderRadius: '4px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>→</kbd> signe précédent/suivant
        {isWord && <> · <kbd style={{ padding: '1px 5px', borderRadius: '4px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>Espace</kbd> lecture vidéo</>}
      </div>

      {/* Grille principale : Visionneuse (Gauche) + Fiche Pédagogique (Droite) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px', alignItems: 'stretch' }}>
        
        {/* Colonne Gauche : Visualiseur 3D ou Démonstrateur Vidéo */}
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          background: 'var(--surface-card)', 
          border: '1px solid var(--border-subtle)', 
          borderRadius: 'var(--radius-xl)', 
          padding: '24px',
          backdropFilter: 'blur(20px)',
          minHeight: '480px',
          position: 'relative'
        }}>
          {/* En-tête du Visualiseur */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <span style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '6px', 
              padding: '6px 14px', 
              borderRadius: '9999px', 
              fontSize: '12px', 
              fontWeight: 700,
              background: isWord ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.15)',
              color: isWord ? '#34d399' : '#38bdf8',
              border: `1px solid ${isWord ? 'rgba(16, 185, 129, 0.3)' : 'rgba(56, 189, 248, 0.3)'}`
            }}>
              {isWord ? <Video size={14} /> : <Layers size={14} />}
              {isWord ? `Démonstrateur Officiel : ${selectedSign.replace('_', ' ')}` : `Modèle 3D PBR Scan : ${selectedSign}`}
            </span>

            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {isWord ? 'Vidéo SignSchool / WLASL' : (is3DLoaded ? 'WebGL 60 FPS' : 'Chargement 3D...')}
            </span>
          </div>

          {/* Zone de Contenu Visuel */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', borderRadius: '16px', overflow: 'hidden', background: '#030509', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
            
            {/* Si c'est un mot avec vidéo */}
            {isWord && videoUrl ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
                <video
                  ref={videoRef}
                  src={videoUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />

                {/* Contrôles Vidéo flottants */}
                <div style={{ position: 'absolute', bottom: '16px', left: '16px', right: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(6, 8, 15, 0.85)', backdropFilter: 'blur(12px)', padding: '8px 16px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                  <button
                    onClick={toggleVideoPlay}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
                  >
                    {isPlayingVideo ? <Pause size={16} /> : <Play size={16} />}
                    {isPlayingVideo ? 'Pause' : 'Lecture'}
                  </button>

                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      onClick={() => handleSpeedChange(0.75)}
                      style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: playbackSpeed === 0.75 ? 'var(--color-primary)' : 'rgba(255, 255, 255, 0.08)', color: '#fff', fontSize: '12px', cursor: 'pointer' }}
                    >
                      0.75x
                    </button>
                    <button
                      onClick={() => handleSpeedChange(1.0)}
                      style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: playbackSpeed === 1.0 ? 'var(--color-primary)' : 'rgba(255, 255, 255, 0.08)', color: '#fff', fontSize: '12px', cursor: 'pointer' }}
                    >
                      1.0x
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Si c'est l'alphabet -> Modèle 3D PBR interactif */
              <div style={{ width: '100%', height: '100%', minHeight: '340px', position: 'relative' }}>
                <canvas 
                  ref={canvas3DRef} 
                  style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' }}
                  aria-label={`Visualiseur 3D interactif pour le signe ${selectedSign}`}
                />
                
                {/* Indication interactive */}
                <div style={{ position: 'absolute', bottom: '12px', left: '12px', right: '12px', textAlign: 'center', pointerEvents: 'none' }}>
                  <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.6)', background: 'rgba(0, 0, 0, 0.6)', padding: '4px 10px', borderRadius: '9999px', backdropFilter: 'blur(8px)' }}>
                    Faites glisser à la souris ou au doigt pour pivoter à 360°
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Boutons d'angles de caméra pour la 3D */}
          {!isWord && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '16px' }}>
              <button
                onClick={() => handleAngleChange('front')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: viewAngle === 'front' ? '1px solid var(--color-primary)' : '1px solid rgba(255, 255, 255, 0.1)',
                  background: viewAngle === 'front' ? 'rgba(14, 165, 233, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Face
              </button>
              <button
                onClick={() => handleAngleChange('side')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: viewAngle === 'side' ? '1px solid var(--color-primary)' : '1px solid rgba(255, 255, 255, 0.1)',
                  background: viewAngle === 'side' ? 'rgba(14, 165, 233, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Profil
              </button>
              <button
                onClick={() => handleAngleChange('top')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: viewAngle === 'top' ? '1px solid var(--color-primary)' : '1px solid rgba(255, 255, 255, 0.1)',
                  background: viewAngle === 'top' ? 'rgba(14, 165, 233, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Dessus
              </button>
              <button
                onClick={() => handleAngleChange('front')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  background: 'rgba(255, 255, 255, 0.03)',
                  color: '#94a3b8',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <RotateCw size={12} />
                Recentrer
              </button>
            </div>
          )}
        </div>

        {/* Colonne Droite : Fiche Pédagogique Détaillée */}
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '20px', 
          background: 'var(--surface-card)', 
          border: '1px solid var(--border-subtle)', 
          borderRadius: 'var(--radius-xl)', 
          padding: '28px',
          backdropFilter: 'blur(20px)'
        }}>
          {/* En-tête du Signe */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '13px', color: 'var(--color-primary-light)', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Fiche Phonologique & Linguistique
              </span>
              <h3 style={{ fontSize: '2.4rem', fontWeight: 900, margin: '4px 0 0', color: '#ffffff', letterSpacing: '-0.02em' }}>
                {selectedSign.replace('_', ' ')}
              </h3>
            </div>

            <button
              onClick={() => onSelectPracticeSign && onSelectPracticeSign(selectedSign)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 20px',
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                border: 'none',
                borderRadius: '12px',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
                boxShadow: '0 4px 16px rgba(14, 165, 233, 0.35)',
                transition: 'transform 0.15s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <Target size={18} />
              S'entraîner à ce signe
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Description Explicative */}
          <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, color: '#e2e8f0' }}>
              {currentSignData?.handshape?.description || DESCRIPTIONS[selectedSign] || "Exécutez ce signe face à la caméra en vérifiant l'alignement des phalanges."}
            </p>
          </div>

          {/* Grille des 4 Paramètres de Stokoe (Linguistique ASL) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <div style={{ padding: '14px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>1. Configuration (DEZ)</span>
              <p style={{ margin: '4px 0 0', fontSize: '14px', fontWeight: 600, color: '#38bdf8' }}>
                {currentSignData?.handshape?.type || (isWord ? `Main '${handshapeKey}'` : 'Pose Dactylologique')}
              </p>
            </div>

            <div style={{ padding: '14px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>2. Orientation (ORI)</span>
              <p style={{ margin: '4px 0 0', fontSize: '14px', fontWeight: 600, color: '#38bdf8' }}>
                {currentSignData?.orientation || 'Paume vers l\'interlocuteur'}
              </p>
            </div>

            <div style={{ padding: '14px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>3. Emplacement (TAB)</span>
              <p style={{ margin: '4px 0 0', fontSize: '14px', fontWeight: 600, color: '#38bdf8' }}>
                {currentSignData?.location || 'Espace neutre devant le torse'}
              </p>
            </div>

            <div style={{ padding: '14px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>4. Mouvement (SIG)</span>
              <p style={{ margin: '4px 0 0', fontSize: '14px', fontWeight: 600, color: '#38bdf8' }}>
                {currentSignData?.movement || 'Pose statique tenue'}
              </p>
            </div>
          </div>

          {/* Conseils du Tuteur Spécialisé */}
          <div>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, margin: '0 0 10px', color: '#cbd5e1' }}>
              <Sparkles size={16} color="var(--color-primary-light)" />
              Recommandations Ergonomiques & Lisibilité
            </h4>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#94a3b8' }}>
              {signSpec?.tutorTips
                ? Object.entries(signSpec.tutorTips).map(([key, tip]) => {
                    const labels = { handshape: 'Forme de main', location: 'Emplacement', movement: 'Mouvement', orientation: 'Orientation', contrast: 'Attention', success: 'Bravo' };
                    return (
                      <li key={key} style={{ lineHeight: 1.5 }}>
                        <span style={{ fontWeight: 700, color: '#cbd5e1' }}>{labels[key] || key} : </span>{tip}
                      </li>
                    );
                  })
                : (currentSignData?.tutor_tips || [
                    "Gardez le poignet souple sans casser l'axe avant-bras / main.",
                    "Détendez vos épaules et gardez le coude stable à 45°.",
                    "Vérifiez la lisibilité des phalanges pour votre interlocuteur."
                  ]).map((tip, idx) => (
                    <li key={idx} style={{ lineHeight: 1.5 }}>{tip}</li>
                  ))
              }
            </ul>
          </div>

          {/* Rappel non-manuel */}
          {currentSignData?.non_manual_reminder && (
            <div style={{ padding: '12px 14px', background: 'rgba(167,139,250,0.08)', borderRadius: '12px', border: '1px solid rgba(167,139,250,0.25)' }}>
              <span style={{ fontSize: '11px', color: '#a78bfa', fontWeight: 700, textTransform: 'uppercase' }}>Expression / Bouche</span>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#c4b5fd', lineHeight: 1.5 }}>{currentSignData.non_manual_reminder}</p>
            </div>
          )}

          {/* Erreurs fréquentes */}
          {currentSignData?.common_mistakes?.length > 0 && (
            <div>
              <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, margin: '0 0 10px', color: '#fbbf24' }}>
                ⚠️ Erreurs fréquentes à éviter
              </h4>
              <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#fde68a' }}>
                {currentSignData.common_mistakes.map((m, i) => (
                  <li key={i} style={{ lineHeight: 1.5 }}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Source de validation scientifique */}
          <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>Source : {signSpec?.sources || currentSignData?.validation?.source || 'WLASL / SignSchool / FSP 3D Scan'}</span>
            <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
              ✓ Validé Référentiel ASL
            </span>
          </div>

        </div>

      </div>

    </div>
  );
}
