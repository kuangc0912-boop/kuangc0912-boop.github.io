/* 吃飽再走 — 封面插畫、關卡地圖、介面上的小圖
 * 沿用 art.js 的角色，所以整個遊戲只有一套畫風。
 */
(function (root) {
'use strict';
const NM = root.NM, A = NM.Art, TAU = Math.PI * 2, { INK, CREAM, RED, SUN } = A;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const DPR = () => clamp(root.devicePixelRatio || 1, 1, 2);

/* ───────── 介面小圖：ART('foe:gho:0') → 畫進 <canvas data-art> ─────────
 * [寬, 高, 原點 x, 原點 y] 是取景框，單位同 art.js */
const FRAME = { foe: [72, 72, 36, 67], boss: [118, 112, 59, 103], stall: [84, 116, 42, 110], hero: [84, 84, 42, 79], icon: [42, 42, 21, 21], food: [48, 48, 24, 42], shot: [44, 44, 22, 22], bust: [44, 44, 22, 66] };
function drawArt(cv) {
  const [kind, id, p, q, s] = cv.dataset.art.split(':'), f = FRAME[kind === 'foe' && NM.FOES[id].boss ? 'boss' : kind], w = cv.clientWidth || +cv.dataset.w || 40, h = cv.clientHeight || +cv.dataset.h || w, d = DPR();
  cv.width = Math.round(w * d); cv.height = Math.round(h * d); const g = cv.getContext('2d'), k = Math.min(w / f[0], h / f[1]) * d; g.translate(cv.width / 2 + (f[2] - f[0] / 2) * k, cv.height / 2 + (f[3] - f[1] / 2) * k); g.scale(k, k);
  if (kind === 'foe') { if (p === 'x') { silhouette(g, () => A.Y[id](g, 0), cv); } else A.Y[id](g, +p || 0); } else if (kind === 'stall') A.stall(g, id, +p || 1, q === undefined || q === '' ? -1 : +q, s || 'classic');
  else if (kind === 'hero' || kind === 'bust') A.H[id](g, +p || 0); else if (kind === 'icon') A.I[id](g, p === '1'); else if (kind === 'food') A.FOOD[id](g); else if (kind === 'shot') A.SHOT[id](g);
}
function silhouette(g, fn, cv) { fn(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#b39f92'; g.fillRect(0, 0, cv.width, cv.height); g.restore(); }
/* 窄的格子用：一個子句當一塊，放不下才在塊裡面換行，標點不會跑到行首 */
NM.cl = s => s.match(/[^，。：！]+[，。：！]?/g).map(x => `<span class="cl">${x}</span>`).join('');
/* 數字前後的空格改成不會斷行的，「4 格」才不會被拆成兩行 */
function glue(el) { const w = document.createTreeWalker(el, 4); for (let t; (t = w.nextNode());) if (/\d/.test(t.data)) t.data = t.data.replace(/([\u4e00-\u9fff]) (?=[\d+−×])/g, '$1\u00a0').replace(/([\d%]) (?=[\u4e00-\u9fff])/g, '$1\u00a0'); }
NM.redraw = () => document.querySelectorAll('canvas[data-art]').forEach(drawArt);
NM.paintArt = el => { el.querySelectorAll('canvas[data-art]').forEach(drawArt); glue(el); };
NM.art = (key, w, h = w, cls = '') => `<canvas class="ar ${cls}" data-art="${key}" data-w="${w}" data-h="${h}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`;

/* ───────── 標題字 ───────── */
function title(g, cx, y, z, t = 0) {
  const s = '吃飽再走', rot = [-.09, .05, -.05, .08], dy = [4, -5, 3, -3]; g.font = `900 ${z}px ${A.SIGNFONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const pass = fn => [...s].forEach((c, i) => { g.save(); g.translate(cx + (i - 1.5) * z * 1.03, y + dy[i] * z / 84 + Math.sin(t * 1.6 + i * .9) * z * .016); g.rotate(rot[i]); fn(c); g.restore(); });
  pass(c => { g.lineWidth = z * .36; g.strokeStyle = INK; g.strokeText(c, 0, z * .07); }); pass(c => { g.lineWidth = z * .19; g.strokeStyle = A.RED2; g.strokeText(c, 0, z * .075); }); pass(c => { g.lineWidth = z * .19; g.strokeStyle = RED; g.strokeText(c, 0, 0); });
  g.font = `400 ${z}px ${A.SIGNFONT}`; pass(c => { g.lineWidth = z * .05; g.strokeStyle = g.fillStyle = CREAM; g.strokeText(c, 0, 0); g.fillText(c, 0, 0); });
}

/* ───────── 封面 ───────── */
class Poster {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.t = 0; this.food = null; this.nextFood = .8; this.chew = 0; this.crumbs = []; this.line = ['gho', 'mky', 'ppr', 'jsh', 'fat', 'wtr', 'hat', 'pky', 'chr', 'fsh', 'lin']; }
  /* 畫面高的用直的封面，矮的和電腦用橫的 */
  static kind(W, F) { return F < W ? 'h' : 'v'; }
  /* floor = 下方面板的上緣（插畫畫到這裡為止） */
  layout(W, H, floor) {
    const d = DPR(); this.W = W; this.H = H; this.F = floor; this.d = d; this.cv.width = W * d; this.cv.height = H * d; this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    let kind = Poster.kind(W, floor), im = NM.Pics.cover(kind); if (!im) { const o = kind === 'v' ? 'h' : 'v'; if ((im = NM.Pics.covers[o])) kind = o; } this.pic = !!im; if (im) return this.paintCover(im, kind); /* 兩張封面都還沒到，先用下面程式畫的 */
    const wide = W / floor > 1.15; this.u = clamp(wide ? floor / 540 : Math.min(W / 390, floor / 470), .55, 1.9); const u = this.u; this.ground = floor - 86 * u; this.z = Math.min(W * .21, 92 * u * (wide ? 1.12 : 1), floor * .24); this.ty = Math.max(this.z * .92, floor * .125 + (wide ? 8 : 26) * u);
    const under = this.ty + this.z * 1.12; this.mk = clamp((this.ground - under + 34 * u) / 92, .8 * u, 3.1 * u); this.my = this.ground + 22 * u; this.cache = {}; this.back = mk(W * d, H * d); this.front = mk(W * d, H * d); this.paintBack(); this.paintFront();
  }
  /* 封面圖：標題在圖的上面，所以從上緣對齊；太寬的螢幕，兩邊用鏡射的圖接下去再壓暗 */
  paintCover(im, kind) {
    const { W, H, F, d } = this, iw = im.naturalWidth, ih = im.naturalHeight, k = kind === 'v' ? Math.max(W / iw, F / ih) : Math.min(Math.max(W / iw, F / ih), F / (ih * .86)), x = (W - iw * k) / 2, w = iw * k, h = ih * k, up = kind === 'v' ? clamp(h * .775 - F, 0, h * .048) : 0; /* up：直的封面在矮一點的手機上往上移，角色的臉才不會被面板切到 */
    this.back = mk(W * d, H * d); const g = this.back.getContext('2d'); g.scale(d, d); g.fillStyle = '#0b3038'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
    if (x > .5) for (const s of [0, 1]) { g.save(); g.translate(s ? x + w : x, 0); g.scale(-1, 1); g.drawImage(im, s ? -w : 0, 0, w, h); g.restore(); const e = s ? x + w : x, l = g.createLinearGradient(e, 0, s ? e + Math.max(x, 60) : 0, 0); l.addColorStop(0, 'rgba(6,28,36,.12)'); l.addColorStop(1, 'rgba(6,28,36,.86)'); g.fillStyle = l; g.fillRect(s ? e : 0, 0, x, F); }
    g.drawImage(im, x, -up, w, h);
    /* 燈籠會一亮一暗，花瓣會飄 */
    const L = kind === 'v' ? [[52, 155, 1.5], [970, 152, 1.5], [18, 728], [70, 750], [828, 758], [867, 755], [914, 755], [962, 748], [1003, 732]] : [[52, 155, 1.5], [1480, 145, 1.5], [26, 540], [95, 558], [523, 600], [573, 605], [1174, 572], [1235, 567], [1281, 560], [1324, 553], [1366, 560], [1455, 562], [1512, 540]];
    this.lamps = L.map(([a, b, r = 1], i) => [x + a * k, b * k - up, 84 * r * k, i]); const G = this.glow = mk(64, 64), q = G.getContext('2d'), c = q.createRadialGradient(32, 32, 0, 32, 32, 32); c.addColorStop(0, 'rgba(255,170,70,.75)'); c.addColorStop(.4, 'rgba(255,130,50,.3)'); c.addColorStop(1, 'rgba(255,110,40,0)'); q.fillStyle = c; q.fillRect(0, 0, 64, 64);
    const n = clamp(Math.round(W * F / 26000), 8, 26); if (!this.petals || this.petals.length !== n) this.petals = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: .03 + Math.random() * .035, s: .7 + Math.random() * .7, p: Math.random() * 6, r: .6 + Math.random() }));
  }
  drawCover(dt) {
    const { g, W, H, F, d } = this, t = this.t += dt; g.setTransform(d, 0, 0, d, 0, 0); g.drawImage(this.back, 0, 0, W, H); g.save(); g.beginPath(); g.rect(0, 0, W, F); g.clip();
    g.globalCompositeOperation = 'lighter'; for (const [x, y, r, i] of this.lamps) { g.globalAlpha = .34 + .2 * Math.sin(t * 1.7 + i * 2.1) + .08 * Math.sin(t * 7.3 + i); g.drawImage(this.glow, x - r, y - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const z = clamp(W / 62, 5.5, 9); for (const p of this.petals) { p.y += p.v * dt; if (p.y > 1.04) { p.y = -.04; p.x = Math.random(); } const x = (p.x + Math.sin(t * .5 * p.r + p.p) * .035) * W, y = p.y * F, a = t * p.r + p.p, s = z * p.s; g.save(); g.translate(x, y); g.rotate(a); g.scale(1, .45 + .4 * Math.abs(Math.sin(a * 1.3))); g.fillStyle = '#ffc4d4'; g.strokeStyle = 'rgba(150,50,84,.75)'; g.lineWidth = s * .13; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * .3, -s * .8, s * .9, -s * .22); g.lineTo(s * .66, 0); g.lineTo(s * .9, s * .22); g.quadraticCurveTo(-s * .3, s * .8, -s, 0); g.fill(); g.stroke(); g.restore(); }
    g.restore();
  }
  paintBack() {
    const g = this.back.getContext('2d'), { W, F, u, d } = this; g.scale(d, d); g.fillStyle = '#144a45'; g.fillRect(0, 0, W, this.H); const r = new NM.RNG(9);
    for (let i = 0; i < W / 9; i++) { g.fillStyle = 'rgba(255,240,200,.55)'; g.beginPath(); g.arc(r.range(0, W), r.range(0, F * .5), r.range(.6, 1.6) * u, 0, TAU); g.fill(); }
    /* 月亮與祥雲 */
    const my = this.my - 74 * this.mk, R = Math.min(68 * this.mk, W * .47); g.fillStyle = '#1b5d55'; g.beginPath(); g.arc(W / 2, my, R * 1.2, 0, TAU); g.fill(); g.fillStyle = '#ffdf9a'; g.beginPath(); g.arc(W / 2, my, R, 0, TAU); g.fill(); g.fillStyle = '#f6cd80'; for (const [x, y, q] of [[-.62, -.3, .13], [.55, -.52, .1], [.72, -.05, .08], [-.72, .16, .07]]) { g.beginPath(); g.arc(W / 2 + x * R, my + y * R, q * R, 0, TAU); g.fill(); }
    const cloud = (y, c, s, off) => { g.fillStyle = c; g.beginPath(); g.moveTo(-60, F); g.lineTo(-60, y); for (let x = -60 + off; x < W + 120; x += s * 1.55) g.arc(x, y, s, Math.PI, 0); g.lineTo(W + 120, F); g.fill(); }; cloud(this.ground - 74 * u, '#1c655b', 40 * u, 0); cloud(this.ground - 34 * u, '#247a6b', 32 * u, 22 * u);
  }
  paintFront() {
    const g = this.front.getContext('2d'), { W, F, u, d, ground: G } = this; g.scale(d, d); const put = (fn, x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); fn(g); g.restore(); };
    /* 燈籠串 */
    const n = Math.max(5, Math.round(W / (86 * u)) | 1), y0 = this.ty + this.z * .86; g.strokeStyle = INK; g.lineWidth = 2.4 * u; g.beginPath(); g.moveTo(-20, y0); for (let i = 1; i <= n; i++) { const a = (i - 1) / n * (W + 40) - 20, b = i / n * (W + 40) - 20; g.quadraticCurveTo((a + b) / 2, y0 + 17 * u, b, y0); } g.stroke();
    this.lanterns = []; for (let i = 0; i < n; i++) this.lanterns.push([(i + .5) / n * (W + 40) - 20, y0 + 8 * u, i]);
    /* 街屋、地面、攤位 */
    const houses = ['shop', 'tea', 'shop', 'hut', 'shop', 'tea']; for (let s = -1; s <= 1; s += 2) for (let i = 0; i * 140 * u < W / 2; i++) { const x = W / 2 + s * (158 + i * 134) * u; put(q => A.D[houses[(i * 2 + (s > 0 ? 1 : 0)) % 6]](q, (i + (s > 0 ? 1 : 2)) % 3), x, G + 8 * u, 2.05 * u); }
    g.fillStyle = '#1c5b4e'; g.fillRect(0, G + 4 * u, W, F - G); g.fillStyle = '#2f8f7a'; g.fillRect(0, G + 8 * u, W, F - G); g.fillStyle = '#c4955c'; g.fillRect(0, G + 38 * u, W, F - G); g.fillStyle = '#ecce9d'; g.fillRect(0, G + 42 * u, W, F - G); g.strokeStyle = 'rgba(140,84,40,.32)'; g.lineWidth = 1.6 * u; g.beginPath(); for (let y = G + 56 * u, k = 0; y < F + 20; y += 14 * u, k++) { g.moveTo(0, y); g.lineTo(W, y); for (let x = (k & 1) * 17 * u; x < W; x += 34 * u) { g.moveTo(x, y); g.lineTo(x, y + 14 * u); } } g.stroke();
    const types = ['boba', 'cutlet', 'ice', 'sausage', 'tanghulu', 'hotpot', 'soda', 'stinky']; this.stalls = []; for (let i = 0; i < 8; i++) { const s = i & 1 ? 1 : -1, x = W / 2 + s * (116 + (i >> 1) * 122) * u; if (x < -50 * u || x > W + 50 * u) continue; this.stalls.push([x, G + 34 * u - 100 * u, types[i]]); g.fillStyle = 'rgba(255,214,130,.30)'; g.beginPath(); g.ellipse(x, G + 38 * u, 74 * u, 20 * u, 0, 0, TAU); g.fill(); put(q => A.stall(q, types[i], 3 + (i < 2 ? 1 : 0), i < 2 ? 0 : -1, 'classic'), x, G + 38 * u, 1.36 * u); }
  }
  sp(key, w, h, ax, ay, k, fn) { let s = this.cache[key]; if (!s) { const q = k * this.d * 1.05, c = mk(w * q, h * q), g = c.getContext('2d'); g.scale(q, q); g.translate(ax, ay); fn(g); s = this.cache[key] = { c, w, h, ax, ay }; } return s; }
  put(s, x, y, k, kx = 1, rot = 0) { const g = this.g; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(k * kx, k); g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); g.restore(); }
  draw(dt) {
    if (this.pic) return this.drawCover(dt); const { g, W, u, d, F } = this; if (!this.back) return; const t = this.t += dt; g.setTransform(d, 0, 0, d, 0, 0); g.drawImage(this.back, 0, 0, W, this.H);
    /* 餓到爬上屋頂的饕餮，一直在接食物 */
    if (this.chew > 0) this.chew -= dt; const m = this.food && this.food.t > .5 || this.chew > 0 ? 1 : 0, mk1 = this.mk; this.put(this.sp('tao' + m, 140, 124, 70, 112, mk1, q => A.Y.tao(q, m)), W / 2, this.my + Math.sin(t * 1.3) * 3 * u, mk1, 1 + (this.chew > 0 ? Math.sin(t * 26) * .012 : 0));
    if (!this.food && (this.nextFood -= dt) <= 0 && this.stalls.length) { const s = this.stalls[(Math.random() * Math.min(4, this.stalls.length)) | 0]; this.food = { x: s[0], y: s[1], k: s[2], t: 0 }; }
    g.drawImage(this.front, 0, 0, W, this.H);
    for (const [x, y, i] of this.lanterns) this.put(this.sp('lan', 26, 44, 13, 4, u, q => { A.L(q, 'M0,0 v8', INK, 2); A.T(q, A.E(0, 19, 9.5, 11), '#ff5240', '#c22f20', { lw: 2.6 }); A.F(q, A.E(-3, 16, 2.4, 4.4), '#ffb59c'); A.F(q, A.R(-5, 6.5, 10, 3.4, 1), SUN); A.F(q, A.R(-5, 28, 10, 3.4, 1), SUN); A.L(q, 'M0,31 v6', SUN, 2.4); }), x, y, u, 1, Math.sin(t * 1.5 + i) * .1);
    /* 遊行的妖怪 */
    const n = Math.min(this.line.length, Math.ceil(W / (62 * u)) + 1), span = Math.max(W + 120 * u, n * 66 * u), gy = F - 13 * u; for (let i = 0; i < n; i++) { const x = ((i * span / n + t * 24 * u) % span) - 60 * u, ty = this.line[i], b = Math.abs(Math.sin(t * 5 + i * 1.7)); this.put(this.sp('f' + ty, 92, 86, 46, 78, 1.02 * u, q => A.Y[ty](q, 0)), x, gy - b * 5 * u, 1.02 * u, 1, Math.sin(t * 5 + i * 1.7) * .05); }
    if (this.food) { const f = this.food; f.t += dt; const k = Math.min(1, f.t / .85), x = f.x + (W / 2 - f.x) * k, y = f.y + (this.my - 34 * mk1 - f.y) * k - Math.sin(k * Math.PI) * 80 * u; this.put(this.sp('o' + f.k, 60, 60, 30, 46, 1.1 * u, q => A.FOOD[f.k](q)), x, y, 1.1 * u * (1 - .35 * k), 1, k * 5); if (k >= 1) { this.food = null; this.nextFood = 1 + Math.random(); this.chew = .55; for (let i = 0; i < 9; i++) this.crumbs.push({ x: W / 2 + (Math.random() - .5) * 40 * u, y, vx: (Math.random() - .5) * 150 * u, vy: -Math.random() * 130 * u, t: 0, c: [CREAM, SUN, '#e0a044'][i % 3] }); } }
    this.crumbs = this.crumbs.filter(c => (c.t += dt) < .7); for (const c of this.crumbs) { c.vy += 420 * u * dt; c.x += c.vx * dt; c.y += c.vy * dt; g.fillStyle = c.c; g.strokeStyle = INK; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(c.x, c.y, 3.4 * u, 0, TAU); g.fill(); g.stroke(); }
    const a = Math.max(0, Math.sin(t * 2.2)); this.put(this.sp('ama' + (a > .6 ? 1 : 0), 104, 96, 52, 88, 1.9 * u, q => A.H.ama(q, a > .6 ? .6 : 0)), W / 2, F - 2 * u, 1.86 * u, 1 + Math.sin(t * 2.2) * .008); title(g, W / 2, this.ty, this.z, t);
    const s = '台灣妖怪夜市塔防', z = Math.max(13, this.z * .2); g.font = `900 ${z}px ${A.SIGNFONT}`; const w = g.measureText(s).width + z * 1.6, y = this.ty + this.z * .74; g.fillStyle = INK; g.beginPath(); g.roundRect ? g.roundRect(W / 2 - w / 2 - 3, y - z * .82 - 3, w + 6, z * 1.64 + 7, z * .5) : g.rect(W / 2 - w / 2 - 3, y - z * .82 - 3, w + 6, z * 1.64 + 7); g.fill(); g.fillStyle = SUN; g.beginPath(); g.roundRect ? g.roundRect(W / 2 - w / 2, y - z * .82, w, z * 1.64, z * .4) : g.rect(W / 2 - w / 2, y - z * .82, w, z * 1.64); g.fill(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, W / 2, y + z * .06);
  }
}

/* ───────── 關卡地圖 ───────── */
const SEC = 424, TOP = 26, SIDE = [-.17, .19, .16], STEP = 116;
/* 每個夜市預設三關，多一關就多一格高；奇偶夜市左右鏡射，頭目站在每個夜市最後一關的對面 */
const perWorld = i => NM.STAGES.filter(s => s.world === i).length, secH = i => SEC + Math.max(0, perWorld(i) - 3) * STEP;
const secTop = i => { let y = TOP; for (let k = 0; k < i; k++) y += secH(k); return y; };
function mapNodes(W) { const cx = W / 2, w = Math.min(W, 600); return NM.STAGES.map((s, n) => { const k = NM.STAGES.slice(0, n).filter(o => o.world === s.world).length; return { s, n, k, last: k === perWorld(s.world) - 1, x: cx + SIDE[k % 3] * w * (s.world & 1 ? -1 : 1), y: secTop(s.world) + 118 + k * STEP }; }); }
const mapHeight = () => secTop(NM.WORLDS.length) + 40;
function paintMap(cv, W, save) {
  const H = mapHeight(), d = Math.min(DPR(), Math.sqrt(12e6 / (W * H))), nodes = mapNodes(W); cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; const g = cv.getContext('2d'); g.scale(d, d); g.lineCap = g.lineJoin = 'round'; const LOOK = NM.WORLD_LOOK, r = new NM.RNG(2024);
  NM.WORLDS.forEach((w, i) => { const c = LOOK[i], y = secTop(i) - 26; g.fillStyle = c.edge; wavy(g, W, y - 5, H); g.fillStyle = c.ground; wavy(g, W, y, H); g.fillStyle = c.shade; for (let k = 0; k < W / 26 * secH(i) / SEC; k++) { g.globalAlpha = .6; g.beginPath(); g.ellipse(r.range(0, W), y + r.range(40, secH(i)), r.range(26, 70), r.range(10, 24), 0, 0, TAU); g.fill(); } g.globalAlpha = 1; });
  /* 夜色：每個夜市往下漸暗，左右兩邊再暗一點 */
  NM.WORLDS.forEach((w, i) => { const y = secTop(i) - 26, l = g.createLinearGradient(0, y, 0, y + secH(i)); l.addColorStop(0, 'rgba(14,14,46,.10)'); l.addColorStop(1, 'rgba(14,14,46,.34)'); g.fillStyle = l; g.fillRect(0, i ? y : 0, W, i === NM.WORLDS.length - 1 ? H - y : secH(i) + (i ? 0 : y)); });
  { const q = Math.min(150, W * .3); for (const e of [0, W]) { const l = g.createLinearGradient(e, 0, e ? W - q : q, 0); l.addColorStop(0, 'rgba(12,12,40,.34)'); l.addColorStop(1, 'rgba(12,12,40,0)'); g.fillStyle = l; g.fillRect(e ? W - q : 0, 0, q, H); } }
  const open = nodes.findIndex(o => !save.stars[o.s.id]), end = nodes.length - 1, last = save.all || open < 0 ? end : open, path = to => { const p = new Path2D(); p.moveTo(nodes[0].x, -20); const P = [{ x: nodes[0].x + 30, y: -20 }, ...nodes.slice(0, to + 1)]; if (to === end) P.push({ x: W / 2, y: H + 30 }); p.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], m = (a.y + b.y) / 2; p.bezierCurveTo(a.x, m, b.x, m, b.x, b.y); } return p; };
  const full = path(end), st = (p, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); }; st(full, 'rgba(20,10,30,.45)', 40); st(full, '#8a7a72', 32); st(full, '#a59488', 25); const done = path(last); st(done, '#7a4a2a', 36); st(done, '#ecce9d', 26); g.setLineDash([1, 13]); st(done, 'rgba(140,84,40,.5)', 5); g.setLineDash([]);
  /* 佈景：避開節點與道路 */
  const items = [], near = (x, y, q) => items.some(o => Math.abs(o.x - x) < q && Math.abs(o.y - y) < q * .8), roadX = y => { let a = nodes[0], b = nodes[0]; for (const n of nodes) { if (n.y <= y) a = n; if (n.y >= y) { b = n; break; } b = n; } if (a === b) return a.x; const k = (y - a.y) / (b.y - a.y); return a.x + (b.x - a.x) * (k * k * (3 - 2 * k)); };
  NM.WORLDS.forEach((w, i) => { const c = LOOK[i], y0 = secTop(i), h = secH(i); for (let k = 0; k < (26 + W / 26) * h / SEC; k++) { const x = r.range(14, W - 14), y = r.range(y0 + 66, y0 + h - 6), rx = roadX(y), big = r.chance(.62); if (x < 170 && y < y0 + 92 || Math.abs(x - rx) < (big ? 92 : 76) || nodes.some(n => Math.abs(n.x - x) < 98 && y > n.y - 44 && y < n.y + 74) || near(x, y, big ? 62 : 44)) continue; items.push({ x, y, k: big ? (r.chance(.24) ? c.house : r.pick(c.trees)) : r.pick(c.bits), s: big ? 1.05 : .84, v: r.int(3) }); } });
  nodes.forEach(n => { if (!n.last) return; const boss = ['kng', 'tig', 'nia', 'tao', 'snk', 'niu', 'eel', 'shk'][n.s.world], side = n.x < W / 2 ? 1 : -1; items.push({ x: clamp(n.x + side * 150, 64, W - 64), y: n.y + 34, boss, mood: save.stars[n.s.id] ? 2 : 0, s: 1.02 }); });
  /* 掛著燈籠的樹、路燈、茶樓、大樓，旁邊有一圈光 */
  const GLOW = { tree: [16, -18, 46], lamp: [-3, -40, 56], tea: [0, -24, 60], hut: [0, -20, 44], shop: [0, -22, 54], sta: [0, -22, 48], mall: [0, -34, 58, '255,120,190'], sky: [0, -24, 50], slamp: [-6, -44, 46], wisp: [0, -12, 34, '120,255,225'], lotus: [0, -8, 40] }, glow = (x, y, q, c, a) => { const l = g.createRadialGradient(x, y, 0, x, y, q); l.addColorStop(0, `rgba(${c},${a})`); l.addColorStop(.45, `rgba(${c},${a * .42})`); l.addColorStop(1, `rgba(${c},0)`); g.fillStyle = l; g.fillRect(x - q, y - q, q * 2, q * 2); };
  items.sort((a, b) => a.y - b.y); const show = items.filter(o => o.boss || !items.some(b => b.boss && Math.abs(b.x - o.x) < 76 && Math.abs(b.y - 30 - o.y) < 70)); for (const o of show) { const L = o.boss ? null : GLOW[o.k]; if (L) glow(o.x + L[0] * o.s, o.y + L[1] * o.s + 10, L[2] * 1.25, L[3] || '255,160,74', .34); }
  for (const o of show) { g.save(); g.translate(o.x, o.y); g.scale(o.s, o.s); if (o.boss) { A.F(g, A.E(0, 0, 42, 11), 'rgba(20,14,34,.3)'); A.Y[o.boss](g, o.mood); } else A.D[o.k](g, o.v); g.restore(); }
  return { H, nodes };
}
function wavy(g, W, y, H) { g.beginPath(); g.moveTo(0, H); g.lineTo(0, y); for (let x = 0; x < W + 40; x += 40) g.quadraticCurveTo(x + 20, y - 15, x + 40, y); g.lineTo(W, H); g.fill(); }

/* ───────── 夾娃娃機小動畫 ───────── */
class ClawAnim {
  constructor(cv) { this.cv = cv; this.t = 9; }
  start(type, lv) { this.t = 0; this.type = type; this.lv = lv; }
  draw(dt) {
    const c = this.cv, d = DPR(), w = c.clientWidth || 92, h = c.clientHeight || 84; if (c.width !== w * d) { c.width = w * d; c.height = h * d; } const g = c.getContext('2d'); g.setTransform(d * w / 92, 0, 0, d * h / 84, 0, 0); this.t += dt; const t = this.t;
    A.T(g, A.R(3, 3, 86, 78, 9), '#ff7fa8', '#c94476'); A.T(g, A.R(10, 9, 72, 52, 5), '#dff4fb', '#b5dfee', { lw: 2.6 }); g.save(); g.clip(A.R(10, 9, 72, 52, 5));
    const balls = [[18, 56, '#ffc530'], [32, 57, '#e5412d'], [46, 56, '#3f86d6'], [60, 57, '#58c36a'], [74, 56, '#ff9dbd'], [25, 47, '#58c36a'], [40, 47, '#ff9dbd'], [55, 47, '#ffc530'], [68, 47, '#e5412d']]; const x = t < .35 ? 20 + t / .35 * 26 : 46, y = t < .35 ? 12 : t < .7 ? 12 + (t - .35) / .35 * 26 : t < 1.1 ? 38 - (t - .7) / .4 * 26 : 12, grab = t > .7 && t < 1.5;
    balls.forEach(([a, b, q], i) => { if (i === 6 && t > .7 && t < 9) return; A.T(g, A.E(a, b, 7.6), q, null, { lw: 2 }); A.F(g, A.E(a - 2, b - 2.6, 2), 'rgba(255,255,255,.75)'); }); const cx = t >= 9 ? 46 + Math.sin(t * 1.6) * 16 : x, cy = t >= 9 ? 12 : y; A.L(g, `M${cx},0 V${cy}`, INK, 4); A.T(g, A.R(cx - 6, cy - 3, 12, 6, 2), '#cfd6e0', '#8f9bb0', { lw: 2 }); const o = grab ? 6 : 10; A.L(g, `M${cx - 4},${cy + 3} q${-o + 2},5 ${-o + 5},11 M${cx + 4},${cy + 3} q${o - 2},5 ${o - 5},11`, INK, 4.4); A.L(g, `M${cx - 4},${cy + 3} q${-o + 2},5 ${-o + 5},11 M${cx + 4},${cy + 3} q${o - 2},5 ${o - 5},11`, '#e4e9f1', 2); if (grab) A.T(g, A.E(cx, cy + 12, 7.6), ['', '#ff9dbd', '#ffc530', '#e5412d'][this.lv] || SUN, null, { lw: 2 }); g.restore();
    A.T(g, A.R(12, 65, 68, 11, 3), CREAM, '#d9c49a', { lw: 2.2 }); A.word(g, '夾夾樂', 46, 71, 9.5, '#c94476');
  }
  get busy() { return this.t < 1.2; }
}
Object.assign(NM, { MAP: { SEC, TOP, top: secTop }, Poster, ClawAnim, mapNodes, mapHeight, paintMap, drawTitle: title });
})(typeof window !== 'undefined' ? window : globalThis);
