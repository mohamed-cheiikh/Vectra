import React, { useState } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import { safeSet } from '../utils/storage.js';

const INFO_STEPS = [
  {
    icon: '👋',
    title: 'Bienvenue dans Vectra',
    body: 'Vectra est un entraîneur de langue des signes assisté par IA. Il utilise votre caméra pour analyser vos gestes en temps réel et vous donner un retour instantané sur vos 5 paramètres phonologiques : forme de main, emplacement, orientation, mouvement et coordination bi-manuelle.',
  },
  {
    icon: '🤖',
    title: 'Mode Pratique — Entraîne-toi en caméra',
    body: 'Dans le Mode Pratique, la caméra analyse chaque geste et te donne un score continu sur 5 dimensions. Un score ≥ 78 % valide le signe et te rapporte 10 XP. Tu peux t\'exercer sur l\'alphabet complet (A–Z) ou sur 8 mots essentiels du vocabulaire courant (avec vidéo de référence).',
  },
  {
    icon: '👁️',
    title: 'Mode Écoute & Quiz — Entraîne ta perception',
    body: 'Le Mode Écoute est l\'entraînement réceptif : regarde un signe (vidéo ou pose 3D) et identifie-le parmi 4 choix. Le Quiz propose les deux mêmes catégories. Les deux modes utilisent l\'algorithme SRS pour prioriser tes révisions et t\'accordent des bonus XP pour les séries consécutives.',
  },
  {
    icon: '🏅',
    title: 'XP, Niveaux & Tableau de Bord',
    body: 'Chaque session accumule de l\'XP et fait progresser ton niveau. Ta série quotidienne (Streak) compte les jours consécutifs d\'entraînement. L\'onglet Progression affiche un calendrier hebdomadaire, un radar de tes 5 paramètres phonologiques, et les signes à renforcer en priorité.',
  },
];

const HANDEDNESS_STEP_INDEX = INFO_STEPS.length;
const TOTAL_STEPS = INFO_STEPS.length + 1;

export default function OnboardingModal({ onDone }) {
  const [step, setStep] = useState(0);
  const [isLefty, setIsLefty] = useState(false);

  const isHandednessStep = step === HANDEDNESS_STEP_INDEX;
  const isLast = step === TOTAL_STEPS - 1;
  const current = step < INFO_STEPS.length ? INFO_STEPS[step] : null;

  const handleDone = () => {
    safeSet('signcoach_lefty', isLefty ? 'true' : 'false'); window.dispatchEvent(new Event('signcoach-lefty'));
    onDone();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.80)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px'
    }}>
      <div style={{
        maxWidth: '480px', width: '100%', borderRadius: '24px',
        background: 'rgba(10,10,18,0.98)', border: '1px solid rgba(0,240,255,0.2)',
        padding: '36px 28px', display: 'flex', flexDirection: 'column', gap: '20px'
      }}>
        {/* Progress dots */}
        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div key={i} style={{
              width: i === step ? '20px' : '8px', height: '8px', borderRadius: '4px',
              background: i === step ? 'var(--accent,#00f0ff)' : 'rgba(255,255,255,0.15)',
              transition: 'all 0.3s ease'
            }} />
          ))}
        </div>

        {/* Info step content */}
        {current && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px', lineHeight: 1 }}>{current.icon}</div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 12px', color: 'var(--text,#fff)' }}>
              {current.title}
            </h2>
            <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.75)', lineHeight: 1.65, margin: 0 }}>
              {current.body}
            </p>
          </div>
        )}

        {/* Handedness step */}
        {isHandednessStep && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px', lineHeight: 1 }}>✋</div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 8px', color: 'var(--text,#fff)' }}>
              Quelle est ta main dominante ?
            </h2>
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', margin: '0 0 20px', lineHeight: 1.5 }}>
              Vectra adapte la détection à ta latéralité. Tu pourras changer ce réglage à tout moment dans les paramètres.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={() => setIsLefty(false)}
                style={{
                  flex: 1, padding: '16px 12px', borderRadius: '16px', cursor: 'pointer',
                  border: !isLefty ? '2px solid var(--accent,#00f0ff)' : '2px solid rgba(255,255,255,0.12)',
                  background: !isLefty ? 'rgba(0,240,255,0.1)' : 'transparent',
                  color: !isLefty ? 'var(--accent,#00f0ff)' : 'var(--text-muted)',
                  fontSize: '15px', fontWeight: 700, transition: 'all 0.2s',
                }}
              >
                🤜 Droitier
              </button>
              <button
                onClick={() => setIsLefty(true)}
                style={{
                  flex: 1, padding: '16px 12px', borderRadius: '16px', cursor: 'pointer',
                  border: isLefty ? '2px solid var(--accent,#00f0ff)' : '2px solid rgba(255,255,255,0.12)',
                  background: isLefty ? 'rgba(0,240,255,0.1)' : 'transparent',
                  color: isLefty ? 'var(--accent,#00f0ff)' : 'var(--text-muted)',
                  fontSize: '15px', fontWeight: 700, transition: 'all 0.2s',
                }}
              >
                🤛 Gaucher
              </button>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', marginTop: '4px' }}>
          {step > 0 ? (
            <button onClick={() => setStep(s => s - 1)} style={{
              display: 'flex', alignItems: 'center', gap: '4px',
              padding: '10px 18px', borderRadius: '20px',
              border: '1px solid rgba(255,255,255,0.15)', background: 'transparent',
              color: 'var(--text-muted)', cursor: 'pointer', fontSize: '13px'
            }}>
              <ChevronLeft size={14} /> Précédent
            </button>
          ) : <div />}

          <button onClick={isLast ? handleDone : () => setStep(s => s + 1)} style={{
            display: 'flex', alignItems: 'center', gap: '4px',
            padding: '10px 24px', borderRadius: '20px', border: 'none',
            background: 'var(--accent,#00f0ff)', color: '#000',
            cursor: 'pointer', fontSize: '14px', fontWeight: 700
          }}>
            {isLast ? 'Commencer' : 'Suivant'} {!isLast && <ChevronRight size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
