// Mounts the React UI over the game canvas. The game (client/main.js) feeds it through game/bridge.ts.
import { createRoot } from 'react-dom/client';
import './index.css';
import { TopBar } from '@/hud/TopBar';

function App() {
  return <TopBar />;
}

const host = document.createElement('div');
host.id = 'ui-root';
document.body.append(host);
createRoot(host).render(<App />);
