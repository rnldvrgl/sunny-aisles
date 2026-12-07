// Mounts the React UI. Panels render into the existing modal frames in index.html (their #…-body
// element), so the frames, ids, the guide and the tests stay the same while screens move over one by one.
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import './index.css';
import { useGame } from '@/game/bridge';
import { TodayPanel } from '@/panels/TodayPanel';
import { PhonePanel } from '@/panels/PhonePanel';
import { MailPanel } from '@/panels/MailPanel';
import { StaffPanel } from '@/panels/StaffPanel';
import { NotebookPanel } from '@/panels/NotebookPanel';
import { MissionsPanel } from '@/panels/MissionsPanel';
import { StockroomPanel } from '@/panels/StockroomPanel';

function Into({ el, children }: { el: string; children: ReactNode }) {
  const target = document.querySelector(el);
  return target ? createPortal(<div className="sa-ui contents">{children}</div>, target) : null;
}
// panel name (modal id) → body element and component; filled in as screens move to React
const PANELS: Record<string, { el: string; C: () => ReactNode }> = {
  today: { el: '#today-body', C: TodayPanel },
  phone: { el: '#phone-body', C: PhonePanel },
  mail: { el: '#mail-body', C: MailPanel },
  staff: { el: '#staff-body', C: StaffPanel },
  notebook: { el: '#notebook-body', C: NotebookPanel },
  missions: { el: '#missions-body', C: MissionsPanel },
  stockroom: { el: '#stockroom-body', C: StockroomPanel },
};

function App() {
  const modal = useGame(s => s.modal);
  const P = PANELS[modal];
  return P ? <Into el={P.el}><P.C /></Into> : null;
}

const host = document.createElement('div');
host.id = 'ui-root';
document.body.append(host);
createRoot(host).render(<App />);
