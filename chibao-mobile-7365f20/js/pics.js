/* 吃飽再走 — 圖檔
 * 開場時把 img/ 的圖載進來，換掉 art.js 用程式畫的版本。每張圖的原點和比例都和 art.js 一樣，所以其他檔案照原本的方式呼叫就好。
 * 圖還沒到、或是載不到的時候，自動用程式畫的版本，遊戲照樣能玩。
 */
(function (root) {
'use strict';
const NM = root.NM, A = NM.Art, D = NM.PIC, F = D.frames, IM = {};
/* 過年封面：除夕前一週到元宵節。網址加 ?cny=1 可以先看，?cny=0 看平常的 */
const CNY = ['2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03'];
NM.isCNY = (now = new Date(), q = root.location ? root.location.search : '') => { const m = /[?&]cny=([01])/.exec(q); if (m) return m[1] === '1'; const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return CNY.some(s => { const [y, a, b] = s.split('-'), d = Math.round((t - new Date(y, a - 1, b)) / 864e5); return d >= -7 && d <= 14; }); };
const NY = NM.isCNY() && D.cover['v-ny'] ? '-ny' : '';
const load = (src, again = 1) => new Promise((ok, no) => {
  const i = new Image(); i.decoding = 'async'; i.onload = () => { const y = () => ok(i); i.decode ? i.decode().then(y, y) : y(); };
  i.onerror = () => again ? setTimeout(() => load(src, 0).then(ok, no), 1200) : no(new Error('圖載不到：' + src)); i.src = src;
});
const P = NM.Pics = {
  ny: !!NY, on: false, off: false, done: 0, all: 4, hook: null, covers: {}, maps: new Map(), busy: {},
  tell(what) { if (P.hook) P.hook(what); },
  /* 角色、攤位、圖示：三張都到了才一起換，畫面不會新舊混在一起 */
  start() { if (P.job || P.off) return P.job; return P.job = Promise.all(Object.keys(D.sheets).map(k => load(D.sheets[k]).then(i => { IM[k] = i; P.done++; }))).then(() => { P.on = true; P.tell('art'); }).catch(() => {}); },
  cover(k) { if (P.off) return null; if (P.covers[k]) return P.covers[k]; if (!P.busy[k]) P.busy[k] = load(D.cover[k + NY]).then(i => { P.covers[k] = i; P.done++; P.tell('cover'); }).catch(() => {}); return null; },
  /* 每一關的地面。圖的邊緣做成漸層，和外面用程式畫的地面接在一起 */
  map(id) {
    const m = D.maps[id]; if (!m || P.off) return null; const got = P.maps.get(id); if (got) return got;
    if (!P.busy['m' + id]) P.busy['m' + id] = load(m.src).then(i => {
      const c = document.createElement('canvas'), W = c.width = i.naturalWidth, H = c.height = i.naturalHeight, g = c.getContext('2d'), q = W / 8 * .34; g.drawImage(i, 0, 0); g.globalCompositeOperation = 'destination-out';
      for (const [x, y, w, h, x1, y1] of [[0, 0, q, H, q, 0], [W - q, 0, q, H, -q, 0], [0, 0, W, q, 0, q], [0, H - q, W, q, 0, -q]]) { const sx = x1 < 0 ? W : 0, sy = y1 < 0 ? H : 0, l = g.createLinearGradient(sx, sy, sx + x1, sy + y1); l.addColorStop(0, '#000'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x, y, w, h); }
      if (P.maps.size > 2) P.maps.delete(P.maps.keys().next().value); P.maps.set(id, { c, edge: m.edge, ring: m.ring }); delete P.busy['m' + id]; P.tell('map:' + id);
    }).catch(() => {});
    return null;
  },
};

/* 有圖就貼圖，沒有就回傳 false */
function put(g, key) { const f = F[key]; if (!f) return false; const k = f[7]; g.drawImage(IM[f[0]], f[1], f[2], f[3], f[4], -f[5] / k, -f[6] / k, f[3] / k, f[4] / k); return true; }
const wrap = (o, name, key) => { const old = o[name]; o[name] = function (g, ...a) { if (P.on) { g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; const ok = [].concat(key(...a)).every((k, i, L) => (i || L.every(q => F[q])) && put(g, k)); g.restore(); if (ok) return; } return old.call(o, g, ...a); }; };
for (const t in A.Y) wrap(A.Y, t, (m, o) => t === 'skn' ? 'Y:skn:0' : t === 'jsh' && m < 2 && !(o && o.guard === 0) ? `Y:jsh:${m | 0}:1` : `Y:${t}:${m | 0}`);
for (const t in A.H) wrap(A.H, t, a => `H:${t}:${a >= .5 ? 1 : 0}`);
for (const t in A.FOOD) wrap(A.FOOD, t, gold => gold ? '' : 'F:' + t);
for (const t in A.SHOT) wrap(A.SHOT, t, () => 'B:' + t);
for (const t in A.I) wrap(A.I, t, off => `I:${t}${off ? ':off' : ''}`);
for (const t in A.D) wrap(A.D, t, v => F[`D:${t}:0`] ? `D:${t}:${v | 0}` : 'D:' + t);
for (const t in A.PR) wrap(A.PR, t, (on, step) => `P:${t}:${on ? 1 : 0}:${t === 'light' && on ? 0 : step | 0}`);
/* 攤位三層：攤車 → 棚子（花色只換這層）→ 燈、燈籠、屋頂的食物 */
wrap(A, 'stall', (t, lv, spec, skin) => [`S:car:${t}:${lv >= 4 ? 1 : 0}`, `S:awn:${skin && skin !== 'classic' ? skin : t}`, `S:top:${t}:${lv >= 4 ? spec === 1 ? '4B' : '4A' : lv}`]);
/* 最後一層在貼圖和程式繪圖上共用，保留花色與攤位大小。 */
const cart = A.stall;
A.stall = function(g,type,lv,spec,skin) {
  cart(g,type,lv,spec,skin);
  if (lv < 2) return;
  g.save(); g.lineJoin='round'; g.lineCap='round';
  const line=(d,c,w)=>{g.lineWidth=w;g.strokeStyle=c;g.stroke(new Path2D(d))};
  const shape=(d,c)=>{const p=new Path2D(d);g.fillStyle=c;g.fill(p);line(d,'#3b223a',2.3)};
  const dot=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();g.strokeStyle='#422333';g.lineWidth=1.4;g.stroke()};
  line('M-23 -28 H23 V-10 H-23Z','#502338',4);
  line('M-23 -28 H23 V-10 H-23Z',lv>=4?'#ffbc31':'#ffef92',2);
  for (const x of [-20,20]) dot(x,-19,2.8,'#ff8b40');
  if (lv>=3) {
    line('M-32 -54 Q0 -42 32 -54','#382436',2.5);
    for(let i=-2;i<=2;i++) dot(i*13,-48-i*i,3.8, i%2?'#ff8164':'#fff4a3');
  }
  if(lv>=4) for(const side of [-1,1]) {
    g.save();g.scale(side,1);
    if(spec===1) {
      shape('M21 -79 L25 -106 L40 -90 L34 -90 L40 -81Z','#22bfae');
      line('M27 -96 L32 -87','#fff9c5',3);
    } else {
      shape('M16 -79 L22 -105 L28 -91 L40 -99 L34 -78Z','#ffb83f');
      dot(28,-85,3.8,'#e94942');
    }
    g.restore();
  }
  g.restore();
};
wrap(A, 'gate', () => 'G'); wrap(A, 'table', k => 'T:' + Math.ceil(k * 6 - 1e-6)); wrap(A, 'train', top => top ? 'R:top' : 'R:side');
})(window);
