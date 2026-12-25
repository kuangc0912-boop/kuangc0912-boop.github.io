/* 吃飽再走 — 啟動 */
(function () {
'use strict';
const NM = window.NM;
async function boot(kept) {
  /* 招牌字畫在 canvas 上，所以要等字型好了再開始；最多等 2.5 秒 */
  try { await Promise.race([document.fonts.load('900 20px NMRound', '吃飽再走'), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  const app = NM.app = new NM.App(), S = NM.Save; let last = performance.now();
  if (kept && kept.d) S.replace(kept.d); app.gated = !(kept && kept.in); /* 頁面自己換新版時不用再點一次封面 */
  /* 頁面換新版時，正在打的那一局從這一波開頭接著玩 */
  if (kept && kept.battle && S.d.run) app.resume(); else app.home();
  const loop = t => { const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; requestAnimationFrame(loop); try { app.frame(dt); } catch (e) { if (!NM.err) console.error(NM.err = e); } }; /* 就算某一格畫壞了，遊戲也不能停 */ requestAnimationFrame(loop);
  window.addEventListener('pagehide', () => { if (app.battle.game) app.battle.keep(); S.put(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) S.push(true); });
  S.onpull = far => app.pulled(far); S.connect();
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ d: NM.Save.d, in: !!(NM.app && !NM.app.gated), battle: !!(NM.app && NM.app.scr === 'battle') }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
