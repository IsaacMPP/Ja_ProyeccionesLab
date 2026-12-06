import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { SettingsWindowApp } from './SettingsWindowApp';
import './styles.css';

const windowMode = new URLSearchParams(window.location.search).get('window');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {windowMode === 'settings' ? <SettingsWindowApp /> : <App />}
  </React.StrictMode>
);
