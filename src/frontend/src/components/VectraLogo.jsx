import React, { useId } from 'react';

/**
 * Logo Vectra : un « V » formé de deux vecteurs reliés par trois points de suivi
 * (clin d'œil aux points clés de la main suivis par MediaPipe).
 * Fichier source autonome : public/brand/vectra-logo.svg
 */
export default function VectraLogo({ size = 24, withBackground = true, className = '' }) {
  const gradientId = `vectra-g-${useId().replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      role="img"
      aria-label="Vectra"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      {withBackground && <rect width="32" height="32" rx="8" fill="#0b1220" />}
      <path
        d="M9 9.5 L16 22.5 L23 9.5"
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="9.5" r="2" fill="#e2e8f0" />
      <circle cx="23" cy="9.5" r="2" fill="#e2e8f0" />
      <circle cx="16" cy="22.5" r="2" fill="#e2e8f0" />
    </svg>
  );
}
