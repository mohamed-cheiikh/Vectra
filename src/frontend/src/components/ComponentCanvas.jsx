import React, { useState } from 'react';
import { 
  Check, 
  X, 
  Sparkles, 
  Layers, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Activity, 
  Flame, 
  Clock, 
  HelpCircle,
  Award,
  BookOpen
} from 'lucide-react';
import { FINGER_SYMBOLS } from '../data/constants.js';

export default function ComponentCanvas() {
  const [zoom, setZoom] = useState(1);
  const [selectedDemoFinger, setSelectedDemoFinger] = useState('index');

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.15, 1.8));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.15, 0.6));
  const handleResetZoom = () => setZoom(1);

  return (
    <div style={{ width: '100%', height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
      
      {/* Barre d'outils Canvas Pan/Zoom */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        padding: '12px 24px', 
        background: 'rgba(6, 8, 15, 0.85)', 
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        backdropFilter: 'blur(16px)',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '9999px', fontSize: '12px', color: '#38bdf8', fontWeight: 600 }}>
            <Layers size={14} />
            <span>Interactive Component Canvas • skill: component-canvas</span>
          </div>
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Bibliothèque de composants atomiques & tokens visuels du design system
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: '#94a3b8', marginRight: '6px' }}>Zoom: {Math.round(zoom * 100)}%</span>
          <button 
            onClick={handleZoomOut}
            style={{ padding: '6px 10px', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#fff', cursor: 'pointer' }}
            title="Zoom arrière"
          >
            <ZoomOut size={16} />
          </button>
          <button 
            onClick={handleResetZoom}
            style={{ padding: '6px 10px', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#fff', cursor: 'pointer' }}
            title="Réinitialiser zoom (100%)"
          >
            <RotateCcw size={16} />
          </button>
          <button 
            onClick={handleZoomIn}
            style={{ padding: '6px 10px', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#fff', cursor: 'pointer' }}
            title="Zoom avant"
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>

      {/* Surface de dessin Zoomable */}
      <div style={{ 
        flex: 1, 
        overflow: 'auto', 
        padding: '40px', 
        background: 'radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.04) 0%, rgba(6, 8, 15, 1) 100%)',
        display: 'flex',
        justifyContent: 'center'
      }}>
        <div style={{ 
          transform: `scale(${zoom})`, 
          transformOrigin: 'top center', 
          transition: 'transform 0.15s ease-out',
          display: 'flex',
          flexDirection: 'column',
          gap: '40px',
          width: '100%',
          maxWidth: '1200px'
        }}>
          
          {/* Section 1: Chips d'Accessibilité Daltonisme (Dual Channel) */}
          <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '20px', padding: '28px', backdropFilter: 'blur(20px)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 800, color: '#fff' }}>
              1. Puces d'Accessibilité Doigts — Double Canal Daltonisme (WCAG 2.2 AA)
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', color: 'var(--text-muted)' }}>
              Non-dépendance à la couleur seule : chaque doigt dispose d'une forme géométrique unique (◆ ▲ ● ■ ★) et d'un indicateur textuel explicite (✓ / ✕ / —).
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* État Matched (Conforme) */}
              <div>
                <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 700, textTransform: 'uppercase' }}>État : Validé / Matched (Vert #10b981 + Check ✓)</span>
                <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {Object.entries(FINGER_SYMBOLS).map(([key, item]) => (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.18)', border: '1.5px solid #10b981', color: '#34d399', fontWeight: 700, fontSize: '13px' }}>
                      <span style={{ fontSize: '15px' }}>{item.symbol}</span>
                      <span>{item.label}</span>
                      <span style={{ padding: '2px 6px', borderRadius: '6px', background: '#10b981', color: '#000', fontSize: '10px', fontWeight: 900 }}>✓</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* État Non Matched */}
              <div>
                <span style={{ fontSize: '11px', color: '#f87171', fontWeight: 700, textTransform: 'uppercase' }}>État : Non Conforme (Rouge #ef4444 + Croix ✕)</span>
                <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {Object.entries(FINGER_SYMBOLS).map(([key, item]) => (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#f87171', fontWeight: 700, fontSize: '13px' }}>
                      <span style={{ fontSize: '15px' }}>{item.symbol}</span>
                      <span>{item.label}</span>
                      <span style={{ padding: '2px 6px', borderRadius: '6px', background: 'rgba(239, 68, 68, 0.3)', color: '#fff', fontSize: '10px', fontWeight: 900 }}>✕</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* État Neutre / En attente */}
              <div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>État : Neutre / Repos</span>
                <div style={{ display: 'flex', gap: '12px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {Object.entries(FINGER_SYMBOLS).map(([key, item]) => (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#94a3b8', fontWeight: 700, fontSize: '13px' }}>
                      <span style={{ fontSize: '15px' }}>{item.symbol}</span>
                      <span>{item.label}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>—</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: HUD Pills de Télémétrie */}
          <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '20px', padding: '28px', backdropFilter: 'blur(20px)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 800, color: '#fff' }}>
              2. Pilules de Télémétrie & Taux de Rendu
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', color: 'var(--text-muted)' }}>
              Indicateurs ultra-compacts avec icônes SVG transparentes et police JetBrains Mono pour un alignement numérique parfait.
            </p>

            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#34d399', fontSize: '13px', fontWeight: 700, fontFamily: 'monospace' }}>
                <Activity size={16} />
                <span>60 FPS • Fluide</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.15)', border: '1px solid rgba(56, 189, 248, 0.3)', color: '#38bdf8', fontSize: '13px', fontWeight: 700, fontFamily: 'monospace' }}>
                <Clock size={16} />
                <span>12 ms • Latence</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#fbbf24', fontSize: '13px', fontWeight: 700, fontFamily: 'monospace' }}>
                <Flame size={16} />
                <span>94% • Confiance MLP</span>
              </div>
            </div>
          </div>

          {/* Section 3: Cartes de Choix du Quiz */}
          <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '20px', padding: '28px', backdropFilter: 'blur(20px)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 800, color: '#fff' }}>
              3. Cartes d'Options du Quiz & États Tactiles
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', color: 'var(--text-muted)' }}>
              États par défaut, sélectionné correct, sélectionné faux, et inactif.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
              <div style={{ padding: '16px 20px', borderRadius: '14px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff' }}>
                <span style={{ fontSize: '24px', fontWeight: 900 }}>A</span>
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>État Par Défaut</span>
              </div>

              <div style={{ padding: '16px 20px', borderRadius: '14px', background: 'rgba(16, 185, 129, 0.2)', border: '2px solid #10b981', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#34d399' }}>
                <span style={{ fontSize: '24px', fontWeight: 900 }}>B</span>
                <span style={{ fontSize: '13px', fontWeight: 700 }}>Bonne Réponse ✓</span>
              </div>

              <div style={{ padding: '16px 20px', borderRadius: '14px', background: 'rgba(239, 68, 68, 0.2)', border: '2px solid #ef4444', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#f87171' }}>
                <span style={{ fontSize: '24px', fontWeight: 900 }}>C</span>
                <span style={{ fontSize: '13px', fontWeight: 700 }}>Erreur ✕</span>
              </div>
            </div>
          </div>

          {/* Section 4: Palette de Couleurs & Typographie */}
          <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '20px', padding: '28px', backdropFilter: 'blur(20px)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 800, color: '#fff' }}>
              4. Palette Chromatique Spatiale (DESIGN.md)
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', color: 'var(--text-muted)' }}>
              Nuances spatiales profondes inspirées de Butter.video et Nickho Motorsports avec contrastes certifiés AAA/AA.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
              <div style={{ background: '#06080f', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '12px', padding: '14px' }}>
                <div style={{ width: '100%', height: '40px', borderRadius: '6px', background: '#06080f', border: '1px solid rgba(255,255,255,0.2)', marginBottom: '8px' }} />
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>Spatial Dark</span>
                <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>#06080F (Fond)</p>
              </div>

              <div style={{ background: '#0e121e', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '12px', padding: '14px' }}>
                <div style={{ width: '100%', height: '40px', borderRadius: '6px', background: '#0e121e', border: '1px solid rgba(255,255,255,0.2)', marginBottom: '8px' }} />
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>Card Surface</span>
                <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>#0E121E (Cartes)</p>
              </div>

              <div style={{ background: '#0ea5e9', borderRadius: '12px', padding: '14px', color: '#fff' }}>
                <div style={{ width: '100%', height: '40px', borderRadius: '6px', background: '#0ea5e9', marginBottom: '8px' }} />
                <span style={{ fontSize: '12px', fontWeight: 700 }}>Electric Cyan</span>
                <p style={{ margin: 0, fontSize: '11px', opacity: 0.8 }}>#0EA5E9 (Primaire)</p>
              </div>

              <div style={{ background: '#10b981', borderRadius: '12px', padding: '14px', color: '#fff' }}>
                <div style={{ width: '100%', height: '40px', borderRadius: '6px', background: '#10b981', marginBottom: '8px' }} />
                <span style={{ fontSize: '12px', fontWeight: 700 }}>Emerald Success</span>
                <p style={{ margin: 0, fontSize: '11px', opacity: 0.8 }}>#10B981 (Validation)</p>
              </div>

              <div style={{ background: '#f59e0b', borderRadius: '12px', padding: '14px', color: '#fff' }}>
                <div style={{ width: '100%', height: '40px', borderRadius: '6px', background: '#f59e0b', marginBottom: '8px' }} />
                <span style={{ fontSize: '12px', fontWeight: 700 }}>Amber Attention</span>
                <p style={{ margin: 0, fontSize: '11px', opacity: 0.8 }}>#F59E0B (Leitner)</p>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
