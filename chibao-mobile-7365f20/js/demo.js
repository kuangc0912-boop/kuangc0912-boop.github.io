/* 吃飽再走 — 會動的示範
 * 教學和攤位說明裡的小畫面。用真正的引擎和繪圖跑一小段路，所以看到的就是遊戲裡的效果，改了數值也會跟著變。
 */
(function (root) {
'use strict';
const NM = root.NM, STEP = 1 / 60, NONE = '        ', HAND = 'M14 3c3 0 5 2 5 5v11l2-1c3-1 5 0 6 2 3-1 5 0 6 2 4-1 7 1 7 5 0 9-3 15-12 16-8 1-12-3-16-9l-6-9c-2-4 2-6 5-4l3 3V8c0-3 0-5 0-5z';
const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
/* 兩種路：lane 是橫的一條街，攤位擺在上面；turn 是妖怪直直朝攤位走來再轉彎，看得出「一整排都吃到」 */
const ROAD = { lane: [[-1, 4], [9, 4]], turn: [[-1, 4], [5, 4], [5, 10]], home: [[-1, 4], [5, 4]],
  fork: { a: { p: [[-1, 4], [1, 4]], next: ['s', 'l'] }, s: { p: [[1, 4], [5, 4]], next: ['z'] }, l: { p: [[1, 4], [1, 2], [5, 2], [5, 4]], next: ['z'] }, z: { p: [[5, 4], [9, 4]] } } };
const ground = (road, plots, more) => ({ id: 'demo', name: '示範', world: 0, ...more, coins: 99999, hp: 1, slope: 0, nocards: true, unlock: [], waves: [road === 'fork' ? 'mky1' : 'gho1'], spawns: ['a'], edges: Array.isArray(ROAD[road]) ? { a: { p: ROAD[road] } } : ROAD[road],
  map: [NONE, NONE, NONE, plots, road === 'turn' ? '      o ' : road === 'fork' ? NONE : '########', NONE, NONE, NONE, NONE, NONE] });

/* 每一攤怎麼演：at 攤位格、x0 畫面左緣、foes 妖怪種類、n 一組幾位、in 同組間隔秒、gap 每組間隔秒、hp 食量倍率 */
const ACT = {
  boba: { at: [3, 3], x0: .6, foes: ['gho'], n: 1, gap: 1.75, hp: .62 },
  cutlet: { road: 'turn', at: [6, 4], x0: 1.2, foes: ['gho'], n: 4, in: .42, gap: 4.4, hp: .7 },
  ice: { at: [3, 3], x0: .6, foes: ['gho'], n: 4, in: .3, gap: 4.6, hp: .5 },
  stinky: { at: [3, 3], x0: .6, foes: ['gho'], n: 5, in: .55, gap: 5.2, hp: .36 },
  sausage: { at: [3, 3], x0: .6, foes: ['gho'], n: 1, gap: 1.75, hp: .8, luck: 1 },
  tanghulu: { road: 'turn', at: [6, 4], x0: .6, foes: ['gho'], n: 3, in: .5, gap: 4.2, hp: .72 },
  hotpot: { at: [5, 3], x0: .6, foes: ['ppr'], n: 7, in: .2, gap: 4.4, hp: 1.9 },
  soda: { at: [3, 3], x0: .6, foes: ['gho'], n: 5, in: .38, gap: 5, hp: .5 },
  egg: { at: [3, 3], x0: .6, foes: ['gho'], n: 3, in: 1.1, gap: 13, hp: .42, warm: 775 },
  hawker: { at: [3, 3], x0: .3, mate: [['boba', 2, 3], ['boba', 4, 3]], foes: ['gho'], n: 1, gap: 1.2, hp: 1.15,
    tick(d, dt) { if ((d.shout = (d.shout || .6) - dt) > 0) return; d.shout = 1.7; const v = d.view, h = d.ui.sel; v.ring(h.x, h.y, h.st.range, '#d8c1ff', { life: .8, w: .08 }); for (const s of d.game.stalls) if (s !== h) v.text('變快！', s.x, s.y - 1.05, { size: .28, c: '#fff', line: '#5a3f94', life: 1, pop: 1 }); } },
};
const COLS = 6.4, TOP = 2.02; /* 畫面大約幾格寬；攤位屋頂的高度 */

class Demo {
  /* cv 畫布；kind 是攤位名稱或 SCENE 裡的場景；host 是包住畫布的元素（場景要動到旁邊的卡片和手指時用） */
  constructor(cv, kind, o = {}) {
    this.cv = cv; this.kind = kind; this.host = o.host || cv.parentElement; this.view = new NM.View(cv); this.view.kick = () => {}; this.view.plain = 1; /* 示範裡直接寫效果，不寫隱藏菜單的名字 */ if (kind !== 'goal') this.view.drawGate = () => {}; this.view.fx = o.fx !== false; this.act = ACT[kind] || SCENE[kind]; this.cols = o.cols || this.act.cols || COLS; this.fit(); this.reset();
  }
  fit() {
    const W = this.cv.clientWidth || +this.cv.dataset.w, H = this.cv.clientHeight || +this.cv.dataset.h, S = Math.min(W / this.cols, H / (this.act.rows || 3.08)); this.W = W; this.H = H; const w = W / S, a = this.act, mid = (a.x0 ?? 0) + (a.cols || COLS) / 2;
    this.view.layout(W, H, { x: -(mid - w / 2) * S, y: H - (a.floor || 5.1) * S, w: 8 * S, h: 10 * S });
  }
  reset() {
    const a = this.act, g = this.game = new NM.Game({ stage: ground(a.road || 'lane', a.plots || NONE, a.ground), loadout: NM.STALL_ORDER.slice(), diff: 1, seed: a.seed || 7 }); g.phase = 'wave'; g.queue = [{ t: 1e9, type: 'gho', lane: 0, wave: 1 }]; g.wave = 1; g.lives = g.maxLives = a.lives || 1e6; this.t = 0; this.acc = 0; this.wait = .1; this.script = []; this.path = null; this.ui = {};
    this.view.setGame(g); this.view.motes.length = 0; if (a.at) { const s = this.put(this.kind, a.at[0], a.at[1]); this.ui.sel = s; for (const [t, c, r] of a.mate || []) this.put(t, c, r); if (a.luck) g.mod.dice = 1; } if (a.init) a.init(this); if (a.warm !== 0) for (let i = 0; i < (a.warm || 150); i++) this.step(true);
  }
  put(type, c, r, lv = 1, spec = -1) { const g = this.game, p = g.plotAt[c + ',' + r] || (g.plotAt[c + ',' + r] = { c, r, x: c + .5, y: r + .5, stall: null }), s = g.newStall(type, p, lv, 0); s.spec = spec; g.recalc(); s.cd = .1; return s; }
  foe(type, hp = 1, d = 0) { const g = this.game, f = g.spawn(type, g.spawns[0], d, 1, { hp }); f.off *= .35; return f; }
  step(quiet) {
    const g = this.game, a = this.act; this.t += STEP; if (a.foes && (this.wait -= STEP) <= 0) { this.wait = a.gap; for (let i = 0; i < a.n; i++) g.queue.unshift({ t: g.time + i * (a.in || 0), type: a.foes[i % a.foes.length], lane: 0, wave: 1, hp: a.hp }); g.queue.sort((x, y) => x.t - y.t); }
    /* 引擎出妖怪時不帶食量倍率，所以示範自己出 */
    while (g.queue.length && g.queue[0].t <= g.time) { const q = g.queue.shift(); this.foe(q.type, q.hp || 1); }
    while (this.script.length && this.script[0][0] <= this.t) this.script.shift()[1](this); if (a.tick) a.tick(this, STEP);
    g.lives = Math.max(g.lives, 1); g.step(STEP); if (g.phase !== 'wave') g.phase = 'wave'; const ev = g.ev; g.ev = []; if (!quiet) for (const e of ev) { if (e.t === 'leak' && this.kind !== 'goal') continue; this.view.on(e); if (a.on) a.on(this, e); }
  }
  frame(dt) {
    if (!this.cv.isConnected) return; this.acc += Math.min(dt, .05); let n = 0; while (this.acc >= STEP && n++ < 5) { this.step(); this.acc -= STEP; } if (this.act.loop && this.t > this.act.loop) this.reset(); this.view.flash = 0; this.view.draw(dt, this.ui); this.pins(); this.finger();
  }
  /* 畫面上的名牌：直接寫出這是什麼。[字, x, y, 透明度]，尖角朝下指著 (x, y) */
  pins() {
    const L = this.act.pins && this.act.pins(this); if (!L) return; const v = this.view, g = v.g, f = Math.max(12.5, v.S * .235); v.base(); g.save(); g.font = `900 ${f}px NMRound, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [s, x, y, a = 1] of L) if (a > .02) { const w = g.measureText(s).width + f, h = f * 1.62, k = f * .42, X = Math.max(w / 2 + 3, Math.min(this.W - w / 2 - 3, v.px(x))), Y = Math.max(h + k + 2, v.py(y)), P = Math.max(X - w / 2 + 9, Math.min(X + w / 2 - 9, v.px(x))); g.globalAlpha = Math.min(1, a); g.fillStyle = '#2b1a2e'; g.beginPath(); g.roundRect(X - w / 2, Y - k - h, w, h, h * .34); g.moveTo(P - k, Y - k - 1); g.lineTo(P, Y); g.lineTo(P + k, Y - k - 1); g.closePath(); g.fill(); g.fillStyle = '#fff4de'; g.fillText(s, X, Y - k - h / 2 + 1); }
    g.restore();
  }
  /* 手指照著路徑走：[秒, x, y, 是否按下] 座標是 host 裡的像素 */
  finger() {
    const h = this.host && this.host.querySelector('.fing'); if (!h) return; const P = this.path; if (!P || this.t > P[P.length - 1][0]) { h.style.opacity = 0; return; } let i = 0; while (i < P.length - 1 && P[i + 1][0] <= this.t) i++; const a = P[i], b = P[Math.min(i + 1, P.length - 1)], k = b === a ? 0 : ease((this.t - a[0]) / (b[0] - a[0])); h.style.opacity = this.t < P[0][0] ? 0 : 1;
    h.style.transform = `translate(${a[1] + (b[1] - a[1]) * k}px, ${a[2] + (b[2] - a[2]) * k}px) scale(${a[3] ? .84 : 1})`;
  }
  spot(c, r) { return [this.cv.offsetLeft + this.view.px(c + .5), this.cv.offsetTop + this.view.py(r + .5)]; }
  card(i) { const e = this.host.querySelectorAll('.card')[i]; let x = e.offsetWidth / 2, y = e.offsetHeight * .5, q = e; while (q && q !== this.host) { x += q.offsetLeft; y += q.offsetTop; q = q.offsetParent; } return [x, y]; }
}

/* 道具、地圖幫手的示範：妖怪一開始就在畫面邊上（d0），到點就用下去 */
const cast = (o, d, more) => { if (o.stall) d.put(...o.stall); d.script = [...o.foes.map(t => [t, () => { const f = d.foe('gho', o.hp, o.d0 ?? 1); if (o.start) f.hp = f.max * (1 - o.start); }]), ...more, ...(o.more || [])].sort((x, y) => x[0] - y[0]); };
const item = (id, t, at, o) => ({ x0: .2, warm: 0, ...o, foes: null, init(d) { cast(o, d, [[t - .9, () => { d.ui.arm = { k: 'item', id }; d.ui.ptr = { x: d.view.px(at[0]), y: d.view.py(at[1]) }; }], [t, () => { d.ui.arm = d.ui.ptr = null; d.game.useItem(id, ...at); }]]); } });
const prop = (k, t, at, o) => ({ x0: .1, warm: 0, ...o, ground: { ...o.ground, props: [{ k, at }] }, foes: null, init(d) { const p = d.game.props[0]; cast(o, d, [[t - .7, () => { d.ui.prop = p; }], [t, () => { d.ui.prop = null; d.game.useProp(p); }]]); } });
/* 教學用的場景 */
const SCENE = {
  /* 餵飽的付錢離開，沒餵飽的偷供品 */
  goal: { road: 'home', x0: -.1, cols: 6.5, lives: 6, warm: 60, seed: 3, pins: () => [['妖怪從這裡來', .75, 3.02], ['攤位', 2.5, 2.52], ['供桌', 5.42, 3.06]],
    init(d) { d.put('boba', 2, 3); d.n = 0; d.wait2 = 0; }, tick(d, dt) { if ((d.wait2 -= dt) > 0) return; d.wait2 = 1.5; const big = d.n++ % 4 === 2; d.foe(big ? 'fat' : 'gho', big ? .5 : .5); if (d.game.lives < 3) d.game.lives = 6; } },
  /* 先點攤位，再點格子 */
  place: { plots: ' o o o  ', x0: .1, warm: 0, loop: 9.6, pins: d => { const t = d.t, on = (a, b) => t > a && t < b ? Math.min(1, (t - a) * 6, (b - t) * 6) : 0, w = d.host.offsetWidth || d.W, X = i => (d.card(i)[0] - d.cv.offsetLeft - d.view.ox) / d.view.S, y = (d.H - 3 - d.view.oy) / d.view.S; return [['1 點攤位', X(0), y, on(.25, 1.35)], ['2 點格子', 1.5, 3.0, on(1.35, 2.7)], ['1 點攤位', X(1), y, on(2.9, 3.95)], ['2 點格子', 3.5, 3.0, on(3.95, 5.3)]]; },
    init(d) {
      const A = d.card(0), B = d.card(1), p = d.spot(1, 3), q = d.spot(3, 3), C = d.host.querySelectorAll('.card'), on = i => C.forEach((c, k) => c.classList.toggle('on', k === i)); on(-1); d.path = [[.2, A[0] + 50, A[1] + 30, 0], [.9, A[0], A[1], 0], [1, A[0], A[1], 1], [1.25, A[0], A[1], 0], [2.2, p[0], p[1], 0], [2.3, p[0], p[1], 1], [2.55, p[0], p[1], 0], [3.5, B[0], B[1], 0], [3.6, B[0], B[1], 1], [3.85, B[0], B[1], 0], [4.8, q[0], q[1], 0], [4.9, q[0], q[1], 1], [5.15, q[0], q[1], 0], [5.6, q[0] + 40, q[1] + 60, 0]];
      const pick = (t, i) => { on(i); d.ui.arm = { k: 'build', type: t }; }, set = (t, c) => { on(-1); d.ui.arm = null; const s = d.put(t, c, 3); d.view.on({ t: 'build', s }); }; d.script = [[1, () => pick('boba', 0)], [2.3, () => set('boba', 1)], [3.6, () => pick('cutlet', 1)], [4.9, () => set('cutlet', 3)], ...[4.3, 4.9, 5.5, 6.1, 6.7].map(t => [t, () => d.foe('gho', .55)])].sort((x, y) => x[0] - y[0]);
    } },
  /* 餵牠愛吃的；兩種口味會多一個效果 */
  taste: { x0: .3, seed: 5, warm: 90, pins: d => d.game.foes.filter(f => !f.gone && f.x > .2 && f.x < 1.95).slice(0, 1).map(f => [f.love === 'sweet' ? '愛吃甜的' : '愛吃鹹的', f.x, f.y - (f.type === 'fat' ? 1.0 : .82), Math.min(1, (f.x - .2) * 4, (1.95 - f.x) * 4)]), init(d) { d.put('boba', 2, 3); d.put('cutlet', 4, 3); d.n = 0; d.wait2 = 0; }, tick(d, dt) { if ((d.wait2 -= dt) > 0) return; d.wait2 = 1.5; d.foe(['mky', 'fat', 'mky'][d.n % 3], [1.1, .36, 1.1][d.n % 3]); d.n++; } },
  /* 岔路：平常走近路；遠路旁邊擺牠愛吃的，就會繞過去 */
  fork: { road: 'fork', x0: 0, cols: 6.8, rows: 4.95, floor: 5.2, warm: 0, loop: 13, pins: () => [['遠路', 5.25, 2.18], ['近路', 4.6, 3.68]],
    init(d) {
      const p = d.spot(3, 1), P = { c: 3, r: 1, x: 3.5, y: 1.5, stall: null }; d.view.openT = -99; d.path = [[2.6, p[0] + 80, p[1] + 90, 0], [3.7, p[0], p[1], 0], [4.9, p[0], p[1], 0], [5, p[0], p[1], 1], [5.3, p[0], p[1], 0], [5.9, p[0] + 80, p[1] + 60, 0]];
      d.script = [[3.7, () => { d.ui.arm = { k: 'build', type: 'boba' }; d.ui.plot = P; }], [5, () => { d.ui.arm = d.ui.plot = null; d.view.on({ t: 'build', s: d.put('boba', 3, 1) }); }], [5.15, () => d.view.text('改走這邊！', 3.5, 2.2, { size: .42, c: NM.Art.SUN, life: 1.8, pop: 1 })], ...[.1, .9, 1.7, 2.5, 3.3, 5.2, 6, 6.8, 7.6, 8.4, 9.2].map(t => [t, () => d.foe('mky', 1.6)])].sort((x, y) => x[0] - y[0]);
    } },
  /* ── 道具 ── (名稱, 幾秒時用, 用在哪裡, 其他) */
  ticket: item('ticket', 3.5, [3, 4.5], { road: 'home', x0: -.1, cols: 6.5, loop: 9, stall: ['boba', 2, 3], pins: d => [['供桌', 5.42, 3.06, d.t < 3.4 ? 1 : 0]], foes: [0, .4, .8, 1.2], hp: .9 }),
  candy: item('candy', 1.3, [3.5, 4.5], { loop: 8, stall: ['boba', 4, 3], pins: d => [['黏住 4 秒', 2.7, 3.0, d.game.foes.some(f => f.held > 0) ? 1 : 0]], foes: [0, .5, 1, 1.5, 2], hp: 1 }),
  ring: item('ring', 1.3, [3.5, 4.5], { loop: 9, stall: ['boba', 4, 3], pins: d => [['多繞 2 圈', 2.7, 3.0, d.game.foes.some(f => f.ring) ? 1 : 0]], foes: [0, .9, 1.8, 2.7, 3.6], hp: 1.5 }),
  stand: item('stand', 1.3, [3.5, 3.5], { loop: 7.4, pins: d => [['多一個攤位格', 3.5, 3.02, d.t > 1.4 && d.t < 2.8 ? 1 : 0]], foes: [0, .9, 1.8, 2.7, 3.6, 4.5], hp: .62, more: [[2.8, d => { if (d.game.plotAt['3,3']) d.view.on({ t: 'build', s: d.put('boba', 3, 3) }); }]] }),
  /* ── 地圖上的幫手 ── */
  pen: prop('pen', 1, [2, 3], { loop: 8, stall: ['boba', 4, 3], pins: d => [['每隻拉住 4 秒', 1.5, 2.9, d.game.foes.some(f => f.held > 0) ? 1 : 0]], foes: [0, .5, 1, 1.5, 2], hp: .9 }),
  chef: prop('chef', 1.1, [3, 3], { loop: 5.4, foes: [0, .4, .8, 1.2, 1.6], hp: 1, start: .9 }),
  train: prop('train', 1.6, [1, 3], { loop: 7, foes: [0, .4, .8, 1.2, 1.6], hp: 40, ground: { track: [[-1, 4], [8, 4]] } }),
  light: prop('light', 2.1, [1, 3], { loop: 8, stall: ['cutlet', 4, 3], foes: [0, .5, 1, 1.5, 2], hp: 1.2, pins: d => [['全部停住 4 秒', 2.6, 2.9, d.game.red > 0 && d.t > 3.5 ? 1 : 0]] }),
  fan: prop('fan', 2.6, [1, 3], { loop: 9, stall: ['boba', 4, 3], ground: { fog: 1 }, foes: [0, .8, 1.6, 2.4, 3.2, 4, 4.8, 5.6], hp: .9, more: [[0, d => { d.ui.sel = d.game.stalls[0]; }]], pins: d => [['範圍變小', 4.5, 2.5, d.t < 2.4 ? 1 : 0], ['範圍恢復', 4.5, 2.5, d.t > 3 && d.t < 5.4 ? 1 : 0]] }),
  /* 賺了錢就升級 */
  grow: { x0: .3, warm: 0, loop: 9.2,
    init(d) {
      const s = d.put('boba', 3, 3), p = d.spot(3, 3); d.path = [[.8, p[0] + 70, p[1] + 50, 0], [1.6, p[0], p[1], 0], [1.7, p[0], p[1], 1], [1.95, p[0], p[1], 0], [3.3, p[0], p[1], 0], [3.4, p[0], p[1], 1], [3.65, p[0], p[1], 0], [5, p[0], p[1], 0], [5.1, p[0], p[1], 1], [5.35, p[0], p[1], 0], [5.8, p[0] + 60, p[1] + 50, 0]];
      const up = (lv, spec = -1) => () => { s.lv = lv; s.spec = spec; d.game.recalc(); d.view.on({ t: 'upgrade', s }); }; d.script = [[1.7, up(2)], [3.4, up(3)], [5.1, up(4, 0)], ...[.1, .8, 1.5, 2.2, 2.9, 3.6, 4.3, 5, 5.6, 6.2, 6.8].map((t, i) => [t, () => d.foe('gho', .5 + i * .11)])].sort((x, y) => x[0] - y[0]);
    } },
};
NM.DEMOX = SCENE; NM.Demo = Demo; NM.HANDPATH = HAND; NM.DEMOS = Object.keys(ACT);
/* <canvas data-demo="boba"> 都換成會動的示範；回傳清單，畫面每一格都要呼叫 frame */
NM.playDemos = (el, o) => [...el.querySelectorAll('canvas[data-demo]')].map(c => new Demo(c, c.dataset.demo, { host: c.closest('.show') || c.parentElement, ...o }));
NM.demo = (kind, w, h, cls = '') => `<canvas class="demo ${cls}" data-demo="${kind}" data-w="${w}" data-h="${h}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`;
})(typeof window !== 'undefined' ? window : globalThis);
