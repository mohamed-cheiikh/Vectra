import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar.jsx';
import CustomCursor from './components/CustomCursor.jsx';
import PracticeView from './components/PracticeView.jsx';
import StudyView from './components/StudyView.jsx';
import QuizView from './components/QuizView.jsx';
import CollectorView from './components/CollectorView.jsx';
import ComponentCanvas from './components/ComponentCanvas.jsx';
import { ShieldCheck, Cpu, Sparkles, Terminal } from 'lucide-react';

export default function App() {
  const [currentMode, setCurrentMode] = useState('practice');
  const [selectedSign, setSelectedSign] = useState('A');
  const [canonicalPoses, setCanonicalPoses] = useState({});

  // Charger les poses canoniques de référence pour le quiz et les aperçus
  useEffect(() => {
    fetch('./models/canonical_hands.json')
      .then(res => res.json())
      .then(data => setCanonicalPoses(data))
      .catch(err => console.warn('[App] canonical_hands.json non chargé:', err));
  }, []);

  // Transition vers la pratique d'un signe spécifique depuis le mode Étude ou Quiz
  const handleSelectPracticeSign = (sign) => {
    setSelectedSign(sign);
    setCurrentMode('practice');
  };

  return (
    <div className="app-shell" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--color-bg)', color: 'var(--text-main)', position: 'relative' }}>
      
      {/* Curseur Personnalisé Magnétique Fluide (Lerp 60fps) */}
      <CustomCursor />

      {/* Barre de Navigation Supérieure Flottante */}
      <Navbar currentMode={currentMode} onSelectMode={setCurrentMode} />

      {/* Conteneur Principal de Vue */}
      <main style={{ flex: 1, paddingTop: '100px', paddingBottom: '60px', width: '100%' }}>
        {currentMode === 'practice' && (
          <PracticeView 
            initialSign={selectedSign}
            onSignChange={setSelectedSign}
            onNavigateToStudy={(s) => {
              setSelectedSign(s);
              setCurrentMode('study');
            }}
          />
        )}

        {currentMode === 'study' && (
          <StudyView 
            initialSign={selectedSign}
            onSelectPracticeSign={handleSelectPracticeSign}
          />
        )}

        {currentMode === 'quiz' && (
          <QuizView 
            canonicalPoses={canonicalPoses}
            onSelectPracticeSign={handleSelectPracticeSign}
          />
        )}

        {currentMode === 'collector' && (
          <CollectorView />
        )}

        {currentMode === 'canvas' && (
          <ComponentCanvas />
        )}
      </main>

      {/* Pied de Page Spatial & Indicateurs Qualité */}
      <footer style={{ 
        borderTop: '1px solid rgba(255, 255, 255, 0.06)', 
        background: 'rgba(6, 8, 15, 0.95)', 
        backdropFilter: 'blur(16px)', 
        padding: '20px 24px', 
        fontSize: '12px', 
        color: 'var(--text-muted)',
        marginTop: 'auto'
      }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, color: '#ffffff' }}>SignCoach MR</span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={14} color="#10b981" />
              Accessibilité Visuelle (Symboles Géométriques + Contrastes Élevés)
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Cpu size={14} color="#38bdf8" />
              Inférence Locale Hybride On-Device (0 Téléversement)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span>Three.js WebGL • MediaPipe Vision • React 19</span>
            <span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.05)', fontFamily: 'monospace', fontSize: '11px' }}>
              v2.4.0 High-End Release
            </span>
          </div>

        </div>
      </footer>

    </div>
  );
}
