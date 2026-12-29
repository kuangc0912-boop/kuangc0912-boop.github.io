/* 吃飽再走 — 音效與音樂
 * 全部即時合成，沒有任何音檔。必須在玩家第一次點擊之後才會出聲（瀏覽器規定）。
 */
(function (root) {
'use strict';
const NM = root.NM, hz = m => 440 * Math.pow(2, (m - 69) / 12);
/* 總音量：離線渲染量過，配樂約 −22 dB、混戰約 −15 dB，不會爆音；濾掉低音（手機小喇叭）之後也差不多 */
const MUS = 4.4, SFX = 2.3;

/* 原創五聲音階小調，8 小節，每小節 8 個八分音符；0 = 休止 */
const TUNE = [
  [76, 79, 81, 79, 76, 0, 74, 0], [72, 74, 76, 0, 69, 0, 0, 72], [69, 72, 74, 72, 69, 0, 72, 0], [74, 0, 76, 74, 67, 0, 0, 0],
  [76, 76, 79, 81, 84, 0, 81, 0], [79, 81, 79, 76, 74, 0, 76, 0], [72, 74, 76, 74, 72, 69, 0, 0], [67, 69, 72, 74, 72, 0, 0, 0],
];
const TUNE2 = [
  [72, 0, 76, 0, 79, 0, 76, 74], [76, 0, 0, 0, 72, 0, 69, 0], [69, 0, 72, 0, 77, 0, 76, 72], [74, 0, 0, 0, 71, 0, 67, 0],
  [72, 0, 76, 0, 79, 0, 84, 0], [81, 0, 79, 0, 76, 0, 74, 0], [77, 76, 74, 72, 69, 0, 72, 0], [74, 0, 71, 0, 72, 0, 0, 0],
];
const CHORD = [[48, 64, 67], [45, 60, 64], [41, 57, 60], [43, 59, 62], [48, 64, 67], [45, 60, 64], [41, 57, 60], [43, 59, 62]];

/* 手機瀏覽器只在「手指放開、點擊、按鍵」的當下准許網頁出聲；「按下」不算，在那時候開聲音會一直是靜音 */
const GESTURES = ['pointerup', 'touchend', 'mousedown', 'click', 'keydown'];
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

class Sound {
  constructor() { this.ctx = null; this.music = .5; this.sfx = .8; this.mute = false; this.last = {}; this.mode = 'menu'; this.key = 0; this.step = 0; this.next = 0; this.intense = 0; this.cued = ''; this.seen = null; }
  /* 掛在整個頁面上：每次真的點擊都確認聲音還開著（接電話、切走再回來，系統都可能把它關掉） */
  listen() {
    for (const n of GESTURES) document.addEventListener(n, () => this.unlock(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { const c = this.ctx; this.seen = null; if (document.hidden) { if (this.hush) this.hush.pause(); if (c) c.suspend().catch(() => {}); } else if (c && !this.mute) { c.resume().catch(() => {}); this.next = c.currentTime + .1; } });
  }
  unlock() {
    if (this.mute || document.hidden) return; this.route(); let c = this.ctx; const now = performance.now();
    /* iPhone 偶爾會說「正在播」但時間其實停住了，這時候整組重開 */
    if (c && c.state === 'running') { const s = this.seen; if (s && now - s.now > 1500 && c.currentTime === s.at) { this.drop(); c = null; } else { this.seen = { now, at: c.currentTime }; return; } }
    if (!c) { this.make(); c = this.ctx; } if (c && c.state !== 'running') c.resume().catch(() => {});
  }
  /* iPhone 側邊的靜音鍵會連網頁音樂一起關掉；標明這一頁在「播放影音」，就跟看影片一樣照常出聲。舊系統沒有這個設定，改放一段無聲音檔達到同樣效果 */
  route() {
    const s = typeof navigator !== 'undefined' && navigator.audioSession; if (s) { try { if (s.type !== 'playback') s.type = 'playback'; } catch (e) {} return; } if (!IOS) return;
    try { if (!this.hush) { const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, q) => [...q].forEach((ch, i) => { b[o + i] = ch.charCodeAt(0); }); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44); const a = this.hush = document.createElement('audio'); a.loop = true; a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny'); a.disableRemotePlayback = true; a.src = 'data:audio/wav;base64,' + btoa(String.fromCharCode(...b)); } if (this.hush.paused) { const q = this.hush.play(); if (q) q.catch(() => {}); } } catch (e) {}
  }
  make() {
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC(), lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .12; const end = c.createGain(); end.gain.value = .72; lim.connect(end); end.connect(c.destination);
      this.out = c.createGain(); this.out.gain.value = this.sfx * SFX; this.out.connect(lim); this.mus = c.createGain(); this.mus.gain.value = this.music * MUS; this.mus.connect(lim);
      const n = c.sampleRate, b = this.nz = c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.next = c.currentTime + .1; clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 90);
    } catch (e) { this.ctx = null; }
  }
  drop() { const c = this.ctx; clearInterval(this.timer); this.ctx = this.seen = null; try { if (c) c.close().catch(() => {}); } catch (e) {} }
  /* 靜音時把整組聲音停掉，也把 iPhone 的播放權還給別的 App */
  setMute(v) { this.mute = v; const c = this.ctx; if (!v) return this.unlock(); if (this.hush) this.hush.pause(); if (c) c.suspend().catch(() => {}); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {} }
  /* 第一下點擊時聲音還在開機，先記著，一開好就播 */
  cue(name) { const c = this.ctx; if (c && c.state === 'running') this.play(name); else this.cued = name; }
  volume(music, sfx) { this.music = music; this.sfx = sfx; if (this.ctx) { this.mus.gain.setTargetAtTime(music * MUS, this.ctx.currentTime, .05); this.out.gain.setTargetAtTime(sfx * SFX, this.ctx.currentTime, .05); } }
  scene(mode, key = 0) { this.mode = mode; this.key = key; }

  tone(f, dur, o = {}) {
    const c = this.ctx, t = (o.at || 0) + (o.abs || c.currentTime), s = c.createOscillator(), g = c.createGain(); s.type = o.type || 'triangle'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || dur));
    const v = o.v ?? .2; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); let last = s;
    if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; s.connect(q); last = q; } last.connect(g); g.connect(o.bus || this.out); s.start(t); s.stop(t + dur + .03);
  }
  noise(dur, o = {}) {
    const c = this.ctx, t = (o.at || 0) + (o.abs || c.currentTime), s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nz; s.loop = true; q.type = o.type || 'bandpass'; q.frequency.setValueAtTime(o.f || 1200, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + dur); q.Q.value = o.q || 1;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime((o.v ?? .2) * (o.bus ? 1.4 : 2.6), t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(q); q.connect(g); g.connect(o.bus || this.out); s.start(t, Math.random() * .8); s.stop(t + dur + .03);
  }
  ok(k, gap) { const t = this.ctx.currentTime; if (t - (this.last[k] ?? -9) < gap) return false; this.last[k] = t; return true; }

  play(name, a = 0) {
    if (!this.ctx || this.sfx <= 0 || this.ctx.state !== 'running') return;
    const T = (m, d, o) => this.tone(hz(m), d, o), N = (d, o) => this.noise(d, o);
    switch (name) {
      case 'tap': T(84, .07, { v: .2, type: 'square', lp: 2600 }); break;
      case 'back': T(76, .09, { v: .22 }); break;
      case 'no': T(55, .12, { v: .16, type: 'square', lp: 900 }); T(52, .16, { v: .16, type: 'square', lp: 900, at: .08 }); break;
      case 'build': N(.09, { f: 900, v: .35 }); T(48, .12, { v: .35, to: hz(40) }); T(79, .16, { v: .14, at: .09 }); T(84, .2, { v: .14, at: .15 }); break;
      case 'upgrade': [72, 76, 79, 84].forEach((m, i) => T(m, .16, { v: .16, at: i * .055 })); break;
      case 'spec': [67, 72, 76, 79, 84, 88].forEach((m, i) => T(m, .3, { v: .16, at: i * .07 })); N(.5, { f: 6000, v: .05, at: .3 }); break;
      case 'merge': [76, 81, 88].forEach((m, i) => T(m, .2, { v: .18, at: i * .05, type: 'square', lp: 3200 })); N(.2, { f: 5000, v: .08 }); break;
      case 'move': N(.22, { f: 380, to: 700, v: .22, q: 2 }); T(60, .08, { v: .12, at: .18 }); break;
      case 'coin': if (this.ok('coin', .045)) { T(88, .05, { v: .09, type: 'square', lp: 5000 }); T(93, .12, { v: .09, type: 'square', lp: 5000, at: .045 }); } break;
      case 'munch': if (this.ok('munch', .055)) N(.045, { f: 700 + Math.random() * 700, v: .4, q: 2 }); break;
      case 'fed': if (this.ok('fed', .05)) { const m = 60 + Math.min(24, a * 1.2 | 0); T(m, .17, { v: .34, to: hz(m + 7), slide: .07 }); } break;
      case 'burp': if (this.ok('burp', .5)) { this.tone(105, .34, { v: .2, type: 'sawtooth', lp: 620, to: 66 }); this.tone(118, .3, { v: .09, type: 'square', lp: 500, to: 72, at: .02 }); } break;
      case 'react': if (this.ok('react', .1)) { [72, 79].forEach((m, i) => T(m + a, .16, { v: .13, at: i * .04, type: 'square', lp: 2400 })); N(.1, { f: 2600, v: .1 }); } break;
      case 'secret': if (this.ok('secret', .25)) [76, 81, 84, 88].forEach((m, i) => T(m, .2, { v: .14, at: i * .045, type: 'square', lp: 3400 })); break;
      case 'freeze': if (this.ok('frz', .12)) { T(96, .22, { v: .07 }); T(103, .28, { v: .06, at: .04 }); N(.16, { f: 7000, v: .06 }); } break;
      case 'splash': if (this.ok('spl', .07)) N(.18, { f: 900, to: 300, v: .46 }); break;
      case 'boom': if (this.ok('boom', .08)) { N(.3, { f: 500, to: 90, v: .4, type: 'lowpass' }); T(40, .25, { v: .3, to: hz(26) }); } break;
      case 'bang': N(.1, { f: 2600, v: .42, q: .6 }); N(.2, { f: 320, to: 90, v: .35, type: 'lowpass' }); break;
      case 'fuse': N(.5, { f: 6500, v: .08, q: .5 }); break;
      case 'shoot': if (this.ok('sh' + a, .06)) { if (a === 'cutlet') N(.16, { f: 500, to: 1100, v: .2, q: 2.4 }); else if (a === 'tanghulu') { N(.12, { f: 3600, to: 1400, v: .18, q: 2 }); } else if (a === 'hotpot') N(.16, { f: 420, to: 800, v: .24, q: 2 }); else if (a === 'soda') T(91, .05, { v: .12 }); else T(74 + Math.random() * 3, .04, { v: .08, type: 'square', lp: 1800 }); } break;
      case 'dice': T(79, .06, { v: .1, type: 'square', lp: 3000 }); T(86, .14, { v: .12, type: 'square', lp: 3000, at: .06 }); break;
      case 'jackpot': [72, 76, 79, 84, 88, 91].forEach((m, i) => T(m, .22, { v: .16, at: i * .06, type: 'square', lp: 4200 })); break;
      case 'guard': if (this.ok('grd', .05)) N(.06, { f: 3200, v: .24, q: 2.4 }); break;
      case 'wave': this.gong(62); break;
      case 'boss': this.gong(50); this.tone(58, 1.3, { v: .34, type: 'sawtooth', lp: 260, to: 40, a: .08 }); break;
      case 'roar': this.tone(120, .7, { v: .34, type: 'sawtooth', lp: 700, to: 52, a: .04 }); N(.6, { f: 500, to: 160, v: .26, type: 'lowpass' }); break;
      case 'leak': T(64, .16, { v: .2, type: 'square', lp: 1200 }); T(57, .3, { v: .22, type: 'square', lp: 1000, at: .13 }); break;
      case 'skill': [67, 71, 74, 79].forEach((m, i) => T(m, .3, { v: .16, at: i * .035 })); N(.35, { f: 1500, to: 5000, v: .09 }); break;
      case 'extra': [79, 83, 86].forEach((m, i) => T(m, .16, { v: .14, at: i * .05 })); break;
      case 'claw': for (let i = 0; i < 7; i++) T(66 + (i % 2) * 3, .05, { v: .07, type: 'square', lp: 2000, at: i * .09 }); break;
      case 'prize': [79, 84, 88].concat(a > 1 ? [91, 96] : []).forEach((m, i) => T(m, .18, { v: .15, at: i * .07, type: 'square', lp: 3800 })); break;
      case 'card': N(.12, { f: 2400, to: 900, v: .12 }); T(81, .2, { v: .12, at: .05 }); break;
      case 'clear': [72, 76, 79].forEach((m, i) => T(m, .22, { v: .13, at: i * .08 })); break;
      case 'star': T(84 + a * 4, .3, { v: .18 }); T(91 + a * 4, .4, { v: .12, at: .06 }); break;
      case 'hic': if (this.ok('hic', .3)) { this.tone(180, .16, { v: .3, type: 'square', lp: 1200, to: 620, slide: .1 }); this.tone(140, .4, { v: .24, type: 'sawtooth', lp: 640, to: 62, at: .16 }); } break;
      case 'whoosh': N(.45, { f: 500, to: 3600, v: .24, q: 1.4 }); [67, 72, 79, 84].forEach((m, i) => T(m, .12, { v: .12, at: i * .06 })); break;
      case 'ding': for (let i = 0; i < 4; i++) { T(91, .16, { v: .13, at: i * .2, type: 'sine' }); T(98, .12, { v: .05, at: i * .2, type: 'sine' }); } break;
      case 'horn': if (this.ok('horn', 1)) { for (const m of [65, 69, 72]) T(m, .5, { v: .1, type: 'square', lp: 1600 }); N(.7, { f: 260, to: 480, v: .26, type: 'lowpass' }); } break;
      case 'beep': for (let i = 0; i < 3; i++) T(88, .08, { v: .13, at: i * .14, type: 'square', lp: 2600 }); break;
      case 'dish': N(.4, { f: 5200, to: 2600, v: .14, q: .8 }); [72, 76, 79, 84].forEach((m, i) => T(m, .22, { v: .14, at: i * .05 })); break;
      case 'poof': N(.22, { f: 1400, to: 400, v: .26 }); break;
      case 'quake': N(.8, { f: 160, to: 60, v: .5, type: 'lowpass' }); T(36, .7, { v: .34, to: hz(24) }); break;
      case 'win': [67, 72, 76, 79, 76, 79, 84].forEach((m, i) => { T(m, .3, { v: .17, at: i * .11, type: 'square', lp: 3000 }); T(m - 12, .3, { v: .13, at: i * .11 }); }); break;
      case 'lose': [67, 64, 60, 55].forEach((m, i) => T(m, .4, { v: .18, at: i * .2 })); break;
    }
  }
  gong(m) { [1, 1.48, 2.1, 2.76].forEach((k, i) => this.tone(hz(m) * k / 2, 1.3 - i * .2, { v: .15 / (i + 1), type: 'sine' })); this.noise(.3, { f: 1800, v: .06 }); }

  /* 引擎事件 → 聲音 */
  on(e, g) {
    if (!this.ctx) return;
    switch (e.t) {
      case 'build': case 'move': case 'merge': this.play(e.t); break;
      case 'upgrade': this.play(e.s.lv === 4 ? 'spec' : 'upgrade'); break; case 'sell': this.play('coin'); break;
      case 'bite': if (!e.quiet) this.play('munch'); break; case 'fire': this.play('shoot', e.s.type); break; case 'guard': this.play('guard'); break;
      case 'react': this.play(e.sk ? 'secret' : 'react', { 'icy+sweet': 4, 'icy+salty': 2, 'icy+spicy': 5, 'salty+spicy': -5, 'salty+sweet': 0, 'spicy+sweet': -2 }[e.key]); if (e.key === 'salty+spicy') this.play('boom'); break;
      case 'freeze': this.play('freeze'); break; case 'splash': this.play(e.big ? 'boom' : 'splash'); break; case 'crack': this.play('fuse'); break; case 'bang': this.play('bang'); break;
      case 'fed': this.play('fed', g.combo); if (e.n) this.play('coin'); if (e.boss || e.type === 'fat') this.play('burp'); break; case 'burp': this.play('burp'); break;
      case 'combo': this.play('star', 1); break; case 'dice': this.play(e.m >= 18 ? 'jackpot' : 'dice'); break; case 'wave': this.play(e.boss ? 'boss' : 'wave'); break;
      case 'roar': case 'charge': case 'devour': this.play('roar'); break; case 'leak': this.play('leak'); break; case 'skill': this.play('skill'); break; case 'extra': this.play('extra'); break;
      case 'hiccup': this.play('hic'); break; case 'stuck': this.play('munch'); break; case 'feast': this.play('dish'); break; case 'board': this.play('horn'); break; case 'steal': this.play('coin'); break; case 'shed': case 'poof': this.play('poof'); break; case 'quake': this.play('quake'); break; case 'fix': this.play('merge'); break;
      case 'item': this.play({ ticket: 'whoosh', candy: 'splash', ring: 'build', stand: 'build', lucky: 'jackpot' }[e.id]); break; case 'prop': this.play({ chef: 'spec', pen: 'prize', train: 'ding', light: 'beep', fan: 'whoosh' }[e.p.k]); break; case 'steam': this.play('whoosh'); break; case 'soak': this.play('splash'); break;
      case 'clear': this.play('clear'); break; case 'won': this.play('win'); break; case 'lost': this.play('lose'); break;
    }
  }

  /* ───────── 背景音樂：提前排好 0.25 秒內要響的音 ───────── */
  tick() {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.cued) { const q = this.cued; this.cued = ''; this.play(q); } if (this.next < c.currentTime) this.next = c.currentTime + .05; if (this.music <= 0) { this.next = c.currentTime + .1; return; }
    while (this.next < c.currentTime + .28) { const beat = this.mode === 'boss' ? .2 : this.mode === 'wave' ? .235 : this.mode === 'build' ? .262 : .28; this.beat(this.step, this.next, beat); this.step = (this.step + 1) % 256; this.next += beat; }
  }
  beat(n, t, L) {
    const bar = (n >> 3) % 8, i = n & 7, second = (n >> 6) & 1, k = this.key, M = this.mode, bus = this.mus, ch = CHORD[bar], o = { abs: t, bus };
    const m = (second ? TUNE2 : TUNE)[bar][i], quiet = M === 'build' || M === 'menu';
    if (m && !(M === 'boss' && i & 1)) { this.tone(hz(m + k), L * 2.1, { ...o, v: quiet ? .17 : M === 'boss' ? .2 : .15, type: 'triangle' }); this.tone(hz(m + k + 12), L * .9, { ...o, v: .035, type: 'square', lp: 3000 }); }
    if (i % 4 === 0) this.tone(hz(ch[0] + k + (i ? 7 : 0) - (M === 'boss' ? 12 : 0)), L * 2, { ...o, v: .24, type: 'triangle' });
    if (i % 4 === 2) for (const q of [ch[1], ch[2]]) this.tone(hz(q + k), L * .9, { ...o, v: .055, type: 'square', lp: 1500 });
    if (M === 'wave' || M === 'boss') { if (i % 4 === 0) this.tone(120, .12, { ...o, v: .3, type: 'sine', to: 46 }); if (i % 4 === 2) this.noise(.07, { ...o, f: 1900, v: .1 }); this.noise(.03, { ...o, f: 8000, v: i & 1 ? .025 : .04 }); if (M === 'boss' && i % 2 === 0) this.tone(hz(ch[0] + k - 12), L, { ...o, v: .1, type: 'sawtooth', lp: 400 }); }
    else if (i % 4 === 2) this.tone(1250, .03, { ...o, v: .035, type: 'square', lp: 2400 });
  }
}
NM.Sound = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
