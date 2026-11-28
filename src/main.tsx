import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { useVelaStore } from './store/useVelaStore';

(window as any).velaStore = useVelaStore;

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
