import React, { useState, useRef, useEffect } from 'react';
import { Camera, Eye, Award, Database, LayoutGrid, Headphones, GitMerge, TrendingUp, MoreHorizontal, Settings, Hand, Info } from 'lucide-react';
import VectraLogo from './VectraLogo.jsx';
import { SRS } from '../engine/srs.js';
import { safeGet, safeSet } from '../utils/storage.js';

export default function Navbar({ activeMode, currentMode, onSelectMode }) {
  const current = currentMode || activeMode;
  const [showOverflow, setShowOverflow] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isLefty, setIsLefty] = useState(() => safeGet('signcoach_lefty') === 'true');
  const [dueCount, setDueCount] = useState(() => SRS.getToReview().length);
  const overflowRef = useRef(null);
  const settingsRef = useRef(null);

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
    { id: 'study',    label: 'Voir 3D',   icon: Eye },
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
    safeSet('signcoach_lefty', next ? 'true' : 'false'); window.dispatchEvent(new Event('signcoach-lefty'));
    window.dispatchEvent(new CustomEvent('signcoach-lefty-change', { detail: { isLefty: next } }));
  };

  useEffect(() => {
    const onSync = (e) => setIsLefty(e.detail.isLefty);
    window.addEventListener('signcoach-lefty-change', onSync);
    return () => window.removeEventListener('signcoach-lefty-change', onSync);
  }, []);

  useEffect(() => {
    if (!showOverflow) return;
    const handler = (e) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target)) setShowOverflow(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showOverflow]);

  useEffect(() => {
    if (!showSettings) return;
    const handler = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) setShowSettings(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showSettings]);

  const handleSelect = (id) => {
    onSelectMode(id);
    setShowOverflow(false);
  };

  return (
    <header className="app-header-compact" role="banner">
      <div className="app-header-inner">
        <div className="header-brand-compact">
          <VectraLogo size={28} className="brand-logo" />
          <span className="brand-name-sm">Vectra</span>
          <span className="brand-badge-sm hide-sm">ASL</span>
        </div>

        <nav className="header-nav-compact" role="navigation" aria-label="Modes de l'application">
          <div className="nav-tabs-scroll">
            {tabs.map(tab => {
              const Icon = tab.icon;
              const isActive = current === tab.id;
              return (
                <button
                  key={tab.id}
                  className={`nav-tab-compact ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelect(tab.id)}
                  role="tab"
                  aria-selected={isActive}
                  aria-label={tab.label}
                  title={tab.label}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.badge != null && (
                    <span className="nav-tab-badge">
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="nav-actions-compact">
            <div ref={settingsRef} style={{ position: 'relative' }}>
              <button
                className="nav-tab-compact nav-icon-btn"
                onClick={() => setShowSettings(v => !v)}
                aria-label="Paramètres"
                title="Paramètres"
              >
                <Settings size={14} />
              </button>
              {showSettings && (
                <div className="nav-dropdown">
                  <div className="nav-dropdown-title">Paramètres</div>
                  <button
                    onClick={toggleLefty}
                    className="nav-dropdown-toggle"
                    style={{ color: isLefty ? 'var(--accent)' : 'var(--text-secondary)' }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Hand size={14} />
                      Mode gaucher
                    </span>
                    <span className={`toggle-pill ${isLefty ? 'on' : ''}`}>
                      <span className="toggle-knob" />
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div ref={overflowRef} style={{ position: 'relative' }}>
              <button
                className={`nav-tab-compact nav-icon-btn ${overflowTabs.some(t => t.id === current) ? 'active' : ''}`}
                onClick={() => setShowOverflow(v => !v)}
                aria-label="Plus d'options"
              >
                <MoreHorizontal size={14} />
              </button>
              {showOverflow && (
                <div className="nav-dropdown">
                  {overflowTabs.map(tab => {
                    const Icon = tab.icon;
                    const isActive = current === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => handleSelect(tab.id)}
                        className={`nav-dropdown-item ${isActive ? 'active' : ''}`}
                      >
                        <Icon size={14} />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
