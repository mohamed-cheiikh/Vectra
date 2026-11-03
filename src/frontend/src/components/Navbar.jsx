import React from 'react';
import { Camera, Eye, Award, Database, LayoutGrid, Sparkles } from 'lucide-react';

export default function Navbar({ activeMode, currentMode, onSelectMode }) {
  const current = currentMode || activeMode;
  const tabs = [
    { id: 'practice', label: 'Pratiquer', icon: Camera },
    { id: 'study', label: 'Voir (3D)', icon: Eye },
    { id: 'quiz', label: 'Quiz', icon: Award },
    { id: 'collector', label: 'Collecteur', icon: Database },
    { id: 'canvas', label: 'Canvas', icon: LayoutGrid }
  ];

  return (
    <header className="app-header" role="banner">
      <div className="header-top">
        <div className="header-brand">
          <div className="brand-icon-wrapper" aria-hidden="true">
            <Sparkles size={20} color="var(--accent)" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1>SignCoach MR</h1>
              <span className="brand-badge">Spatial Portal</span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-ghost)', marginTop: '2px' }}>
              ASL Mixed Reality AI Tutor
            </p>
          </div>
        </div>

        <nav className="header-nav" role="navigation" aria-label="Modes de l'application">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = current === tab.id;
            return (
              <button
                key={tab.id}
                className={`nav-tab ${isActive ? 'active' : ''}`}
                onClick={() => onSelectMode(tab.id)}
                role="tab"
                aria-selected={isActive}
                aria-controls={`view-${tab.id}`}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <p className="header-desc">
        Tuteur d'American Sign Language (ASL) haute fidélité avec superposition 3D Three.js en temps réel et rétroaction adaptée au daltonisme.
      </p>
    </header>
  );
}
