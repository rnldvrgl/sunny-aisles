// Drawn peso notes and coins for the cash drawer. Each value has its own colour so it can be told apart
// at a glance (in the spirit of real peso colours, not copies of the real designs).
import { cn } from '@/lib/utils';
import { DENOMS } from '../../../shared/data.ts';

const INK = '#4a3529';
export const NOTE_MIN = 50;   // ₱50 and up are notes; below are coins

const NOTE_COLOR: Record<number, [string, string]> = {
  1000: ['#8fc3f0', '#3f6fa8'],
  500: ['#ffe07a', '#9a7414'],
  200: ['#a6e3a8', '#3f8a4a'],
  100: ['#c8b6f0', '#5a4396'],
  50: ['#ffab9e', '#a8443a'],
};
const COIN_COLOR: Record<string, [string, string, number]> = {   // face, rim, size (px at 1×)
  '20': ['#f2d58a', '#b9b9c2', 46],
  '10': ['#f2d58a', '#c9c9d2', 42],
  '5': ['#f6e19a', '#c8a64a', 38],
  '1': ['#e3e3ea', '#a6a6b2', 34],
  '0.25': ['#f0d49a', '#b98a3c', 28],
};

export const label = (v: number) => (v >= 1 ? '₱' + v.toLocaleString('en-US') : `${Math.round(v * 100)}¢`);

export function Note({ value, className }: { value: number; className?: string }) {
  const [fill, ink] = NOTE_COLOR[value] ?? ['#eee', INK];
  return (
    <svg viewBox="0 0 120 60" className={cn('h-auto w-24', className)} aria-label={label(value)}>
      <rect x="2" y="2" width="116" height="56" rx="7" fill={fill} stroke={INK} strokeWidth="3" />
      <rect x="9" y="9" width="102" height="42" rx="4" fill="none" stroke={ink} strokeOpacity=".35" strokeWidth="2" />
      <circle cx="88" cy="30" r="13" fill="#fffaf0" fillOpacity=".7" stroke={ink} strokeOpacity=".4" strokeWidth="2" />
      <text x="15" y="25" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="13" fill={ink}>₱</text>
      <text x="44" y="40" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="20" fill={ink}>{value.toLocaleString('en-US')}</text>
    </svg>
  );
}

export function Coin({ value, className }: { value: number; className?: string }) {
  const [face, rim, size] = COIN_COLOR[String(value)] ?? ['#ddd', '#999', 36];
  return (
    <svg viewBox="0 0 60 60" style={{ width: size, height: size }} className={cn('shrink-0', className)} aria-label={label(value)}>
      <circle cx="30" cy="30" r="27" fill={rim} stroke={INK} strokeWidth="3" />
      <circle cx="30" cy="30" r="19" fill={face} />
      <text x="30" y="36" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize={value >= 1 ? 17 : 14} fill={INK}>
        {value >= 1 ? value : '25'}
      </text>
    </svg>
  );
}

export function Money({ value, className }: { value: number; className?: string }) {
  return value >= NOTE_MIN ? <Note value={value} className={className} /> : <Coin value={value} className={className} />;
}

// Split an amount into notes and coins, biggest first (how a customer hands it over).
export function breakDown(amount: number): number[] {
  const out: number[] = [];
  let left = Math.round(amount * 100);
  for (const d of DENOMS) {
    const c = Math.round(d * 100);
    while (left >= c) { out.push(d); left -= c; }
  }
  return out;
}
