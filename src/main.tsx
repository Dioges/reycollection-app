import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { startAnalytics } from './app/analytics.ts';
import { CollectionProvider } from './data/CollectionProvider.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CollectionProvider>
      <App />
    </CollectionProvider>
  </StrictMode>,
);

startAnalytics();
