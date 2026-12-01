// The shop's big buttons: Goals and Mail on the left side; Till and Wholesaler bottom-left;
// Staff, Notebook and Build bottom-right. Ids match Lola's guide and the story goals' `ui` targets.
import { useGame, actions } from '@/game/bridge';
import { Icon, type IconName } from '@/components/Icon';
import { cn } from '@/lib/utils';
import { Badge, pulseTarget } from './shared';

type Tone = 'red' | 'yellow' | 'blue' | 'purple' | 'green';
const TONE: Record<Tone, string> = {
  red: 'bg-[#ff9a8f] text-[#6b2119]',
  yellow: 'bg-[#ffd76e] text-[#6b4a10]',
  blue: 'bg-[#86c9f2] text-[#173f5c]',
  purple: 'bg-[#bfa8f2] text-[#3a2766]',
  green: 'bg-[#86d9ad] text-[#14513a]',
};

interface DockProps {
  id: string; icon: IconName; label: string; tone: Tone; badge?: number; big?: boolean; pulse: string | null; onClick: () => void;
}
function DockButton({ id, icon, label, tone, badge = 0, big, pulse, onClick }: DockProps) {
  return (
    <button id={id} onClick={onClick}
      className={cn('pointer-events-auto relative grid place-items-center content-center gap-1 rounded-3xl border-2 border-white/70 font-display font-semibold shadow-[inset_0_-6px_0_rgb(0_0_0/0.12),0_4px_10px_rgb(74_53_41/0.18)] transition active:translate-y-0.5',
        big ? 'h-24 w-[104px] text-[15px] compact:h-16 compact:w-[66px] compact:text-[10px] compact:tracking-tight' : 'h-[76px] w-[84px] text-sm compact:h-14 compact:w-14 compact:text-[11px]',
        TONE[tone], pulse === '#' + id && 'pulse')}>
      <Icon name={icon} className={big ? 'size-11 compact:size-7' : 'size-9 compact:size-6'} />
      <span>{label}</span>
      <Badge n={badge} />
    </button>
  );
}

const tray = 'pointer-events-auto absolute bottom-3.5 flex gap-3 rounded-[28px] border-2 border-white/80 bg-[#fff3df]/90 p-2 shadow-pill compact:bottom-1.5 compact:gap-1 compact:rounded-[20px] compact:p-1';

export function Docks() {
  const v = useGame(({ state: s, view, missing }) => {
    if (!s || view !== 'world') return null;
    return {
      pulse: pulseTarget(s), missing,
      mail: s.mail.filter((m) => m.state === 'new').length,
      waiting: s.tills.reduce((a, t) => a + (t.open && !t.staff && !t.op ? t.line.length : 0), 0),
    };
  });
  if (!v) return null;
  return (
    <div className="sa-ui pointer-events-none fixed inset-0 z-[4] select-none">
      <nav className="absolute left-3 top-40 grid gap-3 compact:left-1.5 compact:top-[236px] compact:gap-2">
        <DockButton id="btn-missions" icon="missions" label="Goals" tone="blue" pulse={v.pulse} onClick={() => actions.openModal('missions')} />
        <DockButton id="btn-mail" icon="mail" label="Mail" tone="purple" badge={v.mail} pulse={v.pulse} onClick={() => actions.openModal('mail')} />
      </nav>
      <nav className={cn(tray, 'left-3.5 compact:left-1.5')}>
        <DockButton big id="btn-till" icon="till" label="Till" tone="red" badge={v.waiting} pulse={v.pulse} onClick={() => actions.openTill()} />
        <DockButton big id="btn-whole" icon="truck" label="Wholesaler" tone="yellow" badge={v.missing} pulse={v.pulse} onClick={() => actions.openModal('whole')} />
      </nav>
      <nav className={cn(tray, 'right-3.5 compact:right-1.5')}>
        <DockButton big id="btn-staff" icon="staff" label="Staff" tone="blue" pulse={v.pulse} onClick={() => actions.openModal('staff')} />
        <DockButton big id="btn-notebook" icon="notebook" label="Notebook" tone="purple" pulse={v.pulse} onClick={() => actions.openModal('notebook')} />
        <DockButton big id="btn-edit" icon="hammer" label="Build" tone="green" pulse={v.pulse} onClick={() => actions.openEdit()} />
      </nav>
    </div>
  );
}
