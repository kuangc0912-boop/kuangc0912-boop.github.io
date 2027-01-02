/* 吃飽再走 — 戰場畫面
 * 只讀引擎的狀態與事件，畫到 <canvas>；這裡不改任何遊戲數值。
 * 地面（底色、道路、攤位格）畫一次存成點陣圖，角色用快取的向量圖貼上去。
 */
(function (root) {
'use strict';
const NM = root.NM, A = NM.Art, TAU = Math.PI * 2;
const { INK, CREAM, RED, SUN } = A, FL = NM.FLAVORS;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const back = t => { const c = 1.9; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

/* 每個夜市的配色 */
const WORLD = [
  { ground: '#2f8f7a', shade: '#297f6c', light: '#3a9f88', road: '#ecce9d', curb: '#c4955c', edge: '#1c5b4e', pave: 'rgba(140,84,40,.30)', dusk: '18,34,58', dim: .19, glow: '255,206,122', trees: ['tree'], house: 'shop', bits: ['lamp', 'stools', 'plant', 'crate', 'bush', 'stools'] },
  { ground: '#3f8399', shade: '#377689', light: '#4e94aa', road: '#dfa96e', curb: '#a86c3a', edge: '#234f60', pave: 'rgba(96,48,20,.42)', dusk: '14,28,60', dim: .19, glow: '255,206,122', trees: ['tree', 'bush'], house: 'shop', bits: ['net', 'crate', 'lamp', 'stools', 'crate'] },
  { ground: '#7f4f58', shade: '#71444e', light: '#6f7c4b', road: '#d6cab9', curb: '#9c8f82', edge: '#472a33', pave: 'rgba(92,74,70,.42)', dusk: '36,18,44', dim: .16, glow: '255,196,110', trees: ['pine', 'maple', 'pine'], house: 'tea', bits: ['teabush', 'stone', 'lamp', 'teabush', 'bush'] },
  { ground: '#4d3354', shade: '#432b4a', light: '#5a3f62', road: '#d2c5cd', curb: '#94859a', edge: '#2a1b30', pave: 'rgba(80,62,88,.40)', dusk: '16,14,40', dim: .20, glow: '255,196,130', trees: ['dead'], house: 'hut', bits: ['wisp', 'stone', 'lamp', 'stools', 'wisp'] },
  { ground: '#6f7d43', shade: '#637039', light: '#84934f', road: '#d9d0bd', curb: '#998f7d', edge: '#3d4722', pave: 'rgba(92,82,64,.42)', dusk: '30,24,58', dim: .19, glow: '255,196,110', trees: ['tree', 'pine', 'tree'], house: 'sta', solo: 1, bits: ['sky', 'bench', 'lamp', 'trunk', 'sky', 'bush'] },
  { ground: '#3a4672', shade: '#323d66', light: '#475589', road: '#b3b7c6', curb: '#747b95', edge: '#1c233f', pave: 'rgba(255,255,255,.62)', dusk: '16,12,44', dim: .20, glow: '255,200,130', trees: ['tree'], house: 'mall', solo: 1, bits: ['scooter', 'slamp', 'cone', 'vend', 'stools', 'scooter'] },
  { ground: '#466672', shade: '#3c5964', light: '#55788a', road: '#d3c6b2', curb: '#94846f', edge: '#22353f', pave: 'rgba(92,78,62,.42)', dusk: '18,24,50', dim: .18, glow: '255,190,112', trees: ['pine', 'maple', 'pine'], house: 'tea', bits: ['lamp', 'stone', 'bush', 'plant', 'stone', 'crate'] },
  { ground: '#3d5a6e', shade: '#344f61', light: '#4a6c82', road: '#c9c2b4', curb: '#8a8273', edge: '#1d2e3a', pave: 'rgba(60,70,84,.42)', dusk: '14,22,46', dim: .21, glow: '255,196,120', trees: ['tree', 'bush'], house: 'shop', bits: ['net', 'crate', 'lamp', 'stools', 'crate'] },
];
const HOUSE = { shop: 1, tea: 1, hut: 1, sta: 1, mall: 1 }, GLOWS = { lamp: 1, slamp: 1, sky: 1, vend: 1, ...HOUSE };
const TALL = { bao: 65, gho: 56, mky: 63, ppr: 53, fat: 67, wtr: 61, jsh: 66, hat: 62, fsh: 58, pky: 62, lin: 70, chr: 56, ons: 60, jlf: 60, jls: 40, eel: 86, shk: 96, kng: 92, tig: 100, nia: 108, tao: 108, wug: 52, ltn: 60, otw: 60, jin: 64, skn: 53, snk: 110, niu: 104 };
const NOFLIP = { fat: 1, kng: 1, tig: 1 };
const SHOTNAME = h => h.type === 'boba' ? (h.big ? 'bobaBig' : 'boba') : h.type === 'ice' ? (h.big ? 'iceBig' : 'ice') : h.type === 'sausage' ? (h.spec === 1 ? 'dabao' : 'sausage') : h.type === 'tanghulu' ? (h.spec === 0 ? 'tangBig' : 'tanghulu') : h.type === 'egg' ? (h.spec === 0 ? 'eggBig' : 'egg') : h.type;

/* 事件多時才需要限量，避免畫面糊成一團 */
class Limiter { constructor() { this.m = {}; } ok(k, t, gap) { if (t - (this.m[k] ?? -9) < gap) return false; this.m[k] = t; return true; } }

class View {
  constructor(cv) {
    this.cv = cv; this.g = cv.getContext('2d'); this.fx = true; this.skin = 'classic';
    this.sprites = new Map(); this.labels = new Map(); this.S = this.row = 48; this.dpr = 1; this.ox = this.oy = 0; this.W = this.H = 1; this.reset();
  }
  reset() {
    this.t = 0; this.parts = []; this.texts = []; this.rings = []; this.ghosts = []; this.bursts = []; this.motes = [];
    this.shake = 0; this.flash = 0; this.hitT = 9; this.mark = null; this.lightKey = ''; this.lim = new Limiter();
    this.ways = null; this.wayKey = ''; this.wayT = 0; this.glow = {}; this.toks = new Map(); this.tokA = 0; this.runs = []; this.flow = 0; this.openT = 99; this.air = []; this.hops = []; this.mist = null; this.blown = 0;
  }
  setGame(game) {
    this.reset(); this.game = game; this.world = WORLD[game.stage.world];
    /* 入口與上排格子多的一側留給玩家，同一張地圖不跳邊。 */
    const busy = side => game.spawns.reduce((n, e) => n + (e.ys[0] < 1.7 && (e.xs[0] < 4) === side ? 8 : 0), 0)
      + game.plots.filter(p => p.y < 1.1 && (p.x < 4) === side).length;
    this.comboRight = busy(true) > busy(false);
    this.makeDecor(); this.makeLanes(); if (this.W > 1) this.paint();
    const w = game.stage.world; for (let i = 0; i < 12; i++) this.motes.push({ x: Math.random() * 8, y: Math.random() * 10, p: Math.random() * 6, v: .5 + Math.random(), w });
    this.warm();
  }
  /* free = 棋盤可以用的區域（扣掉上下的介面） */
  layout(W, H, free, dpr) {
    dpr = clamp(dpr || root.devicePixelRatio || 1, 1, 2);
    /* 手機優先鋪滿可玩面。只有地面和格距隨比例延伸，角色及文字保持原比例。 */
    const phone = W <= 600 && H >= W, limit = phone ? 1.25 : 1;
    const left = phone ? free.trimLeft || 0 : 0, right = phone ? free.trimRight || 0 : 0;
    const colMax = free.w / (8 - left - right), rowMax = free.h / 10;
    const S = Math.min(colMax, rowMax * limit), row = Math.min(rowMax, colMax * limit);
    const ox = free.x + (free.w - S * (8 - left - right)) / 2 - left * S, oy = free.y + (free.h - row * 10) / 2;
    const same = W === this.W && H === this.H && dpr === this.dpr && Math.abs(S - this.S) < .01 && Math.abs(row - this.row) < .01 && ox === this.ox && oy === this.oy;
    if (same && this.bg) return;
    if (dpr !== this.dpr || Math.abs(S - this.S) > .01) { this.sprites.clear(); this.labels.clear(); }
    this.W = W; this.H = H; this.dpr = dpr; this.S = S; this.row = row; this.u = Math.min(S, row) / 64; this.phone = phone; this.lightKey = '';
    this.ox = ox; this.oy = oy;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    if (this.game) this.paint();
  }
  px(x) { return this.ox + x * this.S; }
  py(y) { return this.oy + y * this.row; }
  tile(px, py) { return { x: (px - this.ox) / this.S, y: (py - this.oy) / this.row }; }

  /* ───────── 快取 ───────── */
  sprite(key, w, h, ax, ay, fn, q = 1.12) {
    let s = this.sprites.get(key); if (s) return s;
    const k = this.u * this.dpr * q, c = canvas(w * k, h * k), g = c.getContext('2d'); g.scale(k, k); g.translate(ax, ay); fn(g);
    s = { c, w: c.width / k, h: c.height / k, ax, ay }; this.sprites.set(key, s); return s;
  }
  foeSprite(type, mood, guard) {
    const boss = NM.FOES[type].boss;
    return boss ? this.sprite(`y:${type}${mood}`, 140, 124, 70, 114, g => { g.scale(1.14, 1.14); A.Y[type](g, mood); }) : this.sprite(`y:${type}${mood}${guard ? 1 : 0}`, 92, 86, 46, 78, g => A.Y[type](g, mood, { guard: guard ? 1 : 0 }), 1.25);
  }
  stallSprite(type, lv, spec, skin = this.skin) { return this.sprite(`s:${type}${lv}${spec}${skin}`, 104, 138, 52, 128, g => A.stall(g, type, lv, spec, skin)); }
  icon(name, off) { return this.sprite(`i:${name}${off ? 1 : 0}`, 44, 44, 22, 22, g => A.I[name](g, off), 1); }
  decorSprite(name, v) { return this.sprite(`d:${name}${v}`, 100, 92, 50, 82, g => A.D[name](g, v)); }
  propSprite(k, on, step) { return this.sprite(`pr:${k}${on ? 1 : 0}${step}`, 104, 126, 52, 114, g => A.PR[k](g, on, step)); }
  /* 機關下面的小牌子：價錢、剩幾隻、還要休息多久 */
  tag(str, on, icon) {
    const s = Math.max(10, Math.round(this.S * .235)), key = `tag${str}${on ? 1 : 0}${icon || ''}${s}`; let q = this.sprites.get(key); if (q) return q; const l = this.label(str, s, on ? '#fff' : '#d3c7da'), d = this.dpr, ic = icon ? s * 1.35 : 0, w = l.w + ic + s * .5, h = s * 1.55, c = canvas((w + 4) * d, (h + 4) * d), g = c.getContext('2d'); g.scale(d, d); g.translate(2, 2);
    g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, h, h / 2) : g.rect(0, 0, w, h); g.fillStyle = on ? 'rgba(43,26,46,.94)' : 'rgba(43,26,46,.8)'; g.fill(); g.lineWidth = Math.max(1.6, s * .15); g.strokeStyle = on ? SUN : '#8d7f98'; g.stroke();
    if (icon) { const i = this.icon(icon); g.globalAlpha = on ? 1 : .6; g.drawImage(i.c, s * .22, (h - ic) / 2, ic, ic); g.globalAlpha = 1; } g.drawImage(l.c, ic + s * .25, (h - l.h) / 2 + s * .03, l.w, l.h);
    q = { c, w: c.width / d, h: c.height / d }; this.sprites.set(key, q); return q;
  }
  label(str, size, fill, line = INK) {
    const key = `${str}|${size}|${fill}|${line}`; let s = this.labels.get(key); if (s) { return s; }
    if (this.labels.size > 260) this.labels.clear();
    const px = size * this.dpr, m = this.g; m.save(); m.font = `900 ${px}px ${A.SIGNFONT}`; const w = m.measureText(str).width + px * .5; m.restore();
    const c = canvas(w, px * 1.5), g = c.getContext('2d'); g.font = `900 ${px}px ${A.SIGNFONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = px * .26; g.strokeStyle = line; g.strokeText(str, c.width / 2, c.height / 2); g.fillStyle = fill; g.fillText(str, c.width / 2, c.height / 2);
    s = { c, w: c.width / this.dpr, h: c.height / this.dpr }; this.labels.set(key, s); return s;
  }
  warm() {
    const g = this.game; if (!g || this.S < 2) return; const types = new Set();
    for (let i = 1; i <= Math.min(g.total, 14); i++) for (const u of g.waveSpec(i) || []) types.add(u.type);
    for (const t of types) for (const m of [0, 1, 2]) this.foeSprite(t, m, 1);
    for (const t of g.loadout) this.stallSprite(t, 1, -1); for (const t of types) this.token(t); for (const p of g.props) for (const on of [false, true]) this.propSprite(p.k, on, 0);
  }

  /* ───────── 佈景 ───────── */
  makeDecor() {
    const st = this.game.stage, r = new NM.RNG([...st.id].reduce((a, c) => a * 33 + c.charCodeAt(0), 5381)), w = this.world, out = [];
    let at = [0, 0, 0]; const add = (name, x, y, s = 1, v = 0) => out.push({ name, x, y, s, v, at, flip: r.chance(.5) && !(HOUSE[name] || /boat|net|vend/.test(name)) ? -1 : 1 });
    st.map.forEach((row, y) => {
      for (let x = 0; x < 8; x++) {
        const c = row[x]; at = [x, x, y];
        if (c === 'T') add(r.pick(w.trees), x + .5 + r.range(-.06, .06), y + .9, r.range(.96, 1.12));
        else if (c === 'h' && row[x - 1] !== 'h') { const n = row[x + 1] === 'h' ? 2 : 1; at = [x, x + n - 1, y]; add(w.house, x + n / 2, y + .97, n === 2 ? 1.62 : 1, r.int(3)); }
        else if (c === 'W') { if (row[x + 1] === 'W' && row[x - 1] !== 'W' && r.chance(.6)) at = [x, x + 1, y], add('boat', x + 1, y + .74, 1.1); else if (r.chance(.24)) add('buoy', x + .5, y + .7, .9); }
        else if (c === '.' && r.chance(.62)) { const b = r.pick(w.bits); add(b, x + .5 + r.range(-.1, .1), y + (/lamp/.test(b) ? .84 : .74), /lamp/.test(b) ? .96 : .82, 0); }
      }
    });
    this.decor = out.sort((a, b) => a.y - b.y); for (const [c, q] of this.game.extraPlots) this.clearTile(c, q); for (const P of this.game.pools) this.clearTile(P.c, P.r);
  }
  clearTile(c, r) { this.decor = this.decor.filter(d => !(d.at[2] === r && c >= d.at[0] && c <= d.at[1])); this.lightKey = ''; }
  roadPath(extend = 0) {
    const p = new Path2D(), g = this.game;
    for (const id in g.edges) {
      const e = g.edges[id]; let sx = e.xs[0], sy = e.ys[0];
      if (extend && g.spawns.includes(e)) { const dx = e.xs[4] - sx, dy = e.ys[4] - sy, l = Math.hypot(dx, dy); sx -= dx / l * extend; sy -= dy / l * extend; }
      p.moveTo(sx, sy); for (let i = 0; i < e.n; i += 2) p.lineTo(e.xs[i], e.ys[i]); p.lineTo(e.xs[e.n - 1], e.ys[e.n - 1]);
    }
    return p;
  }
  paint() {
    const { S, dpr, W, H, ox, oy, game, world: w } = this, st = game.stage, k = S * dpr;
    const c = this.bg = canvas(W * dpr, H * dpr), g = c.getContext('2d'), tf = q => q.setTransform(k, 0, 0, this.row * dpr, ox * dpr, oy * dpr);
    const x0 = -ox / S, y0 = -oy / this.row, x1 = (W - ox) / S, y1 = (H - oy) / this.row, r = new NM.RNG(77 + st.world * 13 + st.map.join('').length);
    tf(g); g.fillStyle = w.ground; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.lineCap = g.lineJoin = 'round';
    this.paintGround(g, r, st.world, x0, y0, x1, y1); this.paintWater(g, st);
    /* 道路：影子 → 深邊 → 路緣 → 路面 → 鋪面紋理 */
    const road = this.roadPath(12), line = (color, width, dy = 0) => { g.save(); g.translate(0, dy); g.lineWidth = width; g.strokeStyle = color; g.stroke(road); g.restore(); };
    line('rgba(20,10,30,.28)', .98, .08); line(w.edge, .94); line(w.curb, .84); line(w.road, .74, -.03);
    const c2 = canvas(c.width, c.height), q = c2.getContext('2d'); tf(q); q.lineCap = q.lineJoin = 'round'; q.save(); q.translate(0, -.03); q.lineWidth = .74; q.strokeStyle = '#000'; q.stroke(road); q.restore();
    q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgba(0,0,0,0)'; const c3 = canvas(c.width, c.height), p = c3.getContext('2d'); tf(p); p.lineCap = 'round'; this.paintPaving(p, r, st.world, x0, y0, x1, y1);
    q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(c3, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c2, 0, 0); tf(g);
    this.paintRails(g, st);
    /* 供桌前的紅地毯 */
    const G = game.goal; g.save(); g.translate(G.x, G.y); g.fillStyle = 'rgba(200,40,32,.78)'; g.beginPath(); g.ellipse(0, .16, .62, .3, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,210,90,.9)'; g.lineWidth = .04; g.beginPath(); g.ellipse(0, .16, .54, .235, 0, 0, TAU); g.stroke(); g.restore();
    for (const pl of game.plots) this.paintPlot(g, pl);
    /* 有這一關的地面圖就蓋上去。圖只有棋盤大小，外面用同樣的明暗接下去 */
    const pic = this.plain ? null : NM.Pics.map(st.id); if (pic) { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${pic.edge.map(v => Math.min(255, Math.round(v * 255)))})`; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high'; g.drawImage(pic.c, 0, 0, 8, 10); for (const pl of game.plots) if (pl.extra) this.paintPlot(g, pl); }
    const tr = st.track, onRail = (x, y) => tr && (tr[0][0] === tr[1][0] ? x === tr[0][0] : y === tr[0][1]);
    /* 棋盤外圍的樹和房子，直接畫死在地面上。緊貼棋盤的那一圈，圖裡已經露出一角，所以位置照圖的 */
    const outer = pic ? pic.ring.slice() : []; for (let y = Math.floor(y0); y <= y1 + 1; y++) for (let x = Math.floor(x0) - 1; x <= x1; x++) {
      if (x >= 0 && x < 8 && y >= 0 && y < 10) continue; if (x >= 0 && x < 8 && y > -2 && y < 0) continue; if (onRail(x, y)) continue; if (pic && x >= -1 && x < 9 && y >= 0 && y < 12) continue;
      if (game.spawns.some(e => Math.abs(e.ys[0] - (y + .5)) < .9 && (e.xs[0] < 0 ? x < 0 : e.xs[0] > 8 && x > 7)) || game.spawns.some(e => Math.abs(e.xs[0] - (x + .5)) < .9 && (e.ys[0] < 0 && y < 0 || e.ys[0] >= 10 && y >= 10))) continue;
      const row = st.map[clamp(y, 0, 9)], edge = row[x < 0 ? 0 : 7]; if (edge === 'W' && (x < 0 || x > 7)) { if (r.chance(.12)) outer.push(['boat', x + .5, y + .7, 1.1, 0]); continue; }
      const v = r.next(); if (v < .4) outer.push([r.pick(w.trees), x + .5 + r.range(-.2, .2), y + .9, r.range(1, 1.25), 0]); else if (v < .5) { const k = r.int(3), full = w.solo && outer.some(o => o[0] === w.house && Math.abs(o[1] - x - .5) < 3 && Math.abs(o[2] - y - .95) < 3); outer.push(full ? [w.trees[0], x + .5, y + .9, 1.1, 0] : [w.house, x + .5, y + .95, 1.5, k]); } /* solo：車站、大樓不要疊成一排 */ else if (v < .66) outer.push([r.pick(w.bits), x + .5, y + .8, .9, 0]);
    }
    outer.sort((a, b) => a[2] - b[2]); for (const [n, x, y, s, v] of outer) { g.save(); g.translate(x, y); g.scale(s / 64, s / 64); A.D[n](g, v); g.restore(); }
    this.lightKey = '';
  }
  paintGround(g, r, world, x0, y0, x1, y1) {
    const w = this.world, area = (x1 - x0) * (y1 - y0), at = () => [r.range(x0, x1), r.range(y0, y1)];
    for (let i = 0; i < area * .22; i++) { const [x, y] = at(); g.fillStyle = r.chance(.6) ? w.shade : w.light; g.globalAlpha = world === 2 ? .5 : .55; g.beginPath(); g.ellipse(x, y, r.range(.5, 1.5), r.range(.3, .8), r.range(-.3, .3), 0, TAU); g.fill(); } g.globalAlpha = 1;
    if (world === 0) { g.strokeStyle = 'rgba(12,60,52,.20)'; g.lineWidth = .03; g.beginPath(); for (let x = Math.ceil(x0); x <= x1; x++) { g.moveTo(x, y0); g.lineTo(x, y1); } for (let y = Math.ceil(y0); y <= y1; y++) { g.moveTo(x0, y); g.lineTo(x1, y); } g.stroke(); }
    if (world === 1) { g.strokeStyle = 'rgba(18,58,76,.20)'; g.lineWidth = .03; g.beginPath(); for (let y = Math.ceil(y0); y <= y1; y++) for (let x = Math.floor(x0 / 2) * 2 + (y & 1); x <= x1; x += 2) { g.moveTo(x, y); g.lineTo(x + 2, y); g.moveTo(x, y); g.lineTo(x, y + 1); } g.stroke(); }
    if (world === 2) { g.strokeStyle = 'rgba(60,28,40,.24)'; g.lineWidth = .045; for (let y = Math.floor(y0 / .8) * .8; y < y1; y += .8) { g.beginPath(); for (let x = x0; x <= x1; x += .3) g.lineTo(x, y + Math.sin(x * .9 + y) * .16); g.stroke(); } }
    if (world === 6) { /* 大塊石板，縫裡冒一點蒸氣 */ g.strokeStyle = 'rgba(18,34,46,.30)'; g.lineWidth = .035; g.beginPath(); for (let y = Math.floor(y0 / 1.2) * 1.2, n = 0; y <= y1; y += 1.2, n++) { g.moveTo(x0, y); g.lineTo(x1, y); for (let x = Math.floor(x0 / 1.8) * 1.8 + (n & 1) * .9; x <= x1; x += 1.8) { const j = r.range(-.18, .18); g.moveTo(x + j, y); g.lineTo(x + j * .4, y + 1.2); } } g.stroke(); for (let i = 0; i < area * .12; i++) { const [x, y] = at(); g.fillStyle = 'rgba(225,245,250,.10)'; g.beginPath(); g.ellipse(x, y, r.range(.3, .8), r.range(.12, .26), 0, 0, TAU); g.fill(); } }
    if (world === 5) { g.strokeStyle = 'rgba(16,22,50,.30)'; g.lineWidth = .035; g.beginPath(); for (let y = Math.ceil(y0 * 2) / 2; y <= y1; y += .5) { g.moveTo(x0, y); g.lineTo(x1, y); for (let x = Math.floor(x0) + (y * 2 & 1) * .5; x <= x1; x++) { g.moveTo(x, y); g.lineTo(x, y + .5); } } g.stroke(); for (let i = 0; i < area * .14; i++) { const [x, y] = at(), c = r.pick(['255,95,154', '63,214,232', '255,181,46']); g.fillStyle = `rgba(${c},.13)`; g.beginPath(); g.ellipse(x, y, r.range(.25, .6), r.range(.1, .2), 0, 0, TAU); g.fill(); } return; }
    if (world === 4) for (let i = 0; i < area * .3; i++) { const [x, y] = at(); g.fillStyle = r.pick(['rgba(255,240,170,.75)', 'rgba(255,190,150,.7)', 'rgba(230,225,215,.5)']); g.beginPath(); g.arc(x, y, r.range(.025, .05), 0, TAU); g.fill(); }
    if (world === 3) { for (let i = 0; i < area * .3; i++) { const [x, y] = at(), a = r.range(0, 3); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = r.chance(.5) ? 'rgba(236,190,90,.55)' : 'rgba(220,208,226,.32)'; g.fillRect(-.07, -.05, .14, .1); g.restore(); } g.strokeStyle = 'rgba(150,240,225,.10)'; g.lineWidth = .06; for (let i = 0; i < area * .06; i++) { const [x, y] = at(); g.beginPath(); g.arc(x, y, r.range(.3, .7), 0, 4.4); g.stroke(); } }
    else for (let i = 0; i < area * .8; i++) { const [x, y] = at(); g.strokeStyle = world === 2 ? 'rgba(150,165,95,.55)' : 'rgba(170,230,200,.26)'; g.lineWidth = .035; g.beginPath(); g.moveTo(x - .07, y - .09); g.lineTo(x, y); g.lineTo(x + .07, y - .11); g.stroke(); }
  }
  paintWater(g, st) {
    const p = new Path2D(); let any = false, m = st.map;
    m.forEach((row, y) => { for (let x = 0; x < 8; x++) if (row[x] === 'W') { any = true; const a = x === 0 ? -14 : x, b = x === 7 ? 22 : x + 1, t = y === 0 ? -10 : y, d = y === 9 ? 20 : y + 1; p.rect(a, t, b - a, d - t); } });
    if (!any) return; g.lineJoin = 'round'; const lay = (c, w) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.stroke(p); g.fill(p); };
    lay('#1d4d60', .3); lay('#d8efe9', .2); lay('#1f648c', .1); g.save(); g.clip(p); g.strokeStyle = 'rgba(150,220,240,.32)'; g.lineWidth = .05; const r = new NM.RNG(5);
    for (let i = 0; i < 150; i++) { const x = r.range(-6, 14), y = r.range(-2, 12); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + .16, y - .1, x + .32, y); g.quadraticCurveTo(x + .48, y + .1, x + .64, y); g.stroke(); } g.restore();
  }
  paintPaving(g, r, world, x0, y0, x1, y1) {
    const w = this.world; g.strokeStyle = w.pave; g.lineWidth = .028;
    if (world === 0) { g.beginPath(); for (let n = Math.floor(y0 / .22), y; (y = n * .22) < y1; n++) { g.moveTo(x0, y); g.lineTo(x1, y); for (let x = Math.floor(x0 / .44) * .44 + (n & 1) * .22; x < x1; x += .44) { g.moveTo(x, y); g.lineTo(x, y + .22); } } g.stroke(); for (let i = 0; i < 260; i++) { g.fillStyle = r.chance(.5) ? 'rgba(214,150,92,.32)' : 'rgba(255,240,205,.42)'; const q = Math.floor(r.range(y0, y1) / .22), y = q * .22; g.fillRect(Math.floor(r.range(x0, x1) / .44) * .44 + (q & 1) * .22, y, .44, .22); } return; }
    if (world === 5) { /* 柏油路：中間虛線，紅綠燈旁邊畫斑馬線 */
      for (const id in this.game.edges) { const e = this.game.edges[id], o = {}; for (let d = this.game.spawns.includes(e) ? -8 : 0; d < e.len; d += .5) { NM.edgeAt(e, Math.max(0, d), o); if (d < 0) { o.x += o.dx * d; o.y += o.dy * d; } g.lineWidth = .05; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x + o.dx * .24, o.y + o.dy * .24); g.stroke(); } }
      const L = this.game.props.find(p => p.k === 'light'), Z = []; if (L) for (const id in this.game.edges) { const e = this.game.edges[id], o = {}; let b = null, bd = 1.3; for (let i = 0; i < e.n; i += 3) { const d = Math.hypot(e.xs[i] - L.x, e.ys[i] - L.y); if (d < bd) { bd = d; b = i; } } if (b === null) continue; NM.edgeAt(e, b / (e.n - 1) * e.len, o); if (Z.some(q => Math.hypot(q[0] - o.x, q[1] - o.y) < .8)) continue; Z.push([o.x, o.y]); /* 兩條路在這裡相接時，斑馬線只畫一次 */ g.lineWidth = .085; g.lineCap = 'butt'; g.strokeStyle = 'rgba(255,255,255,.8)'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(o.x + o.nx * i * .155 - o.dx * .3, o.y + o.ny * i * .155 - o.dy * .3); g.lineTo(o.x + o.nx * i * .155 + o.dx * .3, o.y + o.ny * i * .155 + o.dy * .3); g.stroke(); } }
      return;
    }
    for (const id in this.game.edges) {
      const e = this.game.edges[id], o = {}, step = world === 1 ? .2 : .32, from = this.game.spawns.includes(e) ? -8 : 0;
      for (let d = from; d < e.len; d += step) {
        NM.edgeAt(e, Math.max(0, d), o); if (d < 0) { o.x += o.dx * d; o.y += o.dy * d; }
        if (world === 1) { g.beginPath(); g.moveTo(o.x + o.nx * .4, o.y + o.ny * .4); g.lineTo(o.x - o.nx * .4, o.y - o.ny * .4); g.stroke(); if (r.chance(.3)) { g.save(); g.globalAlpha = .3; g.lineWidth = step * .8; g.strokeStyle = r.chance(.5) ? '#f4c78e' : '#b87843'; g.beginPath(); g.moveTo(o.x + o.nx * .4 + o.dx * step / 2, o.y + o.ny * .4 + o.dy * step / 2); g.lineTo(o.x - o.nx * .4 + o.dx * step / 2, o.y - o.ny * .4 + o.dy * step / 2); g.stroke(); g.restore(); } }
        else for (const s of [-.24, 0, .24]) { const j = r.range(-.05, .05), x = o.x + o.nx * s + o.dx * (j + (s ? 0 : .16)), y = o.y + o.ny * s + o.dy * (j + (s ? 0 : .16)); g.save(); g.translate(x, y); g.rotate(Math.atan2(o.dy, o.dx) + r.range(-.12, .12)); g.beginPath(); g.ellipse(0, 0, r.range(.115, .15), r.range(.09, .115), 0, 0, TAU); g.fillStyle = r.chance(.5) ? 'rgba(255,255,255,.26)' : 'rgba(120,98,100,.16)'; g.fill(); g.stroke(); g.restore(); }
      }
    }
  }
  /* 鐵軌：從畫面這頭鋪到那頭，穿過馬路的地方鋪木板 */
  paintRails(g, st) {
    if (!st.track) return; const [[ax, ay], [bx, by]] = st.track, v = ax === bx, c = (v ? ax : ay) + .5, A0 = -16, B0 = 26, r = new NM.RNG(9), road = u => (v ? (st.map[u] || '')[ax] : (st.map[ay] || '')[u]) === '#'; g.save(); if (v) g.transform(0, 1, 1, 0, 0, 0);
    g.fillStyle = 'rgba(20,12,30,.28)'; g.fillRect(A0, c - .34, B0 - A0, .76); g.fillStyle = '#8f897c'; g.fillRect(A0, c - .35, B0 - A0, .7); for (let i = 0; i < 620; i++) { g.fillStyle = r.pick(['#a8a294', '#777164', '#b9b3a5']); g.beginPath(); g.arc(r.range(A0, B0), c + r.range(-.32, .32), r.range(.02, .045), 0, TAU); g.fill(); }
    for (let u = A0; u < B0; u += .27) { g.fillStyle = '#4a3326'; g.fillRect(u, c - .3, .13, .62); g.fillStyle = '#7a563c'; g.fillRect(u, c - .3, .13, .57); }
    for (let u = 0; u < 10; u++) if (road(u)) { g.fillStyle = '#5a4030'; g.fillRect(u + .06, c - .36, .88, .74); for (let k = 0; k < 4; k++) { g.fillStyle = k & 1 ? '#a57a55' : '#b58a62'; g.fillRect(u + .06, c - .35 + k * .175, .88, .15); } }
    for (const d of [-.18, .18]) { g.fillStyle = '#3a3340'; g.fillRect(A0, c + d - .045, B0 - A0, .1); g.fillStyle = '#d5dae6'; g.fillRect(A0, c + d - .04, B0 - A0, .05); } g.restore();
  }
  paintPlot(g, p) {
    if (p.extra) { /* 加開的攤位：先鋪一塊木板，水上也站得住 */ g.save(); g.translate(p.x, p.y + .02); g.fillStyle = 'rgba(20,12,30,.35)'; g.fillRect(-.47, -.43, .94, .94); for (let i = 0; i < 5; i++) { g.fillStyle = i & 1 ? '#b98a5a' : '#c99a69'; g.fillRect(-.47, -.47 + i * .188, .94, .176); } g.restore(); }
    g.save(); g.translate(p.x, p.y + .02); const a = .42; g.beginPath(); g.roundRect ? g.roundRect(-a, -a, a * 2, a * 2, .12) : g.rect(-a, -a, a * 2, a * 2);
    g.fillStyle = 'rgba(16,14,36,.20)'; g.fill(); g.strokeStyle = 'rgba(20,14,34,.30)'; g.lineWidth = .1; const L = .15, cs = () => { g.beginPath(); for (const [x, y] of [[-a, -a], [a, -a], [a, a], [-a, a]]) { const sx = x < 0 ? 1 : -1, sy = y < 0 ? 1 : -1; g.moveTo(x + sx * L, y); g.lineTo(x, y); g.lineTo(x, y + sy * L); } g.stroke(); };
    g.save(); g.translate(0, .025); cs(); g.restore(); g.strokeStyle = '#fff6e2'; g.lineWidth = .06; cs(); g.strokeStyle = 'rgba(255,246,226,.55)'; g.lineWidth = .05; g.beginPath(); g.moveTo(-.09, 0); g.lineTo(.09, 0); g.moveTo(0, -.09); g.lineTo(0, .09); g.stroke(); g.restore();
  }
  /* 攤位越多，夜市越亮：地面蓋一層暮色，再用攤位燈光挖開 */
  lights() {
    const G = this.game, key = this.W + 'x' + this.H + this.S + G.stalls.map(s => s.plot.c + ',' + s.plot.r + ',' + s.lv).join(';') + G.props.map(p => p.k === 'chef' && p.on ? 1 : 0).join(''); if (key === this.lightKey) return; this.lightKey = key;
    const q = .5, c = this.lit || (this.lit = canvas(1, 1)); c.width = Math.ceil(this.W * q); c.height = Math.ceil(this.H * q); const g = c.getContext('2d'), w = this.world, S = this.S * q, X = x => (this.ox + x * this.S) * q, Y = y => this.py(y) * q;
    g.fillStyle = `rgba(${w.dusk},${w.dim})`; g.fillRect(0, 0, c.width, c.height);
    const hole = (x, y, r, a) => { const d = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * S); d.addColorStop(0, `rgba(0,0,0,${a})`); d.addColorStop(.55, `rgba(0,0,0,${a * .6})`); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(X(x) - r * S, Y(y) - r * S, r * S * 2, r * S * 2); };
    const list = [[G.goal.x, G.goal.y, 2.1, .85, w.glow, .2]]; for (const s of G.stalls) list.push([s.x, s.y + .2, 1.5 + s.lv * .22, .95, w.glow, .22 + s.lv * .03]);
    for (const p of G.props) list.push([p.x, p.y, p.k === 'chef' && p.on ? 2.2 : 1.2, .85, w.glow, p.k === 'chef' && p.on ? .3 : .16]); for (const d of this.decor) if (GLOWS[d.name]) list.push([d.x, d.y - .35, 1.4, .75, '255,158,72', .27]); else if (d.name === 'wisp') list.push([d.x, d.y - .2, 1, .5, '130,255,230', .16]);
    for (const e of G.spawns) list.push([clamp(e.xs[8], .3, 7.7), Math.max(.2, e.ys[8]), 1.5, .6, '130,255,230', .2]);
    g.globalCompositeOperation = 'destination-out'; for (const l of list) hole(l[0], l[1], l[2], l[3]);
    g.globalCompositeOperation = 'source-over'; for (const [x, y, r, , col, a] of list) { const d = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * S); d.addColorStop(0, `rgba(${col},${a})`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(X(x) - r * S, Y(y) - r * S, r * S * 2, r * S * 2); }
  }

  /* ───────── 特效 ───────── */
  burst(x, y, n, o = {}) {
    if (!this.fx) n = Math.ceil(n * .35); const cs = Array.isArray(o.c) ? o.c : [o.c || CREAM];
    for (let i = 0; i < n && this.parts.length < 280; i++) { const a = o.a !== undefined ? o.a + (Math.random() - .5) * (o.fan || 1) : Math.random() * TAU, v = (o.v || 2) * (.4 + Math.random() * .8); this.parts.push({ x: x + (Math.random() - .5) * (o.w || .1), y: y + (Math.random() - .5) * (o.w || .1), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g ?? 5, t: 0, life: (o.life || .5) * (.7 + Math.random() * .6), r: (o.r || .06) * (.6 + Math.random() * .8), c: cs[(Math.random() * cs.length) | 0], k: o.k || 'dot', a: Math.random() * 6, w: (Math.random() - .5) * 12 }); }
  }
  ring(x, y, r, c, o = {}) { this.rings.push({ x, y, r, c, t: 0, life: o.life || .4, w: o.w || .09, fill: o.fill, r0: o.r0 || .15 }); }
  text(str, x, y, o = {}) { if (this.texts.length > 40) this.texts.shift(); const size = Math.round((o.size || .3) * this.S); this.texts.push({ s: this.label(str, Math.max(11, size), o.c || CREAM, o.line), x, y, t: 0, life: o.life || .9, up: o.up ?? .7, pop: o.pop, icon: o.icon, tasteId: o.tasteId }); }
  star(x, y, s, o = {}) { this.bursts.push({ x, y, s, t: 0, life: o.life || .22, a: Math.random() * 6, c: o.c || SUN, c2: o.c2 || '#fff7d0' }); }
  kick(n) { if (this.fx) this.shake = Math.min(9, Math.max(this.shake, n)); }

  on(e) {
    const flc = f => FL[f] ? FL[f].color : CREAM, L = this.lim, T = this.t;
    switch (e.t) {
      case 'spawn': if (e.f.age === 0 && !e.f.child) this.burst(e.f.x, e.f.y, e.boss ? 16 : 3, { c: ['#8ff5dc', '#c9fff2'], v: 1.4, g: -1.5, life: .7, r: .07 }); if (e.boss) this.kick(7); break;
      case 'wave': this.openT = 0; this.leadOut(); break;
      case 'build': e.s._born = T; this.burst(e.s.x, e.s.y + .35, 10, { c: ['#fff4de', '#d9c49a'], v: 2.2, g: 1.5, k: 'puff', r: .11, life: .5 }); this.lightKey = ''; break;
      case 'merge': e.s._pop = T; this.star(e.s.x, e.s.y - .2, 1.5, { life: .34 }); this.burst(e.s.x, e.s.y - .2, 16, { c: [SUN, '#fff', RED], v: 4, k: 'star', r: .1, life: .7 }); this.text(e.s.freeSpec ? '合併！免費升 4 級' : `合併！${e.s.lv} 級`, e.s.x, e.s.y - .9, { c: SUN, size: .34, life: 1.3, pop: 1 }); break;
      case 'upgrade': e.s._pop = T; this.ring(e.s.x, e.s.y + .1, 1, SUN, { life: .45 }); this.burst(e.s.x, e.s.y - .1, 12, { c: [SUN, '#fff'], v: 3.2, k: 'star', r: .09, life: .6 }); this.text(e.s.lv === 4 ? '4 級！' : `${e.s.lv} 級`, e.s.x, e.s.y - .9, { c: SUN, size: .33, life: 1.1, pop: 1 }); break;
      case 'move': for (const s of [e.s, e.o]) if (s) { s._pop = T; this.burst(s.x, s.y + .35, 7, { c: '#e8d8b8', v: 1.8, g: 1, k: 'puff', r: .1, life: .45 }); } break;
      case 'ready': e.s._pop = T; this.ring(e.s.x, e.s.y + .2, .7, CREAM, { life: .3 }); break;
      case 'sell': this.burst(e.x, e.y, 12, { c: [SUN, '#fff0b0'], v: 3, up: 2, r: .09, life: .7 }); this.text('+' + e.n, e.x, e.y - .3, { c: SUN, icon: 'coin' }); break;
      case 'guard': this.burst(e.f.x, e.f.y - .5, e.left ? 3 : 10, { c: ['#ffe27a', '#e2b23c'], k: 'sq', v: 2.4, life: .6 }); if (!e.left) this.text('符掉了！', e.f.x, e.f.y - .9, { size: .26, c: '#ffe27a' }); break;
      case 'pop': this.ring(e.f.x, e.f.y - .2, .7, '#bff0ff', { life: .3 }); this.burst(e.f.x, e.f.y - .2, 8, { c: '#dff8ff', v: 3, life: .4 }); break;
      case 'bite': {
        if (e.quiet) break;
        const f = e.f, c = flc(e.fl), match = e.fl && (f.def.picky ? f.crave : f.love) === e.fl;
        f._fl = e.fl;
        if (L.ok('b' + f.id, T, .07)) this.burst(f.x, f.y - .22, match ? 4 : 2, { c: [c, '#fff4de'], k: match ? 'star' : 'dot', v: 1.8, up: 1, r: match ? .08 : .055, life: .4 });
        if (match && this.fx && !this.plain && L.ok('taste', T, .1)) this.ring(f.x, f.y - (f.boss ? .6 : .28), f.boss ? 1.03 : .64, c, { life: .25, w: .075, r0: .31 });
        if (match && !f.gone && !(f.burp > 0) && L.ok('love' + f.id, T, 1.1) && L.ok('tasteWord', T, .36)) this.text('愛吃！', f.x + (f.x > 4 ? -1 : 1) * (f.boss ? 1.05 : .55), f.y - .75, { size: .28, c, life: .6, up: .4, tasteId: f.id });
        if (e.big && L.ok('big', T, .05)) this.star(f.x, f.y - .2, .7);
        break;
      }
      case 'react': this.onReact(e); break;
      case 'tip': this.text('+' + e.n, e.x, e.y - .5, { c: SUN, size: .27, icon: 'coin' }); break;
      case 'freeze': this.burst(e.f.x, e.f.y - .2, 7, { c: ['#dff8ff', '#8fd3ee'], k: 'shard', v: 2.4, life: .5, r: .09 }); break;
      case 'packed': if (L.ok('box',T,.8)) this.text('快追回供品！', e.f.x, e.f.y-1.25, { c:SUN, life:1.1, size:.32 }); break;
      case 'recovered': this.text('追回來了！', e.f.x, e.f.y-1.4, { c:'#91ffe2', life:1, size:.3 }); break;
      case 'fed': {
        /* 剛好餵飽時，讓愛心取代同一隻妖怪先前的口味提示。 */
        if (e.f) for (let i = this.texts.length - 1; i >= 0; i--) if (this.texts[i].tasteId === e.f.id) this.texts.splice(i, 1);
        this.ghosts.push({ type: e.type, x: e.x, y: e.y, t: 0, loved: e.loved && this.fx && !this.plain && (e.boss || L.ok('heart', T, .18)), life: e.boss ? 2.4 : .95 + Math.random() * .25, boss: e.boss, sw: Math.random() * 6, dir: Math.random() < .5 ? -1 : 1 }); this.burst(e.x, e.y - .2, e.boss ? 40 : 5, { c: e.boss ? [SUN, RED, '#fff', '#3bb79a', '#ff9dbd'] : [SUN, '#fff4de'], k: e.boss ? 'sq' : 'dot', v: e.boss ? 5 : 2, up: 1.5, life: e.boss ? 1.4 : .5, r: e.boss ? .1 : .06 });
        if (e.n) this.text('+' + e.n, e.x + (e.x > 4 ? -.68 : .68), e.y - .32, { c: SUN, size: e.boss ? .46 : .27, icon: 'coin', life: e.boss ? 1.6 : .75 }); if (e.boss) { this.kick(8); this.ring(e.x, e.y, 3.2, SUN, { life: .8, w: .16 }); this.text('嗝～～～', e.x, e.y - 1.5, { size: .6, life: 1.8, pop: 1 }); } else if (!this.plain && !e.loved && (e.type === 'fat' || (e.type !== 'ppr' && L.ok('burp', T, 1.6)))) this.text('嗝～', e.x + .35, e.y - .95, { size: .24, life: .8 }); break;
      }
      case 'combo': this.text('+' + e.coin, e.x, e.y - 1.35, { c: SUN, size: .37, icon: 'coin', life: 1.2, pop: 1 }); break;
      case 'burp': this.ring(e.x, e.y, 1.15, '#a6d43e', { life: .4, fill: 'rgba(150,200,50,.28)', w: .12 }); this.burst(e.x, e.y, 8, { c: ['#a6d43e', '#d6ee8a'], k: 'puff', v: 2, g: -1, r: .13, life: .6 }); break;
      case 'twin': this.text('買一送一', e.s.x, e.s.y - 1, { size: .22, life: .6, c: '#d8c1ff' }); break;
      case 'aura': if (e.s.type === 'stinky') { if (L.ok('st' + e.s.id, T, .55)) this.ring(e.s.x, e.s.y, e.s.st.range, '#9ccc3c', { life: .9, w: .07, fill: 'rgba(156,204,60,.10)' }); } else this.burst(e.s.x, e.s.y - .2, 6, { c: ['#fff', '#cdf1ff'], w: e.s.st.range * 1.8, v: .6, g: 1.4, life: .9, r: .06 }); break;
      case 'fire': e.s._fire = T; break;
      case 'dice': e.s._dice = { d: e.d, t: T, m: e.m }; if (e.m >= 18) { this.text('十八啦！', e.s.x, e.s.y - 1.35, { size: .56, c: SUN, line: RED, life: 1.6, pop: 1 }); this.kick(6); } else this.text('×' + e.m, e.s.x + .42, e.s.y - .95, { size: .3, c: SUN, life: .7, pop: 1 }); break;
      case 'splash': { const c = { boba: '#6b4038', ice: '#bfeaf8', hotpot: '#f0502e', soda: '#6fd3ee', sausage: '#d9503c', egg: '#ffb02e' }[e.type] || CREAM; this.ring(e.x, e.y, e.R, c, { life: .32, w: .1, fill: e.type === 'hotpot' ? 'rgba(240,70,40,.30)' : e.type === 'ice' ? 'rgba(200,240,255,.35)' : null }); this.burst(e.x, e.y, e.big ? 14 : 6, { c: [c, '#fff'], v: e.big ? 4.4 : 3, up: 1.2, life: .45, r: e.big ? .1 : .07 }); if (e.big) { this.star(e.x, e.y, 1.6, { c, c2: '#fff', life: .28 }); this.kick(4); } break; }
      case 'bounce': this.ring(e.x, e.y, .34, '#bff0ff', { life: .18, w: .06 }); break;
      case 'crack': this.ring(e.x, e.y, 1.35, RED, { life: .5, w: .1 });
        if (this.festival && this.fx) { this.burst(e.x, e.y, 24, { c: [RED, SUN, '#fff1ae'], k: 'star', v: 4, life: .68, r: .12 }); this.ring(e.x, e.y, 1.1, SUN, { life: .38, w: .06 }); }
        break;
      case 'bang': this.star(e.x, e.y - .1, 1.25, { c: '#ff8a2e', c2: '#fff3a0', life: .2 }); this.burst(e.x, e.y, 9, { c: [RED, '#ff7b4f', SUN], k: 'sq', v: 5, up: 1.5, life: .8, r: .075 }); this.burst(e.x, e.y, 2, { c: 'rgba(230,220,220,.65)', k: 'puff', v: .7, g: -1.2, r: .2, life: .9 }); this.kick(5); break;
      case 'extra': e.s._pop = T; this.ring(e.s.x, e.s.y, 1.1, '#58c36a', { life: .5, w: .12 }); this.text('加菜！', e.s.x, e.s.y - 1, { size: .36, c: '#b9f5c0', pop: 1, life: 1 }); break;
      case 'level': this.text(`${e.h.def.name} ${e.h.lv} 級`, e.h.x, e.h.y - 1.05, { size: .26, c: '#bfe3ff', life: 1.2, pop: 1 }); this.ring(e.h.x, e.h.y + .1, .7, '#8fc8ff', { life: .5 }); break;
      case 'hmove': this.mark = { x: e.x, y: e.y, t: T }; break;
      case 'skill': this.kick(4); if (e.h.id === 'ama') { this.ring(e.x, e.y, e.R, '#ffd0a0', { life: .6, w: .2, fill: 'rgba(255,220,160,.30)' }); this.burst(e.x, e.y - .3, 26, { c: ['#fff', '#fff4de', RED], v: 7, up: 1, g: 6, life: .8, r: .09 }); this.text('再吃一碗！', e.x, e.y - 1.3, { size: .5, c: '#fff', line: RED, life: 1.3, pop: 1 }); } else this.text(e.h.def.skill + '！', e.x, e.y - 1.3, { size: .46, c: '#fff', line: RED, life: 1.2, pop: 1 }); break;
      case 'slam': this.ring(e.x, e.y + .15, .85, '#fff4de', { life: .25, w: .1 }); this.burst(e.x, e.y + .15, 5, { c: '#e8d8b8', k: 'puff', v: 2, g: 1, r: .09, life: .35 }); break;
      case 'sit': this.text('請坐', e.f.x, e.f.y - .85, { size: .23, life: .7 }); break;
      case 'crave': e.f._crave = T; break;
      case 'hide': this.burst(e.f.x, e.f.y - .3, 5, { c: '#c9d6c0', k: 'puff', v: 1, g: -1, r: .12, life: .5 }); break;
      case 'lured': if (L.ok('lured' + e.f.type, T, .9)) this.text('走這邊！', e.f.x, e.f.y - .85, { icon: e.fl, size: .25, life: .9, up: .35 }); break;
      case 'callGuests':
        if (L.ok('callGuests', T, 1.2)) this.text('攔客 ×' + e.n, e.s.x, e.s.y - 1, {size:.31,c:'#c5ff98',line:'#173528',life:.8,pop:1}); break;
      case 'pushResist':
        if (L.ok('pushResist', T, 4)) this.text(e.f.ring ? '繞圈不退' : '推退減弱',e.f.x,e.f.y-.93,{size:.26,c:'#ffe690',life:.8}); break;
      case 'chipIce':
        this.burst(e.f.x,e.f.y-.45,5,{c:['#c0f4ff','#fff'],k:'sq',life:.35,v:2.1});
        if(L.ok('chipIce', T, 1.5)) this.text('破冰 +25%',e.f.x,e.f.y-.9,{size:.29,c:'#b7f4ff',line:'#12375c',life:.75,pop:1}); break;
      case 'shield': this.ring(e.f.x, e.f.y - .2, 1.8, '#ffc6d6', { life: .55, w: .08, fill: 'rgba(255,190,210,.14)' }); break;
      case 'leap': this.burst(e.f.x, e.f.y + .1, 7, { c: ['#a7e8f5', '#fff'], v: 2.6, up: 1.5, life: .5 }); break;
      case 'wind': e.f._wind = T; break;
      case 'roar': this.kick(8); for (let i = 0; i < 3; i++) this.ring(e.f.x, e.f.y - .5, e.R * (.6 + i * .2), '#ffb0a0', { life: .5 + i * .14, w: .13 }); this.text('吼——！', e.f.x, e.f.y - 1.75, { size: .6, c: '#ffe0a0', line: '#8e1f1a', life: 1.2, pop: 1 }); break;
      case 'charge': this.kick(6); this.text('暴衝！', e.f.x, e.f.y - 1.8, { size: .5, c: '#fff', line: '#8e1f1a', pop: 1, life: 1 }); this.burst(e.f.x, e.f.y + .1, 14, { c: '#e8d8b8', k: 'puff', v: 3, g: 0, r: .16, life: .6 }); break;
      case 'devour': for (const f of e.list) this.ghosts.push({ type: f.type, x: f.x, y: f.y, t: 0, life: .45, eat: e.f, belly: 1 - f.hp / f.max }); this.text(e.list.length ? '一口吞！' : '吃了個空氣', e.f.x, e.f.y - 1.9, { size: .5, c: '#d8ffe9', line: '#123f3b', pop: 1, life: 1.1 }); this.kick(6); break;
      case 'hiccup': this.kick(4); this.ring(e.f.x, e.f.y - .4, 1.5, '#8ff5dc', { life: .5, w: .14, fill: 'rgba(143,245,220,.16)' }); this.burst(e.f.x, e.f.y - .8, 10, { c: ['#8ff5dc', '#fff'], v: 2.6, up: 1.5, life: .6, r: .09 }); this.text('打嗝，停住了！', e.f.x, e.f.y - 1.75, { size: .42, c: '#d8ffe9', line: '#123f3b', life: 1.6, pop: 1 }); break;
      case 'back': this.hop(e.f, e.x, e.y); break;
      case 'item': this.onItem(e); break;
      case 'prop': { const p = e.p; p._pop = T; this.kick(p.k === 'chef' ? 6 : 3); this.ring(p.x, p.y, p.k === 'pen' ? p.def.r : 1.1, p.k === 'light' ? '#ff5a4a' : p.k === 'fan' ? '#d8f6ff' : SUN, { life: .55, w: .13 }); this.text({ chef: '開桌！', pen: '愛心筆，買一支嘛～', train: '火車要來了！', light: '紅燈，全部停！', fan: '霧吹散了！' }[p.k], p.x, p.y - 1.2, { size: p.k === 'pen' ? .3 : .42, c: SUN, line: RED, life: 1.5, pop: 1, up: this.plain ? .15 : .7 }); if (p.k === 'chef') this.burst(p.x, p.y - .3, 18, { c: ['#ffcf4a', '#ff8a2e', '#fff'], v: 3.6, up: 1.5, life: .8, r: .09 }); break; }
      case 'steam': this.kick(5); for (let i = 0; i < 3; i++) this.ring(e.f.x, e.f.y - .3, 1.8 + i * 1.6, '#eefcff', { life: .7 + i * .16, w: .2 }); this.burst(e.f.x, e.f.y - .5, 22, { c: ['#fff', '#dff6fb'], k: 'puff', v: 4.2, g: -.4, r: .3, life: 1.1 }); this.text(e.blown ? '熱氣被吹散了！' : '噴熱氣！開風扇！', clamp(e.f.x, 2, 6), e.f.y - 1.8, { size: e.blown ? .42 : .5, c: e.blown ? '#c9ffd2' : '#fff', line: e.blown ? '#1d5a3a' : '#8e1f1a', life: 1.6, pop: 1 }); break;
      case 'soak': this.burst(e.f.x, e.f.y, 8, { c: ['#8ff0e6', '#fff'], v: 2.2, up: 1.6, life: .5 }); if (L.ok('soak', T, .7)) this.text('泡湯～', e.f.x, e.f.y - .95, { size: .26, c: '#c9fff2', life: .9 }); break;
      case 'soaked': if (L.ok('soaked', T, .7)) this.text('又餓了！', e.f.x, e.f.y - .95, { size: .25, c: '#ffd98a', life: .8 }); break;
      case 'feast': e.p._pop = T; this.kick(4); this.ring(e.p.x, e.p.y, 6, '#ffcf4a', { life: .7, w: .16 }); this.text(`上菜！全場飽 ${Math.round(e.p.def.pct * 100)}%`, e.p.x, e.p.y - 1.25, { size: .34, c: SUN, line: RED, life: 1.3, pop: 1, up: this.plain ? .15 : .7 }); e.list.slice(0, 24).forEach(f => this.star(f.x, f.y - .2, .8, { life: .3 })); break;
      case 'stuck': e.f._stuck = e.p ? 'pen' : 'candy'; this.burst(e.f.x, e.f.y - (e.p ? .7 : .05), 5, { c: e.p ? ['#ff5a6f', '#ffc6d6'] : ['#ffb84a', '#d97a14'], v: 1.6, up: 1, life: .5, r: .07 }); if (L.ok('stuck' + e.f._stuck, T, .8)) this.text(e.p ? '買一支嘛～' : '黏住了！', e.f.x, e.f.y - .95, { size: .25, life: .9, c: e.p ? '#ffc6d6' : '#ffd98a' }); break;
      case 'board': if (!e.p._n) this.kick(6); e.p._n = (e.p._n | 0) + e.list.length; break;
      case 'steal': this.text('−' + e.n, e.f.x, e.f.y - .85, { size: .26, c: '#ffb0a0', icon: 'coin', life: .8 }); break;
      case 'wipe': this.burst(e.f.x, e.f.y - .35, 4, { c: ['#fff7c0', '#fff'], k: 'star', v: 1.2, g: 0, life: .5, r: .07 }); if (L.ok('wipe', T, 1.2)) this.text('掃掉了', e.f.x, e.f.y - .9, { size: .23, c: '#fff7c0', life: .7 }); break;
      case 'shed': this.burst(e.f.x, e.f.y - .4, 14, { c: ['#eaf3e4', '#58b36c'], k: 'puff', v: 2.4, g: 0, r: .14, life: .6 }); this.text('脫皮！', e.f.x, e.f.y - 1.8, { size: .5, c: '#eaf3e4', line: '#235a34', life: 1.1, pop: 1 }); break;
      case 'poof': this.burst(e.f.x, e.f.y - .25, 8, { c: ['#eaf3e4', '#cfd8c8'], k: 'puff', v: 1.6, g: -.6, r: .12, life: .5 }); break;
      case 'quake': this.kick(9); for (let i = 0; i < 3; i++) this.ring(e.f.x, e.f.y, 1.6 + i * 1.5, '#ffb03c', { life: .6 + i * .15, w: .16 }); this.burst(e.f.x, e.f.y + .1, 20, { c: ['#b98a5a', '#8a5a3a'], k: 'sq', v: 4.4, up: 2.5, life: .9, r: .1 }); this.text('地牛翻身！', e.f.x, e.f.y - 1.8, { size: .56, c: '#ffe0a0', line: '#5f3a22', life: 1.4, pop: 1 }); for (const s of e.list) { s._pop = T; s._lean = Math.random() < .5 ? -1 : 1; this.burst(s.x, s.y + .35, 6, { c: '#d9c49a', k: 'puff', v: 1.8, g: 0, r: .11, life: .5 }); } break;
      case 'fix': e.s._pop = T; this.star(e.s.x, e.s.y - .2, 1.1, { life: .26 }); this.text('扶正了！', e.s.x, e.s.y - 1, { size: .28, c: '#b9f5c0', life: .8, pop: 1 }); break;
      case 'leak': if (e.again) { this.hop(e.f, e.x, e.y); this.text('再來一盤！', e.x, e.y - 1.7, { size: .5, c: '#ffe0a0', line: '#8e1f1a', life: 1.6, pop: 1 }); } this.hitT = 0; this.flash = 1; this.kick(e.n > 2 ? 9 : 5); this.burst(e.x, e.y - .5, 6 + e.n * 2, { c: ['#ffd9d9', '#ff9aa8'], v: 3.6, up: 2.5, life: .8, r: .13 }); this.text('−' + e.n, e.x, e.y - 1, { size: .5, c: '#ff9aa8', icon: 'peach', pop: 1, life: 1.2 }); break;
      case 'early': this.text(`提早開始 +${e.n}`, 4, 4.4, { size: .34, c: SUN, life: 1 }); break;
    }
  }
  /* 被送回去：從原地拋物線飛到新的位置 */
  hop(f, x, y) { if (Math.hypot(f.x - x, f.y - y) < .4) return; f._hop = this.t + .6; this.hops.push({ f, type: f.type, x, y, x1: f.x, y1: f.y, t: 0, life: .6 }); if (this.hops.length > 40) this.hops.shift(); this.burst(x, y - .1, 4, { c: '#fff4de', k: 'puff', v: 1.6, g: 0, r: .1, life: .4 }); }
  onItem(e) {
    const T = this.t, { x, y } = e; switch (e.id) {
      case 'ticket': this.kick(5); this.ring(x, y, NM.ITEMS.ticket.r, SUN, { life: .55, w: .16, fill: 'rgba(255,220,120,.25)' }); this.text(`送回 ${e.n} 隻，再吃一次！`, clamp(x, 2, 6), y - 1.1, { size: .4, c: SUN, line: RED, life: 1.5, pop: 1 }); break;
      case 'candy': this.burst(x, y, 12, { c: ['#ffb84a', '#d97a14', '#ffe0a0'], v: 2.6, up: 1.4, life: .6, r: .09 }); this.ring(x, y, .9, '#ffb84a', { life: .4 }); break;
      case 'ring': this.kick(5); this.star(x, y, 2, { life: .34 }); this.burst(x, y, 16, { c: ['#e8d8b8', '#cdbb95'], k: 'puff', v: 3, g: 0, r: .14, life: .6 }); this.text('圓環蓋好了！', clamp(x, 1.6, 6.4), y - .95, { size: .36, c: SUN, life: 1.4, pop: 1 }); this.wayT = 0; break;
      case 'stand': { const c = Math.floor(x), r = Math.floor(y), p = this.game.plotAt[c + ',' + r]; this.clearTile(c, r); if (p && this.bg) { const g = this.bg.getContext('2d'), k = this.S * this.dpr; g.setTransform(k, 0, 0, this.row * this.dpr, this.ox * this.dpr, this.oy * this.dpr); this.paintPlot(g, p); } this.star(x, y, 1.4, { life: .3 }); this.burst(x, y, 12, { c: ['#c99a69', '#fff4de'], k: 'puff', v: 2.4, g: 0, r: .12, life: .5 }); this.text('多一格！', x, y - .8, { size: .34, c: '#b9f5c0', life: 1.3, pop: 1 }); break; }
      case 'lucky': this.star(4, 4.6, 2.4, { life: .4 }); this.burst(4, 4.6, 26, { c: [SUN, RED, '#fff0b0'], k: 'sq', v: 4.6, up: 2, life: 1, r: .1 }); this.text('+' + NM.ITEMS.lucky.coins, 4, 4, { size: .62, c: SUN, line: RED, icon: 'coin', life: 1.6, pop: 1 }); break;
    }
  }
  onReact(e) {
    const T = this.t, R = NM.REACTIONS[e.key], sec = e.sk && !this.plain && NM.SECRETS[e.sk], [a, b] = e.key.split('+'), ca = FL[a].color, cb = FL[b].color;
    this.ring(e.x, e.y - .1, e.key === 'salty+spicy' || e.key === 'spicy+sweet' ? 1.2 : .8, ca, { life: .34, w: .12 }); this.ring(e.x, e.y - .1, .55, cb, { life: .3, w: .1 }); this.burst(e.x, e.y - .2, sec ? 14 : 7, { c: [ca, cb, '#fff'], v: sec ? 4.6 : 3.2, up: 1, life: .55, r: .085, k: sec ? 'star' : 'dot' });
    if (sec) { this.star(e.x, e.y - .2, 1.35, { c: SUN, life: .3 }); if (this.lim.ok('rx' + e.sk, T, .5)) this.text(sec.name + '！', e.x, e.y - 1, { size: .36, c: SUN, line: '#8e1f1a', life: 1.15, pop: 1 }); } else if (this.lim.ok('rx' + e.key, T, .5)) this.text(R.fx + '！', e.x, e.y - .9, { size: this.plain ? .34 : .27, c: '#fff', line: FL[b].dark, life: .85, pop: 1 });
  }

  /* ───────── 每一格 ───────── */
  blit(s, x, y, sx = 1, sy = 1, rot = 0, a = 1) {
    const g = this.g, k = this.dpr * this.u, c = Math.cos(rot) * k, n = Math.sin(rot) * k; g.setTransform(c * sx, n * sx, -n * sy, c * sy, (x + this.sx) * this.dpr, (y + this.sy) * this.dpr);
    if (a < 1) { g.globalAlpha = a; g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); g.globalAlpha = 1; } else g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h);
  }
  base() { this.g.setTransform(this.dpr, 0, 0, this.dpr, this.sx * this.dpr, this.sy * this.dpr); }
  put(s, x, y, k = 1, a = 1) { const g = this.g; if (a < 1) g.globalAlpha = Math.max(0, a); g.drawImage(s.c, x - s.w * k / 2, y - s.h * k / 2, s.w * k, s.h * k); if (a < 1) g.globalAlpha = 1; }
  shadow(x, y, r, a = .26) { const g = this.g; g.fillStyle = `rgba(20,14,34,${a})`; g.beginPath(); g.ellipse(x, y, r, r * .36, 0, 0, TAU); g.fill(); }

  draw(dt, ui = {}) {
    const g = this.g, G = this.game, S = this.S; if (!G || !this.bg) return; this.t += dt; const t = this.t;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 26); this.sx = (Math.random() - .5) * this.shake; this.sy = (Math.random() - .5) * this.shake; } else this.sx = this.sy = 0;
    this.lights(); g.setTransform(1, 0, 0, 1, this.sx * this.dpr, this.sy * this.dpr); if (this.shake) { g.fillStyle = this.world.ground; g.fillRect(-20, -20, this.cv.width + 40, this.cv.height + 40); } g.drawImage(this.bg, 0, 0); g.drawImage(this.lit, 0, 0, this.cv.width, this.cv.height); this.base();
    if (G.stage.world === 1) this.ripples(t);
    this.drawWays(dt, t, ui); this.drawRings(t); this.drawZones(t); this.drawPlots(t, ui); this.drawMark(t);
    /* 依 y 排序的角色與佈景 */
    const list = this._list || (this._list = []); list.length = 0;
    for (const d of this.decor) list.push(d.y, 0, d); for (const s of G.stalls) if (!(ui.drag && ui.drag.s === s && ui.drag.on)) list.push(s.y + .42, 1, s); for (const f of G.foes) list.push(f.y + .2, 2, f); if (G.hero) list.push(G.hero.y + .24, 3, G.hero); list.push(G.goal.y + .34, 4, null);
    for (const p of G.props) { list.push(p.y + .42, 6, p); if (p.k === 'train') { const u = G.trainAt(p); if (u >= 0) p._u = u; else if (p._u >= 0 && (p._u += dt / p.def.run) > 1.5) p._u = -1; if (p._u >= 0) list.push(this.railY(p._u), 7, p); } }
    for (const P of G.pools) list.push(P.y - .25, 8, P);
    for (const e of G.spawns) list.push(e.ys[0] < 0 ? .94 : e.ys[0] + .1, 5, e);
    const n = list.length / 3, idx = this._idx || (this._idx = []); idx.length = 0; for (let i = 0; i < n; i++) idx.push(i); idx.sort((a, b) => list[a * 3] - list[b * 3]);
    for (const i of idx) { const o = list[i * 3 + 2]; switch (list[i * 3 + 1]) { case 0: this.blit(this.decorSprite(o.name, o.v), this.px(o.x), this.py(o.y), o.s * o.flip, o.s, o.name === 'wisp' ? Math.sin(t * 2 + o.x) * .1 : 0); break; case 1: this.drawStall(o, t); break; case 2: this.drawFoe(o, t); break; case 3: this.drawHero(o, t); break; case 4: this.drawTable(); break; case 5: this.drawGate(o); break; case 6: this.drawProp(o, t, ui); break; case 7: this.drawTrain(o); break; case 8: this.blit(this.decorSprite('onsen', 0), this.px(o.x), this.py(o.y + .2)); } }
    this.base(); for (const h of G.shots) this.drawShot(h); this.base(); this.drawFog(dt, t, ui); this.drawRain(dt, t); this.plotMarks(ui); this.drawSigns(dt, t); this.drawTags(t); this.drawFx(dt); if (this.fx) this.drawMotes(dt, t); this.drawCombo(ui); this.drawAim(t, ui);
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 2.4); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); const v = g.createRadialGradient(this.W / 2, this.H / 2, Math.min(this.W, this.H) * .3, this.W / 2, this.H / 2, Math.max(this.W, this.H) * .7); v.addColorStop(0, 'rgba(229,40,40,0)'); v.addColorStop(1, `rgba(229,40,40,${this.flash * .55})`); g.fillStyle = v; g.fillRect(0, 0, this.W, this.H); }
  }
  /* 陣雨：下大雨時畫斜斜的雨絲，停了慢慢淡掉 */
  drawRain(dt, t) {
    const G = this.game; if (!G.stage.rain) return; this.wet = clamp((this.wet || 0) + (G.pour ? dt * 1.5 : -dt * .8), 0, 1); if (this.wet < .02) return;
    const g = this.g, S = this.S, n = this.fx ? 90 : 40; g.save(); g.strokeStyle = `rgba(210,232,250,${.5 * this.wet})`; g.lineWidth = Math.max(1, S * .025); g.beginPath();
    for (let i = 0; i < n; i++) { const x = ((i * 97.3 + t * 2.2) % 9.6) - .8, y = ((i * 53.7 + t * 11 * (1 + (i % 3) * .2)) % 11.2) - .6; g.moveTo(this.px(x), this.py(y)); g.lineTo(this.px(x - .12), this.py(y + .45)); }
    g.stroke(); g.fillStyle = `rgba(20,40,70,${.14 * this.wet})`; g.fillRect(this.px(-1), this.py(-1), S * 10, this.row * 12); g.restore();
  }
  /* 霧：一團一團慢慢飄。風扇一開就往外吹散，頭目噴熱氣的時候變濃 */
  drawFog(dt, t, ui) {
    const G = this.game, to = [0, .46, .8][G.mist]; if (this.mist === null) this.mist = to; this.mist += clamp(to - this.mist, -dt * .9, dt * 1.1); this.blown = clamp(this.blown + (G.blow ? dt * 1.4 : -dt * .5), 0, 1); if (this.mist < .01) return;
    const g = this.g, S = this.S, k = this.blown, F = G.props.find(p => p.k === 'fan') || { x: 4, y: 5 }, m = this.sprite('mist', 128, 128, 64, 64, q => { const l = q.createRadialGradient(0, 0, 0, 0, 0, 62); l.addColorStop(0, 'rgba(232,244,248,.95)'); l.addColorStop(.5, 'rgba(226,240,246,.55)'); l.addColorStop(1, 'rgba(222,238,246,0)'); q.fillStyle = l; q.fillRect(-64, -64, 128, 128); }, .5);
    const x0 = -this.ox / S - 1.5, w = this.W / S + 3, y0 = -this.oy / this.row - 1, h = this.H / this.row + 2, n = Math.min(30, Math.round(w * h / 8)), T = this.fx ? t : 0;
    /* 先在小畫布上把霧疊好，再放大貼上去一次：疊很多層也不會拖慢手機 */
    const Q = 6, c = this.fogC || (this.fogC = document.createElement('canvas')), cw = Math.ceil(this.W / Q), ch = Math.ceil(this.H / Q); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } const f = c.getContext('2d'); f.globalAlpha = 1; f.clearRect(0, 0, cw, ch);
    for (let i = 0; i < n; i++) { const a = i * .618034 % 1, b = (i * .754878 + .3) % 1, v = .12 + .1 * (i * .37 % 1); let x = x0 + ((a * w + T * v) % w), y = y0 + b * h + Math.sin(T * .3 + i * 2) * .3; const e = Math.min(1, (x - x0) / 1.2, (x0 + w - x) / 1.2); if (k > 0) { const dx = x - F.x, dy = y - F.y, d = Math.hypot(dx, dy) || 1; x += dx / d * k * 4; y += dy / d * k * 4; } const z = S * (3.6 + 1.8 * (i * .53 % 1)); f.globalAlpha = clamp(this.mist * e * (.62 + .2 * Math.sin(T * .5 + i)), 0, 1); f.drawImage(m.c, (this.px(x) - z / 2) / Q, (this.py(y) - z * .34) / Q, z / Q, z * .68 / Q); }
    const focus = ui && (ui.drag || ui.arm || ui.sel || ui.plot);
    g.save(); if (this.phone && focus) g.globalAlpha = .42;
    g.drawImage(c, 0, 0, cw * Q, ch * Q); g.restore();
  }
  /* ───────── 地圖機關 ───────── */
  drawProp(p, t, ui) {
    const S = this.S, G = this.game, on = p.on, g = this.g, x = this.px(p.x), y = this.py(p.y + .44), q = t - (p._pop ?? -9), step = p.k === 'light' ? (on ? 0 : Math.floor(t * 3) % 2) : p.k === 'train' && on ? Math.floor(t * 5) % 2 : p.k === 'fan' && on ? Math.floor(t * 14) % 2 : 0, wide = p.k === 'chef' ? .5 : .3; let sx = 1, sy = 1, rot = 0;
    if (q < .4) { const k = Math.sin(q / .4 * Math.PI); sx += .1 * k; sy += .16 * k; } if (on && p.k === 'chef') { const k = Math.sin(t * 9); sx += .018 * k; sy -= .028 * k; if (this.fx && Math.random() < .12) this.burst(p.x + (Math.random() - .5) * .5, p.y - .3, 1, { c: 'rgba(255,255,255,.7)', k: 'puff', v: .3, g: -1.8, r: .12, life: .9 }); } if (on && p.k === 'fan') { rot = Math.sin(t * 40) * .012; if (this.fx && Math.random() < .35) this.burst(p.x, p.y - .3, 1, { c: 'rgba(235,248,252,.8)', k: 'puff', v: 5, g: 0, r: .1, life: .55 }); } if (on && p.k === 'pen') rot = Math.sin(t * 7) * .05;
    this.base(); this.shadow(x, y - S * .02, S * wide, .3);
    if (ui.prop === p || G.propReady(p) && G.coins >= G.propCost(p)) { const k = .5 + .5 * Math.sin(t * 4); g.strokeStyle = ui.prop === p ? SUN : `rgba(255,214,90,${.35 + .5 * k})`; g.lineWidth = S * .06; g.beginPath(); g.ellipse(x, y - S * .04, S * (wide + .06 + .03 * k), S * (.17 + .02 * k), 0, 0, TAU); g.stroke(); }
    const z = p.k === 'chef' ? .9 : .92; this.blit(this.propSprite(p.k, on, step), x, y, sx * z, sy * z, rot); this.base();
  }
  /* 牌子畫在所有角色上面，才看得到價錢 */
  drawTags(t) {
    const G = this.game, S = this.S; for (const p of G.props) if (p._n && !p.on) { const [x, y] = this.railAt(.5); this.text(`載走 ${p._n} 隻，再吃一次！`, clamp(x, 2, 6), y - .6, { size: .4, c: SUN, line: RED, life: 1.7, pop: 1 }); p._n = 0; }
    if (G.phase === 'won' || G.phase === 'lost') return; for (const p of G.props) {
      let q; if (p.on) q = p.k === 'chef' ? (G.phase === 'wave' ? this.tag(`上菜 ${Math.max(1, Math.ceil(p.t))}`, 1) : null) : p.k === 'pen' ? this.tag(`還拉 ${p.left} 隻`, 1) : p.k === 'light' ? this.tag(`停 ${Math.max(1, Math.ceil(p.t))} 秒`, 1) : p.k === 'fan' ? this.tag(`還吹 ${Math.max(1, Math.ceil(p.t))} 秒`, 1) : null; else if (p.cd > 0) q = this.tag(`休息 ${Math.ceil(p.cd)} 秒`, 0); else { const c = G.propCost(p); q = this.tag(String(c), G.coins >= c, 'coin'); }
      if (q) this.put(q, clamp(this.px(p.x), q.w / 2 + 2, this.W - q.w / 2 - 2), this.py(Math.min(p.y + .47, 9.8)));
    }
    for (const s of G.stalls) if (s.tilt > 0) { const q = this.tag('點我扶正', 1); this.put(q, clamp(this.px(s.x), q.w / 2 + 2, this.W - q.w / 2 - 2), this.py(s.y - .95) + Math.sin(t * 8) * S * .06); }
  }
  railAt(u) { const [[ax, ay], [bx, by]] = this.game.stage.track; return [ax + .5 + (bx - ax) * u, ay + .5 + (by - ay) * u]; }
  railY(u) { const [[, ay], [, by]] = this.game.stage.track; return ay === by ? ay + .92 : Math.min(this.railAt(u)[1] + .1, by + .5); }
  drawTrain(p) {
    const S = this.S, [[ax, ay], [bx, by]] = this.game.stage.track, [x, y] = this.railAt(p._u), k = .86; if (ay === by) this.blit(this.sprite('trainS', 236, 74, 230, 64, g => A.train(g, false)), this.px(x), this.py(y + .27), bx < ax ? -k : k, k); else this.blit(this.sprite('trainT', 62, 222, 31, 216, g => A.train(g, true)), this.px(x), this.py(y), k, by < ay ? -k : k);
    this.base(); if (p._n) this.put(this.tag(`載走 ${p._n} 隻`, 1), clamp(this.px(x), S * 1.2, this.W - S * 1.2), this.py(y - .55));
    if (this.fx && p.on && Math.random() < .5) this.burst(x, y + .2, 1, { c: 'rgba(240,235,225,.7)', k: 'puff', v: .8, g: -.8, r: .14, life: .5 }); this.base();
  }
  /* 圓環 */
  drawRings(t) {
    const G = this.game; for (const R of G.rings) { this.blit(this.roundabout(), this.px(R.x), this.py(R.y - .02)); for (let i = 0; i < 4; i++) { const a = (this.fx ? t * .9 : 0) + i * TAU / 4; this.blit(this.chev(), this.px(R.x + Math.cos(a) * .46), this.py(R.y - .02 + Math.sin(a) * .46), .62, .62, a + Math.PI / 2, .75); } } if (G.rings.length) this.base();
  }
  roundabout() {
    const w = this.world; return this.sprite('round', 96, 100, 48, 48, g => { A.F(g, A.E(0, 4, 43), 'rgba(20,10,30,.3)'); A.F(g, A.E(0, 0, 43), w.edge); A.F(g, A.E(0, 0, 41), w.curb); A.F(g, A.E(0, -1, 38), w.road); A.T(g, A.E(0, 0, 16.5), '#5fae5a', '#357a3f', { lw: 3 });
      for (const [x, y, c] of [[-9, 4, '#ffb7c8'], [9, 3, '#ffe08a'], [-6, -7, '#fff'], [7, -7, '#ffb7c8'], [0, 10, '#fff']]) { for (let i = 0; i < 5; i++) A.F(g, A.E(x + Math.cos(i * 1.257) * 2, y + Math.sin(i * 1.257) * 2, 1.5), c); A.F(g, A.E(x, y, 1.1), SUN); } g.save(); g.translate(0, -2); g.scale(.44, .44); A.I.ring(g); g.restore(); });
  }
  syrup(g) { A.F(g, A.E(0, 5, 47, 33), 'rgba(60,24,6,.35)'); A.T(g, 'M-46,0 C-50,-18 -30,-20 -24,-27 C-12,-36 6,-26 16,-30 C32,-34 36,-20 44,-13 C54,-2 42,8 38,18 C30,34 12,24 0,30 C-14,36 -26,28 -32,19 C-38,14 -44,10 -46,0Z', '#f2a033', '#bf680f', { lw: 3 }); A.F(g, 'M-28,-10 C-22,-20 -8,-20 0,-19 C-10,-14 -18,-12 -28,-10Z', 'rgba(255,236,170,.85)'); A.F(g, A.E(16, 10, 7, 4), 'rgba(255,220,130,.6)'); A.F(g, A.E(-14, 13, 5, 3), 'rgba(255,220,130,.5)'); }
  ripples(t) {
    const g = this.g, S = this.S; g.strokeStyle = 'rgba(200,240,250,.5)'; g.lineWidth = Math.max(1, S * .035); g.lineCap = 'round'; g.beginPath();
    this.game.stage.map.forEach((row, y) => { for (let x = 0; x < 8; x++) if (row[x] === 'W') { const p = Math.sin(t * 1.1 + x * 2.1 + y * 1.3), X = this.px(x + .3 + p * .1), Y = this.py(y + .35 + ((x + y) % 3) * .16); g.moveTo(X, Y); g.quadraticCurveTo(X + S * .1, Y - S * .06, X + S * .2, Y); g.quadraticCurveTo(X + S * .3, Y + S * .06, X + S * .4, Y); } }); g.stroke();
  }
  /* ───────── 路線指引 ─────────
   * 亮的路：接下來的妖怪會走。暗的路：沒人走。岔路口貼著妖怪的頭像，誰走哪邊一眼就懂。
   * 拖著攤位找位置時也會一起重算，所以看得到妖怪被香味引過來。 */
  /* 同一路徑會經過兩次的十字路口，兩個方向的箭頭在正中央淡出。 */
  crossFade(o) {
    for (const p of this.crossings) {
      const d = Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y));
      if (d < .55) return clamp((d - .31) / .24, 0, 1);
    }
    return 1;
  }
  makeLanes() {
    this.crossings = [];
    for (const { p } of Object.values(this.game.stage.edges)) {
      const seen = new Set();
      for (let i = 1; i < p.length; i++) {
        const [x, y] = p[i - 1], dx = p[i][0] - x, dy = p[i][1] - y;
        for (let k = 0; k < Math.max(Math.abs(dx), Math.abs(dy)); k++) {
          const c = x + Math.sign(dx) * k, r = y + Math.sign(dy) * k, key = c + ',' + r;
          if (seen.has(key)) this.crossings.push({ x: c + .5, y: r + .5 });
          seen.add(key);
        }
      }
    }
    const G = this.game, D = {}; this.lane = {}; this.dist = D; this.joins = {}; for (const id in G.edges) for (const n of G.edges[id].next) this.joins[n.id] = (this.joins[n.id] || 0) + 1; const walk = (e, d) => { if (D[e.id] !== undefined) return; D[e.id] = d; for (const n of e.next) walk(n, d + e.len); }; for (const e of G.spawns) walk(e, 0);
    for (const id in G.edges) { const e = G.edges[id], p = this.lane[id] = new Path2D(), pad = Math.round(.44 / (e.len / (e.n - 1))), i0 = G.spawns.includes(e) ? 0 : pad, i1 = e.next.length ? e.n - 1 - pad : e.n - 1; p.moveTo(e.xs[i0], e.ys[i0]); for (let i = i0 + 1; i <= i1; i++) p.lineTo(e.xs[i], e.ys[i]); }
  }
  /* 玩家正打算把哪一攤擺在哪一格（拖著、選好後指著、或先點了格子） */
  aimOf(ui) {
    const d = ui.drag, a = ui.arm, p = ui.ptr, G = this.game;
    if (d && d.on) { const q = d.plot; if (!q || d.k === 'spell' || q.stall) return null; return d.k === 'move' ? { type: d.s.type, lv: d.s.lv, spec: d.s.spec, plot: q, self: d.s } : d.k === 'hand' ? G.hand && { type: G.hand.type, lv: G.hand.lv, spec: -1, plot: q } : { type: d.type, lv: 1, spec: -1, plot: q }; }
    const want = a && a.k === 'build' ? a.type : !a && ui.look; if (!want) return null; const at = p && p.plot && !p.plot.stall && p.hover ? p.plot : ui.plot && !ui.plot.stall ? ui.plot : null; return at && { type: want, lv: 1, spec: -1, plot: at };
  }
  chev() { return this.sprite('chev', 30, 34, 15, 17, g => { g.lineJoin = g.lineCap = 'round'; for (const [c, w] of [['rgba(43,26,46,.85)', 10], ['#fff3c4', 5.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-5, -9); g.lineTo(5, 0); g.lineTo(-5, 9); g.stroke(); } }); }
  /* 妖怪的頭像牌，右下角是牠愛吃的口味 */
  token(type) {
    return this.sprite('tok:' + type, 52, 52, 26, 26, g => {
      const D = NM.FOES[type], k = Math.min(.62, 41 / TALL[type]); A.F(g, A.E(0, 3, 21, 21), 'rgba(20,14,34,.35)'); A.T(g, A.E(0, 0, 20, 20), D.boss ? '#ffd9a0' : '#fff8e6', D.boss ? '#e59a4a' : '#ecd5a4', { lw: 3 });
      g.save(); g.beginPath(); g.arc(0, 0, 18.4, 0, TAU); g.clip(); g.translate(0, Math.max(17, TALL[type] * k - 17)); g.scale(k, k); A.Y[type](g, 0, { guard: 0 }); g.restore();
      const b = D.picky ? null : D.love; if (b) { g.save(); g.translate(15, 14); g.scale(.46, .46); A.I[b](g); g.restore(); }
    }, 1.2);
  }
  sign() {
    const s = Math.max(12, Math.round(this.S * .29)), key = 'sign' + s; let q = this.sprites.get(key); if (q) return q; const l = this.label('沒人走', s, '#ffe9c4', '#5a3320'), d = this.dpr, w = l.w + s * .5, h = s * 1.62, c = canvas((w + 6) * d, (h + s * .8 + 6) * d), g = c.getContext('2d'); g.scale(d, d); g.translate(3, 3);
    g.fillStyle = INK; g.fillRect(w / 2 - s * .18, h - 2, s * .36, s * .8); g.fillStyle = '#7a4a2c'; g.fillRect(w / 2 - s * .18 + 1.6, h - 2, s * .36 - 3.2, s * .8 - 1.6); g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, h, s * .32) : g.rect(0, 0, w, h); g.fillStyle = '#9b6238'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke(); g.drawImage(l.c, (w - l.w) / 2, (h - l.h) / 2 + s * .04, l.w, l.h);
    q = { c, w: c.width / d, h: c.height / d }; this.sprites.set(key, q); return q;
  }
  seeWays(dt, ui) {
    const G = this.game, aim = G.forks.length ? this.aimOf(ui) : null, key = `${G.due}${aim ? aim.type + aim.lv + ',' + aim.plot.c + ',' + aim.plot.r : ''}`; this.aiming = !!aim; if ((this.wayT -= dt) > 0 && key === this.wayKey && this.ways) return; this.wayT = .25; this.wayKey = key;
    this.ways = G.ways(G.crowd(), aim ? G.trial(aim.type, aim.plot, aim) : undefined); for (const f of G.foes) if (!f.gone) this.ways.lit[f.edge.id] = this.ways.lit[f.edge.id] || .01;
    const up = new Set(); for (const { type, lanes } of G.crowd()) if (NM.FOES[type].fly) for (const l of lanes) up.add(l); G.spawns.forEach((e, l) => { if (G.airs[e.id] && G.foes.some(f => !f.gone && f.edge === G.airs[e.id])) up.add(l); }); this.air = [...up].map(l => G.airOf(G.spawns[l % G.spawns.length]));
    /* 每張頭像牌該站在哪裡；換邊時會自己滑過去 */
    const on = new Set(); for (const f of G.forks) { const A = this.ways.at[f.id] || {}; for (const n of f.next) { const L = A[n.id] || [], gap = L.length > 1 ? Math.min(.6, Math.max(.32, (n.len - 1.2) / (L.length - 1))) : 0; L.forEach((q, i) => { const k = f.id + q.type + (q.maybe ? n.id : ''), o = NM.edgeAt(n, .84 + i * gap, {}), T = this.toks.get(k); on.add(k); if (T) { T.tx = o.x; T.ty = o.y; T.gone = false; } else this.toks.set(k, { type: q.type, maybe: q.maybe, x: o.x, y: o.y, tx: o.x, ty: o.y, a: 0, gone: false }); }); } }
    for (const [k, T] of this.toks) if (!on.has(k)) T.gone = true;
  }
  /* 地上：沒人走的路變暗，有人走的路有箭頭在流動 */
  drawWays(dt, t, ui) {
    this.seeWays(dt, ui); const g = this.g, S = this.S, G = this.game, lit = this.ways.lit, k = S * this.dpr, over = G.phase === 'won' || G.phase === 'lost'; this.openT += dt;
    let dark = false; for (const id in G.edges) { const to = lit[id] > 0 || over ? 1 : 0, v = this.glow[id] ?? to; this.glow[id] = v + clamp(to - v, -dt * 4, dt * 4); if (this.glow[id] < 1) dark = true; }
    if (dark) { g.setTransform(k, 0, 0, this.row * this.dpr, (this.ox + this.sx) * this.dpr, (this.oy + this.sy - this.row * .03) * this.dpr); g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = .76; for (const id in G.edges) if (this.glow[id] < 1) { g.strokeStyle = `rgba(26,17,46,${.56 * (1 - this.glow[id])})`; g.stroke(this.lane[id]); } this.base(); }
    if (this.air.length && !over) { g.lineCap = 'round'; g.setLineDash([S * .02, S * .22]); g.lineDashOffset = this.fx ? -t * S * .55 : 0; for (const [c, w] of [['rgba(60,24,10,.5)', .15], ['#ffd08a', .085]]) { g.strokeStyle = c; g.lineWidth = S * w; g.beginPath(); for (const e of this.air) { g.moveTo(this.px(e.xs[0]), this.py(e.ys[0])); g.lineTo(this.px(e.xs[e.n - 1]), this.py(e.ys[e.n - 1])); } g.stroke(); } g.setLineDash([]); }
    const many = G.forks.length > 0 || G.spawns.length > 1, want = over ? 0 : G.phase === 'build' ? (many || G.wave === 0 ? .92 : 0) : this.openT < 2.6 ? .92 : many ? .34 : 0; this.flow += (want - this.flow) * Math.min(1, dt * 4 + (this.t < .1 ? 1 : 0)); if (this.flow < .02) return;
    const s = this.chev(), GAP = .8, o = this._o || (this._o = {}); for (const id in G.edges) { if (!(lit[id] > 0)) continue; const e = G.edges[id], a = this.flow * this.glow[id]; let d = ((this.fx ? t * .85 : 0) - this.dist[id]) % GAP; if (d < 0) d += GAP; const end = e.len - (e.next.length === 1 && this.joins[e.next[0].id] > 1 ? .42 : 0); for (; d < end; d += GAP) { NM.edgeAt(e, d, o); if (o.y > -.4 && o.y < 10.2 && o.x > -.4 && o.x < 8.4) this.blit(s, this.px(o.x), this.py(o.y - .03), 1, 1, Math.atan2(o.dy * this.row, o.dx * S), this.crossings.length ? a * this.crossFade(o) : a); } } this.base();
  }
  /* 角色上面：頭像牌、沒人走的牌子、開始時帶路的頭像 */
  drawSigns(dt, t) {
    const G = this.game, S = this.S, u = this.u, o = this._o || (this._o = {}), over = G.phase === 'won' || G.phase === 'lost'; this.base();
    for (const id in G.edges) { const v = 1 - (this.glow[id] ?? 1); if (v <= 0) continue; const e = G.edges[id]; NM.edgeAt(e, G.spawns.includes(e) ? e.len * .5 + .5 : e.len * .5, o); this.put(this.sign(), this.px(o.x), this.py(o.y - .16), .8 + .2 * v, v); }
    const show = !over && (G.phase === 'build' || this.aiming || this.openT < 3.4); this.tokA += clamp((show ? 1 : 0) - this.tokA, -dt * 3, dt * 5 + (this.t < .1 ? 1 : 0));
    let i = 0; for (const [k, T] of this.toks) { const q = Math.min(1, dt * 7); T.x += (T.tx - T.x) * q; T.y += (T.ty - T.y) * q; T.a += clamp((T.gone ? 0 : 1) - T.a, -dt * 5, dt * 5); if (T.gone && T.a <= 0) { this.toks.delete(k); continue; } const a = T.a * this.tokA, far = Math.hypot(T.tx - T.x, T.ty - T.y); if (a > .02) { const x = this.px(T.x), y = this.py(T.y - .1) + (this.fx ? Math.sin(t * 3.2 + i * 1.3) * S * .025 : 0); this.put(this.token(T.type), x, y, u * (1 + Math.min(.25, far * .3)), a); if (T.maybe) this.put(this.label('？', Math.max(12, Math.round(S * .3)), '#fff'), x + S * .24, y + S * .16, 1, a); } i++; }
    for (const r of this.runs) { r.d += dt * r.v; for (let j = 5; j >= 1; j--) { const d = r.d - r.types.length * .5 - j * .42; if (d < 0 || d > r.len) continue; this.along(r.path, d, o); this.blit(this.chev(), this.px(o.x), this.py(o.y - .03), 1.25, 1.25, Math.atan2(o.dy, o.dx), 1 - j * .16); } this.base(); for (let j = r.types.length - 1; j >= 0; j--) { const d = r.d - j * .55; if (d < 0 || d > r.len) continue; this.along(r.path, d, o); this.put(this.token(r.types[j]), this.px(o.x), this.py(o.y - .12) - Math.abs(Math.sin(r.d * 2.4 + j)) * S * .09, u * 1.22, Math.min(1, (r.len - d) * 1.4, d * 2)); } }
    if (this.runs.length) { for (const r of this.runs) if (!r.end && r.d >= r.len - .3) { r.end = 1; this.ring(G.goal.x, G.goal.y, .8, SUN, { life: .4 }); } this.runs = this.runs.filter(r => r.d < r.len + r.types.length * .55 + 2.2); }
  }
  /* 點到的是不是沒人走的路 */
  darkAt(x, y) { let b = .5, hit = null; const E = this.game.edges; for (const id in E) { const e = E[id]; for (let i = 0; i < e.n; i += 3) { const d = Math.hypot(e.xs[i] - x, e.ys[i] - y); if (d < b) { b = d; hit = id; } } } return !!hit && !!this.ways && !(this.ways.lit[hit] > 0); }
  along(path, d, o) { for (const e of path) { if (d <= e.len || e === path[path.length - 1]) return NM.edgeAt(e, d, o); d -= e.len; } }
  /* 開始那一刻，妖怪的頭像先從鬼門跑到供桌，走一遍等一下的路 */
  leadOut() {
    const G = this.game, m = new Map(); this.runs = []; if (!this.fx) return;
    for (const { type, lanes } of G.crowd()) for (const l of lanes) { const fly = NM.FOES[type].fly, path = [fly ? G.airOf(G.spawns[l]) : G.spawns[l]]; while (!fly && path[path.length - 1].next.length) path.push(G.route(path[path.length - 1], NM.FOES[type].picky ? null : NM.FOES[type].love || null)); const k = path.map(e => e.id).join(); if (!m.has(k)) m.set(k, { path, types: [], len: path.reduce((a, e) => a + e.len, 0), d: .6 }); const T = m.get(k).types; if (T.length < 3) T.push(type); }
    for (const r of m.values()) { r.v = Math.max(8, r.len / 2.1); this.runs.push(r); }
  }
  drawPlots(t, ui) {
    const g = this.g, S = this.S, G = this.game, need = ui.arm && (ui.arm.k === 'build' || ui.arm.k === 'hand') || ui.drag && ui.drag.on && ui.drag.k !== 'spell', pulse = .5 + .5 * Math.sin(t * 5);
    const box = (p, c, w, fill) => { const a = S * (.43 + .02 * pulse), x = this.px(p.x), y = this.py(p.y + .02); g.beginPath(); const h = a * this.row / S; g.roundRect ? g.roundRect(x - a, y - h, a * 2, h * 2, S * .13) : g.rect(x - a, y - h, a * 2, h * 2); if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    if (need) for (const p of G.plots) {
      if (ui.drag && ui.drag.s && ui.drag.s.plot === p) { box(p, 'rgba(255,255,255,.5)', 2); continue; }
      let ok = !p.stall, c = '#fff6e2', fill = `rgba(255,240,190,${.16 + .16 * pulse})`; if (p.stall) { const h = ui.drag && ui.drag.s ? G.dropKind(ui.drag.s, p.c, p.r) : null, hd = (ui.arm && ui.arm.k === 'hand' || ui.drag && ui.drag.k === 'hand') && G.hand && G.hand.lv < G.cap && p.stall.type === G.hand.type && p.stall.lv === G.hand.lv && !p.stall.freeSpec; if (h === 'merge' || hd) { ok = true; c = SUN; fill = `rgba(255,200,50,${.3 + .25 * pulse})`; } else if (h === 'swap') { ok = true; c = '#8fd3ff'; fill = null; } }
      if (ok) box(p, c, S * .05, fill);
    }
    if (ui.plot && !ui.plot.stall) box(ui.plot, SUN, S * .07, 'rgba(255,220,110,.35)');
    if (ui.sel && !ui.sel.sold) this.range(ui.sel.x, ui.sel.y, ui.sel.st.range, ui.sel.def.fl ? FL[ui.sel.def.fl].color : '#d8c1ff', t);
    if (ui.hint) { const p = ui.hint; box(p, SUN, S * .08, `rgba(255,214,90,${.25 + .3 * pulse})`); }
  }
  range(x, y, r, c, t) { const g = this.g, X = this.px(x), Y = this.py(y); g.beginPath(); g.ellipse(X, Y, r * this.S, r * this.row, 0, 0, TAU); g.fillStyle = 'rgba(255,248,225,.13)'; g.fill(); g.lineWidth = this.S * .075; g.strokeStyle = 'rgba(43,26,46,.45)'; g.stroke(); g.lineWidth = this.S * .045; g.strokeStyle = c; g.setLineDash([this.S * .2, this.S * .13]); g.lineDashOffset = -t * this.S * .3; g.stroke(); g.setLineDash([]); }
  drawZones(t) {
    const g = this.g, S = this.S;
    for (const z of this.game.zones) {
      const x = this.px(z.x), y = this.py(z.y), r = z.r * S;
      if (z.k === 'pool') { const a = clamp(z.t, 0, .6) / .6; g.globalAlpha = a; g.fillStyle = '#7d1a12'; g.beginPath(); g.ellipse(x, y + S * .05, r, r * .72, 0, 0, TAU); g.fill(); g.fillStyle = '#e63b22'; g.beginPath(); g.ellipse(x, y, r * .93, r * .66, 0, 0, TAU); g.fill(); g.fillStyle = '#ff8a4c'; for (let i = 0; i < 6; i++) { const p = (t * 1.3 + i * .37) % 1, q = i * 1.9; g.beginPath(); g.arc(x + Math.cos(q) * r * .6, y + Math.sin(q) * r * .4, S * .07 * Math.sin(p * Math.PI), 0, TAU); g.fill(); } g.globalAlpha = 1; }
      if (z.k === 'candy') { const k = Math.min(1, (NM.ITEMS.candy.last - z.t) * 5 + .2) * (1 + .02 * Math.sin(t * 3)); this.blit(this.sprite('syrup', 112, 84, 56, 44, q => this.syrup(q)), x, y, k, k, 0, clamp(z.t, 0, .8) / .8 * .94); this.base(); }
      if (z.k === 'egg') { const b = z.s.spec === 0, q = Math.min(1, (this.game.time - z.at) / .22), k = (b ? 1.02 : .98) * (q < 1 ? .6 + .4 * back(q) : 1), n = b ? 'eggBig' : 'egg', w = this.fx ? Math.sin(t * 2.6 + z.x * 5) * .1 : 0; this.shadow(x, y + S * .17, S * (b ? .24 : .18), .3); this.blit(this.sprite('b:' + n, 116, 60, 58, 30, c => A.SHOT[n](c)), x, y, k, k, w); this.base(); if (this.fx && Math.random() < .012) this.burst(z.x, z.y - .15, 1, { c: 'rgba(255,255,255,.8)', k: 'puff', v: .15, g: -.9, r: .07, life: .9 }); }
      if (z.k === 'table') this.blit(this.sprite('banquet', 150, 120, 75, 70, q => this.banquet(q)), x, y, .92 * Math.min(1, (6 - z.t) * 5 + .2), .92 * Math.min(1, (6 - z.t) * 5 + .2)), this.base();
    }
  }
  banquet(g) {
    const T = A.T; A.F(g, A.E(0, 10, 66, 38), 'rgba(20,14,34,.3)'); T(g, A.E(0, 2, 62, 38), '#e23d2e', '#a8241c'); T(g, A.E(0, -6, 54, 30), '#fff4de', '#e2cfa8'); T(g, A.E(0, -8, 24, 12), '#f6d9b0', '#d6ad78', { lw: 2.4 });
    const dish = (x, y, c, f) => { T(g, A.E(x, y, 13, 7.5), '#fff', '#cfd6e6', { lw: 2.2 }); T(g, A.E(x, y - 2, 8.5, 4.5), c, null, { lw: 1.8 }); if (f) f(); }; dish(-34, -8, '#e5604a'); dish(34, -8, '#8bbd4e'); dish(-16, 9, '#ffc530'); dish(18, 9, '#d98a4a'); dish(0, -25, '#ff9dbd'); T(g, 'M-8,-10 q8,-16 16,0 q-8,6 -16,0Z', '#ffb35c', '#d9702f', { lw: 2 });
    for (const [x, c, d] of [[-66, '#e5412d', '#ab2a20'], [66, '#2d6cc0', '#1d4685']]) T(g, `M${x - 8},4 h16 l3,16 h-6 l-2,-8 h-6 l-2,8 h-6Z`, c, d, { lw: 2.4 });
  }
  drawMark(t) { const m = this.mark; if (!m || t - m.t > .9) return; const g = this.g, k = (t - m.t) / .9; g.globalAlpha = 1 - k; g.strokeStyle = '#bfe3ff'; g.lineWidth = this.S * .06; for (const q of [0, .35]) { const p = (k + q) % 1; g.beginPath(); g.ellipse(this.px(m.x), this.py(m.y + .24), this.S * (.12 + p * .3), this.S * (.05 + p * .13), 0, 0, TAU); g.stroke(); } g.globalAlpha = 1; }

  drawStall(s, t, X, Y, ghost) {
    const S = this.S; let sx = 1, sy = 1, rot = 0, a = ghost ? .88 : 1; const x = X ?? this.px(s.x), y = Y ?? this.py(s.y + .46);
    if (!ghost) {
      const b = t - (s._born ?? -9), p = t - (s._pop ?? -9), f = t - (s._fire ?? -9); if (b < .4) { const k = back(clamp(b / .4, 0, 1)); sx = k; sy = k; } if (p < .35) { const k = Math.sin(p / .35 * Math.PI); sx *= 1 + .16 * k; sy *= 1 + .22 * k; } if (f < .2) { const k = Math.sin(f / .2 * Math.PI); sx *= 1 + .07 * k; sy *= 1 - .1 * k; }
      if (s.extra > 0) { const k = Math.sin(t * 24); sx *= 1 + .035 * k; sy *= 1 - .035 * k; } if (s.stun > 0) rot = Math.sin(t * 40) * .035; if (s.tilt > 0) rot = (s._lean || 1) * (.3 + .03 * Math.sin(t * 9)); if (s.mv > 0) a = .72;
    }
    this.base(); this.shadow(x, y - S * .02, S * .46 * Math.min(1, sx), .3); if (s.extra > 0 && !ghost) { const g = this.g; g.strokeStyle = `rgba(120,235,140,${.6 + .3 * Math.sin(t * 9)})`; g.lineWidth = S * .07; g.beginPath(); g.ellipse(x, y - S * .04, S * .54, S * .2, 0, 0, TAU); g.stroke(); }
    const k = .93; this.blit(this.stallSprite(s.type, s.lv, s.spec), x, y, sx * k, sy * k, rot, a); this.base(); if (ghost) return;
    /* 口味與等級標示 */
    if (s.def.fl) this.put(this.icon(s.def.fl), x - S * .36, y - S * .06, this.u * .5);
    const g = this.g; if (s.lv > 1) { const n = s.lv < 4 ? s.lv : 1, w = S * .13; for (let i = 0; i < n; i++) { const sp = this.icon('star'); g.drawImage(sp.c, x + S * .12 + (i - (n - 1) / 2) * w - S * (s.lv < 4 ? .08 : .13), y - S * (s.lv < 4 ? .1 : .16), S * (s.lv < 4 ? .16 : .26), S * (s.lv < 4 ? .16 : .26)); } }
    if (s.freeSpec) { const q = this.label('二選一', Math.round(S * .2), SUN); this.put(q, x, y - S * 1.42 + Math.sin(t * 5) * 2); }
    if (s.mv > 0) { const p = 1 - s.mv / 2.2, r = S * .2, cy = y - S * .5; g.lineWidth = S * .1; g.strokeStyle = 'rgba(43,26,46,.8)'; g.beginPath(); g.arc(x, cy, r, 0, TAU); g.stroke(); g.lineWidth = S * .06; g.strokeStyle = SUN; g.beginPath(); g.arc(x, cy, r, -Math.PI / 2, -Math.PI / 2 + p * TAU); g.stroke(); }
    if (s.stun > 0) this.stars(x, y - S * 1.02, t);
    if (s._dice && t - s._dice.t < .7) { const d = s._dice, q = t - d.t, n = d.d.length; d.d.forEach((v, i) => this.put(this.dieSprite(v), x + (i - (n - 1) / 2) * S * .24, y - S * (1.42 + .16 * Math.sin(Math.min(1, q / .25) * Math.PI)), this.u * .62, clamp((.7 - q) / .2, 0, 1))); }
  }
  dieSprite(v) { return this.sprite('die' + v, 30, 30, 15, 15, g => { A.T(g, A.R(-11, -11, 22, 22, 5), '#fff', '#d3d6e0', { lw: 2.6 }); const P = { 1: [[0, 0]], 2: [[-5, -5], [5, 5]], 3: [[-5, -5], [0, 0], [5, 5]], 4: [[-5, -5], [5, -5], [-5, 5], [5, 5]], 5: [[-5, -5], [5, -5], [0, 0], [-5, 5], [5, 5]], 6: [[-5, -6], [5, -6], [-5, 0], [5, 0], [-5, 6], [5, 6]] }[v]; for (const [x, y] of P) A.F(g, A.E(x, y, v === 1 ? 4 : 2.3), v === 1 || v === 4 ? RED : INK); }); }
  stars(x, y, t) { const g = this.g, S = this.S, sp = this.icon('star'); for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3, z = S * .17; g.drawImage(sp.c, x + Math.cos(a) * S * .22 - z / 2, y + Math.sin(a) * S * .07 - z / 2, z, z); } }

  drawFoe(f, t) {
    const S = this.S, G = this.game, D = f.def, fly = !!D.fly, burp = f.burp > 0, stop = f.stun > 0 || f.frz > 0 || f.held > 0 || burp || G.red > 0 && !fly; if (f._hop > t) return; let full = 1 - Math.max(0, f.hp) / f.max; const x = this.px(f.x), y = this.py(f.y + .2);
    let lift = 0, rot = 0, sx = 1, sy = 1, a = f.age < .35 ? f.age / .35 : 1; const ph = f.d * 7.5 + f.wob;
    if (D.hop) lift = f.hopP < .55 && !stop ? Math.sin(f.hopP / .55 * Math.PI) * .26 : 0; else if (fly) { lift = .34 + .05 * Math.sin(f.age * 2.2 + f.wob); rot = Math.sin(f.age * 1.7 + f.wob) * .07; } else if (D.decoy) rot = Math.sin(t * 2.2 + f.wob) * .05; else if (f.type === 'gho' || f.type === 'ons' || f.type === 'lin' || f.type === 'otw') { lift = .05 + .035 * Math.sin(f.age * 3.4 + f.wob); rot = Math.sin(f.age * 2.6 + f.wob) * .05; } else if (f.type === 'ppr') { rot = Math.sin(f.age * 8 + f.wob) * .13; lift = .03; } else { lift = Math.abs(Math.sin(ph)) * (f.boss ? .05 : .065); rot = Math.sin(ph) * (f.boss ? .03 : .06); } if (burp) { const k = (t * 1.6) % 1; lift = k < .3 ? Math.sin(k / .3 * Math.PI) * .12 : 0; rot = 0; sx = k < .3 ? .95 : 1; sy = k < .3 ? 1.08 : 1; }
    if (f.soak > 0) { lift = .02 + .02 * Math.sin(t * 3); rot = Math.sin(t * 2.2) * .05; }
    if (f.leap > 0) { lift += Math.sin((.45 - f.leap) / .45 * Math.PI) * .55; rot = -.25 * f.face; } if (f.dash > 0) { rot = .16 * f.face; if (this.fx && Math.random() < .5) this.burst(f.x - f.face * .3, f.y + .15, 1, { c: '#e8d8b8', k: 'puff', v: .8, g: 0, r: .16, life: .4 }); }
    if (f.wind > 0) { const k = 1 - f.wind / .9; sx *= 1 + .1 * k; sy *= 1 - .08 * k + Math.sin(t * 50) * .02; }
    const bt = f.biteT < .16 ? 1 - f.biteT / .16 : 0; sx *= (1 + .3 * full) * (1 + .09 * bt); sy *= (1 + .09 * full) * (1 - .05 * bt); if (f.hid) a *= f.seen > 0 ? .5 : .2; if (f.stun > 0) rot += Math.sin(t * 9) * .05;
    if (this.phone) { const zoom = f.boss ? 1.12 : 1.23; sx *= zoom; sy *= zoom; }
    this.base(); this.shadow(x, y, S * (f.boss ? .52 : fly ? .2 : .27) * sx * (1 - lift * .8), .24 * a); if (f.slowT > 0 && !f.hid) { const g = this.g; g.strokeStyle = 'rgba(150,225,250,.75)'; g.lineWidth = S * .045; g.beginPath(); g.ellipse(x, y, S * (f.boss ? .55 : .3), S * (f.boss ? .2 : .12), 0, 0, TAU); g.stroke(); }
    if (D.aura === 'clean') { const g = this.g; g.strokeStyle = `rgba(255,240,170,${.3 + .15 * Math.sin(t * 3)})`; g.lineWidth = S * .04; g.setLineDash([S * .1, S * .12]); g.lineDashOffset = -t * S * .3; g.beginPath(); g.arc(x, y - S * .2, S * 1.6, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (f.held > 0 && f._stuck === 'candy') { const g = this.g; g.fillStyle = 'rgba(242,160,51,.9)'; g.beginPath(); g.ellipse(x, y, S * (f.boss ? .5 : .27), S * (f.boss ? .18 : .1), 0, 0, TAU); g.fill(); } if (f.hot > .35 && !stop && this.fx && Math.random() < f.hot * .14) this.burst(f.x - f.face * .2, f.y + .1, 1, { c: '#e8d8b8', k: 'puff', v: .7, g: 0, r: .1, life: .35 });
    const mood = f.biteT < .2 || f.held > 0 || burp ? 1 : 0, sp = this.foeSprite(f.type, mood, f.guard > 0); this.blit(sp, x, y - lift * S, sx * (NOFLIP[f.type] ? 1 : f.face), sy, rot, a);
    const top = y - lift * S - TALL[f.type] * sy * this.u; this.base(); const g = this.g;
    if (f.soak > 0) { g.fillStyle = 'rgba(60,205,190,.88)'; g.beginPath(); g.ellipse(x, y - S * .03, S * .36, S * .13, 0, 0, Math.PI); g.ellipse(x, y - S * .03, S * .36, S * .05, 0, Math.PI, 0, true); g.fill(); g.strokeStyle = 'rgba(214,255,248,.95)'; g.lineWidth = S * .035; g.beginPath(); g.ellipse(x, y - S * .03, S * (.36 + .02 * Math.sin(t * 5)), S * .05, 0, 0, Math.PI); g.stroke(); }
    if (f.frz > 0) this.blit(this.iceBlock(), x, y + S * .03, f.boss ? 1.9 : 1, f.boss ? 1.75 : 1, 0, .82), this.base();
    if (f.burnT > 0 && this.fx && Math.random() < .09) this.burst(f.x + (Math.random() - .5) * .3, f.y - .3, 1, { c: ['#ff8a2e', '#ffcf4a', '#ee4a33'], v: .4, g: -3.5, life: .5, r: .075 });
    if (f.vulnT > 0 && this.fx && Math.random() < .035) this.burst(f.x, f.y - .55, 1, { c: '#a6d43e', k: 'puff', v: .3, g: -1.6, life: .8, r: .09 });
    if (f.gush > 0 && this.fx && Math.random() < .08) this.burst(f.x + (Math.random() - .5) * .4, f.y - .4, 1, { c: ['#ff9dbd', '#ffd46b'], k: 'star', v: .5, g: -1.2, life: .6, r: .08 });
    if (f.shield > 0) { g.strokeStyle = 'rgba(255,214,226,.95)'; g.fillStyle = 'rgba(255,190,214,.24)'; g.lineWidth = S * .045; g.beginPath(); g.ellipse(x, y - S * .36, S * .4, S * .46, 0, 0, TAU); g.fill(); g.stroke(); }
    if ((f.stun > 0 || burp) && f.frz <= 0) this.stars(x, top + S * .02, t); if (f.hid && f.seen <= 0) return;
    if (f.shield > 0 && f.shieldMax > 0) {
      const w=S*.62,h=Math.max(4,S*.095),left=x-w/2,barY=y-S*.028;
      g.fillStyle=INK; g.fillRect(left-1.5,barY-1.5,w+3,h+3);
      g.fillStyle='#654050'; g.fillRect(left,barY,w,h);
      g.fillStyle='#ff91ba'; g.fillRect(left,barY,w*clamp(f.shield/f.shieldMax,0,1),h);
      g.fillStyle='#ffd9e4'; g.fillRect(left,barY,w*clamp(f.shield/f.shieldMax,0,1),h*.33);
    }
    if (f.caller && f.held > 0 && G.time-f.caller.at<f.caller.duration) {
      const c=f.caller, age=G.time-c.at, k=clamp(Math.min(age/.18,(c.duration-age)/.18),0,1);
      const bird=this.sprite('hawkerBird',48,48,24,24,ctx=>{
        ctx.translate(0,47);
        A.T(ctx,A.E(0,-47,18,18),'#ffef9c','#ffc236',{lw:2.4});
        A.V.hawker(ctx);
      });
      const bx=lerp(this.px(c.x),x+(c.x>f.x?1:-1)*S*.35,k), by=lerp(this.py(c.y-.6),y-S*.39,k)-S*(.28*Math.sin(k*Math.PI)+.045*Math.sin(t*13));
      this.blit(bird,bx,by,.82,.82,Math.sin(t*10)*.15); this.base();
    }
    if (f.held > 0 && f._stuck === 'pen') this.put(this.icon('pen'), x + S * (f.boss ? .5 : .28), top + S * .02 + Math.sin(t * 6) * S * .03, this.u * .62);
    if (f.carry) {
      g.save(); g.translate(x,y-S*.06); g.scale(S/64,S/64);
      g.fillStyle='#ffb138'; g.strokeStyle=INK;g.lineWidth=2.2;g.fillRect(-13,-14,26,14);g.strokeRect(-13,-14,26,14);
      g.fillStyle='#b83239';g.fillRect(-3,-14,6,14);g.fillRect(-13,-10,26,3);
      g.restore();
      this.put(this.label('帶走 1',Math.max(12,Math.round(S*.26)),SUN),clamp(x,25,this.W-25),Math.max(this.oy+12,top-S*.51));
    }
    if (f.loot > 0) this.put(this.tag(String(f.loot), 1, 'coin'), x, top - S * .26, .86);
    if (f.boss && !burp) { const k = clamp(f.hic / f.hicMax, 0, 1); if (k > .02) { const w = S * .9, h = Math.max(4, S * .1), gx = x - w / 2, gy = top - S * .12; g.fillStyle = INK; g.fillRect(gx - 1.5, gy - 1.5, w + 3, h + 3); g.fillStyle = '#49606a'; g.fillRect(gx, gy, w, h); g.fillStyle = '#8ff5dc'; g.fillRect(gx, gy, w * k, h); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(gx, gy, w * k, h * .4); } }
    if (f.wind > 0) { const q = this.label('！', Math.round(S * .7), '#ff6b52', '#fff'); this.put(q, x, top - S * .36, 1 + .15 * Math.sin(t * 30)); }
    if (D.picky) { const k = t - (f._crave ?? -9) < .25 ? 1 + .4 * Math.sin((t - f._crave) / .25 * Math.PI) : 1; this.blit(this.bubble(), x + S * .1, top - S * .02, k, k); this.base(); this.put(this.icon(f.crave), x + S * .1, top - S * .27 * k, this.u * .62 * k); }
    if (f.boss || D.decoy) return; const love = D.picky ? null : f.love, show = full > .005 || f.age < 3.2; if (!show) return; const w = S * .5, h = Math.max(3.5, S * .085), gx = x - w / 2 + (love ? S * .06 : 0), gy = top - S * .1;
    if (full > .005 && !D.picky || D.picky && full > .005) { g.fillStyle = INK; g.fillRect(gx - 1.5, gy - 1.5, w + 3, h + 3); g.fillStyle = '#6b5a66'; g.fillRect(gx, gy, w, h); g.fillStyle = love ? FL[love].color : '#ffe08a'; g.fillRect(gx, gy, w * full, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(gx, gy, w * full, h * .4); }
    if (love && (f.age < 3.2 || full > .005)) { const s = this.icon(love), z = S * (full > .005 ? .23 : .29); g.drawImage(s.c, full > .005 ? gx - z * .8 : x - z / 2, gy + h / 2 - z / 2 - (full > .005 ? 0 : S * .04), z, z); }
  }
  bubble() { return this.sprite('bubble', 44, 44, 22, 40, g => { A.T(g, 'M-4,-8 L-1,0 L5,-9Z', '#fff', null, { lw: 2.4 }); A.T(g, A.E(0, -20, 15, 14), '#fff', '#e2d8e0', { lw: 2.6 }); A.F(g, A.E(0, -9, 5, 3), '#fff'); }); }
  iceBlock() { return this.sprite('iceblock', 80, 80, 40, 72, g => { g.globalAlpha = .85; A.T(g, 'M-24,4 L-28,-20 L-22,-50 L-4,-60 L20,-54 L28,-26 L23,4Z', 'rgba(190,238,252,.55)', null, { lw: 3, ink: '#5fb3d6' }); g.globalAlpha = 1; A.L(g, 'M-18,-14 L-15,-44 M-8,-50 L6,-54 M18,-8 L20,-24', '#fff', 4); A.L(g, 'M-24,4 l6,7 M23,4 l-4,7', '#5fb3d6', 3); }); }

  drawHero(h, t) {
    const S = this.S, x = this.px(h.x), y = this.py(h.y + .24), a = h.atk < .1 ? 1 : h.atk < .22 ? .5 : 0, ride = !!h.ride; let lift = 0, rot = 0; if (h.walk || ride) { lift = h.id === 'cat' ? Math.abs(Math.sin(t * 18)) * .02 : Math.abs(Math.sin(t * 10)) * .07; rot = h.id === 'cat' ? -.06 * h.face : Math.sin(t * 10) * .06; }
    this.base(); const g = this.g; g.fillStyle = 'rgba(80,170,255,.30)'; g.strokeStyle = '#d9efff'; g.lineWidth = S * .04; g.beginPath(); g.ellipse(x, y, S * .34, S * .13, 0, 0, TAU); g.fill(); g.stroke();
    const sp = this.sprite(`h:${h.id}${a}`, 104, 96, 52, 88, q => A.H[h.id](q, a), 1.2), k = ride ? 1.25 : this.phone ? 1.25 : 1.04; if (ride && this.fx) this.burst(h.x - h.face * .4, h.y + .1, 2, { c: ['#fff', '#bfe3ff'], v: 1, g: 0, life: .35, r: .1, k: 'puff' }); this.blit(sp, x, y - lift * S, k * h.face, k, rot);
    if (h.id === 'cat') return; this.base();
  }
  drawTable() { const G = this.game, k = clamp(G.lives / G.maxLives, 0, 1), n = Math.ceil(k * 6), x = this.px(G.goal.x), y = this.py(G.goal.y + .34); this.hitT += 1 / 60; const q = this.hitT < .35 ? Math.sin(this.hitT * 60) * .06 * (1 - this.hitT / .35) : 0; this.blit(this.sprite('table' + n, 120, 92, 60, 80, g => A.table(g, n / 6)), x, y, .98, .98, q); }
  drawGate(e) {
    if(this.game.stage.shuffle){
      const G=this.game, n=G.due, lane=G.spawns.indexOf(e);
      const on=G.waveSpec(n)?.some(q=>q.lane===lane), x=this.px(e.xs[0]),y=this.py(e.ys[0]),S=this.S;
      if(on){this.base();const c=this.g;c.save();c.strokeStyle='#ffdf71';c.lineWidth=S*.07;c.fillStyle='rgba(255,207,65,.25)';c.beginPath();c.arc(x,y-.1*S,S*(.49+.04*Math.sin(this.t*5)),0,TAU);c.fill();c.stroke();c.restore();}
      this.blit(this.sprite('gate',124,112,62,98,g=>A.gate(g)),x,y+.28*S,.72,.72,0,on?1:.42);this.base();return;
    }
    const x = clamp(e.xs[0], .25, 7.75), top = e.ys[0] < 0; this.blit(this.sprite('gate', 124, 112, 62, 98, g => A.gate(g)), this.px(top ? e.xs[0] : x), this.py(top ? .96 : e.ys[0] >= 10 ? (this.phone ? 9.70 : 9.84) : Math.min(e.ys[0] + .3, 9.92)), .84, .84); }

  drawShot(h) {
    if (h.delay > 0) return; const S = this.S, g = this.g, x = this.px(h.x), y = this.py(h.y) - (h.z || 0) * S, name = SHOTNAME(h); let rot = 0, k = 1; const s = this.sprite('b:' + name, 116, 60, 58, 30, q => A.SHOT[name](q));
    if (h.k === 'homing' || h.k === 'marble') { rot = h.type === 'sausage' ? h.t * 16 : h.type === 'cat' || h.type === 'ama' ? h.t * 9 : 0; k = h.big && h.type === 'sausage' ? 2 : h.crit ? 1.3 : 1.12; if (h.a !== undefined) { const l = S * (h.big ? .5 : .34); g.strokeStyle = h.fl ? FL[h.fl].color : '#fff4de'; g.globalAlpha = .55; g.lineWidth = S * (h.big ? .2 : .1); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(h.a) * l, y - Math.sin(h.a) * l); g.stroke(); g.globalAlpha = 1; } }
    if (h.k === 'boom') { rot = h.t * 15; k = h.spec === 0 ? 1.75 : 1.02; this.shadow(x, y + S * .42, S * .2 * k, .2); } if (h.k === 'lob') { rot = h.big ? 0 : h.t * 7; k = h.big ? 1.6 : h.type === 'ice' ? 1.15 : 1.1; this.shadow(x, this.py(h.y + .35), S * .16 * k, .22); }
    if (h.k === 'skewer') { rot = h.a; k = 1.05; g.strokeStyle = 'rgba(255,220,226,.6)'; g.lineWidth = S * .08; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - h.dx * S * .8, y - h.dy * S * .8); g.stroke(); }
    this.blit(s, x, y, k, k, rot); this.base();
  }
  /* 只用遊戲的連續餵飽計時，暫停和加速時同步。擺攤時讓出棋盤。 */
  drawCombo(ui) {
    const G = this.game;
    if (G.combo < 3 || !(G.comboT > 0) || this.plain || ui.drag || ui.arm || ui.sel) return;
    const g = this.g, gold = G.combo >= 10, ink = gold ? '#852226' : '#25303f', color = gold ? SUN : '#8bf1c9';
    const size = clamp(Math.round(this.S * .29), 12, 18), label = this.label(`連續餵飽 ${G.combo} 隻`, size, '#fff9df', ink);
    const w = label.w + 14, h = size * 2.1, edge = Math.max(6, this.ox + 5), left = this.comboRight ? this.W - edge - w : edge, top = this.oy + 5;
    const time = clamp(G.comboT / 1.5, 0, 1);
    g.save(); g.setTransform(this.dpr, 0, 0, this.dpr, left * this.dpr, top * this.dpr);
    g.globalAlpha = this.fx ? Math.min(1, time * 7) : 1;
    g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, 8); else g.rect(0, 0, w, h);
    g.fillStyle = ink; g.fill(); g.lineWidth = 1.6; g.strokeStyle = color; g.stroke();
    g.drawImage(label.c, 7, (h - label.h) / 2 - 2, label.w, label.h);
    g.fillStyle = '#ffffff40'; g.fillRect(8, h - 6, w - 16, 3);
    g.fillStyle = color; g.fillRect(8, h - 6, (w - 16) * time, 3); g.restore();
  }
  happyHeart() {
    return this.sprite('fedHeart', 32, 32, 16, 16, g => {
      g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-25, -4, -8, -18, 0, -8); g.bezierCurveTo(8, -18, 25, -4, 0, 12);
      g.fillStyle = '#ff536b'; g.fill(); g.strokeStyle = '#fff5db'; g.lineWidth = 3; g.stroke();
      g.fillStyle = 'white'; g.beginPath(); g.arc(-6, -5, 2.5, 0, TAU); g.fill();
    }, 1.6);
  }
  drawFx(dt) {
    const g = this.g, S = this.S;
    /* 吃飽飄走的妖怪 */
    let j = 0; for (const o of this.ghosts) {
      o.t += dt; const k = o.t / o.life; if (k >= 1) continue; this.ghosts[j++] = o;
      if (o.eat) { const x = lerp(o.x, o.eat.x, k * k), y = lerp(o.y, o.eat.y - .5, k * k), z = 1 - .8 * k; this.blit(this.foeSprite(o.type, 0, 0), this.px(x), this.py(y + .2), z, z, k * 7); continue; }
      const rise = o.boss ? k * k * 3.4 : k * 1.35 + k * k * .6, x = o.x + Math.sin(o.t * 5 + o.sw) * .12 * k * 2, y = o.y - rise, pop = o.t < .16 ? 1 + .25 * Math.sin(o.t / .16 * Math.PI) : 1, a = k > .7 ? (1 - k) / .3 : 1; this.blit(this.foeSprite(o.type, 2, 0), this.px(x), this.py(y + .2), 1.32 * pop, 1.12 * pop, Math.sin(o.t * 4 + o.sw) * .16, a);
      if (o.loved && this.fx && k < .65) {
        const side = o.x > 4 ? 1 : -1, z = .9 + .22 * Math.sin(Math.min(1, k * 4) * Math.PI);
        this.blit(this.happyHeart(), clamp(this.px(x + side * (o.boss ? .9 : .51)), S * .26, this.W - S * .26), Math.max(this.oy + S * .26, this.py(y - (o.boss ? 1.25 : .65) - k * .55)), z, z, side * .19, Math.min(1, (.65 - k) * 5));
      }
    } this.ghosts.length = j;
    j = 0; for (const o of this.hops) { o.t += dt; const k = o.t / o.life; if (k >= 1 || o.f.gone) continue; this.hops[j++] = o; const q = k * k * (3 - 2 * k), x = lerp(o.x, o.f.x, q), y = lerp(o.y, o.f.y, q), h = Math.sin(k * Math.PI) * (.9 + Math.hypot(o.x1 - o.x, o.y1 - o.y) * .13); this.blit(this.foeSprite(o.type, 1, 0), this.px(x), this.py(y + .2 - h), 1, 1, k * TAU * (o.x1 < o.x ? -1 : 1)); } this.hops.length = j; this.base();
    j = 0; for (const r of this.rings) { r.t += dt; const k = r.t / r.life; if (k >= 1) continue; this.rings[j++] = r; const e = 1 - (1 - k) * (1 - k), R = lerp(r.r0, r.r, e) * S; g.globalAlpha = 1 - k; g.beginPath(); g.arc(this.px(r.x), this.py(r.y), R, 0, TAU); if (r.fill) { g.fillStyle = r.fill; g.fill(); } g.lineWidth = r.w * S * (1 - k * .6); g.strokeStyle = r.c; g.stroke(); } this.rings.length = j; g.globalAlpha = 1;
    j = 0; for (const b of this.bursts) { b.t += dt; const k = b.t / b.life; if (k >= 1) continue; this.bursts[j++] = b; const R = b.s * S * .5 * (.55 + .6 * back(Math.min(1, k * 1.6))), x = this.px(b.x), y = this.py(b.y); g.globalAlpha = k > .6 ? (1 - k) / .4 : 1; g.lineJoin = 'round'; for (const [m, c] of [[1, b.c], [.6, b.c2]]) { g.beginPath(); for (let i = 0; i < 18; i++) { const a = b.a + i * TAU / 18, r = R * m * (i & 1 ? .58 : 1); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); if (m === 1) { g.lineWidth = S * .07; g.strokeStyle = INK; g.stroke(); } g.fillStyle = c; g.fill(); } } this.bursts.length = j; g.globalAlpha = 1;
    j = 0; for (const p of this.parts) {
      p.t += dt; if (p.t >= p.life) continue; this.parts[j++] = p; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = p.t / p.life, x = this.px(p.x), y = this.py(p.y), r = p.r * S; g.fillStyle = p.c;
      if (p.k === 'puff') { g.globalAlpha = (1 - k) * .75; g.beginPath(); g.arc(x, y, r * (.7 + k), 0, TAU); g.fill(); g.globalAlpha = 1; } else if (p.k === 'sq' || p.k === 'shard' || p.k === 'star') { g.save(); g.translate(x, y); g.rotate(p.a + p.t * p.w); if (k > .7) g.globalAlpha = (1 - k) / .3; if (p.k === 'sq') g.fillRect(-r, -r * .7, r * 2, r * 1.4); else if (p.k === 'shard') { g.beginPath(); g.moveTo(-r, r * .5); g.lineTo(0, -r * 1.3); g.lineTo(r, r * .6); g.fill(); } else { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, q = i & 1 ? r * .42 : r * 1.2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } g.restore(); } else { const z = r * (1 - k * .6); g.beginPath(); g.arc(x, y, z, 0, TAU); g.fill(); if (z > 2.4) { g.lineWidth = Math.max(1, S * .022); g.strokeStyle = INK; g.stroke(); } }
    } this.parts.length = j;
    j = 0; for (const o of this.texts) { o.t += dt; const k = o.t / o.life; if (k >= 1) continue; this.texts[j++] = o; const e = 1 - (1 - k) * (1 - k), x = this.px(o.x), y = clamp(this.py(o.y - o.up * e), this.oy + S * .36, this.H), z = o.pop && o.t < .22 ? back(o.t / .22) : 1, a = k > .72 ? (1 - k) / .28 : 1, half = o.s.w / 2 + (o.icon ? S * .16 : 0), cx = clamp(x, half + 2, this.W - half - 2); if (o.icon) { const s = this.icon(o.icon), w = S * .3; g.globalAlpha = a; g.drawImage(s.c, (o.s.w > 12 ? cx - o.s.w * z / 2 - w * .72 : cx - w / 2), y - w / 2, w, w); g.globalAlpha = 1; } this.put(o.s, cx + (o.icon && o.s.w > 12 ? S * .06 : 0), y, z, a); } this.texts.length = j;
  }
  drawMotes(dt, t) {
    const g = this.g, S = this.S, w = this.game.stage.world;
    for (const m of this.motes) {
      if (w === 2) { m.y += dt * .45 * m.v; m.x += Math.sin(t + m.p) * dt * .4; } else { m.y -= dt * .22 * m.v; m.x += Math.sin(t * .7 + m.p) * dt * .25; } if (m.y < -.6) { m.y = 10.4; m.x = Math.random() * 8; } if (m.y > 10.6) { m.y = -.4; m.x = Math.random() * 8; }
      const x = this.px(m.x), y = this.py(m.y), a = .35 + .3 * Math.sin(t * 2 + m.p * 3); g.globalAlpha = Math.max(.08, a);
      if (w === 2) { g.save(); g.translate(x, y); g.rotate(t * m.v + m.p); g.fillStyle = '#f08a4b'; g.beginPath(); g.ellipse(0, 0, S * .07, S * .035, 0, 0, TAU); g.fill(); g.restore(); } else { if (w === 4) { const r = S * .06; g.fillStyle = '#ff9a4c'; g.beginPath(); g.moveTo(x - r * .7, y + r); g.lineTo(x - r, y - r * .8); g.lineTo(x + r, y - r * .8); g.lineTo(x + r * .7, y + r); g.fill(); g.fillStyle = '#ffe9a0'; g.fillRect(x - r * .5, y + r * .2, r, r * .7); } else { g.fillStyle = w === 3 ? '#9ff7e4' : w === 5 ? ['#ff7fb0', '#5fe0ee', '#ffd36b'][(m.p * 7 | 0) % 3] : '#ffe3a0'; g.beginPath(); g.arc(x, y, S * .032, 0, TAU); g.fill(); } }
    } g.globalAlpha = 1;
  }
  /* 拖曳中的攤位、待放的法術 */
  /* 煙霧、棚頂都畫好才補空格標誌。位置跟觸控判定完全一致。 */
  plotMarks(ui) {
    if (!this.phone) return;
    const a = ui.drag || ui.arm, placing = a && ['build','move','hand'].includes(a.k);
    if (!placing && !this.game.mist) return;
    const g = this.g, r = Math.max(3.4, Math.min(this.S, this.row) * .112);
    this.base(); g.save(); g.lineCap = 'round'; g.beginPath();
    for (const p of this.game.plots) {
      if (p.stall || p === ui.plot || p === ui.drag?.plot) continue;
      const x = this.px(p.x), y = this.py(p.y + .02);
      g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r);
    }
    g.strokeStyle = '#322036'; g.lineWidth = r * 1.12; g.stroke();
    g.strokeStyle = placing ? '#fff5cb' : '#ffffff'; g.lineWidth = r * .54; g.stroke(); g.restore();
  }
  /* 落點的框比攤車稍寬，手指擋住中間時還看得見四個角。 */
  dropMark(p, ok, merge) {
    const g = this.g, w = this.S * .46, h = this.row * .46, r = Math.min(w,h) * .46;
    this.base(); g.save(); g.translate(this.px(p.x), this.py(p.y)); g.lineCap = g.lineJoin = 'round'; g.beginPath();
    for (const x of [-1,1]) for (const y of [-1,1]) {
      g.moveTo(x * (w-r), y*h); g.lineTo(x*w,y*h); g.lineTo(x*w, y*(h-r));
    }
    if (!ok) { g.moveTo(-r,-r); g.lineTo(r,r); g.moveTo(-r,r); g.lineTo(r,-r); }
    g.lineWidth = Math.max(5, r * .63); g.strokeStyle = '#291b30'; g.stroke();
    g.lineWidth -= 2.6; g.strokeStyle = ok ? merge ? SUN : '#63ffcb' : '#ff745e'; g.stroke(); g.restore();
  }
  drawAim(t, ui) {
    const g = this.g, S = this.S, G = this.game, d = ui.drag, a = ui.arm, ptr = ui.ptr;
    const show = (type, lv, spec, x, y, snap) => { const dd = NM.STALLS[type], i = Math.min(lv, 3) - 1, r = G.reach(dd, spec >= 0 ? dd.spec[spec].range : dd.range[i]), p = snap; this.base(); this.range(p ? p.x : this.tile(x, y).x, p ? p.y : this.tile(x, y).y, r, dd.fl ? FL[dd.fl].color : '#d8c1ff', t); this.drawStall({ type, lv, spec, x: 0, y: 0, def: dd, extra: 0, stun: 0, mv: 0 }, t, p ? this.px(p.x) : x, p ? this.py(p.y + .46) : y + S * .46, true); };
    if (d && d.on && (d.k === 'build' || d.k === 'move' || d.k === 'hand')) { const s = d.k === 'move' ? d.s : d.k === 'hand' ? { type: G.hand.type, lv: G.hand.lv, spec: -1 } : { type: d.type, lv: 1, spec: -1 }; show(s.type, s.lv, s.spec, d.x, d.y, d.plot); const kind = d.k === 'move' && d.plot ? G.dropKind(d.s, d.plot.c, d.plot.r) : null; if (this.phone && d.plot) {
        const p = d.plot, o = p.stall, hd = d.k === 'hand' && o && s.type === o.type && s.lv === o.lv && o.lv < G.cap && !o.freeSpec;
        this.dropMark(p, !o || !!kind || hd, kind === 'merge' || hd);
      }
      if (kind) { const q = this.label({ move: '搬到這', merge: '合併！', swap: '互換' }[kind], Math.round(S * .28), kind === 'merge' ? SUN : '#fff'); this.put(q, this.px(d.plot.x), this.py(d.plot.y < 1.25 && this.phone ? d.plot.y + .85 : d.plot.y - 1.12)); } this.base(); }
    const spell = d && d.on && d.k === 'spell' ? d.id : a && (a.k === 'crack' || a.k === 'extra') ? a.k : null, pt = d && d.on && d.k === 'spell' ? { x: d.x, y: d.y } : ptr;
    if (spell === 'crack' && pt) { const q = this.tile(pt.x, pt.y); this.range(q.x, q.y, 1.35, '#ff7b4f', t); } if (spell === 'extra') for (const s of G.stalls) if (s.def.kind !== 'support') { const X = this.px(s.x), Y = this.py(s.y - 1.05) + Math.sin(t * 6 + s.x) * 3; this.put(this.icon('extra'), X, Y, this.u * .7); }
    if (ui.prop && ui.prop.def.r) this.range(ui.prop.x, ui.prop.y, ui.prop.def.r, '#ff8fb0', t);
    const held = d && d.on && d.k === 'item', ip = held ? d : ptr; if (held || a && a.k === 'item') this.drawItem(held ? d.id : a.id, ip ? this.tile(ip.x, ip.y) : null, t);
    /* 選好攤位後：滑鼠指著、手指按著、或先點好的那一格，先擺一台半透明的給你看 */
    if (!(d && d.on)) { const q = this.aimOf(ui); if (q) show(q.type, 1, -1, 0, 0, q.plot); }
  }
  /* 道具會落在哪裡：跟引擎用同一個判斷，看到的就是結果 */
  drawItem(id, q, t) {
    const g = this.g, S = this.S, G = this.game, a = q && G.aimItem(id, q.x, q.y), k = .5 + .5 * Math.sin(t * 5); this.base();
    if (id === 'stand') { const box = (c, r, on) => { const z = S * (.42 + .02 * k), x = this.px(c + .5), y = this.py(r + .52); g.beginPath(); const h = z * this.row / S; g.roundRect ? g.roundRect(x - z, y - h, z * 2, h * 2, S * .12) : g.rect(x - z, y - h, z * 2, h * 2); g.fillStyle = on ? 'rgba(255,220,110,.6)' : `rgba(150,240,170,${.2 + .22 * k})`; g.fill(); g.lineWidth = S * (on ? .08 : .05); g.strokeStyle = on ? SUN : '#c9ffd2'; g.stroke(); }; for (let r = 0; r < 10; r++) for (let c = 0; c < 8; c++) if (G.freeTile(c, r)) box(c, r, a && a.c === c && a.r === r); }
    else if (id === 'ticket') { if (q) { this.range(q.x, q.y, NM.ITEMS.ticket.r, a ? SUN : '#cbbfd4', t); if (a) for (const f of a.list) this.put(this.icon('ticket'), this.px(f.x), this.py(f.y) - S * (.95 + .06 * k), this.u * .7); } }
    else if (id === 'candy') { if (a) this.blit(this.sprite('syrup', 112, 84, 56, 44, c => this.syrup(c)), this.px(a.x), this.py(a.y), 1, 1, 0, .72); }
    else if (id === 'ring' && a) this.blit(this.roundabout(), this.px(a.x), this.py(a.y - .02), 1, 1, 0, .78);
    this.base();
  }
}
NM.View = View; NM.WORLD_LOOK = WORLD;
})(typeof window !== 'undefined' ? window : globalThis);
