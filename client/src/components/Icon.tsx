// The game's icon set: one drawn style for the whole UI. Soft pastel fills, a 3px cocoa outline with
// round joins, chunky shapes that still read at 20px, and no emoji. 64×64 viewBox.
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const INK = '#4a3529';

const ICONS = {
  till: (
    <>
      <rect x="9" y="30" width="46" height="24" rx="6" fill="#ffb3a7" />
      <rect x="15" y="12" width="34" height="18" rx="4" fill="#fffaf0" />
      <rect x="20" y="17" width="24" height="8" rx="2" fill="#a6e3c8" />
      <circle cx="22" cy="40" r="2.5" fill={INK} stroke="none" /><circle cx="32" cy="40" r="2.5" fill={INK} stroke="none" /><circle cx="42" cy="40" r="2.5" fill={INK} stroke="none" />
      <path d="M18 47h28" />
    </>
  ),
  truck: (
    <>
      <rect x="5" y="19" width="33" height="24" rx="4" fill="#ffd36b" />
      <path d="M38 25h10l9 9v9H38z" fill="#9fd3f0" />
      <path d="M43 29h5l4 5h-9z" fill="#fffaf0" />
      <circle cx="17" cy="45" r="6" fill="#fffaf0" /><circle cx="46" cy="45" r="6" fill="#fffaf0" />
      <path d="M12 27h14" />
    </>
  ),
  staff: (
    <>
      <path d="M6 55c0-11 9-16 16-16s16 5 16 16z" fill="#9fd3f0" />
      <circle cx="22" cy="25" r="9" fill="#ffe3cc" /><path d="M13 23c1-9 17-10 18 0-6-3-12-3-18 0z" fill="#8a5a44" />
      <path d="M30 55c0-9 6-13 13-13s13 4 13 13z" fill="#ffb3c7" />
      <circle cx="43" cy="30" r="8" fill="#ffe3cc" /><path d="M35 28c1-8 15-9 16 0-5-2-11-2-16 0z" fill="#e7894f" />
    </>
  ),
  notebook: (
    <>
      <rect x="13" y="8" width="38" height="48" rx="6" fill="#c8b6f0" />
      <path d="M21 8v48" />
      <rect x="27" y="18" width="18" height="12" rx="3" fill="#fffaf0" />
      <path d="M36 44c-6-4-8-7-6-10 2-2 5-1 6 1 1-2 4-3 6-1 2 3 0 6-6 10z" fill="#ff8fab" />
    </>
  ),
  hammer: (
    <>
      <path d="M31 27l-16 23a4 4 0 0 0 6 4l17-22z" fill="#e9b07a" />
      <path d="M20 13l12-6 18 14-8 9z" fill="#b6c6d8" />
      <path d="M47 39l3-6 3 6 6 3-6 3-3 6-3-6-6-3z" fill="#ffd36b" />
    </>
  ),
  missions: (
    <>
      <rect x="12" y="10" width="40" height="46" rx="7" fill="#fffaf0" />
      <rect x="23" y="5" width="18" height="10" rx="3" fill="#9fd3f0" />
      <path d="M20 27l4 4 7-8M20 42l4 4 7-8" stroke="#4fb38c" />
      <path d="M36 28h9M36 43h9" />
    </>
  ),
  mail: (
    <>
      <rect x="7" y="15" width="50" height="36" rx="7" fill="#fffaf0" />
      <path d="M9 19l23 17 23-17" fill="none" />
      <path d="M32 47c-5-3-7-6-5-8 2-2 4-1 5 1 1-2 3-3 5-1 2 2 0 5-5 8z" fill="#ff8fab" />
    </>
  ),
  coin: (
    <>
      <circle cx="32" cy="32" r="24" fill="#ffd36b" />
      <circle cx="32" cy="32" r="17" fill="#ffe89a" />
      <path d="M27 44V21h8a6 6 0 0 1 0 12h-8M23 27h18M23 31h18" stroke="#a8740f" />
    </>
  ),
  star: <path d="M32 7l7.6 15.6 17 2.4-12.4 12 3 17-15.2-8.1L16.8 54l3-17L7.4 25l17-2.4z" fill="#ffd36b" />,
  clock: (
    <>
      <circle cx="32" cy="33" r="23" fill="#fffaf0" />
      <path d="M32 20v13l9 6" />
      <circle cx="32" cy="33" r="2.5" fill={INK} stroke="none" />
    </>
  ),
  people: (
    <>
      <path d="M13 56c0-12 9-18 19-18s19 6 19 18z" fill="#9fe0c4" />
      <circle cx="32" cy="24" r="11" fill="#ffe3cc" />
      <path d="M21 22c1-11 21-12 22 0-7-4-15-4-22 0z" fill="#e7894f" />
    </>
  ),
  pause: (
    <>
      <rect x="18" y="15" width="10" height="34" rx="4" fill="#fffaf0" />
      <rect x="36" y="15" width="10" height="34" rx="4" fill="#fffaf0" />
    </>
  ),
  sun: (
    <>
      <circle cx="32" cy="32" r="12" fill="#ffd36b" />
      <path d="M32 7v7M32 50v7M7 32h7M50 32h7M14 14l5 5M45 45l5 5M14 50l5-5M45 19l5-5" />
    </>
  ),
  moon: (
    <>
      <path d="M41 8a24 24 0 1 0 15 37A20 20 0 0 1 41 8z" fill="#ffe27a" />
      <path d="M47 15l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="#fffaf0" />
    </>
  ),
  box: (
    <>
      <path d="M8 22l24-10 24 10v24L32 56 8 46z" fill="#e9b07a" />
      <path d="M8 22l24 10 24-10M32 32v24" fill="none" />
      <path d="M20 17l24 10" stroke="#fffaf0" strokeWidth="4" />
    </>
  ),
  card: (
    <>
      <rect x="6" y="15" width="52" height="34" rx="6" fill="#9fd3f0" />
      <path d="M6 24h52" strokeWidth="6" stroke="#4a6fa0" />
      <rect x="13" y="34" width="10" height="8" rx="2" fill="#ffd36b" />
      <path d="M30 40h20" />
    </>
  ),
  cash: (
    <>
      <rect x="5" y="17" width="54" height="30" rx="5" fill="#a6e3c8" />
      <circle cx="32" cy="32" r="8" fill="#fffaf0" />
      <path d="M13 24v16M51 24v16" />
    </>
  ),
  bag: (
    <>
      <path d="M12 22h40l-3 32H15z" fill="#fffaf0" />
      <path d="M23 22v-4a9 9 0 0 1 18 0v4" fill="none" />
      <path d="M22 36c3 4 17 4 20 0" stroke="#4fb38c" />
    </>
  ),
  scanner: (
    <>
      <path d="M8 22h30l6 8-6 8H22l-4 16h-9l3-16H8z" fill="#b6c6d8" />
      <path d="M46 20l12-5M46 30h13M46 40l12 5" stroke="#ff6b6b" />
    </>
  ),
  drawer: (
    <>
      <rect x="6" y="20" width="52" height="30" rx="5" fill="#e9b07a" />
      <rect x="12" y="26" width="12" height="10" rx="2" fill="#a6e3c8" /><rect x="26" y="26" width="12" height="10" rx="2" fill="#c8b6f0" /><rect x="40" y="26" width="12" height="10" rx="2" fill="#ffd36b" />
      <path d="M26 44h12" />
    </>
  ),
  undo: <path d="M22 18L10 30l12 12M11 30h26a14 14 0 0 1 0 28h-6" fill="none" />,
  check: <path d="M14 34l12 12 24-26" fill="none" strokeWidth="6" />,
  back: <path d="M38 14L20 32l18 18" fill="none" strokeWidth="6" />,
  wand: (
    <>
      <path d="M12 52l26-26" strokeWidth="6" />
      <path d="M44 8l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5zM54 30l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffd36b" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('inline-block size-6 shrink-0', className)}
      fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}
