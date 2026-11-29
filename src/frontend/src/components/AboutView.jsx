import React from 'react';
import { Info, ShieldCheck, AlertTriangle, Users } from 'lucide-react';

// Page « À propos et limites » (Phase 10 du plan) : ce que l'outil fait, ce qu'il ne fait pas,
// et comment les données sont traitées. Le contenu reste factuel et aligné sur LIMITATIONS.md.

const card = {
  padding: '20px 24px',
  borderRadius: '16px',
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.07)',
};

const SECTIONS = [
  {
    icon: Info,
    title: 'Ce que fait SignCoach MR',
    items: [
      "Aide les débutants à pratiquer l'alphabet manuel ASL et un petit vocabulaire de mots isolés.",
      'Compare la forme, l’emplacement, l’orientation et le mouvement de votre main à une fiche de référence.',
      'Donne un conseil court (3 phrases maximum) fondé uniquement sur la fiche du signe.',
    ],
  },
  {
    icon: AlertTriangle,
    title: 'Ce qu’il ne fait pas',
    items: [
      "Il ne remplace pas un enseignant ni la pratique avec des personnes sourdes.",
      "Il ne mesure pas les expressions du visage ni le corps, qui font pourtant partie de l'ASL.",
      'Il ne traduit pas de phrases : il enseigne seulement les signes du cours.',
      "Les modèles de reconnaissance ont été entraînés sur des données synthétiques : la précision sur de vraies personnes n'est pas encore mesurée.",
      "Les fiches de signes n'ont pas encore été relues par une personne qui connaît l'ASL (statut « en attente de relecture »).",
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Vie privée',
    items: [
      'La vidéo de la caméra est traitée uniquement dans votre navigateur et n’est jamais envoyée.',
      'Seul un petit résumé (signe visé, signe reconnu, confiance, doigts corrects) est envoyé au tuteur.',
      'Votre progression est enregistrée localement sur cet appareil.',
    ],
  },
  {
    icon: Users,
    title: 'Respect de la communauté sourde',
    items: [
      "L'ASL est une langue à part entière, avec sa propre grammaire.",
      'Si un signe vous semble incorrect, vérifiez-le auprès d’une source fiable ou d’une personne qui signe.',
    ],
  },
];

export default function AboutView() {
  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', padding: '0 16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h1 style={{ fontSize: '28px', margin: 0 }}>À propos et limites</h1>
      {SECTIONS.map(({ icon: Icon, title, items }) => (
        <section key={title} style={card} aria-labelledby={`about-${title}`}>
          <h2 id={`about-${title}`} style={{ fontSize: '18px', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Icon size={18} color="var(--accent)" aria-hidden="true" />
            {title}
          </h2>
          <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: 1.6, color: 'var(--text-muted)' }}>
            {items.map(item => <li key={item}>{item}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
