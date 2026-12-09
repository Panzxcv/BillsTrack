import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {warmUpFirebase} from './services/storageSync.ts';
import './index.css';

// Start initializing Firebase & Firestore IndexedDB cache in parallel with React's first paint
warmUpFirebase();

createRoot(document.getElementById('root')!).render(<App />);
