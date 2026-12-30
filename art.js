// Four Winds Rising: pixel art. Everything here is drawn in code at 320x180.
const VW = 320, VH = 180, TS = 16;

// One 16-color palette per element. Effects only ever use these colors.
const PAL = {
  water: ['#061a2e', '#0a2c4a', '#0d4068', '#115a8a', '#1877a8', '#2396c2', '#38b4d6', '#5ccfe2', '#8ae4ec', '#b9f3f4', '#e4fdfc', '#0b4450', '#116470', '#1c8a8c', '#40b3a6', '#86dcc8'],
  earth: ['#1c120d', '#2e1d13', '#432a1a', '#5b3a22', '#754c2b', '#916237', '#ad7c48', '#c79a62', '#dfbd8a', '#f3dfb6', '#1c2a16', '#2d4420', '#43632c', '#5f863a', '#85aa4d', '#b4cf72'],
  fire: ['#2a0a0c', '#4a0f10', '#701512', '#981e14', '#c02c16', '#de431a', '#f05f1f', '#f97e28', '#ff9d38', '#ffbb4e', '#ffd66e', '#ffeb9c', '#fff8d6', '#5e1024', '#8c1a30', '#b82c3c'],
  air: ['#23272f', '#343a45', '#484f5c', '#5e6673', '#767f8c', '#8f98a4', '#a7b0ba', '#bdc5cd', '#d0d7dd', '#e0e5e9', '#edf1f3', '#f7f9fa', '#ffffff', '#c9d3dc', '#9fadb9', '#6f7e8c'],
};
const ELS = ['water', 'earth', 'fire', 'air'];
const EL = {
  water: { name: 'Water', deep: '#0d4068', dark: '#1877a8', main: '#38b4d6', light: '#b9f3f4' },
  earth: { name: 'Earth', deep: '#2d4420', dark: '#754c2b', main: '#85aa4d', light: '#dfbd8a' },
  fire: { name: 'Fire', deep: '#701512', dark: '#c02c16', main: '#f97e28', light: '#ffeb9c' },
  air: { name: 'Air', deep: '#484f5c', dark: '#8f98a4', main: '#d0d7dd', light: '#ffffff' },
};
const INK = '#17101f', ROT = '#e04fc4', ROT2 = '#ffb0ee', ROTD = '#7c2a80';

// ---------- primitives (whole pixels only) ----------
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
function disc(g, x, y, r, c) {
  g.fillStyle = c; x = Math.round(x); y = Math.round(y);
  const n = Math.floor(r);
  for (let i = -n; i <= n; i++) { const w = Math.floor(Math.sqrt(r * r - i * i) + .3); g.fillRect(x - w, y + i, w * 2 + 1, 1); }
}
function oval(g, x, y, rx, ry, c) {
  g.fillStyle = c; x = Math.round(x); y = Math.round(y);
  for (let i = -Math.floor(ry); i <= ry; i++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (i * i) / (ry * ry))) + .3); g.fillRect(x - w, y + i, w * 2 + 1, 1); }
}
function line(g, x0, y0, x1, y1, w, c) {
  g.fillStyle = c;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), o = (w - 1) / 2;
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n - o), Math.round(y0 + (y1 - y0) * i / n - o), w, w);
}
function tri(g, ax, ay, bx, by, cx, cy, c) {
  g.fillStyle = c;
  const y0 = Math.round(Math.min(ay, by, cy)), y1 = Math.round(Math.max(ay, by, cy)), E = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]];
  for (let y = y0; y <= y1; y++) {
    let lo = 1e9, hi = -1e9;
    for (const [x0, a, x1, b] of E) {
      if (y < Math.min(a, b) - .5 || y > Math.max(a, b) + .5) continue;
      const t = a === b ? 0 : Math.max(0, Math.min(1, (y - a) / (b - a))), x = x0 + (x1 - x0) * t;
      lo = Math.min(lo, x); hi = Math.max(hi, x); if (a === b) { lo = Math.min(lo, x1); hi = Math.max(hi, x1); }
    }
    if (hi >= lo) g.fillRect(Math.round(lo), y, Math.round(hi) - Math.round(lo) + 1, 1);
  }
}
const rnd = s => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

// ---------- text: Tiny5 by Gissio, SIL Open Font License 1.1, as bitmaps ----------
const FONT = (() => {
  const raw = '2000000000000000000200010101000100000040005050000000000006000a1f0a1f0a00000040002060304030200005000009040209000000500020502050a000000200010100000000000030002010101020000003000102020201000000400020702050000000040000020702000000002000000000001010000400000007000000000020000000000010000003000202010101000000400020505050200000040002030202020000004000304020107000000400030402040300000040004060507040000004000701030403000000400060103050200000040007040202020000004000205020502000000400020506040300000020000010000010000002000001000001010000400040201020400000040000070007000000004000102040201000000400030402000200000050006090d010600000050006090f09090000005000709070907000000500060901090600000050007090909070000005000f0107010f0000005000f010701010000005000e010d090e00000050009090f0909000000200010101010100000040004040405020000005000905030509000000500010101010f000000600111b151111000000500090b0d090900000050006090909060000005000709070101000000500060909090608000050007090709090000005000e0106080700000040007020202020000005000909090906000000600110a0a04040000006001515150a0a000000600110a040a11000000600110a0404040000005000f0402010f000000300030101010300000030001010202020000003000302020203000000400020500000000000040000000000070000003010200000000000000400000605050600000040001030505030000004000006010106000000400040605050600000040000020701060000003000201030101000000400000605050603000040001030505050000002010001010101000000302000202020201000040001050305050000002000101010101000000600000f1515150000004000003050505000000400000205050200000040000030505030100004000006050506040000300000301010100000040000060304030000003000103010102000000400000505050600000040000050502020000006000015150a0a00000040000050205050000004000005050502010000400000702010700000040006020102060000002000101010101000000400030204020300000050000000a0500000000', o = {};
  for (let i = 0; i < 95; i++) { const s = raw.substr(i * 19, 19); o[String.fromCharCode(32 + i)] = [parseInt(s[0], 36), ...Array.from({ length: 9 }, (_, k) => parseInt(s.substr(1 + k * 2, 2), 16))]; }
  o['\u2190'] = [6, 0, 0, 4, 2, 31, 2, 4, 0, 0]; o['\u2192'] = [6, 0, 0, 4, 8, 31, 8, 4, 0, 0];
  return o;
})();
const textW = s => [...s].reduce((a, c) => a + (FONT[c] || FONT['?'])[0], 0);
const tcache = new Map();
function text(g, s, x, y, c = '#fff', { align = 0, scale = 1, edge = INK } = {}) {
  s = String(s); const key = s + '|' + c + '|' + scale + '|' + edge;
  let t = tcache.get(key);
  if (!t) {
    if (tcache.size > 400) tcache.clear();
    const w = textW(s), a = mk((w + 3) * scale, 12 * scale), k = a.getContext('2d');
    const put = (ox, oy, col) => { let cx = 0; k.fillStyle = col; for (const ch of s) { const f = FONT[ch] || FONT['?']; for (let r = 0; r < 9; r++) for (let b = 0; b < 8; b++) if (f[r + 1] >> b & 1) k.fillRect((cx + b + 1) * scale + ox, (r + 1) * scale + oy, scale, scale); cx += f[0]; } };
    if (edge) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) put(i, j, edge);
    put(0, 0, c); t = { c: a, w: w * scale }; tcache.set(key, t);
  }
  g.drawImage(t.c, Math.round(x - t.w * align / 2) - scale, Math.round(y) - scale * 2);
  return t.w;
}
function wrap(s, w) { const out = []; let l = ''; for (const q of s.split(' ')) { const n = l ? l + ' ' + q : q; if (textW(n) > w && l) { out.push(l); l = q; } else l = n; } out.push(l); return out; }

// ---------- sprite stage: draw a puppet, tint it, give it a dark outline ----------
const SW = 176, SH = 140, SX = 88, SY = 116;
const stA = mk(SW, SH), sA = stA.getContext('2d'), stB = mk(SW, SH), sB = stB.getContext('2d');
function sprite(g, x, y, face, fn, { tint, amt = 1, edge = INK } = {}) {
  sA.setTransform(1, 0, 0, 1, 0, 0); sA.globalCompositeOperation = 'source-over'; sA.clearRect(0, 0, SW, SH);
  // The +1 keeps mirrored pixels on the same grid as unmirrored ones.
  sA.setTransform(face, 0, 0, 1, SX + (face < 0 ? 1 : 0), SY); fn(sA); sA.setTransform(1, 0, 0, 1, 0, 0);
  if (tint) { sA.globalCompositeOperation = 'source-atop'; sA.globalAlpha = amt; sA.fillStyle = tint; sA.fillRect(0, 0, SW, SH); sA.globalAlpha = 1; }
  x = Math.round(x) - SX; y = Math.round(y) - SY;
  if (edge) {
    sB.globalCompositeOperation = 'source-over'; sB.clearRect(0, 0, SW, SH); sB.drawImage(stA, 0, 0);
    sB.globalCompositeOperation = 'source-in'; sB.fillStyle = edge; sB.fillRect(0, 0, SW, SH);
    g.drawImage(stB, x + 1, y); g.drawImage(stB, x - 1, y); g.drawImage(stB, x, y + 1); g.drawImage(stB, x, y - 1);
  }
  g.drawImage(stA, x, y);
}
function bitmap(g, rows, x, y, pal) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); } } }); }

// ---------- the bender ----------
// Pose: hip, shoulder, front elbow/hand, back elbow/hand, front knee/foot, back knee/foot.
const POSE = {
  idle: [0, -10, 0, -17, 3, -13, 5, -15, -3, -13, -1, -12, 2, -5, 3, 0, -2, -5, -3, 0],
  idle2: [0, -9, 0, -16, 3, -12, 5, -14, -3, -12, -1, -11, 3, -5, 3, 0, -3, -5, -3, 0],
  jump: [0, -11, 1, -18, 5, -20, 7, -23, -4, -17, -7, -19, 4, -9, 3, -4, -2, -6, -5, -2],
  fall: [0, -11, 0, -18, 5, -20, 8, -21, -5, -20, -8, -22, 3, -7, 5, -3, -3, -6, -4, -1],
  glide: [-1, -12, 3, -17, 7, -20, 11, -22, -1, -20, -5, -23, -5, -10, -9, -8, -5, -11, -10, -11],
  hurt: [0, -10, -3, -16, 1, -18, 4, -20, -6, -19, -8, -16, 3, -6, 5, -1, -1, -5, -2, 0],
  guard: [-1, -9, 0, -16, 5, -17, 6, -21, 4, -13, 7, -16, 4, -6, 5, 0, -4, -5, -6, 0],
  sleep: [0, -3, -8, -4, -5, -2, -2, -2, -9, -2, -6, -1, 5, -4, 10, -1, 5, -2, 10, -1],
  whip0: [-1, -10, -2, -17, -6, -19, -8, -23, 2, -14, 5, -15, 3, -5, 4, 0, -4, -5, -5, 0],
  whip1: [2, -9, 4, -16, 8, -17, 12, -17, -1, -15, -5, -17, 6, -5, 7, 0, -3, -4, -6, 0],
  stomp0: [0, -12, -1, -19, 4, -22, 5, -26, -5, -22, -6, -26, 5, -14, 5, -8, -1, -6, -1, 0],
  stomp1: [0, -7, 1, -14, 6, -11, 8, -7, -5, -11, -7, -8, 6, -6, 7, 0, -6, -5, -7, 0],
  heave0: [0, -8, 1, -15, 4, -9, 5, -4, -1, -9, 0, -4, 5, -6, 5, 0, -5, -4, -6, 0],
  heave1: [1, -10, 3, -17, 8, -20, 12, -22, 7, -16, 11, -18, 5, -6, 6, 0, -3, -4, -6, 0],
  jab1: [2, -9, 3, -16, 7, -16, 12, -16, -1, -13, 2, -14, 6, -5, 6, 0, -3, -4, -6, 0],
  jab2: [2, -9, 4, -16, 3, -13, 5, -15, 8, -15, 13, -15, 6, -5, 6, 0, -3, -4, -6, 0],
  kick: [0, -11, -3, -17, 1, -17, 4, -19, -6, -14, -8, -12, 6, -14, 13, -16, -1, -5, -1, 0],
  dash: [-1, -10, -4, -15, -1, -17, 1, -20, -8, -15, -10, -12, 5, -10, 12, -9, -5, -7, -3, -4],
  spin: [0, -10, 0, -17, 5, -18, 10, -18, -5, -17, -10, -16, 3, -6, 2, -1, -3, -5, -4, -1],
  gust: [2, -9, 4, -16, 9, -18, 13, -20, 9, -14, 13, -13, 6, -5, 7, 0, -3, -4, -6, 0],
  surge: [0, -12, 0, -19, 5, -23, 8, -27, -5, -23, -8, -27, 2, -7, 2, -2, -2, -7, -3, -2],
};
function runPose(f) { // six-frame run
  const a = f / 6 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), b = Math.abs(s) * -1.5;
  const leg = (s, c) => [3 * s + 1, -5 - Math.max(0, c) * 2, 6 * s - (c > 0 ? 1 : 0), -Math.max(0, c) * 4];
  return [1, -10 + b, 3, -17 + b, 3 - 4 * s, -13 + b, 5 - 6 * s, -13 + b - Math.max(0, -s) * 3, 3 + 4 * s, -13 + b, 5 + 6 * s, -13 + b - Math.max(0, s) * 3, ...leg(s, c), ...leg(-s, -c)];
}
const mixPose = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const HEAD = ['...hhhh..', '.hhHhhhh.', 'hhHhhhhhh', 'hhhhwhhwh', 'hhhwhssss', 'hhhssssEs', '.hhSsssEs', '..SSssss.', '...Ssss..'];
function bender(g, P, el, { blink, glow, sleep } = {}) {
  const E = EL[el] || { deep: '#4a3d5c', dark: '#6b5a7e', main: '#a08fb0', light: '#d8cbe0' };
  const skin = '#f2b68c', skinD = '#c77f62', cl = glow ? '#fffbe8' : '#efe3cf', clD = glow ? E.light : '#bfa79c', pants = glow ? E.dark : '#5c4b70', boot = '#3b2b47';
  const [hx, hy, sx, sy, a, b, c, d, e, f, h, i, j, k, l, m, n, o, p, q] = P;
  line(g, sx - 1, sy + 1, e, f, 2, clD); line(g, e, f, h, i, 2, skinD); R(g, h - 1, i - 1, 2, 2, E.dark);
  line(g, hx - 1, hy, n, o, 3, '#46385a'); line(g, n, o, p, q - 2, 2, '#46385a'); R(g, p - 1, q - 2, 4, 2, boot); R(g, p - 1, q - 4, 3, 2, E.dark);
  line(g, hx + 1, hy, j, k, 3, pants); line(g, j, k, l, m - 2, 2, pants); R(g, l - 1, m - 2, 4, 2, boot); R(g, l - 1, m - 4, 3, 2, E.main);
  line(g, hx, hy, sx, sy + 1, 6, cl); line(g, hx - 2, hy, sx - 2, sy + 1, 2, clD);
  line(g, sx + 1, sy, hx + 2, hy - 1, 1, E.main);
  R(g, hx - 3, hy - 1, 7, 2, E.dark); R(g, hx - 3, hy + 1, 6, 2, cl); R(g, hx + 1, hy, 2, 4, E.main);
  const lean = Math.round((sx - hx) * .4), hdx = Math.round(sx) - 4 + lean, hdy = Math.round(sy) - 9;
  if (sleep) { g.save(); g.translate(Math.round(sx) - 8, Math.round(sy) + 4); g.rotate(-Math.PI / 2); }
  bitmap(g, HEAD, sleep ? 0 : hdx, sleep ? -2 : hdy, { h: '#2b2342', H: '#4b3f6e', w: glow ? '#fff' : E.light, s: skin, S: skinD, E: blink || sleep ? skinD : glow ? '#fff' : '#1c1430' });
  if (sleep) g.restore();
  else R(g, sx - 3, sy - 1, 7, 2, E.main), R(g, sx - 3, sy, 3, 1, E.dark);
  line(g, sx + 1, sy + 2, a, b, 2, cl); line(g, a, b, c, d, 2, skin); R(g, c - 1, d - 1, 3, 3, skin); R(g, (a + c) / 2, (b + d) / 2, 2, 2, E.main);
}

// ---------- spirits ----------
function husk(g, e, t) {
  const w = e.st === 'walk' ? Math.sin(t * 9) : 0, wind = e.st === 'wind', hit = e.st === 'strike', d = '#33234d', b = '#4a3570', l = '#6d53a0';
  const lean = wind ? -3 : hit ? 5 : 1;
  line(g, -2, -9, -3 - w * 4, -1, 3, d); line(g, 2, -9, 3 + w * 4, -1, 3, b); R(g, -5 - w * 4, -2, 4, 2, d); R(g, 2 + w * 4, -2, 4, 2, b);
  if (wind) { line(g, lean, -17, -9, -23, 2, d); line(g, -9, -23, -7, -30, 2, d); } else line(g, lean, -16, -4, -8, 2, d);
  disc(g, lean * .4, -12, 5, b); disc(g, lean, -16, 5, b); line(g, lean - 4, -18, lean + 1, -20, 2, l); R(g, -2, -12, 4, 1, ROTD); R(g, -1, -14, 3, 1, ROTD);
  const hx = lean + 4, hy = -21; disc(g, hx, hy, 5, d); tri(g, hx - 4, hy - 3, hx - 7, hy - 9, hx, hy - 4, d); tri(g, hx + 1, hy - 4, hx + 3, hy - 9, hx + 5, hy - 2, d);
  R(g, hx - 1, hy - 3, 6, 7, '#eadfce'); R(g, hx - 1, hy + 2, 6, 2, '#b9a7a4'); R(g, hx + 1, hy - 1, 1, 2, wind ? '#fff' : ROT); R(g, hx + 4, hy - 1, 1, 2, wind ? '#fff' : ROT); R(g, hx + 2, hy - 3, 1, 2, ROTD);
  if (wind) { line(g, lean + 1, -16, -2, -25, 3, b); line(g, -2, -25, 2, -33, 3, l); for (let i = 0; i < 3; i++) R(g, 0 + i * 2, -36, 1, 3, ROT2); }
  else if (hit) { line(g, lean, -16, 12, -14, 3, b); line(g, 12, -14, 18, -9, 3, l); for (let i = 0; i < 3; i++) R(g, 19, -11 + i * 2, 3, 1, ROT2); }
  else { line(g, lean + 1, -16, 6, -11, 2, b); line(g, 6, -11, 8 + w, -6, 2, l); R(g, 8 + w, -5, 1, 2, ROT2); R(g, 10 + w, -5, 1, 2, ROT2); }
}
function slinger(g, e, t) {
  const f = Math.round(Math.sin(t * 3) * 2) - 4, wind = e.st === 'wind', d = '#3a1f47', b = '#5b3166', l = '#8a4f8e';
  tri(g, 0, -22 + f, -8, -1 + f, 7, -2 + f, b); tri(g, -1, -20 + f, -8, -1 + f, -3, -2 + f, d);
  for (let i = -7; i < 7; i += 3) R(g, i, -1 + f + Math.round(Math.sin(t * 5 + i)), 2, 3, d);
  disc(g, 1, -22 + f, 6, b); tri(g, -4, -24 + f, -9, -30 + f, 2, -28 + f, b); line(g, -4, -26 + f, 2, -28 + f, 1, l); disc(g, 3, -21 + f, 4, INK);
  R(g, 2, -22 + f, 2, 2, wind ? '#fff' : ROT); R(g, 5, -22 + f, 2, 2, wind ? '#fff' : ROT);
  const hx = wind ? 5 : 9, hy = wind ? -34 : -13; line(g, 2, -16 + f, hx, hy + f, 2, l);
  if (e.st !== 'recover') { const r = wind ? 2 + Math.min(3, e.t * 5) : 2; disc(g, hx, hy + f - 3, r + 1, ROTD); disc(g, hx, hy + f - 3, r, ROT); disc(g, hx - 1, hy + f - 4, r * .4, ROT2); }
}
function shellback(g, e, t) {
  const w = e.st === 'walk' || e.st === 'strike' ? Math.sin(t * (e.st === 'strike' ? 24 : 7)) : 0, wind = e.st === 'wind', b = '#4a3570', d = '#33234d', dy = wind ? 1 : 0, bx = wind ? -3 : 0;
  for (const [x, s] of [[-8, 1], [-3, -1], [4, 1], [8, -1]]) { line(g, x + bx * .5, -6, x + w * s * 3, -1, 3, s > 0 ? b : d); R(g, x + w * s * 3 - 1, -2, 4, 2, d); }
  disc(g, 12 + bx, -9 + dy, 5, b); R(g, 12 + bx, -12 + dy, 6, 6, '#eadfce'); R(g, 12 + bx, -8 + dy, 6, 2, '#b9a7a4'); R(g, 13 + bx, -11 + dy, 2, 2, wind ? '#fff' : ROT); R(g, 16 + bx, -11 + dy, 1, 2, wind ? '#fff' : ROT);
  tri(g, 14 + bx, -13 + dy, 19 + bx, -19 + dy, 17 + bx, -12 + dy, '#cbb8a8');
  oval(g, -1 + bx, -9, 12, 7, b);
  if (e.armor > 0) {
    oval(g, -1 + bx, -11, 13, 10, '#5b5568'); oval(g, -2 + bx, -13, 10, 7, '#7d778a'); oval(g, -4 + bx, -16, 5, 3, '#a9a4b2');
    for (const [x, y] of [[-8, -10], [0, -9], [8, -10]]) { line(g, x + bx, y - 7, x + bx, y + 4, 1, '#3d3849'); }
    line(g, -13 + bx, -6, 11 + bx, -6, 2, '#c99a4b'); tri(g, -6 + bx, -19, -3 + bx, -26, 0 + bx, -20, '#a9a4b2'); tri(g, 2 + bx, -19, 6 + bx, -24, 7 + bx, -17, '#7d778a'); R(g, -9 + bx, -17, 3, 2, '#5f8f6b');
  } else { oval(g, -2 + bx, -12, 9, 5, '#6d53a0'); for (let i = -7; i < 6; i += 4) R(g, i + bx, -14, 2, 2, ROTD); }
}
function wisp(g, e, t) {
  const fl = Math.sin(t * 14), c = e.st === 'wind' ? '#fff' : ROT;
  for (let i = 0; i < 5; i++) R(g, -5 - i * 3, -9 + Math.sin(t * 9 - i) * (1 + i * .7), 3, i > 2 ? 1 : 3, i > 2 ? ROTD : '#5b3166');
  tri(g, -1, -11, -6, -14 - fl * 7, 4, -11, '#5b3166'); tri(g, 0, -11, -9, -11 - fl * 5, 0, -8, '#8a4f8e');
  disc(g, 1, -8, 4, '#3a1f47'); R(g, 0, -11, 5, 6, '#eadfce'); R(g, 1, -9, 1, 2, c); R(g, 3, -9, 1, 2, c); R(g, 2, -5, 2, 1, '#b9a7a4');
}
function warden(g, e, t) { // the boss body, drawn facing right
  const b = Math.round(Math.sin(t * 2) * 1.5), S = ['#2c2638', '#453d55', '#635a74', '#8a819a', '#b5adc0'], hurtin = e.st === 'stun', dy = b + (hurtin ? 8 : 0), arm = e.armor > 0;
  tri(g, -4, -52 + dy, -25, 0, 25, 0, S[0]); tri(g, 2, -50 + dy, -14, 0, 23, 0, S[1]); tri(g, 7, -44 + dy, 4, 0, 19, 0, S[2]);
  for (let i = -22; i < 22; i += 5) R(g, i, -3 + (i & 2), 3, 4, S[0]);
  line(g, -9, -30 + dy, 9, -6, 1, ROTD); line(g, 2, -34 + dy, -9, -10, 1, ROTD); R(g, 0, -18, 2, 3, ROT);
  oval(g, 0, -46 + dy, 21, 8, S[1]); oval(g, 2, -48 + dy, 18, 6, S[2]);
  if (arm) { oval(g, -15, -48 + dy, 9, 8, S[2]); oval(g, -16, -50 + dy, 7, 5, S[3]); oval(g, 16, -48 + dy, 9, 8, S[3]); oval(g, 15, -50 + dy, 7, 5, S[4]); line(g, -23, -43 + dy, -8, -41 + dy, 2, '#c99a4b'); line(g, 8, -41 + dy, 24, -43 + dy, 2, '#c99a4b'); R(g, -5, -40 + dy, 12, 14, S[3]); R(g, -3, -38 + dy, 8, 9, S[4]); R(g, -1, -36 + dy, 4, 5, '#c99a4b'); }
  line(g, -9, -68 + dy, -17, -78 + dy, 3, S[3]); line(g, -17, -78 + dy, -13, -88 + dy, 3, S[3]); line(g, 9, -68 + dy, 17, -78 + dy, 3, S[4]); if (!e.p2) line(g, 17, -78 + dy, 13, -88 + dy, 3, S[4]);
  oval(g, 0, -62 + dy, 13, 13, S[0]); oval(g, 1, -62 + dy, 11, 12, '#d9cdbd'); oval(g, 4, -61 + dy, 7, 9, '#f1e8d8'); R(g, -7, -56 + dy, 15, 2, '#b9a7a4');
  const ey = hurtin ? '#8a819a' : e.st === 'wind' ? '#fff' : ROT; oval(g, -4, -64 + dy, 3, 2, INK); oval(g, 7, -64 + dy, 3, 2, INK); R(g, -4, -65 + dy, 2, 2, ey); R(g, 7, -65 + dy, 2, 2, ey);
  line(g, 1, -74 + dy, 3, -68 + dy, 1, ROTD); line(g, 3, -68 + dy, 0, -63 + dy, 1, ROTD); if (e.p2) { line(g, 0, -63 + dy, 5, -55 + dy, 1, ROT); tri(g, 5, -74 + dy, 13, -68 + dy, 9, -64 + dy, S[0]); }
}
function fist(g, open, hot) {
  const S = ['#453d55', '#635a74', '#8a819a', '#b5adc0'];
  if (open) { oval(g, 0, -8, 8, 7, S[1]); for (let i = 0; i < 4; i++) line(g, -6 + i * 4, -13, -8 + i * 5, -20, 3, S[2]); line(g, 7, -6, 13, -10, 3, S[2]); disc(g, 0, -8, 3, hot ? '#fff' : ROT); }
  else { R(g, -9, -15, 18, 14, S[1]); R(g, -9, -15, 18, 4, S[2]); for (let i = 0; i < 4; i++) { R(g, -8 + i * 4, -5, 3, 5, S[2]); R(g, -8 + i * 4, -5, 3, 1, S[3]); } R(g, -9, -10, 18, 1, hot ? '#fff' : ROT); }
}

// ---------- backdrop ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hex = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16));
function paintSky(stops) {
  const c = mk(VW, VH), g = c.getContext('2d'), im = g.createImageData(VW, VH), cols = stops.map(s => hex(s[1]));
  for (let y = 0; y < VH; y++) {
    let i = 0; while (i < stops.length - 2 && y >= stops[i + 1][0]) i++;
    const t = (y - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
    for (let x = 0; x < VW; x++) { const q = t * 16 > BAYER[(y & 3) * 4 + (x & 3)] + .5 ? cols[i + 1] : cols[i], k = (y * VW + x) * 4; im.data.set([...q, 255], k); }
  }
  g.putImageData(im, 0, 0);
  // The seal of the four winds, broken into drifting quarters.
  const cx = 226, cy = 56, r = 33;
  [[-3, -3, 'water'], [4, -2, 'air'], [3, 4, 'fire'], [-3, 3, 'earth']].forEach(([ox, oy, el], q) => {
    const sx = q === 0 || q === 3 ? -1 : 1, sy = q < 2 ? -1 : 1, tone = { water: ['#cfe3ee', '#a7bfd8'], air: ['#fff3ea', '#e6cbd0'], fire: ['#ffd9b8', '#f0a98f'], earth: ['#e8dcb4', '#c7ad97'] }[el];
    for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) {
      const d = Math.hypot(x, y); if (d > r || rnd(x * 3 + y * 91 + q) > .995) continue;
      const ring = (d > 24 && d < 26.5) || (d > 11 && d < 13) || (Math.abs(x - y) < 1.2 && d > 13 && d < 24);
      g.fillStyle = ring ? tone[1] : d > r - 1.5 ? tone[1] : tone[0]; g.fillRect(cx + ox * 1.4 + sx * x | 0, cy + oy * 1.4 + sy * y | 0, 1, 1);
    }
  });
  for (let i = 0; i < 9; i++) R(g, cx - 30 + rnd(i) * 66, cy - 30 + rnd(i + 40) * 66, 1 + (i & 1), 1 + (i % 3 > 1), '#f4d9cf');
  const cloud = (x, y, w, a, b) => { for (let i = 0; i < w; i += 7) { const h = 2 + rnd(x + i) * 5 * Math.sin(i / w * Math.PI); oval(g, x + i, y, 7, h, a); } R(g, x - 5, y + 1, w + 8, 2, b); };
  cloud(12, 44, 70, '#a8638a', '#8b4f80'); cloud(120, 30, 40, '#8b4f80', '#744575'); cloud(180, 92, 90, '#f1ae94', '#d98a88'); cloud(30, 88, 60, '#e59a8e', '#c97a88');
  return c;
}
function pagoda(g, x, y, s, a, b) { // broken tower silhouettes
  for (let i = 0; i < s; i++) { const w = 26 - i * 5, yy = y - i * 17; R(g, x - w / 2 + 3, yy - 13, w - 6, 14, a); R(g, x - 2, yy - 9, 4, 9, b); tri(g, x - w / 2 - 5, yy - 12, x, yy - 19, x + w / 2 + 5, yy - 12, a); R(g, x - w / 2 - 7, yy - 13, 3, 1, a); R(g, x + w / 2 + 4, yy - 13, 3, 1, a); }
}
function paintLayer(kind) {
  const W = 640, c = mk(W, VH), g = c.getContext('2d');
  if (kind === 0) {
    for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, h = 104 + Math.sin(a * 3) * 11 + Math.sin(a * 7 + 1) * 6 + Math.abs(Math.sin(a * 11)) * -7; R(g, x, h, 1, 200, '#91547f'); if (Math.sin(a * 11) > .2) R(g, x, h, 1, 2, '#b8708c'); }
    for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, h = 120 + Math.sin(a * 4 + 2) * 7 + Math.sin(a * 9) * 4; R(g, x, h, 1, 200, '#7a4678'); }
  }
  if (kind === 1) {
    pagoda(g, 90, 138, 4, '#5d3a6b', '#e8a08e'); pagoda(g, 330, 140, 3, '#5d3a6b', '#7a4678'); pagoda(g, 520, 136, 4, '#5d3a6b', '#e8a08e'); tri(g, 505, 60, 540, 64, 520, 90, '#0000');
    for (const x of [160, 210, 400, 450, 590]) { R(g, x, 118, 22, 40, '#5d3a6b'); tri(g, x - 5, 119, x + 9, 108, x + 27, 119, '#5d3a6b'); R(g, x + 5, 126, 4, 5, rnd(x) > .5 ? '#e8a08e' : '#7a4678'); }
    for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, h = 137 + Math.sin(a * 5) * 4 + Math.sin(a * 13) * 2; R(g, x, h, 1, 200, '#553463'); }
    for (let i = 0; i < 34; i++) { const x = rnd(i + 5) * W; oval(g, x, 137 + rnd(i) * 5, 5 + rnd(i + 9) * 7, 5, '#553463'); }
  }
  if (kind === 2) {
    for (let x = 0; x < W; x++) { const a = x / W * Math.PI * 2, h = 156 + Math.sin(a * 6) * 4; R(g, x, h, 1, 200, '#3f2a52'); }
    for (const [x, h] of [[40, 62], [250, 74], [372, 56], [560, 70]]) { line(g, x, 160, x + 4, 160 - h, 4, '#3f2a52'); line(g, x + 3, 160 - h * .6, x + 18, 160 - h * .95, 2, '#3f2a52'); line(g, x + 3, 160 - h * .5, x - 14, 160 - h * .85, 2, '#3f2a52'); for (let i = 0; i < 9; i++) oval(g, x - 14 + rnd(x + i) * 38, 160 - h * (.8 + rnd(i + x * 2) * .4), 8 + rnd(i) * 5, 4 + rnd(i + 3) * 3, i % 3 ? '#3f2a52' : '#4d3460'); }
    for (const x of [130, 460]) { R(g, x, 104, 5, 60, '#3f2a52'); R(g, x + 40, 112, 5, 60, '#3f2a52'); R(g, x - 8, 102, 40, 4, '#3f2a52'); R(g, x - 4, 110, 34, 3, '#3f2a52'); }
  }
  return c;
}

// ---------- level props, painted once behind the action ----------
const PROP = {
  house(g, x, y, w = 84, seed = 1) {
    const h = 58; R(g, x, y - h, w, h, '#4b3a5e'); R(g, x, y - h, w, 5, '#3a2c4b');
    for (let i = 0; i < 40; i++) R(g, x + rnd(seed + i) * (w - 8), y - rnd(seed * 3 + i) * (h - 6), 5, 1, i % 2 ? '#574469' : '#413152');
    for (const q of [0, w / 2 - 3, w - 6]) { R(g, x + q, y - h, 6, h, '#5b3a35'); R(g, x + q, y - h, 2, h, '#7a5044'); }
    R(g, x, y - 26, w, 4, '#5b3a35'); R(g, x + 14, y - 48, 16, 15, '#231a30'); R(g, x + 21, y - 48, 2, 15, '#7a5044'); R(g, x + 14, y - 41, 16, 1, '#7a5044');
    R(g, x + w - 31, y - 22, 16, 22, '#231a30'); g.clearRect(x + w - 28, y - h, 14, 10); g.clearRect(x + w - 22, y - h, 22, 6);
    tri(g, x - 12, y - h + 2, x + 14, y - h - 20, x + w * .62, y - h + 2, '#6b3448'); tri(g, x - 12, y - h + 2, x + 14, y - h - 20, x + 18, y - h + 2, '#87435a'); line(g, x + 14, y - h - 20, x + w * .62, y - h - 12, 3, '#87435a');
    for (let i = 0; i < 6; i++) line(g, x + 6 + i * 8, y - h - 11 + i * 2, x + 3 + i * 8, y - h + 2, 1, '#4d2438'); R(g, x - 15, y - h, 5, 3, '#a85f6b');
    line(g, x + w * .7, y - h + 6, x + w - 4, y - h - 14, 3, '#5b3a35');
  },
  wall(g, x, y, w = 48, seed = 3) { for (let i = 0; i < w; i += 8) { const h = 16 + rnd(seed + i) * 30; for (let j = 0; j < h; j += 6) { R(g, x + i, y - j - 6, 8, 6, rnd(i * 7 + j + seed) > .5 ? '#4b3a5e' : '#544268'); R(g, x + i, y - j - 1, 8, 1, '#392b49'); R(g, x + i + (j % 12 ? 4 : 0), y - j - 6, 1, 6, '#392b49'); } R(g, x + i, y - Math.ceil(h / 6) * 6, 8, 2, '#5f8f6b'); } },
  lantern(g, x, y, lit = 1) { R(g, x - 5, y - 3, 11, 3, '#544c66'); R(g, x - 2, y - 17, 5, 14, '#6b6380'); R(g, x - 2, y - 17, 2, 14, '#544c66'); R(g, x - 5, y - 26, 11, 9, '#544c66'); R(g, x - 3, y - 25, 7, 6, lit ? '#ffd98f' : '#2c2638'); if (lit) R(g, x - 1, y - 24, 3, 4, '#fff6d8'); tri(g, x - 9, y - 26, x, y - 34, x + 9, y - 26, '#6b6380'); R(g, x - 1, y - 36, 3, 3, '#8a819a'); },
  banner(g, x, y, el) { const E = EL[el]; R(g, x, y - 56, 2, 56, '#5b3a35'); R(g, x, y - 55, 16, 2, '#7a5044'); R(g, x + 3, y - 53, 11, 26, E.dark); R(g, x + 3, y - 53, 3, 26, E.main); tri(g, x + 3, y - 27, x + 13, y - 27, x + 4, y - 20, E.dark); disc(g, x + 9, y - 42, 3, E.light); },
  tree(g, x, y) { line(g, x, y, x + 3, y - 34, 6, '#4d2f3c'); line(g, x - 2, y, x + 1, y - 34, 2, '#6b4350'); line(g, x + 2, y - 28, x - 16, y - 48, 3, '#4d2f3c'); line(g, x + 3, y - 32, x + 22, y - 52, 3, '#4d2f3c'); const C = ['#8c3f62', '#b2546f', '#d97a80', '#f2a894']; for (let k = 0; k < 4; k++) for (let i = 0; i < 9 - k; i++) oval(g, x - 24 + rnd(x + i * 3) * 50 - k * 2, y - 48 - rnd(x + i) * 22 - k * 3, 12 - k * 2.6, 7 - k * 1.5, C[k]); },
  well(g, x, y) { R(g, x - 14, y - 12, 28, 12, '#5b5568'); for (let i = 0; i < 4; i++) R(g, x - 14 + i * 7, y - 12, 1, 12, '#3d3849'); R(g, x - 16, y - 14, 32, 3, '#8a819a'); R(g, x - 13, y - 34, 3, 21, '#5b3a35'); R(g, x + 10, y - 34, 3, 21, '#5b3a35'); tri(g, x - 20, y - 33, x, y - 44, x + 20, y - 33, '#6b3448'); R(g, x, y - 33, 1, 14, '#bfa79c'); R(g, x - 2, y - 20, 5, 5, '#7a5044'); },
  arch(g, x, y) { for (const q of [0, 58]) { R(g, x + q, y - 66, 8, 66, '#7d2f45'); R(g, x + q, y - 66, 3, 66, '#a9465a'); R(g, x + q - 2, y - 6, 12, 6, '#453d55'); } R(g, x - 12, y - 72, 90, 6, '#a9465a'); R(g, x - 16, y - 76, 98, 4, '#5c2136'); R(g, x - 16, y - 78, 6, 3, '#5c2136'); R(g, x + 76, y - 78, 6, 3, '#5c2136'); R(g, x - 4, y - 58, 74, 4, '#7d2f45'); R(g, x + 27, y - 70, 12, 14, '#453d55'); disc(g, x + 33, y - 63, 3, '#f2d7a0'); },
  pillar(g, x, y, h = 50) { R(g, x - 6, y - h, 13, h, '#544c66'); R(g, x - 6, y - h, 4, h, '#6b6380'); R(g, x - 9, y - 5, 19, 5, '#6b6380'); for (let i = 6; i < h; i += 11) R(g, x - 6, y - i, 13, 1, '#3d3849'); tri(g, x - 6, y - h, x + 1, y - h - 7, x + 3, y - h, '#544c66'); },
  cradle(g, x, y) { for (const [q, c] of [[-22, '#5b5568'], [22, '#5b5568'], [-13, '#7d778a'], [13, '#7d778a']]) tri(g, x + q * .6 - 8, y, x + q * 1.3, y - 17, x + q * .6 + 8, y, c); R(g, x - 19, y - 5, 39, 5, '#8a819a'); R(g, x - 19, y - 5, 39, 1, '#b5adc0'); },
};
function paintTiles(L) {
  const c = mk(L.W * TS, L.H * TS), g = c.getContext('2d'), at = (x, y) => x < 0 || x >= L.W ? 1 : y < 0 ? 0 : y >= L.H ? 1 : L.t[y * L.W + x];
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) paintTile(g, L, x, y, at);
  return c;
}
function paintTile(g, L, x, y, at) {
  const v = at(x, y), X = x * TS, Y = y * TS, s = x * 31 + y * 17; if (!v) return;
  if (v === 2) { R(g, X, Y, 16, 5, '#7a5044'); R(g, X, Y, 16, 2, '#b07a5c'); R(g, X, Y + 5, 16, 1, '#3d2430'); R(g, X + (s % 9), Y + 2, 5, 1, '#5b3a35'); if (at(x - 1, y) !== 2) { R(g, X, Y, 2, 7, '#5b3a35'); line(g, X + 3, Y + 6, X + 3, L.H * TS, 3, '#4d2f3c'); } if (at(x + 1, y) !== 2) { R(g, X + 14, Y, 2, 7, '#5b3a35'); line(g, X + 12, Y + 6, X + 12, L.H * TS, 3, '#4d2f3c'); } return; }
  if (v === 3) { R(g, X, Y, 16, 16, '#7a6a72'); R(g, X, Y, 16, 2, '#a3929a'); R(g, X, Y + 14, 16, 2, '#4c3f4d'); line(g, X + 3, Y + 1, X + 8, Y + 8, 1, '#2c2030'); line(g, X + 8, Y + 8, X + 4, Y + 15, 1, '#2c2030'); line(g, X + 8, Y + 8, X + 14, Y + 11, 1, '#2c2030'); R(g, X + 10, Y + 3, 3, 1, '#c99a4b'); return; }
  let d = 0; while (d < 5 && at(x, y - d - 1) === 1) d++;
  const B = ['#4c3f5e', '#43365a', '#3a2e4e', '#302642', '#271f37', '#1f182d'][d];
  R(g, X, Y, 16, 16, B); const hi = ['#5f5074', '#50426a', '#453859', '#392d4c', '#2e253f', '#251d34'][d], lo = '#1c1528';
  for (let r = 0; r < 2; r++) { const o = (y * 2 + r) % 2 ? 8 : 0; R(g, X, Y + r * 8 + 7, 16, 1, lo); R(g, X + o, Y + r * 8, 1, 7, lo); if (rnd(s + r) > .45) R(g, X + o + 2, Y + r * 8, 5, 1, hi); if (rnd(s + r + 7) > .8) R(g, X + 3 + o / 2, Y + r * 8 + 3, 3, 2, hi); }
  if (at(x - 1, y) !== 1) R(g, X, Y, 2, 16, hi); if (at(x + 1, y) !== 1) R(g, X + 14, Y, 2, 16, lo);
  if (!d && at(x, y - 1) !== 1) {
    R(g, X, Y, 16, 4, '#4a7d66'); R(g, X, Y, 16, 2, '#74a97c'); for (let i = 0; i < 5; i++) { const q = Math.floor(rnd(s + i * 5) * 15); R(g, X + q, Y + 4, 2, 1 + Math.floor(rnd(s + i) * 3), '#4a7d66'); if (i < 3) R(g, X + q, Y, 2, 1, '#a9cf92'); }
    if (rnd(s + 2) > .55) { R(g, X + 2, Y, 11, 3, '#8b7f96'); R(g, X + 2, Y, 11, 1, '#b3a8bb'); R(g, X + 3, Y + 3, 9, 1, '#54485f'); }
  }
}
function shrine(g, el, t, lit) {
  const E = EL[el] || EL.air, S = ['#453d55', '#635a74', '#8a819a'];
  R(g, -14, -4, 28, 4, S[1]); R(g, -14, -4, 28, 1, S[2]); R(g, -10, -8, 20, 4, S[0]); R(g, -10, -8, 20, 1, S[1]);
  tri(g, -8, -8, -6, -34, 0, -8, S[1]); tri(g, 0, -8, 6, -34, 8, -8, S[0]); R(g, -5, -20, 10, 12, S[1]); R(g, -5, -20, 3, 12, S[2]);
  const y = -31 + Math.round(Math.sin(t * 2) * 2), a = lit ? E.dark : E.main, b = lit ? S[0] : E.light;
  disc(g, 0, y, 6, lit ? S[0] : E.deep); disc(g, 0, y, 5, a); disc(g, -1, y - 1, 2, b);
  R(g, -3, -16, 6, 2, E.main); R(g, -1, -18, 2, 6, E.main);
}
function icon(g, el, x, y) { // 9x9 element marks for the HUD
  const M = { water: ['....1....', '....1....', '...121...', '..12211..', '.1222211.', '.1232221.', '.1223221.', '..12221..', '...111...'], earth: ['.........', '....1....', '...121...', '..12211..', '..122211.', '.12222211', '1223222.1', '122222111', '111111111'], fire: ['....1....', '...11....', '...121.1.', '.1.1221..', '.112221..', '.1222321.', '.1223321.', '..12321..', '...111...'], air: ['.........', '...111...', '..1...1..', '......1..', '1111111..', '.........', '11111111.', '.......1.', '.....11..'] }[el], E = EL[el];
  bitmap(g, M, x, y, { 1: el === 'air' ? E.light : E.main, 2: E.light, 3: '#fff' });
}
