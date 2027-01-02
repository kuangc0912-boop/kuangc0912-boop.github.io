/* 吃飽再走 — 遊戲規則引擎
 * 純邏輯，不碰畫面：瀏覽器用它跑遊戲，tools/sim.js 用它在 Node 裡跑自動平衡測試。
 * 每個 step(dt) 會把發生的事放進 this.ev，畫面與音效只讀 ev。
 */
(function (root) {
'use strict';
const NM = root.NM;
const { STALLS, FOES, HEROES, CARDS, PERKS, SPICE, SECRETS, FOG } = NM;
const STEP = 0.05;            // 路徑取樣間距（格）
const COVER = 1.65;           // 攤位離路多近才算「擺在這條街上」
/* 頭目的打嗝條：變慢、暈倒、凍住、口味組合都會讓它增加，滿了就停住 hold 秒，下一次要多 grow 倍。數字是每秒（slow）或每次（rx）加多少 */
const HIC = { base: 30, grow: 1.3, hold: 3.5, slow: 5, stop: 7, push: 8, rx: 3 };
const RAIN = NM.RAIN;
const PUSH = { cap: 1.2, back: .25 }; // 推回去的上限：短時間最多推 1.2 格，每秒恢復 0.25 格
const RING = { R: .46, laps: 2 }; // 圓環：半徑（格）、多繞幾圈
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = Math.hypot;

class RNG {
  constructor(s) { this.s = (s >>> 0) || 1; }
  next() { let t = this.s = (this.s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + (b - a) * this.next(); }
  chance(p) { return this.next() < p; }
  pick(a) { return a[this.int(a.length)]; }
}

/* ───────── 路徑 ───────── */
function buildEdge(id, pts) {
  const P = pts.map(([x, y]) => [x + .5, y + .5]), raw = [P[0]], R = .38;
  for (let i = 1; i < P.length - 1; i++) {
    const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1];
    const l1 = hyp(bx - ax, by - ay), l2 = hyp(cx - bx, cy - by);
    const p = [bx - (bx - ax) / l1 * R, by - (by - ay) / l1 * R], q = [bx + (cx - bx) / l2 * R, by + (cy - by) / l2 * R];
    for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; raw.push([u * u * p[0] + 2 * u * t * bx + t * t * q[0], u * u * p[1] + 2 * u * t * by + t * t * q[1]]); }
  }
  raw.push(P[P.length - 1]);
  const xs = [raw[0][0]], ys = [raw[0][1]];
  let carry = 0;
  for (let i = 1; i < raw.length; i++) {
    const [ax, ay] = raw[i - 1], [bx, by] = raw[i], L = hyp(bx - ax, by - ay);
    let d = STEP - carry;
    while (d <= L) { xs.push(ax + (bx - ax) * d / L); ys.push(ay + (by - ay) * d / L); d += STEP; }
    carry = L - (d - STEP);
  }
  return { id, pts, xs, ys, n: xs.length, len: (xs.length - 1) * STEP, next: [], rem: 0, more: 0 };
}
function edgeAt(e, d, o) {
  const t = clamp(d / STEP, 0, e.n - 1.001), i = t | 0, f = t - i, j = Math.min(i + 1, e.n - 1);
  const ax = e.xs[i], ay = e.ys[i], bx = e.xs[j], by = e.ys[j];
  o.x = ax + (bx - ax) * f; o.y = ay + (by - ay) * f;
  const dx = bx - ax, dy = by - ay, l = hyp(dx, dy) || 1;
  o.nx = -dy / l; o.ny = dx / l; o.dx = dx / l; o.dy = dy / l;
  return o;
}
function buildGraph(stage) {
  const E = {};
  for (const id in stage.edges) E[id] = buildEdge(id, stage.edges[id].p);
  for (const id in stage.edges) E[id].next = (stage.edges[id].next || []).map(k => E[k]);
  remAll(E); return E;
}
/* rem = 走完這段之後還剩幾格；more = 這一段上的圓環多出來的路 */
function remAll(E) { const rem = e => e.next.length ? Math.min(...e.next.map(n => n.len + n.more + rem(n))) : 0; for (const id in E) E[id].rem = rem(E[id]); }
NM.buildGraph = buildGraph; NM.edgeAt = edgeAt; NM.RNG = RNG;

/* 波次字串： "gho8/.5 &mky5:b" = 8 隻小妖怪間隔 .5 秒，同時從第二個門出 5 隻燈猴 */
function parseWave(str, lanes) {
  const out = []; let cur = 0, prev = 0;
  for (const tok of str.trim().split(/\s+/)) {
    const m = /^(&)?([a-z]{3})(\d+)(?:\/([\d.]+))?(?::([a-z]))?$/.exec(tok);
    if (!m) throw new Error('bad wave token ' + tok);
    const def = FOES[m[2]], n = +m[3], gap = m[4] ? +m[4] : def.gap, t0 = m[1] ? prev + .35 : cur;
    for (let i = 0; i < n; i++) out.push({ t: t0 + i * gap, type: m[2], lane: m[5] ? lanes.indexOf(m[5]) : i % lanes.length });
    prev = t0; cur = Math.max(cur, t0 + (n - 1) * gap + 1.3);
  }
  return out.sort((a, b) => a.t - b.t);
}
NM.parseWave = parseWave;

/* 無盡模式：依預算組波 */
function genWave(n, rng) {
  if (n % 10 === 0) {
    const b = ['kng', 'tig', 'nia', 'tao', 'snk', 'niu', 'eel', 'shk'][(n / 10 - 1) % 8], esc = n < 25 ? ['gho', 'mky', 'jsh'] : ['jsh', 'hat', 'fsh', 'pky'];
    return `${b}1 &${rng.pick(esc)}${8 + (n / 5 | 0)}/.7`;
  }
  const pool = [['gho', 30, 1], ['mky', 30, 1], ['ppr', 12, 2], ['fat', 185, 3], ['wtr', 90, 4], ['jsh', 110, 5], ['hat', 85, 7], ['fsh', 130, 9], ['pky', 170, 11], ['chr', 150, 13], ['lin', 200, 15], ['wug', 75, 17], ['otw', 135, 19], ['jin', 190, 21], ['ltn', 120, 22]].filter(p => p[2] <= n);
  let budget = 150 + n * 46; const groups = 1 + (n > 3) + (n > 12 && rng.chance(.5));
  const parts = [], used = new Set();
  for (let g = 0; g < groups; g++) {
    let p; do { p = pool[Math.max(0, pool.length - 1 - rng.int(Math.min(pool.length, 7)))]; } while (used.has(p[0]) && used.size < pool.length);
    used.add(p[0]);
    let c = clamp(Math.round(budget / groups / p[1]), 1, p[0] === 'ppr' ? 34 : p[0] === 'chr' || p[0] === 'lin' || p[0] === 'jin' ? 3 : 16);
    parts.push((g && rng.chance(.7) ? '&' : '') + p[0] + c);
  }
  return parts.join(' ');
}

const BASE_MODS = { dmg: 0, rate: 0, range: 0, flSweet: 0, flSalty: 0, flSpicy: 0, flIcy: 0, stamp: 0, lives: 0, cash: 0, burnDur: 0, slowPow: 0, slowDur: 0,
  wheel: 0, sample: 0, exec: 0, react: 0, pierce: 0, bounce: 0, upCost: 0, interest: 0, hero: 0, skillCd: 0, crackCd: 0, crack: 0, dice: 0, clawFlat: 0,
  rush: 0, spec: 0, crowd: 0, mix: 0, secret: 0 };
const FLKEY = { sweet: 'flSweet', salty: 'flSalty', spicy: 'flSpicy', icy: 'flIcy' };
const MODES = ['first', 'love', 'strong', 'near'];
const pairKey = (a, b) => a < b ? a + '+' + b : b + '+' + a;

let UID = 1;
const strHash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };

class Game {
  constructor(o) {
    this.opts = o;
    this.stage = o.eventId ? NM.festStage(o.eventId, o.round) : typeof o.stage === 'string' ? NM.stageById(o.stage) : o.stage; if (o.was && this.stage.was) this.stage = { ...this.stage, ...this.stage.was };
    this.endless = !!this.stage.endless;
    this.diff = SPICE[o.diff ?? 1];
    this.daily = o.daily || [];
    this.rng = new RNG(o.seed ?? 12345);
    this.cap = this.stage.cap || 4; this.loadout = o.loadout.slice(0, this.stage.bring || o.loadout.length);
    this.edges = buildGraph(this.stage);
    this.spawns = this.stage.spawns.map(k => this.edges[k]);
    this.goal = this.findGoal();
    this.forks = Object.values(this.edges).filter(e => e.next.length > 1);
    this.rings = []; this.airs = {}; this.used = { n: 0 }; this.red = 0;
    this.pour = false; this.rainT = 6; /* 陣雨：現在有沒有在下、還有幾秒換 */ this.blow = false; this.steam = 0; this.fogged = this.stage.fog || 0; /* 風扇開著、頭目的熱氣還有幾秒、現在霧多濃 */
    this.pools = (this.stage.pools || []).map(([c, r]) => ({ c, r, x: c + .5, y: r + .5 }));
    this.props = (this.stage.props || []).map(p => ({ k: p.k, def: NM.PROPS[p.k], c: p.at[0], r: p.at[1], x: p.at[0] + .5, y: p.at[1] + .5, on: false, cd: 0, left: 0, t: 0, hit: null, times: 0 }));
    this.plots = []; this.plotAt = {}; this.extraPlots = [];
    this.stage.map.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === 'o') { const p = { c, r, x: c + .5, y: r + .5, stall: null }; this.plots.push(p); this.plotAt[c + ',' + r] = p; } });
    this.mod = { ...BASE_MODS };
    const pk = o.perks || {}, pv = id => { const L = pk[id] | 0; return L ? PERKS.find(p => p.id === id).v[L - 1] : 0; };
    this.mod.dmg += pv('dmg'); this.mod.range += pv('range'); this.mod.upCost += pv('cheap'); this.mod.react += pv('react');
    this.mod.hero += pv('hero'); if ((pk.hero | 0) >= 3) this.mod.skillCd += .1;
    this.mod.crack += pv('crack'); if ((pk.crack | 0) >= 3) this.mod.crackCd += .15;
    /* 今日特餐：妖怪的食量維持調難之前的數字 */
    const day = !o.challenge && this.daily.length && this.stage.day; this.baseHp = day ? day[0] : this.stage.hp; this.slope = (day ? day[1] : this.stage.slope) || .12; this.lift = !day && this.stage.lift || null; /* lift：每一波各自的食量倍率 */
    this.dhp = day && this.diff.day || this.diff.id === 2 && !day && this.stage.hot || this.diff.hp; /* hot：這一關的大辣另外算 */ this.foeHp = this.baseHp * this.dhp; this.foeSpd = this.diff.spd; this.price = 1; this.taste = false; this.noHero = false;
    let lives = (this.stage.lives || 20) + pv('lives'); this.coins = this.stage.coins + pv('start');
    for (const d of this.daily) {
      if (d.foeSpd) this.foeSpd *= 1 + d.foeSpd; if (d.foeHp) this.foeHp *= 1 + d.foeHp; if (d.coins) this.coins += d.coins;
      if (d.price) this.price += d.price; if (d.react) this.mod.react += d.react; if (d.lives) lives = d.lives; if (d.taste) this.taste = true; if (d.noHero) this.noHero = true;
    }
    this.lives = this.maxLives = lives;
    this.time = 0; this.wave = 0; this.total = this.endless ? Infinity : this.stage.waves.length;
    this.paid = 0; this.idle = 0; this.waveT = 0; this.phase = 'build';
    this.stalls = []; this.foes = []; this.shots = []; this.zones = []; this.queue = []; this.ev = [];
    this.cards = {}; this.cardDue = 0; this.offer = null; this.rerolls = 1;
    this.clawN = 0; this.hand = null;
    this.combo = 0; this.comboT = 0; this.stampN = 0;
    this.stats = { fed: 0, coins: 0, combo: 0, react: 0, leak: 0, found: {}, seen: {} };
    this.spell = { crack: { cd: 0, max: 40 }, extra: { cd: 0, max: 45 } };
    this.hero = null;
    if (o.hero && !this.noHero) {
      const h = HEROES[o.hero], g = this.goal, e = g.edge, p = edgeAt(e, Math.max(0, e.len - 1.6), {});
      this.hero = { id: o.hero, def: h, x: p.x, y: p.y, tx: p.x, ty: p.y, cd: 0, skill: 0, lv: 1, xp: 0, face: 1, moved: 0, ride: null, dealt: 0, atk: 0 };
    }
    this.nextWaves = {};
    this.recalc();
  }
  findGoal() { for (const id in this.edges) { const e = this.edges[id]; if (!e.next.length) return { edge: e, x: e.xs[e.n - 1], y: e.ys[e.n - 1] }; } }
  emit(t, o) { this.ev.push(Object.assign({ t }, o)); }

  /* ───────── 波次 ───────── */
  waveSpec(n) {
    if (this.nextWaves[n]) return this.nextWaves[n];
    const s = this.endless ? genWave(n, new RNG((this.opts.seed ?? 1) * 7919 + n * 104729)) : this.stage.waves[n - 1];
    const wave = s ? parseWave(s, this.stage.spawns) : null;
    if (wave && this.stage.shuffle) {
      const count=this.spawns.length, offset=new RNG((this.opts.seed ?? 1)*7919+n*104729).int(count);
      for (const u of wave) u.lane=(u.lane+offset)%count;
    }
    return this.nextWaves[n] = wave;
  }
  wavePreview(n) { const w = this.waveSpec(n); if (!w) return []; const m = {}; for (const u of w) m[u.type] = (m[u.type] || 0) + 1; return Object.entries(m).map(([type, count]) => ({ type, count })); }
  /* 頭目的食量：故事關卡用每關自己的倍率，無盡模式跟著波數長 */
  bossScale(n) { return this.endless ? this.hpScale(n) * .5 : this.foeHp / this.baseHp * (this.stage.boss || 1); }
  hpScale(n) {
    const base = 1 + this.slope * (n - 1);
    return this.foeHp * base * (this.lift && this.lift[n - 1] || 1) * (this.endless && n > 10 ? Math.pow(this.stage.grow, n - 10) : 1); /* 無盡：第 10 波後改成複利成長 */
  }
  get clear() { return !this.queue.length && !this.foes.length; }
  canStart() { return (this.phase === 'build' || this.phase === 'wave') && !this.queue.length && this.wave < this.total && !this.offer; }
  earlyBonus() {
    if (this.wave === 0 || this.wave >= this.total) return 0;
    const full = 10 + 2 * Math.min(this.wave, 20);
    return this.clear ? Math.max(0, Math.round(full * (1 - this.idle / 8))) : full;
  }
  startWave() {
    if (!this.canStart()) return false;
    const b = this.earlyBonus(); if (b) { this.gain(b); this.emit('early', { n: b }); }
    this.wave++; this.waveT = 0; this.idle = 0; this.phase = 'wave';
    const w = this.waveSpec(this.wave);
    for (const u of w) this.queue.push({ t: this.time + .4 + u.t, type: u.type, lane: u.lane, wave: this.wave });
    this.emit('wave', { n: this.wave, boss: w.some(u => FOES[u.type].boss) });
    return true;
  }
  /* 會飛的不走路，從入口直直飛到供桌 */
  airOf(e) { return this.airs[e.id] || (this.airs[e.id] = buildEdge('air:' + e.id, [[e.xs[0] - .5, e.ys[0] - .5], [this.goal.x - .5, this.goal.y - .5]])); }
  spawn(type, edge, d, wave, opt = {}) {
    const def = FOES[type], boss = !!def.boss; if (def.fly && this.edges[edge.id]) edge = this.airOf(edge);
    let hp = def.hp * (def.boss ? this.bossScale(wave) : this.hpScale(wave)) * (opt.hp || 1);
    const f = { id: UID++, type, def, boss, edge, d, off: boss ? 0 : (this.rng.next() - .5) * .42, hp, max: hp, spd: def.spd * this.foeSpd * this.rng.range(.96, 1.04), r: def.r,
      love: def.love || null, hate: def.hate || null, crave: null, craveT: 0, x: 0, y: 0, face: 1, age: 0, wave,
      slow: 0, slowT: 0, stun: 0, frz: 0, cc: 0, burn: 0, burnT: 0, vuln: 0, vulnT: 0, gush: 0, guard: def.guard || 0, shield: 0, hid: false, hideT: this.rng.range(.8, 2), seen: 0,
      mark: null, rx: 0, tipd: false, biteT: 9, abT: boss ? 6 : this.rng.range(1.5, 3), leap: 0, dash: 0, wind: 0, held: 0, sat: false, haste: 0, wob: this.rng.range(0, 6), src: null,
      way: opt.way ? opt.way.slice() : [edge], ring: null, ra: 0, clean: 0, loot: 0, lap: 0, burp: 0, hic: 0, hicMax: HIC.base, life: opt.life || 0, soak: 0, pool: null, bathed: null };
    if (def.picky) { f.crave = this.rng.pick(['sweet', 'salty', 'spicy', 'icy']); f.craveT = 3.6; }
    if (this.mod.sample) f.hp *= 1 - this.mod.sample * (boss ? .45 : 1);
    const p = edgeAt(edge, d, {}); f.x = p.x + p.nx * f.off; f.y = p.y + p.ny * f.off;
    this.foes.push(f); this.stats.seen[type] = 1;
    this.emit('spawn', { f, boss });
    return f;
  }

  /* ───────── 香味引路 ───────── */
  lure(edge, fl, L = this.stalls) {
    let s = 0;
    for (const st of L) {
      if (st.mv > 0 || !st.cover[edge.id]) continue;
      if (st.def.kind === 'support') s += st.st.lure; else if (fl && st.def.fl === fl) s += st.lv;
    }
    return s;
  }
  route(edge, fl, L = this.stalls) {
    if (edge.next.length < 2) return edge.next[0] || null;
    let best = edge.next[0], bs = this.lure(best, fl, L);
    for (let i = 1; i < edge.next.length; i++) { const v = this.lure(edge.next[i], fl, L); if (v > bs) { bs = v; best = edge.next[i]; } }
    return best;
  }

  /* ───────── 路線預告（只看不改）─────────
   * 畫面用這幾個函式告訴玩家：接下來的妖怪各走哪條路、這一攤擺下去會把誰引過來。 */
  /* 該看哪一波：開始前看下一波，進行中看這一波 */
  get due() { return this.phase === 'wave' ? this.wave : Math.min(this.wave + 1, this.total); }
  /* 第 a 到 b 波有哪些妖怪：從哪個門進來、食量總共多大 */
  crowd(a = this.due, b = a) {
    const m = {}; for (let n = a; n <= b; n++) for (const u of this.waveSpec(n) || []) { const q = m[u.type] || (m[u.type] = { type: u.type, lanes: [], hp: 0 }); if (!q.lanes.includes(u.lane)) q.lanes.push(u.lane); q.hp += FOES[u.type].hp; }
    return Object.values(m);
  }
  /* lit[路] = 走這條路的妖怪占多少（0～1）；at[岔路][路] = 走這邊的有誰，maybe 是口味一直變、兩邊都可能 */
  ways(crowd = this.crowd(), L = this.stalls) {
    const lit = {}, at = {}; let all = 0;
    for (const { type, lanes, hp } of crowd) {
      const D = FOES[type], want = D.picky ? ['sweet', 'salty', 'spicy', 'icy'] : [D.love || null]; if (D.fly) continue; all += hp;
      const go = (e, w) => {
        lit[e.id] = (lit[e.id] || 0) + w; if (e.next.length < 2) { if (e.next[0]) go(e.next[0], w); return; }
        const to = new Map(), A = at[e.id] || (at[e.id] = {}); for (const fl of want) { const n = this.route(e, fl, L); to.set(n, (to.get(n) || 0) + 1 / want.length); }
        for (const [n, k] of to) { const q = A[n.id] || (A[n.id] = []); if (!q.some(x => x.type === type)) q.push({ type, maybe: to.size > 1 }); go(n, w * k); }
      };
      for (const l of lanes) go(this.spawns[l], hp / lanes.length);
    }
    for (const id in lit) lit[id] /= all || 1; return { lit, at };
  }
  /* 假裝把一攤擺在那一格，回傳擺好以後的攤位清單；self 是正在搬的那台，要從原位拿掉 */
  trial(type, plot, o = {}) {
    const d = STALLS[type], sp = o.spec >= 0 ? d.spec[o.spec] : null, g = { def: d, lv: o.lv || 1, mv: 0, x: plot.x, y: plot.y, st: { lure: sp && sp.lure || (d.lure ? d.lure[Math.min(o.lv || 1, 3) - 1] : 0) } };
    this.coverOf(g); return [...this.stalls.filter(s => s !== o.self), g];
  }
  /* 這一攤擺下去，哪種口味的妖怪會改走別條路；more 是多走幾格（負的是變近） */
  sway(type, plot, o = {}) {
    if (!this.forks.length) return []; const d = STALLS[type], L = this.trial(type, plot, o), out = [];
    for (const e of this.forks) for (const fl of d.kind === 'support' ? [null, 'sweet', 'salty', 'spicy', 'icy'] : [d.fl]) { const a = this.route(e, fl), b = this.route(e, fl, L); if (a !== b) out.push({ at: e, fl, from: a, to: b, more: b.len + b.more + b.rem - a.len - a.more - a.rem }); }
    return out;
  }
  remain(f) { if (f.returning) return f.way.slice(0, -1).reduce((n,e) => n + e.len, f.d); return f.edge.len - f.d + f.edge.rem + (f.ring ? (f.ring.turn - f.ra) * RING.R : f.edge.more && f.d < f.edge.ring.a ? f.edge.more : 0); }

  /* ───────── 經濟 ───────── */
  gain(n) { this.coins += n; this.stats.coins += n; }
  buildCost(type) { return Math.round(STALLS[type].cost[0] * this.price / 5) * 5; }
  upCost(s) { return s.lv >= this.cap ? 0 : s.freeSpec ? 0 : Math.round(s.def.cost[s.lv] * this.price * (1 - Math.min(.4, this.mod.upCost)) / 5) * 5; }
  sellValue(s) { return Math.floor(s.invest * (this.wave === 0 ? 1 : .7)); }
  /* 夾夾樂：12/29 調貴、調低機率。原本 70 起跳每次 +8、3 級 5%，比自己蓋便宜太多，夥伴靠它就能破關 */
  clawCost() { return Math.round((95 + (this.mod.clawFlat ? 0 : 15 * this.clawN)) * this.price); }
  clawOdds() { return this.cap === 2 ? [.8, .2, 0] : [.8, .17, .03]; }

  /* ───────── 指令 ───────── */
  newStall(type, plot, lv, invest) {
    const s = { id: UID++, type, def: STALLS[type], lv, spec: -1, plot, x: plot.x, y: plot.y, cd: .3, mv: 0, stun: 0, invest, mode: 'first', shotN: 0, atk: 9, aim: 0, fed: 0, dealt: 0, extra: 0, candy: 0, roll: 0,
      wheelT: 0, freeSpec: false, focus: null, focusN: 0, cover: {}, st: {} };
    plot.stall = s; this.stalls.push(s); this.coverOf(s); this.recalc();
    return s;
  }
  coverOf(s) {
    s.cover = {};
    for (const id in this.edges) { const e = this.edges[id]; for (let i = 0; i < e.n; i += 4) if (hyp(e.xs[i] - s.x, e.ys[i] - s.y) <= COVER) { s.cover[id] = 1; break; } }
  }
  build(type, c, r) {
    const p = this.plotAt[c + ',' + r], cost = this.buildCost(type);
    if (!p || p.stall || this.coins < cost || !this.loadout.includes(type)) return null;
    this.coins -= cost; const s = this.newStall(type, p, 1, cost); this.emit('build', { s }); return s;
  }
  claw() {
    const cost = this.clawCost(); if (this.hand || this.coins < cost) return null;
    this.coins -= cost; this.clawN++;
    /* 同一關、同一天的第 n 次夾，結果都一樣：重開這一局重夾不會換到別的 */
    const r = new RNG(strHash(`${this.stage.id}|${this.opts.clawDay || ''}|${this.clawN}`)), x = r.next(), o = this.clawOdds(), lv = x < o[2] ? 3 : x < o[2] + o[1] ? 2 : 1;
    this.hand = { type: r.pick(this.loadout), lv, invest: cost };
    this.emit('claw', { type: this.hand.type, lv }); return this.hand;
  }
  placeHand(c, r) {
    const p = this.plotAt[c + ',' + r], h = this.hand; if (!p || !h) return null;
    if (p.stall) {
      const s = p.stall; if (s.type !== h.type || s.lv !== h.lv || s.lv >= this.cap || s.freeSpec) return null;
      this.levelMerge(s, h.invest); this.hand = null; return s;
    }
    const s = this.newStall(h.type, p, h.lv, h.invest); this.hand = null; this.emit('build', { s }); return s;
  }
  sellHand() { if (!this.hand) return; this.gain(Math.floor(this.hand.invest * .7)); this.hand = null; }
  levelMerge(s, invest) {
    if (s.lv >= this.cap) return;
    s.invest += invest; if (s.lv < 3) s.lv++; else s.freeSpec = true;
    this.recalc(); this.emit('merge', { s });
  }
  /* 打算擺在某一格時給玩家看的評估：餵得到幾格路、跟誰配得成反應、旁邊有沒有叫賣攤。只讀不改。 */
  scout(type, plot, o = {}) {
    const d = STALLS[type], sp = o.spec >= 0 ? d.spec[o.spec] : null, R = this.reach(d, sp ? sp.range : d.range[Math.min(o.lv || 1, 3) - 1]), me = o.self || null, sup = d.kind === 'support';
    /* 有岔路的地圖：只算接下來幾波真的有人走的路，而且要算進這一攤引來的妖怪 */
    const soon = this.forks.length ? this.crowd(this.due, Math.min(this.total, this.due + 3)) : null, now = soon && this.ways(soon).lit, then = soon && this.ways(soon, this.trial(type, plot, o)).lit;
    const pts = []; for (const id in this.edges) { const e = this.edges[id]; for (let i = 0; i < e.n; i += 3) if (e.xs[i] > 0 && e.xs[i] < 8 && e.ys[i] > 0 && e.ys[i] < 10) pts.push([e.xs[i], e.ys[i], id]); }
    const road = (p, W) => { const q = { v: 0, n: 0, all: 0 }; for (const [x, y, id] of pts) if (hyp(x - p.x, y - p.y) <= R) { const w = W ? W[id] || 0 : 1; q.v += w * 3 * STEP; q.all += 3 * STEP; if (w > 0) q.n += 3 * STEP; } return q; };
    const near = p => this.stalls.filter(s => s !== me && s.plot !== p && s.def.kind !== 'support' && hyp(s.x - p.x, s.y - p.y) <= R + .05).length, val = (p, W) => sup ? near(p) : road(p, W).v;
    const at = road(plot, then), v = sup ? near(plot) : at.v; let best = v; for (const p of this.plots) if (!p.stall || me && p === me.plot) best = Math.max(best, val(p, now)); const k = best > 0 ? v / best : 0, mates = [], live = then ? pts.filter(q => then[q[2]] > 0) : pts;
    if (d.fl) for (const s of this.stalls) { if (s === me || s.plot === plot || !s.def.fl || s.def.fl === d.fl) continue; const r2 = s.st.range + .8, key = pairKey(d.fl, s.def.fl); if (live.some(([x, y]) => hyp(x - plot.x, y - plot.y) <= R && hyp(x - s.x, y - s.y) <= r2)) mates.push({ s, key, d: hyp(s.x - plot.x, s.y - plot.y) }); }
    mates.sort((a, b) => a.d - b.d); const seen = {}, help = this.stalls.reduce((m, s) => s !== me && s.def.kind === 'support' && s.mv <= 0 && !sup && hyp(s.x - plot.x, s.y - plot.y) <= s.st.range + .05 ? Math.max(m, s.st.giveHaste) : m, 0);
    return { range: R, v: sup ? v : at.n, best, near: sup ? v : 0, dead: !sup && at.n <= 0 && at.all > 0, grade: v <= 0 ? 0 : k >= .82 ? 3 : k >= .55 ? 2 : 1, mates: mates.filter(m => !seen[m.key] && (seen[m.key] = 1)).slice(0, 2), help };
  }
  /* 推車：空格=搬過去，同款同級=合併，其他=互換 */
  dropKind(s, c, r) {
    const p = this.plotAt[c + ',' + r]; if (!p || p === s.plot) return null;
    if (!p.stall) return 'move';
    const o = p.stall; return o.type === s.type && o.lv === s.lv && s.lv < this.cap && !s.freeSpec && !o.freeSpec ? 'merge' : 'swap';
  }
  move(s, c, r) {
    const k = this.dropKind(s, c, r); if (!k) return null;
    const p = this.plotAt[c + ',' + r], from = s.plot, o = p.stall, t = this.clear || this.mod.wheel ? 0 : 2.2;
    if (k === 'merge') { for (const z of this.zones) if (z.k === 'egg' && z.s === s) z.s = o; from.stall = null; this.stalls.splice(this.stalls.indexOf(s), 1); this.levelMerge(o, s.invest); o.fed += s.fed; o.dealt += s.dealt; return k; }
    from.stall = o || null; if (o) { o.plot = from; o.x = from.x; o.y = from.y; o.mv = t; this.coverOf(o); if (this.mod.wheel) o.wheelT = 5; }
    this.zones = this.zones.filter(z => z.k !== 'egg' || z.s !== s && z.s !== o); /* 搬走的時候，路上的蛋也收走 */
    p.stall = s; s.plot = p; s.x = p.x; s.y = p.y; s.mv = t; this.coverOf(s); if (this.mod.wheel) s.wheelT = 5;
    this.recalc(); this.emit('move', { s, o }); return k;
  }
  upgrade(s, spec) {
    if (s.lv >= this.cap) return false;
    const cost = this.upCost(s); if (this.coins < cost) return false;
    if (s.lv === 3) { if (spec !== 0 && spec !== 1) return false; s.spec = spec; s.freeSpec = false; }
    this.coins -= cost; s.invest += cost; s.lv++; this.recalc(); this.emit('upgrade', { s }); return true;
  }
  sell(s) {
    const v = this.sellValue(s); this.gain(v); s.plot.stall = null; this.stalls.splice(this.stalls.indexOf(s), 1); s.sold = true;
    this.recalc(); this.emit('sell', { x: s.x, y: s.y, n: v }); return v;
  }
  cycleMode(s) { s.mode = MODES[(MODES.indexOf(s.mode) + 1) % MODES.length]; return s.mode; }

  addMods(m) {
    for (const k in m) { if (k === 'lives') { this.lives += m[k]; this.maxLives = Math.max(this.maxLives, this.lives); } else if (k === 'cash') this.gain(m[k]); else this.mod[k] += m[k]; }
    this.recalc();
  }
  relevant(c) {
    const L = this.loadout, has = t => L.includes(t), fl = f => L.some(t => STALLS[t].fl === f);
    switch (c.id) {
      case 'sweet': case 'salty': case 'spicy': case 'icy': return fl(c.id);
      case 'late': return has('hotpot'); case 'cold': return has('ice') || has('soda'); case 'stick': return has('tanghulu') || has('soda');
      case 'dice': return has('sausage'); case 'hero': return !!this.hero; case 'pair': case 'secret': return new Set(L.map(t => STALLS[t].fl).filter(Boolean)).size > 1;
    }
    return true;
  }
  drawCards(n = 3) {
    const pool = CARDS.filter(c => (this.cards[c.id] | 0) < c.max && this.relevant(c)), out = [];
    while (out.length < n && pool.length) {
      const w = pool.map(c => c.r === 1 ? 10 : c.r === 2 ? 6 + this.wave * .12 : 2 + this.wave * .12); let x = this.rng.next() * w.reduce((a, b) => a + b, 0), i = 0;
      while (i < w.length - 1 && (x -= w[i]) > 0) i++;
      out.push(pool.splice(i, 1)[0].id);
    }
    return out;
  }
  reroll(free) { if (!this.offer || (!free && this.rerolls <= 0)) return false; if (!free) this.rerolls--; this.offer = this.drawCards(); return true; }
  pickCard(i) {
    if (!this.offer) return; const id = this.offer[i]; this.offer = null; this.cardDue--;
    if (id) { this.cards[id] = (this.cards[id] | 0) + 1; this.addMods(CARDS.find(c => c.id === id).m); this.emit('card', { id }); }
    if (this.cardDue > 0) this.offer = this.drawCards();
  }

  /* ───────── 數值計算 ───────── */
  /* 現在的霧有多濃 */
  get mist() { return this.blow ? 0 : this.steam > 0 ? 2 : this.stage.fog || 0; }
  /* 攤位實際的範圍：加成以後，再扣掉霧的影響。叫賣和溫泉蛋不怕霧 */
  reach(d, r) { r *= 1 + this.mod.range; return !this.fogged || d.kind === 'support' || d.kind === 'lay' ? r : Math.min(r, Math.max(FOG.range, r * FOG.mul[this.fogged])); }
  recalc() {
    const M = this.mod, kinds = new Set(this.stalls.map(s => s.type)).size;
    for (const s of this.stalls) {
      const d = s.def, sp = s.spec >= 0 ? d.spec[s.spec] : null, i = Math.min(s.lv, 3) - 1;
      const g = k => sp && sp[k] !== undefined ? sp[k] : Array.isArray(d[k]) ? d[k][i] : d[k];
      const st = s.st = { kind: g('kind'), rate: g('rate') * (1 + M.rate), range: this.reach(d, g('range')), eggs: g('eggs') || 0, splash: g('splash') || 0, slow: g('slow') || 0, slowDur: (d.slowDur || 1.6) * (1 + M.slowDur),
        pierce: (g('pierce') || 0) + M.pierce, bounce: (g('bounce') || 0) + M.bounce, vuln: g('vuln') || 0, burn: g('burn') || 0, burnDur: (d.burnDur || 3) * (1 + M.burnDur),
        haste: 0, tip: 0, twin: 0, boost: 0, lure: g('lure') || 0, giveHaste: d.kind === 'support' ? g('haste') : 0, giveTip: d.kind === 'support' ? g('tip') : 0 };
      if (st.slow) st.slow = Math.min(.75, st.slow + M.slowPow);
      st.mul = (1 + M.dmg + M.mix * kinds) * (1 + (d.fl ? M[FLKEY[d.fl]] : 0)) * (sp ? 1 + M.spec : 1);
      st.dmg = g('dmg') * st.mul; st.burn *= st.mul;
    }
    for (const h of this.stalls) if (h.def.kind === 'support' && h.mv <= 0) {
      const sp = h.spec >= 0 ? h.def.spec[h.spec] : {};
      for (const s of this.stalls) if (s !== h && hyp(s.x - h.x, s.y - h.y) <= h.st.range + .05) {
        s.st.haste = Math.max(s.st.haste, h.st.giveHaste); s.st.tip = Math.max(s.st.tip, h.st.giveTip);
        s.st.twin = Math.max(s.st.twin, sp.twin || 0); s.st.boost = Math.max(s.st.boost, sp.boost || 0);
      }
    }
    for (const s of this.stalls) { s.st.dmg *= 1 + s.st.boost; s.st.burn *= 1 + s.st.boost; s.st.power = this.powerOf(s); }
  }
  powerOf(s) {
    const t = s.st; let p = t.dmg * t.rate;
    if (s.type === 'sausage') p *= s.spec === 0 ? 2.3 : 1.42; if (s.type === 'cutlet') p *= s.spec === 1 ? 2.4 : 1.4; if (s.type === 'hotpot') p = p * (s.spec === 1 ? 2.4 : 1.2) + t.burn; if (s.type === 'soda') p *= 1.5; if (s.type === 'egg') p *= 1.3; if (s.type === 'boba' && s.spec === 0) p *= 1.7;
    return p * (1 + t.haste);
  }
  speedMul(s) {
    let m = 1 + s.st.haste;
    if (this.mod.rush && this.phase === 'wave' && this.waveT < 12) m += this.mod.rush;
    if (s.extra > 0) m *= 2.4; if (s.wheelT > 0) m += .4; if (s.candy) m += s.candy * .06;
    return m;
  }
  dmgMul() { return this.mod.crowd ? 1 + Math.min(.5, Math.floor(this.foes.length / 5) * this.mod.crowd) : 1; }

  /* ───────── 餵食 ───────── */
  /* o: {fl, s, direct, react:false, love} 回傳實際吃下去的量 */
  bite(f, n, o) {
    if (f.gone || n <= 0) return 0;
    if (f.guard > 0 && o.direct) { f.guard--; this.emit('guard', { f, left: f.guard }); if (o.s && o.s.def.fl) this.mark(f, o.s); return 0; }
    let m = 1; const fl = o.fl;
    if (fl) {
      if (f.def.picky) m = fl === f.crave ? 1.7 : .35;
      else if (f.love === fl) m = this.taste ? 1.6 : 1.5; else if (f.hate === fl) m = this.taste ? .5 : .6;
    }
    m *= 1 + (f.vulnT > 0 ? f.vuln : 0) + (f.gush > 0 ? .2 : 0);
    if (o.boss && f.boss) m *= o.boss;
    if (f.frz > 0 && !f.chipped && o.direct && o.s && fl && fl !== 'icy') {
      f.chipped = true; m *= 1.25; this.emit('chipIce', { f });
    }
    n *= m;
    if (f.shield > 0) { const a = Math.min(f.shield, n); f.shield -= a; n -= a; if (f.shield <= 0) this.emit('pop', { f }); if (n <= 0) return 0; }
    n = Math.min(n, f.hp); f.hp -= n; f.biteT = 0; f.src = o.s || null;
    if (o.s) o.s.dealt += n; else if (o.hero) this.hero.dealt += n;
    this.emit('bite', { f, n, fl, love: m > 1.3 && !!fl, big: o.big, quiet: o.quiet });
    if (this.mod.exec && !f.boss && f.hp < f.max * this.mod.exec) f.hp = 0;
    if (f.hp <= .01) { this.feed(f, o, fl && (f.love === fl || f.crave === fl)); return n; }
    if (o.s && o.s.def.fl && !o.noReact) this.mark(f, o.s);
    return n;
  }
  mark(f, s) {
    const fl = s.def.fl, k = f.mark;
    if (k && k.fl !== fl && this.time - k.t < 3.5) {
      if (f.rx <= 0) { f.mark = null; f.rx = 1.7; this.react(f, k, s); }
    } else if (!k || k.fl === fl || this.time - k.t >= 3.5) f.mark = { fl, type: s.type, power: s.st.power, t: this.time };
  }
  react(f, k, s) {
    const key = pairKey(k.fl, s.def.fl), sk = pairKey(k.type, s.type), sec = SECRETS[sk];
    const mul = (1 + this.mod.react) * (sec ? 1.7 * (1 + this.mod.secret) : 1), dur = sec ? 1.3 : 1, pw = (k.power + s.st.power) * mul, x = f.x, y = f.y;
    this.stats.react++; this.stats.found[key] = 1; if (sec) this.stats.found[sk] = 1;
    this.emit('react', { x, y, key, sk: sec ? sk : null, f }); this.hic(f, HIC.rx * dur);
    const o = { s, noReact: true, big: true };
    const area = (R, n, fn) => { for (const g of this.foes.slice()) if (!g.gone && hyp(g.x - x, g.y - y) <= R + g.r * .5) { if (fn) fn(g); this.bite(g, n, o); } };
    switch (key) {
      case 'salty+sweet': f.gush = 3 * dur; this.bite(f, pw * 1.1, o); break;
      case 'spicy+sweet': area(1.15, pw * .5, g => this.slowFoe(g, .5, 2 * dur)); break;
      case 'icy+sweet': this.freeze(f, 1.1 * dur); this.bite(f, pw * .35, o); break;
      case 'salty+spicy': area(1.2, pw * .8); break;
      case 'icy+salty': if (!f.tipd) { f.tipd = true; const c = sec ? 4 : 2; this.gain(c); this.emit('tip', { x, y, n: c }); } this.bite(f, pw * .7, o); break;
      case 'icy+spicy': this.bite(f, pw * 1.7, o); break;
    }
  }
  /* 控制效果。頭目不會直接停住，改成累積打嗝條；金魅旁邊的妖怪（clean）不受影響 */
  hic(f, n) {
    if (!f.boss || f.gone || f.burp > 0 || f.clean > 0) return; f.hic += n; if (f.hic < f.hicMax) return;
    f.hic = 0; f.hicMax *= HIC.grow; f.burp = HIC.hold; f.wind = f.dash = 0; f.abT = Math.max(f.abT, 3); this.emit('hiccup', { f });
  }
  slowFoe(f, p, t) { if (f.def.noSlow || f.clean > 0 || f.dash > 0 && !f.boss) return; if (f.boss) p *= .5; if (p >= f.slow || f.slowT <= 0) { f.slow = p; } f.slowT = Math.max(f.slowT, t); }
  stunFoe(f, t) { if (f.clean > 0) return; this.hic(f, t * HIC.stop); if (f.dash > 0 || f.burp > 0) return; t *= (f.boss ? .3 : 1) * (1 - f.cc); if (t < .05) return; f.stun = Math.max(f.stun, t); f.cc = Math.min(.8, f.cc + .3); }
  freeze(f, t) { if (f.clean > 0) return; this.hic(f, t * HIC.stop); if (f.dash > 0 || f.burp > 0) return; t *= (f.boss ? .3 : 1) * (1 - f.cc) * (f.def.noSlow ? .5 : 1); if (t < .05) return; if (f.frz <= 0) f.chipped = false; f.frz = Math.max(f.frz, t); f.cc = Math.min(.8, f.cc + .3); this.emit('freeze', { f }); }
  burnFoe(f, dps, t) { if (this.pour) t *= RAIN.burn; if (dps >= f.burn || f.burnT <= 0) f.burn = dps; f.burnT = Math.max(f.burnT, t); }
  /* 推回去：同一隻短時間內被推越多，推得越少（PUSH.cap 格推滿，每秒恢復 PUSH.back 格），免得一排頂級雞排把妖怪永遠擋在原地 */
  push(f, d) { this.hic(f, d * HIC.push); if (f.ring) return; if (f.boss || f.dash > 0) d *= .15; d *= Math.max(0, 1 - (f.pk || 0) / PUSH.cap); f.pk = (f.pk || 0) + d; f.d = f.returning ? Math.min(f.edge.len, f.d + d) : Math.max(0, f.d - d); }
  /* 道具和機關：玩家花錢買的，頭目和金魅旁邊的都一樣停得住。會飛的不走路，所以攔不到 */
  hold(f, t) { if (f.gone || f.def.fly || f.def.decoy) return false; f.held = Math.max(f.held, t); f.dash = f.wind = 0; return true; }
  /* 沿原路退回去：k = 1 退到入口，.5 退走過的一半 */
  back(f, k = 1) {
    if (f.returning) { f.d = f.edge.len; return; }
    const L = f.way, all = L.slice(0, -1).reduce((a, e) => a + e.len, 0) + f.d; let d = all * (1 - k), i = 0; while (i < L.length - 1 && d > L[i].len) d -= L[i++].len;
    f.way = L.slice(0, i + 1); f.edge = L[i]; f.d = Math.max(0, Math.min(d, f.edge.len - .01)); f.ring = null; f.leap = f.dash = f.wind = f.soak = 0; const p = edgeAt(f.edge, f.d, {}); f.x = p.x + p.nx * f.off; f.y = p.y + p.ny * f.off;
    for (const h of this.shots) if (h.f === f) h.f = null;
  }
  /* 一群一起送回去；頭目只退一半 */
  backAll(list) { list.forEach((f, i) => { const x = f.x, y = f.y; this.back(f, f.boss ? .5 : 1); if (!f.boss) f.held = Math.max(f.held, i * .24); this.emit('back', { f, x, y }); }); }

  feed(f, o, loved) {
    if (f.carry) { f.carry = false; this.emit('recovered', { f }); }
    f.gone = true; f.fed = true;
    const s = o.s; let c = this.stage.nopay ? 0 : f.def.coin; /* nopay：這關妖怪不付錢 */
    if (c) {
      let k = 1; if (loved) k += .25; if (s) { k += s.st.tip; if (s.type === 'sausage' && s.spec === 1) c += 2; }
      c = c * k; const w = Math.floor(c) + (this.rng.chance(c % 1) ? 1 : 0); c = w; this.gain(c);
    }
    if (f.loot) { this.coins += f.loot; c += f.loot; }
    if (f.def.decoy) { this.emit('poof', { f, fed: 1 }); return; }
    this.stats.fed++; if (s) { s.fed++; if (s.type === 'boba' && s.spec === 1) { s.candy = Math.min(10, s.candy + 1); s.candyT = 6; } }
    this.emit('fed', { f, x: f.x, y: f.y, type: f.type, n: c, loved, boss: f.boss });
    this.combo++; this.comboT = 1.5; this.stats.combo = Math.max(this.stats.combo, this.combo);
    if (this.combo >= 10 && this.combo % 10 === 0) { const b = Math.min(40, this.combo / 2) | 0; this.gain(b); this.emit('combo', { n: this.combo, coin: b, x: f.x, y: f.y }); }
    if (this.mod.stamp && ++this.stampN >= 10) { this.stampN = 0; this.gain(this.mod.stamp); this.emit('tip', { x: f.x, y: f.y - .4, n: this.mod.stamp }); }
    if (this.hero) this.heroXp(f.boss ? 20 : f.type === 'ppr' ? .5 : 1);
    if (f.def.shed) for (const g of this.foes) if (g.def.decoy && !g.gone) { g.gone = true; this.emit('poof', { f: g }); }
    if (f.def.split) { const [t, n] = f.def.split; for (let i = 0; i < n; i++) { const g = this.spawn(t, f.edge, Math.max(0, f.d - .25 - i * .35), f.wave, { way: f.way }); g.stun = .35; g.child = true; } }
    if (s && s.type === 'stinky' && s.spec === 1 || f.stink) {
      const src = f.stink || s; if (src && !src.sold) { this.emit('burp', { x: f.x, y: f.y }); for (const g of this.foes.slice()) if (!g.gone && hyp(g.x - f.x, g.y - f.y) <= 1.15) this.bite(g, src.st.dmg * 1.4, { fl: 'spicy', s: src, noReact: true, big: true }); }
    }
  }

  /* ───────── 瞄準與出手 ───────── */
  target(x, y, range, mode, fl, sees, skip) {
    let best = null, bs = -Infinity;
    for (const f of this.foes) {
      if (f.gone || f.age < .15 || (f.hid && !sees && f.seen <= 0) || (skip && skip.has(f.id))) continue;
      const d = hyp(f.x - x, f.y - y); if (d > range + f.r * .5) continue;
      let v = -this.remain(f);
      if (mode === 'strong') v = f.hp; else if (mode === 'near') v = -d; else if (mode === 'love') { const c = f.def.picky ? f.crave : f.love; v += c === fl ? 1000 : f.def.picky || f.hate === fl ? -1000 : 0; }
      if (f.def.decoy) v += 1e6; if (v > bs) { bs = v; best = f; }
    }
    return best;
  }
  updateStall(s, dt) {
    s.atk += dt; if (s.wheelT > 0) s.wheelT -= dt; if (s.extra > 0) s.extra -= dt; if (s.candyT > 0 && (s.candyT -= dt) <= 0) s.candy = 0;
    if (s.mv > 0) { s.mv -= dt; if (s.mv <= 0) { this.recalc(); this.emit('ready', { s }); } return; }
    if (s.tilt > 0) { s.tilt -= dt; return; } if (s.stun > 0) { s.stun -= dt; return; }
    const t = s.st, k = t.kind; if (k === 'support') {
      s.cd -= dt; if (s.cd > 0) return;
      const guests = this.foes.filter(f => !f.gone && !f.boss && !f.def.fly && !f.def.decoy && !f.hid &&
        f.age >= .2 && f.held <= 0 && f.stun <= 0 && f.frz <= 0 && f.dash <= 0 && !(f.soak > 0) && !(f.leap > 0) &&
        !(f.calledUntil > this.time) && hyp(f.x - s.x, f.y - s.y) <= t.range)
        .sort((a,b) => this.remain(a) - this.remain(b)).slice(0, s.def.call[s.lv - 1]);
      s.cd = guests.length ? s.def.callCd : .15;
      for (const f of guests) {
        this.hold(f, s.def.callTime[s.lv - 1]); f.calledUntil = this.time + 10;
        f.caller = { x:s.x, y:s.y, at:this.time, duration:f.held };
        f._stuck = 'hawker';
      }
      if (guests.length) this.emit('callGuests', { s, n:guests.length });
      return;
    }
    s.cd -= dt * this.speedMul(s); if (s.cd > 0) return;
    if (k === 'aura') { this.auraTick(s); return; }
    if (k === 'lay') { const p = this.eggsOf(s) < t.eggs && this.layAt(s); if (!p) { s.cd = .1; return; } s.cd = Math.max(0, s.cd + 1 / t.rate); this.lay(s, p); if (t.twin && this.eggsOf(s) < t.eggs && this.rng.chance(t.twin)) { this.lay(s, this.layAt(s)); this.emit('twin', { s }); } return; }
    const f = this.target(s.x, s.y, t.range, s.mode, s.def.fl, s.type === 'tanghulu');
    if (!f) { s.cd = .05; return; }
    s.cd += 1 / t.rate; if (s.cd < 0) s.cd = 0;
    this.fire(s, f, 0); if (t.twin && this.rng.chance(t.twin)) { this.fire(s, f, 1); this.emit('twin', { s }); }
  }
  /* ───────── 溫泉蛋：先放在路上，妖怪踩到就吃掉 ───────── */
  eggsOf(s) { let n = 0; for (const z of this.zones) if (z.k === 'egg' && z.s === s) n++; for (const h of this.shots) if (h.lay && h.s === s) n++; return n; }
  /* 範圍內離其他蛋最遠的路面；有岔路的時候，只放在妖怪會走的那條 */
  layAt(s) {
    const lit = this.forks.length ? this.ways().lit : null, E = []; for (const z of this.zones) if (z.k === 'egg') E.push(z.x, z.y); for (const h of this.shots) if (h.lay) E.push(h.x1, h.y1);
    const find = all => { let b = null, bv = -1; for (const id in this.edges) { if (!all && !(lit[id] > 0)) continue; const e = this.edges[id]; for (let i = 0; i < e.n; i += 4) { const x = e.xs[i], y = e.ys[i]; if (x < .2 || x > NM.COLS - .2 || y < .2 || y > NM.ROWS - .2 || hyp(x - s.x, y - s.y) > s.st.range) continue; let v = .9; for (let k = 0; k < E.length; k += 2) v = Math.min(v, hyp(x - E[k], y - E[k + 1])); v += this.rng.next() * .12; if (v > bv) { bv = v; b = { x, y }; } } } return b; };
    return lit && find(false) || find(true);
  }
  lay(s, p) { s.atk = 0; s.aim = p.x < s.x ? -1 : 1; s.shotN++; this.emit('fire', { s }); this.shots.push({ type: 'egg', spec: s.spec, s, fl: s.def.fl, t: 0, k: 'lob', lay: true, x: s.x, y: s.y - .35, x0: s.x, y0: s.y - .35, x1: p.x, y1: p.y, T: .42, h: .8 }); }
  auraTick(s) {
    const t = s.st, step = .25; s.cd += step; let any = false;
    const n = t.dmg * step * this.dmgMul();
    for (const f of this.foes.slice()) {
      if (f.gone || hyp(f.x - s.x, f.y - s.y) > t.range + f.r * .5) continue; any = true;
      if (s.type === 'stinky') { f.vuln = Math.max(f.vulnT > 0 ? f.vuln : 0, t.vuln); f.vulnT = .5; f.stink = s.spec === 1 ? s : null; f.stinkT = .5; } else this.slowFoe(f, t.slow, .6);
      this.bite(f, n, { fl: s.def.fl, s, quiet: true });
    }
    if (any && s.atk > .5) { s.atk = 0; this.emit('aura', { s }); }
  }
  fire(s, f, dup) {
    const t = s.st, d = t.dmg * this.dmgMul(), x = s.x, y = s.y - .35; s.atk = 0; s.aim = f.x < s.x ? -1 : 1; s.shotN++;
    const sh = { type: s.type, spec: s.spec, s, x, y, dmg: d, fl: s.def.fl, t: 0, delay: dup * .12 };
    this.emit('fire', { s, dup });
    switch (t.kind) {
      case 'shot': {
        sh.k = 'homing'; sh.f = f; sh.tx = f.x; sh.ty = f.y; sh.sp = 8.5; sh.splash = t.splash;
        if (s.type === 'boba' && s.spec === 0 && s.shotN % 4 === 0) { sh.dmg *= 4; sh.splash = .85; sh.stun = .4; sh.big = true; sh.sp = 6.5; }
        if (s.type === 'sausage') {
          if (s.spec === 0) {
            const a = 1 + this.rng.int(6), b = 1 + this.rng.int(6), c = 1 + this.rng.int(6), m = a === b && b === c ? 18 : a === b || b === c || a === c ? 3 : 1;
            sh.dmg *= m; s.roll = m; if (m > 1) this.emit('dice', { s, m, d: [a, b, c] }); sh.big = m >= 18; sh.crit = m > 1;
          } else {
            const a = 1 + this.rng.int(6), m = a >= (this.mod.dice ? 5 : 6) ? 4 : a === s.lastDie ? 2 : a === 1 ? .5 : 1;
            s.lastDie = a; sh.dmg *= m; s.roll = m; if (m > 1) { this.emit('dice', { s, m, d: [a] }); sh.crit = true; }
          }
        }
        this.shots.push(sh); break;
      }
      case 'boom': {
        const n = s.spec === 1 ? 3 : 1, a0 = Math.atan2(f.y - s.y, f.x - s.x);
        for (let i = 0; i < n; i++) this.shots.push({ ...sh, k: 'boom', ox: s.x, oy: s.y - .15, a: a0 + (n > 1 ? (i - 1) * .42 : 0), D: t.range * 1.12, w: s.spec === 0 ? .74 : .44, back: s.spec === 0 ? 1 : .6, push: s.spec === 0 ? .28 : 0, hit: new Set(), ret: false, sp: 6.2 });
        break;
      }
      case 'splash': case 'lob': {
        const n = s.type === 'hotpot' && s.spec === 1 ? 4 : 1, slow = t.kind === 'splash';
        for (let i = 0; i < n; i++) {
          let g = f; if (i) { const c = this.foes.filter(q => !q.gone && hyp(q.x - s.x, q.y - s.y) <= t.range); if (c.length) g = this.rng.pick(c); }
          const T = slow ? .38 : .72 + i * .09, p = this.ahead(g, T);
          const berg = s.type === 'ice' && s.spec === 0 && s.shotN % 4 === 0;
          this.shots.push({ ...sh, k: 'lob', x0: x, y0: y, x1: p.x + (i ? this.rng.range(-.2, .2) : 0), y1: p.y, T, h: slow ? .7 : 1.7, splash: t.splash * (berg ? 1.25 : 1), slow: t.slow, slowDur: t.slowDur, burn: t.burn, burnDur: t.burnDur, big: berg, frz: berg ? 1.6 : 0, pool: s.type === 'hotpot' && s.spec === 0, dmg: sh.dmg * (berg ? 1.6 : 1) });
        }
        break;
      }
      case 'skewer': {
        const p = this.ahead(f, hyp(f.x - x, f.y - y) / 15), a = Math.atan2(p.y - y, p.x - x);
        if (s.spec === 1) { if (s.focus === f.id) s.focusN = Math.min(10, s.focusN + 1); else { s.focus = f.id; s.focusN = 0; } sh.dmg *= 1 + s.focusN * .1; }
        f.seen = Math.max(f.seen, 1.5);
        this.shots.push({ ...sh, k: 'skewer', dx: Math.cos(a), dy: Math.sin(a), a, sp: 15, left: t.range * 1.15, pierce: t.pierce, hit: new Set(), boss: s.spec === 0 ? 1.6 : 0 }); break;
      }
      case 'chain':
        this.shots.push({ ...sh, k: 'marble', f, tx: f.x, ty: f.y, sp: 9.5, left: t.bounce, hit: new Set(), slow: t.slow, slowDur: t.slowDur, decay: s.spec === 0 ? 1 : .88 }); break;
    }
  }
  ahead(f, T) {
    let v = f.stun > 0 || f.frz > 0 || f.held > 0 || f.burp > 0 || f.soak > 0 ? 0 : f.spd * (1 - (f.slowT > 0 ? f.slow : 0)) * (1 + f.haste); if (f.returning) v = -Math.min(v, f.d / Math.max(T, .001)); if (f.ring || f.def.decoy) return { x: f.x, y: f.y };
    const p = edgeAt(f.edge, Math.min(f.edge.len, f.d + v * T), {}); return { x: p.x + p.nx * f.off, y: p.y + p.ny * f.off };
  }
  splashAt(x, y, R, sh, fn) {
    for (const f of this.foes.slice()) if (!f.gone && hyp(f.x - x, f.y - y) <= R + f.r * .5) { if (fn) fn(f); this.bite(f, sh.dmg, { fl: sh.fl, s: sh.s, direct: true, big: sh.big || sh.crit }); }
  }
  updateShot(h, dt) {
    if (h.delay > 0) { h.delay -= dt; return true; }
    h.t += dt;
    switch (h.k) {
      case 'homing': case 'marble': {
        if (h.f && !h.f.gone) { h.tx = h.f.x; h.ty = h.f.y - .15; }
        const dx = h.tx - h.x, dy = h.ty - h.y, d = hyp(dx, dy), st = h.sp * dt;
        if (d > st + .06) { h.x += dx / d * st; h.y += dy / d * st; h.a = Math.atan2(dy, dx); return true; }
        h.x = h.tx; h.y = h.ty;
        if (h.k === 'homing') {
          if (h.splash) { this.emit('splash', { x: h.x, y: h.y, R: h.splash, type: h.type, big: h.big }); this.splashAt(h.x, h.y, h.splash, h, h.stun ? f => this.stunFoe(f, h.stun) : null); }
          else if (h.f && !h.f.gone) this.bite(h.f, h.dmg, { fl: h.fl, s: h.s, direct: true, big: h.crit, hero: h.hero });
          return false;
        }
        const f = h.f;
        if (f && !f.gone) {
          h.hit.add(f.id); this.slowFoe(f, h.slow, h.slowDur);
          if (h.spec === 1) { this.emit('splash', { x: h.x, y: h.y, R: .75, type: 'soda' }); if (this.rng.chance(.15)) this.freeze(f, .9); this.splashAt(h.x, h.y, .75, h); }
          else this.bite(f, h.dmg, { fl: h.fl, s: h.s, direct: true });
        }
        if (--h.left < 0) return false;
        let g = this.target(h.x, h.y, 1.95, 'near', null, false, h.hit);
        if (!g && h.spec === 0) { h.hit.clear(); if (f) h.hit.add(f.id); g = this.target(h.x, h.y, 1.95, 'near', null, false, h.hit); }
        if (!g) return false;
        h.f = g; h.dmg *= h.decay; this.emit('bounce', { x: h.x, y: h.y }); return true;
      }
      case 'boom': {
        const T = h.D / h.sp, u = h.t / T, r = u < 1 ? Math.sin(u * Math.PI / 2) : Math.cos((u - 1) * Math.PI / 2);
        if (u >= 1 && !h.ret) { h.ret = true; h.hit.clear(); }
        h.x = h.ox + Math.cos(h.a) * h.D * r; h.y = h.oy + Math.sin(h.a) * h.D * r;
        for (const f of this.foes.slice()) if (!f.gone && !h.hit.has(f.id) && hyp(f.x - h.x, f.y - .12 - h.y) <= h.w * .5 + f.r + .08) { h.hit.add(f.id); if (h.push) {
            if ((f.boss || f.ring || f.dash > 0 || f.pk >= PUSH.cap * .8) && !(f.resistAt > this.time)) {
              f.resistAt = this.time + 5; this.emit('pushResist', { f });
            }
            this.push(f, h.push);
          } this.bite(f, h.dmg * (h.ret ? h.back : 1), { fl: h.fl, s: h.s, direct: true }); }
        return u < 2;
      }
      case 'lob': {
        const u = Math.min(1, h.t / h.T); h.x = h.x0 + (h.x1 - h.x0) * u; h.y = h.y0 + (h.y1 - h.y0) * u; h.z = Math.sin(u * Math.PI) * h.h;
        if (u < 1) return true;
        if (h.lay) { if (!h.s.sold) this.zones.push({ k: 'egg', x: h.x1, y: h.y1, r: .3, t: 1e9, tick: 0, s: h.s, at: this.time }); return false; }
        this.emit('splash', { x: h.x1, y: h.y1, R: h.splash, type: h.type, big: h.big });
        this.splashAt(h.x1, h.y1, h.splash, h, f => { if (h.slow) this.slowFoe(f, h.slow, h.slowDur); if (h.frz) this.freeze(f, h.frz); if (h.burn) { this.burnFoe(f, h.burn, h.burnDur); f.burnS = h.s; } });
        if (h.pool) this.zones.push({ k: 'pool', x: h.x1, y: h.y1, r: h.splash * .9, dps: h.burn * .9, t: 4, s: h.s, tick: 0 });
        return false;
      }
      case 'skewer': {
        const st = h.sp * dt, x0 = h.x, y0 = h.y; h.x += h.dx * st; h.y += h.dy * st; h.left -= st;
        const c = this.foes.filter(f => !f.gone && !h.hit.has(f.id)).map(f => { const px = f.x - x0, py = f.y - .12 - y0, u = clamp(px * h.dx + py * h.dy, 0, st); return { f, u, d: hyp(px - h.dx * u, py - h.dy * u) }; }).filter(o => o.d <= o.f.r + .14).sort((a, b) => a.u - b.u);
        for (const { f } of c) { h.hit.add(f.id); this.bite(f, h.dmg, { fl: h.fl, s: h.s, direct: true, boss: h.boss, big: h.spec === 0 }); if (h.hit.size >= h.pierce) return false; }
        return h.left > 0;
      }
    }
    return false;
  }

  /* ───────── 法術與英雄 ───────── */
  power() { return 1 + .11 * Math.max(0, this.wave - 1) + (this.stage.world || 0) * .55 + (this.endless ? .02 * this.wave * this.wave / 10 : 0); }
  castCrack(x, y) {
    const c = this.spell.crack; if (c.cd > 0 || this.phase === 'won' || this.phase === 'lost') return false;
    c.cd = c.max * (1 - this.mod.crackCd);
    this.zones.push({ k: 'crack', x, y, r: 1.35, n: 6, t: 1.4, tick: .1, dmg: 48 * this.power() * (1 + this.mod.crack), first: true });
    this.emit('crack', { x, y }); return true;
  }
  castExtra(s) {
    const c = this.spell.extra; if (c.cd > 0 || !s || s.def.kind === 'support') return false;
    c.cd = c.max; s.extra = 6; this.emit('extra', { s }); return true;
  }
  heroXp(n) { const h = this.hero; h.xp += n; const need = 8 + h.lv * 7; if (h.xp >= need && h.lv < 15) { h.xp -= need; h.lv++; this.emit('level', { h }); } }
  heroPow() { return (1 + .3 * (this.hero.lv - 1)) * (1 + this.mod.hero); }
  heroMove(x, y) { const h = this.hero; if (!h || h.ride) return; h.tx = clamp(x, .3, NM.COLS - .3); h.ty = clamp(y, .5, NM.ROWS - .2); this.emit('hmove', { x: h.tx, y: h.ty }); }
  heroSkill() {
    const h = this.hero; if (!h || h.skill > 0 || h.ride) return false;
    h.skill = h.def.skillCd * (1 - Math.min(.5, this.mod.skillCd)); const P = this.heroPow() * (1 + .12 * (this.stage.world || 0));
    if (h.id === 'ama') {
      this.emit('skill', { h, x: h.x, y: h.y, R: 2.5 });
      for (const f of this.foes.slice()) if (!f.gone && hyp(f.x - h.x, f.y - h.y) <= 2.5) { this.stunFoe(f, 2.2); this.bite(f, 190 * P, { hero: true, big: true }); }
    } else if (h.id === 'cat') {
      const chain = []; let e = this.spawns.map(sp => ({ sp, n: this.foes.filter(f => f.edge === sp).length })).sort((a, b) => b.n - a.n)[0].sp;
      while (e) { chain.push(e); if (e.next.length > 1) { const cnt = e.next.map(q => this.foes.filter(f => f.edge === q).length); e = e.next[cnt.indexOf(Math.max(...cnt))]; } else e = e.next[0]; }
      h.ride = { chain: chain.reverse(), i: 0, d: null, hit: new Set(), hx: h.x, hy: h.y, P }; this.emit('skill', { h, x: h.x, y: h.y, R: 0 });
    } else {
      this.zones.push({ k: 'table', x: h.x, y: h.y, r: .95, t: 6, dps: 70 * P, tick: 0 }); this.emit('skill', { h, x: h.x, y: h.y, R: 1 });
    }
    return true;
  }
  updateHero(dt) {
    const h = this.hero; if (!h) return; h.atk += dt; if (h.skill > 0) h.skill -= dt; if (h.moved > 0) h.moved -= dt;
    if (h.ride) {
      const r = h.ride, e = r.chain[r.i]; if (r.d === null) r.d = e.len; r.d -= 9.5 * dt;
      const p = edgeAt(e, Math.max(0, r.d), {}); h.face = p.x < h.x ? -1 : 1; h.x = p.x; h.y = p.y;
      for (const f of this.foes.slice()) if (!f.gone && !r.hit.has(f.id) && hyp(f.x - h.x, f.y - h.y) <= .72) { r.hit.add(f.id); this.push(f, 1.1); this.stunFoe(f, .5); this.bite(f, 165 * r.P, { hero: true, big: true }); }
      if (r.d <= 0) { r.i++; r.d = null; if (r.i >= r.chain.length) { h.ride = null; h.tx = r.hx; h.ty = r.hy; } }
      return;
    }
    const dx = h.tx - h.x, dy = h.ty - h.y, d = hyp(dx, dy), v = h.def.spd * dt;
    if (d > .03) { h.walk = true; if (Math.abs(dx) > .05) h.face = dx < 0 ? -1 : 1; if (d <= v) { h.x = h.tx; h.y = h.ty; } else { h.x += dx / d * v; h.y += dy / d * v; } h.moved = 3; } else h.walk = false;
    if (h.id === 'ama') { for (const f of this.foes) if (!f.gone && hyp(f.x - h.x, f.y - h.y) <= 1.7) this.slowFoe(f, .14, .2); }
    if (h.id === 'bear') { for (const f of this.foes) if (!f.gone && !f.sat && !f.def.fly && f.age > .3 && hyp(f.x - h.x, f.y - h.y) <= .85) { f.sat = true; this.stunFoe(f, 1.3); this.emit('sit', { f }); } }
    h.cd -= dt * (h.id === 'cat' && h.moved > 0 && !h.walk ? 1.4 : 1); if (h.cd > 0 || (h.walk && h.id !== 'cat')) return;
    const f = this.target(h.x, h.y, h.def.range, 'first', null, false); if (!f) { h.cd = .05; return; }
    h.cd = 1 / h.def.rate; h.atk = 0; h.face = f.x < h.x ? -1 : 1; const n = h.def.dmg * this.heroPow();
    if (h.id === 'bear') { this.emit('slam', { x: h.x + h.face * .5, y: h.y }); for (const g of this.foes.slice()) if (!g.gone && hyp(g.x - f.x, g.y - f.y) <= .85) this.bite(g, n, { hero: true, direct: true }); }
    else this.shots.push({ k: 'homing', type: h.id, hero: true, x: h.x, y: h.y - .4, f, tx: f.x, ty: f.y, sp: 8, dmg: n, fl: null, t: 0, s: null });
  }
  updateZone(z, dt) {
    if (z.k === 'egg') {
      if (z.s.sold) return false; if ((z.tick -= dt) > 0) return true; z.tick = .05; const s = z.s, t = s.st, big = s.spec === 0;
      if (!this.foes.some(f => !f.gone && !f.def.fly && !f.def.decoy && f.age > .15 && hyp(f.x - z.x, f.y - z.y) <= z.r + f.r * .4)) return true;
      this.emit('splash', { x: z.x, y: z.y, R: t.splash, type: 'egg', big }); this.splashAt(z.x, z.y, t.splash, { dmg: t.dmg * this.dmgMul(), fl: s.def.fl, s, big }, f => { if (f.def.fly) return; if (big) this.stunFoe(f, 1.2); else if (!f.boss && !(f.eggWait > this.time) && f.stun <= 0 && f.frz <= 0 && f.clean <= 0 && f.dash <= 0) { this.stunFoe(f, .35); f.eggWait = this.time + 2; } }); return false;
    }
    z.t -= dt; z.tick -= dt; if (z.tick > 0) return z.t > 0;
    if (z.k === 'crack') {
      if (z.n-- <= 0) return z.t > 0; z.tick = .16; const px = z.x + this.rng.range(-.5, .5), py = z.y + this.rng.range(-.4, .4); this.emit('bang', { x: px, y: py });
      for (const f of this.foes.slice()) if (!f.gone && hyp(f.x - z.x, f.y - z.y) <= z.r + f.r * .5) { let m = 1; if (f.type === 'nia') { m = 3; if (f.dash > 0) { f.dash = 0; f.cc = 0; } } if (z.first) this.stunFoe(f, f.type === 'nia' ? 4 : 1); f.seen = 2; this.bite(f, z.dmg * m, { big: true }); }
      z.first = false; return true;
    }
    if (z.k === 'candy') { z.tick = .05; for (const f of this.foes) if (!f.gone && !z.hit.has(f.id) && hyp(f.x - z.x, f.y - z.y) <= z.r + f.r * .2 && this.hold(f, NM.ITEMS.candy.hold)) { z.hit.add(f.id); this.emit('stuck', { f }); } return z.t > 0; }
    z.tick = .25;
    for (const f of this.foes.slice()) if (!f.gone && hyp(f.x - z.x, f.y - z.y) <= z.r + f.r * .4) {
      if (z.k === 'pool') this.bite(f, z.dps * .25, { fl: 'spicy', s: z.s && !z.s.sold ? z.s : null, quiet: true });
      if (z.k === 'table') { if (f.boss) this.slowFoe(f, .6, .3); else if (f.dash <= 0 && !f.def.fly) f.held = Math.max(f.held, .3); this.bite(f, z.dps * .25, { hero: true, quiet: true }); }
    }
    return z.t > 0;
  }

  /* ───────── 妖怪 ───────── */
  updateFoe(f, dt) { if (f.pk) f.pk = Math.max(0, f.pk - PUSH.back * dt);
    f.age += dt; f.biteT += dt; const D = f.def;
    if (f.slowT > 0 && (f.slowT -= dt) <= 0) f.slow = 0; if (f.vulnT > 0) f.vulnT -= dt; if (f.gush > 0) f.gush -= dt; if (f.rx > 0) f.rx -= dt; if (f.seen > 0) f.seen -= dt; if (f.stinkT > 0 && (f.stinkT -= dt) <= 0) f.stink = null;
    if (f.cc > 0) f.cc = Math.max(0, f.cc - .11 * dt); if (f.clean > 0) f.clean -= dt; if (f.life > 0 && (f.life -= dt) <= 0) { f.gone = true; this.emit('poof', { f }); return; }
    if (f.boss) { if (f.burp > 0) f.burp -= dt; else if (f.slowT > 0) this.hic(f, HIC.slow * 4 * f.slow * dt); }
    if (f.burnT > 0) { f.burnT -= dt; f.burnTick = (f.burnTick || 0) - dt; if (f.burnTick <= 0) { f.burnTick = .5; this.bite(f, f.burn * .5 * (D.flammable ? 2 : 1), { fl: 'spicy', s: f.burnS && !f.burnS.sold ? f.burnS : null, quiet: true }); if (f.gone) return; } }
    if (D.regen && f.biteT > 2 && f.hp < f.max) f.hp = Math.min(f.max, f.hp + f.max * D.regen * dt);
    if (D.picky && (f.craveT -= dt) <= 0) { f.craveT = 3.6; let n; do n = this.rng.pick(['sweet', 'salty', 'spicy', 'icy']); while (n === f.crave); f.crave = n; this.emit('crave', { f }); }
    if (D.dive && f.hid && (f.hideT -= dt) <= 0) { f.hid = false; this.emit('hide', { f, on: false }); }
    if (D.hide && (f.hideT -= dt) <= 0) { f.hid = !f.hid; f.hideT = f.hid ? 2.6 : 2.2; this.emit('hide', { f, on: f.hid }); }
    /* 泡湯鬼：走到溫泉旁邊就跳進去泡，泡完變餓。每一池只泡一次 */
    if (D.soak && f.soak <= 0 && f.age > .5 && !f.ring) for (const P of this.pools) if (hyp(P.x - f.x, P.y - f.y) <= 1.15 && !(f.bathed && f.bathed.includes(P))) { (f.bathed || (f.bathed = [])).push(P); f.pool = P; f.soak = D.soak; this.emit('soak', { f }); break; }
    if (f.soak > 0) { if (f.stun > 0) f.stun -= dt; if (f.frz > 0) f.frz -= dt; if (f.held > 0) f.held -= dt; const k = 1 - Math.exp(-9 * dt); f.x += (f.pool.x + f.off * .5 - f.x) * k; f.y += (f.pool.y - f.y) * k; f.v = 0; if ((f.soak -= dt) <= 0) { f.hp = Math.min(f.max, f.hp + f.max * D.hungry); this.emit('soaked', { f }); } return; }
    const stop = f.stun > 0 || f.frz > 0 || f.held > 0 || f.burp > 0 || this.red > 0 && !D.fly;
    if (f.stun > 0) f.stun -= dt; if (f.frz > 0) f.frz -= dt; if (f.held > 0) f.held -= dt;
    if (!stop) this.ability(f, dt);
    let v = 0;
    if (!stop && f.wind <= 0) {
      v = f.spd * (1 - (f.slowT > 0 ? f.slow : 0)) * (1 + f.haste) * (this.pour && !D.fly ? 1 + RAIN.spd : 1);
      if (D.hop) { const p = (f.age * 1.5 + f.wob) % 1; f.hopP = p; v *= p < .55 ? 1.72 : .12; }
      if (D.hurry) { f.hot = Math.min(1.2, (f.hot || 0) + .045 * dt); v *= 1 + f.hot; }
      if (f.leap > 0) { f.leap -= dt; v = 2.9; } if (f.dash > 0) { f.dash -= dt; v = f.spd * 3; }
    } else if (D.hurry && stop) f.hot = 0;
    f.haste = 0; f.v = v;
    /* 只沿去程走過的邊折返，途中換攤不會改路。 */
    if (f.returning) {
      f.d -= v * dt;
      while (f.d <= 0) {
        if (f.way.length === 1) {
          if (f.carry) { f.carry = false; this.leak(f); } else f.gone = true;
          return;
        }
        f.way.pop(); f.edge = f.way[f.way.length - 1]; f.d += f.edge.len;
      }
      const p = edgeAt(f.edge, f.d, {}), k = 1 - Math.exp(-13 * dt);
      if (Math.abs(p.dx) > .3) f.face = p.dx < 0 ? 1 : -1;
      f.x += (p.x + p.nx * f.off - f.x) * k; f.y += (p.y + p.ny * f.off - f.y) * k; return;
    }
    /* 圓環：先繞圈，繞完才繼續走 */
    if (f.ring) {
      const R = f.ring; f.ra += v * dt / RING.R; if (f.ra < R.turn) { const a = R.a0 + f.ra, q = RING.R + f.off * .35, k = 1 - Math.exp(-13 * dt), x = R.x + Math.cos(a) * q, y = R.y + Math.sin(a) * q; f.face = -Math.sin(a) < 0 ? -1 : 1; f.x += (x - f.x) * k; f.y += (y - f.y) * k; return; }
      f.d = R.b; f.ring = null; f.rung = f.edge.id;
    }
    f.d += v * dt; const Q = f.edge.ring; if (Q && f.rung !== f.edge.id && f.d >= Q.a && f.d < Q.b) { f.ring = Q; f.ra = 0; f.d = Q.a; return; }
    while (f.d >= f.edge.len) {
      if (!f.edge.next.length) {
        if (D.courier) {
          f.returning = true; f.d = f.edge.len; f.stun = .55;
          f.carry = this.foes.filter(g => !g.gone && g.carry).length < this.lives;
          if (f.carry) this.emit('packed', { f });
        } else this.leak(f);
        return;
      }
      const fork = f.edge.next.length > 1, fl = D.picky ? f.crave : f.love, n = this.route(f.edge, fl); if (fork && n !== f.edge.next[0]) this.emit('lured', { f, fl });
      f.d -= f.edge.len; f.edge = n; f.way.push(n); f.rung = null;
    }
    const p = edgeAt(f.edge, f.d, this._p || (this._p = {})), k = 1 - Math.exp(-13 * dt), tx = p.x + p.nx * f.off, ty = p.y + p.ny * f.off;
    if (Math.abs(p.dx) > .3) f.face = p.dx < 0 ? -1 : 1; f.x += (tx - f.x) * k; f.y += (ty - f.y) * k;
  }
  ability(f, dt) {
    const D = f.def;
    if (D.aura) {
      if (D.aura === 'clean') { for (const g of this.foes) if (g !== f && !g.gone && hyp(g.x - f.x, g.y - f.y) <= 1.6) { if (g.stun > 0 || g.frz > 0 || g.slowT > 0) { if (!(g.wipe > this.time)) { g.wipe = this.time + 1.2; this.emit('wipe', { f: g }); } g.stun = g.frz = g.slow = g.slowT = 0; } g.clean = .2; } }
      else if (D.aura === 'haste') { for (const g of this.foes) if (g !== f && !g.gone && hyp(g.x - f.x, g.y - f.y) <= 1.6) g.haste = .28; }
      else if ((f.abT -= dt) <= 0) { f.abT = 5; let n = 0; for (const g of this.foes) if (g !== f && !g.gone && !g.boss && g.def.aura !== 'shield' && hyp(g.x - f.x, g.y - f.y) <= 1.8) {
        const cap = 82 * this.hpScale(f.wave);
        if (g.shield < cap) { g.shield = g.shieldMax = cap; n++; }
       } if (n) this.emit('shield', { f }); }
      return;
    }
    /* 五鬼搬運：邊走邊拿錢，餵飽就還 */
    if (D.steal) { if ((f.abT -= dt) <= 0) { f.abT = 3; const n = Math.min(D.steal, this.coins, 20 - f.loot); if (n > 0) { this.coins -= n; f.loot += n; this.emit('steal', { f, n }); } } return; }
    if (D.leap && f.leap <= 0 && (f.abT -= dt) <= 0) { f.abT = 3.4; f.leap = .45; this.emit('leap', { f }); return; }
    if (!f.boss || f.type === 'kng') return;
    if (f.wind > 0) {
      f.wind -= dt; if (f.wind > 0) return; f.wind = 0;
      if (D.roar) { this.emit('roar', { f, R: 2.4 }); for (const s of this.stalls) if (hyp(s.x - f.x, s.y - f.y) <= 2.4) s.stun = Math.max(s.stun, 2.6); }
      if (D.charge) { f.dash = 1.5; f.slowT = 0; f.slow = 0; this.emit('charge', { f }); }
      if (D.devour) {
        const c = this.foes.filter(g => g !== f && !g.gone && !g.boss && !g.carry && hyp(g.x - f.x, g.y - f.y) <= 1.9).sort((a, b) => b.hp - a.hp).slice(0, 4);
        for (const g of c) { g.gone = true; g.eaten = true; } if (c.length) { f.hp = Math.min(f.max, f.hp + f.max * .035 * c.length); } this.emit('devour', { f, list: c });
      }
      if (D.shed) { const g = this.spawn('skn', f.edge, f.d, f.wave, { way: f.way, life: 7 }); g.hp = g.max = f.max * .035; g.off = f.off; g.x = f.x; g.y = f.y; g.age = 1; this.emit('shed', { f, g }); }
      if (D.dive) { f.hid = true; f.hideT = 2.5; this.emit('hide', { f, on: true }); }
      if (D.steam) { if (!this.blow) this.steam = FOG.steam; this.emit('steam', { f, blown: this.blow }); }
      if (D.quake) { const L = this.stalls.filter(s => s.mv <= 0 && !(s.tilt > 0) && s.def.kind !== 'support'), hit = []; while (hit.length < 3 && L.length) hit.push(L.splice(this.rng.int(L.length), 1)[0]); for (const s of hit) s.tilt = 6; this.emit('quake', { f, list: hit }); }
      return;
    }
    if ((f.abT -= dt) <= 0) { f.abT = D.charge ? 10 : 9; f.wind = .9; this.emit('wind', { f }); }
  }
  /* 小妖怪拿了供品就走；頭目拿完還會回到入口，再走一次 */
  leak(f) {
    const n = f.def.cost; this.lives = Math.max(0, this.lives - n); this.stats.leak += n; f.leaked = true; if (!f.boss) f.gone = true;
    /* 其他妖怪照常扣供品。已扣掉的份數不再讓點心鬼帶出場。 */
    let free = this.lives;
    for (const g of this.foes) if (g.carry && !g.gone && --free < 0) g.carry = false;
    this.emit('leak', { f, n, x: f.returning ? f.x : this.goal.x, y: f.returning ? f.y : this.goal.y, again: f.boss && this.lives > 0 });
    if (f.boss) { f.lap++; this.back(f); f.abT = Math.max(f.abT, 4); f.hid = false; }
    if (this.lives <= 0) { this.phase = 'lost'; this.emit('lost', { f }); }
  }
  /* 被地牛震歪的攤位，點一下就扶正 */
  fix(s) { if (!(s.tilt > 0)) return false; s.tilt = 0; this.emit('fix', { s }); return true; }

  /* ───────── 道具：用代幣買，每場最多用 BAG 個（無盡模式每 10 波多一個）───────── */
  get bag() { return NM.BAG + (this.endless ? Math.floor(this.wave / 10) : 0) - this.used.n; }
  /* 離 (x, y) 最近的路面 */
  roadAt(x, y, R = 1) {
    let b = null, bd = R; for (const id in this.edges) { const e = this.edges[id]; for (let i = 0; i < e.n; i++) { if (e.xs[i] < .3 || e.xs[i] > NM.COLS - .3 || e.ys[i] < .3 || e.ys[i] > NM.ROWS - .3) continue; const d = hyp(e.xs[i] - x, e.ys[i] - y); if (d < bd) { bd = d; b = { e, d: i * STEP, x: e.xs[i], y: e.ys[i] }; } } } return b;
  }
  /* 圓環要放在直的路上，前後都要留一點空間 */
  ringSpot(x, y, R = 1.6) {
    if (this.rings.length) return null; let b = null, bd = R; const q = Math.round((RING.R + .12) / STEP);
    for (const id in this.edges) { const e = this.edges[id]; for (let i = q; i < e.n - q; i++) {
      const cx = e.xs[i], cy = e.ys[i]; if (cx < .8 || cx > NM.COLS - .8 || cy < .8 || cy > NM.ROWS - .8) continue; const d = hyp(cx - x, cy - y); if (d >= bd) continue;
      if (hyp(e.xs[i + q] - e.xs[i - q], e.ys[i + q] - e.ys[i - q]) < 2 * q * STEP - .01 || hyp(cx - this.goal.x, cy - this.goal.y) < 1.4) continue; bd = d; b = { e, i, x: cx, y: cy };
    } } return b;
  }
  putRing(id, i) {
    const e = this.edges[id]; if (!e || e.ring) return; const q = Math.round(RING.R / STEP), x = e.xs[i], y = e.ys[i], turn = Math.PI * (2 * RING.laps + 1);
    e.ring = { id, i, x, y, a: (i - q) * STEP, b: (i + q) * STEP, a0: Math.atan2(e.ys[i - q] - y, e.xs[i - q] - x), turn }; e.more = turn * RING.R - 2 * q * STEP; this.rings.push(e.ring); remAll(this.edges);
  }
  /* 可以加開攤位的空地：沒有路、沒有攤位格、沒有機關，而且旁邊就有路 */
  freeTile(c, r) {
    const row = this.stage.map[r], ch = row && row[c]; if (!ch || ch === '#' || ch === 'o' || ch === '=' || this.plotAt[c + ',' + r] || this.props.some(p => p.c === c && p.r === r) || this.pools.some(p => p.c === c && p.r === r)) return false;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if ((this.stage.map[r + y] || '')[c + x] === '#') return true; return false;
  }
  addPlot(c, r) { const p = { c, r, x: c + .5, y: r + .5, stall: null, extra: true }; this.plots.push(p); this.plotAt[c + ',' + r] = p; this.extraPlots.push([c, r]); return p; }
  /* 這個道具用在 (x, y) 會落在哪裡；不能用就回傳 null。畫面用同一個函式畫出預覽 */
  aimItem(id, x, y) {
    if (this.phase === 'won' || this.phase === 'lost' || this.bag <= 0) return null; const D = NM.ITEMS[id];
    switch (id) {
      case 'lucky': return { x: this.goal.x, y: this.goal.y };
      case 'ticket': { const list = this.foes.filter(f => !f.gone && !f.def.decoy && f.age > .3 && hyp(f.x - x, f.y - y) <= D.r + f.r * .5); return list.length ? { x, y, list } : null; }
      case 'candy': return this.roadAt(x, y, 1.1);
      case 'ring': return this.ringSpot(x, y);
      case 'stand': { const c = Math.floor(x), r = Math.floor(y); return this.freeTile(c, r) ? { c, r, x: c + .5, y: r + .5 } : null; }
    } return null;
  }
  useItem(id, x, y) {
    const a = this.aimItem(id, x, y), D = NM.ITEMS[id]; if (!a) return false; this.used.n++; this.used[id] = (this.used[id] | 0) + 1; this.emit('item', { id, x: a.x, y: a.y, n: a.list ? a.list.length : 0 });
    if (id === 'lucky') this.gain(D.coins); else if (id === 'ticket') this.backAll(a.list); else if (id === 'candy') this.zones.push({ k: 'candy', x: a.x, y: a.y, r: D.r, t: D.last, tick: 0, hit: new Set() }); else if (id === 'ring') this.putRing(a.e.id, a.i); else if (id === 'stand') this.addPlot(a.c, a.r);
    return true;
  }

  /* ───────── 地圖機關：付錢就會動 ───────── */
  propCost(p) { return this.stage.free && p.k === 'train' ? 0 : Math.round(p.def.cost * this.price / 5) * 5; }
  propReady(p) { return !p.on && p.cd <= 0 && (this.phase === 'wave' || this.phase === 'build' && (p.k === 'chef' || p.k === 'pen')); }
  useProp(p) {
    const c = this.propCost(p), D = p.def; if (!this.propReady(p) || this.coins < c) return false;
    this.coins -= c; p.times++; p.on = true; p.hit = new Set(); p.left = D.n || 0; p.t = p.k === 'chef' ? 1.5 : p.k === 'train' ? -D.bell : p.k === 'light' ? D.red : D.last; if (p.k === 'light') this.red = D.red; if (p.k === 'fan') this.blow = true;
    this.emit('prop', { p }); return true;
  }
  /* 火車頭在鐵軌上的位置（0 = 起點，1 = 終點） */
  trainAt(p) { return p.on && p.t >= 0 ? p.t / p.def.run : -1; }
  updateProps(dt) {
    if (this.red > 0) this.red -= dt;
    for (const p of this.props) {
      const D = p.def; if (!p.on) { if (p.cd > 0) p.cd -= dt; continue; }
      if (p.k === 'chef') {
        if (this.phase !== 'wave' || (p.t -= dt) > 0) continue; const L = this.foes.filter(f => !f.gone && !f.def.decoy && f.age > .5); if (!L.length) { p.t = .5; continue; }
        p.t = D.every; this.emit('feast', { p, list: L }); for (const f of L) { this.bite(f, f.max * (f.boss ? D.boss : D.pct), { big: true }); this.hic(f, HIC.rx); }
      } else if (p.k === 'pen') {
        if (this.phase !== 'wave') continue; p.t -= dt;
        for (const f of this.foes) if (p.left > 0 && !f.gone && f.age > .3 && !p.hit.has(f.id) && hyp(f.x - p.x, f.y - p.y) <= D.r && this.hold(f, D.hold)) { p.hit.add(f.id); p.left--; this.emit('stuck', { f, p }); }
        if (p.left <= 0 || p.t <= 0) { p.on = false; p.cd = D.cd; }
      } else if (p.k === 'train') {
        p.t += dt; if (p.t < 0) continue; const [[ax, ay], [bx, by]] = this.stage.track, L = hyp(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, h = L * p.t / D.run, got = [];
        for (const f of this.foes) { if (f.gone || f.def.fly || f.def.decoy || p.hit.has(f.id)) continue; const px = f.x - ax - .5, py = f.y - ay - .5, a = px * ux + py * uy; if (Math.abs(px * uy - py * ux) <= .62 && a <= h + .2 && a >= h - 2.6) { p.hit.add(f.id); got.push(f); } }
        if (got.length) { this.emit('board', { list: got.map(f => ({ x: f.x, y: f.y, type: f.type })), p }); this.backAll(got); } if (p.t >= D.run) { p.on = false; p.cd = D.cd; }
      } else if ((p.t -= dt) <= 0) { p.on = false; p.cd = D.cd; if (p.k === 'fan') this.blow = false; }
    }
    if (this.steam > 0) this.steam -= dt; const m = this.mist; if (m !== this.fogged) { this.fogged = m; this.recalc(); this.emit('fog', { n: m }); }
  }

  /* ───────── 主迴圈 ───────── */
  step(dt) {
    if (this.phase === 'won' || this.phase === 'lost' || this.offer) return;
    this.time += dt; if (this.phase === 'wave') this.waveT += dt;
    if (this.stage.storm) { if (this.phase === 'wave' && !this.pour) { this.pour = true; this.emit('rain', { on: true }); } }
    else if (this.stage.rain && this.phase === 'wave' && (this.rainT -= dt) <= 0) { this.pour = !this.pour; this.rainT = this.pour ? RAIN.on : RAIN.off; this.emit('rain', { on: this.pour }); }
    for (const k in this.spell) if (this.spell[k].cd > 0) this.spell[k].cd -= dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    while (this.queue.length && this.queue[0].t <= this.time) { const q = this.queue.shift(); this.spawn(q.type, this.spawns[q.lane % this.spawns.length], 0, q.wave); }
    for (const f of this.foes) { if (!f.gone) this.updateFoe(f, dt); if (this.phase === 'lost') return; }
    this.updateProps(dt);
    for (const s of this.stalls) this.updateStall(s, dt);
    this.updateHero(dt);
    if (this.shots.length) this.shots = this.shots.filter(h => this.updateShot(h, dt));
    if (this.zones.length) this.zones = this.zones.filter(z => this.updateZone(z, dt));
    let j = 0; for (let i = 0; i < this.foes.length; i++) if (!this.foes[i].gone) this.foes[j++] = this.foes[i]; this.foes.length = j;
    if (this.clear) { if (this.phase === 'wave') this.waveDone(); else this.idle += dt; }
  }
  waveDone() {
    let c = 0; while (this.paid < this.wave) { this.paid++; c += 14 + 3 * Math.min(this.paid, 20); if (!this.stage.nocards && this.paid % 3 === 2 && this.paid < this.total) this.cardDue++; }
    this.gain(c); let i = 0; if (this.mod.interest) { i = Math.min(70, Math.floor(this.coins * this.mod.interest)); this.gain(i); }
    this.steam = 0; if (this.pour) { this.pour = false; this.emit('rain', { on: false }); } this.rainT = 6; this.phase = 'build'; this.idle = 0; this.emit('clear', { n: this.wave, coin: c, interest: i });
    if (this.wave >= this.total) { this.phase = 'won'; this.emit('won', { stars: this.stars() }); return; }
    if (this.cardDue > 0) { this.offer = this.drawCards(); this.emit('offer', {}); }
  }
  stars() { const k = this.lives / this.maxLives; return k >= .9 ? 3 : k >= .5 ? 2 : 1; }
  revive() { if (this.phase !== 'lost') return; this.lives = Math.max(this.lives, 8); this.phase = 'wave'; for (const f of this.foes) if (!f.gone) { this.back(f); f.stun = 1.5; } }

  /* ───────── 存檔（只在空場時存）───────── */
  save(any) {
    if (!any && (!this.clear || this.phase === 'won' || this.phase === 'lost')) return null;
    const h = this.hero;
    return { v: 1, nw: this.total, o: { stage: this.stage.id, ...(this.opts.eventId ? { eventId:this.opts.eventId, round:this.opts.round } : {}), diff: this.diff.id, loadout: this.loadout, hero: this.opts.hero, perks: this.opts.perks, seed: this.opts.seed, challenge: !!this.opts.challenge, daily: this.daily.map(d => d.id) },
      rs: this.rng.s, coins: this.coins, lives: this.lives, maxLives: this.maxLives, wave: this.wave, paid: this.paid, cards: this.cards, cardDue: this.cardDue, offer: this.offer, rerolls: this.rerolls, clawN: this.clawN, hand: this.hand, stampN: this.stampN, stats: this.stats, time: this.time, mod: this.mod,
      used: this.used, ring: this.rings.map(r => [r.id, r.i]), plus: this.extraPlots, props: this.props.map(p => [p.k === 'chef' && p.on ? 1 : 0, Math.round(p.cd), p.times]),
      cd: [this.spell.crack.cd, this.spell.extra.cd], stalls: this.stalls.map(s => ({ t: s.type, lv: s.lv, sp: s.spec, c: s.plot.c, r: s.plot.r, i: s.invest, m: s.mode, f: s.fed, d: Math.round(s.dealt), fs: s.freeSpec, ...(s.type === 'sausage' && s.lastDie ? { die:s.lastDie } : {}), ...(s.type === 'hawker' ? { callCd:s.cd } : {}), ...(s.type === 'egg' ? { e: this.eggsOf(s) } : {}) })), h: h && { x: h.x, y: h.y, lv: h.lv, xp: h.xp, sk: h.skill, d: h.dealt } };
  }
  static load(d) {
    const st = d.o.eventId ? NM.festStage(d.o.eventId,d.o.round) : NM.stageById(d.o.stage), g = new Game({ ...d.o, was: !!st.was && d.nw !== st.waves.length, daily: (d.o.daily || []).map(id => NM.DAILY_MODS.find(m => m.id === id)).filter(Boolean) });
    Object.assign(g, { coins: d.coins, lives: d.lives, maxLives: d.maxLives, wave: d.wave, paid: d.paid, cards: d.cards, cardDue: d.cardDue, offer: d.offer, rerolls: d.rerolls, clawN: d.clawN, hand: d.hand, stampN: d.stampN, stats: d.stats, time: d.time, mod: { ...BASE_MODS, ...d.mod } });
    g.rng.s = d.rs; g.spell.crack.cd = d.cd[0]; g.spell.extra.cd = d.cd[1]; g.idle = 99;
    if (d.used) g.used = d.used; for (const [id, i] of d.ring || []) g.putRing(id, i); for (const [c, r] of d.plus || []) if (!g.plotAt[c + ',' + r]) g.addPlot(c, r);
    (d.props || []).forEach(([on, cd, n], i) => { const p = g.props[i]; if (p) { p.on = !!on; p.cd = cd; p.times = n; p.t = 1.5; } });
    for (const s of d.stalls) { const p = g.plotAt[s.c + ',' + s.r]; if (!p || !STALLS[s.t]) continue; const n = g.newStall(s.t, p, s.lv, s.i); n.spec = s.sp; n.mode = s.m; n.fed = s.f; n.dealt = s.d; n.freeSpec = !!s.fs; n.keep = s.e | 0; if (s.die) n.lastDie = s.die; if (Number.isFinite(s.callCd)) n.cd = s.callCd; }
    if (g.hero && d.h) Object.assign(g.hero, { x: d.h.x, y: d.h.y, tx: d.h.x, ty: d.h.y, lv: d.h.lv, xp: d.h.xp, skill: d.h.sk, dealt: d.h.d });
    g.recalc(); for (const s of g.stalls) for (let i = 0; i < s.keep; i++) { const p = g.layAt(s); if (p) g.zones.push({ k: 'egg', x: p.x, y: p.y, r: .3, t: 1e9, tick: 0, s, at: -9 }); }
    g.ev.length = 0; return g;
  }
}
NM.Game = Game; NM.MODES = MODES; NM.RING = RING; NM.HIC = HIC;
})(typeof window !== 'undefined' ? window : globalThis);
