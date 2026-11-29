import React, { useState, useRef, useEffect } from 'react';
import { Camera, Eye, Award, Database, LayoutGrid, Sparkles, Headphones, GitMerge, TrendingUp, MoreHorizontal, Settings, Hand, Info } from 'lucide-react';
import { SRS } from '../engine/srs.js';

export default function Navbar({ activeMode, currentMode, onSelectMode }) {
  const current = currentMode || activeMode;
  const [showOverflow, setShowOverflow] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isLefty, setIsLefty] = useState(() => localStorage.getItem('signcoach_lefty') === 'true');
  const [dueCount, setDueCount] = useState(() => SRS.getToReview().length);
  const overflowRef = useRef(null);
  const settingsRef = useRef(null);

  // Refresh due count when tab becomes visible, on XP event, or periodically
  useEffect(() => {
    const refresh = () => setDueCount(SRS.getToReview().length);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('signcoach-xp', refresh);
    const id = setInterval(refresh, 60000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('signcoach-xp', refresh);
      clearInterval(id);
    };
  }, []);

  const tabs = [
    { id: 'practice', label: 'Pratiquer', icon: Camera },
    { id: 'study',    label: 'Voir (3D)', icon: Eye },
    { id: 'listen',   label: 'Écouter',   icon: Headphones, badge: dueCount > 0 ? dueCount : null },
    { id: 'pairs',    label: 'Paires',    icon: GitMerge },
    { id: 'quiz',     label: 'Quiz',      icon: Award },
    { id: 'progress', label: 'Progrès',   icon: TrendingUp },
  ];

  const overflowTabs = [
    { id: 'collector', label: 'Collecteur', icon: Database },
    { id: 'canvas',    label: 'Canvas',     icon: LayoutGrid },
    { id: 'about',     label: 'À propos & limites', icon: Info },
  ];

  const toggleLefty = () => {
    const next = !isLefty;
    setIsLefty(next);
    localStorage.setItem('signcoach_lefty', next ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('signcoach-lefty-change', { detail: { isLefty: next } }));
  };

  // Stay in sync when another widget toggles the setting
  useEffect(() => {
    const onSync = (e) => setIsLefty(e.detail.isLefty);
    window.addEventListener('signcoach-lefty-change', onSync);
    return () => window.removeEventListener('signcoach-lefty-change', onSync);
  }, []);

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

  // Close settings on outside click
  useEffect(() => {
    if (!showSettings) return;
    const handler = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setShowSettings(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSettings]);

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
                style={{ padding: '6px 10px', fontSize: '12px', gap: '4px', position: 'relative' }}
              >
                <Icon size={14} aria-hidden="true" />
                <span style={{ display: 'none' }} className="nav-label">{tab.label}</span>
                <span className="nav-label-visible">{tab.label}</span>
                {tab.badge != null && (
                  <span style={{
                    position: 'absolute', top: '2px', right: '2px',
                    background: '#f59e0b', color: '#000',
                    borderRadius: '8px', fontSize: '9px', fontWeight: 800,
                    padding: '1px 4px', lineHeight: '14px', minWidth: '14px',
                    textAlign: 'center',
                  }}>
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Settings menu */}
          <div ref={settingsRef} style={{ position: 'relative' }}>
            <button
              className="nav-tab"
              onClick={() => setShowSettings(v => !v)}
              aria-label="Paramètres"
              title="Paramètres"
              style={{ padding: '6px 10px', fontSize: '12px' }}
            >
              <Settings size={14} />
            </button>
            {showSettings && (
              <div style={{
                position: 'absolute', top: 'calc(100% + 8px)', right: 0,
                background: 'rgba(10,10,16,0.96)', border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '12px', padding: '10px 12px', minWidth: '200px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.5)', backdropFilter: 'blur(12px)',
                zIndex: 200,
              }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Paramètres
                </div>
                <button
                  onClick={toggleLefty}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', padding: '8px 4px', borderRadius: '8px',
                    border: 'none', background: 'transparent',
                    color: isLefty ? 'var(--accent,#00f0ff)' : 'var(--text-muted)',
                    cursor: 'pointer', fontSize: '13px', fontWeight: 500,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Hand size={14} />
                    Mode gaucher
                  </span>
                  <span style={{
                    width: '32px', height: '18px', borderRadius: '9px',
                    background: isLefty ? 'var(--accent,#00f0ff)' : 'rgba(255,255,255,0.15)',
                    position: 'relative', transition: 'background 0.2s', flexShrink: 0,
                  }}>
                    <span style={{
                      position: 'absolute', top: '2px',
                      left: isLefty ? '16px' : '2px',
                      width: '14px', height: '14px', borderRadius: '50%',
                      background: isLefty ? '#000' : '#fff',
                      transition: 'left 0.2s',
                    }} />
                  </span>
                </button>
              </div>
            )}
          </div>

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
