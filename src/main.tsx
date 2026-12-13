/// <reference types="vite/client" />
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { enforceHttpsInBrowser } from './utils/urlValidation';

// Upgrade plain HTTP to HTTPS on live non-local domains
enforceHttpsInBrowser();

// Register Service Worker cleanly: Workbox SW in production, lightweight /sw.js in dev (no HMR dependency)
if ('serviceWorker' in navigator) {
  if (import.meta.env.DEV && !document.getElementById('vite-plugin-pwa:register-dev-sw')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
        console.warn('PWA Service Worker dev registration warning:', err);
      });
    });
  } else {
    registerSW({
      immediate: true,
      onRegistered(registration) {
        if (registration) {
          registration.update().catch(() => {});
        }
      },
      onRegisterError(err) {
        console.warn('PWA Service Worker registration warning:', err);
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
