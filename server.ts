// Sunny Aisles server: serves the built game (dist/) and hosts online co-op rooms.
// No runtime npm dependencies: includes a minimal WebSocket implementation (RFC 6455, text frames).
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Socket } from 'node:net';
import { createGame, addPlayer, removePlayer, command, step, serialize } from './shared/sim.ts';
import type { GameState } from './shared/types.ts';
import { MAX_PLAYERS, PLAYER_COLORS, W, H } from './shared/data.ts';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');   // the built client (`npm run build`)
const DEV = !!process.env.SA_DEV;       // `npm run dev`: Vite serves the pages, this process only runs co-op
const PORT = Number(process.env.PORT) || 3000;
const TICK = 1 / 20;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webp': 'image/webp',
};
if (!DEV && !fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('No built client in dist/. Run `npm run build` first (or `npm run dev` while working).');
  process.exit(1);
}

// ---------------------------------------------------------------- static files
const server = http.createServer((req, res) => {
  // Health check for Docker / reverse proxies.
  const url = req.url ?? '/';
  if (url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) }));
  }
  if (DEV) { res.writeHead(404); return res.end('Dev mode: open the Vite server (http://localhost:5173)'); }
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.normalize(path.join(DIST, urlPath));
  if (!file.startsWith(DIST + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    // Vite puts content hashes in asset names, so those can be cached for good; pages must revalidate.
    const cache = urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache });
    res.end(data);
  });
});

// ---------------------------------------------------------------- tiny WebSocket
class Conn {
  socket: Socket;
  buf: Buffer = Buffer.alloc(0);
  frags: Buffer[] = [];
  onmessage: (msg: string) => void = () => {};
  onclose: () => void = () => {};
  closed = false;
  constructor(socket: Socket) {
    this.socket = socket;
    socket.on('data', (d: Buffer) => this._data(d));
    socket.on('close', () => this._close());
    socket.on('error', () => this._close());
  }
  _close() { if (!this.closed) { this.closed = true; this.onclose(); } }
  _data(chunk: Buffer): void {
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1];
      const fin = (b0 & 0x80) !== 0, op = b0 & 0x0f, masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 16 || !masked) { this.socket.destroy(); return; } // clients must mask; cap message size
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4);
      const payload = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);
      if (op === 0x8) { this._frame(0x8, Buffer.alloc(0)); this.socket.end(); return this._close(); }
      if (op === 0x9) { this._frame(0xA, payload); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) {
        this.frags.push(payload);
        if (fin) {
          const msg = Buffer.concat(this.frags).toString('utf8');
          this.frags = [];
          try { this.onmessage(msg); } catch (e) { console.error('message error', e); }
        }
      }
    }
  }
  _frame(op: number, payload: Buffer): void {
    if (this.closed || this.socket.destroyed) return;
    const len = payload.length;
    let head;
    if (len < 126) head = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    this.socket.write(Buffer.concat([head, payload]));
  }
  send(str: string): void { this._frame(0x1, Buffer.from(str, 'utf8')); }
}

server.on('upgrade', (req: http.IncomingMessage, duplex) => {
  const socket = duplex as Socket;   // node:http upgrades always hand over a net.Socket
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  handleClient(new Conn(socket));
});

// ---------------------------------------------------------------- rooms
interface Room { code: string; state: GameState; clients: Map<string, Conn>; emptySince: number }
const rooms = new Map<string, Room>();
let nextPlayer = 1;

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do { code = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (rooms.has(code));
  return code;
}

const MAX_ROOMS = 200;
const MSG_PER_SEC = 120;   // generous: position updates are 20/s, commands are a few per second

// A message from a client. Unchecked: every field is validated before use.
type ClientMsg = { t?: unknown; room?: unknown; name?: unknown; color?: unknown; look?: unknown; shop?: unknown; x?: unknown; y?: unknown; fx?: unknown; fy?: unknown; ax?: unknown; ay?: unknown; [k: string]: unknown };

function handleClient(conn: Conn) {
  let room: Room | null = null, pid = '';
  let budget = MSG_PER_SEC, strikes = 0;
  const refill = setInterval(() => { budget = MSG_PER_SEC; }, 1000);
  conn.socket.on('close', () => clearInterval(refill));

  conn.onmessage = (raw: string) => {
    // Drop floods; disconnect clients that keep flooding.
    if (--budget < 0) { if (budget === -1 && ++strikes > 5) conn.socket.destroy(); return; }
    let msg: ClientMsg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;

    if (!room) {
      if (msg.t === 'create') {
        if (rooms.size >= MAX_ROOMS) return conn.send(JSON.stringify({ t: 'error', text: 'The server is full right now, try again later' }));
        const code = makeCode();
        room = { code, state: createGame(), clients: new Map(), emptySince: 0 };
        rooms.set(code, room);
        console.log(`room ${code} created`);
      } else if (msg.t === 'join') {
        const r = rooms.get(String(msg.room || '').toUpperCase());
        if (!r) return conn.send(JSON.stringify({ t: 'error', text: 'Room not found' }));
        if (r.clients.size >= MAX_PLAYERS) return conn.send(JSON.stringify({ t: 'error', text: 'Room is full (4 players)' }));
        room = r;
      } else return;
      pid = 'p' + nextPlayer++;
      const used = Object.values(room.state.players).map(p => p.color);
      const asked = PLAYER_COLORS.find(c => c === msg.color && !used.includes(c));
      const color = asked ?? PLAYER_COLORS.find(c => !used.includes(c)) ?? PLAYER_COLORS[0];
      const p = addPlayer(room.state, pid, msg.name, color, msg.look);
      if (msg.t === 'create' && typeof msg.shop === 'string' && msg.shop.trim()) room.state.shopName = msg.shop.trim().slice(0, 18);
      room.clients.set(pid, conn);
      room.emptySince = 0;
      room.state.events.push({ type: 'toast', text: `${p.name} joined the shop 👋` });
      conn.send(JSON.stringify({ t: 'welcome', you: pid, room: room.code }));
      return;
    }

    const p = room.state.players[pid];
    if (!p) return;
    if (msg.t === 'pos') {
      // Co-op: trust the client's own movement (it runs the same collision code) but keep it in bounds.
      const x = Number(msg.x), y = Number(msg.y);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        p.x = Math.min(W - 1, Math.max(1, x)); p.y = Math.min(H - 0.5, Math.max(1, y));
      }
      const unit = (v: unknown): v is -1 | 0 | 1 => v === -1 || v === 0 || v === 1;
      if (unit(msg.fx) && unit(msg.fy)) { p.fx = msg.fx; p.fy = msg.fy; }
      const ax = Number(msg.ax), ay = Number(msg.ay);
      if (Number.isFinite(ax) && Number.isFinite(ay) && Math.abs(ax) <= 1 && Math.abs(ay) <= 1) { p.ax = ax; p.ay = ay; }
    } else if (msg.t === 'cmd') {
      command(room.state, pid, msg);
    }
  };

  conn.onclose = () => {
    if (!room) return;
    const name = room.state.players[pid]?.name;
    removePlayer(room.state, pid);
    room.clients.delete(pid);
    room.state.events.push({ type: 'toast', text: `${name} left` });
    if (room.clients.size === 0) room.emptySince = Date.now();
  };
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.clients.size === 0) {
      if (now - room.emptySince > 10 * 60 * 1000) { rooms.delete(room.code); console.log(`room ${room.code} closed`); }
      continue;
    }
    step(room.state, TICK);
    const msg = serialize(room.state, { t: 's' });
    room.state.events = [];
    for (const c of room.clients.values()) c.send(msg);
  }
}, TICK * 1000);

// Exit promptly on `docker stop` / Ctrl+C. Rooms live in memory, so they end with the process.
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { console.log(`${sig}: shutting down`); process.exit(0); });

server.listen(PORT, () => {
  console.log(`🛒 Sunny Aisles running at http://localhost:${PORT}`);
});
