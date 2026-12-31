/* 匿名統計：看玩家卡在哪一關、隔天有沒有回來。
 * 只有網站版會開（打包時才放進網址），Claude 版和原始檔不會送任何東西。
 * 只記遊戲裡發生的事和一組隨機編號，不記名字、電話、位置。玩家可以在設定關掉，關掉就連編號一起刪掉。 */
(function (root) {
'use strict';
const NM = root.NM, KEY = 'chibao.stat.v1', meta = document.querySelector('meta[name="chibao-stat"]'), [url, key, ver] = meta ? meta.content.split('|') : [];
let c = null, sid = '', seq = 0, busy = false, timer = 0, wait = 0;
const rnd = n => [...root.crypto.getRandomValues(new Uint8Array(n))].map(x => (x % 36).toString(36)).join('');
const put = () => { try { root.localStorage.setItem(KEY, JSON.stringify(c)); return true; } catch (e) { return false; } };
const day = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
const device = () => { const touch = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches); return !touch ? 'pc' : Math.min(root.screen.width, root.screen.height) < 600 ? 'phone' : 'tablet'; };
/* 用哪種手機、哪種瀏覽器、是不是重新載入：查「進度不見」的原因用 */
const where = () => { const u = root.navigator.userAgent, nav = (root.performance.getEntriesByType('navigation')[0] || {}).type || ''; return { os: /iphone|ipad/i.test(u) ? 'ios' : /android/i.test(u) ? 'android' : 'other', br: /\bline\//i.test(u) ? 'line' : /fban|fbav|instagram/i.test(u) ? 'fb' : /samsungbrowser/i.test(u) ? 'samsung' : /crios|chrome/i.test(u) ? 'chrome' : /fxios|firefox/i.test(u) ? 'firefox' : /safari/i.test(u) ? 'safari' : 'other', nav }; };
const St = NM.Stat = {
  can: false, get on() { return this.can && !c.off; }, get news() { return this.on && !c.seen; }, seen() { if (this.can && !c.seen) { c.seen = 1; put(); } },
  start() {
    if (!url || !key || !root.crypto || !root.fetch) return; try { c = JSON.parse(root.localStorage.getItem(KEY)); } catch (e) { c = null; } if (!c || typeof c !== 'object') c = {};
    if (c.off === undefined) c.off = root.navigator.globalPrivacyControl === true || root.navigator.doNotTrack === '1' ? 1 : 0; /* 瀏覽器說不要追蹤，就預設關掉 */
    if (!put()) return; this.can = true; if (c.off) return; if (!/^[a-z0-9]{12}$/.test(c.id || '')) c.id = rnd(12); if (!Array.isArray(c.q)) c.q = []; sid = rnd(8); put();
    const S = NM.Save; this.log('open', { dev: device(), ...where(), st: S.stars(), r: NM.STAGES[S.d.all ? 0 : S.reach()].id, run: S.d.run ? 1 : 0, ...(S.back ? { back: 1 } : {}) });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.send(); }); root.addEventListener('pagehide', () => this.send()); root.addEventListener('online', () => { wait = 0; this.send(); });
  },
  set(on) { if (!this.can) return; if (on) { c = { off: 0, seen: 1, id: rnd(12), q: [] }; sid = rnd(8); seq = 0; put(); this.log('open', { dev: device() }); } else { clearTimeout(timer); c = { off: 1, seen: 1 }; put(); } },
  log(ev, d = {}) { if (!this.on) return; try { if (NM.Save.d.all) d.a = 1; c.q.push({ s: sid, n: ++seq, t: Date.now(), y: day(), e: ev, d }); if (c.q.length > 80) c.q.splice(0, c.q.length - 80); put(); clearTimeout(timer); timer = setTimeout(() => this.send(), 4000); } catch (e) { /* 統計壞掉不能影響遊戲 */ } },
  /* 送出去的先留著，對方說收到了才刪。重送不會重複算：資料庫認 s 和 n */
  async send() {
    if (!this.on || busy || !c.q.length || Date.now() < wait) return; busy = true; clearTimeout(timer); const id = c.id, L = c.q.slice(0, 40);
    try { const r = await root.fetch(url, { method: 'POST', keepalive: true, headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify({ p: id, v: ver || '', q: L }) }); if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 408)) { if (c.id === id) { const sent = new Set(L.map(e => e.s + '-' + e.n)); c.q = c.q.filter(e => !sent.has(e.s + '-' + e.n)); put(); } } else throw 0; if (c.q && c.q.length) timer = setTimeout(() => this.send(), 1500); }
    catch (e) { wait = Date.now() + 60000; timer = setTimeout(() => this.send(), 61000); } busy = false;
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
