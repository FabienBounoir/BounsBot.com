import React from "react";
import { createRoot } from 'react-dom/client';

import { App } from "./app/App";
import { ready } from "./i18n";
import "./index.css";
import './assets/bootstrap.min.css';

// site mis à jour pendant que l'onglet était ouvert : ses anciens fichiers n'existent plus. Une fois par minute au plus
window.addEventListener('vite:preloadError', () => {
    if (Date.now() - Number(sessionStorage.getItem('reloadedAt')) < 60000) return;
    sessionStorage.setItem('reloadedAt', Date.now());
    window.location.reload();
});

const root = createRoot(document.getElementById('root'));
ready.catch(console.error).then(() => root.render(<App />));
