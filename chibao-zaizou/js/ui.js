/* 吃飽再走 — 封面、地圖、備料、圖鑑、商店等畫面 */
(function (root) {
'use strict';
const NM = root.NM, { STALLS, FOES, HEROES, FLAVORS: FL, STAGES } = NM, S = NM.Save, art = NM.art, log = (ev, d) => { if (d?.m !== 'festival' && d?.m !== 'challenge') NM.Stat.log(ev, d); }, modeId = m => m.k === 'stage' ? STAGES[m.i].id : m.k; /* log：匿名統計，沒開的時候什麼都不做 */
const $ = id => document.getElementById(id), fl = (f, z = 18, c = '') => art('icon:' + f, z, z, c);
const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const BACK = svg('<path d="M14 5l-7 7 7 7"/>'), OK = svg('<path d="M5 13l5 5L19 7"/>');
const LOCK = '<svg class="i" style="width:20px;height:20px" viewBox="0 0 24 24" role="img" aria-label="未開放"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>';
const GEAR = '<svg class="i gear" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6" fill="#ffc530"/><circle cx="8" cy="17" r="2.6" fill="#ffc530"/></svg>';
const HORN = '<path d="M4 9.5h3.5L13 5v14l-5.5-4.5H4z" fill="currentColor"/>', SND = svg(HORN + '<path d="M16.5 9a4.5 4.5 0 010 6M19 6.5a8 8 0 010 11"/>'), HUSH = svg(HORN + '<path d="M17 9.5l5 5M22 9.5l-5 5"/>');
const starRow = (n, z = 22, hot) => [0, 1, 2].map(i => art('icon:star' + (i < n ? '' : ':1'), z)).join('') + (hot ? art('icon:spicy', z) : '');

/* 開場教學的五頁。show 是上面會動的畫面，b 是下面的說明 */
const GSTALL = ['boba', 'cutlet', 'ice'], tool = (a, n, x) => `<div class="tl3">${a}<b>${n}</b><small>${x}</small></div>`;
/* 一句講一件事 */
const ln = s => s.replace(/。(?=.)/g, '。<br>'), li = (...L) => `<ul class="ways">${L.map(x => `<li>${x}</li>`).join('')}</ul>`, GHOW = t => `<b>${STALLS[t].name}</b>：${STALLS[t].how}<br><span class="use">${STALLS[t].use}</span>`;
/* 道具、地圖機關：名稱、一句效果、什麼時候用 */
const tagOf = s => `<span class="chip do">${s}</span>`, price = (k, n) => `<span class="cost">${art('icon:' + k, 20)}${n}</span>`, own = id => `<span class="own" data-own="${id}">有 ${S.d.bag[id] | 0} 個</span>`;
const itemRow = (id, more = '') => { const I = NM.ITEMS[id]; return `${art('icon:' + id, 48)}<span class="tx"><b>${I.name}</b> ${tagOf(I.role)}<br>${ln(I.how)}<br><span class="use">${I.use}</span>${more}</span>`; }, propRow = (k, free = false) => { const D = NM.PROPS[k]; return `${art('icon:' + k, 48)}<span class="tx"><b>${D.name}</b> ${free ? '免費' : price('coin', D.cost)}<br>${ln(D.how)}<br><span class="use">${D.use}</span></span>`; };
const GUIDE = [
  { t: '別讓妖怪走到供桌', show: (A, w, h) => NM.demo('goal', w, h), b: () => li('妖怪會沿著路，走向供桌。', '攤位會自動餵牠們。', '餵飽了，牠就<b>付錢離開</b>。', '沒餵飽，牠會<b>偷走供品</b>，偷光就輸了。') },
  { t: '先點攤位，再點格子', show: (A, w, h) => `${NM.demo('place', w, h)}<div class="few mini">${['boba', 'cutlet'].map(t => { const s = STALLS[t]; return `<div class="card f-${s.fl}"><span class="pic">${art('food:' + t, 44)}${fl(s.fl, 20, 'fl')}</span><span class="nm">${s.short}</span><span class="ro">${s.role}</span><span class="hw">${s.how}</span></div>`; }).join('')}</div>${NM.HANDSVG('fing')}`, b: () => li('也可以<b>按住攤位，拖到格子上</b>。', '擺攤位要花錢，餵飽妖怪會賺錢。') },
  { t: '每種攤位，效果不一樣', auto: 1, show: (A, w, h) => NM.demo(A.gst, w, h), b: A => `<div class="tabs" role="tablist">${GSTALL.map(t => `<button role="tab" aria-selected="${A.gst === t}" data-act="gtab" data-v="${t}">${STALLS[t].short}<small>${STALLS[t].role}</small></button>`).join('')}</div><p id="ghow">${GHOW(A.gst)}</p>` },
  { t: '頭上的圖，是牠愛吃的口味', show: (A, w, h) => NM.demo('taste', w, h), b: () => `<p class="tagline">${['sweet', 'salty', 'spicy', 'icy'].map(NM.chip).join(' ')}</p>` + li('用一樣口味的攤位餵牠，<b>威力多一半</b>。', '同一隻吃到兩種口味，<b>會多一個效果</b>。例如甜加冰，會把牠凍住。') },
  { t: '有錢就升級，擋不住按這三個', show: (A, w, h) => NM.demo('grow', w, h), b: () => li('點一下擺好的攤位，再按<b>升級</b>。', '妖怪太多、快擋不住時，按這三個：') + `<div class="tools3">${tool(art('bust:ama', 40), '塞飯', '身邊的妖怪<br>全部餵一大口')}${tool(art('icon:crack', 40), '鞭炮', '炸暈<br>一整圈的妖怪')}${tool(art('icon:extra', 40), '加菜', '一台攤位<br>變快 6 秒')}</div>` },
];

/* 輸了的時候，告訴玩家下次怎麼對付牠 */
const why = D => D.boss ? '用麥芽糖黏住牠，或用回頭券送牠回去。' : D.guard ? '先用珍奶這種餵得快的攤位，把牠的符打掉。' : D.hide ? '帶糖葫蘆攤，才看得到隱形的牠。' : D.picky ? '四種口味的攤位都要準備。' : D.fly ? '牠用飛的，不走路。在牠飛過的地方擺攤位。' : D.hurry ? '凍住牠一次，牠就會變回原來的速度。' : D.aura === 'clean' ? '先餵飽她，別的妖怪才會變慢。' : D.noSlow ? '牠不會變慢，要餵得快。' : D.love ? `多擺${FL[D.love].name}的攤位。` : '把攤位升級，威力會變大。';

class App {
  constructor() {
    this.root = $('app'); this.snd = new NM.Sound(); this.modalOpen = false; this.demos = []; this.gated = true; this.scr = ''; this.calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const d = S.load(); this.snd.volume(d.set.music, d.set.sfx); this.poster = new NM.Poster($('poster')); this.battle = new NM.Battle(this);
    this.snd.mute = !!d.set.mute; this.snd.listen();
    /* 部分手機剛滑動／拖曳完，下一次輕點只有 pointerup，沒有 click。
       只補點當下仍在原位的操作鈕。捲動、拖曳、換頁、同時多指及已收到 click 均取消。 */
    let tapStart = null, pendingTap = 0;
    const cancelTap = () => { tapStart = null; clearTimeout(pendingTap); };
    this.root.addEventListener('pointerdown', e => {
      cancelTap();
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      const el = e.target.closest('[data-act=gskip], #shelf .card, .ctrl .tool, #bStart, #bPause, #bSpeed');
      if (el && !el.disabled) tapStart = { el, x: e.clientX, y: e.clientY, id: e.pointerId };
    }, true);
    this.root.addEventListener('pointermove', e => {
      if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 12) cancelTap();
    }, true);
    this.root.addEventListener('pointercancel', cancelTap, true);
    this.root.addEventListener('click', cancelTap, true);
    this.root.addEventListener('pointerup', e => {
      const p = tapStart; tapStart = null;
      if (!p || p.id !== e.pointerId || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) return;
      const same = () => p.el.isConnected && !p.el.disabled && p.el.contains(document.elementFromPoint(e.clientX, e.clientY));
      if (same()) pendingTap = setTimeout(() => { if (same()) p.el.click(); }, 180);
    }, true);
    this.root.addEventListener('click', e => { if (this.gated && this.scr === 'home') return this.enter(); const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act, b.dataset.v, b); });
    document.addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) this.root.classList.add('kb'); }, true); document.addEventListener('pointerdown', () => this.root.classList.remove('kb'), true);
    document.addEventListener('keydown', e => { if (this.gated && this.scr === 'home' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); return this.enter(); } if (this.gthen === undefined || !this.modalOpen) return; const k = e.key; if (k === 'ArrowRight') this.turn(1); else if (k === 'ArrowLeft') this.turn(-1); else if (k === 'Escape') this.guideEnd(true); else return; e.preventDefault(); e.stopImmediatePropagation(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.modalOpen && !this.sticky) { this.act('close'); e.stopPropagation(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.battle.game && !this.modalOpen && !this.battle.over && this.battle.game.phase === 'wave') this.pause(this.battle); });
    new ResizeObserver(() => this.resize()).observe(this.root); this.resize();
  }
  /* 帳號裡有比較多的進度：不打斷正在打或正在看教學的人，離開之後才合併 */
  /* 別的分頁玩出新進度：正在打或正在看說明就先收下，畫面不動 */
  synced() { const own = this.scr === 'battle' || this.gthen !== undefined || this.modalOpen; if (!S.sync(own) || own) return; const t = S.d.set; this.snd.volume(t.music, t.sfx); if (this.snd.mute !== !!t.mute) this.snd.setMute(!!t.mute); const say = this.scr !== 'home'; this.home(); if (say) this.toast('已接上另一個分頁的進度', 1); }
  pulled() { if (this.scr === 'battle' && this.root.classList.contains('first') && this.battle.game.wave < 2 && S.far && Object.keys(S.far.stars || {}).length) { S.d.run = null; this.home(); return this.toast('已接上帳號裡的進度', 1); } /* 老玩家換手機：帳號進度晚一點才到，不要讓他從新手關重來 */ if (this.scr === 'battle' || this.gthen !== undefined) return; const say = this.scr !== 'home' || this.modalOpen; this.settle(false, say); this.home(); }
  settle(own = true, say = true) {
    if (!S.far) return; if (this.scr === 'battle') this.battle.end(); if (!S.settle(own)) return; const t = S.d.set; this.snd.volume(t.music, t.sfx); if (this.snd.mute !== !!t.mute) this.snd.setMute(!!t.mute);
    if (say) setTimeout(() => this.toast('已接上帳號裡的進度', 1), 60);
  }
  fx() { return S.d.set.fx && !this.calm; }
  resize() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; const wide = this.wide = W >= 820 && W / H > 1.12; this.root.classList.toggle('wide', wide); this.root.classList.toggle('short', wide && H < 640); this.turned = W > H && W < 820 && H < 480 && !!root.matchMedia && root.matchMedia('(pointer: coarse)').matches; $('turn').hidden = !this.turned;
    if (this.scr === 'home') this.homeLayout(); else if (this.scr === 'battle') { this.battle.layout(); this.battle.view.warm(); if (this.battle.slotKind || !this.battle.el.shelf.hidden) this.battle.slot(this.battle.slotKind); } else if (this.scr === 'map' && Math.abs(W - this.mapW) > 2) this.map();
  }
  frame(dt) { for (const d of this.demos) d.frame(dt); if (this.scr === 'home') { if (!this.calm || !this.drawn) { this.poster.draw(dt); this.drawn = this.calm; } } else if (this.scr === 'battle') this.battle.frame(dt); }

  /* ───────── 視窗與提示 ───────── */
  show(name) {
    if (this.scr === 'battle' && name !== 'battle') { this.battle.end(); const t = this.root.querySelector('.toast'); if (t) t.remove(); } this.close(); this.demos = []; this.scr = name; $('home').hidden = name !== 'home'; $('battle').hidden = name !== 'battle'; const p = $('pageScr'); p.hidden = name === 'home' || name === 'battle'; return p;
  }
  modal(html, o = {}) {
    this.close(true); const v = document.createElement('div'); v.className = 'veil'; v.innerHTML = `<div class="box${o.lg ? ' lg' : ''}" role="dialog" aria-modal="true">${html}</div>`; this.root.appendChild(v); this.veil = v; this.modalOpen = true; this.sticky = !!o.sticky; NM.paintArt(v); this.play(v);
    v.addEventListener('click', e => { if (e.target === v && !o.sticky) this.act('close'); }); const f = v.querySelector('button'); if (f) f.focus({ preventScroll: true }); return v;
  }
  close() { if (this.veil) { this.veil.remove(); this.veil = null; this.demos = this.demos.filter(d => d.cv.isConnected); } this.modalOpen = false; this.sticky = false; }
  /* 把畫面裡的示範都動起來 */
  play(el) { this.demos = this.demos.filter(d => d.cv.isConnected).concat(NM.playDemos(el, { fx: this.fx() })); }
  toast(t, good) { const o = this.root.querySelector('.toast'); if (o) o.remove(); const e = document.createElement('div'); e.className = 'toast' + (good ? ' good' : ''); e.setAttribute('role', 'status'); e.textContent = t; this.root.appendChild(e); clearTimeout(this._tt); this._tt = setTimeout(() => e.remove(), good ? 2400 : 1700); }
  page(title, body, o = {}) {
    const p = this.show(o.name || 'page'); p.innerHTML = `<header class="bar"><button class="ib" data-act="${o.back || 'home'}" aria-label="返回">${BACK}</button><h2>${title}</h2><span class="sp"></span>${o.right || ''}</header><div class="page${o.foot ? ' has-foot' : ''}" id="pg">${o.raw ? body : `<div class="in">${body}</div>`}</div>${o.foot ? `<div class="foot"><div class="in">${o.foot}</div></div>` : ''}`; NM.paintArt(p); this.play(p); return p;
  }
  purse() { return `<div class="pill">${art('icon:token', 30)}<b data-tok>${S.d.tokens}</b></div>`; }
  starPill(n) { return `<div class="pill">${art('icon:star', 30)}<b>${n}</b></div>`; }

  act(a, v, el) {
    const d = S.d, tap = () => this.snd.play('tap');
    switch (a) {
      case 'close': this.snd.play('back'); this.close(); if (this.onClose) { const f = this.onClose; this.onClose = null; f(); } else this.askToday(); return;
      case 'enter': return this.enter(); case 'sound': return this.sound(!d.set.mute, el); case 'guide': tap(); return this.guide(); case 'gnext': return this.turn(1); case 'gprev': return this.turn(-1); case 'gskip': return this.guideEnd(true); case 'gtab': tap(); return this.guideStall(v, true);
      case 'iinfo': { tap(); const back = this.helpUp; return this.itemInfo(v, back ? () => this.helpBox(back) : null); } case 'pinfo': { tap(); const back = this.helpUp; return this.propInfo(v, back ? () => this.helpBox(back) : null); } case 'bitem': return this.buyItem(v);
      case 'fork': { tap(); const back = this.helpUp; return this.forkInfo(+v || 2, back ? () => this.helpBox(back) : null); }
      case 'help': tap(); return this.help(); case 'phelp': tap(); return this.helpBox(() => this.pause(this.battle)); case 'sinfo': { tap(); const back = this.helpUp; return this.stallInfo(v, back ? () => this.helpBox(back) : null); }
      case 'home': this.snd.play('back'); return this.home(); case 'map': tap(); return this.map(); case 'prep': tap(); return this.prep(+v);
      case 'editTeam': $('pg').scrollTop += $('pickList').getBoundingClientRect().top - $('pg').getBoundingClientRect().top; return;
      case 'seeTeam': $('pg').scrollTop=0; return;
      case 'festival': tap(); return this.festival(v || 'spring');
      case 'riddle': tap(); return this.toast(v === 'sweet' ? '猜對了！點心鬼愛甜，試試珍奶。' : '再想想，點心鬼手上拿的是糕餅。');
      case 'challenge': { tap(); const P = this.plan; if (!P || !S.d.stars[P.st.id]) return;
        const on = P.mode.k !== 'challenge'; P.mode = { k: on ? 'challenge' : 'stage', i: P.mode.i };
        P.mods = on ? NM.DAILY_MODS.filter(m => m.id === 'rushhour' || m.id === 'bighungry') : []; return this.prepDraw(); }
      case 'resume': tap(); return this.resume(); case 'today': tap(); return S.dailyOpen() ? this.today() : this.toast('先過第一關 1-1'); case 'sign': return this.sign(); case 'winSign': return this.winSign(el); case 'daily': tap(); return S.dailyOpen() ? this.daily() : this.toast('先過第一關 1-1'); case 'endless': tap(); return S.endless() ? this.endless() : this.toast('過了 1-3 就會開放');
      case 'perks': tap(); return this.perks(); case 'codex': tap(); return this.codex(v || 'foe'); case 'shop': tap(); return this.shop(v || 'item'); case 'settings': tap(); return this.settings();
      case 'lockedStage': this.snd.play('no'); return this.toast('先過前一關'); case 'stall': return this.toggleStall(v); case 'hero': return this.pickHero(v); case 'spice': d.diff = +v; tap(); S.soon(); return this.prepDraw(); case 'guest': tap(); return this.foeInfo(v); case 'go': return this.launch();
      case 'perk': return this.buyPerk(v); case 'perk0': d.perks = {}; S.put(); this.snd.play('back'); return this.perks(); case 'foe': tap(); return this.foeInfo(v);
      case 'skin': return this.buySkin(v); case 'pro': d.pro = !d.pro; if (d.pro) log('pro'); S.put(); this.snd.play(d.pro ? 'spec' : 'back'); return this.shop('pass'); case 'claim': return this.claim();
      case 'stat': NM.Stat.set(!NM.Stat.on); el.setAttribute('aria-checked', NM.Stat.on); tap(); return this.toast(NM.Stat.on ? '謝謝！會用來調整難度' : '已關掉，編號也刪掉了'); case 'sw': d.set[v] = !d.set[v]; el.setAttribute('aria-checked', d.set[v]); S.soon(); tap(); if (v === 'fx') this.battle.view.fx = this.fx(); return;
      case 'all': d.all = !d.all; el.setAttribute('aria-checked', d.all); S.put(); tap(); return this.toast(d.all ? '全部關卡、攤位、英雄都開了' : '回到正常進度', d.all); case 'wipe': return this.wipe(); case 'wipe!': S.reset(); this.close(); this.toast('進度已清空'); return this.home();
      case 'rs': this.close(); this.battle.paused = false; tap(); return; case 'retry': tap(); return this.retry(); case 'easy': d.diff = 0; S.soon(); return this.retry(); case 'quit': tap(); return this.quit(); case 'next': tap(); return this.prep(+v); case 'x2': return this.double(el); case 'revive': return this.revive();
    }
  }

  /* ───────── 封面 ───────── */
  home() {
    this.show('home'); this.settle(); const d = S.d, r = d.run, first = !d.stars['1-1'] && !r, free = S.free(); this.snd.scene('menu', 0); this.drawn = false;
    const where = r ? r.mode.k === 'festival' ? NM.FESTIVALS[r.mode.eventId || 'spring'].levels[r.mode.round || 0].title : r.mode.k === 'endless' ? '不夜城' : r.mode.k === 'daily' ? '今日特餐' : r.g.o.stage + ' ' + NM.stageById(r.g.o.stage).name : '', doneToday = d.daily.date === S.today() && d.daily.done, Q = S.quests();
    /* 手機規定要先點一下才能出聲，所以先放一張封面，點下去就有音樂 */
    $('home').classList.toggle('gate', this.gated); const n = Object.keys(d.stars).length;
    if (this.gated) $('homeIn').innerHTML = `<button class="btn big" data-act="enter">${this.goOn() ? `<span>接著玩<small style="display:block;font-size:14px">${where}，第 ${r.g.wave + 1} 波</small></span>` : '點一下開始'}</button>${!S.ok ? '<p class="hear sm warn"><b>這個瀏覽器不讓網頁存檔，關掉就要從頭玩。</b><br>請關掉無痕模式，或換一個瀏覽器開。</p>' : n ? `<p class="hear sm">進度有存：已經過了 ${n} 關</p>` : ''}<p class="hear">${d.set.mute ? HUSH + '目前是靜音，等一下可以打開' : SND + '有音樂，記得開聲音'}</p>${NM.Stat.news ? '<p class="hear sm">遊戲會匿名記錄過關情況，用來調整難度。<br>不記名字和位置，可以在設定關掉。</p>' : ''}`;
    else $('homeIn').innerHTML = `<div class="top1">` + (r ? `<button class="btn big" data-act="resume"><span>繼續玩<small style="display:block;font-size:14px">${where}，第 ${r.g.wave + 1} 波</small></span></button>` : `<button class="btn big" data-act="${first ? 'prep' : 'map'}" data-v="0">開始玩</button>`) + this.horn() + '</div>'
      + `<div class="two three">${r ? '<button class="btn paper sm" data-act="map">關卡地圖</button>' : `<button class="btn paper sm" data-act="endless"><span>不夜城${S.endless() ? '' : LOCK}<small>沒有終點</small></span></button>`}<button class="btn paper sm${S.dailyOpen() && !doneToday ? ' dot' : ''}" data-act="daily"><span>今日特餐<small>每天一關</small></span></button><button class="btn paper sm${S.canSign() ? ' dot' : ''}" data-act="today"><span>每日任務${Q ? '' : LOCK}<small>${S.canSign() ? '簽到領獎' : Q ? Q.got.every(Boolean) ? '全部完成' : `完成 ${Q.got.filter(Boolean).length}／3` : '天天有獎'}</small></span></button></div>`
      + Object.entries(NM.FESTIVALS).filter(([id,a])=>!a.nested && S.festivalOpen(S.today(),id)).map(([id,a])=>`<button class="btn sun wide sm" style="margin-top:6px;min-height:44px" data-act="festival" data-v="${id}">${a.name} · ${a.permanent ? '特殊關卡 '+['special','wild'].reduce((n,k)=>n+NM.FESTIVALS[k].levels.filter((_,j)=>d.festivalMarks[k+j]).length,0)+'／5' : d.skins.includes(a.skin) ? '再挑戰' : '贏' + NM.SKINS[a.skin].name}</button>`).join('')
      + `<nav class="dock"><button data-act="help"${d.tut.help || first ? '' : ' class="dot"'}>${art('bust:ama', 34)}玩法</button><button data-act="perks"${free > 0 ? ' class="dot"' : ''}>${art('icon:star', 34)}強化</button><button data-act="codex">${art('foe:gho', 34)}圖鑑</button><button data-act="shop"${S.passReady() || S.items() && !d.tut.shop ? ' class="dot"' : ''}>${art('icon:token', 34)}商店</button><button data-act="settings">${GEAR}設定</button></nav>`;
    NM.paintArt($('homeIn')); this.homeLayout(); this.askToday();
  }

  /* ───────── 每天 ───────── 簽到和三個小任務放在同一個視窗 */
  /* 還沒簽到，就在首頁、地圖或備料頁跳出來一次。關掉就不再跳 */
  askToday() { clearTimeout(this._ask); this._ask = setTimeout(() => { if (this.gated || this.modalOpen || !['home', 'map', 'prep'].includes(this.scr) || this.signAsk === S.today() || !S.canSign()) return; this.today(); }, 400); }
  rewardText(prizes) { return prizes.map(k => typeof k === 'number' ? k + ' 代幣' : NM.ITEMS[k].name).join('、'); }
  /* 結算只顯示最接近完成的一項。簽到和任務都走原本的存檔。 */
  dailyNote(received = null) {
    const q = S.quests(); if (!q) return '';
    const n = (S.d.sign.n | 0) % NM.SIGN.length, can = S.canSign();
    const i = q.ids.reduce((best, [,need], j) => {
      if (q.got[j]) return best;
      return best < 0 || q.n[j] / need > q.n[best] / q.ids[best][1] ? j : best;
    }, -1);
    const left = i < 0 ? '三項任務完成，獎勵已發放' : NM.TASKS[q.ids[i][0]].t(q.ids[i][1]) + ' · ' + q.n[i] + '／' + q.ids[i][1] + ' · +' + NM.TASKS[q.ids[i][0]].pay + ' 代幣';
    const prize = this.rewardText(NM.SIGN[n]);
    return `<div class="dayline"><div><b>${can ? '今天可領 ' + prize : received ? '已領 ' + this.rewardText(received) : '今日已簽到'}</b><small>${can ? '累計 7 天有大獎，漏簽不歸零' : '明天可領 ' + prize}</small></div>${can ? '<button class="btn sm sun" data-act="winSign">簽到領取</button>' : '<span class="tag j">已領</span>'}</div><div class="daytask">${left}</div>`;
  }
  winSign(el) {
    const box = el.closest('.daycard'); if (!box || el.disabled) return;
    el.disabled = true; const r = S.sign();
    if (r) this.snd.play('jackpot');
    this.signAsk = S.today(); box.innerHTML = this.dailyNote(r);
  }
  today(received = null) {
    this.signAsk = S.today(); const d = S.d, q = S.quests(), can = S.canSign(), n = (d.sign.n | 0) % 7, done = can ? n : n || 7, I = NM.ITEMS, all = q.got.every(x => x), prize = (r, z) => r.map(x => `<span>${art('icon:' + (I[x] ? x : 'token'), z)}<b>${I[x] ? I[x].name : x}</b></span>`).join('');
    this.modal(`<h2>每日簽到</h2><p class="sub daytip">${received ? '已領取 ' + this.rewardText(received) : '累計 7 天有大獎，漏簽不歸零'}</p><div class="days">${NM.SIGN.map((r, i) => `<div class="${i < done ? 'ok' : ''}${can && i === n ? 'now' : ''}${r.length > 1 ? ' big' : ''}"><i>第 ${i + 1} 天</i><em>${prize(r, 30)}</em></div>`).join('')}</div>${can ? `<button class="btn wide" style="margin-top:12px" data-act="sign">領今天的 · ${this.rewardText(NM.SIGN[n])}</button>` : `<p class="sub next">今天領過了。明天再來拿${prize(NM.SIGN[n], 24)}</p>`}<h2 class="h3">今天的任務 · ${q.got.filter(Boolean).length}／3</h2><div class="list tasks">${q.ids.map(([k, need], i) => `<div class="item${q.got[i] ? ' done' : ''}"><div class="tx"><b>${NM.TASKS[k].t(need)}</b> <small class="taskcount">${q.n[i]}／${need}</small><i class="meter"><u style="width:${q.n[i] / need * 100}%"></u></i></div>${q.got[i] ? '<span class="tag j">完成</span>' : `<span class="pay">${art('icon:token', 24)}${NM.TASKS[k].pay}</span>`}</div>`).join('')}</div><p class="sub next">${all ? '都做完了，今天多拿' : '三個都做完，再送'}${prize([q.gift], 24)}</p>${can ? '' : '<button class="btn paper sm wide" style="margin-top:10px" data-act="close">關閉</button>'}`);
  }
  sign() { const r = S.sign(); if (r) this.snd.play('jackpot'); if (this.scr === 'home') this.home(); this.today(r); }
  /* 任務完成了：說一聲。獎勵已經直接給了 */
  praise() { const L = S.fin.splice(0); if (!L.length) return; this.snd.play('star', 2); this.toast(L.join('。'), 1); }
  goOn() { const d = S.d; return !!(d.run && d.tut.guide && d.tut.v2); }
  enter() { if (!this.gated) return; this.gated = false; NM.Stat.seen(); this.snd.cue('wave'); S.lasting(); if (this.goOn()) return this.resume(); this.home(); const d = S.d, old = Object.keys(d.stars).length > 0; if (!old && !d.run) { d.tut.guide = d.tut.v2 = d.tut.v3 = d.tut.v4 = 1; S.soon(); return this.prep(0); } /* 新玩家：點封面就直接開始玩 1-1，邊玩邊教 */ if (!d.tut.guide) { d.tut.v2 = d.tut.v3 = d.tut.v4 = 1; return this.guide(!d.stars['1-1'] && !d.run ? () => this.prep(0) : null); } if (!d.tut.v4) { const n = d.tut.v3 ? 0 : d.tut.v2 ? 1 : 2; d.tut.v2 = d.tut.v3 = d.tut.v4 = 1; S.soon(); if (old) return this.whatsNew(n); } const b = $('homeIn').querySelector('button'); if (b) b.focus({ preventScroll: true }); }
  /* 回來玩的人：這次多了什麼 */
  whatsNew(n) { /* n：前面還有幾次更新沒看過 */
    const it = (a, h, x) => `<div class="item">${a}<div class="tx"><b>${h}</b><br>${ln(x)}</div></div>`;
    this.modal(`<h2>有新東西！</h2><div class="list" style="margin-top:12px">${it(art('foe:bao',56),'主線 48 關，另有 3 關夜市挑戰','回首頁選夜市挑戰。今日特餐也能看自己帶了哪些攤位。')}${it(art('foe:jlf', 56), '雨港廟口，多 6 關', '過了 7-6 就會開。那裡會下大雨，妖怪走得比較快。')}${it(art('icon:claw', 46), '夾夾樂', '變貴了，夾到高級攤位的機率也變低了。')}${n < 1 ? '' : `${it(art('foe:ons', 56), '溫泉老街，共 6 關', '過了 6-6 就會開。那裡有霧，攤位的範圍會變小。')}${it(art('icon:fan', 46), '大風扇', '付錢就能把霧吹散。')}${it(art('stall:egg:1', 46, 56), '新攤位：溫泉蛋', '把蛋放在路上，妖怪踩到就會吃掉。')}`}${n < 2 ? '' : `${it(art('icon:bag', 46), '道具', '每種先送你 1 個。快擋不住的時候用。')}${it(art('icon:chef', 46), '地圖機關', '總鋪師、賣愛心筆的人站在地圖上。付錢，他們就會幫忙。')}${it(art('foe:tig', 56), '頭目會打嗝', '讓牠變慢、打暈牠，牠就會停下來打嗝。')}${it(art('icon:train', 46), '多 6 關', '鐵道老街和鬧區夜市。過了 4-6 就會開。')}`}</div><div class="stack stick"><button class="btn wide" data-act="close">知道了</button></div>`);
  }
  /* 聲音開關：封面、暫停、設定都有 */
  horn() { const m = S.d.set.mute; return `<button class="btn paper horn" data-act="sound" aria-pressed="${!m}" aria-label="${m ? '打開聲音' : '關掉聲音'}">${m ? HUSH : SND}</button>`; }
  sound(mute, el) {
    S.d.set.mute = mute; S.soon(); this.snd.setMute(mute); if (!mute) this.snd.cue('tap'); if (el && el.classList.contains('horn')) { const o = document.createElement('div'); o.innerHTML = this.horn(); el.replaceWith(o.firstChild); $('homeIn').querySelector('.horn').focus({ preventScroll: true }); } for (const s of this.root.querySelectorAll('[data-act=sound][role=switch]')) s.setAttribute('aria-checked', !mute);
  }
  /* 圖載好了：把畫面上已經畫好的東西換成新圖 */
  repaint(what) {
    const V = this.battle.view; if (what.startsWith('map:')) { if (V.game && V.game.stage.id === what.slice(4) && V.W > 1) V.paint(); return; }
    if (what === 'art') { for (const v of [V, ...this.demos.map(d => d.view)]) { v.sprites.clear(); if (v.game && v.W > 1) { v.paint(); v.warm(); } } NM.redraw(); if (this.scr === 'map') NM.paintMap($('mapCv'), $('pg').clientWidth, S.d); }
    if (this.scr === 'home') this.homeLayout();
  }
  homeLayout() { const W = this.root.clientWidth, H = this.root.clientHeight, h = $('homePanel').offsetHeight; this.poster.layout(W, H, H - h); this.drawn = false; if (this.calm) this.poster.draw(0); }

  /* ───────── 地圖 ───────── */
  map() {
    this.settle(); const W = this.mapW = this.root.clientWidth, d = S.d, p = this.page('關卡地圖', '<div class="map-in" id="mapIn"><canvas id="mapCv"></canvas></div>', { name: 'map', raw: 1, right: this.starPill(S.stars()) }), pg = $('pg'), box = $('mapIn'); pg.style.padding = '0'; const w = pg.clientWidth, { H, nodes } = NM.paintMap($('mapCv'), w, d); box.style.height = H + 60 + 'px'; box.style.paddingTop = '60px'; const open = S.next();
    let html = NM.WORLDS.map((o, i) => `<div class="wname" style="top:${60 + NM.MAP.top(i) + 12}px">${o.name}</div>`).join(''); for (const n of nodes) { const ok = S.open(n.n), st = d.stars[n.s.id] | 0, cls = st ? 'done' : !ok ? 'lock' : n.n === open ? 'now' : n.s.add ? 'new' : ''; html += `<button class="node ${cls}" style="left:${n.x}px;top:${n.y + 60}px" data-act="${ok ? 'prep' : 'lockedStage'}" data-v="${n.n}" aria-label="${n.s.id} ${n.s.name}${ok ? `，${st} 顆星` : '，未開放'}"><span class="c">${n.s.id}</span>${cls === 'new' ? '<span class="tag">新</span>' : ''}<span class="nm">${n.s.name}</span>${st ? `<span class="sr">${starRow(st, 20, d.hot[n.s.id])}</span>` : ''}</button>`; }
    box.insertAdjacentHTML('beforeend', html); NM.paintArt(box); if (!d.tut.full48) { d.tut.full48 = 1; S.soon(); if (nodes.some(n => n.s.add && n.n < open && !d.stars[n.s.id])) this.toast('第 3～7 站多了 15 關，已開放的夜市都還在'); } const t = nodes[Math.max(0, open)]; pg.scrollTop = Math.max(0, t.y + 60 - pg.clientHeight * .45); this.askToday();
  }

  /* ───────── 備料：選攤位、英雄、難度 ───────── */
  prep(i) { this.settle(); const st = STAGES[i], pool = S.stalls(), must = st.unlock.filter(t => pool.includes(t) && !S.d.stars[st.id]); this.plan = { mode: { k: 'stage', i }, st, pool, mods: [], picks: S.loadout(pool, must, st.bring) }; if (!S.hero(S.d.hero)) S.d.hero = 'ama'; if (i === 0 && !S.d.stars['1-1'] || i === 1 && !S.d.stars['1-2'] && !S.d.tut['1-2a']) return this.launch(); /* 前兩關第一次玩，沒有東西好選，直接開始 */ this.prepDraw(); this.askToday(); }
  festival(key = 'spring') {
    const [id, index] = key.split('/'), a = NM.FESTIVALS[id];
    if (!a || !S.festivalOpen(S.today(), id)) return this.toast(a ? a.dates + ' 再來挑戰' : '活動已結束');
    this.settle();
    const pool = NM.STALL_ORDER.slice(), round = index === undefined ? Math.max(0, a.levels.findIndex((_,i)=>!S.d.festivalMarks[id+i])) : Number(index);
    if (!a.levels[round]) return;
    const st = NM.festStage(id,round);
    if ($('pg')) $('pg').scrollTop=0; this.plan = { mode: { k:'festival', eventId:id, round }, st, pool, mods:[], picks:S.loadout(pool,st.must || []) };
    this.prepDraw(); this.signAsk = S.today();
  }
  daily() { const p = S.dailyPlan(); this.plan = { mode: { k: 'daily', date: p.date, reward: p.reward }, st: NM.stageById(p.stage), pool: NM.STALL_ORDER, mods: p.mods, seed: p.seed, picks: S.loadout(NM.STALL_ORDER) }; this.prepDraw(); }
  endless() { const pool = S.stalls(); this.plan = { mode: { k: 'endless' }, st: NM.ENDLESS, pool, mods: [], picks: S.loadout(pool) }; this.prepDraw(); }
  prepDraw() {
    NM.Pics.map(this.plan.st.id); /* 先把這一關的地面圖載好 */
    const P = this.plan, { st, mode, pool, picks } = P, d = S.d, top = $('pg') && this.scr === 'prep' ? $('pg').scrollTop : 0, types = []; for (let n = 1; n <= st.waves.length; n++) for (const u of NM.parseWave(st.waves[n - 1], st.spawns)) if (!types.includes(u.type)) types.push(u.type); types.sort((a, b) => NM.FOE_ORDER.indexOf(a) - NM.FOE_ORDER.indexOf(b));
    const fresh = mode.k === 'stage' && !d.stars[st.id] ? st.unlock : [], noHero = P.mods.some(m => m.noHero), title = mode.k === 'festival' ? NM.FESTIVALS[mode.eventId || 'spring'].name : mode.k === 'daily' ? '今日特餐' : mode.k === 'endless' ? '不夜城' : `${st.id} ${st.name}`;
    const body = [];
    if (mode.k === 'festival') {
      const id = mode.eventId || 'spring', a = NM.FESTIVALS[id], i = mode.round || 0, own = d.skins.includes(a.skin);
      if(a.permanent) body.push('<div class="two" style="margin-bottom:8px">'+['special','wild'].map(k=>{
        const group=NM.FESTIVALS[k], done=group.levels.filter((_,j)=>d.festivalMarks[k+j]).length;
        return `<button class="btn sm ${id===k?'jade':'paper'}" style="min-height:44px;padding:4px" data-act="festival" data-v="${k}" aria-pressed="${k===id}">${k==='special'?'經典':'奇襲'} ${done}／${group.levels.length}${k==='wild'&&!done?' · 新':''}</button>`;
      }).join('')+'</div>');
      if (a.levels.length>1) body.push(`<div class="two" style="display:grid;grid-template-columns:repeat(${a.levels.length},minmax(0,1fr));gap:5px">${a.levels.map((q,j)=>`<button style="min-height:52px;padding:4px 1px;font-size:14px;line-height:1.4" class="btn sm ${i===j?'sun':'paper'}" aria-pressed="${i===j}" data-act="festival" data-v="${id}/${j}">${d.festivalMarks[id+j]?'已過':'第'+(j+1)+'關'}<br>${q.title}</button>`).join('')}</div>`);
      body.push(`<div class="item">${art('stall:boba:2::'+a.skin,64,74)}<div class="tx"><b>${!a.permanent && NM.festivalDemo?'搶先玩':a.dates} · ${NM.SKINS[a.skin].name}</b><br>${a.levels[i].tip}<br>${own?'已取得永久花色，可在商店換上。':a.levels.length>1?'集章 '+a.levels.filter((_,j)=>d.festivalMarks[id+j]).length+'／'+a.levels.length+' · 全過送永久花色':'首勝送永久花色。'}</div></div>`);
      if(a.permanent) body.push(`<div class="note">任選一關 · ${st.waves.length} 波 · ${st.lives} 份供品。可借所有攤位，永久強化與道具停用。</div>`);
      if(id==='lights') body.push(`<div class="note">猜燈謎 · 圓圓小臉抱糕盒，點心鬼最愛哪一味？<div class="two"><button class="btn sm paper" style="min-height:44px" data-act="riddle" data-v="sweet">甜</button><button class="btn sm paper" style="min-height:44px" data-act="riddle" data-v="salty">鹹</button></div></div>`);
    }
    if ((mode.k === 'stage' || mode.k === 'challenge') && d.stars[st.id]) body.push(`<button class="item go" style="width:100%;min-height:52px" data-act="challenge" aria-pressed="${mode.k === 'challenge'}">${art('icon:star',36)}<span class="tx"><b>${mode.k === 'challenge' ? '挑戰中 · 點此回一般關卡' : '加碼挑戰'}${d.challenges[st.id] ? '（已完成）' : ''}</b><br>中辣，速度 +15%，食量 +20%。首次完成送 30 代幣。</span></button>`);
    if (mode.k === 'daily') body.push(this.lineup(picks,true),`<div class="lbl">今日規則</div><div class="note hot"><b>${st.id} ${st.name}</b>，所有攤位都能用。永久強化和道具都不能用。${d.daily.date === mode.date && d.daily.done ? '今天已經領過獎了，再玩只拿 10 枚代幣。' : `過關拿 ${mode.reward} 枚代幣。`}</div><div class="list" style="margin-top:9px">${P.mods.map(m => `<div class="item"><div class="tx"><b>${m.name}</b><br>${m.desc}</div></div>`).join('')}</div>`);
    if (mode.k === 'endless') body.push(`<div class="note hot">挑戰無盡波次，每 10 波有頭目。粉紅條是護盾，先用甜食餵飽椅仔姑，她們無法互相補盾。${d.best ? `最佳紀錄：第 ${d.best} 波。` : ''}</div>`);
    for (const t of fresh) { const s = STALLS[t]; body.push(`<div class="item" style="background:#ffe08a">${art('stall:' + t + ':1', 60, 76)}<div class="tx"><span class="tag">新攤位</span> <b>${s.name}</b> ${NM.chip(s.fl)} ${NM.roleChip(t)}<br>${s.how}<br><span class="use">${s.use}</span></div></div><div class="show" style="margin:8px 0 10px">${NM.demo(t, Math.min(760, this.root.clientWidth - 24) - 5, 150)}</div>`); }
    if (st.hint && mode.k !== 'endless' && mode.k !== 'festival') body.push(`<div class="note" style="margin-top:9px">${st.hint}</div>`);
    const forks = Math.max(...Object.values(st.edges).map(e => (e.next || []).length)); if (forks > 1) body.push(`<button class="item go" style="margin-top:9px;width:100%" data-act="fork" data-v="${forks}">${art('foe:mky', 46)}<span class="tx"><b>這張地圖有${forks > 2 ? '三' : '兩'}條路</b><br>妖怪會走哪一條？點這裡看示範。</span>${NM.PLAYICON}</button>`);
    const props = [...new Set((st.props || []).map(p => p.k))]; if (props.length) body.push(`<div class="lbl">地圖機關 <small>${st.free ? '這關小火車免費' : '玩的時候點它，付錢就會動'}</small></div><div class="list">${props.map(k => `<button class="item f-prop" data-act="pinfo" data-v="${k}">${propRow(k, st.free && k === 'train')}${NM.PLAYICON}</button>`).join('')}</div>`);
    if (types.length) body.push(`<div class="lbl">這關的妖怪 <small>角落的圖是牠愛吃的口味</small></div><div class="guests">${types.map(t => `<button class="guest" data-act="guest" data-v="${t}">${art('foe:' + t, 56)}${FOES[t].name}${FOES[t].love ? `<span class="lv">${fl(FOES[t].love, 22)}</span>` : ''}</button>`).join('')}</div>`);
    body.push(`<div id="pickList" class="lbl">${mode.k==='daily'?'更換攤位':'選要帶的攤位'} <small>已選 ${picks.length} 種，最多 ${st.bring || 6} 種</small></div><div class="picks">${NM.STALL_ORDER.map(t => { const s = STALLS[t], ok = pool.includes(t), on = picks.includes(t); return ok ? `<button class="pickc${on ? ' on' : ''}" data-act="stall" data-v="${t}" aria-pressed="${on}">${on ? `<span class="ok">${OK}</span>` : ''}${s.fl ? fl(s.fl, 24, 'fl') : ''}${art('food:' + t, 54)}<b>${s.name}</b>${NM.roleChip(t)}</button>` : `<div class="pickc lock">${art('food:' + t, 54, 54, 'dim')}<b>${s.name}</b><small>${STAGES.find(q => q.unlock.includes(t)).id} 開放</small></div>`; }).join('')}</div>${this.pickNote()}`);
    body.push(`<div class="lbl">選英雄 <small>會走到路上幫你餵妖怪</small></div>${noHero ? '<div class="note">今天英雄排休。</div>' : `<div class="picks">${NM.HERO_ORDER.map(h => { const o = HEROES[h], ok = S.hero(h) || mode.k === 'daily', on = d.hero === h; return `<button class="pickc${on ? ' on' : ''}${ok ? '' : ' lock'}" data-act="hero" data-v="${h}" aria-pressed="${on}">${on ? `<span class="ok">${OK}</span>` : ''}${art('hero:' + h, 72)}<b>${o.name}</b><small>${ok ? o.role : o.unlock + ' 顆星開放'}</small></button>`; }).join('')}</div><div class="note" style="margin-top:9px"><b>平常</b>：${HEROES[d.hero].passive}<br><b>絕招</b>：${HEROES[d.hero].skillDesc}</div>`}`);
    if (S.items(mode)) body.push(`<div class="lbl">道具 <small>一關最多用 ${NM.BAG} 個，點一下看效果</small></div><div class="bagrow">${NM.ITEM_ORDER.map(id => `<button class="bagc" data-act="iinfo" data-v="${id}">${art('icon:' + id, 44)}<b>${NM.ITEMS[id].name}</b>${own(id)}</button>`).join('')}</div>`);
    if (mode.k === 'stage') body.push(`<div class="lbl">選難度</div><div class="seg">${NM.SPICE.map(s => `<button data-act="spice" data-v="${s.id}" aria-pressed="${d.diff === s.id}">${s.name}<small>${['簡單', '普通', '困難，多 1 顆星'][s.id]}</small></button>`).join('')}</div>`);
    if(mode.k==='daily') body.push('<button class="btn sm wide paper" style="min-height:44px" data-act="seeTeam">查看我的攻擊組合</button>');
    this.page(title, body.join(''), { name: 'prep', back: mode.k === 'stage' ? 'map' : 'home', right: mode.k === 'stage' ? this.starPill(S.stars()) : '', foot: `<button class="btn big wide" data-act="go">開始擺攤</button>` }); $('pg').scrollTop = top;
  }
  /* 只列實際選到的攤位。口味名稱與威力沿用引擎組合。 */
  lineup(picks, edit=false) {
    const rows=[];
    for (let i=0;i<picks.length;i++) for(const b of picks.slice(i+1)){
      const a=picks[i], A=STALLS[a], B=STALLS[b];
      if(!A.fl || !B.fl || A.fl===B.fl) continue;
      const key=[A.fl,B.fl].sort().join('+'), dish=[a,b].sort().join('+'), r=NM.REACTIONS[key], secret=NM.SECRETS[dish];
      const fx=key==='icy+salty'?'首次多賺 '+(secret?4:2)+' 元':key==='icy+sweet'?'凍住小怪':r.fx;
      const bonus=secret?(S.d.found[dish]?secret.name:'隱藏菜單'):'';
      rows.push({special:!!secret,html:`<div style="padding:5px 0;border-top:1px solid #623c3926"><b>${A.short}＋${B.short}</b>　${fx}${bonus?' · '+bonus:''}</div>`});
    }
    rows.sort((a,b)=>+b.special-+a.special);
    const attacks={boba:'快速連發',cutlet:'整排來回',ice:'範圍減速',stinky:'範圍增傷',sausage:'擲骰拚倍數',tanghulu:'遠射破隱',hotpot:'範圍灼燒',soda:'連鎖彈射',egg:'爆炸短暈',hawker:'攔客加速'};
    const cards=picks.map(t=>{const s=STALLS[t];return `<span style="display:flex;align-items:center;gap:4px;text-align:left;background:#fff1d0;border-radius:10px;padding:5px 2px">${art('food:'+t,30)}<span><b>${s.short}</b> ${s.fl?FL[s.fl].name:'輔助'}<br><small style="font-size:12px">${attacks[t]||s.role}</small></span></span>`}).join('');
    return `<section class="note" style="text-align:left;font-size:14px;line-height:1.45;color:#38243b;background:#fffbef"><b>我的出戰攤位 · ${picks.length} 攤</b><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:4px;margin:6px 0">${cards}</div>
    <b>我的攻擊組合</b><p style="font-size:13px;margin:3px 0">${rows.length?'把兩攤擺在同一路段，讓同一隻妖怪在 3.5 秒內吃到兩種口味。觸發後冷卻 1.7 秒。':'目前沒有口味組合。選兩攤不同口味就能搭配。'}${picks.includes('hawker')?'叫賣能攔客和加速，不觸發口味組合。':''}</p>
    ${rows.slice(0,2).map(q=>q.html).join('')}${rows.length>2?`<details><summary style="cursor:pointer;line-height:44px;color:#116457">全部 ${rows.length} 組搭配</summary>${rows.slice(2).map(q=>q.html).join('')}</details>`:''}
    ${edit?'<button class="btn jade sm wide" style="min-height:44px" data-act="editTeam">換攤位 · 先取消再選新的</button>':''}</section>`;
  }
  /* 剛點的那一攤是做什麼的 */
  pickNote() { const t = this.plan.look, s = t && STALLS[t]; return s ? `<div class="item f-${s.fl || 'none'} looked"><div class="tx"><b>${s.name}</b> ${NM.chip(s.fl)} ${NM.roleChip(t)}<br>${s.how}<br><span class="use">${s.use}</span></div><button class="ib" data-act="sinfo" data-v="${t}" aria-label="看${s.name}的示範">${NM.PLAYICON}<small>示範</small></button></div>` : '<div class="note" style="margin-top:9px">點一下攤位，這裡會寫它的效果。</div>'; }
  toggleStall(t) { this.plan.look = t; const L = this.plan.picks, i = L.indexOf(t); if (i >= 0) { if (L.length <= 1) return this.toast('至少要帶 1 種攤位'); L.splice(i, 1); } else { if (L.length >= (this.plan.st.bring || 6)) { this.snd.play('no'); return this.toast(`最多帶 ${this.plan.st.bring || 6} 種，先取消一種`); } L.push(t); } L.sort((a, b) => NM.STALL_ORDER.indexOf(a) - NM.STALL_ORDER.indexOf(b)); this.snd.play('tap'); this.prepDraw(); }
  pickHero(h) { if (!S.hero(h) && this.plan.mode.k !== 'daily') { this.snd.play('no'); return this.toast(`${HEROES[h].unlock} 顆星就會來幫忙，現在 ${S.stars()} 顆`); } S.d.hero = h; S.soon(); this.snd.play('tap'); this.prepDraw(); }
  launch() {
    if (this.plan.mode.k === 'festival') {
      const m = this.plan.mode;
      if (!S.festivalOpen(S.today(), m.eventId || 'spring')) { this.home(); return this.toast('活動已結束'); }
      m.opened = S.today();
    }
    const P = this.plan, d = S.d, daily = P.mode.k === 'daily'; if (!P.st.bring && P.mode.k !== 'festival') d.loadout = P.picks.slice(); S.soon(); this.snd.play('tap'); this.last = P;
    const opts = { stage: P.st.id, ...(P.mode.eventId ? {eventId:P.mode.eventId,round:P.mode.round} : {}), diff: P.mode.k === 'stage' ? d.diff : 1, loadout: P.picks.slice(), hero: d.hero, perks: daily || NM.FESTIVALS[P.mode.eventId]?.permanent ? {} : { ...d.perks }, seed: P.seed || (Math.random() * 1e9) | 0, daily: P.mods, challenge: P.mode.k === 'challenge', clawDay: new Date().toDateString() }; this.show('battle'); this.battle.begin({ ...P.mode }, opts); log('start', { m: modeId(P.mode), df: opts.diff, h: opts.hero });
  }
  resume() { const r = S.d.run; if (!r) return this.map(); try { const m = r.mode; this.plan = this.last = { mode: m, st: m.eventId ? NM.festStage(m.eventId,m.round) : NM.stageById(r.g.o.stage), picks: r.g.o.loadout.slice(), pool: m.k === 'daily' || m.k === 'festival' ? NM.STALL_ORDER : S.stalls(), mods: (r.g.o.daily || []).map(id => NM.DAILY_MODS.find(q => q.id === id)).filter(Boolean), seed: m.k === 'daily' ? r.g.o.seed : 0 }; this.show('battle'); this.battle.begin({ ...m }, null, JSON.parse(JSON.stringify(r.g))); } catch (e) { S.d.run = null; S.put(); this.home(); this.toast('舊的進度讀不出來，重新開始'); } }
  retry() { if (this.last?.mode.k === 'festival' && !S.festivalOpen(S.today(),this.last.mode.eventId || 'spring')) return this.toast('活動已結束，舊局可以繼續玩');
    if (this.scr === 'battle') { this.left(this.battle); this.battle.end(); } S.d.run = null; this.plan = this.last; this.launch(); }
  left(b) { if (b.game && !b.over) log('quit', { m: modeId(b.mode), w: b.game.wave, sec: Math.round(b.game.time) }); }
  quit() { const b = this.battle, k = b.mode.k; this.left(b); if (k === 'stage') this.map(); else this.home(); }

  /* ───────── 暫停、輸贏 ───────── */
  pause(b) {
    b.paused = true; const g = b.game, d = S.d, C = Object.entries(g.cards); this.onClose = () => { b.paused = false; };
    this.modal(`<h2>暫停</h2>${b.mode.k === 'daily' ? this.lineup(g.loadout)+`<p class="sub">今日規則<br>${g.daily.map(m => m.name + '：' + m.desc).join('<br>')}</p>` : ''}${C.length ? `<div class="note" style="margin-top:12px"><b>這一關選到的秘方</b><br>${C.map(([id, n]) => { const c = NM.CARDS.find(q => q.id === id); return `${c.name}${n > 1 ? ` ×${n}` : ''}：${c.desc}`; }).join('<br>')}</div>` : ''}<div class="set" style="margin-top:8px">${this.vols()}<div class="row"><span>自動開始下一波</span><button class="sw" role="switch" aria-label="自動開始下一波" aria-checked="${d.set.auto}" data-act="sw" data-v="auto"></button></div></div><div class="stack"><button class="btn wide" data-act="rs">繼續玩</button><button class="btn paper sm wide" data-act="phelp">玩法說明</button><div class="two"><button class="btn paper sm" data-act="retry">重新開始</button><button class="btn paper sm" data-act="quit">離開</button></div><p class="sub" style="font-size:14px">離開後，可以從這一波的開頭繼續。</p></div>`); this.bindVols(this.veil);
  }
  vols() { const s = S.d.set; return `<div class="row"><span>聲音</span><button class="sw" role="switch" aria-label="聲音" aria-checked="${!s.mute}" data-act="sound"></button></div><label class="row"><span>音樂</span><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-vol="music"></label><label class="row"><span>音效</span><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-vol="sfx"></label>`; }
  bindVols(el) { el.querySelectorAll('[data-vol]').forEach(i => { i.oninput = () => { if (S.d.set.mute) this.sound(false); S.d.set[i.dataset.vol] = +i.value; this.snd.volume(S.d.set.music, S.d.set.sfx); S.soon(); }; i.onchange = () => i.dataset.vol === 'sfx' && this.snd.play('fed', 5); }); }
  result(b, stars) {
    const g = b.game, d = S.d, m = b.mode, id = g.stage.id, news = [], old1 = d.stars['1-1']; b.bank(); this.ended(b, 1, stars); let tok = 0; const before = S.stars();
    if (m.k === 'stage') { const old = d.stars[id] | 0, hot = g.diff.id === 2 && !d.hot[id]; tok = Math.round((12 + STAGES.slice(0, m.i).filter(s => !s.add).length * 4) * g.diff.token) + Math.max(0, stars - old) * 15 + (hot ? 30 : 0); /* 三星：第一次拿到多送一個禮盒；還沒三星就說清楚差多少 */ if (stars === 3 && old < 3) { tok += 40; news.push(`${art('icon:token', 40)}<span>第一次三星：<b>三星禮盒 +40 代幣</b></span>`); } else if (stars < 3 && old < 3 && m.i > 1) news.push(`${art('icon:star', 40)}<span>過關時供品剩 <b>${Math.ceil(g.maxLives * .9)} 份以上</b>就是三星，第一次三星送禮盒</span>`); const nx = STAGES[m.i + 1], had = nx && S.open(m.i + 1); d.stars[id] = Math.max(old, stars);
      /* 首關解鎖任務之前，戰鬥中的餵飽數尚未列入今天進度。 */
      if (!old && id === '1-1' && !d.all && g.stats.fed) S.tick('fed', g.stats.fed);
      if (hot) d.hot[id] = 1; if (!old && nx && !had && nx.unlock[0]) news.push(`${art('stall:' + nx.unlock[0] + ':1', 46, 56)}<span>下一關到貨：<b>${STALLS[nx.unlock[0]].name}</b></span>`); if (!old && id === '1-2') news.push(`${art('icon:star', 40)}<span>星星可以到首頁的<b>強化</b>換永久加成</span>`); if (!old && id === '1-2') news.push(`${art('icon:bag', 40)}<span><b>道具</b>開放：每種先送你 1 個，快擋不住的時候用</span>`); if (!old && nx && !had && nx.world !== g.stage.world) news.push(`${art(['', 'foe:wtr', 'foe:hat', 'foe:chr', 'icon:train', 'icon:light', 'foe:ons', 'foe:jlf'][nx.world], 46)}<span>新的夜市：<b>${NM.WORLDS[nx.world].name}</b></span>`); if (!old && id === '1-3') news.push(`${art('icon:extra', 40)}<span><b>不夜城</b>開放：沒有終點，看你能撐幾波</span>`); }
    else if (m.k === 'festival') {
      const key = m.eventId || 'spring', a = NM.FESTIVALS[key], first = S.festivalPrize(m), count = a.levels.filter((_,i)=>d.festivalMarks[key+i]).length;
      const msg = first ? '獲得' + NM.SKINS[a.skin].name + '！到商店換上新花色。' : d.skins.includes(a.skin) ? '已拿到' + NM.SKINS[a.skin].name + '。' : count ? '集章 ' + count + '／' + a.levels.length + ' · 全過就能領' + NM.SKINS[a.skin].name + '！' : '活動已結束。';
      news.push(`${art('stall:boba:2::'+a.skin,48,56)}<span>${msg}</span>`);
      const next = a.levels.findIndex((_,i)=>!d.festivalMarks[key+i]);
      if(next>=0 && S.festivalOpen(S.today(),key)) news.push(`<button class="btn wide" data-act="festival" data-v="${key}/${next}">下一關 · ${a.levels[next].title}</button>`);
    } else if (m.k === 'challenge') {
      if (!d.challenges[id]) { d.challenges[id] = 1; tok = 30; news.push('<b>首次挑戰成功！</b>'); }
    }
    else { const first = !(d.daily.date === m.date && d.daily.done); S.tick('daily'); tok = first ? m.reward : 10; d.daily = { date: m.date, done: true, best: Math.max(d.daily.date === m.date ? d.daily.best : 0, stars) }; }
    for (const h of NM.HERO_ORDER) if (HEROES[h].unlock > before && HEROES[h].unlock <= S.stars()) news.push(`${art('hero:' + h, 48)}<span>新英雄：<b>${HEROES[h].name}</b></span>`); d.tokens += tok; d.wins++; d.run = null; S.tick('win'); if (stars === 3) S.tick('three'); for (const t of S.fin.splice(0)) news.push(`${art('icon:token', 40)}<span>每日任務：<b>${t}</b></span>`); S.put(); this.tok = tok; const last = m.k === 'stage' && m.i === STAGES.length - 1;
    this.modal(`<h2>${last ? `${STAGES.every(s => d.stars[s.id]) ? '全破！' : '過關！'}${((STAGES[STAGES.length - 1].waves.join(' ').match(/[a-z]{3}(?=\d)/g) || []).map(k => FOES[k]).filter(f => f && f.boss).pop() || { name: '頭目' }).name}也吃飽了` : stars === 3 ? '完美過關！' : '過關！'}</h2><div class="starrow">${starRow(stars, 62)}</div><div class="facts"><div><b>${g.stats.fed}</b>餵飽</div><div><b>${g.lives}/${g.maxLives}</b>剩下供品</div><div><b>${g.stats.combo}</b>最多連續餵飽</div></div><div class="stack"><div class="got">${art('icon:token', 38)}<span style="flex:1">代幣 <b id="tokN">+${tok}</b></span>${!tok || m.i === 0 && !old1 ? '' : '<button class="btn sm sun" data-act="x2">看廣告 ×2</button>'}</div>${m.k === 'stage' && !last ? `<button class="btn wide" data-act="next" data-v="${m.i + 1}">下一關 · ${STAGES[m.i + 1].id}</button>` : ''}${m.k === 'stage' && S.dailyOpen() ? `<div class="daycard" aria-live="polite">${this.dailyNote()}</div>` : ''}${news.map(n => `<div class="got">${n}</div>`).join('')}${last && STAGES.every(s => d.stars[s.id]) ? `<div class="note hot">${STAGES.length} 關全破。換大辣再來一次，每關還能多拿 1 顆星。</div>` : ''}<div class="two"><button class="btn paper sm" data-act="retry">再玩一次</button><button class="btn paper sm" data-act="quit">${m.k === 'stage' ? '回地圖' : '回首頁'}</button></div></div>`, { sticky: true }); for (let i = 0; i < stars; i++) setTimeout(() => this.snd.play('star', i), 200 + i * 250);
  }
  /* 一局結束，記下結果。lk：偷最多供品的妖怪 */
  ended(b, win, stars = 0) { const g = b.game, w = Object.entries(b.leaks).sort((x, y) => y[1] - x[1])[0]; log('end', { m: modeId(b.mode), df: g.opts.diff, h: g.opts.hero, win, w: g.wave, st: stars, lv: g.lives, sec: Math.round(g.time), rv: b.revived ? 1 : 0, it: g.used.n, ...(w ? { lk: w[0] } : {}) }); }
  double(el) { log('ad', { k: 'x2' }); S.d.tokens += this.tok; S.put(); $('tokN').textContent = '+' + this.tok * 2; el.disabled = true; el.textContent = '已加倍'; this.snd.play('jackpot'); this.toast('示範版沒有真的廣告，直接加倍'); }
  lost(b) {
    if (b.mode.k === 'daily') S.tick('daily'); setTimeout(() => this.praise(), 300); this.ended(b, 0); const g = b.game, d = S.d, m = b.mode; if (m.k === 'endless') { const w = g.wave, rec = w > d.best, tok = w * 3; d.best = Math.max(d.best, w); d.tokens += tok; d.run = null; S.put(); this.tok = tok; return void this.modal(`<h2>${rec ? '新紀錄！' : '供品被偷光了'}</h2><p class="sub">撐到第 ${w} 波${rec ? '' : `，最佳第 ${d.best} 波`}</p><div class="facts"><div><b>${g.stats.fed}</b>餵飽</div><div><b>${g.stats.react}</b>口味組合</div><div><b>${g.stats.combo}</b>最多連續餵飽</div></div><div class="stack"><div class="got">${art('icon:token', 38)}<span style="flex:1">代幣 <b id="tokN">+${tok}</b></span><button class="btn sm sun" data-act="x2">看廣告 ×2</button></div><button class="btn wide" data-act="retry">再撐一次</button><button class="btn paper sm wide" data-act="home">回首頁</button></div>`, { sticky: true }); }
    const w = Object.entries(b.leaks).sort((x, y) => y[1] - x[1])[0], D = w && FOES[w[0]]; S.put();
    this.modal(`<h2>供品被偷光了</h2><p class="sub">撐到第 ${g.wave} 波，共 ${g.total} 波</p>${D ? `<div class="item" style="margin-top:14px">${art('foe:' + w[0], 66)}<div class="tx">偷最多的是<b>${D.name}</b>（${w[1]} 份）<br>${NM.tastes(D)}<br>${why(D)}</div></div>` : ''}${b.bagOn() && !g.used.n && NM.ITEM_ORDER.some(i => d.bag[i] > 0) ? `<div class="item f-item" style="margin-top:9px">${art('icon:bag', 46)}<div class="tx">這一關沒有用道具。<br>你還有 ${NM.ITEM_ORDER.reduce((a, i) => a + (d.bag[i] | 0), 0)} 個，一關可以用 ${NM.BAG} 個。</div></div>` : ''}<div class="stack">${m.k === 'stage' && !b.revived ? '<button class="btn sun wide" data-act="revive">看廣告補 8 份供品（示範版免看）</button>' : ''}<button class="btn wide" data-act="retry">再試一次</button><div class="two">${m.k === 'stage' && g.diff.id > 0 && S.free() <= 0 ? '<button class="btn paper sm" data-act="easy">換簡單的再試</button>' : '<button class="btn paper sm" data-act="perks">用星星強化</button>'}<button class="btn paper sm" data-act="quit">${m.k === 'stage' ? '回地圖' : '回首頁'}</button></div></div>`, { sticky: true });
  }
  revive() { log('ad', { k: 'revive' }); const b = this.battle; b.revived = true; b.over = false; b.game.revive(); if (b.lastRun) { b.lastRun.mode.revived = true; b.lastRun.mode.banked = b.banked; S.d.run = b.lastRun; S.put(); } b.boss = b.game.foes.find(f => f.boss && !f.gone) || null; if (b.boss) b.bossUp(b.boss); b.scene(); this.close(); this.snd.play('extra'); }

  /* ───────── 永久強化 ───────── */
  perks() {
    const d = S.d, f = S.free(), ic = { start: 'icon:coin', lives: 'icon:peach', dmg: 'food:cutlet', range: 'food:hawker', cheap: 'icon:claw', react: 'food:hotpot', hero: 'bust:ama', crack: 'icon:crack' };
    this.page('永久強化', `<div class="note">用星星換加成，每一關都有效，隨時可以退掉重選。過關拿星星，用大辣過關再多 1 顆。</div><div class="list" style="margin-top:12px">${NM.PERKS.map(p => { const n = d.perks[p.id] | 0, max = n >= 3, c = p.cost[n]; return `<div class="item">${art(ic[p.id], 46)}<div class="tx"><b>${p.name}</b><span class="pips">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><br>${max ? p.desc[2] : n ? `${p.desc[n - 1]}，下一級 ${p.desc[n].replace(/^.*?(?=[+−\d])/, '')}` : p.desc[0]}</div>${max ? '<span class="tag j">滿級</span>' : `<button class="btn sm ${f >= c ? 'jade' : 'paper'}" data-act="perk" data-v="${p.id}" aria-label="升級${p.name}，${c} 顆星">${art('icon:star', 20)}${c}</button>`}</div>`; }).join('')}</div>${S.spent() ? '<button class="btn paper sm wide" style="margin-top:14px" data-act="perk0">全部退掉，星星拿回來</button>' : ''}`, { right: this.starPill(f) });
  }
  buyPerk(id) { const d = S.d, p = NM.PERKS.find(q => q.id === id), n = d.perks[id] | 0; if (n >= 3) return; if (S.free() < p.cost[n]) { this.snd.play('no'); return this.toast(`還差 ${p.cost[n] - S.free()} 顆星`); } d.perks[id] = n + 1; S.put(); this.snd.play('upgrade'); const t = $('pg').scrollTop; this.perks(); $('pg').scrollTop = t; }

  /* ───────── 圖鑑 ───────── */
  codex(tab) {
    const d = S.d, seen = t => d.seen[t] || d.known[t] || d.all, tabs = [['foe', '妖怪'], ['stall', '攤位'], ['mix', '組合'], ['card', '秘方'], ['item', '道具']], t = tabs.map(([k, n]) => `<button role="tab" aria-selected="${k === tab}" data-act="codex" data-v="${k}">${n}</button>`).join(''); let b = '';
    if (tab === 'foe') b = `<div class="gridf">${NM.FOE_ORDER.map(f => seen(f) ? `<button class="cell" data-act="foe" data-v="${f}">${art('foe:' + f, 72)}<b>${FOES[f].name}</b></button>` : `<div class="cell off">${art(`foe:${f}:x`, 72)}<b>還沒遇過</b></div>`).join('')}</div>`;
    if (tab === 'stall') b = `<div class="list">${NM.STALL_ORDER.map(k => { const s = STALLS[k]; return `<div class="item" style="align-items:flex-start">${art('stall:' + k + ':3', 72, 92)}<div class="tx"><b>${s.name}</b> ${NM.chip(s.fl)} ${NM.roleChip(k)}<br>${s.how}<br><span class="use">${s.use}</span><br><button class="btn paper sm" style="margin:6px 0 8px" data-act="sinfo" data-v="${k}">${NM.PLAYICON}看示範</button><br><span class="tag">4 級</span> <b style="font-size:15px">${s.spec[0].name}</b>：${s.spec[0].desc}<br><span class="tag b">或</span> <b style="font-size:15px">${s.spec[1].name}</b>：${s.spec[1].desc}</div></div>`; }).join('')}</div>`;
    if (tab === 'mix') { const n = Object.keys(NM.SECRETS).filter(k => d.found[k]).length; b = `<div class="note">同一隻妖怪在 3.5 秒內吃到兩種口味，就會多一個效果。</div><div class="list" style="margin-top:10px">${Object.entries(NM.REACTIONS).map(([k, r]) => { const [x, y] = k.split('+'); return `<div class="item"><span class="combo">${fl(x, 38)}${fl(y, 38)}</span><div class="tx"><b>${r.name}</b><br>${r.desc}</div></div>`; }).join('')}</div><div class="lbl">隱藏菜單 <small>這兩攤一起餵，效果變 1.7 倍。已發現 ${n}/${Object.keys(NM.SECRETS).length}</small></div><div class="list">${Object.entries(NM.SECRETS).map(([k, r]) => { const [x, y] = k.split('+'); return d.found[k] || d.all ? `<div class="item"><span class="combo">${art('food:' + x, 40)}${art('food:' + y, 40)}</span><div class="tx"><b>${r.name}</b><br>${r.desc}</div></div>` : `<div class="item" style="background:#e6d5b8"><span class="combo">${art('food:' + x, 40)}<b style="font-size:26px;width:40px;text-align:center">？</b></span><div class="tx"><b>？？？</b><br>跟哪一攤搭呢？</div></div>`; }).join('')}</div>`; }
    if (tab === 'card') b = `<div class="note">每 3 波可以選一張，效果到那一關結束。</div><div class="list" style="margin-top:10px">${NM.CARDS.slice().sort((x, y) => y.r - x.r).map(c => `<div class="item"><div class="tx"><b>${c.name}</b> <span class="tag ${['', 'g', 'b', ''][c.r]}">${['', '普通', '稀有', '傳說'][c.r]}</span><br>${c.desc}${c.max > 1 ? `。最多拿 ${c.max} 張` : ''}</div></div>`).join('')}</div>`;
    if (tab === 'item') b = `<div class="note">一關最多用 ${NM.BAG} 個。用代幣在商店買，也可以玩到一半再買。</div><div class="list" style="margin-top:10px">${NM.ITEM_ORDER.map(id => `<button class="item f-item" data-act="iinfo" data-v="${id}">${itemRow(id)}${NM.PLAYICON}</button>`).join('')}</div><div class="lbl">地圖機關 <small>站在地圖上，付錢就會動</small></div><div class="list">${Object.keys(NM.PROPS).map(k => `<button class="item f-prop" data-act="pinfo" data-v="${k}">${propRow(k)}${NM.PLAYICON}</button>`).join('')}</div>`;
    const top = this.scr === 'codex' && this.cTab === tab ? $('pg').scrollTop : 0; this.cTab = tab; this.page('圖鑑', `<div class="tabs" role="tablist">${t}</div>${b}`, { name: 'codex' }); $('pg').scrollTop = top;
  }
  foeInfo(t) { const D = FOES[t], lv = v => '●'.repeat(v) + '○'.repeat(5 - v), hp = D.boss ? 5 : D.hp < 70 ? 1 : D.hp < 170 ? 2 : D.hp < 260 ? 3 : 4, sp = D.spd < .65 ? 1 : D.spd < .9 ? 2 : D.spd < 1.1 ? 3 : D.spd < 1.4 ? 4 : 5; this.modal(`<div style="display:grid;justify-items:center">${art('foe:' + t + ':0', D.boss ? 170 : 130)}</div><h2>${D.name}</h2>${D.title ? `<p class="sub">${D.title}</p>` : ''}<p style="margin-top:8px">${ln(D.desc)}</p><div class="note" style="margin-top:12px">${NM.tastes(D).replace(/　/g, '<br>')}<br>食量 ${lv(hp)}<br>速度 ${lv(sp)}<br>沒餵飽會偷走 ${D.cost} 份供品${D.boss ? '，再從入口走一次' : ''}</div>${D.boss ? '<div class="note" style="margin-top:8px"><b>嗝滿了，牠會停住 3 秒多</b><br>讓牠變慢、凍住牠、打暈牠，嗝就會變多。</div>' : ''}${D.lore ? `<p class="sub" style="margin-top:9px">${D.lore}</p>` : ''}<div class="stack"><button class="btn paper sm wide" data-act="close">關閉</button></div>`); }

  /* ───────── 攤位說明 ───────── */
  stallInfo(t, back) {
    const s = STALLS[t], w = Math.min(430, this.root.clientWidth - 24) - 38 - 5, who = k => s.fl ? NM.FOE_ORDER.filter(f => FOES[f][k] === s.fl && (S.d.seen[f] || S.d.known[f] || S.d.all)) : [], love = who('love'), hate = who('hate'), row = (n, L) => L.length ? `<div class="row2"><span>${n}</span>${L.map(f => `<i>${art('foe:' + f, 34)}${FOES[f].name}</i>`).join('')}</div>` : '';
    const mix = s.fl ? Object.entries(NM.REACTIONS).filter(([k]) => k.split('+').includes(s.fl)).map(([k, r]) => { const o = k.split('+').find(x => x !== s.fl); return `<div class="row2">${fl(s.fl, 22)}${fl(o, 22)}<span>加${FL[o].name}的：<b>${r.fx}</b></span></div>`; }).join('') : ''; this.onClose = back || null;
    this.modal(`<div class="show">${NM.demo(t, w, 158)}</div><h2 style="margin-top:9px">${s.name}</h2><p class="tagline">${NM.chip(s.fl)} ${NM.roleChip(t)}</p><p class="how">${s.how}</p><p class="use">${s.use}</p><div class="gs f-${s.fl || 'none'}">${NM.gauge(t)}</div>${love.length || hate.length ? `<div class="note" style="margin-top:10px">${row('誰愛吃：', love)}${row('誰討厭：', hate)}</div>` : ''}${mix ? `<div class="note" style="margin-top:8px"><b>同一隻再吃到別的口味</b>${mix}</div>` : ''}<div class="note" style="margin-top:8px"><b>升到 4 級，二選一</b>${s.spec.map(o => `<div class="sp2"><b>${o.name}</b>：${o.desc}</div>`).join('')}</div><div class="stack stick"><button class="btn wide" data-act="close">知道了</button></div>`);
  }

  /* ───────── 道具、地圖機關的說明 ───────── */
  itemInfo(id, back) {
    const I = NM.ITEMS[id], w = Math.min(430, this.root.clientWidth - 24) - 43; this.onClose = back || null;
    this.modal(`${NM.DEMOX[id] ? `<div class="show">${NM.demo(id, w, 158)}</div>` : `<div style="display:grid;justify-items:center">${art('icon:' + id, 120)}</div>`}<h2 style="margin-top:9px">${I.name}</h2><p class="tagline f-item">${tagOf(I.role)}</p><p class="how">${ln(I.how)}</p><p class="use">${I.use}</p><div class="got f-item" style="margin-top:12px">${art('icon:' + id, 38)}${own(id)}<button class="btn sm ${S.d.tokens >= I.price ? 'jade' : 'paper'}" data-act="bitem" data-v="${id}" aria-label="買 1 個${I.name}，${I.price} 枚代幣">買 1 個 ${art('icon:token', 20)}${I.price}</button></div><p class="sub" style="font-size:14px">你有 <b data-tok>${S.d.tokens}</b> 枚代幣。過關就能拿代幣。</p><div class="stack stick"><button class="btn wide" data-act="close">知道了</button></div>`);
  }
  propInfo(k, back) {
    const D = NM.PROPS[k], w = Math.min(430, this.root.clientWidth - 24) - 43; this.onClose = back || null;
    this.modal(`<div class="show">${NM.demo(k, w, 158)}</div><h2 style="margin-top:9px">${D.name}</h2><p class="tagline f-prop">${tagOf('地圖機關')} ${price('coin', D.cost)}</p><p class="how">${ln(D.how)}</p><p class="use">${D.use}</p><div class="note" style="margin-top:12px">玩的時候，<b>${D.tap}</b>，再按「${D.ask}」。<br>${D.cd ? `用完要休息 ${D.cd} 秒，才能再用一次。` : '付一次就好，這一關都不用再付。'}</div><div class="stack stick"><button class="btn wide" data-act="close">知道了</button></div>`);
  }
  /* 買道具：直接改畫面上的數字，不重畫整頁，捲動的位置和開著的視窗都留著 */
  buyItem(id) {
    const d = S.d, I = NM.ITEMS[id]; if (d.tokens < I.price) { this.snd.play('no'); return this.toast(`還差 ${I.price - d.tokens} 枚代幣。過關就能拿代幣`); } if (d.bag[id] >= 99) return this.toast('最多放 99 個');
    d.tokens -= I.price; d.bag[id] = (d.bag[id] | 0) + 1; S.put(); this.snd.play('coin'); log('buy', { k: id, p: I.price }); this.toast(`買到${I.name}了，現在有 ${d.bag[id]} 個`, 1);
    for (const e of this.root.querySelectorAll(`[data-own="${id}"]`)) e.textContent = `有\u00a0${d.bag[id]}\u00a0個`; for (const e of this.root.querySelectorAll('[data-tok]')) e.textContent = d.tokens; for (const e of this.root.querySelectorAll('[data-act=bitem]')) { const ok = d.tokens >= NM.ITEMS[e.dataset.v].price; e.classList.toggle('jade', ok); e.classList.toggle('paper', !ok); }
  }

  /* 岔路怎麼走：第一次進到有岔路的地圖時自動出現，之後可以從玩法說明再看 */
  forkInfo(n, back) {
    S.d.tut.fork = 1; S.soon(); const w = Math.min(430, this.root.clientWidth - 24) - 43, h = Math.max(150, Math.min(236, this.root.clientHeight * .33)) | 0; this.onClose = back || null;
    this.modal(`<div class="show">${NM.demo('fork', w, h)}${NM.HANDSVG('fing')}</div><h2 style="margin-top:9px">有${n > 2 ? '三' : '兩'}條路，妖怪走哪條？</h2><ul class="ways"><li>平常都走<b>近的那條</b>。</li><li>暗掉的路，現在沒有妖怪走。</li><li>在遠路旁邊擺<b>牠愛吃的</b>，牠就會改走遠路。</li><li>走遠路比較久，<b>可以多餵牠好幾口</b>。</li><li>路口的<b>頭像</b>，就是會走那邊的妖怪。</li></ul><p class="sub">小餓鬼什麼都吃，只有叫賣攤能讓牠改路。</p><div class="stack stick"><button class="btn wide" data-act="close">知道了</button></div>`);
  }

  /* ───────── 開場教學：五頁，每頁一個會動的畫面 ───────── */
  guide(then) { this.gthen = then || null; this.gp = 0; this.gst = 'boba'; this.guideDraw(); }
  guideDraw() {
    const W = Math.min(460, this.root.clientWidth - 24) - 35, H = this.root.clientHeight, G = GUIDE[this.gp], h = (Math.max(120, Math.min(200, H * .27)) | 0) + (this.wide && this.gp !== 1 ? 76 : 0), last = this.gp === GUIDE.length - 1, x = this.onClose; this.onClose = null;
    const v = this.modal(`<div class="gtop"><span>${this.gp + 1}／${GUIDE.length}</span><button class="btn paper sm" data-act="gskip">${this.gthen ? '跳過' : '關閉'}</button></div><div class="show" id="gshow">${G.show(this, W, h)}</div><h2>${G.t}</h2><div class="gtx">${G.b(this)}</div><div class="gbot"><button class="btn paper" data-act="gprev"${this.gp ? '' : ' style="visibility:hidden"'} aria-label="上一頁">${BACK}</button><span class="dots" aria-hidden="true">${GUIDE.map((_, i) => `<i${i === this.gp ? ' class="on"' : ''}></i>`).join('')}</span><button class="btn" data-act="gnext">${last ? this.gthen ? '開始玩' : '知道了' : '下一頁'}</button></div>`, { sticky: true }); this.onClose = x; v.classList.add('guide');
    const nx = v.querySelector('[data-act=gnext]'); nx.focus({ preventScroll: true }); clearInterval(this.gtm); if (G.auto) this.gtm = setInterval(() => { if (!v.isConnected) return clearInterval(this.gtm); const L = GSTALL; this.guideStall(L[(L.indexOf(this.gst) + 1) % L.length]); }, 5200);
    let sx = null; v.addEventListener('pointerdown', e => { sx = e.target.closest('button') ? null : [e.clientX, e.clientY]; }); v.addEventListener('pointerup', e => { if (!sx) return; const dx = e.clientX - sx[0], dy = e.clientY - sx[1]; sx = null; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.6) this.turn(dx < 0 ? 1 : -1); });
  }
  turn(n) { const p = this.gp + n; if (p < 0) return; if (p >= GUIDE.length) return this.guideEnd(); this.gp = p; this.snd.play('card'); this.guideDraw(); }
  guideStall(t, hand) { this.gst = t; if (hand) clearInterval(this.gtm); const v = this.veil, c = v && v.querySelector('#gshow canvas'); if (!c) return; c.dataset.demo = t; this.demos = this.demos.filter(d => d.cv !== c); this.play(v.querySelector('#gshow')); v.querySelectorAll('[data-act=gtab]').forEach(b => b.setAttribute('aria-selected', b.dataset.v === t)); v.querySelector('#ghow').innerHTML = GHOW(t); }
  guideEnd(skip) { clearInterval(this.gtm); if (!S.d.tut.guide) log('guide', { pg: this.gp + 1, skip: skip ? 1 : 0 }); S.d.tut.guide = 1; S.soon(); this.close(); const f = this.gthen; this.gthen = undefined; if (S.far) { this.snd.play('back'); this.home(); } else if (f && !(skip && this.scr === 'home')) { this.snd.play('tap'); f(); } else this.snd.play('back'); }

  /* ───────── 玩法說明 ───────── */
  help() { S.d.tut.help = 1; S.soon(); this.helpUp = null; this.page('玩法說明', `<button class="btn wide" data-act="guide">${NM.PLAYICON}看圖解教學</button>${this.helpBody()}`, { name: 'help' }); }
  /* 玩到一半從暫停選單打開；關掉後回到原本的選單 */
  helpBox(back) { this.helpUp = back; this.onClose = () => { this.helpUp = null; back(); }; this.modal(`<h2>玩法說明</h2>${this.helpBody()}<div class="stack stick"><button class="btn wide" data-act="close">回到暫停選單</button></div>`, { lg: true }); }
  helpBody() {
    const it = (a, h, x) => `<div class="item">${a}<div class="tx"><b>${h}</b><br>${ln(x)}</div></div>`, mine = S.stalls();
    return `<details class="note" style="margin:10px 0"><summary style="font-weight:900;cursor:pointer;line-height:42px">新玩法 · 攔客、破冰和拆盾</summary>
    <p>椅仔姑不能互相補盾。腳下的粉紅條越短，剩下的盾就越少。金魅會解除冰凍和減速，先餵她甜的。</p>
    <p>叫賣攤每 8 秒派出五色鳥，升滿可同時攔住 3 隻地面小怪。香腸連續擲到相同點數，至少有 2 倍威力。賭王另外算。</p>
    <p>溫泉蛋能炸暈小怪。用剉冰配甜食凍住後，其他口味第一次直接命中多 25% 威力。大雞排連續推同一隻，推退距離會縮短。</p></details><div class="lbl">怎麼玩</div><div class="list">${it('<b class="num">1</b>', '擺攤位', '先點攤位，再點格子。也可以按住攤位，直接拖過去。')}${it('<b class="num">2</b>', '按「開始」', '妖怪會沿著路走向供桌，攤位會自動餵牠們。')}${it('<b class="num">3</b>', '餵飽就賺錢', '頭上的條滿了就是飽了，牠會付錢離開。拿錢擺更多攤位，或是升級。')}</div>
      <div class="lbl">怎麼算輸贏</div><div class="list">${it(art('icon:star', 46), '贏', '每一波都擋下來就過關。供品剩越多，星星越多。')}${it(art('icon:peach', 46), '輸', '沒餵飽的妖怪走到供桌，會偷走供品。左上角的供品變成 0 就輸了。')}</div>
      <div class="lbl">攤位</div><div class="list">${it(art('stall:boba:3', 46, 56), '升級', '點一下擺好的攤位，再按「升級」。升到 4 級的時候，可以二選一。')}${it(art('stall:boba:2', 46, 56), '搬家', '按住擺好的攤位，拖到別格。')}${it(`<span class="quad">${art('stall:boba:1', 23, 28)}${art('stall:boba:1', 23, 28)}</span>`, '合併', '把兩台一模一樣的疊在一起，直接升一級。')}</div>
      <div class="lbl">口味</div><div class="list">${it(`<span class="quad">${['sweet', 'salty', 'spicy', 'icy'].map(f => fl(f, 23)).join('')}</span>`, '頭上的圖，是牠愛吃的口味', '給愛吃的，威力多一半，錢也多拿一點。給討厭的，威力只剩六成。')}${it(`<span class="quad">${fl('sweet', 30)}${fl('icy', 30)}</span>`, '同一隻吃到兩種口味', '會多一個效果。例如甜加冰，會把牠凍住。全部的組合在首頁的「圖鑑」。')}</div>
      <div class="lbl">有兩條路的地圖</div><div class="list"><button class="item" data-act="fork">${art('foe:mky', 46)}<span class="tx"><b>妖怪平常只走近的那條</b><br>暗掉的路，沒有妖怪走。<br>在遠路旁邊擺牠愛吃的，牠就會改走遠路，可以多餵好幾口。</span>${NM.PLAYICON}</button></div>
      <div class="lbl">快擋不住的時候</div><div class="list">${it(art('bust:ama', 46), '英雄', '點一下路，英雄就會走過去餵妖怪。頭像亮的時候點它，會放絕招。')}${it(art('icon:crack', 46), NM.TOOLS.crack.name, NM.TOOLS.crack.how)}${it(art('icon:extra', 46), NM.TOOLS.extra.name, NM.TOOLS.extra.how)}</div>
      <div class="lbl">頭目</div><div class="list">${it(art('foe:tig', 46), '頭目有兩條', '「飽」滿了，牠就會離開。「嗝」滿了，牠會停住 3 秒多。')}${it(art('food:ice', 46), '怎麼讓牠打嗝', '讓牠變慢、凍住牠、打暈牠，嗝就會變多。同時餵兩種口味也可以。')}${it(art('icon:peach', 46), '走到供桌', '頭目會偷走 5 或 6 份供品，再從入口走一次。')}</div>
      <div class="lbl">道具 <small>一關最多用 ${NM.BAG} 個，點一下看示範</small></div>${S.items() ? '' : '<div class="note" style="margin-bottom:9px">過了 1-2，就能在關卡裡用。</div>'}<div class="list">${NM.ITEM_ORDER.map(id => `<button class="item f-item" data-act="iinfo" data-v="${id}">${itemRow(id)}${NM.PLAYICON}</button>`).join('')}</div>
      <div class="lbl">地圖機關 <small>點它付錢，就會動</small></div><div class="list">${Object.keys(NM.PROPS).map(k => `<button class="item f-prop" data-act="pinfo" data-v="${k}">${propRow(k)}${NM.PLAYICON}</button>`).join('')}</div>
      <div class="lbl">每種攤位的效果 <small>點一下看示範</small></div><div class="list">${NM.STALL_ORDER.map(k => { const s = STALLS[k]; return mine.includes(k) ? `<button class="item f-${s.fl || 'none'}" data-act="sinfo" data-v="${k}">${art('food:' + k, 46)}<span class="tx"><b>${s.name}</b> ${NM.chip(s.fl)} ${NM.roleChip(k)}<br>${s.how}<br><span class="use">${s.use}</span></span>${NM.PLAYICON}</button>` : `<div class="item lock">${art('food:' + k, 46, 46, 'dim')}<div class="tx"><b>${s.name}</b><br>${STAGES.find(q => q.unlock.includes(k)).id} 開放</div></div>`; }).join('')}</div>
      <div class="lbl">小技巧</div><div class="note">・擺在轉彎的地方，餵得到最多路。<br>・四種口味，至少帶兩種。<br>・按「提早開始」，會多拿錢。<br>・過關拿到的星星，可以在首頁的「強化」換永久加成。<br>・點路上的妖怪，可以看牠愛吃什麼。</div>`;
  }

  /* ───────── 商店（示範，沒有真的付款）───────── */
  shop(tab) {
    const d = S.d; let b; const t = [['item', '道具'], ['skin', '棚子花色'], ['pass', '通行證']].map(([k, n]) => `<button role="tab" aria-selected="${k === tab}" data-act="shop" data-v="${k}">${n}</button>`).join('');
    if (tab === 'item') { if (!d.tut.shop) { d.tut.shop = 1; S.soon(); } b = `<div class="note">代幣靠過關賺，不用花真的錢。<br>一關最多用 ${NM.BAG} 個。今日特餐不能用。${S.items() ? '' : '<br>過了 1-2，就能在關卡裡用。'}</div><div class="list" style="margin-top:10px">${NM.ITEM_ORDER.map(id => { const c = NM.ITEMS[id].price; return `<div class="item f-item">${itemRow(id, `<span class="buyrow">${own(id)}<button class="btn paper sm" data-act="iinfo" data-v="${id}" aria-label="看${NM.ITEMS[id].name}的示範">${NM.PLAYICON}示範</button><button class="btn sm ${d.tokens >= c ? 'jade' : 'paper'}" data-act="bitem" data-v="${id}" aria-label="買 1 個${NM.ITEMS[id].name}，${c} 枚代幣">${art('icon:token', 20)}${c}</button></span>`)}</div>`; }).join('')}</div>`; }
    else if (tab === 'skin') b = `<div class="note">花色只換外觀，不會變強。代幣靠過關賺。</div><div class="list" style="margin-top:10px">${Object.entries(NM.SKINS).map(([k, s]) => { const own = d.skins.includes(k), on = d.skin === k; return `<div class="item">${art(`stall:cutlet:3::${k}`, 78, 96)}<div class="tx"><b>${s.name}</b><br>${NM.cl(s.desc)}</div>${on ? '<span class="tag j">使用中</span>' : `<button class="btn sm ${own ? 'jade' : 'paper'}" data-act="skin" data-v="${k}">${own ? '換上' : s.seasonal ? k === 'spark27' ? '夜市挑戰' : k === 'lantern27' ? '元宵燈會' : '春節活動' : s.price < 0 ? '通行證' : `${art('icon:token', 20)}${s.price}`}</button>`}</div>`; }).join('')}</div>`;
    else {
      const L = S.passLv(), nx = S.passNext(), past = Math.max(0, (d.pro ? Math.min(d.got.free, d.got.pro) : d.got.free) - 1), rw = r => typeof r === 'number' ? `${art('icon:token', 26)}${r}` : NM.ITEMS[r] ? `${art('icon:' + r, 34)}${NM.ITEMS[r].name}` : `${art(`stall:boba:1::${r}`, 32, 40)}${NM.SKINS[r].name}`, cell = (r, got, ok) => r === undefined ? '<div class="rw none"></div>' : `<div class="rw ${got ? 'done' : ok ? 'can' : ''}">${got ? '已領' : rw(r)}</div>`;
      b = `<div class="note">餵飽妖怪就會升級。每一級都有獎勵：代幣、道具或花色。</div><div class="item" style="margin-top:10px"><div class="tx"><b>第 ${L} 級</b>，共 ${NM.PASS.tiers.length} 級<br>${nx ? `再餵飽 ${nx.left} 隻，升到第 ${L + 1} 級` : '已經滿級了'}<i class="meter" style="margin-top:5px"><u style="width:${nx ? nx.part * 100 : 100}%"></u></i></div>${S.passReady() ? '<button class="btn sm sun" data-act="claim">全部領取</button>' : ''}</div><div class="item" style="margin-top:10px;background:${d.pro ? '#cfe6d6' : '#ffe08a'}">${art('stall:boba:1::gold', 56, 70)}<div class="tx"><b>鬼月通行證</b>（設計定價 NT$150）<br>${d.pro ? '已開通示範版。' : '這是設計示範，按下去不會收錢。'}</div><button class="btn sm ${d.pro ? 'paper' : ''}" data-act="pro">${d.pro ? '關掉' : '試開通'}</button></div><div class="list" style="margin-top:14px"><div class="tier"><b></b><b style="text-align:center">免費</b><b style="text-align:center">通行證</b></div>${past ? `<div class="note">第 1 級${past > 1 ? `到第 ${past} 級` : ''}已經領完。</div>` : ''}${NM.PASS.tiers.map((r, i) => i < past ? '' : `<div class="tier"><b>${i + 1}</b>${cell(r.free, i < d.got.free, i < L)}${cell(r.pro, d.pro && i < d.got.pro, d.pro && i < L)}</div>`).join('')}</div>`;
    } const top = this.scr === 'shop' && this.sTab === tab ? $('pg').scrollTop : 0; this.sTab = tab; this.page('商店', `<div class="tabs" role="tablist">${t}</div>${b}`, { name: 'shop', right: this.purse() }); $('pg').scrollTop = top;
  }
  buySkin(k) { const d = S.d, s = NM.SKINS[k]; if (!d.skins.includes(k)) { if (s.seasonal) return this.festival(Object.keys(NM.FESTIVALS).find(id=>NM.FESTIVALS[id].skin===k)); if (s.price < 0) return this.act('shop', 'pass'); if (d.tokens < s.price) { this.snd.play('no'); return this.toast(`還差 ${s.price - d.tokens} 枚代幣`); } d.tokens -= s.price; d.skins.push(k); log('buy', { k, p: s.price }); this.snd.play('spec'); this.toast(`買到${s.name}了！`, 1); } else this.snd.play('tap'); d.skin = k; S.put(); this.shop('skin'); }
  claim() { const r = S.claim(); log('pass', { lv: S.passLv() }); this.snd.play('jackpot'); this.shop('pass'); this.toast([r.tokens ? `拿到 ${r.tokens} 枚代幣` : '', ...r.items.filter((k, i, a) => a.indexOf(k) === i).map(k => { const n = r.items.filter(q => q === k).length; return NM.ITEMS[k].name + (n > 1 ? ` ×${n}` : ''); }), ...r.skins.map(k => NM.SKINS[k].name)].filter(Boolean).join('、'), 1); }

  /* ───────── 設定 ───────── */
  settings() {
    const s = S.d.set, sw = (v, n, on, act = 'sw') => `<div class="row"><span>${n}</span><button class="sw" role="switch" aria-label="${n}" aria-checked="${on}" data-act="${act}" data-v="${v}"></button></div>`;
    const p = this.page('設定', `<div class="item"><div class="tx set">${this.vols()}${sw('fx', '畫面特效', s.fx)}${sw('auto', '自動開始下一波', s.auto)}</div></div><div class="lbl">試玩用</div><div class="item"><div class="tx set">${sw('all', '解鎖全部關卡、攤位、英雄', S.d.all, 'all')}</div></div>${NM.Stat.can ? `<div class="lbl">匿名統計</div><div class="item"><div class="tx set">${sw('stat', '幫忙調整難度', NM.Stat.on, 'stat')}</div></div><div class="note">記錄你玩到哪一關、有沒有過關、買了什麼花色和道具，還有用哪種手機和瀏覽器。用一組隨機編號記，不記名字、電話、位置。<br>關掉以後就不再記錄。</div>` : ''}<div class="lbl">存檔</div><div class="note">${S.cloud ? '進度存在你的 Claude 帳號裡，換裝置也能接著玩。只有你自己讀得到。' : S.ok ? '進度存在這個瀏覽器裡。<br>用無痕模式，或換別的瀏覽器開，就看不到這份進度。' : '目前沒辦法存檔，關掉就會消失。'}</div><button class="btn paper sm wide" style="margin-top:10px" data-act="wipe">清空進度</button><div class="lbl">關於</div><div class="note">《吃飽再走》遊戲原型。圖片先用程式畫好，再用 AI 加工。音樂和音效是程式即時演奏的。商店、通行證、廣告按鈕是設計示範，不會收錢，也不會播廣告。<br><br>字型：jf open 粉圓（Huninn），© 2025 The Huninn Project Authors，以 SIL Open Font License 1.1 授權，這裡用的是只留下必要字元的子集。</div>`, { name: 'settings' }); this.bindVols(p);
  }
  wipe() { this.modal('<h2>清空進度？</h2><p class="sub">星星、代幣、道具、花色、圖鑑都會消失，沒辦法復原。</p><div class="stack"><button class="btn wide" data-act="wipe!">清空</button><button class="btn paper sm wide" data-act="close">不要</button></div>'); }
}
NM.App = App;
})(typeof window !== 'undefined' ? window : globalThis);
