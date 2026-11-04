import React, { useState, useRef, useEffect } from 'react';
import { Camera, Eye, Award, Database, LayoutGrid, Sparkles, Headphones, GitMerge, TrendingUp, MoreHorizontal } from 'lucide-react';

export default function Navbar({ activeMode, currentMode, onSelectMode }) {
  const current = currentMode || activeMode;
  const [showOverflow, setShowOverflow] = useState(false);
  const overflowRef = useRef(null);

  const tabs = [
    { id: 'practice', label: 'Pratiquer', icon: Camera },
    { id: 'study',    label: 'Voir (3D)', icon: Eye },
    { id: 'listen',   label: 'Écouter',   icon: Headphones },
    { id: 'pairs',    label: 'Paires',    icon: GitMerge },
    { id: 'quiz',     label: 'Quiz',      icon: Award },
    { id: 'progress', label: 'Progrès',   icon: TrendingUp },
  ];

  const overflowTabs = [
    { id: 'collector', label: 'Collecteur', icon: Database },
    { id: 'canvas',    label: 'Canvas',     icon: LayoutGrid },
  ];

  // Close overflow on outside click
  useEffect(() => {
    if (!showOverflow) return;
    const handler = (e) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target)) {
        setShowOverflow(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showOverflow]);

  const handleSelect = (id) => {
    onSelectMode(id);
    setShowOverflow(false);
  };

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

        <nav className="header-nav" role="navigation" aria-label="Modes de l'application" style={{ flexWrap: 'nowrap', gap: '4px' }}>
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = current === tab.id;
            return (
              <button
                key={tab.id}
                className={`nav-tab ${isActive ? 'active' : ''}`}
                onClick={() => handleSelect(tab.id)}
                role="tab"
                aria-selected={isActive}
                aria-controls={`view-${tab.id}`}
                style={{ padding: '6px 10px', fontSize: '12px', gap: '4px' }}
              >
                <Icon size={14} aria-hidden="true" />
                <span style={{ display: 'none' }} className="nav-label">{tab.label}</span>
                <span className="nav-label-visible">{tab.label}</span>
              </button>
            );
          })}

          {/* Overflow menu */}
          <div ref={overflowRef} style={{ position: 'relative' }}>
            <button
              className={`nav-tab ${overflowTabs.some(t => t.id === current) ? 'active' : ''}`}
              onClick={() => setShowOverflow(v => !v)}
              aria-label="Plus d'options"
              style={{ padding: '6px 10px', fontSize: '12px' }}
            >
              <MoreHorizontal size={14} />
            </button>
            {showOverflow && (
              <div style={{
                position: 'absolute', top: 'calc(100% + 8px)', right: 0,
                background: 'rgba(10,10,16,0.96)', border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '12px', padding: '6px', minWidth: '140px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.5)', backdropFilter: 'blur(12px)',
                zIndex: 200,
              }}>
                {overflowTabs.map(tab => {
                  const Icon = tab.icon;
                  const isActive = current === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleSelect(tab.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '8px',
                        width: '100%', padding: '8px 12px', borderRadius: '8px',
                        border: 'none', background: isActive ? 'rgba(0,240,255,0.1)' : 'transparent',
                        color: isActive ? 'var(--accent,#00f0ff)' : 'var(--text-muted)',
                        cursor: 'pointer', fontSize: '13px', fontWeight: 500,
                        transition: 'all 0.15s',
                      }}
                    >
                      <Icon size={14} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
      </div>

      <p className="header-desc">
        Tuteur d'American Sign Language (ASL) haute fidélité avec superposition 3D Three.js en temps réel et rétroaction adaptée au daltonisme.
      </p>
    </header>
  );
}
