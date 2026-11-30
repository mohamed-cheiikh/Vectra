import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '../style.css';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} else {
  console.error("Élément racine #root introuvable pour monter l'application Vectra.");
}

// Service worker : uniquement pour le build de production. En développement, il servait du code
// périmé depuis son cache (modules Vite, /api/health) : on désinscrit toute ancienne version.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(err => console.warn('[SW] Enregistrement impossible :', err));
    });
  } else {
    navigator.serviceWorker.getRegistrations()
      .then(regs => regs.forEach(r => r.unregister()))
      .catch(() => {});
    if (window.caches) {
      caches.keys().then(keys => keys.filter(k => k.startsWith('signcoach-')).forEach(k => caches.delete(k))).catch(() => {});
    }
  }
}
