// The game's hand-drawn SVG icons (client/art.js), as a React element. No emoji in the UI.
import { icon } from '../../art.js';
import { cn } from '@/lib/utils';

export type IconName = 'till' | 'truck' | 'staff' | 'notebook' | 'hammer' | 'missions' | 'mail' | 'coin' | 'star' | 'clock' | 'people' | 'pause' | 'sun' | 'moon' | 'box';

export function Icon({ name, className }: { name: IconName; className?: string }) {
  // icon() returns trusted, static SVG markup from art.js.
  return <span aria-hidden className={cn('inline-block size-6 shrink-0 [&>svg]:size-full', className)} dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}
