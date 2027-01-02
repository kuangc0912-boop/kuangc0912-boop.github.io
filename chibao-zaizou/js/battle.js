/* 吃飽再走 — 戰鬥控制
 * 接玩家的手指／滑鼠／鍵盤，轉成引擎指令；把引擎事件分給畫面、音效、介面。
 */
(function (root) {
'use strict';
const NM = root.NM, { STALLS, FOES, HEROES, TOOLS, REACTIONS, ITEMS, FLAVORS: FL } = NM, STEP = 1 / 60, art = NM.art;
const $ = id => document.getElementById(id);
const MODE = { first: '最前面', love: '愛吃的', strong: '最餓的', near: '最近的' };
const X = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
const money = n => `${art('icon:coin', 18)}${n}`, token = n => `${art('icon:token', 18)}${n}`;
const fl = (f, z = 18, c = '') => art('icon:' + f, z, z, c);
const tastes = D => D.picky ? '愛吃的口味一直換' : [D.love ? `${fl(D.love, 20)}愛吃${FL[D.love].name}` : '什麼都吃', D.hate ? `${fl(D.hate, 20)}討厭${FL[D.hate].name}` : ''].filter(Boolean).join('　');
NM.tastes = tastes;
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
/* 口味小牌、效果小牌 */
const chip = f => f ? `<span class="chip f-${f}">${fl(f, 16)}${FL[f].name}</span>` : '', role = t => `<span class="chip do f-${STALLS[t].fl || 'none'}">${STALLS[t].role}</span>`;
/* 三條小尺：不用看數字，也知道這一攤強在哪 */
const rank = (v, a) => a.reduce((n, q) => n + (v >= q), 1);
const gauge = (t, lv = 1, spec = -1) => {
  const d = STALLS[t], sp = spec >= 0 ? d.spec[spec] : {}, i = Math.min(lv, 3) - 1, v = k => sp[k] !== undefined ? sp[k] : Array.isArray(d[k]) ? d[k][i] : d[k], bar = (n, k) => `<span class="gg" aria-label="${n} ${k}/5"><i>${n}</i>${[1, 2, 3, 4, 5].map(q => `<u${q <= k ? ' class="on"' : ''}></u>`).join('')}</span>`, far = bar('範圍', rank(v('range'), [1.7, 2.1, 2.8, 3.5]));
  if (d.kind === 'support') return far + (spec < 0 ? '' : `<span class="gg"><i>旁邊快 ${Math.round(v('haste') * 100)}%　多賺 ${Math.round(v('tip') * 100)}%</i></span>`);
  return bar('威力', rank(v('dmg') + (v('burn') || 0) * (d.burnDur || 0), [8, 15, 25, 45])) + bar('速度', (sp.kind || d.kind) === 'aura' ? 5 : rank(v('rate'), [.45, .65, .95, 1.3])) + far;
};
Object.assign(NM, { chip, roleChip: role, gauge, PLAYICON: PLAY, HANDSVG: c => `<svg class="${c}" viewBox="0 0 46 46" aria-hidden="true"><path d="${NM.HANDPATH}" fill="#fff" stroke="#2b1a2e" stroke-width="3" stroke-linejoin="round"/></svg>` });

class Battle {
  constructor(app) {
    this.app = app; this.snd = app.snd; this.view = new NM.View($('board')); this.ui = {}; this.acc = 0; this.game = null; this.paused = false; this.hv = {}; this.root = $('battle');
    this.el = { hole: $('hole'), shelf: $('shelf'), slot: $('slot'), counter: $('counter'), start: $('bStart'), hero: $('bHero'), crack: $('bCrack'), extra: $('bExtra'), bag: $('bBag'), speed: $('bSpeed'), pause: $('bPause'), lives: $('hLives'), coins: $('hCoins'), wave: $('hWave'), boss: $('bossbar'), banner: $('banner'), tip: $('tip'), info: $('info'), newfoe: $('newfoe'), hand: $('hand'), peek: $('peek'), fly: $('fly'), ctrl: $('counter').querySelector('.ctrl'), spot: $('spot') };
    this.bind();
  }
  get save() { return NM.Save.d; }

  /* ───────── 開場 ───────── */
  begin(mode, opts, saved) {
    this.mode = mode; const g = this.game = saved ? NM.Game.load(saved) : new NM.Game(opts); this.ui = {}; this.acc = 0; this.paused = false; this.over = false; this.hv = {}; this.slotKind = null; this.leaks = {}; this.revived = !!mode.revived; this.adRoll = false; this.banked = mode.banked | 0; this.foeQ = []; this.used = {}; this.boss = null; this.tut = null; this.newT = 0; this.cg = 0; this.clawWait = false; this.claw = null; this.look = this.peekKey = this.over1 = null; this.low = false; this.went = null; this.wayDirty = true; this.leadK = ''; this.pick = null; this.el.bag.hidden = !this.bagOn(); this.root.classList.toggle('hasbag', this.bagOn()); this.root.classList.toggle('hasboss', g.endless || g.stage.waves.some(w => NM.parseWave(w, g.stage.spawns).some(u => FOES[u.type].boss)));
    this.speed = Math.min(this.save.set.speed || 1, this.maxSpeed()); this.view.festival = mode.k === 'festival'; this.view.fx = this.app.fx(); this.view.skin = this.save.skin; this.view.labels.clear(); this.layout(); this.view.setGame(g); this.shelf(); this.slot(null); this.heroBtn(); NM.paintArt(this.root);
    this.el.boss.hidden = this.el.newfoe.hidden = this.el.tip.hidden = true; this.finger(false); this.el.banner.innerHTML = ''; this.el.speed.textContent = this.speed + '×'; this.scene(); this.app.root.classList.toggle('first', mode.k === 'stage' && g.stage.id === '1-1' && !g.opts.was && !this.save.stars['1-1'] && !this.save.all); this.tutBegin(); if (g.offer) this.cards(); else if (g.forks.length && !this.save.tut.fork) this.app.forkInfo(this.forkN()); if (!saved) this.keep();
  }
  end() { this.bank(); this.game = null; this.snd.scene('menu', 0); }
  layout() {
    const a = this.app.root, W = a.clientWidth, H = a.clientHeight, r = this.el.hole.getBoundingClientRect(), o = a.getBoundingClientRect(); if (!r.width) return;
    /* 最上面一排有攤位格的地圖，上緣多留半格，屋頂上的招牌食物才不會被棚子或頭目條蓋住 */
    const g = this.game, phone = W <= 600 && H >= W;
    /* 只收掉純背景，保留路、攤位、加開攤位、機關與溫泉。 */
    const trim = c => {
      if (!phone || !g || g.stage.track || g.props.some(p => p.c === c) || g.pools.some(p => p.c === c)) return 0;
      return g.stage.map.some((line, i) => '#o='.includes(line[c]) || g.plotAt[c + ',' + i] || g.freeTile(c, i)) ? 0 : .72;
    };
    const trimLeft = trim(0), trimRight = trim(7);
    this.touchBox = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    const k = g && g.plots.some(p => p.r === 0) ? .45 * Math.min(r.width / (8 - trimLeft - trimRight), r.height / 10.45) : 0;
    this.view.layout(W, H, { x: r.left - o.left, y: r.top - o.top + k, w: r.width, h: r.height - k, trimLeft, trimRight });
  }
  scene() { const g = this.game; this.snd.scene(this.boss ? 'boss' : g.phase === 'wave' ? 'wave' : 'build', [0, 2, -3, -5, 3, -2, 5, -1][g.stage.world]); }
  /* 餵飽數計入通行證 */
  bank() { const g = this.game; if (!g) return; const n = g.stats.fed - this.banked; if (n > 0) { this.save.fed += n; this.banked = g.stats.fed; NM.Save.tick('fed', n); } for (const k in g.stats.seen) this.save.seen[k] = 1; NM.Save.put(); }
  keep() { const g = this.game, s = g && g.save(); if (s) { this.save.run = { g: s, mode: { ...this.mode, revived: this.revived, banked: this.banked } }; NM.Save.soon(); } }

  /* ───────── 每一格 ───────── */
  frame(dt) {
    const g = this.game; if (!g) return; const stop = this.paused || this.app.modalOpen || this.app.turned;
    if (!stop) { this.acc += dt * this.speed * this.slowmo(); let n = 0; while (this.acc >= STEP && n++ < 14) { g.step(STEP); this.acc -= STEP; if (g.offer || g.phase === 'won' || g.phase === 'lost') { this.acc = 0; break; } } if (this.acc > .2) this.acc = 0; }
    if (g.ev.length) { const ev = g.ev; g.ev = []; for (const e of ev) { try { this.handle(e); } catch (x) { if (!NM.err) console.error(NM.err = x); } } } /* 一個事件出錯，不能連累後面的輸贏判定 */
    if (this.wayDirty) { this.wayDirty = false; this.reroute(); }
    this.view.draw(stop && !this.over ? 0 : Math.min(dt * Math.max(1, this.speed * .75), .07), this.ui); if (!this.game) return; this.hud(dt); this.peekTick(); this.tutTick(dt);
    if (!stop) { if (this.newT > 0 && (this.newT -= dt) <= 0) this.el.newfoe.hidden = true; if (this.newT <= 0 && this.foeQ.length && this.el.tip.hidden) this.nextFoe(); const S = this.save.set; if (S.auto && g.phase === 'build' && g.wave > 0 && g.clear && g.canStart() && g.idle > 2.2 && !this.ui.drag) this.start(); }
  }
  /* 進行中挑位置時，時間放慢，才有空看說明 */
  slowmo() { const u = this.ui; return this.game.phase === 'wave' && (u.drag && u.drag.on && u.drag.k !== 'spell' || (u.arm && u.arm.k === 'build' || this.slotKind === 'bag') && performance.now() - this.armAt < 5000) ? .35 : 1; }
  handle(e) {
    const g = this.game, d = this.save; this.view.on(e); this.snd.on(e, g); if (REWAY[e.t]) this.wayDirty = true; if (QUEST[e.t]) NM.Save.tick(QUEST[e.t]); if (NM.Save.fin.length && !this.over) this.app.praise();
    switch (e.t) {
      case 'spawn': if (e.boss) { this.boss = e.f; this.bossUp(e.f); this.scene(); } if (!d.known[e.f.type]) { d.known[e.f.type] = 1; NM.Save.soon(); if (!e.boss) { this.foeQ.push(e.f.type); } } break;
      case 'rain': if (e.on) this.banner('下大雨了！', '路很滑，妖怪走比較快；麻辣鍋燒不久', false); else this.banner('雨停了', '', false); break;
      case 'wave': if (e.boss && this.speed > 1) { this.speed = 1; this.el.speed.textContent = '1×'; } this.banner(e.boss ? '頭目來了！' : g.wave === g.total ? '最後一波' : `第 ${e.n} 波`, e.boss ? this.bossLine(e.n) : '', e.boss); this.scene(); if (this.slotKind === 'claw') this.slot(null); break;
      case 'fed': NM.Save.tick('combo', g.combo); if (e.f && e.f.boss) NM.Save.tick('boss'); if (e.boss && this.boss === e.f) { this.boss = g.foes.find(f => f.boss && !f.gone) || null; if (!this.boss) this.el.boss.hidden = true; else this.bossUp(this.boss); this.scene(); } if (g.combo && this.ui.sel) this.slotDirty = true; break;
      case 'clear': this.view.text(`這波過關！+${e.coin + e.interest} 元`, 4, 4.6, { size: .42, c: NM.Art.SUN, life: 1.5, pop: 1 }); this.scene(); this.bank(); if (g.endless) NM.Save.tick('night', g.wave); if (g.phase !== 'won') this.keep(); break;
      case 'react': { const id = e.sk || e.key; for (const k of [e.key, e.sk]) if (k && !d.found[k]) { d.found[k] = 1; NM.Save.soon(); if (k === id && !this.app.root.classList.contains('first')) this.app.toast(e.sk ? `隱藏菜單「${NM.SECRETS[e.sk].name}」：效果 1.7 倍！` : `${NM.REACTIONS[e.key].name}：${NM.REACTIONS[e.key].fx}！`, 1); } this.used.react = 1; break; }
      case 'leak': this.leaks[e.f.type] = (this.leaks[e.f.type] | 0) + e.n; if (this.boss === e.f && !e.again) { this.boss = null; this.el.boss.hidden = true; } break;
      case 'build': case 'upgrade': case 'merge': case 'move': case 'sell': case 'card': if (this.ui.sel && this.ui.sel.sold || this.ui.sel && !g.stalls.includes(this.ui.sel)) this.slot(null); else if (this.slotKind === 'stall') this.slotDirty = true; this.hv.coins = null; if (g.phase === 'build') this.keep(); this.used[e.t] = 1; break;
      case 'ready': if (this.slotKind === 'stall') this.slotDirty = true; break;
      case 'item': case 'prop': case 'fix': this.used[e.t] = 1; this.hv.coins = null; if (g.phase === 'build') this.keep(); break;
      case 'crack': case 'skill': case 'hmove': case 'extra': this.used[e.t] = 1; break;
      case 'offer': this.cards(); this.keep(); break;
      case 'won': this.over = true; /* 進度等結算那一刻才清掉：這 1.5 秒內網頁被關，還能從這一波再打 */ setTimeout(() => this.game === g && this.app.result(this, e.stars), 1500); break;
      case 'lost': this.over = true; this.lastRun = this.save.run; this.save.run = null; this.bank(); setTimeout(() => this.game === g && this.app.lost(this), 1100); break;
    }
  }
  /* ───────── 岔路 ───────── */
  forkN() { return Math.max(...this.game.forks.map(e => e.next.length)); }
  /* 攤位一變，看看有沒有妖怪改走別條路；有的話，在那條路上講一聲 */
  reroute() {
    const g = this.game; if (!g.forks.length || g.stalls.some(s => s.mv > 0)) return; const at = g.ways().at, n = g.due, was = this.went, now = {}, by = {}; for (const f in at) for (const to in at[f]) for (const q of at[f][to]) if (!q.maybe) now[f + ':' + q.type] = to;
    this.went = { n, now }; if (!was || was.n !== n) return; for (const k in now) if (was.now[k] && was.now[k] !== now[k]) (by[now[k]] = by[now[k]] || []).push(k);
    for (const id in by) { const e = g.edges[id], p = NM.edgeAt(e, Math.min(e.len * .5, 2.4), {}), L = by[id].map(k => FOES[k.split(':')[1]].name); this.view.text(`${L.length > 2 ? L.length + ' 種妖怪' : L.join('、')}改走這邊！`, Math.max(2, Math.min(6, p.x)), p.y - .5, { size: .31, c: NM.Art.SUN, life: 2, pop: 1, up: .4 }); this.snd.play('star', 0); if (by[id].some(k => g.edges[k.split(':')[0]].next[0].id !== id)) this.used.lured = 1; }
    if (Object.keys(by).length) this.info();
  }
  /* 挑一攤、一格，示範怎麼把下一波的妖怪引到遠路 */
  lead() {
    const g = this.game, key = [g.due, g.coins, g.stalls.length].join(); if (key === this.leadK) return this.leadV; this.leadK = key; let b = null;
    for (const { type } of g.crowd()) { const f = FOES[type].love; if (f) for (const t of g.loadout) if (STALLS[t].fl === f && g.buildCost(t) <= g.coins) for (const p of g.plots) { const s = !p.stall && g.sway(t, p).find(q => q.more > 1.5); if (!s) continue; const v = g.scout(t, p).v; if (!b || v > b.v) b = { foe: type, stall: t, plot: p, v, more: s.more }; } }
    return this.leadV = b;
  }
  /* 點到暗的路 */
  roadCard() { const n = this.el.newfoe; n.innerHTML = `<span class="quad">${['sweet', 'salty', 'spicy', 'icy'].map(f => fl(f, 23)).join('')}</span><span><b>這條路現在沒有妖怪走</b><small>妖怪平常走近路。在這條路旁邊擺牠愛吃的，牠就會改走這裡。</small></span>`; n.hidden = false; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; NM.paintArt(n); this.newT = 6.5; }
  bossLine(n) { const w = this.game.waveSpec(n).find(u => FOES[u.type].boss); return w ? `${FOES[w.type].name}・${FOES[w.type].title}` : ''; }
  banner(t, s, boss) { this.el.banner.innerHTML = `<div class="${boss ? 'boss' : ''}">${t}${s ? `<small>${s}</small>` : ''}</div>`; }
  bossUp(f) { const D = f.def, b = this.el.boss; b.innerHTML = `${art('foe:' + f.type, 33, 31)}<b>${D.name}</b>${D.love ? fl(D.love, 18) : ''}<span class="mt"><i>飽</i><i class="meter"><u></u></i></span><span class="mt hic"><i>嗝</i><i class="meter"><u></u></i></span>`; b.hidden = false; b.setAttribute('aria-label', `頭目${D.name}，點一下看說明`); NM.paintArt(b); [this.bossBar, this.hicBar] = b.querySelectorAll('u'); this.hv.boss = this.hv.hic = null; }
  nextFoe() { const t = this.foeQ.shift(); if (t) this.foeCard(t, '新妖怪'); }
  foeCard(t, tag) { const D = FOES[t], n = this.el.newfoe; n.innerHTML = `${art('foe:' + t, 58)}<span><b>${D.name}</b>${tag ? ` <span class="tag">${tag}</span>` : ''}<small>${tastes(D)}</small><small>${D.desc}${D.boss ? '嗝滿了，會停住 3 秒多。' : ''}</small></span>`; n.hidden = false; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; NM.paintArt(n); this.newT = 6.5; }

  /* ───────── 上下面板 ───────── */
  shelf() {
    const g = this.game, s = this.el.shelf, L = g.loadout, claw = L.length > 2, n = L.length + (claw ? 1 : 0), pic = (k, f) => `<span class="pic">${art(k, 44)}${f ? fl(f, 20, 'fl') : ''}</span>`;
    s.innerHTML = L.map((t, i) => { const d = STALLS[t], c = g.buildCost(t); return `<button class="card f-${d.fl || 'none'}" data-type="${t}" aria-label="${d.name}，${c} 元，${d.role}。${d.how}" title="${d.how}（按 ${i + 1}）">${pic('food:' + t, d.fl)}<span class="nm">${d.short}</span><span class="ro">${d.role}</span><span class="hw">${d.how}</span><span class="pr">${money(c)}</span></button>`; }).join('')
      + (claw ? `<button class="card claw" data-type="claw" aria-label="夾夾樂，花錢隨機拿一台攤位" title="夾夾樂：花錢隨機拿一台攤位">${pic('icon:claw')}<span class="nm">夾夾樂</span><span class="ro">隨機</span><span class="hw">花錢隨機拿一台攤位。</span><span class="pr" id="clawPr"></span></button>` : '') + '<p class="hint-keys">數字鍵選攤位，空白鍵開始<br>U 升級・T 換目標・S 賣掉<br>Q 絕招・W 鞭炮・E 加菜<br>B 道具・P 暫停</p>';
    s.classList.toggle('few', n < 4); s.classList.toggle('many', n > 5); NM.paintArt(s); this.cardEls = [...s.querySelectorAll('.card')]; this.hv.coins = null;
  }
  heroBtn() { const g = this.game, b = this.el.hero; b.hidden = !g.hero; if (g.hero) { b.innerHTML = `${art('bust:' + g.hero.id, 46)}<span class="tl">${g.hero.def.act}</span><span class="cd"></span><span class="n"></span><span class="lv">1</span>`; b.setAttribute('aria-label', `${g.hero.def.name}的絕招：${g.hero.def.skill}`); b.title = `${g.hero.def.skill}：${g.hero.def.skillDesc}（Q）`; NM.paintArt(b); } this.hv.hlv = 0; }
  hud(dt) {
    const g = this.game, h = this.hv, E = this.el, set = (k, v, fn) => { if (h[k] !== v) { const old = h[k]; h[k] = v; fn(v, old); } }, bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
    set('lives', g.lives, (v, o) => { E.lives.querySelector('b').textContent = v; E.lives.classList.toggle('low', v <= g.maxLives * .35); if (o !== undefined && o !== null) bump(E.lives); });
    set('coins', g.coins, (v, o) => { E.coins.querySelector('b').textContent = v; if (o && v > o + 9) bump(E.coins); for (const c of this.cardEls) { const t = c.dataset.type; c.classList.toggle('poor', v < (t === 'claw' ? g.clawCost() : g.buildCost(t))); } this.poorSlot(); });
    const cp = $('clawPr'); if (cp) set('claw', g.clawCost(), v => { cp.innerHTML = money(v); NM.paintArt(cp); h.coins = null; }); set('wave', g.wave, v => { E.wave.innerHTML = g.endless ? `第 <b>${v}</b> 波` : `<b>${v}</b>/${g.total}<i>波</i>`; });
    const tool = (el, k, cd, max) => { const p = Math.max(0, cd) / max; set(k, cd > 0 ? Math.ceil(cd) : 0, v => { el.querySelector('.n').textContent = v || ''; el.classList.toggle('ready', !v); }); set(k + 'p', Math.round(p * 100), v => el.querySelector('.cd').style.setProperty('--p', v + '%')); };
    tool(E.crack, 'ck', g.spell.crack.cd, g.spell.crack.max * (1 - g.mod.crackCd)); tool(E.extra, 'ex', g.spell.extra.cd, g.spell.extra.max); if (g.hero) { tool(E.hero, 'hr', g.hero.skill, g.hero.def.skillCd * (1 - Math.min(.5, g.mod.skillCd))); set('hlv', g.hero.lv, v => { E.hero.querySelector('.lv').textContent = v; }); }
    if (this.boss && this.bossBar) set('boss', Math.round((1 - this.boss.hp / this.boss.max) * 200), v => { this.bossBar.style.width = v / 2 + '%'; }), set('hic', Math.round(Math.min(1, this.boss.burp > 0 ? 1 : this.boss.hic / this.boss.hicMax) * 50), v => { this.hicBar.style.width = v * 2 + '%'; }), set('burp', this.boss.burp > 0, v => { E.boss.classList.toggle('burp', v); });
    if (!E.bag.hidden) { set('bag', g.bag, v => { E.bag.querySelector('.lv').textContent = v; E.bag.classList.toggle('ready', v > 0); }); E.bag.classList.toggle('on', this.slotKind === 'bag'); } if (this.slotKind === 'prop') this.propBtn();
    E.crack.classList.toggle('on', !!(this.ui.arm && this.ui.arm.k === 'crack')); E.extra.classList.toggle('on', !!(this.ui.arm && this.ui.arm.k === 'extra'));
    const last = g.wave >= g.total, busy = g.phase === 'won' || g.phase === 'lost' || g.phase === 'wave' && (g.queue.length > 0 || last), bonus = busy ? 0 : g.earlyBonus(), left = busy ? g.queue.length + g.foes.length : 0; set('start', [g.wave, g.phase, busy, bonus, left].join(), () => {
      const nx = busy ? [] : g.wavePreview(g.wave + 1).slice(0, 3); E.start.disabled = busy; E.start.classList.toggle('go', !busy && g.phase === 'build' && g.stalls.length > 0);
      const fin = g.phase === 'won' || g.phase === 'lost', html = `<span class="a"><span class="t">${fin ? '結束' : busy ? '進行中' : g.phase === 'wave' ? '提早開始' : '開始'}</span><span class="s">${fin ? '辛苦了' : busy ? `還有 ${left} 隻妖怪` : `<span class="wv">第 ${g.wave + 1} 波${bonus ? '，' : ''}</span>${bonus ? `+${bonus} 元` : ''}`}</span></span><span class="nx">${nx.map(n => `<span>${art('foe:' + n.type, 36)}${FOES[n.type].love ? fl(FOES[n.type].love, 17, 'lv') : ''}<i>${n.count}</i></span>`).join('')}</span>`; E.start.innerHTML = html; NM.paintArt(E.start); this.info();
    });
    this.slotT = (this.slotT || 0) + dt; if (this.slotKind === 'stall' && (this.slotDirty || this.slotT > .5)) { this.slotT = 0; if (this.slotDirty) this.slot('stall'); else this.slotStats(); this.slotDirty = false; } if (this.slotKind === 'claw' && this.claw) { this.claw.draw(dt); if (this.clawWait && !this.claw.busy) { this.clawWait = false; if (g.hand) { this.snd.play('prize', g.hand.lv); this.slot('hand'); this.arm({ k: 'hand' }); } else this.slot(null); } }
  }
  /* ───────── 攤位說明 ─────────
   * 選了攤位：說明出現在攤台上（peek）。拖著它找位置：手會擋住下面，所以改浮在棋盤上緣（fly），還會評估那一格好不好。 */
  peekTick() {
    const g = this.game, u = this.ui, E = this.el, wide = this.app.wide, d = u.drag && u.drag.on && u.drag.k !== 'spell' && u.drag.k !== 'item' ? u.drag : null, a = u.arm, p = u.ptr; let q = null, fly = false; E.counter.classList.toggle('aim', !wide && !!(a && a.k === 'item' || u.drag && u.drag.on && u.drag.k === 'item')); u.look = a || this.slotKind === 'bag' ? null : this.look;
    if (d) { const s = d.k === 'move' ? d.s : d.k === 'hand' ? { ...g.hand, spec: -1 } : { type: d.type, lv: 1, spec: -1 }; q = { k: d.k, type: s.type, lv: s.lv, spec: s.spec, plot: d.plot, self: d.k === 'move' ? d.s : null, drag: 1 }; fly = !wide; }
    else if (this.slotKind === 'bag') q = this.pick ? { k: 'item', id: this.pick, n: this.save.bag[this.pick] | 0, on: !!(a && a.k === 'item' || u.drag && u.drag.k === 'item'), left: g.bag, no: this.noItem(this.pick) } : { k: 'bag', left: g.bag };
    else if (a && a.k === 'build') { const at = p && p.plot && !p.plot.stall && p.hover && (!p.touch || performance.now() - p.t0 > 160) ? p.plot : null; q = { k: 'build', type: a.type, lv: 1, spec: -1, plot: at || u.plot, ask: !at && !!u.plot }; fly = !wide && !!at; }
    else if (a && TOOLS[a.k]) q = { k: 'tool', tool: a.k }; else if (this.look) q = { k: 'look', type: this.look, lv: 1, spec: -1, plot: u.plot && !u.plot.stall ? u.plot : null }; else if (this.over1 && !this.slotKind && !g.hand) q = { k: 'look', type: this.over1, lv: 1, spec: -1 }; else if (u.plot && !u.plot.stall && !this.slotKind) q = { k: 'plot' };
    const T = q && q.plot, key = q ? [fly, q.k, q.type || q.tool || q.id, q.n, q.on, q.left, q.no, q.left === undefined ? '' : this.save.tokens, q.lv, q.spec, T ? T.c + ',' + T.r + (T.stall ? T.stall.id : '') : '-', q.ask, g.stalls.length, q.type ? g.coins >= g.buildCost(q.type) : '', g.wave].join() : '';
    if (key !== this.peekKey) {
      this.peekKey = key; for (const c of this.cardEls) c.classList.toggle('look', !a && c.dataset.type === this.look); const box = fly ? E.fly : E.peek, other = fly ? E.peek : E.fly; other.hidden = true; box.hidden = !q; if (q) { box.innerHTML = this.intro(q); NM.paintArt(box); } E.ctrl.hidden = !wide && (this.slotKind === 'stall' || this.slotKind === 'prop' || !!q && !fly);
    } else E.ctrl.hidden = !wide && (this.slotKind === 'stall' || this.slotKind === 'prop' || !!q && !fly);
    if (!wide && E.counter.offsetHeight !== this.cg) this.root.style.setProperty('--cg', (this.cg = E.counter.offsetHeight) + 'px');
    if (fly) { const y = d ? d.y : p.y, S = this.view.row, top = E.fly.offsetTop, h = E.fly.offsetHeight; if (!this.low && y - S * 1.5 < top + h) this.low = true; else if (this.low && y > this.app.root.clientHeight * .52) this.low = false; E.fly.classList.toggle('low', this.low); } else this.low = false;
  }
  intro(q) {
    const g = this.game, x = `<button class="ib" data-b="bagx" aria-label="${q.on ? '取消' : '收起道具'}">${X}<small>${q.on ? '取消' : '收起'}</small></button>`;
    if (q.k === 'bag') return `<div class="pk">${art('icon:bag', 42)}<div class="tx"><div class="hd"><b>${q.left > 0 ? `這一關還能用 ${q.left} 個道具` : '這一關的道具用完了'}</b><span class="co">${token(this.save.tokens)}</span></div><p>點一個道具，會寫出它的效果。</p></div>${x}</div>`;
    if (q.k === 'item') { const I = ITEMS[q.id], buy = !q.n && q.left > 0, no = this.save.tokens < I.price; return `<div class="pk">${art('icon:' + q.id, 44)}<div class="tx"><div class="hd"><b>${I.name}</b>${q.n ? `<span class="tag j">有 ${q.n} 個</span>` : ''}</div><p>${I.how}</p><p class="use${q.on ? ' go' : ''}">${q.left <= 0 ? '這一關的道具用完了。' : q.no && q.n ? q.no : q.on ? I.tip + '。' : I.use}</p></div>${buy ? `<button class="btn sm sun buy${no ? ' poor' : ''}" data-b="buy">買 1 個<span>${token(I.price)}</span></button>` : q.n && q.id === 'lucky' && q.left > 0 ? '<button class="btn sm jade buy" data-b="use">使用</button>' : ''}${x}</div>`; }
    if (q.k === 'plot') return `<div class="pk ask"><b>這一格要擺什麼？</b><p>點下面的攤位，會寫出它的效果。</p></div>`;
    if (q.k === 'tool') { const t = TOOLS[q.tool]; return `<div class="pk">${art('icon:' + q.tool, 46)}<div class="tx"><div class="hd"><b>${t.name}</b></div><p>${t.how}</p></div><button class="ib" data-b="off" aria-label="取消">${X}</button></div>`; }
    const d = STALLS[q.type], sp = q.spec >= 0 ? d.spec[q.spec] : null, cost = g.buildCost(q.type), miss = cost - g.coins, buy = q.k === 'build' || q.k === 'look', fans = d.fl && g.wave < g.total ? g.wavePreview(g.wave + 1).filter(n => FOES[n.type].love === d.fl) : [];
    return `<div class="pk f-${d.fl || 'none'}">${art(`stall:${q.type}:${q.lv}:${q.spec}:${this.save.skin}`, 44, 60)}<div class="tx"><div class="hd"><b>${sp ? sp.name : d.name}</b>${q.lv > 1 ? `<span class="tag s">${q.lv} 級</span>` : ''}${chip(d.fl)}${sp ? '' : role(q.type)}${buy ? `<span class="co${miss > 0 ? ' no' : ''}">${miss > 0 ? `還差 ${miss} 元` : money(cost)}</span>` : ''}</div><p>${sp ? sp.desc : d.hows[q.lv - 1]}</p>${q.ask ? '' : `<div class="gs">${gauge(q.type, q.lv, q.spec)}${fans.length ? `<span class="fans">下一波${fans.map(n => art('foe:' + n.type, 20)).join('')}愛吃</span>` : ''}</div>${q.plot || q.drag || sp ? '' : `<p class="use">${d.use}</p>`}`}</div>${q.drag || !buy || q.ask ? '' : `<button class="ib" data-b="demo" aria-label="看${d.name}的示範">${PLAY}<small>示範</small></button>`}</div>${q.plot || q.drag ? `<div class="at"><div class="tx">${this.where(q)}</div>${q.ask ? '<button class="btn sm" data-b="put">擺這裡</button>' : ''}</div>` : ''}`;
  }
  /* 這一格好不好：餵得到多長的路、跟旁邊的攤位有什麼組合 */
  where(q) {
    const g = this.game, P = q.plot; if (!P) return '<span>移到發亮的格子上，再放開手指。</span>'; if (q.self && P === q.self.plot) return '<span>現在就擺在這裡。</span>';
    if (P.stall && P.stall !== q.self) { if (q.k === 'move') { const k = g.dropKind(q.self, P.c, P.r); return k === 'merge' ? `<b>兩台合併，升一級！</b>` : `<span>跟${P.stall.def.name}互換位置。</span>`; } if (q.k === 'hand' && q.lv < g.cap && P.stall.type === q.type && P.stall.lv === q.lv) return '<b>疊上去合併，升一級！</b>'; return '<span>這格已經有攤位了。</span>'; }
    const w = g.scout(q.type, P, q), n = Math.max(1, Math.round(w.v)), d = STALLS[q.type], sup = d.kind === 'support', sw = g.sway(q.type, P, q).sort((a, b) => Math.abs(b.more) - Math.abs(a.more) || !!a.fl - !!b.fl)[0], who = !sw ? '' : !sup ? `愛吃${FL[d.fl].name}的妖怪` : sw.fl ? '有些妖怪' : '所有妖怪', far = sw && sw.more > .5, star = [0, 1, 2].map(i => art('icon:star' + (i < w.grade ? '' : ':1'), 17)).join('');
    const say = far ? `${who}會改走這條路，多走 ${Math.round(sw.more)} 格` : w.dead ? '這條路沒有妖怪走，擺這裡沒用' : sup ? w.v ? `旁邊有 ${w.v} 台攤位會變快` : '旁邊沒有攤位，擺這裡沒用' : w.grade === 3 ? `好位置，餵得到 ${n} 格路` : w.grade === 2 ? `還可以，餵得到 ${n} 格路` : w.grade === 1 ? `不太好，只餵得到 ${n} 格路` : '離路太遠，餵不到妖怪';
    return `${w.grade || !far ? `<span class="str">${star}</span>` : ''}<b>${say}</b>${sw && sw.more < -.5 ? `<span class="mate no">${who}會改走近路，少走 ${Math.round(-sw.more)} 格</span>` : ''}${w.mates.map(m => { const [x, y] = m.key.split('+'); return `<span class="mate">${fl(x, 16)}${fl(y, 16)}跟${m.s.def.short}一起餵：${REACTIONS[m.key].fx}</span>`; }).join('')}${w.help ? `<span class="mate">旁邊有叫賣攤：快 ${Math.round(w.help * 100)}%</span>` : ''}`;
  }
  /* slot：攤台下方那塊會換內容的區域 */
  slot(kind, sel) {
    const g = this.game, s = this.el.slot, C = this.el.counter; if (kind !== 'claw') this.clawWait = false; /* 動畫沒看完就關掉，攤位照樣到手上 */ if (kind !== 'stall') this.ui.sel = null; else if (sel) this.ui.sel = sel; if (kind !== 'prop') this.ui.prop = null; else if (sel) this.ui.prop = sel; if (kind !== 'bag') { this.pick = null; if (this.ui.arm && this.ui.arm.k === 'item') this.arm(null); } this.slotKind = kind; this.claw = null; this.el.info.hidden = true; if (g.hand && !kind) { kind = this.slotKind = 'hand'; this.ui.arm = { k: 'hand' }; }
    const wide = this.app.root.classList.contains('wide'); this.el.shelf.hidden = !wide && !!kind; if (kind) this.look = null; if (!kind) { s.innerHTML = ''; this.info(); return; }
    if (kind === 'stall') {
      const q = this.ui.sel, d = q.def, sp = q.spec >= 0 ? d.spec[q.spec] : null, up = g.upCost(q), three = q.lv === 3;
      s.innerHTML = `<div class="ins"><div class="ins-h">${art(`stall:${q.type}:${q.lv}:${q.spec}:${this.save.skin}`, 38, 44)}<div class="tx"><b>${sp ? sp.name : d.name}</b> <span class="tag s">${q.lv} 級</span> ${d.fl ? fl(d.fl, 20) : ''}<div class="st" id="insSt"></div></div><button class="x" data-b="close" aria-label="關閉">${X}</button></div>`
        + (three ? `<div class="pick2">${d.spec.map((o, i) => `<button class="btn paper sm" data-b="spec${i}"><b>${o.name}</b><small>${NM.cl(o.desc)}</small><span class="c">${q.freeSpec ? '免費！' : money(up)}</span></button>`).join('')}</div>` : `<div class="st how">${sp ? sp.desc : d.hows[q.lv - 1]}</div>`)
        + `<div class="ins-b">${d.kind === 'support' || d.kind === 'lay' || q.st.kind === 'aura' ? '' : `<button class="btn paper sm" data-b="mode">先餵${MODE[q.mode]}</button>`}<button class="btn paper sm" data-b="sell">賣掉 +${g.sellValue(q)}</button>${q.lv < Math.min(3, g.cap) ? `<button class="btn sm jade up" data-b="up">升級 ${money(up)}</button>` : g.stage.cap ? `<b>這關最多 ${g.cap} 級</b>` : ''}</div></div>`;
      this.slotStats();
    } else if (kind === 'bag') {
      s.innerHTML = `<div class="items">${NM.ITEM_ORDER.map((id, i) => { const I = ITEMS[id], n = this.save.bag[id] | 0; return `<button class="card${this.pick === id ? ' on' : ''}${g.bag > 0 ? '' : ' poor'}" data-item="${id}" aria-label="${I.name}，${n ? `有 ${n} 個` : `${I.price} 枚代幣`}。${I.how}" title="${I.how}（按 ${i + 1}）"><span class="pic">${art('icon:' + id, 38)}</span><span class="nm">${I.name}</span><span class="ro">${I.role}</span><span class="pr${n ? ' own' : ''}">${n ? `有 ${n} 個` : token(I.price)}</span></button>`; }).join('')}</div>`;
    } else if (kind === 'prop') {
      const p = this.ui.prop, D = p.def; s.innerHTML = `<div class="ins"><div class="ins-h">${art('icon:' + p.k, 44)}<div class="tx"><b>${D.name}</b><div class="st how">${D.how}</div></div><button class="x" data-b="close" aria-label="關閉">${X}</button></div><div class="ins-b" id="propB"></div></div>`; this.propK = ''; this.propBtn();
    } else if (kind === 'claw') {
      const o = g.clawOdds(), cost = g.clawCost(); s.innerHTML = `<div class="ins"><div class="cwrap"><canvas id="clawCv" style="width:88px;height:72px;flex:none" aria-hidden="true"></canvas><div class="tx"><div class="hd"><b>隨機拿一台攤位</b><button class="x" data-b="close" aria-label="關閉">${X}</button></div><div class="odds">${o.map((v, i) => `<span>${i + 1} 級 ${Math.round(v * 100)}%</span>`).join('')}</div></div></div><div class="ins-b"><button class="btn sm sun up" data-b="grab">夾！${money(cost)}</button></div></div>`; this.claw = new NM.ClawAnim($('clawCv'));
    } else if (kind === 'hand') { const h = g.hand; s.innerHTML = `<div class="ins"><div class="cwrap">${art(`stall:${h.type}:${h.lv}:-1:${this.save.skin}`, 60, 72)}<div class="tx"><b>${h.lv} 級${STALLS[h.type].name}</b><br>${STALLS[h.type].hows[Math.min(h.lv, 3) - 1]}</div><button class="btn paper sm" data-b="dump">賣掉 +${Math.floor(h.invest * .7)}</button></div><div class="st how">點格子放下去。${h.lv >= g.cap ? '已達上限，請選空格。' : '疊在一樣的攤位上，會升一級。'}</div></div>`; }
    NM.paintArt(s); this.poorSlot();
  }
  slotStats() {
    const q = this.ui.sel, e = $('insSt'), g = this.game; if (!q || !e) return; const t = q.st, d = q.def, n = v => v >= 10 ? Math.round(v) : +v.toFixed(1);
    if (d.kind === 'support') { const u = q.lv < Math.min(3, g.cap) ? [d.haste[q.lv], d.tip[q.lv]] : [t.giveHaste, t.giveTip]; e.innerHTML = `<span>${q.lv < Math.min(3, g.cap) ? '升級後：' : '現在：'}快 ${Math.round(u[0] * 100)}%</span><span>多賺 ${Math.round(u[1] * 100)}% · 攔 ${d.call[q.lv < Math.min(3,g.cap) ? q.lv : q.lv-1]} 隻</span>`; return; }
    const nx = q.lv < Math.min(3, g.cap) ? d.dmg[q.lv] * t.mul * (1 + t.boost) : 0; e.innerHTML = `<span>威力 ${n(t.dmg)}${nx ? `<em> → ${n(nx)}</em>` : ''}</span>${d.kind === 'lay' ? `<span>路上 ${g.eggsOf(q)}/${t.eggs} 顆蛋</span>` : `<span>每秒 ${n(t.rate * (t.kind === 'aura' ? 1 : g.speedMul(q)))} 次</span>`}<span>範圍 ${n(t.range)}</span><span>${q.mv > 0 ? '準備中' : `餵飽 ${q.fed} 隻`}</span>`;
  }
  /* 寬螢幕右側空著的時候，列出下一波的妖怪和口味 */
  info() {
    const g = this.game, s = this.el.info; if (!g) return; const n = Math.min(g.wave + 1, g.total), L = this.app.root.classList.contains('wide') && !this.slotKind && g.wave < g.total ? g.wavePreview(n) : []; s.hidden = !L.length; if (!L.length) return;
    const W = g.forks.length ? g.ways(g.crowd(n)).at : null, path = t => { let far = 0, mix = 0; for (const f in W) for (const to in W[f]) for (const q of W[f][to]) if (q.type === t) { if (q.maybe) mix = 1; else if (g.edges[f].next[0].id !== to) far = 1; } return W ? ` <span class="tag${far || mix ? ' s' : ''}">${mix ? '看口味' : far ? '走遠路' : '走近路'}</span>` : ''; };
    s.innerHTML = `<h3>第 ${n} 波的妖怪</h3>${L.map(u => { const D = FOES[u.type]; return `<div class="who">${art('foe:' + u.type, 46)}<div><b>${D.name}</b> ×${u.count}${path(u.type)}<small>${tastes(D)}</small></div></div>`; }).join('')}`; NM.paintArt(s);
  }
  poorSlot() { const g = this.game, s = this.el.slot; if (!g) return; const q = this.ui.sel; if (this.slotKind === 'stall' && q) { const c = g.upCost(q); s.querySelectorAll('[data-b=up],[data-b=spec0],[data-b=spec1]').forEach(b => b.classList.toggle('poor', g.coins < c)); } if (this.slotKind === 'claw') { const b = s.querySelector('[data-b=grab]'); if (b) b.classList.toggle('poor', g.coins < g.clawCost()); } }
  /* 機關的按鈕：付錢、正在動、休息中 */
  propBtn() {
    const g = this.game, p = this.ui.prop, e = $('propB'); if (!p || !e) return; const D = p.def, c = g.propCost(p), wait = p.k === 'train' || p.k === 'light' || p.k === 'fan', st = p.on ? 'on' : p.cd > 0 ? 'cd' + Math.ceil(p.cd) : wait && g.phase === 'build' ? 'wait' : g.coins < c ? 'poor' + (c - g.coins) : 'go'; if (st === this.propK) return; this.propK = st;
    e.innerHTML = st === 'on' ? `<p class="stt">${D.on}</p>` : st[0] === 'c' ? `<p class="stt">休息中，再等 ${Math.ceil(p.cd)} 秒。</p>` : `<p class="stt">${st === 'wait' ? '等妖怪出來再用。' : D.use}</p><button class="btn sm sun up${st === 'go' ? '' : ' poor'}" data-b="pay">${st[0] === 'p' ? `還差 ${c - g.coins} 元` : `${D.ask} ${c ? money(c) : '免費'}`}</button>`; NM.paintArt(e);
  }
  slotAct(b, el) {
    const g = this.game, q = this.ui.sel;
    if (b === 'pay') { const p = this.ui.prop, c = g.propCost(p); if (g.useProp(p)) return void this.slot(null); if (g.coins < c) return this.poor(c - g.coins, el); this.snd.play('no'); return void this.app.toast('妖怪出來以後才能用'); }
    if (b === 'close') { this.snd.play('back'); this.disarm(); this.slot(null); } else if (b === 'mode') { g.cycleMode(q); this.snd.play('tap'); el.textContent = '先餵' + MODE[q.mode]; } else if (b === 'sell') { g.sell(q); this.slot(null); }
    else if (b === 'up' || b.startsWith('spec')) { const c = g.upCost(q); if (!g.upgrade(q, b === 'up' ? undefined : +b[4])) this.poor(c - g.coins, el); else if (this.app.root.classList.contains('first')) { this.disarm(); this.slot(null); } /* 第一次玩：升完自動收起來，不然會蓋住「開始」 */ }
    else if (b === 'grab') { const c = g.clawCost(); if (this.clawWait) return; const r = g.claw(); if (!r) return this.poor(c - g.coins, el); this.clawWait = true; this.claw.start(r.type, r.lv); this.snd.play('claw'); el.disabled = true; } else if (b === 'dump') { g.sellHand(); this.snd.play('coin'); this.disarm(); this.slot(null); }
  }
  poor(n, el) { this.snd.play('no'); if (n > 0) this.app.toast(`還差 ${n} 元`); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } }
  arm(a, plot = null) { this.armAt = performance.now(); this.ui.arm = a; this.ui.plot = plot; this.look = null; for (const c of this.cardEls) c.classList.toggle('on', !!a && a.k === 'build' && c.dataset.type === a.type); }
  disarm() { this.arm(this.game && this.game.hand && !this.clawWait ? { k: 'hand' } : null); }

  /* ───────── 指令 ───────── */
  start() { const g = this.game; if (g.canStart()) { g.startWave(); if (this.slotKind === 'stall') this.slot(null); } else this.snd.play('no'); }
  tapCard(t, el) {
    const g = this.game; if (g.hand) return this.app.toast('先把手上的攤位放好'); if (t === 'claw') { this.arm(null); this.snd.play('tap'); this.slot('claw'); return; }
    const c = g.buildCost(t), P = this.ui.plot && !this.ui.plot.stall ? this.ui.plot : null, same = this.ui.arm && this.ui.arm.type === t; if (this.ui.sel) this.slot(null);
    if (g.coins < c) { const was = this.look; this.arm(null, P); this.look = was === t ? null : t; return this.poor(c - g.coins, el); } /* 買不起也看得到說明 */
    if (same && P) return void this.build(t, P); if (same) this.arm(null); else this.arm({ k: 'build', type: t }, P); this.snd.play('tap');
  }
  build(t, p) { const g = this.game, s = g.build(t, p.c, p.r); if (s) { this.arm(null); this.ui.plot = null; } else this.poor(g.buildCost(t) - g.coins); return s; }
  armSpell(k) { const g = this.game, s = g.spell[k]; if (this.ui.arm && this.ui.arm.k === k) { this.disarm(); return; } if (s.cd > 0) { this.app.toast(`${TOOLS[k].name}：再等 ${Math.ceil(s.cd)} 秒`); return this.poor(0, this.el[k]); } if (k === 'extra' && !g.stalls.some(q => q.def.kind !== 'support')) return this.app.toast('先擺攤位，才能加菜'); this.slotKind === 'stall' && this.slot(null); this.arm({ k }); this.snd.play('tap'); }
  /* ───────── 道具袋 ───────── 今日特餐大家條件一樣，所以不能用道具 */
  bagOn() { return NM.Save.items(this.mode); }
  openBag() { const g = this.game; if (this.el.bag.hidden || g.phase === 'won' || g.phase === 'lost') return; if (g.hand) return this.app.toast('先把手上的攤位放好'); this.snd.play('tap'); if (this.slotKind === 'bag') return this.slot(null); this.arm(null); this.pick = null; this.slot('bag'); }
  /* 現在不能用的原因；能用就回傳空字串 */
  noItem(id) { const g = this.game; return (id === 'ticket' || id === 'candy') && g.phase === 'build' ? '妖怪出來以後才能用。' : id === 'ring' && g.rings.length ? '這一關已經蓋過圓環了。' : ''; }
  tapItem(id) {
    const g = this.game, n = this.save.bag[id] | 0, was = this.pick === id && this.ui.arm; this.snd.play('tap'); if (was) { this.pick = null; this.arm(null); } else { this.pick = id; this.arm(n && g.bag > 0 && id !== 'lucky' && !this.noItem(id) ? { k: 'item', id } : null); } this.slot('bag');
  }
  buyItem(id, el) { const d = this.save, I = ITEMS[id]; if (d.tokens < I.price) { this.poor(0, el); return void this.app.toast(`還差 ${I.price - d.tokens} 枚代幣。過關就能拿代幣`); } d.tokens -= I.price; d.bag[id] = (d.bag[id] | 0) + 1; NM.Save.put(); this.snd.play('coin'); this.pick = null; this.tapItem(id); }
  useItem(id, x = 4, y = 5) {
    const g = this.game, d = this.save; if (!(d.bag[id] > 0) || !g.useItem(id, x, y)) { this.snd.play('no'); this.app.toast({ ticket: '這裡沒有妖怪', candy: '要黏在路上', ring: '要蓋在直的路上', stand: '點亮起來的空地' }[id] || '現在不能用'); return false; }
    d.bag[id]--; const r = d.run && d.run.g, now = r && g.save(true); if (now) for (const k of ['used', 'ring', 'plus']) r[k] = now[k]; /* 打到一半關掉，蓋好的圓環和格子也還在 */ if (r && id === 'lucky' && g.phase === 'wave') r.coins += ITEMS.lucky.coins; NM.Save.put(); this.slot(null); return true;
  }
  skill() { const g = this.game; if (!g.hero) return; if (!g.heroSkill()) { this.app.toast(`${g.hero.def.skill}：再等 ${Math.ceil(g.hero.skill)} 秒`); this.poor(0, this.el.hero); } }
  /* 三倍速要先過過這一關才開；無盡模式一直有 */
  maxSpeed() { const g = this.game, d = this.save; return !g || g.endless || d.all || d.stars[g.stage.id] ? 3 : 2; }
  setSpeed() { const m = this.maxSpeed(); if (this.speed >= m && m < 3) this.app.toast('過了這一關，就能開 3 倍速'); this.speed = this.speed % m + 1; this.save.set.speed = this.speed; NM.Save.soon(); this.el.speed.textContent = this.speed + '×'; this.snd.play('tap'); }

  /* ───────── 點擊與拖曳 ───────── */
  pt(e) { const r = this.app.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  /* 點到哪個機關：站的那一格，或是牠頭上的半格 */
  propAt(x, y) { const g = this.game; return g.props.find(p => Math.floor(x) === p.c && (Math.floor(y) === p.r || Math.floor(y) === p.r - 1 && y - p.r + 1 > .45 && !g.plotAt[p.c + ',' + (p.r - 1)])) || null; }
  hit(p) {
    const g = this.game, q = this.view.tile(p.x, p.y), c = Math.floor(q.x), r = Math.floor(q.y), at = (a, b) => g.plotAt[a + ',' + b]; let plot = at(c, r); const road = (g.stage.map[r] || '')[c] === '#';
    /* 上下相鄰時，手上正拿著攤位就優先選空格，不讓下方棚頂搶走點擊。 */
    const placing = this.view.phone && this.ui.arm && ['build', 'hand'].includes(this.ui.arm.k);
    if ((!plot || !plot.stall && !placing) && at(c, r + 1) && at(c, r + 1).stall && q.y - r > .42) plot = at(c, r + 1); if (!plot && !road) { let b = this.view.phone ? .91 : .74; for (const k of g.plots) { const d = Math.hypot(k.x - q.x, k.y - q.y); if (d < b) { b = d; plot = k; } } }
    let foe = null, b = .5; if (!plot) for (const f of g.foes) { const d = Math.hypot(f.x - q.x, f.y - .1 - q.y) - f.r; if (!f.hid && d < b) { b = d; foe = f; } } const prop = this.propAt(q.x, q.y); if (prop) plot = foe = null; return { x: q.x, y: q.y, plot, stall: plot && plot.stall, road, foe, prop };
  }
  snap(x, y, touch = false) { const q = this.view.tile(x, y); let b = touch ? .96 : .78, p = null; for (const k of this.game.plots) { const d = Math.hypot(k.x - q.x, k.y - q.y); if (d < b) { b = d; p = k; } } return p; }
  /* 手指通常放在預覽下方，靠近底邊時縮小偏移，最後一排在棋盤內就能放。 */
  dragTo(d, p, touch) {
    const v = this.view, S = v.row, aim = d.k === 'spell' || d.k === 'item', phone = touch && v.phone;
    const off = touch ? (aim ? .7 : .8) : aim ? 0 : .1;
    const inset = phone ? Math.min(off, Math.max(.12, (v.py(9.95) - p.y) / S * .88)) : off;
    d.on = true; d.x = p.x; d.y = p.y - S * inset;
    if (phone && !aim && p.y >= v.oy) d.y = Math.max(v.py(.06), d.y); d.touch = touch;
    const r = this.touchBox;
    d.outside = !!(phone && r && (p.y < r.y || p.y >= r.y + r.h || p.x < r.x || p.x >= r.x + r.w));
    const prev = d.plot;
    d.plot = aim || d.outside ? null : this.snap(d.x, d.y, touch);
    if (phone && prev && d.plot && prev !== d.plot) {
      const q = v.tile(d.x, d.y), dist = k => Math.hypot(k.x - q.x, k.y - q.y);
      if (dist(prev) < dist(d.plot) + .12) d.plot = prev;
    }
  }
  release(e, touch, cancel = false) {
    const drag = this.ui.drag; if (!drag) return;
    if (!cancel && this.game) this.dragTo(drag, this.pt(e), touch);
    this.drop(drag, cancel || !this.game || drag.outside);
  }
  drop(d, cancel) {
    const g = this.game; this.ui.drag = null; if (cancel) return; const over = d.y > this.view.oy - 10 && d.y < this.view.py(10) + 14;
    if (d.k === 'spell') { if (!over) return; const q = this.view.tile(d.x, d.y); if (d.id === 'crack') g.castCrack(q.x, q.y); else { const s = this.snap(d.x, d.y, d.touch); if (s && s.stall) g.castExtra(s.stall); else this.snd.play('back'); } return; }
    if (d.k === 'item') { if (over) { const q = this.view.tile(d.x, d.y); this.useItem(d.id, q.x, q.y); } return; }
    if (!d.plot) { this.snd.play('back'); return; } const { c, r } = d.plot;
    if (d.k === 'build') { if (d.plot.stall) this.snd.play('no'); else this.build(d.type, d.plot); } else if (d.k === 'move') { if (!g.move(d.s, c, r)) this.snd.play('back'); } else if (d.k === 'hand') this.putHand(d.plot);
  }
  putHand(p) { const g = this.game; if (g.placeHand(p.c, p.r)) { this.arm(null); this.slot(null); } else { this.snd.play('no'); this.app.toast('放在空格，或疊在一模一樣的攤位上'); } }
  bind() {
    const E = this.el, H = E.hole; let d = null;
    const over = (el, make) => { /* 從按鈕拖到棋盤 */
      let q = null; el.addEventListener('pointerdown', e => { if (e.isPrimary === false || e.button || !this.game) return; const c = make.pick(e); if (!c) return; q = { id: e.pointerId, c, p: this.pt(e), touch: e.pointerType !== 'mouse', el: e.target.closest('button') }; try { q.el.setPointerCapture(e.pointerId); } catch (x) {} });
      el.addEventListener('pointermove', e => { if (!q || q.id !== e.pointerId) return; const p = this.pt(e); if (!q.on && Math.hypot(p.x - q.p.x, p.y - q.p.y) > (q.touch ? 15 : 12)) { const o = make.drag(q.c); if (!o) { q = null; return; } q.on = true; this.ui.drag = o; this.ui.plot = null; this.arm(null); if (this.slotKind === 'stall') this.slot(null); } if (q && q.on && this.ui.drag) this.dragTo(this.ui.drag, p, q.touch); });
      const up = no => e => { if (!q || q.id !== e.pointerId) return; const was = q; q = null; if (was.on) { this.release(e, was.touch, no); this.eat = performance.now(); } }; el.addEventListener('pointerup', up(false)); el.addEventListener('pointercancel', up(true));
    };
    over(E.shelf, { pick: e => { const c = e.target.closest('.card'); return c && c.dataset.type !== 'claw' ? c.dataset.type : null; }, drag: t => { const g = this.game; if (g.hand) return null; if (g.coins < g.buildCost(t)) { this.poor(g.buildCost(t) - g.coins); return null; } return { k: 'build', type: t }; } });
    E.shelf.addEventListener('pointerover', e => { const c = e.pointerType === 'mouse' && e.target.closest('.card'); this.over1 = c && c.dataset.type !== 'claw' ? c.dataset.type : null; }); E.shelf.addEventListener('pointerleave', () => { this.over1 = null; });
    /* 道具也可以直接拖到地圖上 */
    over(E.slot, { pick: e => { const c = e.target.closest('[data-item]'); return c ? c.dataset.item : null; }, drag: id => { const n = this.save.bag[id] | 0, no = this.noItem(id); if (!n || id === 'lucky' || this.game.bag <= 0) return null; if (no) { this.app.toast(no.replace('。', '')); return null; } this.pick = id; return { k: 'item', id }; } });
    for (const k of ['crack', 'extra']) over(E[k], { pick: () => this.game.spell[k].cd <= 0 && k, drag: () => ({ k: 'spell', id: k }) });
    const click = (el, fn) => el.addEventListener('click', e => { if (!this.game || performance.now() - (this.eat || -999) < 60) return; fn(e); });
    click(E.shelf, e => { const c = e.target.closest('.card'); if (c) this.tapCard(c.dataset.type, c); }); click(E.crack, () => this.armSpell('crack')); click(E.extra, () => this.armSpell('extra')); click(E.hero, () => this.skill()); click(E.bag, () => this.openBag()); click(E.boss, () => { if (this.boss) { this.snd.play('tap'); this.foeCard(this.boss.type); } }); click(E.start, () => this.start());
    click(E.peek, e => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'off') { this.snd.play('back'); this.disarm(); } else if (b.dataset.b === 'bagx') { this.snd.play('back'); if (this.ui.arm) { this.pick = null; this.arm(null); this.slot('bag'); } else this.slot(null); } else if (b.dataset.b === 'buy') this.buyItem(this.pick, b); else if (b.dataset.b === 'use') this.useItem(this.pick); else if (b.dataset.b === 'put') this.build(this.ui.arm.type, this.ui.plot); else if (b.dataset.b === 'demo') { this.snd.play('tap'); this.app.stallInfo(this.look || this.ui.arm.type); } });
    click(E.slot, e => { const c = e.target.closest('[data-item]'); if (c) return this.tapItem(c.dataset.item); const b = e.target.closest('[data-b]'); if (b) this.slotAct(b.dataset.b, b); }); click(E.speed, () => this.setSpeed()); click(E.pause, () => { this.snd.play('tap'); this.app.pause(this); }); click(E.newfoe, () => { E.newfoe.hidden = true; this.newT = 0; }); click(E.tip, e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.dataset.recommend) return this.placeSuggested(btn.dataset.recommend);
      if (this.step && this.step.ok) this.tutOk();
    });
    H.addEventListener('pointerdown', e => { if (e.isPrimary === false || e.button || !this.game) return; this.tutTouch(); try { H.setPointerCapture(e.pointerId); } catch (x) {} const p = this.pt(e); d = { id: e.pointerId, p, h: this.hit(p), touch: e.pointerType !== 'mouse' }; this.ui.ptr = { ...p, plot: d.h.plot, hover: !d.touch || !!(this.ui.arm && (this.ui.arm.k === 'build' || this.ui.arm.k === 'item')), t0: performance.now(), touch: d.touch }; });
    H.addEventListener('pointermove', e => {
      if (!this.game || e.isPrimary === false || d && d.id !== e.pointerId) return; const p = this.pt(e); if (!d) { const h = this.hit(p); this.ui.ptr = { ...p, plot: h.plot, hover: e.pointerType === 'mouse' }; H.style.cursor = h.plot || this.ui.arm ? 'pointer' : 'default'; return; }
      if (!d.on && Math.hypot(p.x - d.p.x, p.y - d.p.y) > (d.touch ? 14 : 11)) { d.on = true; const a = this.ui.arm; if (a && a.k === 'hand' && !d.h.stall) this.ui.drag = { k: 'hand' }; else if (a && a.k === 'build') this.ui.drag = { k: 'build', type: a.type }; else if (d.h.stall && !(d.h.stall.tilt > 0) && !(a && a.k !== 'build')) { this.arm(null); if (this.slotKind) this.slot(null); this.ui.drag = { k: 'move', s: d.h.stall }; } }
      if (this.ui.drag) this.dragTo(this.ui.drag, p, d.touch); else this.ui.ptr = { ...p, plot: null };
    });
    H.addEventListener('pointerup', e => { if (!d || d.id !== e.pointerId) return; const q = d; d = null; if (!this.game) return; if (this.ui.drag) this.release(e, q.touch); else this.tap(this.hit(q.on ? this.pt(e) : q.p), q.on ? this.pt(e) : q.p); if (q.touch) this.ui.ptr = null; });
    H.addEventListener('pointercancel', e => { if (!d || d.id !== e.pointerId) return; d = null; this.ui.drag = null; this.ui.ptr = null; }); H.addEventListener('pointerleave', () => { if (!d) this.ui.ptr = null; });
    document.addEventListener('keydown', e => this.key(e));
  }
  tap(h, p) {
    const g = this.game, a = this.ui.arm; if (this.app.modalOpen) return;
    if (a && a.k === 'item') return void this.useItem(a.id, h.x, h.y);
    if (h.stall && h.stall.tilt > 0 && (!a || a.k === 'build')) return void g.fix(h.stall);
    if (a) {
      if (a.k === 'crack') { const x = Math.max(0, Math.min(8, h.x)), y = Math.max(0, Math.min(10, h.y)); if (g.castCrack(x, y)) this.disarm(); return; } if (a.k === 'extra') { if (h.stall && g.castExtra(h.stall)) this.disarm(); else if (!h.stall) this.disarm(); return; }
      if (a.k === 'hand') { if (h.plot) this.putHand(h.plot); return; } if (a.k === 'build') { if (h.plot && !h.plot.stall) { this.build(a.type, h.plot); return; } this.arm(null); if (!h.stall) { this.snd.play('back'); return; } }
    }
    if (h.prop) { this.ui.plot = null; this.snd.play('tap'); if (this.ui.prop === h.prop) this.slot(null); else this.slot('prop', h.prop); return; }
    if (h.stall) { this.ui.plot = null; if (this.ui.sel === h.stall) this.slot(null); else { this.slot('stall', h.stall); this.snd.play('tap'); } return; }
    if (h.plot) { const was = this.ui.plot; if (this.slotKind) this.slot(null); this.ui.plot = was === h.plot ? null : h.plot; this.snd.play('tap'); return; }
    this.ui.plot = this.look = null; const had = this.slotKind; if (had) this.slot(null); if (h.foe) this.foeCard(h.foe.type); else if (h.road && this.view.darkAt(h.x, h.y)) this.roadCard(); if ((h.road || !had) && g.hero && h.x > 0 && h.x < 8 && h.y > 0 && h.y < 10) g.heroMove(h.x, h.y);
  }
  key(e) {
    const g = this.game; if (!g || this.app.modalOpen || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), q = this.ui.sel; let ok = true;
    if (/^[1-5]$/.test(k) && this.slotKind === 'bag') this.tapItem(NM.ITEM_ORDER[+k - 1]); else if (k === 'b') this.openBag(); else if (/^[1-9]$/.test(k)) { const c = this.cardEls[+k - 1]; if (c) this.tapCard(c.dataset.type, c); } else if (k === ' ') this.start(); else if (k === 'p' || (k === 'escape' && !this.ui.arm && !this.slotKind && !this.ui.plot)) this.app.pause(this); else if (k === 'escape') { this.ui.plot = null; this.arm(null); this.slot(null); }
    else if (k === 'f') this.setSpeed(); else if (k === 'q') this.skill(); else if (k === 'w') this.armSpell('crack'); else if (k === 'e') this.armSpell('extra'); else if (k === 'u' && q) { const c = g.upCost(q); if (q.lv >= g.cap) this.app.toast(`這關最多 ${g.cap} 級`); else if (q.lv === 3) this.app.toast('二選一，選好就升到 4 級'); else if (!g.upgrade(q)) this.poor(c - g.coins); } else if (k === 's' && q) { g.sell(q); this.slot(null); } else if (k === 't' && q) { g.cycleMode(q); this.slotDirty = true; } else ok = false;
    if (ok) e.preventDefault();
  }

  /* ───────── 秘方三選一 ───────── */
  cards() {
    const g = this.game, S = this.app, draw = () => {
      if (!g.offer) return;
      const R = ['', '普通', '稀有', '傳說'], ic = { sweet: 'icon:sweet', salty: 'icon:salty', spicy: 'icon:spicy', icy: 'icon:icy', late: 'icon:spicy', cold: 'icon:icy', offer: 'icon:peach', cash: 'icon:coin', stamp: 'icon:coin', bank: 'icon:coin', member: 'icon:coin', crack: 'icon:crack', dice: 'food:sausage', hero: 'bust:' + (g.hero ? g.hero.id : 'ama'), stick: 'food:tanghulu', master: 'icon:star', wheel: 'stall:boba:2', far: 'stall:cutlet:2', night: 'icon:extra', pack: 'food:boba', crowd: 'foe:gho:1', mix: 'icon:extra', try: 'food:cutlet', fast: 'food:soda', big: 'icon:extra', pair: 'food:hotpot', secret: 'icon:star' };
      const m = S.modal(`<h2>三選一，挑一張秘方</h2><p class="sub">選了馬上有效，到這一關結束</p><div class="cards3">${g.offer.map((id, i) => { const c = NM.CARDS.find(q => q.id === id), have = g.cards[id] | 0; return `<button class="menu r${c.r}" data-i="${i}" data-r="${R[c.r]}">${art(ic[id] || 'icon:star', 52)}<b>${c.name}</b><span>${NM.cl(c.desc)}</span><em>${have ? `已有 ${have} 張` : ''}</em></button>`; }).join('')}</div><div class="stack">${g.rerolls > 0 ? `<button class="btn paper sm wide" data-roll="0">換一批（免費 1 次）</button>` : !this.adRoll ? `<button class="btn paper sm wide" data-roll="1">看廣告再換一批（示範版免看）</button>` : ''}</div>`, { sticky: true, lg: true });
      m.onclick = e => { const c = e.target.closest('[data-i]'), r = e.target.closest('[data-roll]'); if (c) { this.snd.play('card'); S.close(); g.pickCard(+c.dataset.i); if (g.offer) draw(); else { this.keep(); const evs = g.ev; if (evs.length) this.hv.coins = null; } } else if (r) { if (r.dataset.roll === '1') { this.adRoll = true; NM.Stat.log('ad', { k: 'reroll' }); } g.reroll(r.dataset.roll === '1'); this.snd.play('card'); draw(); } };
    }; draw();
  }

  /* ───────── 教學：阿嬤的提示 ───────── */
  /* 新手只在選定攤位後，才可一鍵放到畫面上指的那格。 */
  suggestion(s) {
    const g = this.game, a = this.ui.arm;
    if (!g || !s || !s.n || s.n > 2 || this.mode.k !== 'stage' || g.stage.id !== '1-1' ||
      g.wave || g.phase !== 'build' || g.stalls.length !== s.n - 1 || this.ui.drag || !a || a.k !== 'build' ||
      g.coins < g.buildCost(a.type)) return null;
    return this.ui.plot && !this.ui.plot.stall ? this.ui.plot : this.bestPlot(a.type);
  }
  placeSuggested(type) {
    const p = this.suggestion(this.step);
    if (!p || p !== this.ui.hint || p.stall || this.ui.arm.type !== type || this.paused || this.app.modalOpen || this.over) return;
    if (this.build(type, p)) { this.tutOk(); this.keep(); }
  }
  tutBegin() {
    const L = TUT[this.mode.k === 'stage' ? this.game.stage.id : ''], done = this.save.tut; const retry = L && this.game.stage.id === '1-1' && !this.save.stars['1-1'] && !this.game.wave && !this.save.all;
    this.steps = L ? L.filter(s => retry && s.n || !done[s.key || this.game.stage.id + s.id]) : []; if (this.game.wave > 1 || this.mode.replay) this.steps = this.steps.filter(s => s.late);
    this.step = null; if (this.game.forks.length) this.steps.push(...FORK.filter(s => !done[s.key])); this.steps.push(...FIRST.filter(s => !done[s.key]));
  }
  tutTick(dt) {
    const E = this.el, g = this.game; if (this.step) { const s = this.step; if (!this.app.modalOpen && !this.paused) this.stepT += dt; if (s.done && s.done(this) || s.ok && this.stepT > (g.phase === 'wave' ? 11 : 40)) this.tutOk(); else { this.say(s); this.point(s); } return; }
    this.tutWait = (this.tutWait || 0) - dt; if (this.tutWait > 0 || this.app.modalOpen || this.over) return; let s = null, wait = false; for (const q of this.steps) { if (!q.any) { if (wait) continue; wait = true; } /* 照順序教的，前一個還沒教完就先等；any 是遇到了才教 */ if (q.done && q.done(this)) { this.tutMark(q); return; } if (!q.when || q.when(this)) { s = q; break; } } if (!s) return;
    this.step = s; this.stepT = 0; this.said = ''; E.newfoe.hidden = true; this.newT = 0; this.say(s); E.tip.hidden = false; E.tip.classList.toggle('lead', !!s.n);
  }
  /* 提示的字會跟著玩家做到哪裡而變 */
  say(s) {
    const p = s.n && this.suggestion(s), t = p ? '點發亮的格子' : typeof s.text === 'function' ? s.text(this) : s.text;
    const type = p && this.ui.arm.type, key = p ? t + type + this.game.buildCost(type) : t;
    if (!t || key === this.said) return;
    this.said = key; const E = this.el.tip; E.innerHTML = `${art('bust:ama', 46)}<p>${s.n ? `<span class="tag">${s.n}／3</span> ` : ''}${t}</p>${p ? `<button class="btn sm sun suggest" data-recommend="${type}" aria-label="把${STALLS[type].name}擺在提示格，花費${this.game.buildCost(type)}元">擺這格 <span>${money(this.game.buildCost(type))}</span></button>` : s.ok ? '<button class="btn sm paper">好</button>' : ''}`; NM.paintArt(E); }
  tutMark(s) { this.steps = this.steps.filter(q => q !== s); this.save.tut[s.key || this.game.stage.id + s.id] = 1; NM.Save.soon(); }
  tutOk() { if (!this.step) return; this.tutMark(this.step); this.step = null; this.tutWait = .5; this.el.tip.hidden = true; this.el.tip.classList.remove('up', 'off'); this.finger(false); this.ui.hint = null; }
  tutTouch() { if (this.step && this.step.ok && this.stepT > 3.5) this.tutOk(); }
  finger(on, box) { this.el.hand.toggleAttribute('hidden', !on); const s = this.el.spot; s.hidden = !on || !box; if (on && box) { s.style.left = box[0] - 5 + 'px'; s.style.top = box[1] - 5 + 'px'; s.style.width = box[2] + 10 + 'px'; s.style.height = box[3] + 10 + 'px'; } } /* SVG 沒有 hidden 屬性，要用 attribute */
  point(s) {
    const h = this.el.hand, target = s.n && this.suggestion(s), at = target ? { plot: target } : s.at && s.at(this), T = this.el.tip; T.classList.toggle('off', !!(this.ui.drag && this.ui.drag.on || this.slotKind === 'bag')); T.classList.toggle('up', !!(at && (at.plot ? at.plot.y : at.y) > 4.6)); this.ui.hint = null; let x, y, box = null; if (!at || this.app.modalOpen || this.ui.drag) return this.finger(false);
    if (at.plot) { this.ui.hint = at.plot; x = this.view.px(at.plot.x); y = this.view.py(at.plot.y); } else if (at.x !== undefined) { x = this.view.px(at.x); y = this.view.py(at.y); } else { const el = typeof at === 'string' ? this.root.querySelector(at) : at; if (!el || !el.offsetParent) return this.finger(false); const r = el.getBoundingClientRect(), o = this.app.root.getBoundingClientRect(); const card = this.view.phone && el.classList.contains('card'); x = r.left - o.left + r.width * (card ? .72 : .5); y = r.top - o.top + r.height * (card ? .36 : .6); if (s.n || s.box) box = [r.left - o.left, r.top - o.top, r.width, r.height]; }
    this.finger(true, box); h.style.left = x + 'px'; h.style.top = y + 'px';
  }
  bestPlot(type) { const g = this.game, R = STALLS[type].range[0]; let b = null, bs = -1; for (const p of g.plots) if (!p.stall) { let n = 0; for (const id in g.edges) { const e = g.edges[id]; for (let i = 0; i < e.n; i += 3) if (e.ys[i] > 0 && Math.hypot(e.xs[i] - p.x, e.ys[i] - p.y) <= R) n++; } if (n > bs) { bs = n; b = p; } } return b; }
}
/* 這些事會算進每日任務 */
const QUEST = { upgrade: 'up', skill: 'skill', crack: 'crack', claw: 'claw', react: 'react' };
/* 帶玩前兩步的字：還沒選攤位、選好了、正在拖，各講一句 */
const put = (t, first) => b => b.ui.drag && b.ui.drag.on ? '拖到<b>發亮的格子</b>再放開。' : b.ui.arm && b.ui.arm.k === 'build' ? '點<b>發亮的格子</b>。' : first;
const second = b => b.game.stalls[0]?.type === 'cutlet' || b.game.coins < b.game.buildCost('cutlet') ? 'boba' : 'cutlet';
const place = t => b => b.ui.arm && b.ui.arm.k === 'build' ? { plot: b.bestPlot(b.ui.arm.type) } : `[data-type=${t}]`;
/* when = 何時出現；at = 手指指哪裡；done = 自動完成條件；ok = 有「好」按鈕 */
const TUT = {
  /* 字越少越好：一次只講一件事，能用手指指的就不寫。阿嬤、鞭炮、夾夾樂到後面兩關再教。key：沿用以前的記號，學過的人不會再看一次 */
  '1-1': [
    { id: 'a', n: 1, text: put('boba', '點一下<b>珍奶</b>。'), at: place('boba'), done: b => b.game.stalls.length > 0 || b.game.wave > 0 },
    { id: 'b', n: 2, text: b => { const t = second(b); return put(t, t === 'cutlet' ? '再點<b>雞排</b>。' : '再點<b>珍奶</b>。')(b); }, at: b => place(second(b))(b), done: b => b.game.stalls.length > 1 || b.game.wave > 0 || b.game.coins < b.game.buildCost('boba') },
    { id: 'c', n: 3, text: '按<b>開始</b>，妖怪就來了。', at: () => '#bStart', done: b => b.game.wave > 0 },
    { id: 'd', text: '<b>條滿了</b>就吃飽了，會付錢。<br>沒吃飽會<b>偷供品</b>！', when: b => b.game.foes.some(f => f.y > 1.6), ok: 1, done: b => b.game.wave > 1 || b.game.wave === 1 && b.game.phase === 'build' },
    { id: 'h', text: '按<b>開始</b>，換下一波。', when: b => b.game.wave === 1 && b.game.phase === 'build', at: () => '#bStart', done: b => b.game.wave > 1 },
    { id: 'e', text: b => b.slotKind === 'stall' ? '按<b>升級</b>。' : '錢夠了，<b>點攤位</b>來升級。', when: b => b.game.paid > 0 && b.game.stalls.some(s => b.game.coins >= b.game.upCost(s)), at: b => b.slotKind === 'stall' ? '[data-b=up]' : b.game.stalls[0] && { x: b.game.stalls[0].x, y: b.game.stalls[0].y }, done: b => b.used.upgrade || b.game.wave > 3 },
  ],
  '1-2': [
    { id: 'a', text: '新攤位<b>剉冰</b>，會讓妖怪走慢。', ok: 1, done: b => b.game.wave > 0 },
    { id: 'f', key: '1-1f', late: 1, text: '<b>點一下路</b>，阿嬤會走過去餵。<br>頭像亮了就<b>點頭像</b>，餵一大口。', when: b => b.game.wave > 0 && b.game.foes.length > 2, ok: 1, at: () => '#bHero', done: b => b.used.skill || (b.used.hmove && b.game.wave > 3) },
    { id: 'b', late: 1, text: '頭上的圖是牠<b>愛吃的口味</b>。<br>口味對了，威力多一半。', when: b => b.game.wave > 2, ok: 1 },
    { id: 'g', key: '1-1g', late: 1, text: '妖怪太多了！點<b>鞭炮</b>，再點牠們。', when: b => b.game.wave > 3 && b.game.foes.length > 5 && b.game.spell.crack.cd <= 0, ok: 1, at: () => '#bCrack', done: b => b.used.crack },
  ],
  '1-3': [
    { id: 'a', text: '吃到<b>兩種口味</b>，會多一個效果。', ok: 1, done: b => b.game.wave > 1 },
    { id: 'd', key: '1-2c', late: 1, text: '<b>夾夾樂</b>：花錢隨機拿一台攤位。', when: b => b.game.wave > 1 && b.game.phase === 'build' && b.game.coins >= b.game.clawCost(), ok: 1, at: () => '[data-type=claw]', done: b => !!b.game.hand || b.game.wave > 5 },
    { id: 'b', late: 1, text: '按住攤位可以<b>搬到別格</b>。<br>兩台一樣的疊起來，會升一級。', when: b => b.game.phase === 'build' && b.game.wave > 2, ok: 1, done: b => b.used.move || b.used.merge },
    { id: 'c', late: 1, text: '頭目快來了！牠愛吃<b>鹹的</b>，多擺雞排。', when: b => b.game.wave > 6 && b.game.phase === 'build', ok: 1, done: b => b.game.wave > 8 },
  ],
  '7-1': [
    { id: 'a', text: '新攤位<b>溫泉蛋</b>：把蛋放在路上，妖怪踩到就會吃掉。還沒開始就會先放好。', ok: 1, done: b => b.game.wave > 0 },
  ],
};
/* 有岔路的地圖：第一次遇到時，帶玩家親手讓妖怪改走遠路一次 */
const FORK = [
  { key: 'fork1', box: 1, when: b => b.game.phase === 'build' && !!b.lead(), at: b => { const L = b.lead(); return L && (b.ui.arm && b.ui.arm.k === 'build' ? b.ui.arm.type === L.stall && { plot: L.plot } : `[data-type=${L.stall}]`); }, done: b => b.used.lured || b.step && b.step.key === 'fork1' && b.game.phase === 'wave',
    text: b => { const L = b.lead(), a = b.ui.arm || b.ui.drag; if (!L) return ''; return a && a.type === L.stall ? `擺在<b>發亮的格子</b>，${FOES[L.foe].name}就會改走這條遠路，多走 ${Math.round(L.more)} 格。` : `下一波的<b>${FOES[L.foe].name}</b>愛吃${FL[FOES[L.foe].love].name}的。點<b>${STALLS[L.stall].short}</b>，讓牠改走暗掉的遠路。`; } },
  { key: 'fork2', when: b => b.used.lured, ok: 1, text: '成功！牠改走遠路了。走得越久，就能多餵牠好幾口。', done: b => b.game.wave > 0 && b.game.phase === 'wave' && b.game.foes.length > 5 },
];
/* 新東西第一次出現時教一次，不管在哪一關 */
const mate = (k, text, when) => ({ key: 'p_' + k, any: 1, ok: 1, text, when: b => b.game.wave > 0 && b.game.props.some(p => p.k === k && !p.on) && when(b.game), at: b => { const p = b.game.props.find(q => q.k === k); return { x: p.x, y: p.y }; }, done: b => b.used.prop || b.ui.prop && b.ui.prop.k === k });
const FIRST = [
  { key: 'bring3', any: 1, ok: 1, text: '只能帶<b>三種攤位</b>，同一種可以擺好幾台。', when: b => b.game.stage.bring && b.game.phase === 'build', done: b => b.game.wave > 1 },
  { key: 'half', any: 1, ok: 1, text: b => `這關有<b>${b.game.maxLives} 份供品</b>，別讓妖怪溜走。`, when: b => b.mode.k === 'stage' && b.game.stage.lives && b.game.phase === 'build', done: b => b.game.wave > 1 },
  { key: 'freeTrain', any: 1, ok: 1, text: '<b>小火車免費</b>！等妖怪走上鐵軌再發車。', when: b => b.game.stage.free && b.game.phase === 'build', done: b => b.game.wave > 1 },
  { key: 'cap2', any: 1, ok: 1, text: '這關最多<b>二級</b>，多擺幾台，讓妖怪一路吃。', when: b => b.game.stage.cap && b.game.phase === 'build', done: b => b.game.wave > 1 },
  { key: 'mist2', any: 1, ok: 1, text: '霧特別濃！靠近路邊擺攤，或開風扇吹散濃霧。', when: b => b.game.stage.fog === 2 && b.game.phase === 'build', done: b => b.game.wave > 1 },
  { key: 'nopay', any: 1, ok: 1, text: '這關妖怪<b>不付錢</b>。錢一開始就給你了，省著用。', when: b => b.game.stage.nopay && b.game.phase === 'build', done: b => b.game.wave > 1 },
  { key: 'fog1', any: 1, ok: 1, text: '起霧了，攤位的<b>範圍變小</b>。攤位要擺近一點。溫泉蛋不怕霧。', when: b => b.game.stage.fog === 1 && b.game.phase === 'build' && b.game.stalls.length > 0 },
  { key: 'tilt', any: 1, ok: 1, text: '攤位歪掉了，沒辦法餵妖怪。<b>點一下</b>就扶正。', when: b => b.game.stalls.some(s => s.tilt > 1), at: b => { const s = b.game.stalls.find(q => q.tilt > 0); return s && { x: s.x, y: s.y }; }, done: b => b.used.fix },
  { key: 'boss1', any: 1, ok: 1, text: '頭目有兩條。<b>飽</b>滿了，牠就會離開。<b>嗝</b>滿了，牠會停住 3 秒多。讓牠變慢或打暈牠，嗝就會增加。', when: b => b.boss && b.boss.age > 3 && b.boss.hic > 0, at: () => '#bossbar' },
  { key: 'bag1', any: 1, ok: 1, text: '快擋不住的時候，可以用<b>道具</b>。每種先送你 1 個。', when: b => !b.el.bag.hidden && b.game.phase === 'build' && b.game.wave > 2 && !b.slotKind, at: () => '#bBag', done: b => b.slotKind === 'bag' || b.used.item },
  mate('pen', '地圖上有人在賣<b>愛心筆</b>。點他，付 50 元，他會拉住經過的妖怪。', g => g.phase === 'build'),
  mate('chef', '地圖上有<b>總鋪師</b>。點他，付 400 元，他每 10 秒上一道菜，全場的妖怪都吃得到。', g => g.phase === 'build' && g.coins > 250),
  mate('train', '妖怪走上鐵軌的時候，點<b>平交道</b>叫小火車，把牠們載回入口。', g => g.phase === 'build'),
  mate('light', '妖怪擠在一起的時候，點<b>小綠人</b>。全部的妖怪會停住 4 秒。', g => g.phase === 'build'),
  mate('fan', '妖怪走到攤位旁邊的時候，點<b>大風扇</b>。霧會散掉 25 秒，攤位就餵得到更遠的地方。', g => g.phase === 'build'),
];
/* 這些事件之後，妖怪可能會改道 */
const REWAY = { item: 1, build: 1, upgrade: 1, merge: 1, move: 1, sell: 1, ready: 1, card: 1, wave: 1, clear: 1 };
NM.Battle = Battle;
})(typeof window !== 'undefined' ? window : globalThis);
