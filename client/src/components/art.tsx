// The game's own drawn icons and product art (from client/art.js), for use in React.
// The HTML comes from our own art code, never from players, so setting it directly is safe;
// player text goes through <Text>, which escapes it before turning emoji into drawn icons.
import { productURL, icon, iconize } from '../../art.js';
import { cn } from '@/lib/utils';

export function GameIcon({ name, className }: { name: string; className?: string }) {
  return <span className={cn('ico', className)} aria-hidden dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}
export function ProductImg({ id, className }: { id: string; className?: string }) {
  return <img className={cn('pi', className)} src={productURL(id)} alt="" draggable={false} />;
}
// Friendship hearts: `n` filled out of `of`, empty ones faded (the emoji 💛 and 🤍 both draw as the same icon).
export function Hearts({ n, of, className }: { n: number; of: number; className?: string }) {
  return (
    <span className={cn('inline-flex gap-0.5 align-middle', className)} aria-label={`${n} of ${of} hearts`}>
      {Array.from({ length: of }, (_, i) => <GameIcon key={i} name="heart" className={cn('!size-[1.1em] [&_img]:size-full [&_svg]:size-full', i >= n && 'opacity-35 grayscale')} />)}
    </span>
  );
}
const escapeHtml = (t: string) => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
// Text with emoji drawn as the game's icons (🎪 → tent icon, product emoji → product art).
export function Text({ children, className }: { children: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: iconize(escapeHtml(children)) }} />;
}
