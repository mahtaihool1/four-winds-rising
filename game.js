// Four Winds Rising: the game loop, the bender, the spirits and the HUD.
// Tuning lives in the tables just below; levels are in levels.js, art in art.js.
{
const $ = id => document.getElementById(id), cv = $('game'), G = cv.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sgn = v => v < 0 ? -1 : 1, near = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- tuning ----------
const GRAV = 900, JUMP = 322, RUN = 108, PARRY = .2, COUNTER = 1.4, SWAP_CD = 2.2, SURGE_TIME = 9;
const ATK = { // cost and gain are Focus
  water: { cost: 8, dur: .36, on: .1, off: .24, dmg: 12, gain: 14 }, earth: { cost: 13, dur: .5, on: .2, off: .3, dmg: 22, gain: 21 },
  fire: { cost: 4, dur: .2, on: .05, off: .14, dmg: 7, gain: 8 }, air: { cost: 7, dur: .38, on: .04, off: .34, dmg: 5, gain: 9 },
};
const GUARD = { water: 5, earth: 11, fire: 6, air: 9 }, SIG = { water: 26, earth: 28, fire: 24, air: 22 };
const FOE = {
  husk: { hp: 38, w: 12, h: 24, dmg: 12, speed: 44, art: husk }, slinger: { hp: 28, w: 12, h: 28, dmg: 9, speed: 30, fly: 1, art: slinger },
  shellback: { hp: 58, w: 24, h: 20, dmg: 17, speed: 26, armor: 25, art: shellback }, wisp: { hp: 18, w: 12, h: 12, dmg: 9, speed: 60, fly: 1, art: wisp }, warden: { hp: 600, w: 34, h: 70, dmg: 16, speed: 24, armor: 60, art: warden },
};
const TEACH = {
  water: ['Whip strike, long reach', 'Hold a shield that heals', 'Freeze the ground'], earth: ['Stomp that breaks armor', 'Raise a rock wall', 'Launch a boulder'],
  fire: ['Three-hit flame jabs', 'Burst shoves attackers', 'Dash-kick, leaves fire'], air: ['Spin, hits all around', 'Glide dodge, untouchable', 'Gust, knocks off ledges'],
};

// ---------- state ----------
let L, sky, layers, propC, tileC, tileG, S, p, cam = { x: 0, y: 0 }, foes = [], shots = [], cells = [], walls = [], fx = [], bits = [], picks = [], says = [], arena = null, time = 0, stop = 0, slow = 0, shake = 0, flash = 0, swing = 0, touch = matchMedia('(pointer: coarse)').matches;
const lv = LEVELS.village, KEYSTORE = 'fourwinds.v1';
const store = { get() { try { return JSON.parse(localStorage.getItem(KEYSTORE)) || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem(KEYSTORE, JSON.stringify({ ...store.get(), ...o })); } catch {} } };
const K = () => touch ? { move: '\u2190 \u2192', jump: 'Jump', atk: 'Strike', guard: 'Guard', sig: 'Special', sw: 'an element button', surge: 'Surge' } : { move: '\u2190 \u2192', jump: 'Space', atk: 'J', guard: 'K', sig: 'L', sw: '1-4', surge: 'I' };

function newStats() { return { time: 0, hurts: 0, parries: 0, combos: 0, flows: 0, kills: 0, falls: 0, deaths: 0 }; }
function load(cp = -1, stats) {
  L = lv.build(); sky ||= paintSky(lv.sky); layers ||= [0, 1, 2].map(paintLayer);
  propC = mk(L.W * TS, L.H * TS); const pg = propC.getContext('2d');
  for (const [k, x, y, ...a] of L.props) { // paint each prop apart, so holes cut in one leave its neighbors whole
    const t = mk(180, 200), g = t.getContext('2d'); PROP[k](g, 40, 160, ...a); pg.drawImage(t, Math.round(x * TS) - 40, y * TS - 160);
  }
  tileC = paintTiles(L); tileG = tileC.getContext('2d');
  foes = []; shots = []; cells = []; walls = []; fx = []; bits = []; picks = []; says = []; arena = null;
  const s = L.shrines[cp];
  p = { x: s ? s.x * TS + 8 : 5 * TS + 2, y: 160, vx: 0, vy: 0, w: 10, h: 22, face: 1, hp: 100, focus: 100, surge: 0, surging: 0, el: null, have: [], cd: {}, act: null, inv: 0, counter: 0, stale: { el: null, n: 0 }, ground: true, coyote: 0, sigCd: 0, guardCd: 0, chain: 0, chainT: 0, anim: 0, blink: 2, landed: 0, wake: s ? 0 : 1, safe: { x: 0, y: 0 }, pose: POSE.idle, tail: [] };
  p.safe = { x: p.x, y: p.y }; p.tail = Array.from({ length: 9 }, () => ({ x: p.x, y: p.y - 16 }));
  L.shrines.forEach((q, i) => { q.lit = i <= cp; if (q.lit && ATK[q.el]) p.have.push(q.el); }); p.el = p.have.at(-1) || null;
  if (s) L.arenas.forEach(a => { if (a.x1 < s.x) a.done = true; });
  if (s) for (let i = 0; i < L.t.length; i++) if (L.t[i] === 3 && i % L.W < s.x) breakTile(i % L.W, i / L.W | 0, true);
  L.spawns = L.spawns.filter(q => !s || q.x > s.x);
  S = { mode: 'play', cp, stats: stats || newStats(), t: 0 }; cam.x = clamp(p.x - 150, 0, L.W * TS - VW); cam.y = clamp(p.y - 118, 0, L.H * TS - VH);
}
const T = (x, y) => x < 0 || x >= L.W ? 1 : y < 0 || y >= L.H ? 0 : L.t[y * L.W + x], solid = (x, y) => { const v = T(x, y); return v === 1 || v === 3; };
const floorAt = (x, y) => { const tx = x / TS | 0; for (let j = Math.max(0, (y - 6) / TS | 0); j < L.H; j++) if (T(tx, j)) return j * TS; return null; };
function breakTile(x, y, quiet) {
  L.t[y * L.W + x] = 0; const at = (i, j) => i < 0 || i >= L.W ? 1 : j < 0 ? 0 : j >= L.H ? 1 : L.t[j * L.W + i];
  for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) { tileG.clearRect(i * TS, j * TS, TS, TS); if (j >= 0 && j < L.H && i >= 0) paintTile(tileG, L, i, j, at); }
  if (!quiet) burst(x * TS + 8, y * TS + 8, 9, ['#7a6a72', '#a3929a', '#4c3f4d'], 130, .7, 3);
}

// ---------- small effects ----------
function burst(x, y, n, cols, sp = 90, life = .5, size = 2, o = {}) { for (let i = 0; i < n && bits.length < 420; i++) { const a = o.a !== undefined ? o.a + (Math.random() - .5) * (o.arc ?? 1) : Math.random() * 6.28, v = sp * (.35 + Math.random() * .65); bits.push({ x: x + (Math.random() - .5) * (o.w || 4), y: y + (Math.random() - .5) * (o.h || 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), t: 0, life: life * (.6 + Math.random() * .5), c: cols, s: size, g: o.g ?? 300 }); } }
const ramp = el => ({ water: [PAL.water[10], PAL.water[7], PAL.water[5], PAL.water[3]], earth: [PAL.earth[8], PAL.earth[6], PAL.earth[4], PAL.earth[2]], fire: [PAL.fire[12], PAL.fire[9], PAL.fire[6], PAL.fire[3]], air: [PAL.air[12], PAL.air[9], PAL.air[6], PAL.air[3]], rot: [ROT2, ROT, ROTD, '#3a1f47'] }[el]);
const say = (s, x, y, c = '#fff', scale = 1) => { says = says.filter(q => q.s !== s); says.push({ s, x, y, c, scale, t: 0 }); }, spark = (k, x, y, o = {}) => fx.push({ k, x, y, t: 0, dur: .25, face: 1, ...o });
const jolt = (h, s) => { stop = Math.max(stop, h); if (!calm.matches) shake = Math.max(shake, s); };
const addSurge = n => { if (p.surging <= 0 && p.have.length) { const was = p.surge; p.surge = Math.min(100, p.surge + n); if (was < 100 && p.surge >= 100) { Snd.play('shrine'); say(`Spirit Surge ready: ${K().surge}`, p.x, p.y - 44, '#fff3c4'); } } };
const addFocus = n => { p.focus = clamp(p.focus + n, 0, 100); };

// ---------- movement ----------
const box = e => [e.x - e.w / 2, e.y - e.h, e.w, e.h], over = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
function move(e, dt) {
  let nx = e.x + e.vx * dt; const hw = e.w / 2, d = sgn(e.vx), tx = Math.floor((nx + d * hw) / TS); e.bump = false;
  for (let j = Math.floor((e.y - e.h) / TS); j <= Math.floor((e.y - 1) / TS); j++) if (e.vx && solid(tx, j)) { nx = d > 0 ? tx * TS - hw - .01 : (tx + 1) * TS + hw + .01; e.bump = true; break; }
  if (e !== p) for (const w of walls) if (w.t > .1 && Math.abs(nx - w.x) < hw + 6 && Math.abs(e.x - w.x) >= hw + 5 && e.y > w.y - 28) { nx = w.x + sgn(e.x - w.x) * (hw + 6); e.bump = true; }
  e.x = nx; const oy = e.y; let ny = e.y + e.vy * dt; e.ground = false;
  const l = Math.floor((e.x - hw + 1) / TS), r = Math.floor((e.x + hw - 1) / TS);
  if (e.vy >= 0) { const ty = Math.floor(ny / TS); for (let i = l; i <= r; i++) { const v = T(i, ty); if ((v === 1 || v === 3 || (v === 2 && !(e.drop > 0))) && oy <= ty * TS + .01) { ny = ty * TS; e.vy = 0; e.ground = true; break; } } }
  else { const ty = Math.floor((ny - e.h) / TS); for (let i = l; i <= r; i++) if (solid(i, ty)) { ny = (ty + 1) * TS + e.h; e.vy = 0; break; } }
  e.y = ny;
}

// ---------- damage ----------
let hitId = 0;
function hit(e, dmg, { el, dir = 0, kb = 0, up = 0, stun = .22, direct = true, id = 0, gain = 0 } = {}) {
  if (e.dead || e.born < .5 || e.safe > 0) return false;
  const boss = e.type === 'warden'; let mult = p.surging > 0 ? 1.6 : 1, tag = '';
  if (direct && p.counter > 0) { mult *= 2; p.counter = 0; say('Counter', e.x, e.y - e.h - 14, '#fff3c4'); jolt(.09, 4); spark('ring', e.x, e.y - e.h / 2, { el, dur: .3 }); }
  if (e.armor > 0) {
    if (el === 'earth') { e.armor -= dmg * 1.4; if (e.armor <= 0) { say('Armor broken', e.x, e.y - e.h - 14, EL.earth.light); burst(e.x, e.y - e.h * .6, 18, ['#a9a4b2', '#7d778a', '#c99a4b'], 170, .8, 3); Snd.play('crack'); addSurge(8); stun = Math.max(stun, 1.1); } else Snd.play('crack'); }
    else { mult *= .2; e.armor -= dmg * .12; Snd.play('clink'); burst(e.x - dir * 8, e.y - e.h * .6, 3, ['#fff', '#c99a4b'], 90, .25, 1); if (!e.told) { e.told = 1; say('Armored', e.x, e.y - e.h - 12, '#d8cbe0'); } }
  }
  if (el === 'earth' && (e.frozen > 0 || (boss && e.chill > 0))) {
    mult *= boss ? 1.7 : 2.2; e.frozen = e.chill = 0; tag = 'Shatter'; Snd.play('shatter'); burst(e.x, e.y - e.h / 2, 22, ramp('water'), 200, .7, 3); spark('ring', e.x, e.y - e.h / 2, { el: 'water', dur: .3 });
    for (const o of foes) if (o !== e && Math.abs(o.x - e.x) < 54) hit(o, 12, { el: 'water', dir: sgn(o.x - e.x), kb: 120, direct: false });
  } else if (el === 'air' && e.burn > 0) {
    tag = 'Wildfire'; e.burn = 0; mult *= 1.6; Snd.play('blaze'); const f = floorAt(e.x, e.y - 8); for (let i = -5; i <= 5; i++) ignite(e.x + i * 16, f ?? e.y, Math.abs(i) * .035);
    for (const o of foes) if (o !== e && Math.abs(o.x - e.x) < 92) { hit(o, 10, { el: 'fire', dir: sgn(o.x - e.x), kb: 60, direct: false }); o.burn = 3; } spark('blaze', e.x, e.y, { dur: .35 });
  }
  if (tag) { S.stats.combos++; addSurge(10); addFocus(10); say(tag, e.x, e.y - e.h - 16, tag === 'Shatter' ? PAL.water[9] : PAL.fire[10], 2); jolt(.1, 5); }
  if (el === 'water' && direct && !tag) { e.chill = 3; e.wet = (e.wet || 0) + 1; if (e.wet >= 3 && !boss) { e.frozen = 1.7; e.wet = 0; Snd.play('ice'); } }
  dmg = Math.max(1, Math.round(dmg * mult)); e.hp -= dmg; e.flash = .09; e.kbT = .12; e.awake = true;
  if (!boss && !(e.armor > 0 && e.st === 'strike')) { e.stag = (e.stag || 0) + 1; e.vx = dir * kb * (e.armor > 0 ? .4 : 1); if (up && !(e.armor > 0)) { e.vy = -up; e.ground = false; } if (e.stag < 5 || stun >= .5) { e.st = 'stun'; e.t = 0; e.stunFor = stun; } }
  if (boss && stun >= 1) { e.st = 'stun'; e.t = 0; e.stunFor = 1.4; }
  Snd.play('hit'); jolt(.045, 1.5); burst(e.x - dir * 4, e.y - e.h * .55, 5, ramp(el || 'air'), 120, .35, 2); spark('hit', e.x - dir * 4 + (Math.random() - .5) * 6, e.y - e.h * .55, { dur: .14 });
  if (gain && !(e.gotId === id)) { // repeated hits with one element pay back less and less
    e.gotId = id; if (p.staleId !== id) { p.staleId = id; if (p.stale.el === el) p.stale.n++; else p.stale = { el, n: 0 }; }
    addFocus(gain * Math.max(.3, 1 - p.stale.n * .14)); p.landed = .32;
  }
  addSurge(dmg * .22);
  if (e.hp <= 0) kill(e); return true;
}
function kill(e, how) {
  if (e.dead) return; e.dead = true; S.stats.kills++; Snd.play('die'); burst(e.x, e.y - e.h / 2, 16, ramp('rot'), 120, .8, 3, { g: -60 }); if (how) say(how, clamp(e.x, cam.x + 30, cam.x + VW - 30), Math.min(e.y - 20, cam.y + 130), EL.air.light);
  if (e.type === 'warden') { stop = .25; slow = 1.6; if (!calm.matches) shake = 9; flash = .3; Snd.play('win'); foes.forEach(o => o !== e && kill(o)); ELS.forEach((el, i) => burst(e.x, e.y - 40, 26, ramp(el), 200, 1.8, 3, { g: -40 })); S.ending = 2.6; Snd.mood = 'off'; return; }
  if (p.hp < 75 && Math.random() < .5) picks.push({ x: e.x, y: e.y - 14, vx: 0, vy: -120, k: 'hp', t: 0 }); if (Math.random() < .4) picks.push({ x: e.x, y: e.y - 14, vx: 30, vy: -140, k: 'focus', t: 0 });
}
const guarding = () => p.act && (p.act.k === 'guard' || p.act.k === 'dodge');
function parry(src, x, y) {
  S.stats.parries++; p.counter = COUNTER; p.inv = Math.max(p.inv, .35); addFocus(30); addSurge(12); Snd.play('parry'); jolt(.13, 3); slow = Math.max(slow, .25); say('Parry', p.x, p.y - 40, '#fff3c4', 2); spark('parry', x, y, { dur: .3 });
  if (src.e && !src.e.dead) { const e = src.e; e.st = 'stun'; e.t = 0; e.stunFor = e.type === 'warden' ? 2.2 : 1.2; e.vx = sgn(e.x - p.x) * 60; if (e.type === 'warden') { e.armor -= 30; if (e.armor <= 0) e.armor = 0; e.moves = 0; } }
  if (src.shot) { const s = src.shot; s.from = 'p'; s.el = p.el; s.vx *= -1.7; s.vy *= -1.2; s.dmg = 22; s.t = 0; }
}
function hurt(dmg, src) { // returns true when the attack is used up
  if (S.mode !== 'play' || S.ending) return false;
  const y = p.y - 13, x = p.x + sgn(src.x - p.x) * 9;
  if (guarding() && p.act.t < PARRY && !p.act.used) { p.act.used = 1; parry(src, x, y); return true; }
  if (p.inv > 0 || (p.act && (p.act.k === 'dodge' || p.act.iframes))) return false;
  if (guarding()) {
    if (p.el === 'water') { p.hp = Math.min(100, p.hp + 4); addFocus(6); say('+4', p.x, p.y - 32, PAL.water[9]); Snd.play('block'); spark('ring', p.x, y, { el: 'water', dur: .25 }); p.inv = .25; if (src.shot) src.shot.dead = 1; return true; }
    if (p.el === 'fire') { dmg *= .45; Snd.play('blaze'); spark('burst', p.x, y, { dur: .3 }); for (const e of foes) if (Math.abs(e.x - p.x) < 58 && Math.abs(e.y - p.y) < 50) { hit(e, 6, { el: 'fire', dir: sgn(e.x - p.x), kb: 260, up: 90, direct: false, stun: .5 }); e.burn = 2; } }
    else { dmg *= .4; Snd.play('block'); }
  }
  p.hp -= dmg = Math.round(dmg); S.stats.hurts++; p.inv = .9; Snd.play('hurt'); jolt(.07, 4); burst(x, y, 7, ['#fff', '#ffb0a0', '#c0304a'], 110, .4, 2); say('-' + dmg, p.x, p.y - 32, '#ff9a94');
  if (!guarding()) { p.act = { k: 'hurt', t: 0, dur: .26 }; p.vx = -sgn(src.x - p.x) * 130; p.vy = -110; }
  if (p.hp <= 0) { p.hp = 0; S.mode = 'dead'; S.t = 0; S.stats.deaths++; slow = .6; Snd.play('die'); Snd.mood = 'off'; burst(p.x, p.y - 12, 24, ramp(p.el || 'air'), 110, 1, 2, { g: -40 }); }
  return true;
}
function ignite(x, y, wait = 0) { if (y == null) return; const cx = Math.floor(x / 16) * 16 + 8, c = cells.find(c => c.x === cx && Math.abs(c.y - y) < 4); if (!T(Math.floor(cx / 16), Math.floor((y + 2) / 16))) return; if (c) { c.k = 'fire'; c.t = Math.max(c.t, 3); c.hot = 0; } else cells.push({ k: 'fire', x: cx, y, t: 3, wait, hot: 0 }); }
function fan(x0, x1) { let any = 0; for (const c of [...cells]) if (c.k === 'fire' && !c.fanned && c.x > x0 && c.x < x1) { c.fanned = any = 1; for (const d of [-32, -16, 16, 32]) { const f = floorAt(c.x + d, c.y - 10); if (f != null && Math.abs(f - c.y) < 20) { ignite(c.x + d, f, .05); const n = cells.at(-1); n.fanned = 1; } } } if (any) Snd.play('blaze'); }

// ---------- the bender's moves ----------
const held = {}, buf = {};
const press = a => { held[a] = 1; buf[a] = .14; }, take = a => { if (buf[a] > 0) { buf[a] = 0; return true; } return false; };
function spend(n) { if (p.surging > 0) return true; if (p.focus < n) { if (!(p.noT > 0)) { p.noT = .5; Snd.play('no'); say('Low Focus', p.x, p.y - 34, '#d8cbe0'); } return false; } p.focus -= n; return true; }
function swap(el) {
  if (!p.have.includes(el) || el === p.el) return; if (p.cd[el] > 0 && p.surging <= 0) { Snd.play('no'); p.deny = { el, t: .3 }; return; }
  p.cd[p.el] = SWAP_CD; p.el = el; Snd.play('swap'); spark('swap', p.x, p.y - 12, { el, dur: .28, stick: 1 }); burst(p.x, p.y - 12, 8, ramp(el), 90, .4, 2, { g: 0 });
  if (p.landed > 0) { p.landed = 0; S.stats.flows++; addFocus(12); addSurge(4); say('Flow', p.x, p.y - 34, EL[el].light); Snd.play('flow'); p.act = null; p.chain = 0; }
}
function begin() {
  const el = p.el; if (!el) return;
  if (take('atk')) {
    if (el === 'earth' && !p.ground) { if (spend(ATK.earth.cost)) { p.act = { k: 'plunge', t: 0, dur: 3, id: ++hitId, hits: new Set() }; p.vy = 330; p.vx *= .3; } return; }
    if (!spend(ATK[el].cost)) return; const step = el === 'fire' ? (p.chainT > 0 ? p.chain % 3 : 0) : 0;
    p.act = { k: 'atk', el, t: 0, dur: ATK[el].dur + (step === 2 ? .12 : 0), step, id: ++hitId, hits: new Set() }; p.chain = step + 1; p.chainT = .45; Snd.play(el === 'earth' ? 'jump' : el);
    if (p.ground && el !== 'air') p.vx = p.face * (el === 'fire' ? 90 : 40); if (el === 'water') spark('whip', 0, 0, { dur: .26, stick: 1, face: p.face }); if (el === 'air') spark('spin', 0, 0, { dur: .36, stick: 1, face: p.face });
  } else if (buf.guard > 0 && p.guardCd <= 0) {
    take('guard'); if (!spend(GUARD[el])) return; p.guardCd = .32;
    if (el === 'air') { const d = held.left ? -1 : held.right ? 1 : p.face; p.act = { k: 'dodge', t: 0, dur: .36 }; p.vx = d * 270; p.vy = Math.min(p.vy, 0) * .2; Snd.play('air'); spark('puff', p.x, p.y, { dur: .3, face: d }); }
    else { p.act = { k: 'guard', t: 0, dur: 99 }; if (el === 'earth') { const x = p.x + p.face * 20, f = floorAt(x, p.y); if (p.ground && f != null && Math.abs(f - p.y) < 18) { walls = walls.slice(-1); walls.push({ x, y: f, hp: 3, t: 0, seed: Math.random() * 9 }); Snd.play('earth'); burst(x, f, 8, ramp('earth'), 110, .4, 2, { a: -1.57, arc: 2 }); } } }
  } else if (buf.sig > 0 && p.sigCd <= 0) {
    take('sig'); if (!spend(SIG[el])) return; p.sigCd = p.surging > 0 ? .45 : 1; p.act = { k: 'sig', el, t: 0, dur: { water: .42, earth: .46, fire: .32, air: .4 }[el], id: ++hitId, hits: new Set(), iframes: el === 'fire' };
    if (el === 'fire') { Snd.play('blaze'); p.vy = 0; }
  }
}
function strike(b, a, dmg, o) {
  for (const e of foes) if (!a.hits.has(e) && over(b, box(e))) { a.hits.add(e); hit(e, dmg, { el: p.el, dir: sgn(e.x - p.x), id: a.id, ...o }); }
  for (const j of L.jars) if (!j.gone && over(b, [j.x * TS - 6, j.y * TS - 14, 12, 14])) { j.gone = 1; Snd.play('crack'); burst(j.x * TS, j.y * TS - 7, 9, ['#c98a63', '#8f5743', '#e8b98c'], 110, .5, 2); picks.push({ x: j.x * TS, y: j.y * TS - 8, vx: 0, vy: -130, k: p.hp < 80 ? 'hp' : 'focus', t: 0 }); }
}
function smash(x, y, r) { let n = 0; for (let j = 0; j < L.H; j++) for (let i = Math.floor((x - r) / TS); i <= Math.floor((x + r) / TS); i++) if (T(i, j) === 3 && Math.abs(j * TS + 8 - y) < 90) { breakTile(i, j); n++; } if (n) { Snd.play('crack'); jolt(.08, 5); } }
function quake(a, r, dmg) {
  Snd.play('earth'); jolt(.03, 4); spark('quake', p.x, p.y, { dur: .34, r }); burst(p.x, p.y, 12, ramp('earth'), 130, .5, 2, { a: -1.57, arc: 2.6, w: r }); smash(p.x, p.y, r + 8);
  strike([p.x - r, p.y - 24, r * 2, 30], a, dmg, { gain: ATK.earth.gain, kb: 110, up: 120, stun: .5 });
}
function stepAct(dt) {
  const a = p.act; if (!a) return; const was = a.t; a.t += dt; const at = q => was < q && a.t >= q, f = p.face, big = p.surging > 0 ? 1.35 : 1;
  if (a.k === 'atk') {
    const A = ATK[a.el], on = a.t >= A.on && a.t <= A.off + (a.step === 2 ? .08 : 0);
    if (a.el === 'water' && on) { const r = 72 * big; strike([f > 0 ? p.x : p.x - r, p.y - 32, r, 34], a, A.dmg, { gain: A.gain, kb: 70 }); }
    if (a.el === 'earth' && at(A.on)) quake(a, 42 * big, A.dmg);
    if (a.el === 'fire') { const r = (a.step === 2 ? 44 : 34) * big; if (at(A.on)) { spark('jab', p.x + f * 13, p.y - (a.step === 2 ? 17 : 16), { face: f, dur: .16, big: a.step === 2 }); burst(p.x + f * 20, p.y - 16, 4, ramp('fire'), 120, .3, 2, { a: f > 0 ? 0 : 3.14, arc: 1, g: -120 }); } if (on) { const before = a.hits.size; strike([f > 0 ? p.x : p.x - r, p.y - 30, r, 28], a, a.step === 2 ? 15 : A.dmg, { gain: A.gain, kb: a.step === 2 ? 190 : 40, stun: a.step === 2 ? .4 : .25 }); if (a.step === 2 && a.hits.size > before) a.hits.forEach(e => { e.burn = 3.2; }); } }
    if (a.el === 'air') { if (at(.14) || at(.25)) a.hits = new Set(); if (on) { const r = 32 * big; strike([p.x - r, p.y - 34, r * 2, 38], a, A.dmg, { gain: A.gain, kb: 45, stun: .2 }); if (!a.fan) { a.fan = 1; fan(p.x - r - 8, p.x + r + 8); } } }
  }
  if (a.k === 'plunge') { p.vy = Math.max(p.vy, 330); if (p.ground) { quake(a, 50 * big, ATK.earth.dmg + 6); p.act = { k: 'rest', t: 0, dur: .22 }; return; } }
  if (a.k === 'guard') { if (p.surging <= 0) p.focus = Math.max(0, p.focus - dt * (p.el === 'earth' ? 7 : 12)); if ((!held.guard && a.t > PARRY) || p.focus <= 0) { p.act = null; return; } if (p.ground) p.vx = near(p.vx, 0, 900 * dt); }
  if (a.k === 'dodge') { p.vy = near(p.vy, 0, 1400 * dt); if (a.t > .22) p.vx = near(p.vx, 0, 900 * dt); if (Math.random() < .6) burst(p.x, p.y - 10, 1, ramp('air'), 20, .4, 2, { g: 0, h: 18 }); }
  if (a.k === 'sig') {
    if (a.el === 'water' && at(.16)) {
      Snd.play('ice'); const n = Math.round(9 * big); for (let i = 0; i < n; i++) { const x = p.x + f * (10 + i * 16), y = floorAt(x, p.y); if (y == null || Math.abs(y - p.y) > 34) continue; const cx = Math.floor(x / 16) * 16 + 8; cells = cells.filter(c => !(c.x === cx && Math.abs(c.y - y) < 4)); cells.push({ k: 'ice', x: cx, y, t: 5, wait: i * .03 }); }
      for (const e of foes) if (!e.dead && !(e.born < .5) && (e.x - p.x) * f > -6 && Math.abs(e.x - p.x) < n * 16 + 14 && Math.abs(e.y - p.y) < 56) { hit(e, 4, { el: 'water', direct: false, id: a.id, gain: 5 }); if (e.type !== 'warden') { e.frozen = 2.4; e.wet = 0; } e.chill = 5; }
    }
    if (a.el === 'earth' && at(.22)) { Snd.play('earth'); shots.push({ k: 'boulder', from: 'p', el: 'earth', x: p.x + f * 14, y: p.y - 24, vx: f * 185, vy: -165, r: 8 * big, dmg: 34, t: 0, g: 480 }); jolt(0, 2); }
    if (a.el === 'fire') { p.vx = f * 350 * (big > 1 ? 1.2 : 1); p.vy = 0; const y = floorAt(p.x, p.y); if (y != null && Math.abs(y - p.y) < 26) ignite(p.x - f * 8, y); burst(p.x - f * 6, p.y - 10, 2, ramp('fire'), 50, .4, 3, { g: -140, h: 14 }); const n = a.hits.size; strike([p.x - 16, p.y - 28, 32, 28], a, 18, { gain: 10, kb: 210, up: 110, stun: .5 }); if (a.hits.size > n) a.hits.forEach(e => { e.burn = 3.2; }); if (a.t >= a.dur) p.vx *= .3; }
    if (a.el === 'air' && at(.12)) { const r = 125 * big; Snd.play('gust'); spark('gust', p.x, p.y - 14, { face: f, dur: .4, r }); strike([f > 0 ? p.x - 4 : p.x - r, p.y - 50, r + 4, 58], a, 6, { gain: 8, kb: 360, up: 150, stun: .8 }); for (const s of shots) if (s.from === 'e' && (s.x - p.x) * f > -6 && Math.abs(s.x - p.x) < r) { s.from = 'p'; s.el = 'air'; s.vx = f * 220; s.dmg = 14; addFocus(6); } fan(f > 0 ? p.x : p.x - r, f > 0 ? p.x + r : p.x); }
  }
  if (a.t >= a.dur) p.act = null;
}
function stepPlayer(dt) {
  if (p.wake > 0) { if (p.wake === 1 && (S.t < .8 || !(held.left || held.right || buf.jump > 0 || S.t > 3))) return; p.wake -= dt * 1.4; if (p.wake > 0) return; }
  for (const k of ['inv', 'counter', 'sigCd', 'guardCd', 'chainT', 'landed', 'noT', 'drop', 'coyote', 'surging']) if (p[k] > 0) p[k] -= dt; for (const k in p.cd) if (p.cd[k] > 0) p.cd[k] -= dt; if (p.deny && (p.deny.t -= dt) <= 0) p.deny = null;
  const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0), a = p.act, busy = a && !['atk'].includes(a.k), free = !a || (a.k === 'atk' && a.el === 'air');
  if (p.focus < 35 && !(a && a.k === 'guard')) p.focus = Math.min(35, p.focus + dt * 11); // a slow trickle, so nobody gets stranded
  ELS.forEach((el, i) => { if (take('e' + (i + 1))) swap(el); });
  for (const [k, d] of [['next', 1], ['prev', -1]]) if (take(k) && p.have.length > 1) { let i = p.have.indexOf(p.el); for (let n = 1; n < p.have.length; n++) { const el = p.have[(i + d * n + p.have.length * 2) % p.have.length]; if (!(p.cd[el] > 0) || p.surging > 0) { swap(el); break; } } }
  if (take('surge')) { if (p.surge >= 100 && p.surging <= 0) { p.surging = SURGE_TIME; p.surge = 0; p.focus = 100; p.cd = {}; p.act = { k: 'surge', t: 0, dur: .6 }; p.inv = 1; Snd.play('surge'); jolt(.15, 6); flash = .18; say('Spirit Surge', p.x, p.y - 48, '#fff3c4', 2); ELS.forEach(el => burst(p.x, p.y - 14, 12, ramp(el), 190, .9, 3, { g: -60 })); for (const e of foes) if (Math.abs(e.x - p.x) < 90) hit(e, 10, { el: 'air', dir: sgn(e.x - p.x), kb: 260, up: 120, stun: .8, direct: false }); } else if (p.have.length) Snd.play('no'); }
  if (!p.act) begin(); else if (p.act.k === 'atk' && p.act.t > p.act.dur - .06 && buf.atk > 0) { p.act = null; begin(); } else if (p.act.k === 'atk' && buf.guard > 0 && p.act.t > ATK[p.act.el].off) { p.act = null; begin(); }
  if (free || !p.act) { const run = RUN * (p.surging > 0 ? 1.15 : 1); p.vx = near(p.vx, dir * run, (p.ground ? 1100 : 700) * dt); if (dir && !p.act) p.face = dir; }
  else if (a.k === 'atk' || a.k === 'rest' || a.k === 'hurt') p.vx = near(p.vx, a.k === 'atk' && !p.ground ? dir * RUN * .7 : 0, 420 * dt); else if (a.k === 'sig' && a.el !== 'fire') p.vx = near(p.vx, 0, 700 * dt);
  if (p.ground) p.coyote = .1;
  if (buf.jump > 0 && !(busy && p.act && p.act.k !== 'guard')) { if (held.down && p.ground && T(p.x / TS | 0, p.y / TS | 0) === 2) { take('jump'); p.drop = .22; p.ground = false; } else if (p.coyote > 0) { take('jump'); p.vy = -JUMP; p.coyote = 0; p.hop = 1; Snd.play('jump'); spark('puff', p.x, p.y, { dur: .22, face: -p.face }); if (p.act && p.act.k === 'guard') p.act = null; } }
  if (p.hop && p.vy < -120 && !held.jump) { p.vy = -120; p.hop = 0; } if (p.vy >= 0) p.hop = 0;
  const wasG = p.ground, fell = p.vy; p.vy += GRAV * dt; p.gliding = p.el === 'air' && held.jump && p.vy > 0 && !p.act && !wasG;
  if (p.gliding) { p.vy = Math.min(p.vy, 38); p.vx = near(p.vx, dir * RUN * 1.18, 700 * dt); if (Math.random() < .3) burst(p.x - p.face * 10, p.y - 14, 1, ramp('air'), 10, .5, 1, { g: 0, h: 14 }); } p.vy = Math.min(p.vy, 420);
  stepAct(dt); move(p, dt);
  if (p.ground && !wasG && fell > 160) { Snd.play('land'); spark('puff', p.x, p.y, { dur: .22, face: 1 }); }
  if (arena) p.x = clamp(p.x, arena.x0 * TS + 8, arena.x1 * TS - 8); p.x = clamp(p.x, 8, L.W * TS - 8);
  if (p.ground && T(Math.floor((p.x - 14) / TS), p.y / TS | 0) && T(Math.floor((p.x + 14) / TS), p.y / TS | 0) && T(p.x / TS | 0, p.y / TS | 0) !== 2) p.safe = { x: p.x, y: p.y };
  if (p.y > L.H * TS + 30) { S.stats.falls++; p.hp = Math.max(1, p.hp - 12); p.x = p.safe.x; p.y = p.safe.y; p.vx = p.vy = 0; p.act = null; p.inv = 1.4; Snd.play('hurt'); say('-12', p.x, p.y - 32, '#ff9a94'); p.tail.forEach(q => { q.x = p.x; q.y = p.y - 16; }); }
  p.anim += Math.abs(p.vx) * dt; if ((p.blink -= dt) < -.12) p.blink = 1.5 + Math.random() * 3;
  L.shrines.forEach((s, i) => { if (!s.lit && Math.abs(p.x - s.x * TS) < 15 && p.y > s.y * TS - 70) { s.lit = true; S.cp = i; store.set({ cp: i, stats: S.stats }); p.hp = p.focus = 100; Snd.play('shrine'); const el = ATK[s.el] ? s.el : null; ELS.forEach(e => (!el || e === el) && burst(s.x * TS, s.y * TS - 30, el ? 30 : 10, ramp(e), 140, 1, 3, { g: -60 })); if (el) { p.have.push(el); p.el = el; S.mode = 'learn'; S.learn = el; S.t = 0; } else say('Rested', p.x, p.y - 40, '#fff3c4', 2); } });
}

// ---------- spirits ----------
function spawn(type, x, y) { const F = FOE[type]; const e = { type, ...F, max: F.hp, armor: F.armor || 0, maxArmor: F.armor || 0, x, y, vx: 0, vy: 0, face: sgn(p.x - x), st: 'walk', t: Math.random() * .4, born: 0, chill: 0, frozen: 0, burn: 0, seed: Math.random() * 9, wait: .5 + Math.random() * .6 }; if (type === 'warden') { e.st = 'idle'; e.hands = [-1, 1].map(s => ({ s, x: x + s * 36, y: y - 90 })); e.n = 0; e.moves = 0; } foes.push(e); return e; }
const swings = e => swing <= 0 && foes.filter(o => o !== e && (o.st === 'wind' || o.st === 'strike')).length < 1;
const go = (e, st) => { e.st = st; e.t = 0; e.done = 0; if (st === 'wind') { e.stag = 0; swing = .45; Snd.play('warn'); } };
function shoot(x, y, sp, dmg, o = {}) { const a = Math.atan2(p.y - 13 - y, p.x - x); shots.push({ k: 'orb', from: 'e', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4, dmg, t: 0, ...o }); Snd.play('orb'); }
function stepFoe(e, dt) {
  if (e.born < .5) { e.born += dt; if (Math.random() < .5) burst(e.x, e.y - e.h * Math.random(), 1, ramp('rot'), 40, .5, 2, { g: -80, w: e.w }); return; }
  for (const k of ['flash', 'chill', 'safe', 'kbT']) if (e[k] > 0) e[k] -= dt;
  if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) + dt; if (Math.random() < .3) burst(e.x, e.y - e.h * .5, 1, ramp('fire'), 30, .4, 2, { g: -180, w: e.w, h: e.h * .6 }); if (e.bt > .5) { e.bt = 0; e.hp -= 3; e.flash = .05; if (e.hp <= 0) return kill(e); } }
  for (const c of cells) if (!(c.wait > 0) && Math.abs(c.x - e.x) < 8 + e.w / 2 && Math.abs(c.y - e.y) < 12) { if (c.k === 'ice') e.chill = Math.max(e.chill, .4); else { e.burn = Math.max(e.burn, 1.2); } }
  if (e.y > L.H * TS + 24) return kill(e, 'Knocked off');
  if (e.type === 'warden') return stepWarden(e, dt * (e.chill > 0 ? .65 : 1));
  if (e.frozen > 0) { e.frozen -= dt; e.vx = near(e.vx, 0, 500 * dt); if (e.frozen <= 0) burst(e.x, e.y - 12, 8, ramp('water'), 90, .4, 2); if (!e.fly || !e.ground) { e.vy = Math.min(400, e.vy + GRAV * dt); move(e, dt); } return; }
  const q = e.chill > 0 ? .45 : 1, dx = p.x - e.x, ad = Math.abs(dx), dy = p.y - e.y; e.t += dt * q; const act = e.st; if (e.wait > 0) e.wait -= dt * q;
  if (act === 'stun') { e.vx = near(e.vx, 0, (e.ground || e.fly ? 420 : 40) * dt); if (e.t > e.stunFor && (e.ground || e.fly)) go(e, 'walk'); }
  else if (act === 'walk') {
    if (ad > 4) e.face = sgn(dx); const awake = arena || ad < 190 || e.awake;
    if (e.type === 'husk') { const w = ad > 25 ? e.speed * (foes.some(o => o !== e && !o.fly && (o.x - e.x) * e.face > 0 && Math.abs(o.x - e.x) < 16) ? .1 : 1) : 0, edge = !T(Math.floor((e.x + e.face * 10) / TS), Math.floor((e.y + 4) / TS)); e.vx = awake && !(edge && e.ground) ? e.face * w * q : 0; if (e.bump && e.ground) e.vy = -255; if (ad < 32 && Math.abs(dy) < 30 && e.wait <= 0 && swings(e)) go(e, 'wind'); }
    if (e.type === 'slinger') { const want = ad < 84 ? -e.face : ad > 135 ? e.face : 0; e.vx = near(e.vx, want * e.speed * q, 90 * dt); if (awake && ad < 190 && e.wait <= 0 && swings(e)) go(e, 'wind'); }
    if (e.type === 'shellback') { e.vx = e.face * e.speed * q * (ad > 40 ? 1 : -.4); if (!T(Math.floor((e.x + sgn(e.vx) * 14) / TS), Math.floor((e.y + 4) / TS))) e.vx = 0; if (ad < 120 && Math.abs(dy) < 30 && e.wait <= 0 && swings(e)) go(e, 'wind'); }
    if (e.type === 'wisp') { const tx = p.x - e.face * 58, ty = p.y - 62 + Math.sin(time * 2 + e.seed) * 8; if (awake) { e.vx = near(e.vx, clamp((tx - e.x) * 2, -1, 1) * e.speed * q, 160 * dt); e.vy = near(e.vy, clamp((ty - e.y) * .1, -1, 1) * e.speed * q, 160 * dt); if (ad < 90 && e.wait <= 0 && swings(e)) go(e, 'wind'); } }
  } else if (act === 'wind') {
    e.vx = near(e.vx, 0, 300 * dt); if (e.type === 'wisp') e.vy = near(e.vy, -14, 300 * dt); if (e.t < .3 && ad > 4) e.face = sgn(dx);
    if (e.t > { husk: .56, slinger: .7, shellback: .75, wisp: .5 }[e.type]) {
      go(e, 'strike'); if (e.type === 'husk') e.vx = e.face * 120; if (e.type === 'slinger') { shoot(e.x + e.face * 6, e.y - 36, 135, e.dmg, { e }); go(e, 'recover'); }
      if (e.type === 'wisp') { const a = Math.atan2(p.y - 8 - e.y, dx); e.vx = Math.cos(a) * 235; e.vy = Math.sin(a) * 235; e.face = sgn(e.vx); }
    }
  } else if (act === 'strike') {
    let b;
    if (e.type === 'husk') { e.vx = near(e.vx, 0, 500 * dt); b = [e.face > 0 ? e.x : e.x - 24, e.y - 26, 24, 24]; if (e.t > .2) { go(e, 'recover'); } }
    if (e.type === 'shellback') { e.vx = e.face * 205 * q; b = [e.x - 15, e.y - 20, 30, 20]; if (Math.random() < .4) burst(e.x - e.face * 12, e.y, 1, ['#8a819a', '#5b5568'], 60, .4, 2); if (e.t > .85 || (e.bump && e.t > .1)) { if (e.bump) { jolt(0, 3); e.st = 'stun'; e.t = 0; e.stunFor = 1; } else go(e, 'recover'); } }
    if (e.type === 'wisp') { b = [e.x - 7, e.y - 13, 14, 14]; if (e.t > .55 || e.ground || e.bump) go(e, 'recover'); }
    if (b && !e.done && over(b, box(p)) && hurt(e.dmg, { x: e.x, e })) e.done = 1;
  } else if (act === 'recover') { e.vx = near(e.vx, 0, 400 * dt); if (e.type === 'wisp') e.vy = near(e.vy, -50, 300 * dt); if (e.t > { husk: .7, slinger: 1, shellback: 1, wisp: .7 }[e.type]) { go(e, 'walk'); e.wait = { husk: .3, slinger: .8, shellback: .6, wisp: .9 }[e.type] + Math.random() * .6; } }
  if (e.type === 'slinger') { const f = floorAt(e.x, e.y - 20); if (e.kbT > 0 || f == null || e.y < f - 3) e.vy = Math.min(300, e.vy + GRAV * .6 * dt); } else if (!e.fly || act === 'stun') e.vy = Math.min(400, e.vy + GRAV * dt * (e.fly ? .3 : 1));
  move(e, dt); if (arena && e.y < L.H * TS) e.x = clamp(e.x, arena.x0 * TS + e.w / 2, arena.x1 * TS - e.w / 2);
}
function stepWarden(e, dt) {
  e.t += dt; const [h0, h1] = e.hands, fl = arena ? arena.x0 * TS : e.x - 160, fr = arena ? arena.x1 * TS : e.x + 160, dx = p.x - e.x, sp = e.p2 ? 1.3 : 1;
  const home = (h, k = 7) => { h.x += (e.x + h.s * 38 - h.x) * Math.min(1, dt * k); h.y += (e.y - 32 + Math.sin(time * 2 + h.s) * 4 - h.y) * Math.min(1, dt * k); h.open = 0; h.hot = 0; };
  if (!e.p2 && e.hp < e.max * .5) { e.p2 = 1; e.safe = 1.3; e.armor = e.maxArmor; go(e, 'idle'); e.t = -.8; e.moves = 0; jolt(.12, 7); flash = .12; Snd.play('slam'); say('The mask cracks', e.x, e.y - 100, ROT2, 2); burst(e.x, e.y - 60, 30, ramp('rot'), 180, 1, 3); spawn('husk', clamp(e.x - sgn(dx) * 60, fl + 20, fr - 20), e.y); e.st = 'idle'; }
  if (e.st === 'stun') { h0.x += (e.x - 30 - h0.x) * dt * 8; h1.x += (e.x + 30 - h1.x) * dt * 8; for (const h of e.hands) { h.y = Math.min(e.y, h.y + 160 * dt); h.open = h.hot = 0; } if (e.t > e.stunFor) go(e, 'idle'); return; }
  if (e.st === 'idle') {
    home(h0); home(h1); if (Math.abs(dx) > 10) e.face = sgn(dx); const want = Math.abs(dx) > 110 ? sgn(dx) : Math.abs(dx) < 54 ? -sgn(dx) : 0; e.x = clamp(e.x + want * e.speed * dt, fl + 50, fr - 50);
    if (e.t > 1.15 / sp) { e.mv = ['slam', 'sweep', 'volley'][e.n++ % 3]; go(e, 'wind'); e.h = dx < 0 ? 0 : 1; e.act = e.hands[e.h]; e.moves = e.p2 && e.mv === 'slam' ? 1 : 0; } return;
  }
  const h = e.act; e.hands.forEach(o => o !== h && home(o));
  if (e.st === 'wind') {
    if (e.mv === 'slam') { h.hot = e.t > .55; h.x += ((e.t < .6 ? p.x : h.x) - h.x) * Math.min(1, dt * 9); h.x = clamp(h.x, fl + 12, fr - 12); h.y += (e.y - 92 - h.y) * Math.min(1, dt * 9); if (e.t > .85 / sp) go2(e, 'strike'); }
    if (e.mv === 'sweep') { if (e.t < .1) e.dir = dx > 0 ? -1 : 1; const sx = e.dir < 0 ? fr - 14 : fl + 14; h.hot = e.t > .5; h.x += (sx - h.x) * Math.min(1, dt * 9); h.y += (e.y - h.y) * Math.min(1, dt * 9); if (e.t > .95 / sp) go2(e, 'strike'); }
    if (e.mv === 'volley') { for (const o of e.hands) { o.open = 1; o.hot = e.t > .5; o.x += (e.x + o.s * 34 - o.x) * dt * 8; o.y += (e.y - 72 - o.y) * dt * 8; } if (e.t > .8 / sp) { go2(e, 'strike'); e.k = 0; } }
  } else if (e.st === 'strike') {
    if (e.mv === 'slam') { h.y = Math.min(e.y, h.y + 760 * dt); if (!e.done && over([h.x - 10, h.y - 16, 20, 16], box(p)) && hurt(18, { x: h.x, e })) { e.done = 1; if (e.st === 'stun') return; } if (h.y >= e.y) { Snd.play('slam'); jolt(.04, 7); burst(h.x, e.y, 14, ['#8a819a', '#635a74', ROT], 150, .6, 3, { a: -1.57, arc: 2.6, w: 24 }); for (const d of [-1, 1]) shots.push({ k: 'wave', from: 'e', x: h.x + d * 12, y: e.y - 5, vx: d * 135, vy: 0, r: 6, dmg: 10, t: 0, life: 1.1, e }); if (e.moves-- > 0) { e.act = e.hands[e.act === h0 ? 1 : 0]; go(e, 'wind'); e.t = .15; } else go(e, 'recover'); } }
    if (e.mv === 'sweep') { h.y = e.y; h.x += e.dir * 270 * sp * dt; burst(h.x, e.y, 1, ['#8a819a', ROT], 80, .4, 2, { a: -1.57, arc: 1.4 }); if (!e.done && over([h.x - 10, h.y - 15, 20, 15], box(p)) && hurt(e.dmg, { x: h.x, e })) { e.done = 1; if (e.st === 'stun') return; } if (h.x < fl + 14 || h.x > fr - 14) go(e, 'recover'); }
    if (e.mv === 'volley') { const n = e.p2 ? 6 : 4; if (e.t > e.k * .3) { const o = e.hands[e.k++ % 2]; shoot(o.x, o.y - 8, 150, 9, { e }); } if (e.k >= n) go(e, 'recover'); }
  } else if (e.st === 'recover') { if (e.mv !== 'volley') { h.hot = 0; h.y = Math.min(e.y, h.y + 200 * dt); } if (e.t > 1.15 / sp) go(e, 'idle'); }
}
const go2 = (e, st) => { e.st = st; e.t = 0; e.done = 0; };

// ---------- world step ----------
function stepArena(dt) {
  if (swing > 0) swing -= dt;
  if (arena) {
    if (!foes.length && !S.ending) { arena.wait = (arena.wait ?? .5) - dt; if (arena.wait <= 0) { arena.wait = .7; const w = arena.waves[arena.n++]; if (w) w.forEach(([t, x]) => { const f = floorAt(x * TS, 100) ?? 160; spawn(t, x * TS, f); if (t === 'warden') { Snd.play('slam'); if (!calm.matches) shake = 5; } }); else { arena.done = true; arena = null; Snd.mood = 'calm'; Snd.play('flow'); S.goT = 3; if (p.hp < 60) p.hp = Math.min(100, p.hp + 15); } } }
  } else { const a = L.arenas.find(a => !a.done && p.x > a.x0 * TS + 44 && p.x < a.x1 * TS); if (a) { arena = a; a.n = 0; a.wait = a.boss ? .9 : .3; foes = []; Snd.mood = a.boss ? 'boss' : 'fight'; S.arenaT = 0; if (a.boss) say('The Hollow Warden', 258 * TS, 60, ROT2, 2); } }
  L.spawns = L.spawns.filter(s => { if (Math.abs(s.x * TS - p.x) < 170) { spawn(s.type, s.x * TS, s.y * TS); return false; } return true; });
}
function stepShots(dt) {
  for (const s of shots) {
    s.t += dt; if (s.g) s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; const b = [s.x - s.r, s.y - s.r, s.r * 2, s.r * 2];
    if (s.k === 'boulder') { if (Math.random() < .5) burst(s.x, s.y, 1, ramp('earth'), 30, .4, 2); if (foes.some(e => !e.dead && !(e.born < .5) && over(b, box(e))) || solid(Math.floor(s.x / TS), Math.floor((s.y + s.r) / TS))) { s.dead = 1; Snd.play('slam'); jolt(.05, 6); spark('boom', s.x, s.y, { dur: .32 }); burst(s.x, s.y, 20, ramp('earth'), 190, .7, 3); const a = { hits: new Set(), id: ++hitId }; strike([s.x - 46, s.y - 40, 92, 70], a, s.dmg, { el: 'earth', gain: 12, kb: 190, up: 150, stun: .6 }); smash(s.x, s.y, 26); } }
    else if (s.k === 'wave') { if (s.t > s.life || !T(Math.floor(s.x / TS), Math.floor((s.y + 8) / TS))) s.dead = 1; if (over(b, box(p)) && !s.hitP) { if (hurt(s.dmg, { x: s.x })) { s.hitP = 1; s.dead = 1; } } }
    else {
      if (Math.random() < .4) burst(s.x, s.y, 1, s.from === 'e' ? ramp('rot') : ramp(s.el || 'air'), 20, .3, 2, { g: 0 });
      if (solid(Math.floor(s.x / TS), Math.floor(s.y / TS)) || s.t > 4) s.dead = 1;
      if (s.from === 'e') { for (const w of walls) if (w.t > .08 && Math.abs(s.x - w.x) < 9 && s.y > w.y - 34) { s.dead = 1; w.hp--; w.hitT = .1; addFocus(8); addSurge(3); Snd.play('block'); burst(s.x, s.y, 6, ramp('earth'), 90, .4, 2); } if (!s.dead && over(b, box(p))) { const was = s.from; if (hurt(s.dmg, { x: s.x, shot: s }) && s.from === was) s.dead = 1; } }
      else for (const e of foes) if (!s.dead && over([b[0] - 3, b[1] - 3, b[2] + 6, b[3] + 6], box(e)) && hit(e, s.dmg, { el: s.el, dir: sgn(s.vx), kb: 120, direct: false, stun: .5 })) s.dead = 1;
      if (s.dead) burst(s.x, s.y, 6, s.from === 'e' ? ramp('rot') : ramp(s.el || 'air'), 80, .3, 2);
    }
  }
  shots = shots.filter(s => !s.dead);
}
function step(dt) {
  S.t += dt; time += dt; for (const k in buf) if (buf[k] > 0) buf[k] -= dt;
  if (S.mode === 'play') { S.stats.time += dt; S.arenaT = (S.arenaT || 0) + dt; stepPlayer(dt); if (S.mode !== 'play') return; stepArena(dt); foes.forEach(e => !e.dead && stepFoe(e, dt)); foes = foes.filter(e => !e.dead); stepShots(dt); if (S.goT > 0) S.goT -= dt; if (S.ending && (S.ending -= dt) <= 0) win(); }
  for (const c of cells) { if (c.wait > 0) { c.wait -= dt; continue; } c.t -= dt; if (c.k === 'fire' && Math.random() < .08) burst(c.x, c.y - 6, 1, ramp('fire'), 20, .5, 1, { g: -150, w: 14 }); } cells = cells.filter(c => c.t > 0);
  for (const w of walls) { w.t += dt; w.hitT -= dt; if (w.t > 4.5 || w.hp <= 0) { w.dead = 1; burst(w.x, w.y - 14, 12, ramp('earth'), 110, .6, 3, { h: 26 }); } } walls = walls.filter(w => !w.dead);
  for (const q of picks) { q.t += dt; const d = Math.hypot(p.x - q.x, p.y - 12 - q.y); if (q.t > .5 && d < 70) { q.x += (p.x - q.x) / d * 190 * dt; q.y += (p.y - 12 - q.y) / d * 190 * dt; } else { q.vy += 400 * dt; const f = floorAt(q.x, q.y); q.y = Math.min(q.y + q.vy * dt, (f ?? 999) - 5); } if (q.t > .3 && d < 14 && S.mode === 'play') { q.dead = 1; Snd.play('pick'); if (q.k === 'hp') { p.hp = Math.min(100, p.hp + 18); say('+18', p.x, p.y - 32, '#9fe0a0'); } else addFocus(35); } } picks = picks.filter(q => !q.dead && q.t < 14);
  for (const b of bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; } bits = bits.filter(b => b.t < b.life); for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < f.dur); for (const s of says) s.t += dt; says = says.filter(s => s.t < (s.scale > 1 ? 1.1 : .8));
  // scarf: a short rope pulled by wind and motion
  const h = p.tail; h[0] = { x: p.x - p.face * 3 + (p.pose[2] || 0) * p.face, y: p.y + p.pose[3] }; for (let i = 1; i < h.length; i++) { const a = h[i - 1], b = h[i]; b.x += (-p.face * 26 - p.vx * .25 + Math.sin(time * 5 - i * .8) * 6) * dt * 2.2; b.y += (16 - p.vy * .1 + Math.sin(time * 6 - i) * 24) * dt * 1.6; const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; if (d > 2.6) { b.x = a.x + (b.x - a.x) / d * 2.6; b.y = a.y + (b.y - a.y) / d * 2.6; } }
  let tx = p.x - VW / 2 + p.face * 22, ty = p.y - 118; if (arena) tx = clamp(tx, arena.x0 * TS, arena.x1 * TS - VW); cam.x += (clamp(tx, 0, L.W * TS - VW) - cam.x) * Math.min(1, dt * 5); cam.y += (clamp(ty, 0, L.H * TS - VH) - cam.y) * Math.min(1, dt * 6);
}
function win() { S.mode = 'win'; S.t = 0; const s = S.stats, score = 62 + s.parries * 3 + s.combos * 3 + s.flows - s.hurts * 4 - s.falls * 3 - s.deaths * 12; S.rank = score >= 90 ? 'S' : score >= 72 ? 'A' : score >= 50 ? 'B' : 'C'; const b = store.get().best; if (!b || s.time < b.time) store.set({ best: { time: s.time, rank: S.rank } }); store.set({ cp: -1, stats: null }); Snd.mood = 'calm'; }

// ---------- drawing ----------
function pose() {
  const a = p.act, q = (n, d) => Math.min(n - 1, Math.floor(d * n)), E = POSE;
  if (p.wake > 0) return p.wake === 1 ? E.sleep : mixPose(E.idle2, E.sleep, Math.round(p.wake * 4) / 4);
  if (S.mode === 'dead') return mixPose(E.hurt, E.sleep, Math.min(1, Math.round(S.t * 12) / 5));
  if (a) {
    const t = a.t / a.dur;
    if (a.k === 'atk') { if (a.el === 'water') return a.t < .08 ? E.whip0 : a.t < .26 ? E.whip1 : mixPose(E.whip1, E.idle, .5); if (a.el === 'earth') return a.t < .1 ? mixPose(E.idle, E.stomp0, .6) : a.t < .2 ? E.stomp0 : E.stomp1; if (a.el === 'fire') return a.step === 2 ? (a.t < .05 ? E.stomp0 : E.kick) : a.t < .04 ? E.guard : a.step ? E.jab2 : E.jab1; return E.spin; }
    if (a.k === 'plunge' || a.k === 'rest') return a.k === 'rest' || a.t > .06 ? E.stomp1 : E.stomp0; if (a.k === 'guard') return E.guard; if (a.k === 'dodge') return E.glide; if (a.k === 'hurt') return E.hurt; if (a.k === 'surge') return E.surge;
    if (a.k === 'sig') { if (a.el === 'fire') return E.kick; if (a.el === 'air') return a.t < .12 ? E.whip0 : E.gust; if (a.el === 'water') return a.t < .16 ? E.heave1 : E.heave0; return a.t < .2 ? E.heave0 : E.heave1; }
  }
  if (p.gliding) return E.glide; if (!p.ground) return p.vy < 0 ? E.jump : E.fall; if (Math.abs(p.vx) > 25) return runPose(Math.floor(p.anim / 9) % 6); return Math.floor(time * 2.4) % 2 ? E.idle2 : E.idle;
}
function drawPlayer(g) {
  const E = EL[p.el] || { main: '#a08fb0', dark: '#6b5a7e', deep: '#4a3d5c' }; p.pose = pose(); const show = !(p.inv > 0 && S.mode === 'play' && p.act?.k !== 'dodge' && Math.floor(time * 20) % 2 && !(p.surging > 0));
  if (p.wake <= 0) { for (let i = 1; i < p.tail.length; i++) line(g, p.tail[i - 1].x, p.tail[i - 1].y, p.tail[i].x, p.tail[i].y, i < 6 ? 4 : 3, INK); for (let i = 1; i < p.tail.length; i++) line(g, p.tail[i - 1].x, p.tail[i - 1].y, p.tail[i].x, p.tail[i].y, i < 6 ? 2 : 1, i % 3 ? E.main : E.dark); }
  if (p.act?.k === 'dodge') for (let i = 1; i < 4; i++) sprite(g, p.x - sgn(p.vx) * i * 9, p.y, p.face, s => bender(s, p.pose, p.el), { tint: PAL.air[10 - i * 2], edge: null });
  if (!show) return; const spin = p.act?.k === 'atk' && p.act.el === 'air' && Math.floor(p.act.t * 16) % 2, sur = p.surging > 0;
  sprite(g, p.x, p.y, spin ? -p.face : p.face, s => bender(s, p.pose, p.el, { blink: p.blink < 0, glow: sur, sleep: p.wake === 1 }), { edge: sur ? EL[ELS[Math.floor(time * 10) % 4]].main : p.counter > 0 && Math.floor(time * 14) % 2 ? '#fff3c4' : INK });
  if (p.act?.k === 'guard') {
    const y = p.y - 13, c = p.act.t < PARRY ? '#fff' : null;
    if (p.el === 'water') for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + time * 3, r = 17 + Math.sin(a * 3 + time * 9) * 1.5; R(g, p.x + Math.cos(a) * r - 1, y + Math.sin(a) * r * 1.05 - 1, i % 3 ? 2 : 3, i % 4 ? 3 : 2, c || PAL.water[[9, 7, 6, 5][i % 4]]); }
    if (p.el === 'fire') for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28 - time * 4, h = 3 + (i * 7 + Math.floor(time * 12)) % 5; tri(g, p.x + Math.cos(a) * 15 - 2, y + Math.sin(a) * 16, p.x + Math.cos(a) * 17, y + Math.sin(a) * 16 - h, p.x + Math.cos(a) * 15 + 2, y + Math.sin(a) * 16, c || PAL.fire[[6, 8, 10][i % 3]]); }
    if (p.el === 'earth' && c) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; R(g, p.x + Math.cos(a) * 16, y + Math.sin(a) * 16, 3, 3, PAL.earth[8]); }
  }
}
function drawFx(g, f) {
  const n = f.t / f.dur, k = Math.min(4, Math.floor(n * 5)), E = f.el ? ramp(f.el) : null, d = f.face;
  if (f.k === 'whip') { const len = [26, 62, 74, 72, 58][k] * (p.surging > 0 ? 1.35 : 1), arc = [-26, -16, 4, 10, 12][k], x0 = p.x + d * 10, y0 = p.y - 17; const pt = t => [x0 + d * len * t, y0 + Math.sin(t * 3.1) * arc + Math.sin(t * 9 - k * 1.6) * 3 * t]; for (const [w, c, o] of [[4.2, 2, 0], [3.2, 4, 0], [2.3, 6, 0], [1.2, 9, -1]]) for (let i = 0; i <= 26; i++) { const t = i / 26; if (k > 3 && i % 3 === 0) continue; const [x, y] = pt(t), r = w * (1 - t * .55); disc(g, x, y + o, r, PAL.water[c]); } const [ex, ey] = pt(1); disc(g, ex, ey, k > 1 && k < 4 ? 4 : 2, PAL.water[9]); }
  if (f.k === 'spin') for (let j = 0; j < 3; j++) { const y = p.y - 5 - j * 10, r = (30 - Math.abs(j - 1) * 6) * (p.surging > 0 ? 1.35 : 1) * Math.min(1, .5 + n * 2); for (let i = 0; i < 22; i++) { const a = n * 22 * d + j * 2 + i * .12; const s = Math.sin(a); R(g, p.x + Math.cos(a) * r, y + s * 5, i > 14 ? 3 : 2, i > 8 ? 2 : 1, PAL.air[s < 0 ? 6 + (i >> 3) : 9 + (i >> 3)]); } }
  if (f.k === 'jab') { const l = (f.big ? [16, 28, 30, 22, 12] : [12, 20, 20, 14, 8])[k], w = f.big ? 9 : 6; for (const [s, c] of [[1, 4], [.78, 6], [.55, 9], [.3, 12]]) { tri(g, f.x - d * 2, f.y - w * s, f.x + d * l * (.5 + s * .5), f.y - k, f.x - d * 2, f.y + w * s, PAL.fire[c]); disc(g, f.x, f.y, w * s * .8, PAL.fire[c]); } }
  if (f.k === 'quake') for (let i = -4; i <= 4; i++) { const x = f.x + i * f.r / 4.2, h = ([8, 18, 20, 13, 5][k]) * (1 - Math.abs(i) * .11) * (i ? 1 : .4); tri(g, x - 5, f.y, x + i, f.y - h, x + 5, f.y, PAL.earth[3]); tri(g, x - 3, f.y, x + i, f.y - h, x + 1, f.y, PAL.earth[6]); R(g, x + i, f.y - h, 1, 2, PAL.earth[9]); }
  if (f.k === 'boom') { disc(g, f.x, f.y, [16, 26, 30, 0, 0][k], PAL.earth[[9, 8, 6, 5, 4][k]]); if (k < 3) disc(g, f.x, f.y, [6, 18, 27][k], PAL.earth[[9, 5, 3][k]]); for (let i = 0; i < 10; i++) { const a = i * .628, r = 14 + n * 34; tri(g, f.x + Math.cos(a) * r - 3, f.y + Math.sin(a) * r + 3, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r - 4, f.x + Math.cos(a) * r + 4, f.y + Math.sin(a) * r + 2, PAL.earth[5 + i % 3]); } }
  if (f.k === 'gust') for (let j = 0; j < 6; j++) { const y = f.y - 26 + j * 10, a = f.r * Math.max(0, n * 1.3 - .35), b = f.r * Math.min(1, n * 1.6 + .1); for (let x = a; x < b; x += 2) { const q = Math.sin(x * .045 + j * .5 + n * 6) * (2 + x * .03); R(g, f.x + d * x, Math.min(p.y - 1, y + (j - 2.5) * x * .02 + q), 3, x > b - 16 ? 3 : 2, PAL.air[x > b - 24 ? 11 : x > b - 60 ? 8 : 5]); } }
  if (f.k === 'ring' || f.k === 'parry') { const c = E || [PAL.fire[12], PAL.fire[10], PAL.fire[8], PAL.air[9]], r = 6 + n * (f.k === 'parry' ? 30 : 22); for (let i = 0; i < 28; i++) { const a = i * .2244; if (k > 2 && i % 2) continue; R(g, f.x + Math.cos(a) * r - 1, f.y + Math.sin(a) * r - 1, k < 2 ? 3 : 2, k < 2 ? 3 : 2, c[Math.min(3, k)]); } if (f.k === 'parry') for (let i = 0; i < 4; i++) { const l = [16, 26, 20, 10, 4][k]; line(g, f.x, f.y, f.x + (i < 2 ? (i ? l : -l) : 0), f.y + (i > 1 ? (i > 2 ? l : -l) : 0), k < 2 ? 3 : 1, '#fff'); } }
  if (f.k === 'burst') { for (let i = 0; i < 16; i++) { const a = i * .3927, r = 10 + n * 40; tri(g, f.x + Math.cos(a - .15) * r, f.y + Math.sin(a - .15) * r, f.x + Math.cos(a) * (r + 12 - k * 2), f.y + Math.sin(a) * (r + 12 - k * 2), f.x + Math.cos(a + .15) * r, f.y + Math.sin(a + .15) * r, PAL.fire[[12, 10, 8, 6, 4][k]]); } }
  if (f.k === 'blaze') for (let i = -6; i <= 6; i++) { const h = [14, 40, 46, 30, 12][k] * (1 - Math.abs(i) / 9); tri(g, f.x + i * 14 - 7, f.y, f.x + i * 14 + (k % 2 ? 3 : -3), f.y - h, f.x + i * 14 + 7, f.y, PAL.fire[6]); tri(g, f.x + i * 14 - 4, f.y, f.x + i * 14, f.y - h * .6, f.x + i * 14 + 4, f.y, PAL.fire[10]); }
  if (f.k === 'swap') { const c = E, r = 20 - n * 6; for (let i = 0; i < 12; i++) { const a = i * .5236 + n * 5; R(g, p.x + Math.cos(a) * r, p.y - 13 + Math.sin(a) * r, 3 - (k > 2), 3 - (k > 2), c[k > 3 ? 2 : i % 2]); } }
  if (f.k === 'puff') for (const s of [-1, 1]) { const x = f.x + s * (4 + n * 12); disc(g, x, f.y - 2 - n * 2, 3 - k * .6, '#cdbccb'); }
  if (f.k === 'hit') { const l = [5, 9, 7, 4, 2][k]; for (let i = 0; i < 4; i++) { const a = i * 1.57 + .5; line(g, f.x + Math.cos(a) * l * .3, f.y + Math.sin(a) * l * .3, f.x + Math.cos(a) * l, f.y + Math.sin(a) * l, 1 + (k < 2), '#fff'); } }
}
function drawCells(g) {
  for (const c of cells) {
    if (c.wait > 0 || c.x < cam.x - 20 || c.x > cam.x + VW + 20) continue; const s = Math.floor(rnd(c.x) * 9);
    if (c.k === 'ice') { const f = c.t < .8 ? 5 : 7; R(g, c.x - 8, c.y - 2, 16, 4, PAL.water[f]); R(g, c.x - 8, c.y - 2, 16, 1, PAL.water[10]); R(g, c.x - 8 + s, c.y, 4, 1, PAL.water[9]); if (c.t > .5) { tri(g, c.x - 6 + s * .5, c.y - 2, c.x - 3 + s * .5, c.y - 7 - s * .6, c.x - 1 + s * .5, c.y - 2, PAL.water[8]); R(g, c.x - 4 + s * .5, c.y - 6, 1, 4, PAL.water[10]); } }
    else { const fr = Math.floor(time * 11 + s) % 4, h = Math.min(1, c.t) * ([12, 16, 13, 18][fr]); for (const [o, k, w] of [[-4, .8, 5], [3, 1, 6]]) { tri(g, c.x + o - w, c.y, c.x + o + (fr % 2 ? 2 : -2), c.y - h * k, c.x + o + w, c.y, PAL.fire[5]); tri(g, c.x + o - w * .6, c.y, c.x + o + (fr % 2 ? -1 : 1), c.y - h * k * .65, c.x + o + w * .6, c.y, PAL.fire[8]); tri(g, c.x + o - 2, c.y, c.x + o, c.y - h * k * .35, c.x + o + 2, c.y, PAL.fire[11]); } }
  }
}
function drawFoe(g, e) {
  if (e.born < .5) { const r = e.born / .5; oval(g, e.x, e.y - e.h / 2, (1 - Math.abs(r - .5)) * e.w * .8, e.h * .7 * Math.sin(r * 3), ROTD); oval(g, e.x, e.y - e.h / 2, e.w * .35 * Math.sin(r * 3), e.h * .55 * Math.sin(r * 3), INK); return; }
  const o = e.frozen > 0 ? { tint: PAL.water[8], amt: .72, edge: PAL.water[4] } : e.flash > 0 ? { tint: '#fff' } : e.st === 'wind' && Math.floor(time * 12) % 3 === 0 ? { tint: ROT2, amt: .55, edge: ROT } : e.chill > 0 ? { tint: PAL.water[6], amt: .38 } : {}, jx = e.frozen > 0 && e.frozen < .5 ? Math.round(Math.sin(time * 60)) : 0;
  if (e.hands) for (const h of [e.hands[e.face > 0 ? 0 : 1]]) sprite(g, h.x, h.y, h.s, s => fist(s, h.open, h.hot), o);
  sprite(g, e.x + jx, e.y, e.face, s => e.art(s, e, e.frozen > 0 ? e.seed : time + e.seed), o);
  if (e.hands) for (const h of [e.hands[e.face > 0 ? 1 : 0]]) sprite(g, h.x, h.y, h.s, s => fist(s, h.open, h.hot), o);
  if (e.frozen > 0) { tri(g, e.x - e.w * .7, e.y, e.x - e.w * .5, e.y - 12, e.x - 1, e.y, PAL.water[9]); tri(g, e.x, e.y, e.x + e.w * .5, e.y - 9, e.x + e.w * .8, e.y, PAL.water[7]); }
  if (e.st === 'stun' && e.stunFor > .6) for (let i = 0; i < 3; i++) R(g, e.x + Math.cos(time * 6 + i * 2.1) * 8, e.y - (e.hands ? 82 : e.h + 6) + Math.sin(time * 6 + i * 2.1) * 2, 2, 2, '#fff3c4');
  if (e.type !== 'warden' && e.hp < e.max) { const w = 18, y = e.y - e.h - 10; R(g, e.x - w / 2 - 1, y - 1, w + 2, 4, INK); R(g, e.x - w / 2, y, Math.max(1, w * e.hp / e.max), 2, e.armor > 0 ? '#c99a4b' : ROT); }
}
function drawShot(g, s) {
  if (s.k === 'boulder') { disc(g, s.x, s.y, s.r + 1, INK); disc(g, s.x, s.y, s.r, PAL.earth[4]); disc(g, s.x - 2, s.y - 2, s.r * .65, PAL.earth[6]); const a = s.t * 9; R(g, s.x + Math.cos(a) * 4, s.y + Math.sin(a) * 4, 3, 2, PAL.earth[2]); R(g, s.x - Math.cos(a) * 3, s.y - Math.sin(a) * 4, 2, 2, PAL.earth[8]); return; }
  if (s.k === 'wave') { const h = 13 + Math.sin(s.t * 30) * 2, d = sgn(s.vx); tri(g, s.x - d * 9, s.y + 5, s.x + d * 4, s.y + 5 - h, s.x + d * 6, s.y + 5, ROTD); tri(g, s.x - d * 5, s.y + 5, s.x + d * 3, s.y + 6 - h * .7, s.x + d * 5, s.y + 5, ROT); R(g, s.x + d * 2, s.y - 1, 2, 4, ROT2); return; }
  const c = s.from === 'e' ? [ROTD, ROT, ROT2] : [EL[s.el || 'air'].dark, EL[s.el || 'air'].main, EL[s.el || 'air'].light], w = Math.floor(s.t * 14) % 2; disc(g, s.x, s.y, s.r + 1 + w, INK); disc(g, s.x, s.y, s.r + w, c[0]); disc(g, s.x, s.y, s.r - 1, c[1]); disc(g, s.x - 1, s.y - 1, s.r * .4, c[2]);
}
function world(g) {
  const cx = Math.round(cam.x + (shake > .3 ? (Math.random() - .5) * shake : 0)), cy = Math.round(cam.y + (shake > .3 ? (Math.random() - .5) * shake * .7 : 0));
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sky, 0, 0); layers.forEach((l, i) => { const o = Math.round(cx * [.08, .22, .45][i] + time * 0) % 640, y = Math.round((28 - cy) * [.1, .25, .5][i]); g.drawImage(l, -o, y); if (o > 320) g.drawImage(l, 640 - o, y); });
  g.drawImage(propC, cx, 0, VW, L.H * TS, 0, -cy, VW, L.H * TS); g.translate(-cx, -cy);
  for (const s of L.shrines) if (Math.abs(s.x * TS - cx - 160) < 200) sprite(g, s.x * TS, s.y * TS, 1, q => shrine(q, s.el, time, s.lit));
  g.drawImage(tileC, cx, 0, VW, L.H * TS, cx, 0, VW, L.H * TS);
  for (const j of L.jars) if (!j.gone && Math.abs(j.x * TS - cx - 160) < 180) sprite(g, j.x * TS, j.y * TS, 1, q => { disc(q, 0, -6, 5, '#8f5743'); disc(q, -1, -7, 3, '#c98a63'); R(q, -3, -13, 6, 2, '#c98a63'); R(q, -4, -6, 9, 1, '#e8b98c'); });
  if (arena) for (const x of [arena.x0 * TS + 1, arena.x1 * TS - 2]) for (let i = 0; i < 26; i++) { const y = 160 - ((i * 13 + time * 40) % 150), w = Math.sin(time * 4 + i) * 3; R(g, x + w, y, 2, 5, i % 3 ? ROTD : ROT); }
  drawCells(g); for (const w of walls) { const h = 30 * Math.min(1, w.t * 10), o = w.hitT > 0 ? 1 : 0; sprite(g, w.x + o, w.y, 1, q => { R(q, -7, -h, 14, h, PAL.earth[3]); tri(q, -7, -h, -2, -h - 6, 7, -h, PAL.earth[4]); R(q, -7, -h, 4, h, PAL.earth[5]); R(q, -3, -h * .6, 8, 1, PAL.earth[1]); R(q, 2, -h * .3, 5, 1, PAL.earth[1]); R(q, -6, -h, 8, 2, PAL.earth[13]); if (w.hp < 3) line(q, 1, -h, -3, -h * .4, 1, PAL.earth[0]); if (w.hp < 2) line(q, 4, -h * .6, -2, -2, 1, PAL.earth[0]); }); }
  foes.forEach(e => drawFoe(g, e)); shots.forEach(s => drawShot(g, s)); drawPlayer(g); fx.forEach(f => drawFx(g, f));
  for (const b of bits) { const s = b.t / b.life > .6 ? Math.max(1, b.s - 1) : b.s; R(g, b.x, b.y, s, s, b.c[Math.min(b.c.length - 1, Math.floor(b.t / b.life * b.c.length))]); }
  for (const q of picks) { const y = q.y + Math.sin(q.t * 5) * 1.5, c = q.k === 'hp' ? ['#2f6b4a', '#6fca86', '#dff8d8'] : ['#7a5a1c', '#f0c65a', '#fff3c4']; if (q.t > 11 && Math.floor(q.t * 10) % 2) continue; disc(g, q.x, y, 5, INK); disc(g, q.x, y, 4, c[0]); disc(g, q.x, y, 3, c[1]); R(g, q.x - 1, y - 2, 2, 2, c[2]); }
  for (const s of says) text(g, s.s, clamp(s.x, cx + 26 * s.scale, cx + VW - 26 * s.scale), s.y - Math.min(1, s.t * 5) * 8 - s.t * 5, s.c, { align: 1, scale: s.scale });
  if (S.goT > 0 && Math.floor(time * 3) % 3) text(g, 'Onward \u2192', cx + VW - 8, cy + 70, '#fff3c4', { align: 2 });
  g.setTransform(1, 0, 0, 1, 0, 0); // petals on the wind, nearest of all
  for (let i = 0; i < 16; i++) { const v = 14 + rnd(i) * 22, x = ((rnd(i + 3) * 400 + time * v - cx * (.6 + rnd(i) * .7)) % 340 + 340) % 340 - 10, y = (rnd(i + 8) * 190 + time * (5 + rnd(i) * 6) + Math.sin(time * 1.3 + i) * 9) % 190 - 5; R(g, x, y, 1 + (i % 3 > 0), 1 + (Math.floor(time * 4 + i) % 2), i % 2 ? '#f6b8a4' : '#ffe0c8'); }
  if (flash > 0) { g.fillStyle = '#fff'; g.globalAlpha = calm.matches ? .25 : Math.min(.8, flash * 4); g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
}
const bar = (g, x, y, w, h, v, c, hi, back = '#33244a') => { R(g, x - 1, y - 1, w + 2, h + 2, INK); R(g, x, y, w, h, back); const n = Math.round(w * clamp(v, 0, 1)); R(g, x, y, n, h, c); R(g, x, y, n, 1, hi); };
let tipNow = '';
function hud(g) {
  if (p.have.length || p.hp < 100 || S.t > 1) {
    bar(g, 8, 8, 84, 6, p.hp / 100, p.hp < 30 && Math.floor(time * 5) % 2 ? '#ff8f8a' : '#d8485c', '#ff9a94'); text(g, 'Health', 96, 7, '#ffd9d2');
    if (p.have.length) { bar(g, 8, 18, 84, 5, p.focus / 100, p.surging > 0 ? '#fff3c4' : p.noT > 0 ? '#b8708c' : '#e8b64a', '#ffe9a8'); text(g, 'Focus', 96, 16, '#ffe9b8'); }
    if (p.have.length > 1 || p.surge > 0) { const v = p.surging > 0 ? p.surging / SURGE_TIME : p.surge / 100, full = p.surge >= 100; const n = Math.round(84 * v); R(g, 7, 26, 86, 5, INK); R(g, 8, 27, 84, 3, '#33244a'); for (let i = 0; i < n; i++) R(g, 8 + i, 27, 1, 3, p.surging > 0 || full ? EL[ELS[Math.floor(i / 21 + time * 4) % 4]].main : EL[ELS[Math.floor(i / 21)]].dark); text(g, p.surging > 0 ? 'Surging' : full ? `Surge: ${K().surge}` : 'Surge', 96, 25, full || p.surging > 0 ? '#fff' : '#cbb8d4'); }
  }
  ELS.forEach((el, i) => { const has = p.have.includes(el); if (!p.have.length) return; const x = VW - 78 + i * 18, y = 8, on = el === p.el, dn = p.deny?.el === el ? Math.round(Math.sin(p.deny.t * 60)) : 0; R(g, x - 1 + dn, y - 1, 17, 17, on ? EL[el].light : INK); R(g, x + dn, y, 15, 15, has ? EL[el].deep : '#2a1f3a'); if (!has) { R(g, x + 7, y + 7, 1, 1, '#6b5a7e'); return; } icon(g, el, x + 3 + dn, y + 3); if (p.cd[el] > 0 && p.surging <= 0) { const h = Math.ceil(15 * p.cd[el] / SWAP_CD); for (let j = 0; j < h; j++) for (let k = j % 2; k < 15; k += 2) R(g, x + k + dn, y + j, 1, 1, INK); } text(g, i + 1, x + 7, y + 17, on ? '#fff' : '#cbb8d4', { align: 1 }); });
  const b = foes.find(e => e.type === 'warden'); if (b) { text(g, 'The Hollow Warden', 160, 150, '#ffd9f4', { align: 1 }); bar(g, 70, 163, 180, 5, b.hp / b.max, '#c23fa8', ROT2); if (b.armor > 0) bar(g, 70, 170, 180, 2, b.armor / b.maxArmor, '#c99a4b', '#f0d08a'); }
  let s = ''; const k = K();
  if (S.mode === 'play' && !S.ending) { if (arena) s = arena.tip && S.arenaT < 9 ? arena.tip(k) : arena.boss && S.arenaT > 2.5 && S.arenaT < 9 ? 'Jump the shockwaves. Parry a fist to stagger the Warden.' : ''; else if (!(p.wake === 1 && S.t < .8)) { const t = L.tips.find(t => p.x > t.x0 * TS && p.x < t.x1 * TS); s = t ? t.f(k) : ''; } }
  if (s !== tipNow) { tipNow = s; $('say').textContent = s; } if (s && !small) { const ls = wrap(s, 250), h = ls.length * 10 + 5, y = arena?.boss ? 34 : 38, w = Math.max(...ls.map(textW)) + 14; R(g, 160 - w / 2, y, w, h, INK); R(g, 160 - w / 2 + 1, y + 1, w - 2, h - 2, '#2d2040'); ls.forEach((l, i) => text(g, l, 160, y + 4 + i * 10, '#fbeee0', { align: 1, edge: null })); }
}
function dim(g, a = .62) { g.globalAlpha = a; R(g, 0, 0, VW, VH, INK); g.globalAlpha = 1; }
function logo(g, x, y) { const a = 'Four Winds', b = 'Rising'; for (const [s, dy] of [[a, 0], [b, 27]]) { text(g, s, x + 1, y + dy + 3, '#5c2136', { scale: 4, edge: '#5c2136' }); text(g, s, x, y + dy, '#fff1dc', { scale: 4, edge: '#5c2136' }); } }
function title(g) {
  world2(g); logo(g, 15, 18);
  const s = store.get(), again = s.cp >= 0, on = Math.floor(time * 1.6) % 3; text(g, 'Wake the elements. Find your own style.', 15, 84, '#ffe0c8');
  if (on) text(g, touch ? (again ? 'Tap to continue' : 'Tap to wake') : again ? 'Enter to continue' : 'Enter to wake', 15, 99, '#fff', { scale: 1 }); if (s.best) text(g, `Best: ${clock(s.best.time)}, rank ${s.best.rank}`, 15, 112, '#f2c9b8');
}
function world2(g) { // the title picture: the bender on a ruined ledge, facing the broken seal
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sky, 0, 0); layers.forEach((l, i) => { const o = Math.round(time * [1, 2.5, 5][i] + [0, 60, 90][i]) % 640; g.drawImage(l, -o, i * 4); if (o > 320) g.drawImage(l, 640 - o, i * 4); });
  g.drawImage(titleC, 0, 0); const t = { ...p }; for (let i = 0; i < 4; i++) { const el = ELS[i], a = time * .9 + i * 1.571, x = 236 + Math.cos(a) * 30, y = 108 + Math.sin(a) * 9; if (Math.sin(a) < 0) orb(g, x, y, el); }
  const w = []; for (let i = 0; i < 15; i++) w.push([232 - i * 2.7, 120 + Math.sin(time * 4 - i * .55) * (i * .45) - i * .25]); for (const [d, c] of [[4, INK], [2, EL.fire.main]]) for (let i = 1; i < 15; i++) line(g, ...w[i - 1], ...w[i], d - (i > 10 ? 1 : 0), c);
  sprite(g, 236, 137, 1, s => bender(s, Math.floor(time * 2) % 2 ? POSE.idle2 : POSE.idle, 'fire', { blink: time % 3.4 < .12 }));
  for (let i = 0; i < 4; i++) { const a = time * .9 + i * 1.571; if (Math.sin(a) >= 0) orb(g, 236 + Math.cos(a) * 30, 118 + Math.sin(a) * 9, ELS[i]); }
  for (let i = 0; i < 26; i++) { const x = (rnd(i) * 360 + time * (18 + rnd(i + 2) * 22)) % 340 - 10, y = (rnd(i + 8) * 190 + time * 7 + Math.sin(time + i) * 10) % 190 - 5; R(g, x, y, 1 + (i % 3 > 0), 1 + (Math.floor(time * 4 + i) % 2), i % 2 ? '#f6b8a4' : '#ffe0c8'); }
}
function orb(g, x, y, el) { disc(g, x, y, 5, INK); disc(g, x, y, 4, EL[el].dark); disc(g, x, y, 3, EL[el].main); R(g, x - 2, y - 2, 2, 2, EL[el].light); }
const titleC = (() => { const W = 22, H = 13, L0 = { W, H, t: new Uint8Array(W * H) }; const f = (x, y, v) => { L0.t[y * W + x] = v; }; for (let y = 9; y < H; y++) for (let x = 12 - (y > 9 ? 1 : 0); x < W; x++) f(x, y, 1); for (let x = 0; x < W; x++) for (let y = 11; y < H; y++) f(x, y, 1); const c = mk(VW, VH), g = c.getContext('2d'); g.translate(0, -7); PROP.pillar(g, 200, 144, 40); PROP.wall(g, 268, 144, 56, 5); PROP.lantern(g, 298, 144); PROP.tree(g, 24, 178); PROP.lantern(g, 132, 176); g.drawImage(paintTiles(L0), 0, 0); return c; })();
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function learn(g) {
  const el = S.learn, E = EL[el], k = K(), y = 34 + Math.round(Math.max(0, .2 - S.t) * 60); dim(g, .5); R(g, 43, y, 234, 114, INK); R(g, 44, y + 1, 232, 112, '#2d2040'); R(g, 44, y + 1, 232, 26, E.deep); sprite(g, 62, y + 30, 1, q => { q.translate(0, 4); orb(q, 0, -19, el); icon(q, el, -4, -23); }, { edge: null });
  text(g, `${E.name} answers you`, 76, y + 6, '#fff', { scale: 2, edge: E.deep });
  [[k.atk, 'Attack'], [k.guard, 'Defense'], [k.sig, 'Special']].forEach(([key, n], i) => { const yy = y + 37 + i * 17, w = Math.max(15, textW(key) + 8); R(g, 54, yy - 3, w, 13, '#6b5a7e'); R(g, 54, yy - 3, w, 11, '#f3e6d6'); text(g, key, 54 + w / 2 + .5, yy, INK, { align: 1, edge: null }); text(g, n, 100, yy, E.light, { edge: null }); text(g, TEACH[el][i], 146, yy, '#fbeee0', { edge: null }); });
  if (S.t > .5 && Math.floor(S.t * 2) % 3 !== 2) text(g, touch ? 'Tap to go on' : `${k.atk} to go on`, 160, y + 95, '#fff3c4', { align: 1, edge: null });
}
function results(g) {
  dim(g, .66); const s = S.stats; text(g, 'The village breathes again', 160, 18, '#fff1dc', { align: 1, scale: 2 });
  [['Time', clock(s.time)], ['Perfect parries', s.parries], ['Elemental combos', s.combos], ['Flow switches', s.flows], ['Hits taken', s.hurts], ['Defeats', s.deaths]].forEach(([a, b], i) => { if (S.t < .25 + i * .12) return; text(g, a, 60, 48 + i * 13, '#e6d3e4'); text(g, b, 176, 48 + i * 13, '#fff', { align: 2 }); });
  if (S.t > 1.1) { text(g, S.rank, 232, 52, { S: '#fff3c4', A: PAL.water[8], B: PAL.earth[15], C: '#d8cbe0' }[S.rank], { align: 1, scale: 8 }); text(g, 'Rank', 232, 112, '#e6d3e4', { align: 1 }); } if (S.t > 1.5) text(g, touch ? 'Tap to play again' : 'Enter to play again', 160, 148, '#fff', { align: 1 });
}
function draw() {
  G.imageSmoothingEnabled = false; const m = S.mode; if (m === 'title') return title(G); world(G); if (m !== 'win') hud(G); if (m === 'learn') learn(G); if (m === 'win') results(G);
  if (m === 'pause') { dim(G); text(G, 'Paused', 160, 62, '#fff1dc', { align: 1, scale: 3 }); text(G, touch ? 'Tap to resume' : 'Esc to resume', 160, 96, '#fff', { align: 1 }); }
  if (m === 'dead' && S.t > .7) { dim(G, .6); text(G, 'The wind goes still', 160, 62, '#fff1dc', { align: 1, scale: 2 }); text(G, touch ? 'Tap to rise from the last shrine' : 'Enter to rise from the last shrine', 160, 92, '#fff', { align: 1 }); }
}

// ---------- input ----------
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyJ: 'atk', KeyZ: 'atk', KeyK: 'guard', KeyX: 'guard', KeyL: 'sig', KeyC: 'sig', KeyI: 'surge', KeyV: 'surge', KeyE: 'next', KeyQ: 'prev', Digit1: 'e1', Digit2: 'e2', Digit3: 'e3', Digit4: 'e4' };
function confirm() {
  Snd.init(); const m = S.mode;
  if (m === 'title') { const s = store.get(); start(s.cp ?? -1, s.stats); return true; } if (m === 'win') { start(-1); return true; } if (m === 'dead' && S.t > .7) { start(S.cp, S.stats); return true; }
  if (m === 'learn' && S.t > .5) { S.mode = 'play'; for (const k in buf) buf[k] = 0; return true; } if (m === 'pause') { pause(); return true; } return false;
}
function start(cp, stats) { load(cp, stats && { ...newStats(), ...stats }); Snd.mood = 'calm'; ui(); }
function pause() { if (S.mode === 'play') { S.mode = 'pause'; for (const k in held) held[k] = 0; } else if (S.mode === 'pause') S.mode = 'play'; ui(); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const a = MAP[e.code], onBtn = e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space'); if (onBtn) return;
  if (a || e.code === 'Enter') e.preventDefault(); if (e.repeat) return; if (touch) { touch = false; ui(); }
  if (e.code === 'KeyM') { $('snd').click(); return; } if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return; }
  if (S.mode !== 'play' && (e.code === 'Enter' || a === 'atk' || (a === 'jump' && S.mode !== 'dead'))) { if (confirm()) return; } Snd.init(); if (a) press(a);
});
addEventListener('keyup', e => { const a = MAP[e.code]; if (a) held[a] = 0; });
addEventListener('blur', () => { for (const k in held) held[k] = 0; if (S.mode === 'play') pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && S.mode === 'play') pause(); });
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch) { touch = true; ui(); } cv.focus(); confirm(); });
for (const b of document.querySelectorAll('[data-a]')) {
  const a = b.dataset.a; b.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType === 'touch') touch = true; b.setPointerCapture?.(e.pointerId); b.classList.add('on'); if (S.mode !== 'play') { confirm(); return; } Snd.init(); press(a); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('on'); held[a] = 0; }); b.addEventListener('contextmenu', e => e.preventDefault());
}
$('snd').onclick = () => { Snd.init(); const on = Snd.toggle(); store.set({ mute: !on }); ui(); }; $('pau').onclick = () => { S.mode === 'pause' ? pause() : S.mode === 'play' && pause(); }; $('new').onclick = () => { store.set({ cp: -1, stats: null }); Snd.init(); start(-1); cv.focus(); };
$('full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { $('full').hidden = true; } cv.focus(); };
let small = false;
function ui() { document.body.classList.toggle('touch', touch); $('snd').textContent = Snd.on ? 'Sound on' : 'Sound off'; $('snd').setAttribute('aria-pressed', Snd.on); $('pau').textContent = S.mode === 'pause' ? 'Resume' : 'Pause'; fit(); }
function fit() {
  const st = $('stage'), w = st.clientWidth, h = st.clientHeight, d = devicePixelRatio || 1, raw = Math.min(w / VW, h / VH), whole = Math.floor(raw * d) / d, k = whole >= raw * .8 ? whole : raw; // whole device pixels when they nearly fill the space
  cv.style.width = VW * k + 'px'; cv.style.height = VH * k + 'px'; small = k < 1.6; document.body.classList.toggle('small', small);
}
new ResizeObserver(fit).observe($('stage'));

// ---------- loop ----------
let last = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000 || 0); last = now; const m = S.mode;
  if (m === 'title') time += dt; else if (m === 'learn' || m === 'win') { S.t += dt; time += dt; } else if (m !== 'pause') tickBy(dt);
  Snd.tick(); draw();
}
function tickBy(dt) {
  if (shake > 0) shake = Math.max(0, shake - dt * 22); if (flash > 0) flash -= dt; if (stop > 0) { stop -= dt; return; } if (slow > 0) { slow -= dt; dt *= .4; }
  acc += dt; while (acc >= 1 / 60) { acc -= 1 / 60; step(1 / 60); if (S.mode === 'learn' || S.mode === 'win') { acc = 0; break; } }
}
function boot(d) {
  if (store.get().mute) Snd.toggle(false); load(-1); if (d && d.play) { start(d.cp, d.stats); S.mode = 'pause'; } else S.mode = 'title'; ui(); requestAnimationFrame(frame);
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ play: S.mode !== 'title' && S.mode !== 'win', cp: S.cp, stats: S.stats }));
window.FourWinds = { get s() { return { S, p, foes, shots, cells, walls, arena, cam, L }; }, press, held, start, spawn, tickBy, draw }; // for testing
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
