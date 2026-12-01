// Mounts the React UI over the game canvas. The game (client/main.js) feeds it through game/bridge.ts.
import { createRoot } from 'react-dom/client';
import './index.css';
import { TopBar } from '@/hud/TopBar';
import { GoalCard } from '@/hud/GoalCard';
import { Checklist } from '@/hud/Checklist';
import { Docks } from '@/hud/Docks';
import { Combo, DoorChip } from '@/hud/Chips';
import { TillView } from '@/till/TillView';

function App() {
  return (
    <>
      <TopBar />
      <GoalCard />
      <Checklist />
      <Combo />
      <DoorChip />
      <Docks />
      <TillView />
    </>
  );
}

const host = document.createElement('div');
host.id = 'ui-root';
document.body.append(host);
createRoot(host).render(<App />);
