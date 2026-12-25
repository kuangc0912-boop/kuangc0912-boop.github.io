/* 吃飽再走 — 戰鬥控制
 * 接玩家的手指／滑鼠／鍵盤，轉成引擎指令；把引擎事件分給畫面、音效、介面。
 */
(function (root) {
'use strict';
const NM = root.NM, { STALLS, FOES, HEROES, FLAVORS: FL } = NM, STEP = 1 / 60, art = NM.art;
const $ = id => document.getElementById(id);
const MODE = { first: '最前面', love: '愛吃的', strong: '最餓的', near: '最近的' };
const X = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
const money = n => `${art('icon:coin', 18)}${n}`;
const fl = (f, z = 18, c = '') => art('icon:' + f, z, z, c);
const tastes = D => D.picky ? '口味一直變，看泡泡' : [D.love ? `${fl(D.love, 20)}愛吃${FL[D.love].name}` : '什麼都吃', D.hate ? `${fl(D.hate, 20)}討厭${FL[D.hate].name}` : ''].filter(Boolean).join('　');
NM.tastes = tastes;

class Battle {
  constructor(app) {
    this.app = app; this.snd = app.snd; this.view = new NM.View($('board')); this.ui = {}; this.acc = 0; this.game = null; this.paused = false; this.hv = {}; this.root = $('battle');
    this.el = { hole: $('hole'), shelf: $('shelf'), slot: $('slot'), counter: $('counter'), start: $('bStart'), hero: $('bHero'), crack: $('bCrack'), extra: $('bExtra'), speed: $('bSpeed'), pause: $('bPause'), lives: $('hLives'), coins: $('hCoins'), wave: $('hWave'), boss: $('bossbar'), banner: $('banner'), tip: $('tip'), info: $('info'), newfoe: $('newfoe'), hand: $('hand') };
    this.bind();
  }
  get save() { return NM.Save.d; }

  /* ───────── 開場 ───────── */
  begin(mode, opts, saved) {
    this.mode = mode; const g = this.game = saved ? NM.Game.load(saved) : new NM.Game(opts); this.ui = {}; this.acc = 0; this.paused = false; this.over = false; this.hv = {}; this.slotKind = null; this.leaks = {}; this.revived = !!mode.revived; this.adRoll = false; this.banked = mode.banked | 0; this.foeQ = []; this.used = {}; this.boss = null; this.tut = null; this.newT = 0; this.clawWait = false; this.claw = null;
    this.speed = this.save.set.speed || 1; this.view.fx = this.app.fx(); this.view.skin = this.save.skin; this.view.labels.clear(); this.layout(); this.view.setGame(g); this.shelf(); this.slot(null); this.heroBtn(); NM.paintArt(this.root);
    this.el.boss.hidden = this.el.newfoe.hidden = this.el.tip.hidden = true; this.finger(false); this.el.banner.innerHTML = ''; this.el.speed.textContent = this.speed + '×'; this.scene(); this.tutBegin(); if (g.offer) this.cards(); if (!saved) this.keep();
  }
  end() { this.bank(); this.game = null; this.snd.scene('menu', 0); }
  layout() {
    const a = this.app.root, W = a.clientWidth, H = a.clientHeight, r = this.el.hole.getBoundingClientRect(), o = a.getBoundingClientRect(); if (!r.width) return;
    this.view.layout(W, H, { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
  }
  scene() { const g = this.game; this.snd.scene(this.boss ? 'boss' : g.phase === 'wave' ? 'wave' : 'build', [0, 2, -3, -5][g.stage.world]); }
  /* 餵飽數計入通行證 */
  bank() { const g = this.game; if (!g) return; const n = g.stats.fed - this.banked; if (n > 0) { this.save.fed += n; this.banked = g.stats.fed; } for (const k in g.stats.seen) this.save.seen[k] = 1; NM.Save.put(); }
  keep() { const g = this.game, s = g && g.save(); if (s) { this.save.run = { g: s, mode: { ...this.mode, revived: this.revived, banked: this.banked } }; NM.Save.soon(); } }

  /* ───────── 每一格 ───────── */
  frame(dt) {
    const g = this.game; if (!g) return; const stop = this.paused || this.app.modalOpen;
    if (!stop) { this.acc += dt * this.speed; let n = 0; while (this.acc >= STEP && n++ < 14) { g.step(STEP); this.acc -= STEP; if (g.offer || g.phase === 'won' || g.phase === 'lost') { this.acc = 0; break; } } if (this.acc > .2) this.acc = 0; }
    if (g.ev.length) { const ev = g.ev; g.ev = []; for (const e of ev) { try { this.handle(e); } catch (x) { if (!NM.err) console.error(NM.err = x); } } } /* 一個事件出錯，不能連累後面的輸贏判定 */
    this.view.draw(stop && !this.over ? 0 : Math.min(dt * Math.max(1, this.speed * .75), .07), this.ui); if (!this.game) return; this.hud(dt); this.tutTick(dt);
    if (!stop) { if (this.newT > 0 && (this.newT -= dt) <= 0) this.el.newfoe.hidden = true; if (this.newT <= 0 && this.foeQ.length && this.el.tip.hidden) this.nextFoe(); const S = this.save.set; if (S.auto && g.phase === 'build' && g.wave > 0 && g.clear && g.canStart() && g.idle > 2.2 && !this.ui.drag) this.start(); }
  }
  handle(e) {
    const g = this.game, d = this.save; this.view.on(e); this.snd.on(e, g);
    switch (e.t) {
      case 'spawn': if (e.boss) { this.boss = e.f; this.bossUp(e.f); this.scene(); } if (!d.known[e.f.type]) { d.known[e.f.type] = 1; NM.Save.soon(); if (!e.boss) { this.foeQ.push(e.f.type); } } break;
      case 'wave': this.banner(e.boss ? '頭目來了！' : g.wave === g.total ? '最後一波' : `第 ${e.n} 波`, e.boss ? this.bossLine(e.n) : '', e.boss); this.scene(); if (this.slotKind === 'claw') this.slot(null); break;
      case 'fed': if (e.boss && this.boss === e.f) { this.boss = g.foes.find(f => f.boss && !f.gone) || null; if (!this.boss) this.el.boss.hidden = true; else this.bossUp(this.boss); this.scene(); } if (g.combo && this.ui.sel) this.slotDirty = true; break;
      case 'clear': this.view.text(`收工！+${e.coin + e.interest} 元`, 4, 4.6, { size: .42, c: NM.Art.SUN, life: 1.5, pop: 1 }); this.scene(); this.bank(); if (g.phase !== 'won') this.keep(); break;
      case 'react': { const id = e.sk || e.key; for (const k of [e.key, e.sk]) if (k && !d.found[k]) { d.found[k] = 1; NM.Save.soon(); if (k === id) this.app.toast(e.sk ? `發現隱藏菜單：${NM.SECRETS[e.sk].name}！` : `新反應：${NM.REACTIONS[e.key].name}`, 1); } this.used.react = 1; break; }
      case 'leak': this.leaks[e.f.type] = (this.leaks[e.f.type] | 0) + e.n; if (this.boss === e.f) { this.boss = null; this.el.boss.hidden = true; } break;
      case 'build': case 'upgrade': case 'merge': case 'move': case 'sell': case 'card': if (this.ui.sel && this.ui.sel.sold || this.ui.sel && !g.stalls.includes(this.ui.sel)) this.slot(null); else if (this.slotKind === 'stall') this.slotDirty = true; this.hv.coins = null; if (g.phase === 'build') this.keep(); this.used[e.t] = 1; break;
      case 'ready': if (this.slotKind === 'stall') this.slotDirty = true; break;
      case 'crack': case 'skill': case 'hmove': case 'extra': this.used[e.t] = 1; break;
      case 'offer': this.cards(); this.keep(); break;
      case 'won': this.over = true; this.save.run = null; setTimeout(() => this.game === g && this.app.result(this, e.stars), 1500); break;
      case 'lost': this.over = true; this.lastRun = this.save.run; this.save.run = null; this.bank(); setTimeout(() => this.game === g && this.app.lost(this), 1100); break;
    }
  }
  bossLine(n) { const w = this.game.waveSpec(n).find(u => FOES[u.type].boss); return w ? `${FOES[w.type].name}・${FOES[w.type].title}` : ''; }
  banner(t, s, boss) { this.el.banner.innerHTML = `<div class="${boss ? 'boss' : ''}">${t}${s ? `<small>${s}</small>` : ''}</div>`; }
  bossUp(f) { const D = f.def, b = this.el.boss; b.innerHTML = `${art('foe:' + f.type, 44)}<div class="tx"><div class="nm"><b>${D.name}</b><small>${D.love ? `愛吃${FL[D.love].name}` : ''}${D.hate ? `・討厭${FL[D.hate].name}` : ''}</small></div><i class="meter"><u></u></i></div>`; b.hidden = false; NM.paintArt(b); this.bossBar = b.querySelector('u'); }
  nextFoe() { const t = this.foeQ.shift(); if (t) this.foeCard(t, '新客人'); }
  foeCard(t, tag) { const D = FOES[t], n = this.el.newfoe; n.innerHTML = `${art('foe:' + t, 58)}<span><b>${D.name}</b>${tag ? ` <span class="tag">${tag}</span>` : ''}<small>${tastes(D)}</small><small>${D.desc}</small></span>`; n.hidden = false; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; NM.paintArt(n); this.newT = 6.5; }

  /* ───────── 上下面板 ───────── */
  shelf() {
    const g = this.game, s = this.el.shelf; s.innerHTML = g.loadout.map((t, i) => { const d = STALLS[t]; return `<button class="card" data-type="${t}" aria-label="${d.name}，${g.buildCost(t)} 元，${d.role}" title="${d.name}：${d.desc}（按 ${i + 1}）">${art('food:' + t, 44)}<span class="nm">${d.name}</span><span class="ro">${d.role}</span>${d.fl ? fl(d.fl, 20, 'fl') : art('icon:star', 20, 20, 'fl')}<span class="pr">${money(g.buildCost(t))}</span></button>`; }).join('')
      + (g.loadout.length > 2 ? `<button class="card claw" data-type="claw" aria-label="夾夾樂，隨機攤車" title="夾夾樂：花錢夾一台隨機攤車">${art('icon:claw', 44)}<span class="nm">夾夾樂</span><span class="ro">隨機攤車</span><span class="pr" id="clawPr"></span></button>` : '') + '<p class="hint-keys">數字鍵選攤位，空白鍵開門<br>U 升級・T 換目標・S 收攤<br>Q 技能・W 鞭炮・E 加菜・P 暫停</p>';
    s.classList.toggle('few', g.loadout.length < 4); s.classList.toggle('many', g.loadout.length > 5); NM.paintArt(s); this.cardEls = [...s.querySelectorAll('.card')]; this.hv.coins = null;
  }
  heroBtn() { const g = this.game, b = this.el.hero; b.hidden = !g.hero; if (g.hero) { b.innerHTML = `${art('bust:' + g.hero.id, 50)}<span class="cd"></span><span class="n"></span><span class="lv">1 級</span>`; b.setAttribute('aria-label', `${g.hero.def.name}的技能：${g.hero.def.skill}`); b.title = `${g.hero.def.skill}：${g.hero.def.skillDesc}（Q）`; NM.paintArt(b); } this.hv.hlv = 0; }
  hud(dt) {
    const g = this.game, h = this.hv, E = this.el, set = (k, v, fn) => { if (h[k] !== v) { const old = h[k]; h[k] = v; fn(v, old); } }, bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
    set('lives', g.lives, (v, o) => { E.lives.querySelector('b').textContent = v; E.lives.classList.toggle('low', v <= g.maxLives * .35); if (o !== undefined && o !== null) bump(E.lives); });
    set('coins', g.coins, (v, o) => { E.coins.querySelector('b').textContent = v; if (o && v > o + 9) bump(E.coins); for (const c of this.cardEls) { const t = c.dataset.type; c.classList.toggle('poor', v < (t === 'claw' ? g.clawCost() : g.buildCost(t))); } this.poorSlot(); });
    const cp = $('clawPr'); if (cp) set('claw', g.clawCost(), v => { cp.innerHTML = money(v); NM.paintArt(cp); h.coins = null; }); set('wave', g.wave, v => { E.wave.innerHTML = g.endless ? `第 <b>${v}</b> 波` : `<b>${v}</b>/${g.total}<i>波</i>`; });
    const tool = (el, k, cd, max) => { const p = Math.max(0, cd) / max; set(k, cd > 0 ? Math.ceil(cd) : 0, v => { el.querySelector('.n').textContent = v || ''; el.classList.toggle('ready', !v); }); set(k + 'p', Math.round(p * 100), v => el.querySelector('.cd').style.setProperty('--p', v + '%')); };
    tool(E.crack, 'ck', g.spell.crack.cd, g.spell.crack.max * (1 - g.mod.crackCd)); tool(E.extra, 'ex', g.spell.extra.cd, g.spell.extra.max); if (g.hero) { tool(E.hero, 'hr', g.hero.skill, g.hero.def.skillCd * (1 - Math.min(.5, g.mod.skillCd))); set('hlv', g.hero.lv, v => { E.hero.querySelector('.lv').textContent = v + ' 級'; }); }
    if (this.boss && this.bossBar) set('boss', Math.round((1 - this.boss.hp / this.boss.max) * 200), v => { this.bossBar.style.width = v / 2 + '%'; });
    E.crack.classList.toggle('on', !!(this.ui.arm && this.ui.arm.k === 'crack')); E.extra.classList.toggle('on', !!(this.ui.arm && this.ui.arm.k === 'extra'));
    const last = g.wave >= g.total, busy = g.phase === 'won' || g.phase === 'lost' || g.phase === 'wave' && (g.queue.length > 0 || last), bonus = busy ? 0 : g.earlyBonus(), left = busy ? g.queue.length + g.foes.length : 0; set('start', [g.wave, g.phase, busy, bonus, left].join(), () => {
      const nx = busy ? [] : g.wavePreview(g.wave + 1).slice(0, 3); E.start.disabled = busy; E.start.classList.toggle('go', !busy && g.phase === 'build' && g.stalls.length > 0);
      const fin = g.phase === 'won' || g.phase === 'lost', html = `<span><span class="t">${fin ? '打烊' : busy ? '營業中' : g.phase === 'wave' ? '提早開門' : '開門'}</span><span class="s">${fin ? '辛苦了' : busy ? `還有 ${left} 位客人` : `第 ${g.wave + 1} 波${bonus ? `，+${bonus} 元` : ''}`}</span></span><span class="nx">${nx.map(n => `<span>${art('foe:' + n.type, 36)}${FOES[n.type].love ? fl(FOES[n.type].love, 17, 'lv') : ''}<i>${n.count}</i></span>`).join('')}</span>`; E.start.innerHTML = html; NM.paintArt(E.start); this.info();
    });
    this.slotT = (this.slotT || 0) + dt; if (this.slotKind === 'stall' && (this.slotDirty || this.slotT > .5)) { this.slotT = 0; if (this.slotDirty) this.slot('stall'); else this.slotStats(); this.slotDirty = false; } if (this.slotKind === 'claw' && this.claw) { this.claw.draw(dt); if (this.clawWait && !this.claw.busy) { this.clawWait = false; if (g.hand) { this.snd.play('prize', g.hand.lv); this.slot('hand'); this.arm({ k: 'hand' }); } else this.slot(null); } }
  }
  /* slot：攤台下方那塊會換內容的區域 */
  slot(kind, sel) {
    const g = this.game, s = this.el.slot, C = this.el.counter; if (kind !== 'claw') this.clawWait = false; /* 動畫沒看完就關掉，攤車照樣到手上 */ if (kind !== 'stall') this.ui.sel = null; else if (sel) this.ui.sel = sel; this.slotKind = kind; this.claw = null; this.el.info.hidden = true; if (g.hand && !kind) { kind = this.slotKind = 'hand'; this.ui.arm = { k: 'hand' }; }
    const wide = this.app.root.classList.contains('wide'); this.el.shelf.hidden = !wide && !!kind; C.querySelector('.ctrl').hidden = !wide && kind === 'stall'; if (!kind) { s.innerHTML = ''; this.info(); return; }
    if (kind === 'stall') {
      const q = this.ui.sel, d = q.def, sp = q.spec >= 0 ? d.spec[q.spec] : null, up = g.upCost(q), three = q.lv === 3;
      s.innerHTML = `<div class="ins"><div class="ins-h">${art(`stall:${q.type}:${q.lv}:${q.spec}:${this.save.skin}`, 38, 44)}<div class="tx"><b>${sp ? sp.name : d.name}</b> <span class="tag s">${q.lv === 4 ? '招牌' : q.lv + ' 級'}</span> ${d.fl ? fl(d.fl, 20) : ''}<div class="st" id="insSt"></div></div><button class="x" data-b="close" aria-label="關閉">${X}</button></div>`
        + (three ? `<div class="pick2">${d.spec.map((o, i) => `<button class="btn paper sm" data-b="spec${i}"><b>${o.name}</b><small>${o.desc}</small><span class="c">${q.freeSpec ? '免費！' : money(up)}</span></button>`).join('')}</div>` : sp ? `<div class="st" style="margin-top:4px">${sp.desc}</div>` : '')
        + `<div class="ins-b">${d.kind === 'support' || q.st.kind === 'aura' ? '' : `<button class="btn paper sm" data-b="mode">先餵${MODE[q.mode]}</button>`}<button class="btn paper sm" data-b="sell">收攤 +${g.sellValue(q)}</button>${q.lv < 3 ? `<button class="btn sm jade up" data-b="up">升級 ${money(up)}</button>` : ''}</div></div>`;
      this.slotStats();
    } else if (kind === 'claw') {
      const o = g.clawOdds(), cost = g.clawCost(); s.innerHTML = `<div class="ins"><div class="cwrap"><canvas id="clawCv" style="width:88px;height:72px;flex:none" aria-hidden="true"></canvas><div class="tx"><div class="hd"><b>夾一台隨機攤車</b><button class="x" data-b="close" aria-label="關閉">${X}</button></div><div class="odds">${o.map((v, i) => `<span>${i + 1} 級 ${Math.round(v * 100)}%</span>`).join('')}</div></div></div><div class="ins-b"><button class="btn sm sun up" data-b="grab">夾！${money(cost)}</button></div></div>`; this.claw = new NM.ClawAnim($('clawCv'));
    } else if (kind === 'hand') { const h = g.hand; s.innerHTML = `<div class="ins"><div class="cwrap">${art(`stall:${h.type}:${h.lv}:-1:${this.save.skin}`, 60, 72)}<div class="tx"><b>${h.lv} 級${STALLS[h.type].name}</b><br>點格子放下，或疊到同款同級的攤位上合併。</div><button class="btn paper sm" data-b="dump">賣掉 +${Math.floor(h.invest * .7)}</button></div></div>`; }
    NM.paintArt(s); this.poorSlot();
  }
  slotStats() {
    const q = this.ui.sel, e = $('insSt'), g = this.game; if (!q || !e) return; const t = q.st, d = q.def, n = v => v >= 10 ? Math.round(v) : +v.toFixed(1);
    if (d.kind === 'support') { e.innerHTML = `旁邊攤位手速 +${Math.round(t.giveHaste * 100)}%，客人多付 ${Math.round(t.giveTip * 100)}%，拉客力 ${t.lure}`; return; }
    const nx = q.lv < 3 ? d.dmg[q.lv] * t.mul * (1 + t.boost) : 0; e.innerHTML = `飽足 ${n(t.dmg)}${nx ? `<em> → ${n(nx)}</em>` : ''}・每秒 ${n(t.rate * (t.kind === 'aura' ? 1 : g.speedMul(q)))}・範圍 ${n(t.range)}・${q.mv > 0 ? '擺攤中' : `餵飽 ${q.fed}`}`;
  }
  /* 寬螢幕右側空著的時候，列出下一波的客人和口味 */
  info() {
    const g = this.game, s = this.el.info; if (!g) return; const n = Math.min(g.wave + 1, g.total), L = this.app.root.classList.contains('wide') && !this.slotKind && g.wave < g.total ? g.wavePreview(n) : []; s.hidden = !L.length; if (!L.length) return;
    s.innerHTML = `<h3>第 ${n} 波的客人</h3>${L.map(u => { const D = FOES[u.type]; return `<div class="who">${art('foe:' + u.type, 46)}<div><b>${D.name}</b> ×${u.count}<small>${tastes(D)}</small></div></div>`; }).join('')}`; NM.paintArt(s);
  }
  poorSlot() { const g = this.game, s = this.el.slot; if (!g) return; const q = this.ui.sel; if (this.slotKind === 'stall' && q) { const c = g.upCost(q); s.querySelectorAll('[data-b=up],[data-b=spec0],[data-b=spec1]').forEach(b => b.classList.toggle('poor', g.coins < c)); } if (this.slotKind === 'claw') { const b = s.querySelector('[data-b=grab]'); if (b) b.classList.toggle('poor', g.coins < g.clawCost()); } }
  slotAct(b, el) {
    const g = this.game, q = this.ui.sel;
    if (b === 'close') { this.snd.play('back'); this.disarm(); this.slot(null); } else if (b === 'mode') { g.cycleMode(q); this.snd.play('tap'); el.textContent = '先餵' + MODE[q.mode]; } else if (b === 'sell') { g.sell(q); this.slot(null); }
    else if (b === 'up' || b.startsWith('spec')) { const c = g.upCost(q); if (!g.upgrade(q, b === 'up' ? undefined : +b[4])) this.poor(c - g.coins, el); }
    else if (b === 'grab') { const c = g.clawCost(); if (this.clawWait) return; const r = g.claw(); if (!r) return this.poor(c - g.coins, el); this.clawWait = true; this.claw.start(r.type, r.lv); this.snd.play('claw'); el.disabled = true; } else if (b === 'dump') { g.sellHand(); this.snd.play('coin'); this.disarm(); this.slot(null); }
  }
  poor(n, el) { this.snd.play('no'); if (n > 0) this.app.toast(`還差 ${n} 元`); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } }
  arm(a) { this.ui.arm = a; this.ui.plot = null; for (const c of this.cardEls) c.classList.toggle('on', !!a && a.k === 'build' && c.dataset.type === a.type); }
  disarm() { this.arm(this.game && this.game.hand && !this.clawWait ? { k: 'hand' } : null); }

  /* ───────── 指令 ───────── */
  start() { const g = this.game; if (g.canStart()) { g.startWave(); if (this.slotKind === 'stall') this.slot(null); } else this.snd.play('no'); }
  tapCard(t, el) {
    const g = this.game; if (g.hand) return this.app.toast('先把手上的攤車放好'); if (t === 'claw') { this.arm(null); this.snd.play('tap'); this.slot('claw'); return; }
    const c = g.buildCost(t); if (g.coins < c) return this.poor(c - g.coins, el); if (this.ui.plot && !this.ui.plot.stall) { this.build(t, this.ui.plot); return; }
    if (this.ui.sel) this.slot(null); if (this.ui.arm && this.ui.arm.type === t) this.arm(null); else this.arm({ k: 'build', type: t }); this.snd.play('tap');
  }
  build(t, p) { const g = this.game, s = g.build(t, p.c, p.r); if (s) { this.arm(null); this.ui.plot = null; } else this.poor(g.buildCost(t) - g.coins); return s; }
  armSpell(k) { const g = this.game, s = g.spell[k]; if (this.ui.arm && this.ui.arm.k === k) { this.disarm(); return; } if (s.cd > 0) return this.poor(0, this.el[k]); if (k === 'extra' && !g.stalls.some(q => q.def.kind !== 'support')) return this.app.toast('先擺攤才能加菜'); this.slotKind === 'stall' && this.slot(null); this.arm({ k }); this.snd.play('tap'); this.app.toast(k === 'crack' ? '點一下要放鞭炮的地方' : '點一台攤車，6 秒內手速 2.4 倍'); }
  skill() { const g = this.game; if (!g.hero) return; if (!g.heroSkill()) this.poor(0, this.el.hero); }
  setSpeed() { this.speed = this.speed % 3 + 1; this.save.set.speed = this.speed; NM.Save.soon(); this.el.speed.textContent = this.speed + '×'; this.snd.play('tap'); }

  /* ───────── 點擊與拖曳 ───────── */
  pt(e) { const r = this.app.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  hit(p) {
    const g = this.game, q = this.view.tile(p.x, p.y), c = Math.floor(q.x), r = Math.floor(q.y), at = (a, b) => g.plotAt[a + ',' + b]; let plot = at(c, r); const road = (g.stage.map[r] || '')[c] === '#';
    if ((!plot || !plot.stall) && at(c, r + 1) && at(c, r + 1).stall && q.y - r > .42) plot = at(c, r + 1); if (!plot && !road) { let b = .74; for (const k of g.plots) { const d = Math.hypot(k.x - q.x, k.y - q.y); if (d < b) { b = d; plot = k; } } }
    let foe = null, b = .5; if (!plot) for (const f of g.foes) { const d = Math.hypot(f.x - q.x, f.y - .1 - q.y) - f.r; if (!f.hid && d < b) { b = d; foe = f; } } return { x: q.x, y: q.y, plot, stall: plot && plot.stall, road, foe };
  }
  snap(x, y) { const q = this.view.tile(x, y); let b = .78, p = null; for (const k of this.game.plots) { const d = Math.hypot(k.x - q.x, k.y - q.y); if (d < b) { b = d; p = k; } } return p; }
  dragTo(d, p, touch) { const S = this.view.S, off = d.k === 'spell' ? (touch ? S * .7 : 0) : touch ? S * .8 : S * .1; d.on = true; d.x = p.x; d.y = p.y - off; d.plot = d.k === 'spell' ? null : this.snap(d.x, d.y); }
  drop(d, cancel) {
    const g = this.game; this.ui.drag = null; if (cancel) return; const over = d.y > this.view.oy - 10 && d.y < this.view.oy + this.view.S * 10 + 14;
    if (d.k === 'spell') { if (!over) return; const q = this.view.tile(d.x, d.y); if (d.id === 'crack') g.castCrack(q.x, q.y); else { const s = this.snap(d.x, d.y); if (s && s.stall) g.castExtra(s.stall); else this.snd.play('back'); } return; }
    if (!d.plot) { this.snd.play('back'); return; } const { c, r } = d.plot;
    if (d.k === 'build') { if (d.plot.stall) this.snd.play('no'); else this.build(d.type, d.plot); } else if (d.k === 'move') { if (!g.move(d.s, c, r)) this.snd.play('back'); } else if (d.k === 'hand') this.putHand(d.plot);
  }
  putHand(p) { const g = this.game; if (g.placeHand(p.c, p.r)) { this.arm(null); this.slot(null); } else { this.snd.play('no'); this.app.toast('要放空格，或疊到同款同級的攤位上'); } }
  bind() {
    const E = this.el, H = E.hole; let d = null;
    const over = (el, make) => { /* 從按鈕拖到棋盤 */
      let q = null; el.addEventListener('pointerdown', e => { if (e.button || !this.game) return; const c = make.pick(e); if (!c) return; q = { c, p: this.pt(e), touch: e.pointerType !== 'mouse', el: e.target.closest('button') }; try { q.el.setPointerCapture(e.pointerId); } catch (x) {} });
      el.addEventListener('pointermove', e => { if (!q) return; const p = this.pt(e); if (!q.on && Math.hypot(p.x - q.p.x, p.y - q.p.y) > 12) { const o = make.drag(q.c); if (!o) { q = null; return; } q.on = true; this.ui.drag = o; this.ui.plot = null; this.arm(null); if (this.slotKind === 'stall') this.slot(null); } if (q && q.on && this.ui.drag) this.dragTo(this.ui.drag, p, q.touch); });
      const up = no => e => { if (!q) return; const was = q; q = null; if (was.on) { if (this.ui.drag) this.drop(this.ui.drag, no); this.eat = performance.now(); } }; el.addEventListener('pointerup', up(false)); el.addEventListener('pointercancel', up(true));
    };
    over(E.shelf, { pick: e => { const c = e.target.closest('.card'); return c && c.dataset.type !== 'claw' ? c.dataset.type : null; }, drag: t => { const g = this.game; if (g.hand) return null; if (g.coins < g.buildCost(t)) { this.poor(g.buildCost(t) - g.coins); return null; } return { k: 'build', type: t }; } });
    for (const k of ['crack', 'extra']) over(E[k], { pick: () => this.game.spell[k].cd <= 0 && k, drag: () => ({ k: 'spell', id: k }) });
    const click = (el, fn) => el.addEventListener('click', e => { if (!this.game || performance.now() - (this.eat || -999) < 60) return; fn(e); });
    click(E.shelf, e => { const c = e.target.closest('.card'); if (c) this.tapCard(c.dataset.type, c); }); click(E.crack, () => this.armSpell('crack')); click(E.extra, () => this.armSpell('extra')); click(E.hero, () => this.skill()); click(E.start, () => this.start());
    click(E.slot, e => { const b = e.target.closest('[data-b]'); if (b) this.slotAct(b.dataset.b, b); }); click(E.speed, () => this.setSpeed()); click(E.pause, () => { this.snd.play('tap'); this.app.pause(this); }); click(E.newfoe, () => { E.newfoe.hidden = true; this.newT = 0; }); click(E.tip, e => { if (e.target.closest('button')) this.tutOk(); });
    H.addEventListener('pointerdown', e => { if (e.button || !this.game) return; this.snd.unlock(); this.tutTouch(); try { H.setPointerCapture(e.pointerId); } catch (x) {} const p = this.pt(e); d = { p, h: this.hit(p), touch: e.pointerType !== 'mouse' }; this.ui.ptr = { ...p, plot: d.h.plot, hover: !d.touch }; });
    H.addEventListener('pointermove', e => {
      if (!this.game) return; const p = this.pt(e); if (!d) { const h = this.hit(p); this.ui.ptr = { ...p, plot: h.plot, hover: e.pointerType === 'mouse' }; H.style.cursor = h.plot || this.ui.arm ? 'pointer' : 'default'; return; }
      if (!d.on && Math.hypot(p.x - d.p.x, p.y - d.p.y) > 11) { d.on = true; const a = this.ui.arm; if (a && a.k === 'hand' && !d.h.stall) this.ui.drag = { k: 'hand' }; else if (d.h.stall && !(a && a.k !== 'build')) { this.arm(null); if (this.slotKind) this.slot(null); this.ui.drag = { k: 'move', s: d.h.stall }; } }
      if (this.ui.drag) this.dragTo(this.ui.drag, p, d.touch); else this.ui.ptr = { ...p, plot: null };
    });
    H.addEventListener('pointerup', e => { if (!d || !this.game) { d = null; return; } const q = d; d = null; if (this.ui.drag) this.drop(this.ui.drag); else this.tap(this.hit(q.on ? this.pt(e) : q.p), q.on ? this.pt(e) : q.p); if (q.touch) this.ui.ptr = null; });
    H.addEventListener('pointercancel', () => { d = null; this.ui.drag = null; this.ui.ptr = null; }); H.addEventListener('pointerleave', () => { if (!d) this.ui.ptr = null; });
    document.addEventListener('keydown', e => this.key(e));
  }
  tap(h, p) {
    const g = this.game, a = this.ui.arm; if (this.app.modalOpen) return;
    if (a) {
      if (a.k === 'crack') { const x = Math.max(0, Math.min(8, h.x)), y = Math.max(0, Math.min(10, h.y)); if (g.castCrack(x, y)) this.disarm(); return; } if (a.k === 'extra') { if (h.stall && g.castExtra(h.stall)) this.disarm(); else if (!h.stall) this.disarm(); return; }
      if (a.k === 'hand') { if (h.plot) this.putHand(h.plot); return; } if (a.k === 'build') { if (h.plot && !h.plot.stall) { this.build(a.type, h.plot); return; } this.arm(null); if (!h.stall) { this.snd.play('back'); return; } }
    }
    if (h.stall) { this.ui.plot = null; if (this.ui.sel === h.stall) this.slot(null); else { this.slot('stall', h.stall); this.snd.play('tap'); } return; }
    if (h.plot) { const was = this.ui.plot; if (this.slotKind) this.slot(null); this.ui.plot = was === h.plot ? null : h.plot; this.snd.play('tap'); return; }
    this.ui.plot = null; const had = this.slotKind; if (had) this.slot(null); if (h.foe) this.foeCard(h.foe.type); if ((h.road || !had) && g.hero && h.x > 0 && h.x < 8 && h.y > 0 && h.y < 10) g.heroMove(h.x, h.y);
  }
  key(e) {
    const g = this.game; if (!g || this.app.modalOpen || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), q = this.ui.sel; let ok = true;
    if (/^[1-9]$/.test(k)) { const c = this.cardEls[+k - 1]; if (c) this.tapCard(c.dataset.type, c); } else if (k === ' ') this.start(); else if (k === 'p' || (k === 'escape' && !this.ui.arm && !this.slotKind && !this.ui.plot)) this.app.pause(this); else if (k === 'escape') { this.ui.plot = null; this.arm(null); this.slot(null); }
    else if (k === 'f') this.setSpeed(); else if (k === 'q') this.skill(); else if (k === 'w') this.armSpell('crack'); else if (k === 'e') this.armSpell('extra'); else if (k === 'u' && q) { const c = g.upCost(q); if (q.lv === 3) this.app.toast('選一道招牌菜'); else if (!g.upgrade(q)) this.poor(c - g.coins); } else if (k === 's' && q) { g.sell(q); this.slot(null); } else if (k === 't' && q) { g.cycleMode(q); this.slotDirty = true; } else ok = false;
    if (ok) { this.snd.unlock(); e.preventDefault(); }
  }

  /* ───────── 秘方三選一 ───────── */
  cards() {
    const g = this.game, S = this.app, draw = () => {
      if (!g.offer) return;
      const R = ['', '普通', '稀有', '傳說'], ic = { sweet: 'icon:sweet', salty: 'icon:salty', spicy: 'icon:spicy', icy: 'icon:icy', late: 'icon:spicy', cold: 'icon:icy', offer: 'icon:peach', cash: 'icon:coin', stamp: 'icon:coin', bank: 'icon:coin', member: 'icon:coin', crack: 'icon:crack', dice: 'food:sausage', hero: 'bust:' + (g.hero ? g.hero.id : 'ama'), stick: 'food:tanghulu', master: 'icon:star', wheel: 'stall:boba:2', far: 'stall:cutlet:2', night: 'icon:extra', pack: 'food:boba', crowd: 'foe:gho:1', mix: 'icon:extra', try: 'food:cutlet', fast: 'food:soda', big: 'icon:extra', pair: 'food:hotpot', secret: 'icon:star' };
      const m = S.modal(`<h2>挑一張秘方</h2><p class="sub">這局都有效</p><div class="cards3">${g.offer.map((id, i) => { const c = NM.CARDS.find(q => q.id === id), have = g.cards[id] | 0; return `<button class="menu r${c.r}" data-i="${i}" data-r="${R[c.r]}">${art(ic[id] || 'icon:star', 52)}<b>${c.name}</b><span>${c.desc}</span><em>${have ? `已有 ${have} 張` : ''}</em></button>`; }).join('')}</div><div class="stack">${g.rerolls > 0 ? `<button class="btn paper sm wide" data-roll="0">換一批（免費 1 次）</button>` : !this.adRoll ? `<button class="btn paper sm wide" data-roll="1">看廣告再換一批（示範版免看）</button>` : ''}</div>`, { sticky: true, lg: true });
      m.onclick = e => { const c = e.target.closest('[data-i]'), r = e.target.closest('[data-roll]'); if (c) { this.snd.play('card'); S.close(); g.pickCard(+c.dataset.i); if (g.offer) draw(); else { this.keep(); const evs = g.ev; if (evs.length) this.hv.coins = null; } } else if (r) { if (r.dataset.roll === '1') this.adRoll = true; g.reroll(r.dataset.roll === '1'); this.snd.play('card'); draw(); } };
    }; draw();
  }

  /* ───────── 教學：阿嬤的提示 ───────── */
  tutBegin() {
    const L = TUT[this.mode.k === 'stage' ? this.game.stage.id : ''], done = this.save.tut; this.steps = L ? L.filter(s => !done[this.game.stage.id + s.id]) : []; if (this.game.wave > 1 || this.mode.replay) this.steps = this.steps.filter(s => s.late);
    this.step = null; if (!L || !this.steps.length) { this.steps = []; }
  }
  tutTick(dt) {
    const E = this.el, g = this.game; if (this.step) { const s = this.step; if (!this.app.modalOpen && !this.paused) this.stepT += dt; if (s.done && s.done(this) || s.ok && this.stepT > (g.phase === 'wave' ? 11 : 40)) this.tutOk(); else this.point(s); return; }
    this.tutWait = (this.tutWait || 0) - dt; if (this.tutWait > 0 || this.app.modalOpen || this.over) return; const s = this.steps[0]; if (!s) return; if (s.done && s.done(this)) { this.tutMark(s); return; } if (s.when && !s.when(this)) return;
    this.step = s; this.stepT = 0; E.newfoe.hidden = true; this.newT = 0; E.tip.innerHTML = `${art('bust:ama', 46)}<p>${s.text}</p>${s.ok ? '<button class="btn sm paper">好</button>' : ''}`; E.tip.hidden = false; NM.paintArt(E.tip);
  }
  tutMark(s) { this.steps = this.steps.filter(q => q !== s); this.save.tut[s.key || this.game.stage.id + s.id] = 1; NM.Save.soon(); }
  tutOk() { if (!this.step) return; this.tutMark(this.step); this.step = null; this.tutWait = .5; this.el.tip.hidden = true; this.finger(false); this.ui.hint = null; }
  tutTouch() { if (this.step && this.step.ok && this.stepT > 3.5) this.tutOk(); }
  finger(on) { this.el.hand.toggleAttribute('hidden', !on); } /* SVG 沒有 hidden 屬性，要用 attribute */
  point(s) {
    const h = this.el.hand, at = s.at && s.at(this); this.ui.hint = null; let x, y; if (!at || this.app.modalOpen || this.ui.drag) return this.finger(false);
    if (at.plot) { this.ui.hint = at.plot; x = this.view.px(at.plot.x); y = this.view.py(at.plot.y); } else if (at.x !== undefined) { x = this.view.px(at.x); y = this.view.py(at.y); } else { const el = typeof at === 'string' ? this.root.querySelector(at) : at; if (!el || !el.offsetParent) return this.finger(false); const r = el.getBoundingClientRect(), o = this.app.root.getBoundingClientRect(); x = r.left - o.left + r.width / 2; y = r.top - o.top + r.height * .6; }
    this.finger(true); h.style.left = x + 'px'; h.style.top = y + 'px';
  }
  bestPlot(type) { const g = this.game, R = STALLS[type].range[0]; let b = null, bs = -1; for (const p of g.plots) if (!p.stall) { let n = 0; for (const id in g.edges) { const e = g.edges[id]; for (let i = 0; i < e.n; i += 3) if (e.ys[i] > 0 && Math.hypot(e.xs[i] - p.x, e.ys[i] - p.y) <= R) n++; } if (n > bs) { bs = n; b = p; } } return b; }
}
const place = t => b => b.ui.arm && b.ui.arm.type === t ? { plot: b.bestPlot(t) } : `[data-type=${t}]`;
/* when = 何時出現；at = 手指指哪裡；done = 自動完成條件；ok = 有「好」按鈕 */
const TUT = {
  '1-1': [
    { id: 'a', text: '餓鬼快到了，先擺攤！點<b>珍奶攤</b>，再點發亮的格子。', at: place('boba'), done: b => b.game.stalls.length > 0 || b.game.wave > 0 },
    { id: 'b', text: '再擺一台<b>雞排攤</b>。有甜有鹹，客人才留得住。', at: place('cutlet'), done: b => b.game.stalls.length > 1 || b.game.wave > 0 },
    { id: 'c', text: '擺好了就按<b>開門</b>，放牠們進來吃。', at: () => '#bStart', done: b => b.game.wave > 0 },
    { id: 'd', text: '肚子就是血條，<b>越鼓越飽</b>。吃飽會付錢走人，沒吃飽就偷供品！', when: b => b.game.foes.some(f => f.y > 1.6), ok: 1, done: b => b.game.wave > 1 },
    { id: 'e', text: '有錢了。<b>點一下攤位</b>就能升級。', when: b => b.game.paid > 0 && b.game.stalls.some(s => b.game.coins >= b.game.upCost(s)), at: b => b.slotKind === 'stall' ? '[data-b=up]' : b.game.stalls[0] && { x: b.game.stalls[0].x, y: b.game.stalls[0].y }, done: b => b.used.upgrade || b.game.wave > 3 },
    { id: 'f', late: 1, text: '點<b>路面</b>，阿嬤就走過去幫忙。她的頭像亮了就點一下，塞大家一碗飯。', when: b => b.game.wave > 1 && b.game.foes.length > 2, ok: 1, at: () => '#bHero', done: b => b.used.skill || (b.used.hmove && b.game.wave > 3) },
    { id: 'g', late: 1, text: '太擠了！點<b>鞭炮</b>，再點人最多的地方。', when: b => b.game.wave > 3 && b.game.foes.length > 5 && b.game.spell.crack.cd <= 0, ok: 1, at: () => '#bCrack', done: b => b.used.crack },
  ],
  '1-2': [
    { id: 'a', text: '新攤位<b>剉冰</b>到了：一碗下去，附近的客人全部變慢。', ok: 1, done: b => b.game.wave > 0 },
    { id: 'b', late: 1, text: '頭上的小圖是牠<b>愛吃的口味</b>，餵對了多飽五成。燈猴愛甜、討厭冰。', when: b => b.game.wave > 2, ok: 1 },
    { id: 'c', late: 1, text: '沒錢又缺攤位？試試<b>夾夾樂</b>，運氣好直接夾到 3 級。', when: b => b.game.wave > 3 && b.game.phase === 'build' && b.game.coins >= 80, ok: 1, at: () => '[data-type=claw]', done: b => !!b.game.hand },
  ],
  '1-3': [
    { id: 'a', text: '同一隻連續吃到<b>兩種口味</b>會起反應。甜配鹹是鹹甜交替，停不下來！', ok: 1, done: b => b.game.wave > 1 },
    { id: 'b', late: 1, text: '攤車可以<b>推</b>：按住拖到別格。兩台同款同級拖在一起，直接合併升級。', when: b => b.game.phase === 'build' && b.game.wave > 1, ok: 1, done: b => b.used.move || b.used.merge },
    { id: 'c', late: 1, text: '大肚鬼王要來了。牠<b>愛吃鹹的</b>，雞排攤多準備幾台。', when: b => b.game.wave > 6 && b.game.phase === 'build', ok: 1, done: b => b.game.wave > 8 },
  ],
  '2-1': [
    { id: 'a', text: '這條街會<b>分岔</b>。路上的小圖告訴你：愛吃那種口味的客人會往哪走。', ok: 1, done: b => b.game.wave > 1 },
    { id: 'b', text: '右邊那條比較長。把<b>甜的</b>擺在右邊，愛甜的燈猴就會繞遠路。', ok: 1, done: b => b.game.wave > 2 },
  ],
};
NM.Battle = Battle;
})(typeof window !== 'undefined' ? window : globalThis);
