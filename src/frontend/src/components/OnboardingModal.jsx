import React, { useState } from 'react';
import { Hand, Headphones, Award, ChevronRight, ChevronLeft } from 'lucide-react';

const STEPS = [
  {
    icon: '👋',
    title: 'Bienvenue dans SignCoach MR',
    body: 'SignCoach MR est un entraîneur de langue des signes assisté par IA. Il utilise votre caméra pour analyser vos gestes en temps réel et vous donner un retour instantané sur vos 5 paramètres phonologiques : forme de main, emplacement, orientation, mouvement et coordination bi-manuelle.',
  },
  {
    icon: '🤖',
    title: 'Mode Pratique — Entraîne-toi en caméra',
    body: 'Dans le Mode Pratique, la caméra analyse chaque geste et te donne un score continu sur 5 dimensions. Un score ≥ 78 % valide le signe et te rapporte 10 XP. Tu peux t\'exercer sur l\'alphabet (26 lettres) ou sur les 24 mots essentiels du vocabulaire.',
  },
  {
    icon: '👁️',
    title: 'Mode Écoute — Entraîne ta perception',
    body: 'Le Mode Écoute est l\'entraînement réceptif : regarde un signe (vidéo ou pose 3D) et identifie-le parmi 4 choix. Chaque bonne réponse rapporte 5 XP. Les signes que tu rates reviennent plus souvent grâce à la répétition espacée (algorithme SRS).',
  },
  {
    icon: '🏅',
    title: 'XP, Niveaux & Badges',
    body: 'Chaque session accumulée de l\'XP et fait progresser ton niveau. Ta série quotidienne (Streak) compte les jours consécutifs où tu t\'entraînes. Débloque des badges comme « Maître Alphabet » ou « Pro de l\'Écoute » en atteignant des paliers. Consulte tes stats détaillées dans l\'onglet Progression.',
  },
];

export default function OnboardingModal({ onDone }) {
  const [step, setStep] = useState(0);
  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];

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
          {STEPS.map((_, i) => (
            <div key={i} style={{
              width: i === step ? '20px' : '8px', height: '8px', borderRadius: '4px',
              background: i === step ? 'var(--accent,#00f0ff)' : 'rgba(255,255,255,0.15)',
              transition: 'all 0.3s ease'
            }} />
          ))}
        </div>

        {/* Content */}
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px', lineHeight: 1 }}>{current.icon}</div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 12px', color: 'var(--text,#fff)' }}>
            {current.title}
          </h2>
          <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.75)', lineHeight: 1.65, margin: 0 }}>
            {current.body}
          </p>
        </div>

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

          <button onClick={isLast ? onDone : () => setStep(s => s + 1)} style={{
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
