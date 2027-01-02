/* 吃飽再走 — 存檔與長期進度
 * 先存瀏覽器，再同步到玩家自己的帳號（claude 的 db，只有本人讀得到），換裝置能接著玩。
 * 兩邊都抓不到也能玩，只是關掉就沒了。
 */
(function (root) {
'use strict';
const NM = root.NM, KEY = 'chibao.preview.mobile.1', S = NM.STAGES, OLD = S.filter(s => !s.add); /* add：後來才插進各站的關卡 */
/* 每輪插關只遷移一次，保留老玩家已經到過的下一站。 */
const KEEPS = [[['1-3', '2-1'], ['2-3', '3-1']], [['3-3', '4-1'], ['4-3', '5-1'], ['5-3', '6-1'], ['6-3', '7-1'], ['7-3', '8-1']]];
const fresh = () => ({
  v: 1, festivalMarks: {}, stars: {}, hot: {}, tokens: 0, fed: 0, seen: {}, found: {}, perks: {}, skins: ['classic'], skin: 'classic', pro: false, got: { free: 0, pro: 0 },
  best: 0, daily: { date: '', done: false, best: 0 }, loadout: [], hero: 'ama', diff: 1, set: { music: .5, sfx: .8, mute: false, fx: true, auto: false, speed: 1 }, tut: {}, known: {}, run: null, all: false, wins: 0, t: 0, epoch: 0,
  sign: { date: '', n: 0 }, quest: { date: '', ids: [], n: [0, 0, 0], got: [0, 0, 0], gift: '' }, /* 簽到、今天的三個任務 */
  challenges: {}, keep: {}, kv: KEEPS.length, /* 插入新關卡之前就開放的關卡，不會被鎖回去 */
  bag: { ticket: 1, candy: 1, ring: 1, stand: 1, lucky: 1 }, /* 道具：每種先送 1 個 */
});
/* 讀回來的資料逐欄補齊，舊存檔或壞檔都不會讓遊戲掛掉 */
function clean(d) {
  const o = fresh(); if (!d || typeof d !== 'object') return o;
  for (const k in o) { const a = o[k], b = d[k]; if (b === undefined || b === null) continue; if (Array.isArray(a)) { if (Array.isArray(b)) o[k] = b; } else if (a && typeof a === 'object') { if (typeof b === 'object') o[k] = { ...a, ...b }; } else if (a === null || typeof a === typeof b) o[k] = b; }
  /* 舊存檔：已經走到下一站的人，那一關照樣開著；打到一半的那局記的是「第幾個」，照關卡編號重新對 */
  for (const list of KEEPS.slice(d.kv ?? (d.keep ? 1 : 0))) for (const [a, b] of list) if (o.stars[a]) o.keep[b] = 1;
  o.kv = KEEPS.length;
  const m = o.run && o.run.mode, at = m && (m.k === 'stage' || m.k === 'challenge') && o.run.g && o.run.g.o ? S.findIndex(s => s.id === o.run.g.o.stage) : -1; if (at >= 0 && at !== m.i) o.run = { ...o.run, mode: { ...m, i: at } };
  o.skins = o.skins.filter(s => NM.SKINS[s]); if (!o.skins.includes('classic')) o.skins.unshift('classic'); if (!o.skins.includes(o.skin)) o.skin = 'classic'; o.loadout = o.loadout.filter(t => NM.STALLS[t]); if (!NM.HEROES[o.hero]) o.hero = 'ama'; if (![0, 1, 2].includes(o.diff)) o.diff = 1; for (const k in o.bag) if (NM.ITEMS[k]) o.bag[k] = Math.max(0, Math.min(99, o.bag[k] | 0)); else delete o.bag[k]; return o;
}
const Save = {
  d: fresh(), raw: null, mine: '', ok: true, back: false, doc: null, cloud: false, dirty: false, far: null, onpull: null,
  /* 進度存兩份：瀏覽器一份，這個分頁自己也記一份。瀏覽器那份不見了（例如無痕模式被手機收掉），重新載入時就用分頁這份 */
  load() {
    let s = null, t = null; try { s = root.localStorage.getItem(KEY); root.localStorage.setItem(KEY + '.try', '1'); root.localStorage.removeItem(KEY + '.try'); } catch (e) { this.ok = false; }
    if (!s) try { const h = root.history.state; if (h && typeof h.chibao === 'string') t = h.chibao; } catch (e) { /* 沒有就算了 */ }
    this.raw = s; try { this.d = clean(JSON.parse(s || t || 'null')); } catch (e) { this.d = fresh(); } this.mine = JSON.stringify(this.d); this.back = !!t; if (t) this.write(); return this.d;
  },
  write() { const s = this.mine = JSON.stringify(this.d); try { root.localStorage.setItem(KEY, s); this.raw = s; this.ok = true; } catch (e) { this.ok = false; } if (!root.claude) try { root.history.replaceState({ ...root.history.state, chibao: s }, ''); } catch (e) { /* 太頻繁會被擋，下次再記 */ } },
  /* 同時開兩個分頁：別的分頁存過新進度，就先合進來，不能用這邊的舊進度蓋掉。own：音量和正在打的那局用這個分頁的 */
  sync(own) {
    let s = null, f; try { s = root.localStorage.getItem(KEY); if (!s || s === this.raw) return false; f = clean(JSON.parse(s)); } catch (e) { return false; }
    const d = this.d, had = JSON.stringify(d) !== this.mine, o = this.newer(f, d) ? this.join(f, d) : this.join(d, f); if (own) { o.set = d.set; if (f.epoch === d.epoch) o.run = d.run || o.run; }
    this.raw = s; Object.assign(d, clean(o)); const n = JSON.stringify(d); this.mine = had || n !== s ? '' : n; return true;
  },
  /* 要離開了：有還沒存的才存 */
  flush() { if (this._t || JSON.stringify(this.d) !== this.mine) this.put(); },
  put() { clearTimeout(this._t); this._t = 0; this.sync(true); this.d.t = Math.max(Date.now(), (this.d.t || 0) + 1); this.dirty = true; this.write(); this.push(); },
  /* 請瀏覽器不要自己清掉存檔（Firefox 會跳視窗問，就不問了） */
  lasting() { try { const n = root.navigator; if (!root.claude && n.storage && n.storage.persist && !/firefox/i.test(n.userAgent)) n.storage.persist().catch(() => {}); } catch (e) { /* 沒有這個功能 */ } },
  soon() { clearTimeout(this._t); this._t = setTimeout(() => this.put(), 400); },
  reset() { const set = this.d.set; this.d = fresh(); this.d.set = set; this.d.epoch = Date.now(); this.far = null; this.put(); this.push(true); },
  replace(d) { Object.assign(this.d, clean(d)); this.write(); }, clean,

  /* ── 帳號同步 ──
   * 兩份進度比較：先看誰比較晚按過「清空進度」，再看誰餵得多，最後看誰比較新。
   * 第一次讀取成功之前絕對不寫，免得用空白進度蓋掉別台裝置的存檔。 */
  newer(a, b) { for (const k of ['epoch', 'fed', 't']) { const x = a[k] || 0, y = b[k] || 0; if (x !== y) return x > y; } return false; },
  /* 兩份合成一份：以 a 為主，星星和發現過的東西兩邊都留。中間按過「清空進度」就不合 */
  join(a, b) {
    const o = clean(a), p = clean(b); if (o.epoch !== p.epoch) return o;
    for (const k of ['stars', 'hot', 'seen', 'found', 'known', 'tut', 'keep', 'challenges']) for (const i in p[k]) if (!(o[k][i] >= p[k][i])) o[k][i] = p[k][i];
    o.festivalMarks = { ...p.festivalMarks, ...o.festivalMarks }; o.best = Math.max(o.best, p.best); o.wins = Math.max(o.wins, p.wins); o.skins = [...new Set([...o.skins, ...p.skins])]; return o;
  },
  /* 帳號的進度抵達時玩家正在打：先收在 far，也先不寫回帳號（免得蓋掉它），離開戰鬥再合。own：音量和正在打的那局用這台的 */
  settle(own) {
    const f = this.far, d = this.d; if (!f) return false; this.sync(true); this.far = null; const n = this.newer(f, d), o = n ? this.join(f, d) : this.join(d, f);
    o.tut = { ...d.tut, ...o.tut }; if (own) { o.set = d.set; if (f.epoch === d.epoch) o.run = d.run || o.run; } this.replace(o); this.put(); return n;
  },
  async read() { const s = await this.doc.get(); return s.exists && !(s.metadata && s.metadata.fromCache) ? clean(JSON.parse(s.data().json)) : null; },
  async connect() {
    try {
      const c = root.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      const doc = db.doc(`data/users/${id}/save`), snap = await doc.get(); if (snap.metadata && snap.metadata.fromCache) return;
      this.doc = doc; this.cloud = true; const far = snap.exists ? clean(JSON.parse(snap.data().json)) : null; if (far && this.newer(far, this.d)) { this.far = far; if (this.onpull) this.onpull(); else this.settle(); } else if (!far || this.newer(this.d, far)) { if (far) this.replace(this.join(this.d, far)); this.dirty = true; this.push(true); }
    } catch (e) { this.cloud = !!this.doc; }
  },
  /* 一次只寫一筆，兩次之間至少隔 6 秒。寫之前先看一眼帳號：別台裝置玩得更多，就改成接上它 */
  push(now) {
    if (!this.doc || !this.dirty || this.busy || this.far) return; const wait = now ? 0 : Math.max(0, 6000 - (Date.now() - (this.sent || 0))); clearTimeout(this._p);
    this._p = setTimeout(async () => { this.busy = true; this.sent = Date.now(); try { const far = now ? null : await this.read(); if (far && this.newer(far, this.d)) { this.busy = false; this.far = far; if (this.onpull) this.onpull(); else this.settle(); return; } this.dirty = false; await this.doc.set({ json: JSON.stringify(this.d), t: this.d.t }); } catch (e) { this.dirty = true; this.fail = (this.fail | 0) + 1; if (this.fail > 5) { this.doc = null; this.cloud = false; } } this.busy = false; if (this.dirty) this.push(); }, wait);
  },

  /* ── 星星 ── 每關最多 3 顆，用大辣過關再加 1 顆 */
  stars() { let n = 0; for (const s of S) n += (this.d.stars[s.id] | 0) + (this.d.hot[s.id] ? 1 : 0); return n; },
  spent() { let n = 0; for (const p of NM.PERKS) for (let i = 0; i < (this.d.perks[p.id] | 0); i++) n += p.cost[i]; return n; },
  free() { return this.stars() - this.spent(); },
  open(i) { const d = this.d, id = S[i].id; return d.all || i === 0 || !!(d.stars[S[i - 1].id] || d.stars[id] || d.keep[id]); },
  reach() { let k = 0; for (let i = 0; i < S.length; i++) if (this.open(i)) k = i; return k; },
  /* 接下來該玩哪一關：走到最遠的那關；那關過了，就回頭找還沒過的。全部過完是 -1 */
  next() { const k = this.reach(); return !this.d.all && !this.d.stars[S[k].id] ? k : S.findIndex((s, i) => this.open(i) && !this.d.stars[s.id]); },
  stalls() { const u = []; for (let i = 0; i <= this.reach(); i++) u.push(...S[i].unlock); return u; },
  hero(id) { return this.d.all || this.stars() >= NM.HEROES[id].unlock; },
  endless() { return this.d.all || !!this.d.stars['1-3']; },
  /* 道具：過了 1-2 才教；今日特餐不能用，大家條件一樣 */
  items(mode) { return mode ? mode.k === 'endless' || mode.k === 'stage' && (mode.i > 1 || !!this.d.stars['1-2']) : this.d.all || !!this.d.stars['1-2']; },
  festivalOpen(date = this.today(), id = 'spring') {
    const a = NM.FESTIVALS[id]; return !!a && (a.permanent || !!NM.festivalDemo || (date >= a.start && date <= a.end));
  },
  festivalPrize(m = {}) {
    const id = m.eventId || 'spring', a = NM.FESTIVALS[id], r = m.round || 0;
    if (!a || !a.levels[r] || !this.festivalOpen(this.today(), id) && !(m.opened >= a.start && m.opened <= a.end)) return false;
    const d = this.d; d.festivalMarks[id + r] = 1;
    if (d.skins.includes(a.skin) || !a.levels.every((_,i) => d.festivalMarks[id + i])) return false;
    d.skins.push(a.skin); return true;
  },
  dailyOpen() { return this.d.all || !!this.d.stars['1-1']; },
  /* 上次的配置 + 自動補滿 6 攤 */
  loadout(pool = this.stalls(), must = [], max = 6) { const L = [...new Set([...must, ...this.d.loadout.filter(t => pool.includes(t))])].slice(0, max); for (const t of pool) if (L.length < max && !L.includes(t)) L.push(t); return NM.STALL_ORDER.filter(t => L.includes(t)); },

  /* ── 通行證 ── */
  /* 舊版升級比較快：已經領過的級數不會倒退 */
  passLv() { const T = NM.PASS.sum, n = NM.PASS.tiers.length; let L = Math.min(n, this.d.got.free | 0); while (L < n && this.d.fed >= T[L + 1]) L++; return L; },
  passNext() { const L = this.passLv(), T = NM.PASS.sum, a = T[L], b = T[L + 1]; return b === undefined ? null : { left: b - this.d.fed, part: Math.max(0, Math.min(1, (this.d.fed - a) / (b - a))) }; },
  passReady() { const L = this.passLv(); return L > this.d.got.free || (this.d.pro && L > this.d.got.pro); },
  claim() {
    const L = this.passLv(), d = this.d, out = { tokens: 0, skins: [], items: [] }; for (const k of d.pro ? ['free', 'pro'] : ['free']) { for (let i = d.got[k]; i < L; i++) { const r = NM.PASS.tiers[i][k]; if (typeof r === 'number') out.tokens += r; else if (NM.ITEMS[r]) { d.bag[r] = Math.min(99, (d.bag[r] | 0) + 1); out.items.push(r); } else if (r && !d.skins.includes(r)) { d.skins.push(r); out.skins.push(r); } else if (r) out.tokens += 200; } d.got[k] = Math.max(d.got[k], L); }
    d.tokens += out.tokens; this.put(); return out;
  },

  /* ── 今日特餐 ── 同一天每個人拿到一樣的關卡和條件 */
  today() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; },
  /* ── 簽到、每日任務 ── 過了 1-1 才有。把手機時間往前調太多再調回來，不會卡住 */
  later(date) { const t = this.today(); if (!date || date < t) return true; const n = new Date(); n.setDate(n.getDate() + 2); return date > `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; },
  canSign() { return this.dailyOpen() && this.later(this.d.sign.date); },
  give(r) { const d = this.d; if (typeof r === 'number') d.tokens += r; else d.bag[r] = Math.min(99, (d.bag[r] | 0) + 1); },
  sign() { this.sync(true); /* 別的分頁可能領過了 */ if (!this.canSign()) return null; const s = this.d.sign, r = NM.SIGN[(s.n | 0) % 7]; r.forEach(x => this.give(x)); this.d.sign = { date: this.today(), n: (s.n | 0) + 1 }; this.put(); return r; },
  quests() {
    if (!this.dailyOpen()) return null; const q = this.d.quest, T = NM.TASKS; if (!this.later(q.date) && Array.isArray(q.ids) && q.ids.length === 3 && q.ids.every(x => Array.isArray(x) && T[x[0]] && x[1] > 0) && [q.n, q.got].every(a => Array.isArray(a) && a.length === 3)) return q;
    const date = this.today(), r = new NM.RNG([...date].reduce((a, c) => Math.imul(a, 33) + c.charCodeAt(0) >>> 0, 11)); for (let i = 0; i < 5; i++) r.next();
    const ids = [0, 1, 2].map(s => { const k = r.pick(Object.keys(T).filter(k => T[k].slot === s && (!T[k].need || this.d.all || this.d.stars[T[k].need]))); return [k, r.pick(T[k].n)]; }); return this.d.quest = { date, ids, n: [0, 0, 0], got: [0, 0, 0], gift: r.pick(NM.ITEM_ORDER) };
  },
  /* 做了一件事，看有沒有完成任務。完成就直接給獎勵，把要說的話放進 fin */
  fin: [],
  tick(k, n = 1) {
    const q = this.quests(); if (!q) return; q.ids.forEach(([id, need], i) => {
      if (id !== k || q.got[i]) return; const T = NM.TASKS[id]; q.n[i] = Math.min(need, T.max ? Math.max(q.n[i], n) : q.n[i] + n); if (q.n[i] < need) return this.soon();
      q.got[i] = 1; this.give(T.pay); this.fin.push(`${T.t(need)}，代幣 +${T.pay}`); if (q.got.every(x => x)) { this.give(q.gift); this.fin.push(`今天的任務都做完了，送你${NM.ITEMS[q.gift].name}`); } this.soon();
    });
  },
  dailyPlan(date = this.today()) {
    const seed = [...date].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) >>> 0, 7), r = new NM.RNG(seed); for (let i = 0; i < 5; i++) r.next(); const stage = OLD[2 + r.int(9)] /* 1-3 到 4-2，不含後來插進去的 */, pool = NM.DAILY_MODS.slice(), a = pool.splice(r.int(pool.length), 1)[0], b = r.pick(pool.filter(m => !(a.id === 'nohero' && m.id === 'fragile')));
    return { date, stage: stage.id, mods: [a, b], seed, reward: 60 + a.bonus + b.bonus };
  },
};
NM.Save = Save;
})(typeof window !== 'undefined' ? window : globalThis);
