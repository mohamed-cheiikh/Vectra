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
import { ShieldCheck, Cpu } from 'lucide-react';
import { safeGet, safeSet } from './utils/storage.js';

export default function App() {
  const [currentMode, setCurrentMode] = useState('practice');
  const [selectedSign, setSelectedSign] = useState('A');
  const [canonicalPoses, setCanonicalPoses] = useState({});
  const [onboarded, setOnboarded] = useState(() => !!safeGet('signcoach_onboarded'));

  useEffect(() => {
    fetch('./models/canonical_hands.json')
      .then(res => res.json())
      .then(data => setCanonicalPoses(data))
      .catch(err => console.warn('[App] canonical_hands.json non chargé:', err));
  }, []);

  const handleSelectPracticeSign = (sign) => {
    setSelectedSign(sign);
    setCurrentMode('practice');
  };

  const isStudioMode = currentMode === 'practice';

  return (
    <div className={`app-shell ${isStudioMode ? 'app-shell-studio' : ''}`}>

      {!onboarded && (
        <OnboardingModal onDone={() => {
          safeSet('signcoach_onboarded', '1');
          setOnboarded(true);
        }} />
      )}

      <Navbar currentMode={currentMode} onSelectMode={setCurrentMode} />

      <main className={`app-main ${isStudioMode ? 'app-main-studio' : ''}`}>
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

      <footer className="app-footer">
        <div className="app-footer-inner">
          <div className="app-footer-left">
            <span className="app-footer-brand">Vectra</span>
            <span className="app-footer-sep">•</span>
            <span className="app-footer-item">
              <ShieldCheck size={12} color="var(--success)" />
              Accessibilité WCAG AA
            </span>
            <span className="app-footer-sep hide-sm">•</span>
            <span className="app-footer-item hide-sm">
              <Cpu size={12} color="var(--accent)" />
              Inférence Locale On-Device
            </span>
          </div>
          <div className="app-footer-right">
            <span className="hide-sm">MediaPipe • Three.js • React 19</span>
            <span className="app-footer-ver">v3.6.0</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
