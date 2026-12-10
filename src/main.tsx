import { createRoot } from 'react-dom/client';
import '@xyflow/react/dist/style.css';
import './styles.css';
import App from './App';

const storedTheme = localStorage.getItem('er-theme');
document.documentElement.dataset.theme = storedTheme === 'dark' ? 'dark' : 'light';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

createRoot(container).render(<App />);
