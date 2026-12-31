/* 吃飽再走 — 啟動 */
(function () {
'use strict';
const NM = window.NM;
async function boot(kept) {
  const P = NM.Pics; P.start(); P.cover(NM.Poster.kind(innerWidth, innerHeight - (innerWidth >= 820 && innerWidth > innerHeight ? 100 : 140)));
  /* 招牌字畫在 canvas 上，所以要等字型好了再開始；最多等 2.5 秒 */
  const bar = document.querySelector('#load i'), wait = t => new Promise(r => setTimeout(r, t)), tick = setInterval(() => { if (bar) bar.style.width = Math.max(6, P.done / P.all * 100) + '%'; }, 80);
  try { await Promise.race([document.fonts.load('900 20px NMRound', '吃飽再走'), wait(2500)]); } catch (e) {}
  /* 圖也等一下；網路很慢就先開始，圖到了再換上去 */
  await Promise.race([P.start(), wait(5000)]); await Promise.race([P.busy.v || P.busy.h, wait(1500)]); clearInterval(tick);
  const app = NM.app = new NM.App(), S = NM.Save; let last = performance.now();
  if (kept && kept.d) S.replace(kept.d); app.gated = !(kept && kept.in); /* 頁面自己換新版時不用再點一次封面 */ P.hook = w => app.repaint(w); { const l = document.getElementById('load'); if (l) l.remove(); }
  /* 頁面換新版時，正在打的那一局從這一波開頭接著玩 */
  if (kept && kept.battle && S.d.run) app.resume(); else app.home();
  const loop = t => { const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; requestAnimationFrame(loop); try { app.frame(dt); } catch (e) { if (!NM.err) console.error(NM.err = e); } }; /* 就算某一格畫壞了，遊戲也不能停 */ requestAnimationFrame(loop);
  /* 手機切去別的 App，網頁隨時可能被收掉，所以一離開就存。回來時先看別的分頁有沒有存過更新的進度 */
  const leave = () => { if (app.battle.game && !app.battle.over) app.battle.keep(); S.flush(); }, back = () => app.synced();
  window.addEventListener('pagehide', leave); window.addEventListener('pageshow', e => { if (e.persisted) back(); }); window.addEventListener('storage', back); window.addEventListener('focus', back);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { leave(); S.push(true); } else back(); });
  S.onpull = () => app.pulled(); S.connect(); NM.Stat.start(); if (NM.Stat.news && app.scr === 'home' && app.gated) app.home();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ d: NM.Save.d, in: !!(NM.app && !NM.app.gated), battle: !!(NM.app && NM.app.scr === 'battle') }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
