import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar.jsx';
import PracticeView from './components/PracticeView.jsx';
import StudyView from './components/StudyView.jsx';
import QuizView from './components/QuizView.jsx';
import CollectorView from './components/CollectorView.jsx';
import ComponentCanvas from './components/ComponentCanvas.jsx';
import ListenView from './components/ListenView.jsx';
import MinimalPairsView from './components/MinimalPairsView.jsx';
import ProgressView from './components/ProgressView.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import OnboardingModal from './components/OnboardingModal.jsx';
import AboutView from './components/AboutView.jsx';
import { ShieldCheck, Cpu, Sparkles, Terminal } from 'lucide-react';

export default function App() {
  const [currentMode, setCurrentMode] = useState('practice');
  const [selectedSign, setSelectedSign] = useState('A');
  const [canonicalPoses, setCanonicalPoses] = useState({});
  const [onboarded, setOnboarded] = useState(() => !!localStorage.getItem('signcoach_onboarded'));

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
    <div className="app-shell" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--text)', position: 'relative' }}>

      {!onboarded && (
        <OnboardingModal onDone={() => {
          localStorage.setItem('signcoach_onboarded', '1');
          setOnboarded(true);
        }} />
      )}

      {/* Barre de Navigation Supérieure Flottante */}
      <Navbar currentMode={currentMode} onSelectMode={setCurrentMode} />

      {/* Conteneur Principal de Vue */}
      <main style={{ flex: 1, paddingTop: '100px', paddingBottom: '60px', width: '100%' }}>
        {currentMode === 'practice' && (
          <ErrorBoundary>
            <PracticeView
              initialSign={selectedSign}
              onSignChange={setSelectedSign}
              onNavigateToStudy={(s) => {
                setSelectedSign(s);
                setCurrentMode('study');
              }}
            />
          </ErrorBoundary>
        )}

        {currentMode === 'study' && (
          <ErrorBoundary>
            <StudyView
              initialSign={selectedSign}
              onSelectPracticeSign={handleSelectPracticeSign}
            />
          </ErrorBoundary>
        )}

        {currentMode === 'quiz' && (
          <ErrorBoundary>
            <QuizView
              canonicalPoses={canonicalPoses}
              onSelectPracticeSign={handleSelectPracticeSign}
            />
          </ErrorBoundary>
        )}

        {currentMode === 'listen' && (
          <ErrorBoundary>
            <ListenView onSelectPracticeSign={handleSelectPracticeSign} />
          </ErrorBoundary>
        )}

        {currentMode === 'pairs' && (
          <ErrorBoundary>
            <MinimalPairsView onSelectPracticeSign={handleSelectPracticeSign} />
          </ErrorBoundary>
        )}

        {currentMode === 'progress' && (
          <ErrorBoundary>
            <ProgressView onSelectPracticeSign={handleSelectPracticeSign} setActiveView={setCurrentMode} />
          </ErrorBoundary>
        )}

        {currentMode === 'collector' && (
          <ErrorBoundary>
            <CollectorView />
          </ErrorBoundary>
        )}

        {currentMode === 'about' && (
          <ErrorBoundary>
            <AboutView />
          </ErrorBoundary>
        )}

        {currentMode === 'canvas' && (
          <ErrorBoundary>
            <ComponentCanvas />
          </ErrorBoundary>
        )}
      </main>

      {/* Pied de Page */}
      <footer style={{
        borderTop: '1px solid rgba(255, 255, 255, 0.07)',
        background: 'rgba(10, 10, 11, 0.95)',
        backdropFilter: 'blur(8px)',
        padding: '16px 24px',
        fontSize: '12px',
        color: 'var(--text-muted)',
        marginTop: 'auto'
      }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, color: 'var(--text)' }}>SignCoach MR</span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={13} color="var(--success)" />
              Accessibilité Visuelle (Symboles Géométriques + Contrastes Élevés)
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Cpu size={13} color="var(--accent)" />
              Inférence Locale Hybride On-Device (0 Téléversement)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span>Three.js WebGL • MediaPipe Vision • React 19</span>
            <span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.05)', fontFamily: 'monospace', fontSize: '11px', border: '1px solid rgba(255,255,255,0.07)' }}>
              v3.4.0
            </span>
          </div>

        </div>
      </footer>

    </div>
  );
}
