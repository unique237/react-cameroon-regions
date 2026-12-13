import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'react-cameroon-regions/theme.css';
import './styles.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
