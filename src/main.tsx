import React from 'react';
import ReactDOM from 'react-dom/client';
import { DashboardWindow } from '@/windows/Dashboard';
import { TeleprompterWindow } from '@/windows/Teleprompter';
import './index.css';

function AppRoot() {
  const hash = window.location.hash || '#/dashboard';
  const isOverlay = hash.startsWith('#/overlay');
  return isOverlay ? <TeleprompterWindow /> : <DashboardWindow />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppRoot />
  </React.StrictMode>
);
