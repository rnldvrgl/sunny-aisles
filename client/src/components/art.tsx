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
const escapeHtml = (t: string) => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
// Text with emoji drawn as the game's icons (🎪 → tent icon, product emoji → product art).
export function Text({ children, className }: { children: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: iconize(escapeHtml(children)) }} />;
}
