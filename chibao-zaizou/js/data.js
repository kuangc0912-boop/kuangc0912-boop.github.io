/* 吃飽再走 — 遊戲資料
 * 所有數值、文案、地圖、波次都在這裡；調平衡只需要改這個檔案。
 * 座標單位是「格」：地圖 8 欄 × 10 列，(0,0) 是左上角那一格。
 */
(function (root) {
'use strict';
const NM = root.NM = root.NM || {};

/* ───────── 口味 ───────── */
const FLAVORS = {
  sweet: { name: '甜', color: '#ff7fa8', dark: '#c94476' },
  salty: { name: '鹹', color: '#f5b02e', dark: '#b5700c' },
  spicy: { name: '辣', color: '#ee4a33', dark: '#a82417' },
  icy:   { name: '冰', color: '#4cc3ee', dark: '#1e7ba8' },
};

/* 同一隻妖怪先後吃到兩種口味，就多一個效果。fx 是幾個字的短說明 */
const REACTIONS = {
  'salty+sweet': { name: '鹹甜交替', fx: '多吃一大口', desc: '多吃一大口，而且接下來 3 秒，吃什麼都多飽 20%。' },
  'spicy+sweet': { name: '甜辣醬', fx: '周圍變慢', desc: '旁邊的妖怪也一起吃到，還會走慢 2 秒。' },
  'icy+sweet': { name: '透心涼', fx: '凍住 1 秒', desc: '凍住 1 秒，不能動。' },
  'salty+spicy': { name: '重口味', fx: '炸到周圍', desc: '炸開來，旁邊的妖怪也一起吃到。' },
  'icy+salty': { name: '涮嘴', fx: '多賺 2 元', desc: '多吃一口，還多付 2 元。' },
  'icy+spicy': { name: '冷熱交加', fx: '多吃超大口', desc: '多吃超大一口，是所有組合裡最多的。' },
};
/* 指定攤位的組合 = 隱藏菜單：同樣的反應，效果 ×1.7 */
const SECRETS = {
  'boba+cutlet':     { name: '邪惡宵夜',   desc: '雞排配珍奶，罪惡感加倍。' },
  'boba+ice':        { name: '珍珠雪山',   desc: '珍珠倒在剉冰上，誰都擋不住。' },
  'boba+hotpot':     { name: '解辣神器',   desc: '辣到不行，趕快喝一口奶茶。' },
  'cutlet+soda':     { name: '看球套餐',   desc: '炸物配汽水，轉播要開始了。' },
  'ice+tanghulu':    { name: '冰糖葫蘆',   desc: '名副其實。' },
  'sausage+tanghulu':{ name: '串燒雙拼',   desc: '一手一支，走路最威風。' },
  'hotpot+ice':      { name: '冰火五重天', desc: '嘴裡同時過冬天跟夏天。' },
  'sausage+stinky':  { name: '台味雙煞',   desc: '香的跟臭的一起上。' },
  'soda+stinky':     { name: '去味汽水',   desc: '臭完馬上漱口。' },
  'cutlet+hotpot':   { name: '脆皮麻辣',   desc: '雞排丟進麻辣鍋，三秒撈起來。' },
  'boba+egg':        { name: '早餐店套餐', desc: '奶茶配蛋，阿姨叫你帥哥。' },
  'egg+hotpot':      { name: '老闆加蛋',   desc: '麻辣鍋不加蛋，等於沒吃。' },
};

/* 三樣救急工具：按鈕上的字和說明 */
const TOOLS = {
  crack: { name: '鞭炮', how: '點妖怪最多的地方，炸暈一整圈。' },
  extra: { name: '加菜', how: '點一台攤位，6 秒內快 2.4 倍。' },
};

/* ───────── 道具 ─────────
 * 用代幣買，每一關最多用 BAG 個。how 一句話講效果；tip 是準備使用時的提示；use 講什麼時候用
 */
const BAG = 3;
const ITEMS = {
  ticket: { name: '回頭券', role: '送回入口', price: 60, r: 1.3, how: '把一圈妖怪送回入口，再吃一次。頭目退回一半的路。', use: '快被偷吃的時候用。', tip: '點一群妖怪，把牠們送回入口' },
  candy: { name: '麥芽糖', role: '黏住', price: 40, r: .75, hold: 4, last: 12, how: '黏在路上 12 秒。經過的妖怪都停住 4 秒，頭目也會。', use: '黏在攤位最多的地方。', tip: '點路上，把麥芽糖黏在那裡' },
  ring: { name: '圓環', role: '多繞路', price: 80, how: '蓋在直的路上。每隻妖怪都要多繞 2 圈才能走。這一關一直有效。', use: '蓋在攤位最多的地方。', tip: '點直的路，把圓環蓋在那裡' },
  stand: { name: '加開攤位', role: '多一格', price: 50, how: '把路旁的空地變成攤位格。樹、房子、水面都可以。', use: '好位子不夠的時候用。', tip: '點亮起來的空地，多一個攤位格' },
  lucky: { name: '紅包', role: '拿錢', price: 30, coins: 150, how: '馬上拿到 150 元。', use: '差一點錢就能升級的時候用。', tip: '' },
};
const ITEM_ORDER = ['ticket', 'candy', 'ring', 'stand', 'lucky'];

/* ───────── 地圖機關 ─────────
 * 站在地圖上，付錢才會動。cost 價錢；cd 用完要休息幾秒；tap 要點哪裡；ask 是按鈕上的字
 */
const PROPS = {
  chef: { name: '總鋪師', tap: '點總鋪師', cost: 400, every: 10, pct: .12, boss: .05, ask: '請他開桌', how: '每 10 秒上一道菜。全場的妖怪都飽 12%，頭目飽 5%。', use: '很貴，但付一次，這一關一直有效。', on: '開桌中，每 10 秒上一道菜。' },
  pen: { name: '愛心筆', tap: '點賣筆的人', cost: 50, n: 8, hold: 4, r: 1.35, last: 25, cd: 30, ask: '請他幫忙', how: '接下來經過的 8 隻妖怪，每隻都被他拉住 4 秒，頭目也會。', use: '妖怪走近他之前再付錢。', on: '正在拉人。' },
  train: { name: '小火車', tap: '點平交道', cost: 90, bell: 1, run: 1.7, cd: 35, ask: '叫火車來', how: '把鐵軌上的妖怪全部載回入口。頭目只載回一半的路。', use: '等妖怪走到鐵軌上再叫。', on: '火車來了！' },
  light: { name: '小綠人', tap: '點紅綠燈', cost: 70, red: 4, cd: 35, ask: '按紅燈', how: '紅燈 4 秒，走路的妖怪全部停下來，頭目也會。', use: '妖怪擠在攤位旁邊的時候按。', on: '紅燈！' },
  fan: { name: '大風扇', tap: '點大風扇', cost: 50, last: 25, cd: 12, ask: '開風扇', how: '把霧吹散 25 秒，攤位的範圍變回原來的大小。頭目噴的熱氣也吹得掉。', use: '妖怪走到攤位旁邊的時候再開。', on: '風扇開著，霧散了。' },
};
/* 陣雨：有 rain 的關卡，打波的時候每隔 off 秒下 on 秒大雨。下雨時路很滑，走路的妖怪快 spd；麻辣鍋燒的時間乘 burn */
const RAIN = { on: 8, off: 12, spd: .25, burn: .5 };
/* 霧：0 沒有霧、1 有霧、2 頭目噴的熱氣。攤位的範圍要乘上這個數字；range 是最小範圍，旁邊的路一定餵得到 */
const FOG = { mul: [1, .75, .55], range: 1.15, steam: 6 };

/* ───────── 攤位 ─────────
 * short 是卡片上的短名；role 兩三個字講效果；how 一句白話講效果，{slow} 這類會換成那一級的數字；use 講什麼時候用；desc 是一句有味道的介紹
 * cost: [蓋, 升2, 升3, 升4(二選一)]；陣列數值依等級 1/2/3
 */
const STALLS = {
  boba: {
    name: '珍奶攤', short: '珍奶', sign: '茶', fl: 'sweet', kind: 'shot', vendor: '藍鵲',
    cost: [60, 55, 95, 210], dmg: [7, 13, 23], rate: [1.7, 1.85, 2.05], range: [2.3, 2.45, 2.6],
    desc: '連發珍珠，專治嘴饞。', role: '最快',
    how: '餵得最快，一次餵一隻。', use: '適合對付跑得快的妖怪。',
    spec: [
      { name: '波霸重砲', desc: '每 4 顆有 1 顆超大，威力 4 倍，炸到周圍還會打暈。', dmg: 38, rate: 2.1, range: 2.8 },
      { name: '全糖手搖', desc: '餵得超級快。每餵飽一隻再快 6%，最多快 60%。', dmg: 17, rate: 5.2, range: 2.7 },
    ],
  },
  cutlet: {
    name: '雞排攤', short: '雞排', sign: '雞', fl: 'salty', kind: 'boom', vendor: '土狗',
    cost: [90, 80, 140, 300], dmg: [19, 35, 62], rate: [0.75, 0.8, 0.85], range: [2.2, 2.35, 2.5],
    desc: '比臉大的雞排飛出去，還會飛回來。', role: '一整排',
    how: '一次餵一整排，飛回來再餵一次。', use: '適合擺在轉彎的地方，對著直路丟。',
    spec: [
      { name: '比臉還大', desc: '雞排變超大片，飛回來威力不減，還會把妖怪往後推。連續推退會變短，頭目特別難推。', dmg: 128, rate: 0.85, range: 2.8 },
      { name: '雞排三兄弟', desc: '一次丟三片，餵到的範圍更寬。', dmg: 66, rate: 0.9, range: 2.6 },
    ],
  },
  ice: {
    name: '剉冰攤', short: '剉冰', sign: '冰', fl: 'icy', kind: 'splash', vendor: '琵鷺',
    cost: [75, 70, 120, 260], dmg: [7, 13, 22], rate: [0.8, 0.85, 0.9], range: [2.0, 2.15, 2.3],
    splash: [0.9, 1.0, 1.1], slow: [0.35, 0.42, 0.5], slowDur: 1.8,
    desc: '配甜食凍住小怪，趁機破冰！', role: '減速',
    how: '讓附近妖怪走慢 {slow}%。凍住後，其他口味首次直接命中多 25% 威力。', use: '適合擺在路的前段，後面多餵幾口。',
    spec: [
      { name: '芒果冰山', desc: '每 4 碗放一次冰山，凍住周圍小怪最長 1.6 秒。', dmg: 46, rate: 0.95, range: 2.5, splash: 1.4, slow: 0.5 },
      { name: '暴雪綿綿冰', desc: '變成一直下雪，範圍內的妖怪慢 50%。', dmg: 46, rate: 1, range: 2.2, slow: 0.5, kind: 'aura' },
    ],
  },
  stinky: {
    name: '臭豆腐攤', short: '臭豆腐', sign: '臭', fl: 'spicy', kind: 'aura', vendor: '穿山甲',
    cost: [95, 85, 150, 320], dmg: [9, 17, 30], rate: [1, 1, 1], range: [1.5, 1.6, 1.7], vuln: [0.12, 0.16, 0.2],
    desc: '方圓百里都聞得到。聞到的妖怪胃口大開，吃什麼都更快飽。', role: '更快飽',
    how: '附近的妖怪，吃什麼都多飽 {vuln}%。', use: '適合擺在攤位多的地方。',
    spec: [
      { name: '深坑老滷', desc: '範圍變大，妖怪吃什麼都多飽 38%。', dmg: 42, rate: 1, range: 2.3, vuln: 0.38 },
      { name: '臭氣連環爆', desc: '吃飽的妖怪會爆開，餵到旁邊的妖怪。', dmg: 52, rate: 1, range: 1.85, vuln: 0.22 },
    ],
  },
  sausage: {
    name: '香腸攤', short: '香腸', sign: '腸', fl: 'salty', kind: 'shot', vendor: '白鼻心',
    cost: [80, 75, 130, 280], dmg: [16, 30, 53], rate: [1.05, 1.1, 1.15], range: [2.2, 2.3, 2.45],
    desc: '每一口都跟老闆擲骰子，擲到六就是 4 倍。', role: '看運氣',
    how: '擲到 6 威力變 4 倍。連續兩次同點至少 2 倍，升成賭王後改擲三顆。', use: '適合對付大隻、難餵飽的妖怪。',
    spec: [
      { name: '十八啦賭王', desc: '一次擲 3 顆骰子，兩顆一樣威力 3 倍，三顆一樣 18 倍！', dmg: 74, rate: 1.25, range: 2.6 },
      { name: '大腸包小腸', desc: '會炸到周圍。每餵飽一隻，多賺 2 元。', dmg: 62, rate: 1.15, range: 2.6, splash: 0.85 },
    ],
  },
  tanghulu: {
    name: '糖葫蘆攤', short: '糖葫蘆', sign: '糖', fl: 'sweet', kind: 'skewer', vendor: '獼猴',
    cost: [110, 100, 170, 360], dmg: [54, 100, 178], rate: [0.42, 0.45, 0.48], range: [3.7, 4.0, 4.3], pierce: [2, 3, 4],
    desc: '一支插到底，射程最遠，隱形的妖怪也躲不掉。', role: '射最遠',
    how: '射得最遠，還看得到隱形的妖怪。', use: '適合對付隱形的妖怪和頭目。',
    spec: [
      { name: '糖霜長槍', desc: '一支穿過一整排妖怪，對頭目威力多 60%。', dmg: 420, rate: 0.5, range: 5.2, pierce: 99 },
      { name: '水果連珠', desc: '變成連射。一直射同一隻，每次威力多 10%，最多多一倍。', dmg: 82, rate: 1.45, range: 4.3, pierce: 2 },
    ],
  },
  hotpot: {
    name: '麻辣鍋攤', short: '麻辣鍋', sign: '辣', fl: 'spicy', kind: 'lob', vendor: '梅花鹿',
    cost: [130, 115, 195, 400], dmg: [28, 52, 92], rate: [0.5, 0.52, 0.55], range: [3.2, 3.4, 3.6], splash: [0.85, 0.95, 1.05],
    burn: [8, 15, 26], burnDur: 3,
    desc: '遠遠潑一鍋過去，後勁還會燒 3 秒。', role: '燒一片',
    how: '遠遠餵一大群，再多燒 3 秒。', use: '適合對付一次來一大群的妖怪。',
    spec: [
      { name: '地獄赤湯', desc: '燒的威力變 2 倍，地上還會留辣湯 4 秒。', dmg: 150, rate: 0.55, range: 3.8, splash: 1.2, burn: 62 },
      { name: '流星火鍋', desc: '一次丟 4 小鍋，往妖怪多的地方砸。', dmg: 88, rate: 0.62, range: 3.8, splash: 0.85, burn: 30 },
    ],
  },
  soda: {
    name: '汽水攤', short: '汽水', sign: '涼', fl: 'icy', kind: 'chain', vendor: '水獺',
    cost: [100, 90, 155, 330], dmg: [17, 31, 55], rate: [0.9, 0.95, 1], range: [2.4, 2.55, 2.7], bounce: [3, 4, 5],
    slow: [0.15, 0.18, 0.22], slowDur: 1,
    desc: '彈珠在妖怪之間彈來彈去，人越多越划算。', role: '彈多隻',
    how: '餵完一隻彈到下一隻，最多彈 {bounce} 次。', use: '適合對付擠在一起的妖怪。',
    spec: [
      { name: '停不了彈珠台', desc: '最多彈 12 次，威力不會越彈越小。', dmg: 62, rate: 1.05, range: 2.9, bounce: 12 },
      { name: '搖一搖爆噴', desc: '每彈一次都會噴到周圍，有 15% 機率把妖怪凍住。', dmg: 50, rate: 1.05, range: 2.8, bounce: 5 },
    ],
  },
  egg: {
    name: '溫泉蛋攤', short: '溫泉蛋', sign: '蛋', fl: 'salty', kind: 'lay', vendor: '領角鴞',
    cost: [100, 90, 155, 330], dmg: [44, 84, 145], rate: [0.45, 0.48, 0.52], range: [1.9, 2.05, 2.2], eggs: [4, 5, 6], splash: [0.6, 0.65, 0.7],
    desc: '蛋放在路上慢慢泡，誰踩到誰就吃掉。', role: '先放好',
    how: '把蛋放在路上，最多 {eggs} 顆。踩到就炸開，讓周圍小怪短暫停步。', use: '不怕霧，也餵得到隱形的妖怪。會飛的吃不到。',
    spec: [
      { name: '黃金溏心蛋', desc: '蛋變超大顆，炸到周圍，最多暈 1.2 秒。', dmg: 380, rate: 0.55, range: 2.4, eggs: 6, splash: 1 },
      { name: '一籃十顆', desc: '放得更快，路上最多放 10 顆。', dmg: 158, rate: 1.25, range: 2.6, eggs: 10, splash: 0.75 },
    ],
  },
  hawker: {
    name: '叫賣攤', short: '叫賣', sign: '賣', fl: null, kind: 'support', vendor: '五色鳥',
    cost: [100, 110, 190, 350], dmg: [0, 0, 0], rate: [1, 1, 1], range: [1.6, 1.8, 2.0],
    call: [1, 2, 2, 3], callTime: [.9, 1, 1.2, 1.4], callCd: 8, haste: [0.14, 0.2, 0.28], tip: [0.1, 0.15, 0.22], lure: [2, 3, 5],
    desc: '來來來！旁邊攤位手腳變快，妖怪也比較捨得花錢，還會把人潮拉過來。', role: '攔客',
    how: '鄰攤快 {haste}%、多賺 {tip}%。每 8 秒派五色鳥攔住地面小怪，滿級最多攔 3 隻。', use: '擺在路口和鄰攤之間。同一隻 10 秒內只攔一次。',
    spec: [
      { name: '買一送一', desc: '旁邊的攤位，有 22% 機率一次餵兩份。', haste: 0.3, tip: 0.25, range: 2.2, lure: 6, twin: 0.22 },
      { name: '清倉大拍賣', desc: '旁邊的攤位威力多 30%，妖怪多付 45% 的錢。', haste: 0.3, tip: 0.45, range: 2.2, lure: 6, boost: 0.3 },
    ],
  },
};
const STALL_ORDER = ['boba', 'cutlet', 'ice', 'stinky', 'sausage', 'tanghulu', 'soda', 'hotpot', 'egg', 'hawker'];

/* ───────── 妖怪 ─────────
 * hp = 食量；cost = 沒餵飽就走到供桌時會偷走幾份供品；desc 講能力，lore 是故事
 */
const FOES = {
  bao: { name: '點心鬼', hp: 245, spd: 1.26, coin: 12, cost: 1, gap: 1.4, r: .29, love: 'sweet', hate: 'spicy', courier: true,
    desc: '抱走一份供品，沿原路折返。趕在牠離開前餵飽就能拿回來。', lore: '點心鬼替沒趕上燈會的朋友打包，聞到珍奶香卻總忘了回家。' },
  gho: { name: '小餓鬼', hp: 75, spd: 1.0, coin: 5, cost: 1, gap: 0.75, r: 0.26,
    desc: '沒有特殊能力，什麼都吃。', lore: '農曆七月放假，出來找東西吃。' },
  mky: { name: '燈猴', hp: 60, spd: 1.7, coin: 5, cost: 1, gap: 0.5, r: 0.24, love: 'sweet', hate: 'icy',
    desc: '跑得很快。', lore: '油燈座變成的小猴子，傳說牠還跑去天庭告狀。' },
  ppr: { name: '紙紮人', hp: 27, spd: 1.2, coin: 2, cost: 1, gap: 0.28, r: 0.22, love: 'spicy', flammable: true,
    desc: '一次來一大群，但很快就飽。被麻辣鍋燒到，效果加倍。' },
  fat: { name: '大肚鬼', hp: 400, spd: 0.62, coin: 16, cost: 2, gap: 1.9, r: 0.36, love: 'salty', split: ['gho', 2],
    desc: '食量很大。吃飽後會跑出兩隻小餓鬼。' },
  wtr: { name: '水鬼', hp: 190, spd: 0.95, coin: 9, cost: 1, gap: 0.9, r: 0.28, love: 'icy', hate: 'spicy', noSlow: true, regen: 0.04,
    desc: '不會變慢。2 秒沒餵到牠，就會慢慢變餓。', lore: '在水裡泡太久，一點都不怕冰。' },
  jsh: { name: '殭屍', hp: 200, spd: 0.88, coin: 10, cost: 1, gap: 0.9, r: 0.28, love: 'spicy', hate: 'sweet', guard: 4, hop: true,
    desc: '額頭的符會擋掉前 4 口。先用珍奶這種餵得快的攤位打掉。' },
  hat: { name: '魔神仔', hp: 160, spd: 1.25, coin: 10, cost: 1, gap: 0.85, r: 0.25, love: 'sweet', hate: 'salty', hide: true,
    desc: '每隔 2 秒會隱形。隱形的時候，只有糖葫蘆攤看得到牠。', lore: '戴紅帽的山中精怪，愛把人帶去迷路。' },
  fsh: { name: '人面魚', hp: 300, spd: 0.85, coin: 13, cost: 1, gap: 1.1, r: 0.3, love: 'spicy', hate: 'icy', leap: true,
    desc: '每隔 3 秒會往前跳一大步。', lore: '「魚肉好吃嗎？」' },
  pky: { name: '挑嘴鬼', hp: 310, spd: 0.85, coin: 15, cost: 1, gap: 1.3, r: 0.28, picky: true,
    desc: '只吃頭上泡泡裡的口味，過幾秒會換一種。其他口味幾乎沒用。' },
  lin: { name: '林投姐', hp: 400, spd: 0.8, coin: 0, cost: 1, gap: 2.4, r: 0.3, love: 'salty', aura: 'haste',
    desc: '讓旁邊的妖怪走快 28%。餵飽她不會拿到錢。', lore: '傳說她拿冥紙買肉粽，所以付不出真錢。' },
  chr: { name: '椅仔姑', hp: 240, spd: 0.8, coin: 14, cost: 1, gap: 2.4, r: 0.28, love: 'sweet', aura: 'shield',
    desc: '每 5 秒替附近小怪補盾，椅仔姑之間不能互補。粉紅條是剩餘護盾，先餵飽她！', lore: '坐在竹椅上的小女孩。' },
  wug: { name: '五鬼', hp: 120, spd: 1.05, coin: 7, cost: 1, gap: 0.45, r: 0.23, love: 'salty', steal: 3,
    desc: '一次來五隻。邊走邊拿你的錢，餵飽就會還你。', lore: '專門幫人搬錢的五個小鬼，這次搬到你的攤位來。' },
  ltn: { name: '天燈仔', hp: 105, spd: 0.42, coin: 9, cost: 1, gap: 1.0, r: 0.26, love: 'spicy', hate: 'icy', flammable: true, fly: true,
    desc: '不走路，直直飛向供桌。被麻辣鍋燒到，效果加倍。', lore: '願望太重飛不高，乾脆下來找吃的。' },
  otw: { name: '加班鬼', hp: 330, spd: 0.68, coin: 14, cost: 1, gap: 1.1, r: 0.28, love: 'icy', hate: 'spicy', hurry: true,
    desc: '越走越快。被停住一次，就會變回原來的速度。', lore: '走到哪都說：再等我五分鐘。' },
  jin: { name: '金魅', hp: 380, spd: 0.8, coin: 16, cost: 1, gap: 2.4, r: 0.28, love: 'sweet', hate: 'spicy', aura: 'clean',
    desc: '幫旁邊的妖怪擦乾淨，讓牠們不會變慢、也不會被凍住或打暈。要先餵飽她。', lore: '幫人打掃屋子的鬼，一點灰塵都不留。' },
  ons: { name: '泡湯鬼', hp: 330, spd: 0.85, coin: 15, cost: 1, gap: 1.1, r: 0.28, love: 'icy', hate: 'spicy', soak: 2, hungry: .25,
    desc: '走到溫泉旁邊，會停下來泡 2 秒。泡完又餓了一些。趁牠泡湯多餵幾口。', lore: '毛巾頂在頭上，水盆拿在手上，走到哪泡到哪。' },
  jlf: { name: '水母鬼', hp: 260, spd: 0.8, coin: 12, cost: 1, gap: 1.2, r: 0.3, love: 'salty', hate: 'spicy', split: ['jls', 2],
    desc: '軟軟的，吃飽會分成兩隻小水母。', lore: '雨下太大，從港口漂上岸找東西吃。' },
  jls: { name: '小水母', hp: 70, spd: 1.35, coin: 3, cost: 1, gap: 0.5, r: 0.2, love: 'salty', hate: 'spicy',
    desc: '水母鬼分出來的，跑得很快。' },
  skn: { name: '蛇皮', hp: 1, spd: 0, coin: 0, cost: 0, gap: 1, r: 0.4, decoy: true, desc: '蛇郎君脫下來的皮。攤位會先餵它。' },
  kng: { name: '大肚鬼王', hp: 4600, spd: 0.5, coin: 90, cost: 5, gap: 1, r: 0.6, love: 'salty', boss: true, split: ['fat', 2],
    title: '廟口的無底洞', desc: '頭目。吃飽後會跑出兩隻大肚鬼。' },
  tig: { name: '虎姑婆', hp: 10000, spd: 0.5, coin: 140, cost: 5, gap: 1, r: 0.62, love: 'salty', hate: 'icy', boss: true, roar: true,
    title: '乖，讓姑婆看看你的手指頭', desc: '頭目。每隔幾秒大吼，附近的攤位會停住 2 秒多。離她遠的不受影響。' },
  nia: { name: '年獸', hp: 15000, spd: 0.62, coin: 180, cost: 5, gap: 1, r: 0.66, love: 'spicy', hate: 'icy', boss: true, charge: true,
    title: '怕鞭炮、怕紅色，就是不怕胖', desc: '頭目。會突然往前衝。放鞭炮能讓牠停下來，威力還有 3 倍。' },
  tao: { name: '饕餮', hp: 21000, spd: 0.42, coin: 300, cost: 6, gap: 1, r: 0.76, boss: true, devour: true,
    title: '貪吃到把自己身體都吃掉的上古凶獸', desc: '頭目。會吃掉旁邊的小妖怪來補血。先把牠旁邊的餵飽。' },
  snk: { name: '蛇郎君', hp: 26000, spd: 0.52, coin: 240, cost: 6, gap: 1, r: 0.62, love: 'sweet', hate: 'spicy', boss: true, shed: true,
    title: '帶著聘禮來的，只是有點餓', desc: '頭目。每隔幾秒脫一層皮，攤位會先餵那層皮。用一次餵一群的攤位，兩個都吃得到。' },
  niu: { name: '地牛', hp: 40000, spd: 0.4, coin: 400, cost: 6, gap: 1, r: 0.76, love: 'icy', hate: 'spicy', boss: true, quake: true,
    title: '睡到一半肚子餓，翻了個身', desc: '頭目。每隔幾秒翻身，震歪 3 台攤位。點一下歪掉的攤位，馬上扶正。' },
  shk: { name: '鯊魚巨嘴', hp: 52000, spd: 0.46, coin: 500, cost: 6, gap: 1, r: 0.74, love: 'icy', hate: 'sweet', boss: true, dive: true,
    title: '雨天出港，專吃路邊攤', desc: '頭目。每隔幾秒潛進水裡 2.5 秒，這時候只有糖葫蘆和溫泉蛋餵得到。' },
  eel: { name: '鱸鰻精', hp: 46000, spd: 0.46, coin: 450, cost: 6, gap: 1, r: 0.72, love: 'salty', hate: 'sweet', boss: true, steam: true,
    title: '連木桶一起搬來，泡湯不用排隊', desc: '頭目。每隔幾秒噴熱氣，攤位的範圍會變得很小。開風扇就能吹散。' },
};
const FOE_ORDER = ['gho', 'mky', 'ppr', 'fat', 'wtr', 'jsh', 'hat', 'fsh', 'pky', 'chr', 'lin', 'wug', 'ltn', 'otw', 'jin', 'ons', 'jlf', 'jls', 'bao', 'kng', 'tig', 'nia', 'tao', 'snk', 'niu', 'eel', 'shk'];

/* ───────── 英雄 ───────── */
const HEROES = {
  ama: { name: '阿嬤', act: '塞飯', title: '有一種餓，叫阿嬤覺得你餓', dmg: 46, rate: 0.95, range: 2.0, spd: 2.2, skillCd: 38,
    skill: '再吃一碗', skillDesc: '身邊的妖怪全部餵一大口，而且 2 秒走不動。',
    passive: '身邊的妖怪走慢 14%。', role: '餵一大圈', unlock: 0 },
  cat: { name: '石虎外送員', act: '外送', title: '準時送達，風雨無阻', dmg: 28, rate: 1.9, range: 2.4, spd: 4.2, skillCd: 34,
    skill: '極速外送', skillDesc: '從供桌一路衝到入口，路上的妖怪全部餵一口，還會往後推。',
    passive: '跑得最快。每次換位置後，有 3 秒餵得快 40%。', role: '衝一整條路', unlock: 9 },
  bear: { name: '黑熊總鋪師', act: '辦桌', title: '辦桌三十年，沒有餓著回家的客人', dmg: 62, rate: 0.75, range: 1.5, spd: 1.9, skillCd: 42,
    skill: '辦桌開席', skillDesc: '擺一張大圓桌 6 秒，經過的妖怪都會停下來吃。',
    passive: '妖怪第一次經過他身邊，會停 1 秒。', role: '留住妖怪', unlock: 18 },
};
const HERO_ORDER = ['ama', 'cat', 'bear'];

/* ───────── 秘方（每 3 波三選一）─────────
 * r: 1 普通 / 2 稀有 / 3 傳說；m: 對局內加成
 */
const CARDS = [
  { id: 'sweet',  r: 1, max: 3, name: '全糖正常冰', desc: '甜的攤位，威力 +25%', m: { flSweet: .25 } },
  { id: 'salty',  r: 1, max: 3, name: '重鹹主義',   desc: '鹹的攤位，威力 +25%', m: { flSalty: .25 } },
  { id: 'spicy',  r: 1, max: 3, name: '加辣加爆',   desc: '辣的攤位，威力 +25%', m: { flSpicy: .25 } },
  { id: 'icy',    r: 1, max: 3, name: '冰塊正常',   desc: '冰的攤位，威力 +25%', m: { flIcy: .25 } },
  { id: 'big',    r: 1, max: 4, name: '大份量',     desc: '所有攤位，威力 +10%', m: { dmg: .10 } },
  { id: 'fast',   r: 1, max: 4, name: '手腳俐落',   desc: '所有攤位，速度 +10%', m: { rate: .10 } },
  { id: 'far',    r: 1, max: 3, name: '黃金店面',   desc: '所有攤位，範圍 +9%', m: { range: .09 } },
  { id: 'stamp',  r: 1, max: 2, name: '集點卡',     desc: '每餵飽 10 隻，多賺 22 元', m: { stamp: 22 } },
  { id: 'offer',  r: 1, max: 2, name: '添香油錢',   desc: '供品 +4 份', m: { lives: 4 } },
  { id: 'cash',   r: 1, max: 3, name: '老客戶匯款', desc: '馬上拿到 120 元', m: { cash: 120 } },
  { id: 'late',   r: 1, max: 2, name: '後勁很強',   desc: '麻辣鍋燒的時間 +60%', m: { burnDur: .6 } },
  { id: 'cold',   r: 1, max: 2, name: '冷凍宅配',   desc: '讓妖怪走得更慢，時間也多 30%', m: { slowPow: .08, slowDur: .3 } },
  { id: 'wheel',  r: 1, max: 1, name: '攤位加滑輪', desc: '攤位搬家後馬上能用，5 秒內還快 40%', m: { wheel: 1 } },
  { id: 'try',    r: 2, max: 2, name: '試吃盤',     desc: '妖怪一出來就已經飽 9%（頭目 4%）', m: { sample: .09 } },
  { id: 'pack',   r: 2, max: 1, name: '打包帶走',   desc: '只差 10% 就飽的妖怪，直接算吃飽（頭目除外）', m: { exec: .10 } },
  { id: 'pair',   r: 2, max: 2, name: '配著吃',     desc: '口味組合的效果 +40%', m: { react: .4 } },
  { id: 'stick',  r: 2, max: 2, name: '加長竹籤',   desc: '糖葫蘆多穿 1 隻，汽水多彈 2 次', m: { pierce: 1, bounce: 2 } },
  { id: 'member', r: 2, max: 2, name: '會員折扣',   desc: '升級便宜 12%', m: { upCost: .12 } },
  { id: 'bank',   r: 2, max: 1, name: '標會',       desc: '每波結束，手上的錢多 9%（最多 70 元）', m: { interest: .09 } },
  { id: 'hero',   r: 2, max: 2, name: '英雄便當',   desc: '英雄威力 +45%，絕招少等 15%', m: { hero: .45, skillCd: .15 } },
  { id: 'crack',  r: 2, max: 1, name: '鞭炮大特價', desc: '鞭炮威力 +30%，少等 35%', m: { crackCd: .35, crack: .3 } },
  { id: 'dice',   r: 2, max: 1, name: '手氣正旺',   desc: '香腸攤擲到 5 也算 6；夾夾樂不再漲價', m: { dice: 1, clawFlat: 1 } },
  { id: 'night',  r: 3, max: 1, name: '深夜食堂',   desc: '每波前 12 秒，所有攤位快 40%', m: { rush: .4 } },
  { id: 'master', r: 3, max: 1, name: '總鋪師手路', desc: '4 級的攤位，威力 +35%', m: { spec: .35 } },
  { id: 'crowd',  r: 3, max: 1, name: '人潮就是錢潮', desc: '場上每多 5 隻妖怪，威力 +5%（最多 +50%）', m: { crowd: .05 } },
  { id: 'mix',    r: 3, max: 1, name: '一條街吃到飽', desc: '每多擺一種攤位，威力 +5%', m: { mix: .05 } },
  { id: 'secret', r: 3, max: 1, name: '隱藏菜單',   desc: '隱藏菜單的效果再 ×1.6', m: { secret: .6 } },
];

/* ───────── 永久強化（用星星換，可隨時退掉重選）───────── */
const PERKS = [
  { id: 'start', name: '開局多拿錢', desc: ['開局 +20 元', '開局 +45 元', '開局 +75 元'], v: [20, 45, 75], cost: [1, 2, 3] },
  { id: 'lives', name: '香火鼎盛', desc: ['供品 +2', '供品 +4', '供品 +6'], v: [2, 4, 6], cost: [1, 2, 3] },
  { id: 'dmg',   name: '師傅手藝', desc: ['攤位威力 +4%', '攤位威力 +8%', '攤位威力 +13%'], v: [.04, .08, .13], cost: [1, 2, 4] },
  { id: 'range', name: '好地段',   desc: ['攤位範圍 +3%', '攤位範圍 +6%', '攤位範圍 +9%'], v: [.03, .06, .09], cost: [1, 2, 3] },
  { id: 'cheap', name: '殺價高手', desc: ['升級便宜 3%', '升級便宜 6%', '升級便宜 10%'], v: [.03, .06, .10], cost: [1, 2, 3] },
  { id: 'react', name: '老饕食譜', desc: ['口味組合效果 +12%', '口味組合效果 +24%', '口味組合效果 +40%'], v: [.12, .24, .40], cost: [1, 2, 3] },
  { id: 'hero',  name: '養生藥膳', desc: ['英雄威力 +12%', '英雄威力 +25%', '英雄威力 +40%、絕招少等 10%'], v: [.12, .25, .40], cost: [1, 2, 3] },
  { id: 'crack', name: '年貨大街', desc: ['鞭炮威力 +20%', '鞭炮威力 +40%', '鞭炮威力 +60%、少等 15%'], v: [.2, .4, .6], cost: [1, 2, 3] },
];

/* ───────── 難度（小辣、中辣、大辣） ───────── */
const SPICE = [
  { id: 0, name: '小辣', desc: '簡單：妖怪比較快飽，走得慢', hp: 0.7, day: 0.75, spd: 0.94, token: 0.8 },
  { id: 1, name: '中辣', desc: '普通', hp: 1, spd: 1, token: 1 },
  { id: 2, name: '大辣', desc: '困難：妖怪食量多 50%，走得快，代幣 1.6 倍', hp: 1.5, spd: 1.06, token: 1.6 },
];

/* ───────── 地圖 ─────────
 * map 字元：# 路  o 攤位格  T 樹  h 店面  W 水  . 空地（自動擺小物）
 * edges: 每段路的轉折點；next 有兩個以上就是岔路，第一個是沒被香味吸引時走的路
 * props: 地圖機關；nopay: 妖怪不付錢；track: 鐵軌（= 是鐵軌經過的空地）；fog: 有霧；pools: 溫泉池在哪一格（空地）；day: 今日特餐用的食量和成長（調難之前的數字）
 */
const WORLDS = [
  { id: 'temple', name: '廟口夜市' },
  { id: 'harbor', name: '漁港夜市' },
  { id: 'hill',   name: '山城老街' },
  { id: 'spirit', name: '鬼月普渡' },
  { id: 'rail',   name: '鐵道老街' },
  { id: 'city',   name: '鬧區夜市' },
  { id: 'onsen',  name: '溫泉老街' },
  { id: 'rain',   name: '雨港廟口' },
];

/* 12/29 調難（第一版）：試玩資料顯示 2-2 到 6-3 幾乎每局都過、供品剩 19～20 份。
 * hp 是調整後的數字；有 day 的關卡，今日特餐維持原本的食量（5-x、6-x 沒有 day，今日特餐抽到也會跟著變難）。
 * boss 是頭目食量另外乘的倍數。1-x、2-1、4-1、4-3、7-x 不動。 */
const STAGES = [
  { id: '1-1', world: 0, name: '開張大吉', coins: 180, hp: 1, hot: 1.9, slope: 0.4, nocards: true, unlock: ['boba', 'cutlet'], hint: '先擺攤位，再按開始',
    map: ['T.#..hh.', '.o#o...T', '..####o.', '.T.oo#..', 'T.o.o#o.', '.o####..', '..#oo..T', '.o#.oo..', 'T.####..', '......T.'],
    edges: { a: { p: [[2, -1], [2, 2], [5, 2], [5, 5], [2, 5], [2, 8], [5, 8]] } }, spawns: ['a'],
    waves: ['gho4', 'gho7', 'mky5 &gho5', 'gho9 &mky5 fat1'],
    was: { hp: 1.3, hot: 1.1, slope: 0.68, waves: ['gho5', 'gho9', 'mky6 gho5', 'gho9 &mky6', 'fat1 &gho9', 'gho12/.45 &mky9 fat2'] } /* 改短之前的樣子：舊版打到一半的人，照舊的打完 */ },

  { id: '1-2', world: 0, name: '人擠人', coins: 180, hp: 1.12, slope: 0.79, day: [1.12, 0.79], unlock: ['ice'], hint: '紙紮人一次來很多，用雞排和剉冰一次餵一群',
    map: ['T.hh.#..', '.oo.o#o.', '.#####..', '.#oooo.T', '.#.o....', '.######.', 'T..oo.#o', '.oo.o.#.', '.######.', '.#o.T...'],
    edges: { a: { p: [[5, -1], [5, 2], [1, 2], [1, 5], [6, 5], [6, 8], [1, 8], [1, 9]] } }, spawns: ['a'],
    waves: ['gho7', 'ppr14', 'mky7 gho5', 'ppr16 &gho7', 'fat1 &gho8', 'mky10 &ppr14', 'fat2 &gho10', 'ppr30/.2 &mky12 fat3'] },

  { id: '1-3', world: 0, name: '無底洞上門', coins: 190, hp: 1.2, slope: 0.8, day: [1.2, 0.8], unlock: ['stinky'], hint: '大肚鬼愛吃鹹的，多擺幾台雞排', props: [{ k: 'pen', at: [5, 4] }],
    map: ['.#..hh..', 'o#oo.o.T', '.######.', 'T.oo.o#.', '.####.#o', '.#oo#.#.', 'o#.o#o#.', '.#..###.', 'o#o.oo..', '.#..T..T'],
    edges: { a: { p: [[1, -1], [1, 2], [6, 2], [6, 7], [4, 7], [4, 4], [1, 4], [1, 9]] } }, spawns: ['a'],
    waves: ['gho9', 'mky9', 'fat2 gho5', 'ppr22 &gho6', 'mky10 &fat2', 'gho16/.4', 'ppr24 &mky9', 'fat4/1.3 gho6', 'kng1 &gho12 ppr16 mky6'] },

  /* 1-4 到 1-6、2-4 到 2-6：每站補成 6 關（第 4 關換走法、第 5 關特別規則、第 6 關兩隻頭目）。add：後來才插進去的 */
  { id: '1-4', add: 1, world: 0, name: '越繞越裡面', coins: 200, hp: 1.55, slope: 0.6, unlock: [], hint: '妖怪會繞進中間，攤位擺中間餵得最久',
    map: ['.#..hh..', 'o######.', '..o.o.#o', 'T..oo.#.', 'o####o#o', '.#oo#.#.', '.#oo#o#o', 'o#....#.', '.######.', 'T.o..o.T'],
    edges: { a: { p: [[1, -1], [1, 1], [6, 1], [6, 8], [1, 8], [1, 4], [4, 4], [4, 6]] } }, spawns: ['a'],
    waves: ['gho12/.6', 'jsh4 &gho6', 'mky14/.4', 'fat3 &jsh4', 'ppr26/.2 &mky6', 'jsh8 &gho10', 'fat5 &mky8', 'jsh8 &ppr20/.22 fat3'] },

  { id: '1-5', add: 1, world: 0, name: '位子不夠', coins: 260, hp: 1.2, slope: 0.6, unlock: [], hint: '格子只有 8 個，多花錢升級',
    map: ['hh..T..T', '..o..o..', '######..', 'T..o.#o.', '.....#.T', '..####..', '.o#.o...', 'T.#..o..', '..#####.', '....o..T'],
    edges: { a: { p: [[-1, 2], [5, 2], [5, 5], [2, 5], [2, 8], [6, 8]] } }, spawns: ['a'],
    waves: ['gho12/.6', 'mky12/.45', 'fat3 &gho6', 'ppr26/.22', 'jsh7 &mky6', 'gho20/.35 &fat2', 'mky16/.35 &jsh4', 'fat5 &ppr20/.22 gho8'] },

  { id: '1-6', add: 1, world: 0, name: '鬼王兄弟', coins: 280, hp: 1.45, boss: 1.35, slope: 0.55, unlock: [], hint: '鬼王帶弟弟來了，一邊一隻', props: [{ k: 'pen', at: [2, 3] }],
    map: ['hh.o..T.', '#######.', '..oo.o#o', '.o.oo.#.', '.######.', 'o#o#oo.T', '.#o###..', 'o#.oo.o.', '.#######', 'T..o.o..'],
    edges: { a: { p: [[-1, 1], [6, 1], [6, 4], [3, 4]], next: ['z'] }, b: { p: [[8, 8], [1, 8], [1, 4], [3, 4]], next: ['z'] }, z: { p: [[3, 4], [3, 6], [5, 6]] } }, spawns: ['a', 'b'],
    waves: ['gho14/.5', 'mky12/.45', 'jsh8 &gho6', 'fat4 &mky6', 'ppr32/.18', 'jsh8 &mky10', 'kng1 &gho12', 'fat6 &ppr20/.2', 'mky18/.35 &jsh6', 'kng2/1 &gho14/.8 ppr16/.3'] },

  { id: '2-1', world: 1, name: '香味引路', coins: 210, hp: 1.15, slope: 0.36, day: [1.15, 0.36], lift: [1.84, 2.07, 1.09, 1.95, 1.03, 1.72, 1.49, 1.38, 1.15], unlock: ['sausage'], hint: '有兩條路，妖怪會往愛吃的那邊走',
    map: ['T..#...T', '..o#o...', 'W.o####.', 'WWo#oo#o', 'WW.#oo#.', 'W.o#oo#o', '..o####.', '..o#oo..', 'T..###..', 'WWW.o..T'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['s', 'l'] }, s: { p: [[3, 2], [3, 6]], next: ['z'] },
      l: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] }, z: { p: [[3, 6], [3, 8], [5, 8]] } }, spawns: ['a'],
    waves: ['gho8', 'mky8', 'wtr4 gho5', 'mky8 &ppr12', 'fat2 &wtr3', 'mky12/.4 gho6', 'wtr6 &ppr14', 'fat3 &mky8', 'wtr7 &fat2 mky12/.35'] },

  { id: '2-2', world: 1, name: '兩邊排隊', coins: 230, hp: 1.26, hot: 1.3, slope: 0.3, day: [1.05, 0.3], lift: [1.71, 0.91, 1.02, 1.44, 0.91, 1.02, 1.34, 1.39, 0.96, 1.18], unlock: ['tanghulu'], hint: '妖怪會從兩個入口一起來',
    map: ['.#.hh.#.', 'o#oWWo#o', '.#.WW.#.', 'o######o', '..o#o...', '.######.', 'o#oo.o#.', '.#.oo.#o', '.######.', 'T.o#o..T'],
    edges: { a: { p: [[1, -1], [1, 3], [3, 3]], next: ['m'] }, b: { p: [[6, -1], [6, 3], [3, 3]], next: ['m'] },
      m: { p: [[3, 3], [3, 5]], next: ['l', 'r'] }, l: { p: [[3, 5], [1, 5], [1, 8], [3, 8]], next: ['z'] },
      r: { p: [[3, 5], [6, 5], [6, 8], [3, 8]], next: ['z'] }, z: { p: [[3, 8], [3, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho10', 'jsh4 gho6', 'mky12', 'wtr6 &ppr14', 'jsh6 &gho8', 'fat4', 'mky10 &jsh5', 'ppr30/.2 wtr6', 'fat4 &jsh6', 'jsh8 &mky10 fat3'] },

  { id: '2-3', world: 1, name: '虎姑婆來了', coins: 250, boss: 1.15, hp: 1.38, slope: 0.48, day: [1.2, 0.48], lift: [1.6, 0.98, 0.9, 0.9, 1, 0.9, 1.2, 1.35, 1.1, 1], unlock: ['hawker'], hint: '虎姑婆一吼，附近的攤位就會停住', props: [{ k: 'pen', at: [5, 5] }],
    map: ['.o..o..T', '#######.', 'W.ooo.#o', 'W######.', 'o#.oo.#o', '.#oo..#.', 'W######o', 'WW.oo.#.', 'W.#####.', '..#o.o.T'],
    edges: { a: { p: [[-1, 1], [6, 1], [6, 3]], next: ['s', 'l'] }, s: { p: [[6, 3], [6, 6]], next: ['z'] },
      l: { p: [[6, 3], [1, 3], [1, 6], [6, 6]], next: ['z'] }, z: { p: [[6, 6], [6, 8], [2, 8], [2, 9]] } }, spawns: ['a'],
    waves: ['gho12/.6', 'mky10 &ppr12', 'jsh5 gho4', 'wtr7 &gho8', 'fat4 &mky6', 'jsh7 &wtr5', 'ppr30/.2 &fat3', 'mky16/.35 jsh6', 'fat5 &wtr6', 'tig1 &jsh6 mky10'] },

  { id: '2-4', add: 1, world: 1, name: '十字路口', coins: 260, hp: 1.75, slope: .55, unlock: [], hint: '妖怪會經過路口兩次，路口旁邊最好擺',
    map: ['WW.#o..T', 'W.o#.T..', '.oo#oo..', '.######o', 'o#o#oo#.', '.#.#.o#o', 'o#o####.', '.#.oo..W', '.######W', 'T.o.o.WW'],
    edges: { a: { p: [[3, -1], [3, 6], [6, 6], [6, 3], [1, 3], [1, 8], [6, 8]] } }, spawns: ['a'],
    waves: ['gho16/.45', 'fsh4 &gho6', 'wtr8 &mky8', 'jsh9', 'fsh6 &ppr20/.22', 'fat5 &wtr5', 'mky18/.35 &jsh5', 'fsh8 &gho10', 'fat5 &fsh5 jsh6'] },

  { id: '2-5', add: 1, world: 1, name: '先付錢', coins: 1200, nopay: 1, hp: 1.65, slope: 0.4, unlock: [], hint: '這關妖怪不付錢。錢一開始就給你，省著用',
    map: ['T...WWWW', '..oo..WW', '.o####.W', '..#oo#o.', '.o#oo#..', '.o####o.', 'T.#oo#.T', '.o#oo#o.', '###..##.', 'T.o....T'],
    edges: { a: { p: [[-1, 8], [2, 8], [2, 5]], next: ['s', 'l'] }, s: { p: [[2, 5], [5, 5]], next: ['z'] }, l: { p: [[2, 5], [2, 2], [5, 2], [5, 5]], next: ['z'] }, z: { p: [[5, 5], [5, 8], [6, 8]] } }, spawns: ['a'],
    waves: ['gho14/.5', 'mky14/.4', 'wtr8 &gho6', 'jsh9 &ppr14', 'fat5 &mky8', 'fsh7 &wtr4', 'ppr34/.18 &jsh6', 'fat6 &mky12 wtr6'] },

  { id: '2-6', add: 1, world: 1, name: '一邊一隻', coins: 320, boss: .85, hp: 1.05, slope: .45, unlock: [], hint: '虎姑婆走左邊，鬼王走右邊。中間的攤位兩邊都餵得到', props: [{ k: 'chef', at: [3, 7] }],
    map: ['#.WWWW.#', '#o.WW.o#', '#o....o#', '###oo###', 'o.#oo#.o', '.o#oo#o.', '###..###', '#oo..oo#', '########', 'T.o#o..T'],
    edges: { a: { p: [[0, -1], [0, 3], [2, 3], [2, 6], [0, 6], [0, 8], [3, 8]], next: ['z'] }, b: { p: [[7, -1], [7, 3], [5, 3], [5, 6], [7, 6], [7, 8], [3, 8]], next: ['z'] }, z: { p: [[3, 8], [3, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho16/.45', 'jsh6 &mky6', 'wtr8', 'fat4 &gho8', 'fsh6 &jsh4', 'mky16/.35 &wtr4', 'ppr36/.16 &wtr6', 'fat6 &fsh5', 'jsh10/.7 &mky12', 'tig1:a &kng1:b gho12/.8 jsh6'] },

  { id: '3-1', world: 2, name: '山路十八彎', coins: 260, hp: 1.5, slope: 0.95, day: [1.25, 0.95], lift: [1.84, 1.14, 1.35, 0.97, 0.92, 0.97, 1.14, 0.97, 0.92, 0.92], unlock: ['soda'], hint: '魔神仔會隱形，要帶糖葫蘆攤',
    map: ['T..o..#.', '.######.', 'T#oooo..', '.######o', '.o.oo.#.', 'o######.', '.#oo.o.T', '.######.', 'T.o.oo#o', 'hh....#.'],
    edges: { a: { p: [[6, -1], [6, 1], [1, 1], [1, 3], [6, 3], [6, 5], [1, 5], [1, 7], [6, 7], [6, 9]] } }, spawns: ['a'],
    waves: ['gho14/.5', 'hat6', 'mky12 &gho6', 'jsh7 &hat4', 'fat5', 'hat9', 'wtr8 &ppr16', 'jsh8 &mky10', 'hat8 &fat4', 'fat5 &hat8 jsh8'] },

  { id: '3-2', world: 2, name: '挑嘴的妖怪', coins: 270, hp: 1.5, slope: 0.45, day: [1.25, 0.45], lift: [1.95, 1.09, 1.32, 1.26, 1.61, 0.98, 1.32, 1.15, 1.26, 1.09, 1.03], unlock: ['hotpot'], hint: '挑嘴鬼會一直換口味，四種口味都要帶', props: [{ k: 'pen', at: [3, 3] }],
    map: ['T.o#o..T', '.######.', 'o#oo..#o', '.#..oo#.', '.######.', '.oo#oo.T', 'T.o####.', '..o#oo#o', '...####.', 'hh.#.o..'],
    edges: { a: { p: [[3, -1], [3, 1]], next: ['l', 'r'] }, l: { p: [[3, 1], [1, 1], [1, 4], [3, 4]], next: ['m'] },
      r: { p: [[3, 1], [6, 1], [6, 4], [3, 4]], next: ['m'] }, m: { p: [[3, 4], [3, 6]], next: ['s', 'g'] },
      s: { p: [[3, 6], [3, 8]], next: ['z'] }, g: { p: [[3, 6], [6, 6], [6, 8], [3, 8]], next: ['z'] }, z: { p: [[3, 8], [3, 9]] } }, spawns: ['a'],
    waves: ['gho14/.5', 'pky4', 'fsh5 &gho6', 'hat8 &mky6', 'pky5 &ppr16', 'fsh7', 'jsh8 &wtr6', 'fat5 &hat6', 'pky7 &mky10', 'fsh8 &jsh6', 'fat5 &pky6 fsh6'] },

  { id: '3-3', world: 2, name: '年獸下山', coins: 290, boss: 1.15, hp: 1.49, slope: 1.15, day: [1.3, 1.15], lift: [1.9, 1.6, 1.4, 1, 0.95, 0.88, 1.25, 0.9, 2.1, 1.3, 1.6], unlock: [], hint: '鞭炮留著對付年獸', props: [{ k: 'chef', at: [4, 2] }],
    map: ['..o..o.T', '.######.', 'o#o..o#.', '#####o#o', 'o#oo#.#.', '.#oo#.#o', '.#..#o#.', '.####.#o', '..o..o#.', 'Thh...#.'],
    edges: { a: { p: [[-1, 3], [4, 3], [4, 7], [1, 7], [1, 1], [6, 1], [6, 9]] } }, spawns: ['a'],
    waves: ['mky14/.4', 'jsh8 &gho8', 'hat9 &ppr16', 'fsh8', 'fat6 &mky8', 'pky6 &wtr6', 'jsh10 &hat6', 'fsh8 &fat4', 'ppr40/.16 &pky5', 'hat10 &fsh6 fat4', 'nia1 &mky12 jsh8'] },

  /* ── 第 3 站 山城老街 ── */
  { id: '3-4', add: 1, world: 2, name: '下山的路', coins: 300, hp: 1.5, slope: .7, unlock: [], hint: '這次從山下往上走，攤位要重新排',
    map: ['T..o..#.', '.######.', 'T#oooo..', '.######o', '.o.oo.#.', 'o######.', '.#oo.o.T', '.######.', 'T.o.oo#o', 'hh....#.'],
    edges: { a: { p: [[6, 10], [6, 7], [1, 7], [1, 5], [6, 5], [6, 3], [1, 3], [1, 1], [6, 1], [6, 0]] } }, spawns: ['a'],
    waves: ['gho16/.45', 'hat7', 'mky14/.4 &gho6', 'jsh8 &hat5', 'fat6 &wtr4', 'pky6 &hat6', 'fsh8 &ppr18', 'jsh10 &mky12', 'hat11 &fat5', 'pky7 &wtr8', 'fat7 &hat9 jsh9'] },
  { id: '3-5', add: 1, world: 2, name: '只帶三種', coins: 330, bring: 3, hp: 2.1, slope: .45, unlock: [], hint: '這關只能帶 3 種攤位，挑最會用的', props: [{ k: 'pen', at: [3, 3] }],
    map: ['T.o#o..T', '.######.', 'o#oo..#o', '.#..oo#.', '.######.', '.oo#oo.T', 'T.o####.', '..o#oo#o', '...####.', 'hh.#.o..'],
    edges: { a: { p: [[3, -1], [3, 1]], next: ['l', 'r'] }, l: { p: [[3, 1], [1, 1], [1, 4], [3, 4]], next: ['m'] }, r: { p: [[3, 1], [6, 1], [6, 4], [3, 4]], next: ['m'] }, m: { p: [[3, 4], [3, 6]], next: ['s', 'g'] },
      s: { p: [[3, 6], [3, 8]], next: ['z'] }, g: { p: [[3, 6], [6, 6], [6, 8], [3, 8]], next: ['z'] }, z: { p: [[3, 8], [3, 9]] } }, spawns: ['a'],
    waves: ['gho16/.45', 'mky12 &gho6', 'jsh7 &wtr4', 'ppr30/.2 &hat5', 'fat6 &mky6', 'fsh8 &gho10', 'hat9 &ppr18', 'wtr10 &jsh6', 'fat7 &mky10', 'fsh9 &hat8', 'jsh11 &fat5 mky12'] },
  { id: '3-6', add: 1, world: 2, name: '年獸揪鬼王', coins: 350, hp: 2.4, boss: 1.7, slope: .8, unlock: [], hint: '鬼王先來，年獸最後到。鞭炮要省著用', props: [{ k: 'chef', at: [4, 2] }],
    map: ['..o..o.T', '.######.', 'o#o..o#.', '#####o#o', 'o#oo#.#.', '.#oo#.#o', '.#..#o#.', '.####.#o', '..o..o#.', 'Thh...#.'],
    edges: { a: { p: [[-1, 3], [4, 3], [4, 7], [1, 7], [1, 1], [6, 1], [6, 9]] } }, spawns: ['a'],
    waves: ['mky16/.4', 'jsh9 &gho8', 'hat10 &ppr18', 'fsh9 &wtr4', 'fat7 &mky8', 'kng1 &gho12', 'pky7 &wtr7', 'jsh11 &hat7', 'fsh10 &fat5', 'ppr40/.16 &pky6', 'hat12 &fsh7 fat5', 'nia1 &kng1 mky14/.6 jsh8'] },

  { id: '4-1', world: 3, name: '中元搶孤', coins: 310, hp: 1.3, slope: 0.5, day: [1.3, 0.5], lift: [1.88, 1.27, 1.21, 1.55, 1.66, 1.05, 1.16, 1.16, 1.21, 0.99, 1.05], unlock: [], hint: '椅仔姑會幫別的妖怪加保護罩，先餵飽她', props: [{ k: 'pen', at: [4, 2] }],
    map: ['.oo..oo.', '########', '..o#.o..', '.######.', 'o#oo..#o', '.#..oo#.', '.######.', '.oo#oo.T', 'T.o####.', '....o.#.'],
    edges: { a: { p: [[-1, 1], [3, 1]], next: ['m'] }, b: { p: [[8, 1], [3, 1]], next: ['m'] }, m: { p: [[3, 1], [3, 3]], next: ['l', 'r'] },
      l: { p: [[3, 3], [1, 3], [1, 6], [3, 6]], next: ['z'] }, r: { p: [[3, 3], [6, 3], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [6, 8], [6, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho18/.4', 'chr1 &mky12', 'jsh9 &wtr6', 'chr2 &fat5', 'hat10 &ppr18', 'fsh9 &chr1', 'pky8', 'fat6 &chr2 jsh6', 'wtr12 &mky12', 'chr3 &fsh8 hat8', 'fat8 &chr3 pky6'] },

  { id: '4-2', world: 3, name: '三條街', coins: 330, hp: 1.62, hot: 1.1, slope: 0.4, day: [1.3, 0.4], lift: [1.86, 1.37, 0.93, 1.09, 1.09, 1.42, 0.98, 0.93, 1.2, 1.09, 0.98, 1.04], unlock: [], hint: '有三條路，用口味決定誰走哪條', props: [{ k: 'chef', at: [6, 8] }],
    map: ['T.o#o..T', '..o#o...', '.######.', 'o#o#oo#o', '.#.#.o#.', 'o#o#o.#o', '.######.', '.oo#o...', 'T..###..', '...o.#.T'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['m', 'l', 'r'] }, m: { p: [[3, 2], [3, 6]], next: ['z'] },
      l: { p: [[3, 2], [1, 2], [1, 6], [3, 6]], next: ['z'] }, r: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [5, 8], [5, 9]] } }, spawns: ['a'],
    waves: ['mky16/.35', 'lin1 &gho14/.4', 'jsh10 &chr1', 'hat10 &fsh5', 'lin2 &fat5', 'pky8 &ppr20', 'wtr12 &lin1', 'fsh10 &chr2', 'fat7 &hat8', 'lin2 &jsh12 mky12', 'chr2 &pky8 fsh7', 'fat10 &lin2 fsh6 &hat12'] },

  { id: '4-3', world: 3, name: '饕餮的最後一餐', coins: 350, hp: 1.35, slope: 0.85, day: [1.35, 0.85], lift: [1.95, 1.09, 1, 0.9, 1, 1, 2.1, 0.95, 1.05, 1.1, 1.9, 1.6], unlock: [], hint: '饕餮會吃小妖怪補血，先把牠旁邊的餵飽', props: [{ k: 'pen', at: [5, 5] }, { k: 'chef', at: [2, 6] }],
    map: ['T....o#.', '.####.#o', 'o#oo#o#.', '.#oo#.#o', 'o#..#o#.', '.#.o#.#o', 'o#.o..#.', '.#.o.o#.', '.######.', 'T..o..o.'],
    edges: { a: { p: [[6, -1], [6, 8], [1, 8], [1, 1], [4, 1], [4, 5]] } }, spawns: ['a'],
    waves: ['gho20/.35', 'hat10 &mky10', 'fsh10', 'chr2 &jsh10', 'fat8 &lin1', 'pky10', 'tig1 &ppr30/.2', 'wtr11 &chr1', 'lin2 &fat8 &chr2', 'jsh14/.6 &pky8', 'nia1 &mky16/.4', 'tao1 &gho16/1 mky14/.8 fat5'],
    was: { lift: [1.95, 1.09, 1, 0.9, 1, 1, 2.1, 0.95, 0.95, 1.05, 1.1, 1.9, 1.6], waves: ['gho20/.35', 'hat10 &mky10', 'fsh10', 'chr2 &jsh10', 'fat8 &lin1', 'pky10', 'tig1 &ppr30/.2', 'wtr11 &chr1', 'fsh12 &hat8', 'lin2 &fat8 &chr2', 'jsh14/.6 &pky8', 'nia1 &mky16/.4', 'tao1 &gho16/1 mky14/.8 fat5'] } },

  /* ── 第 4 站 鬼月普渡 ── */
  { id: '4-4', add: 1, world: 3, name: '送孤', coins: 350, hp: 1.45, slope: .5, unlock: [], hint: '妖怪從下面進來，路中間會分成兩邊', props: [{ k: 'pen', at: [4, 2] }],
    map: ['T..o.oo.', 'T.o#####', '..o#.o..', '.######.', 'o#oo..#o', '.#..oo#.', '.######.', '.oo#oo.T', 'T.o####.', '....o.#.'],
    edges: { a: { p: [[6, 10], [6, 8], [3, 8], [3, 6]], next: ['l', 'r'] }, l: { p: [[3, 6], [1, 6], [1, 3], [3, 3]], next: ['z'] }, r: { p: [[3, 6], [6, 6], [6, 3], [3, 3]], next: ['z'] }, z: { p: [[3, 3], [3, 1], [7, 1]] } }, spawns: ['a'],
    waves: ['gho20/.38', 'chr1 &mky14', 'jsh10 &wtr6', 'lin1 &hat9', 'fat7 &chr1', 'ppr36/.18 &hat7', 'fsh10 &chr2', 'pky9 &wtr6', 'fat8 &lin2', 'jsh13/.7 &chr2 mky12', 'fsh11 &hat11', 'fat9 &chr3 pky7'] },
  { id: '4-5', add: 1, world: 3, name: '供品剩一半', coins: 370, lives: 10, hp: 1.3, slope: .35, unlock: [], hint: '供品只有 10 份，一隻都不要放過', props: [{ k: 'chef', at: [6, 8] }],
    map: ['T.o#o..T', '..o#o...', '.######.', 'o#o#oo#o', '.#.#.o#.', 'o#o#o.#o', '.######.', '.oo#o...', 'T..###..', '...o.#.T'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['m', 'l', 'r'] }, m: { p: [[3, 2], [3, 6]], next: ['z'] }, l: { p: [[3, 2], [1, 2], [1, 6], [3, 6]], next: ['z'] }, r: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [5, 8], [5, 9]] } }, spawns: ['a'],
    waves: ['gho18/.4', 'jsh8 &gho8', 'lin1 &mky12', 'fat6 &chr1', 'wtr10 &ppr16', 'pky7 &hat6', 'fsh9 &lin1', 'fat7 &chr2', 'hat11 &jsh7', 'pky8 &wtr8', 'lin2 &fsh9 mky10', 'fat9 &chr2 jsh9'] },
  { id: '4-6', add: 1, world: 3, name: '兩張大嘴', coins: 390, hp: 1.6, boss: 1.2, slope: .65, unlock: [], hint: '虎姑婆會吼，饕餮會吃小妖怪。兩個一起來', props: [{ k: 'pen', at: [5, 5] }, { k: 'chef', at: [2, 6] }],
    map: ['T....o#.', '.####.#o', 'o#oo#o#.', '.#oo#.#o', 'o#..#o#.', '.#.o#.#o', 'o#.o..#.', '.#.o.o#.', '.######.', 'T..o..o.'],
    edges: { a: { p: [[6, -1], [6, 8], [1, 8], [1, 1], [4, 1], [4, 5]] } }, spawns: ['a'],
    waves: ['gho22/.33', 'hat11 &mky10', 'fsh11', 'chr2 &jsh11', 'fat9 &lin1', 'tig1 &ppr30/.2', 'pky11 &wtr5', 'fsh13 &hat9', 'kng2/6 &gho14', 'lin2 &fat9 &chr2', 'jsh16/.6 &pky9', 'hat14 &fsh10 mky12', 'tao1 &tig1 gho16/.9 mky12/.8 fat5'] },

  { id: '5-1', world: 4, name: '火車開進來', coins: 360, hp: 1.68, slope: .55, lift: [1.84, 2.18, 1.95, 1.95, 1.95, 1.9, 1.32, 1.72, 1.61, 1.55, 1.49], unlock: [], hint: '等妖怪走上鐵軌，再叫小火車載牠們回去', track: [[-1, 5], [8, 5]], props: [{ k: 'train', at: [0, 4] }],
    map: ['T#..hh.T', '.#oo.o..', 'o######.', '.oo..o#o', '...oo.#.', '=######=', '.#oo.oo.', 'o#.....T', '.######o', 'T.oo..#.'],
    edges: { a: { p: [[1, -1], [1, 2], [6, 2], [6, 5], [1, 5], [1, 8], [6, 8], [6, 9]] } }, spawns: ['a'],
    waves: ['gho20/.35', 'wug10', 'jsh10 &mky10', 'fat6 &wug10', 'hat12 &gho10', 'wug15/.35 &fsh6', 'pky8 &chr1', 'wtr12 &wug10', 'fat8 &lin1 mky16/.35', 'fsh10 &wug15', 'jsh14/.6 &hat10 fat6 &wug10'] },

  { id: '5-2', world: 4, name: '天燈滿天', coins: 380, hp: 1.75, slope: .45, lift: [1.78, 1.78, 1.56, 1.45, 1.17, 1.28, 1.12, 1.34, 1.45, 1.12, 1.17, 1.34], unlock: [], hint: '天燈仔直直飛向供桌，要在牠們飛過的地方擺攤位', track: [[4, -1], [4, 10]], props: [{ k: 'train', at: [5, 0] }, { k: 'pen', at: [3, 2] }],
    map: ['T.o.=..T', '########', '.oo.#oo.', 'T..o#o.T', 'T..o#o.T', '.T.o#o..', '.######.', 'o#oo=o#o', '.######.', 'T.o.#o.T'],
    edges: { a: { p: [[-1, 1], [4, 1]], next: ['m'] }, b: { p: [[8, 1], [4, 1]], next: ['m'] }, m: { p: [[4, 1], [4, 6]], next: ['l', 'r'] },
      l: { p: [[4, 6], [1, 6], [1, 8], [4, 8]], next: ['z'] }, r: { p: [[4, 6], [6, 6], [6, 8], [4, 8]], next: ['z'] }, z: { p: [[4, 8], [4, 9]] } }, spawns: ['a', 'b'],
    waves: ['mky18/.35', 'ltn8', 'jsh12 &wug10', 'ltn10 &fat5', 'hat12 &fsh6', 'pky8 &ltn8', 'wug20/.3 &chr2', 'ltn14/.8 &wtr10', 'fat8 &lin2', 'fsh12 &ltn10', 'jsh14/.6 &chr2 wug15', 'ltn18/.7 &fat8 hat12'] },

  { id: '5-3', world: 4, name: '蛇郎君提親', coins: 400, boss: 1.15, hp: 1.75, slope: .6, lift: [1.69, 1, 0.95, 0.62, 0.68, 0.78, 2.1, 1, 0.9, 1.2, 1.1, 1.2, 1.5], unlock: [], hint: '用甜的把蛇郎君引上鐵軌，再叫小火車', track: [[-1, 4], [8, 4]], props: [{ k: 'train', at: [0, 3] }, { k: 'chef', at: [3, 7] }],
    map: ['T.o..o..', '#######.', '.o#oo.#o', '.o#.oo#.', '==#####=', '.o#o.o.T', 'T.#####.', '..o.oo#o', '...####.', 'T.o#o.oT'],
    edges: { a: { p: [[-1, 1], [2, 1]], next: ['s', 'l'] }, s: { p: [[2, 1], [2, 4]], next: ['z'] }, l: { p: [[2, 1], [6, 1], [6, 4], [2, 4]], next: ['z'] },
      z: { p: [[2, 4], [2, 6], [6, 6], [6, 8], [3, 8], [3, 9]] } }, spawns: ['a'],
    waves: ['gho22/.33', 'wug15', 'ltn10 &mky12', 'jsh12 &chr2', 'fat8 &wug10', 'fsh12 &hat8', 'kng1 &ppr30/.2', 'pky10 &ltn8', 'wtr14 &lin2', 'wug20/.3 &fat8', 'jsh14/.6 &ltn12', 'hat14 &fsh8 chr2', 'snk1 &gho16/.9 mky14/.8 wug15'] },

  /* ── 第 5 站 鐵道老街 ── */
  { id: '5-4', add: 1, world: 4, name: '末班車', coins: 400, hp: 1.6, slope: .5, unlock: [], hint: '妖怪反過來走，會在鐵軌上走很長一段，算好再叫火車', track: [[-1, 5], [8, 5]], props: [{ k: 'train', at: [0, 4] }],
    map: ['T#..hh.T', '.#oo.o..', 'o######.', '.oo..o#o', '...oo.#.', '=######=', '.#oo.oo.', 'o#.....T', '.######o', 'T.oo..#.'],
    edges: { a: { p: [[6, 10], [6, 8], [1, 8], [1, 5], [6, 5], [6, 2], [1, 2], [1, 0]] } }, spawns: ['a'],
    waves: ['gho22/.33', 'wug15', 'jsh12 &mky10', 'fat8 &wug10', 'hat13 &gho12', 'fsh10 &wug15/.35', 'pky9 &chr2', 'wtr14 &wug10', 'fat9 &lin2 mky16/.35', 'fsh12 &wug20/.3', 'pky10 &hat12', 'jsh16/.6 &hat12 fat8 &wug15'] },
  { id: '5-5', add: 1, world: 4, name: '火車免費搭', coins: 420, free: 1, hp: 2.1, slope: .55, unlock: [], hint: '今天叫火車不用錢，但是妖怪比較多', track: [[4, -1], [4, 10]], props: [{ k: 'train', at: [5, 0] }],
    map: ['T.o.=..T', '########', '.oo.#oo.', 'T..o#o.T', 'T..o#o.T', '.T.o#o..', '.######.', 'o#oo=o#o', '.######.', 'T.o.#o.T'],
    edges: { a: { p: [[-1, 1], [4, 1]], next: ['m'] }, b: { p: [[8, 1], [4, 1]], next: ['m'] }, m: { p: [[4, 1], [4, 6]], next: ['l', 'r'] }, l: { p: [[4, 6], [1, 6], [1, 8], [4, 8]], next: ['z'] }, r: { p: [[4, 6], [6, 6], [6, 8], [4, 8]], next: ['z'] }, z: { p: [[4, 8], [4, 9]] } }, spawns: ['a', 'b'],
    waves: ['mky22/.3', 'jsh14 &gho12', 'wug25/.3', 'fat10 &hat8', 'fsh14 &mky12', 'pky10 &wug15', 'wtr16 &jsh8', 'ppr44/.15 &fat8', 'hat18/.6 &chr2', 'fsh16 &wug20/.3', 'jsh18/.55 &lin2 fat8', 'fat14 &hat16 &chr2 wug20/.3'] },
  { id: '5-6', add: 1, world: 4, name: '年獸搶親', coins: 440, hp: 1.55, boss: 1, slope: .55, unlock: [], hint: '蛇郎君愛吃甜的，年獸愛吃辣的，兩種都要帶', track: [[-1, 4], [8, 4]], props: [{ k: 'train', at: [0, 3] }, { k: 'chef', at: [3, 7] }],
    map: ['T.o..o..', '#######.', '.o#oo.#o', '.o#.oo#.', '==#####=', '.o#o.o.T', 'T.#####.', '..o.oo#o', '...####.', 'T.o#o.oT'],
    edges: { a: { p: [[-1, 1], [2, 1]], next: ['s', 'l'] }, s: { p: [[2, 1], [2, 4]], next: ['z'] }, l: { p: [[2, 1], [6, 1], [6, 4], [2, 4]], next: ['z'] }, z: { p: [[2, 4], [2, 6], [6, 6], [6, 8], [3, 8], [3, 9]] } }, spawns: ['a'],
    waves: ['gho24/.32', 'wug20/.4', 'ltn12 &mky14', 'jsh14 &chr2', 'fat9 &wug15', 'fsh13 &hat9', 'nia1 &ppr32/.2', 'pky11 &ltn10', 'wtr15 &lin2', 'tig1 &wug20/.3', 'jsh16/.6 &ltn12', 'hat16 &fsh10 chr2', 'snk1 &nia1 gho16/.9 mky14/.8 wug15'] },

  { id: '6-1', world: 5, name: '紅綠燈路口', coins: 400, hp: 1.74, slope: .55, lift: [1.84, 1.95, 2.3, 2.3, 2.3, 1.95, 1.26, 1.84, 1.61, 1.49, 1.61, 1.26], unlock: [], hint: '妖怪都擠在路口的時候，按紅燈', props: [{ k: 'light', at: [2, 7] }],
    map: ['hh..#..T', 'h..o#o..', '.oo.#oo.', '.######.', '.#oo#o#o', 'o#..#.#.', '.####o#o', '.o.oo.#.', 'T..####o', 'hh.#o.oT'],
    edges: { a: { p: [[4, -1], [4, 6], [1, 6], [1, 3], [6, 3], [6, 8], [3, 8], [3, 9]] } }, spawns: ['a'],
    waves: ['mky20/.33', 'otw8', 'jsh12 &ppr20', 'otw10 &gho12', 'fat8 &wug10', 'hat14 &otw6', 'fsh12 &chr2', 'otw14/.9 &mky14', 'pky10 &lin1', 'wtr14 &otw8', 'fat10 &wug15', 'otw16/.8 &jsh12 fsh8'] },

  { id: '6-2', world: 5, name: '大掃除', coins: 420, hp: 1.67, slope: .5, lift: [1.84, 2.18, 1.67, 1.15, 1.49, 1.67, 1.21, 1.32, 1.15, 1.21, 1.21, 1.44, 1.09], unlock: [], hint: '金魅會讓旁邊的妖怪不怕冰，先餵飽她', props: [{ k: 'light', at: [5, 5] }, { k: 'pen', at: [2, 6] }],
    map: ['.#.hh..T', 'o#oo...h', '.####o..', '.oo.#oo.', '.#######', 'o#oo..o.', '.#.oo..T', '.######.', 'T.o.oo#o', 'hh....#.'],
    edges: { a: { p: [[1, -1], [1, 2], [4, 2], [4, 4]], next: ['m'] }, b: { p: [[8, 4], [4, 4]], next: ['m'] }, m: { p: [[4, 4], [1, 4], [1, 7], [6, 7], [6, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho24/.3', 'jin1 &mky14', 'jsh14 &jin1', 'otw10 &ltn8', 'fat8 &jin2', 'hat14 &wug15', 'pky10 &jin1', 'ltn14/.8 &otw10', 'fsh14 &jin2', 'wtr14 &chr2 &lin1', 'otw16/.8 &jin2', 'wug25/.3 &fat8', 'jin3 &jsh16/.6 hat14 &otw10'] },

  { id: '6-3', world: 5, name: '地牛翻身', coins: 450, boss: 1.15, hp: 1.81, slope: .6, lift: [1.2, 1.3, 1.1, 0.95, 2.3, 1.5, 1.4, 2.4, 1.75, 1.55, 2.4, 1.9, 2.3, 1.8], unlock: [], hint: '地牛翻身會震歪攤位，點一下就扶正', props: [{ k: 'light', at: [7, 4] }, { k: 'chef', at: [4, 9] }],
    map: ['h#..o..T', '.#o.###.', 'o#oo#o#o', '.#..#.#.', 'o#oo###.', '.#.o#o#o', 'o#..#.#.', '.#oo#o#o', '.####.#.', 'T.o...#.'],
    edges: { a: { p: [[1, -1], [1, 8], [4, 8], [4, 4]], next: ['s', 'l'] }, s: { p: [[4, 4], [6, 4]], next: ['z'] }, l: { p: [[4, 4], [4, 1], [6, 1], [6, 4]], next: ['z'] }, z: { p: [[6, 4], [6, 9]] } }, spawns: ['a'],
    waves: ['otw10 &gho16/.4', 'wug20/.3 &jin1', 'ltn12 &jsh12', 'fat10 &chr2', 'tig1 &mky20/.35', 'hat16 &otw10', 'pky12 &jin2', 'nia1 &ppr40/.18', 'fsh14 &ltn12', 'otw18/.8 &lin2', 'snk1 &wug20/.4', 'jsh18/.6 &jin2 fat10', 'ltn18/.7 &hat16', 'niu1 &gho20/.9 otw12/.9 jin2 &fat8'] },

  /* ── 第 6 站 鬧區夜市 ── */
  { id: '6-4', add: 1, world: 5, name: '逆向行駛', coins: 440, hp: 1.75, slope: .5, unlock: [], hint: '妖怪反過來走，會經過路口兩次', props: [{ k: 'light', at: [2, 7] }],
    map: ['hh..#..T', 'h..o#o..', '.oo.#oo.', '.######.', '.#oo#o#o', 'o#..#.#.', '.####o#o', '.o.oo.#.', 'T..####o', 'hh.#o.oT'],
    edges: { a: { p: [[3, 10], [3, 8], [6, 8], [6, 3], [1, 3], [1, 6], [4, 6], [4, 0]] } }, spawns: ['a'],
    waves: ['mky22/.32', 'otw9 &gho8', 'jsh13 &ppr20', 'otw11 &jin1', 'fat9 &wug12', 'hat15 &otw7', 'fsh13 &chr2', 'otw15/.9 &mky14', 'pky11 &jin2', 'wtr15 &otw9', 'fat11 &wug15', 'otw18/.8 &jsh13 fsh9'] },
  { id: '6-5', add: 1, world: 5, name: '攤位不能太高級', coins: 460, cap: 2, hp: 2.1, slope: .4, unlock: [], hint: '這關攤位最多升到 2 級，多擺幾台', props: [{ k: 'light', at: [5, 5] }, { k: 'pen', at: [2, 6] }],
    map: ['.#.hh..T', 'o#oo...h', '.####o..', '.oo.#oo.', '.#######', 'o#oo..o.', '.#.oo..T', '.######.', 'T.o.oo#o', 'hh....#.'],
    edges: { a: { p: [[1, -1], [1, 2], [4, 2], [4, 4]], next: ['m'] }, b: { p: [[8, 4], [4, 4]], next: ['m'] }, m: { p: [[4, 4], [1, 4], [1, 7], [6, 7], [6, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho22/.33', 'mky18/.35', 'jsh10 &gho8', 'ppr40/.16 &otw5', 'fat7 &mky10', 'hat11 &wug10', 'otw10 &jin1', 'fsh10 &ppr20', 'wtr12 &hat8', 'fat8 &wug15', 'otw12 &jsh10', 'fat9 &hat10 &jin1 mky14'] },
  { id: '6-6', add: 1, world: 5, name: '地牛踩到饕餮', coins: 480, hp: 2.5, boss: 1.55, slope: .55, unlock: [], hint: '饕餮先到，地牛後到。攤位歪掉就點一下', props: [{ k: 'light', at: [7, 4] }, { k: 'chef', at: [4, 9] }],
    map: ['h#..o..T', '.#o.###.', 'o#oo#o#o', '.#..#.#.', 'o#oo###.', '.#.o#o#o', 'o#..#.#.', '.#oo#o#o', '.####.#.', 'T.o...#.'],
    edges: { a: { p: [[1, -1], [1, 8], [4, 8], [4, 4]], next: ['s', 'l'] }, s: { p: [[4, 4], [6, 4]], next: ['z'] }, l: { p: [[4, 4], [4, 1], [6, 1], [6, 4]], next: ['z'] }, z: { p: [[6, 4], [6, 9]] } }, spawns: ['a'],
    waves: ['otw11 &gho16/.4', 'wug20/.3 &jin1', 'ltn13 &jsh13', 'fat11 &chr2', 'tig1 &mky20/.35', 'hat17 &otw11', 'pky13 &jin2', 'snk1 &ppr40/.18', 'fsh15 &ltn13', 'otw19/.8 &lin2', 'nia1 &wug25/.35', 'jsh19/.6 &jin2 fat11', 'ltn18/.7 &hat18', 'tao1 &niu1 gho20/.9 otw12/.9 &fat8'] },

  { id: '7-1', world: 6, name: '白霧茫茫', coins: 460, hp: 1.5, slope: .55, lift: [2, 1.27, 1.8, 2.18, 1.27, 1.63, 1.8, 1.9, 0.99, 1, 1.04, 1.17], unlock: ['egg'], hint: '有霧的時候攤位範圍會變小，付錢開風扇就能吹散', fog: 1, pools: [[4, 2], [3, 6]], props: [{ k: 'fan', at: [2, 3] }],
    map: ['T.o.o#oT', '.#####oh', 'o#oo....', '.#.oo.o.', 'o######.', '.o..oo#o', 'T.o.oo#.', '..#####.', '.o#oo...', 'T.#..hhT'],
    edges: { a: { p: [[5, -1], [5, 1], [1, 1], [1, 4], [6, 4], [6, 7], [2, 7], [2, 9]] } }, spawns: ['a'],
    waves: ['gho24/.3', 'ons6', 'mky18/.33 &ppr20', 'ons8 &gho12', 'jsh14 &hat8', 'fat8 &ons6', 'otw12 &wug10', 'ons12/.9 &mky14', 'pky10 &chr2', 'fsh14 &ons8', 'wtr14 &lin2 hat12', 'ons16/.8 &fat8 jsh12'] },

  { id: '7-2', world: 6, name: '湯屋分流', coins: 480, hp: 1.5, slope: .5, lift: [2, 0.95, 2.6, 0.66, 1.06, 1.65, 1.16, 1.35, 1.18, 1.06, 2.23, 1.55, 0.75], unlock: [], hint: '近路上有溫泉池，把泡湯鬼引去走遠路', fog: 1, pools: [[6, 3], [3, 7]], props: [{ k: 'fan', at: [6, 5] }, { k: 'pen', at: [4, 3] }],
    map: ['.o..o.oT', '.#######', 'o#.oo#o.', '.#oo.#..', 'o#####o.', '.o.oo#..', 'T.####o.', '.o#.o.oh', '..#####.', 'Th.oo.#.'],
    edges: { a: { p: [[8, 1], [5, 1]], next: ['s', 'l'] }, s: { p: [[5, 1], [5, 4]], next: ['z'] }, l: { p: [[5, 1], [1, 1], [1, 4], [5, 4]], next: ['z'] },
      z: { p: [[5, 4], [5, 6], [2, 6], [2, 8], [6, 8], [6, 9]] } }, spawns: ['a'],
    waves: ['mky22/.3', 'ons10', 'ppr40/.16 &hat8', 'ltn10 &ons8', 'jsh14 &chr2', 'fat10 &wug10', 'ons14/.8 &jin1', 'pky12 &hat10', 'otw14/.9 &ltn10', 'fsh14 &ons10', 'wug25/.3 &lin2', 'wtr16 &jin2 fat8', 'ons18/.7 &hat14 &chr2 fsh10'] },

  { id: '7-3', world: 6, name: '鱸鰻翻湯', coins: 500, hp: 1.5, slope: .6, lift: [2, 1.97, 0.6, 1.55, 2.6, 1.86, 2.6, 1.67, 2.05, 2.6, 1.51, 2.6], unlock: [], hint: '鱸鰻精一噴熱氣，馬上開風扇吹掉', fog: 1, pools: [[4, 2], [3, 7]], props: [{ k: 'fan', at: [5, 4] }, { k: 'chef', at: [4, 6] }],
    map: ['T.o..o#.', '.######.', 'o#oo.o..', '.####o.o', '..oo#.#.', '.####o#o', 'o#oo..#.', '.#o.oo#o', '.######.', 'T.o....T'],
    edges: { a: { p: [[6, -1], [6, 1], [1, 1], [1, 3], [4, 3], [4, 5], [1, 5], [1, 8], [6, 8], [6, 4]] } }, spawns: ['a'],
    waves: ['ons12 &gho16/.4', 'hat14 &wug15', 'ltn12 &jsh12', 'ons14/.8 &chr2', 'tao1 &mky20/.35', 'otw14 &jin1', 'nia1 &ppr40/.18', 'fsh16 &ons10', 'wtr16 &lin2 &hat10', 'niu1 &gho20/.5', 'ons20/.7 &ltn14 &chr2', 'eel1 &ons10/1.2 mky16/.7 otw10/.9 &fat8'],
    was: { lift: [2, 1.97, 0.6, 1.55, 2.6, 1.86, 1.89, 2.6, 1.67, 2.05, 2.6, 2.43, 1.51, 2.6], waves: ['ons12 &gho16/.4', 'hat14 &wug15', 'ltn12 &jsh12', 'ons14/.8 &chr2', 'tao1 &mky20/.35', 'otw14 &jin1', 'pky12 &fat8', 'nia1 &ppr40/.18', 'fsh16 &ons10', 'wtr16 &lin2 &hat10', 'niu1 &gho20/.5', 'jsh18/.6 &jin2 fat10', 'ons20/.7 &ltn14 &chr2', 'eel1 &ons10/1.2 mky16/.7 otw10/.9 &fat8'] } },
  /* ── 第 7 站 溫泉老街 ── */
  { id: '7-4', add: 1, world: 6, name: '泡完再走一次', coins: 500, hp: 2.15, slope: .5, unlock: [], hint: '泡湯鬼從下面來，兩個溫泉旁邊都要有攤位', fog: 1, pools: [[4, 2], [3, 6]], props: [{ k: 'fan', at: [2, 3] }],
    map: ['T.o.o#oT', '.#####oh', 'o#oo....', '.#.oo.o.', 'o######.', '.o..oo#o', 'T.o.oo#.', '..#####.', '.o#oo...', 'T.#..hhT'],
    edges: { a: { p: [[2, 10], [2, 7], [6, 7], [6, 4], [1, 4], [1, 1], [5, 1], [5, 0]] } }, spawns: ['a'],
    waves: ['gho26/.3', 'ons8', 'mky20/.32 &ppr20', 'ons10 &gho12', 'jsh15 &hat9', 'fat9 &ons7', 'otw13 &wug12', 'ons14/.9 &mky14', 'pky11 &chr2', 'fsh15 &ons9', 'wtr15 &lin2 hat13', 'ons18/.8 &fat9 jsh13'] },
  { id: '7-5', add: 1, world: 6, name: '霧濃到看不見', coins: 520, fog: 2, hp: 1.35, slope: .4, unlock: [], hint: '今天的霧特別濃，攤位要貼著路擺，風扇要一直開', pools: [[6, 3], [3, 7]], props: [{ k: 'fan', at: [6, 5] }, { k: 'pen', at: [4, 3] }],
    map: ['.o..o.oT', '.#######', 'o#.oo#o.', '.#oo.#..', 'o#####o.', '.o.oo#..', 'T.####o.', '.o#.o.oh', '..#####.', 'Th.oo.#.'],
    edges: { a: { p: [[8, 1], [5, 1]], next: ['s', 'l'] }, s: { p: [[5, 1], [5, 4]], next: ['z'] }, l: { p: [[5, 1], [1, 1], [1, 4], [5, 4]], next: ['z'] }, z: { p: [[5, 4], [5, 6], [2, 6], [2, 8], [6, 8], [6, 9]] } }, spawns: ['a'],
    waves: ['mky22/.3', 'ons10', 'ppr40/.16 &hat8', 'jsh13 &ons7', 'ltn10 &chr2', 'fat10 &wug10', 'ons14/.8 &jin1', 'pky11 &hat10', 'otw13 &ltn9', 'fsh13 &ons9', 'wug25/.3 &lin2', 'wtr15 &jin1 fat8', 'ons17/.7 &hat13 &chr2 fsh9'] },
  { id: '7-6', add: 1, world: 6, name: '湯池太擠了', coins: 540, hp: 1.9, boss: 1.2, slope: .55, unlock: [], hint: '地牛和鱸鰻精一起來泡湯。熱氣用風扇吹，攤位歪了點一下', fog: 1, pools: [[4, 2], [3, 7]], props: [{ k: 'fan', at: [5, 4] }, { k: 'chef', at: [4, 6] }],
    map: ['T.o..o#.', '.######.', 'o#oo.o..', '.####o.o', '..oo#.#.', '.####o#o', 'o#oo..#.', '.#o.oo#o', '.######.', 'T.o....T'],
    edges: { a: { p: [[6, -1], [6, 1], [1, 1], [1, 3], [4, 3], [4, 5], [1, 5], [1, 8], [6, 8], [6, 4]] } }, spawns: ['a'],
    waves: ['ons13 &gho16/.4', 'hat15 &wug15', 'ltn13 &jsh13', 'ons15/.8 &chr2', 'snk1 &mky20/.35', 'otw15 &jin1', 'pky13 &fat9', 'tao1 &ppr40/.18', 'fsh17 &ons11', 'wtr17 &lin2 &hat11', 'nia1 &tig1 gho20/.5', 'jsh19/.6 &jin2 fat11', 'ons21/.7 &ltn15 &chr2', 'eel1 &niu1 ons10/1.2 mky16/.7 &fat8'] },

  /* 第 8 站：雨港廟口。陣雨＋水母鬼＋鯊魚巨嘴。12/29 試玩太簡單：食量 1.6 → 1.9，頭目再 ×1.2 */
  { id: '8-1', world: 7, name: '雨港夜市', coins: 520, hp: 1.54, slope: .55, lift: [2, 1.27, 1.8, 1.9, 1.16, 1.63, 1.8, 1.9, 0.99, 1, 1.04, 1.17], unlock: [], hint: '下大雨的時候路很滑，妖怪會走比較快；麻辣鍋燒的時間也會變短', rain: 1, props: [{ k: 'pen', at: [3, 1] }],
    map: ['W#o...hh', 'W#o....T', 'W#ooooo.', 'W######.', 'Wo.oo.#o', 'W.o..o#.', 'Wo#####.', 'W.#oo.o.', 'Wo#o...T', 'T.#.hh..'],
    edges: { a: { p: [[1, -1], [1, 3], [6, 3], [6, 6], [2, 6], [2, 9]] } }, spawns: ['a'],
    waves: ['gho24/.3', 'jlf6', 'mky18/.33 &ppr20', 'jlf8 &gho12', 'jsh14 &hat8', 'fat8 &jlf6', 'otw12 &wug10', 'jlf12/.9 &mky14', 'pky10 &chr2', 'fsh14 &jlf8', 'wtr14 &lin2 hat12', 'jlf16/.8 &fat8 jsh12'] },

  { id: '8-2', world: 7, name: '兩條巷子', coins: 540, hp: 1.59, slope: .5, lift: [2, 0.95, 2.6, 0.66, 1.06, 1.65, 1.16, 1.35, 1.18, 1.06, 2.23, 1.55, 0.75], unlock: [], hint: '水母鬼愛吃鹹的，用鹹的攤位把牠們引去走遠的那條巷子', rain: 1, props: [{ k: 'light', at: [4, 4] }],
    map: ['T.o#o.hh', '..o#.oo.', '..o####o', '..o#oo#o', 'W.o#.o#o', 'W.o#oo#o', 'W.o####.', 'Wo.#.oo.', 'W###o..T', 'WTo..hhT'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['s', 'l'] }, s: { p: [[3, 2], [3, 6]], next: ['z'] }, l: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [1, 8]] } }, spawns: ['a'],
    waves: ['mky22/.3', 'jlf10', 'ppr40/.16 &hat8', 'ltn10 &jlf8', 'jsh14 &chr2', 'fat10 &wug10', 'jlf14/.8 &jin1', 'pky12 &hat10', 'otw14/.9 &ltn10', 'fsh14 &jlf10', 'wug25/.3 &lin2', 'wtr16 &jin2 fat8', 'jlf18/.7 &hat14 &chr2 fsh10'] },

  { id: '8-3', world: 7, name: '鯊魚上岸', coins: 560, boss: 1.2, hp: 1.9, slope: .6, lift: [2, 1.97, 0.6, 1.55, 2.6, 1.86, 1.89, 2.6, 1.67, 2.05, 2.6, 2.43, 1.51, 2.6], unlock: [], hint: '鯊魚巨嘴會潛進水裡，帶糖葫蘆或溫泉蛋才餵得到', rain: 1, props: [{ k: 'chef', at: [2, 3] }],
    map: ['T.o.oo#W', '.######W', 'o#oo.o.W', '.#.oo.oW', 'o######W', '.o.oo.#W', 'T.oo.o#W', '.######W', 'o#.oo.oW', '.#..hhTW'],
    edges: { a: { p: [[6, -1], [6, 1], [1, 1], [1, 4], [6, 4], [6, 7], [1, 7], [1, 9]] } }, spawns: ['a'],
    waves: ['jlf12 &gho16/.4', 'hat14 &wug15', 'ltn12 &jsh12', 'jlf14/.8 &chr2', 'tao1 &mky20/.35', 'otw14 &jin1', 'pky12 &fat8', 'nia1 &ppr40/.18', 'fsh16 &jlf10', 'wtr16 &lin2 &hat10', 'niu1 &gho20/.5', 'jsh18/.6 &jin2 fat10', 'jlf20/.7 &ltn14 &chr2', 'shk1 &jlf10/1.2 mky16/.7 otw10/.9 &fat8'] },

  /* 8-4～8-6：沿用 8-1～8-3 的地圖，換走法和玩法 */
  { id: '8-4', world: 7, name: '逆風回港', coins: 540, hp: 1.65, slope: .55, lift: [2, 1.27, 1.8, 2.18, 1.27, 1.52, 1.8, 1.75, 0.99, 1, 1.04, 1.17], unlock: [], hint: '妖怪這次從港邊往回走，攤位要整個重新排', rain: 1, props: [{ k: 'pen', at: [3, 1] }],
    map: ['W#o...hh', 'W#o....T', 'W#ooooo.', 'W######.', 'Wo.oo.#o', 'W.o..o#.', 'Wo#####.', 'W.#oo.o.', 'Wo#o...T', 'T.#.hh..'],
    edges: { a: { p: [[2, 10], [2, 6], [6, 6], [6, 3], [1, 3], [1, 0]] } }, spawns: ['a'],
    waves: ['mky22/.3', 'jlf10', 'ltn12 &gho12', 'jlf12/.9 &ppr30/.2', 'hat14 &jsh10', 'fat10 &jlf8', 'wug20/.3 &otw10', 'jlf14/.8 &ltn10', 'pky12 &chr2', 'fsh14 &jlf12', 'wtr16 &lin2 &jin1', 'jlf18/.7 &fat10 &ltn12'] },

  { id: '8-5', world: 7, name: '整夜大雨', coins: 560, hp: 1.5, slope: .5, lift: [2, 0.95, 2.6, 0.66, 1.06, 1.65, 1.16, 1.35, 1.18, 1.06, 2.23, 1.55, 0.75], unlock: [], hint: '整關都在下大雨：妖怪一直走比較快，麻辣鍋燒不久，多帶剉冰和汽水', rain: 1, storm: 1, props: [{ k: 'light', at: [4, 4] }],
    map: ['T.o#o.hh', '..o#.oo.', '..o####o', '..o#oo#o', 'W.o#.o#o', 'W.o#oo#o', 'W.o####.', 'Wo.#.oo.', 'W###o..T', 'WTo..hhT'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['s', 'l'] }, s: { p: [[3, 2], [3, 6]], next: ['z'] }, l: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [1, 8]] } }, spawns: ['a'],
    waves: ['gho24/.3', 'jlf10 &mky12', 'ppr40/.16 &hat8', 'jlf12 &otw10', 'jsh14 &chr2', 'fat10 &wug12', 'jlf16/.8 &jin1', 'pky12 &hat12', 'otw14/.9 &ltn12', 'fsh14 &jlf12', 'wug25/.3 &lin2', 'wtr16 &jin2 fat8', 'jlf20/.7 &hat14 &chr2 fsh10'] },

  { id: '8-6', world: 7, name: '頭目大遊行', coins: 600, boss: 1.15, hp: 1.9, slope: .6, lift: [2, 1.6, 1.8, 1.4, 1.9, 1.4, 2, 1.4, 2.2, 1.4, 1.6, 1.8], unlock: [], hint: '一關裡來好幾個頭目，最後兩隻鯊魚巨嘴一起上岸', rain: 1, props: [{ k: 'chef', at: [2, 3] }],
    map: ['T.o.oo#W', '.######W', 'o#oo.o.W', '.#.oo.oW', 'o######W', '.o.oo.#W', 'T.oo.o#W', '.######W', 'o#.oo.oW', '.#..hhTW'],
    edges: { a: { p: [[6, -1], [6, 1], [1, 1], [1, 4], [6, 4], [6, 7], [1, 7], [1, 9]] } }, spawns: ['a'],
    waves: ['jlf14 &gho16/.4', 'tig1 &mky16/.35', 'jlf16/.8 &hat12', 'nia1 &ppr40/.18', 'fsh16 &jlf12', 'snk1 &wug20/.4', 'otw16/.8 &jin2', 'niu1 &gho20/.5', 'jlf20/.7 &ltn14 &chr2', 'eel1 &jlf12/1.2 fat8', 'jsh18/.6 &hat14 &jlf12', 'shk2/9 &jlf14/1 mky18/.6 otw10/.9'] },
];

/* 無盡模式專用地圖 */
const ENDLESS = { id: 'endless', world: 0, name: '不夜城', coins: 280, hp: 1.2, slope: .4, grow: 1.08, unlock: [], hint: '沒有終點，看你能撐幾波', props: [{ k: 'pen', at: [5, 3] }, { k: 'chef', at: [2, 5] }], endless: true,
  map: ['.#..oo.T', 'o######.', '..o.#o#o', '.oo.#.#.', '.######.', 'o#.oo.o.', '.######.', 'o#oo.o#o', '.######.', 'T.o.#o..'],
  edges: { a: { p: [[1, -1], [1, 1], [4, 1]], next: ['s', 'l'] }, s: { p: [[4, 1], [4, 4]], next: ['m'] },
    l: { p: [[4, 1], [6, 1], [6, 4], [4, 4]], next: ['m'] }, m: { p: [[4, 4], [1, 4], [1, 6]], next: ['t', 'g'] },
    t: { p: [[1, 6], [1, 8], [4, 8]], next: ['z'] }, g: { p: [[1, 6], [6, 6], [6, 8], [4, 8]], next: ['z'] }, z: { p: [[4, 8], [4, 9]] } }, spawns: ['a'], waves: [] };

/* 今日特餐：每天固定抽兩個條件 */
const DAILY_MODS = [
  { id: 'rushhour', name: '尖峰時段', desc: '妖怪走路快 15%', foeSpd: .15, bonus: 40 },
  { id: 'bighungry', name: '食量全開', desc: '妖怪食量 +20%，更難餵飽', foeHp: .2, bonus: 40 },
  { id: 'poor', name: '本錢不夠', desc: '開局少 60 元', coins: -60, bonus: 30 },
  { id: 'nohero', name: '英雄排休', desc: '英雄不能上場', noHero: true, bonus: 50 },
  { id: 'coupon', name: '全面八折', desc: '擺攤位和升級都便宜 20%', price: -.2, bonus: 10 },
  { id: 'flavor', name: '口味強烈', desc: '給愛吃的威力多 60%，給討厭的只剩一半', taste: true, bonus: 20 },
  { id: 'reactor', name: '套餐日', desc: '口味組合的效果 +80%', react: .8, bonus: 10 },
  { id: 'fragile', name: '供品有限', desc: '供品只有 10 份', lives: 10, bonus: 40 },
];

/* ───────── 造型（純外觀，不影響強度）───────── */
const SKINS = {
  grove27: { name:'螢火之森', desc:'百鬼夜行與森林迷蹤全過，永久保留。', price:-1, seasonal:1 },
  spark27: { name:'星光夜市', desc:'夜市挑戰三關全過，永久保留。', price:-1, seasonal:1 },
  lantern27: { name: '走馬燈', desc: '元宵兩關各蓋一印，永久保留。', price: -1, seasonal: 1 },
  luckyred: { name: '開運紅包', desc: '年獸回來了！春節活動過關後永久保留。', price: -1, seasonal: 1 },
  classic: { name: '傳統帆布', desc: '紅白條紋，越舊越有味道。', price: 0 },
  katsi:   { name: '茄芷袋', desc: '阿嬤的買菜袋，紅藍綠條紋。', price: 300 },
  floral:  { name: '客家花布', desc: '大紅底牡丹花，喜氣洋洋。', price: 450 },
  tile:    { name: '老磁磚', desc: '浴室同款馬賽克，涼涼的。', price: 600 },
  pine:    { name: '鳳梨田', desc: '旺來旺來，生意一直來。', price: 700 },
  slip:    { name: '藍白拖', desc: '跟阿公出門買菜穿的同一款。', price: 800 },
  bear:    { name: '台灣黑熊', desc: '胸口有一個 V，拍照不用比手勢。', price: 1000 },
  milk:    { name: '黑糖虎紋', desc: '黑糖流下來，看了口會渴。', price: 1200 },
  neon:    { name: '霓虹招牌', desc: '整晚都亮著，隔壁攤有意見。', price: 1500 },
  peach:   { name: '大壽桃', desc: '通行證 30 級的禮物，不用花錢。阿嬤親手縫的。', price: -1, lv: 30 },
  gold:    { name: '廟會金紙', desc: '通行證限定。貼滿金箔，財神路過都回頭。', price: -1 },
};

/* 新花色的圖案：[顏色, 路徑] 是填色，[顏色, 路徑, 粗細, 透明度] 是線條。tools/skins.js 用同一份做出精緻版的圖 */
const PATTERN = {
  grove27: [['#103b46','M-40 -86H40V-35H-40Z'],['#24c49f','M-36 -76Q-20 -75 -19 -55Q-32 -56 -36 -76M32 -77Q14 -72 16 -54Q31 -59 32 -77M-10 -78Q5 -79 9 -61Q-4 -63 -10 -78'],['#fff592','M-15 -73l3 5 5 2 -5 2 -3 5 -2 -5 -5 -2 5 -2Z M12 -79l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2Z M0 -61l4 4 -4 4 -4 -4Z']],
  spark27: [['#432979','M-40 -86H40V-35H-40Z'],['#1ec5b2','M-32 -77L-16 -52L0 -77L16 -52L32 -77',4,1],['#ffe461','M0 -76L3 -69L10 -68L5 -63L6 -56L0 -59L-6 -56L-5 -63L-10 -68L-3 -69Z M-23 -70l5 5 -5 5 -5 -5Z M23 -70l5 5 -5 5 -5 -5Z']],
  lantern27: [['#174357','M-40 -86H40V-35H-40Z'], ['#ffdc70','M-32 -74 Q0 -58 32 -74',2,1], ['#f5433d','M-27 -69h10v10h-10Z M-7 -65h14v12H-7Z M17 -69h10v10H17Z'], ['#ffe080','M-22 -69v12 M0 -66v15 M22 -69v12',2,1]],
  luckyred: [['#be1e27','M-40 -82H40V-38H-40Z'],['#f74432','M-35 -78H35L0 -59Z'],['#ffd766','M-33 -76L0 -59L33 -76 M-36 -60H36',1.7,1],['#ffcc44','M-8 -68L0 -76L8 -68L0 -60Z M-26 -69L-21 -74L-16 -69L-21 -64Z M26 -69L21 -74L16 -69L21 -64Z'],['#b32323','M-2 -70H2V-66H-2Z']],
  pine: [['#f6b32f', 'M-40,-81H40V-41H-40Z'], ['#c8741d', 'M-74,-81l34,40M-40,-81l-34,40M-64,-81l34,40M-30,-81l-34,40M-54,-81l34,40M-20,-81l-34,40M-44,-81l34,40M-10,-81l-34,40M-34,-81l34,40M0,-81l-34,40M-24,-81l34,40M10,-81l-34,40M-14,-81l34,40M20,-81l-34,40M-4,-81l34,40M30,-81l-34,40M6,-81l34,40M40,-81l-34,40M16,-81l34,40M50,-81l-34,40M26,-81l34,40M60,-81l-34,40M36,-81l34,40M70,-81l-34,40', 1.5], ['#ffe39a', 'M-37.15,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-27.15,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-17.15,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-7.15,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM2.85,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM12.85,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM22.85,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM32.85,-69.3a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-32.15,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-22.15,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-12.15,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-2.15,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM7.85,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM17.85,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM27.85,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM37.85,-63.4a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-37.15,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-27.15,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-17.15,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM-7.15,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM2.85,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM12.85,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM22.85,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0ZM32.85,-57.5a1.15,1.15 0 1 0 2.3,0a1.15,1.15 0 1 0 -2.3,0Z'], ['#2f8f46', 'M-34,-80H34L31,-70.5L27.500,-76L24,-70L20,-76L16.500,-70L12.500,-76L8.500,-70L4.500,-76L.5,-70L-3.500,-76L-7.500,-70L-11.500,-76L-15.500,-70L-19.500,-76L-23.500,-70L-27,-76L-31,-70.500Z'], ['#7cc35a', 'M24,-70l-1.200,-8M8.500,-70l-1.200,-8M-7.500,-70l-1,-8M-23.500,-70l-1,-8', 1]],
  slip: [['#3f86dd', 'M-40,-81H40V-41H-40Z'], ['#78b2f0', 'M-40,-59.500H40V-56H-40Z'], ['#ffffff', 'M-29.4,-66.3a3.4,6.8 0 1 0 6.8,0a3.4,6.8 0 1 0 -6.8,0ZM-21.4,-66.3a3.4,6.8 0 1 0 6.8,0a3.4,6.8 0 1 0 -6.8,0Z'], ['#1d4fa3', 'M-29,-65.5q.7,-4.700 3,-5q2.300,.3 3,5M-21,-65.5q.7,-4.700 3,-5q2.300,.3 3,5', 2.2], ['#ffffff', 'M-7.4,-65a3.4,6.8 0 1 0 6.8,0a3.4,6.8 0 1 0 -6.8,0ZM0.6,-65a3.4,6.8 0 1 0 6.8,0a3.4,6.8 0 1 0 -6.8,0Z'], ['#1d4fa3', 'M-7,-64.2q.7,-4.700 3,-5q2.300,.3 3,5M1,-64.2q.7,-4.700 3,-5q2.300,.3 3,5', 2.2], ['#ffffff', 'M14.6,-66.3a3.4,6.8 0 1 0 6.8,0a3.4,6.8 0 1 0 -6.8,0ZM22.6,-66.3a3.4,6.8 0 1 0 6.8,0a3.4,6.8 0 1 0 -6.8,0Z'], ['#1d4fa3', 'M15,-65.5q.7,-4.700 3,-5q2.300,.3 3,5M23,-65.5q.7,-4.700 3,-5q2.300,.3 3,5', 2.2]],
  bear: [['#35303f', 'M-40,-81H40V-41H-40Z'], ['#fff6df', 'M-17,-79Q-8,-66 0,-60.500Q8,-66 17,-79H9.500Q5,-71.500 0,-67.500Q-5,-71.500 -9.500,-79Z'], ['#8b8199', 'M-24.5,-64.4a2.5,2 0 1 0 5.0,0a2.5,2 0 1 0 -5.0,0ZM-25.7,-67.2a1,1 0 1 0 2,0a1,1 0 1 0 -2,0ZM-24.0,-68.6a1.05,1.05 0 1 0 2.1,0a1.05,1.05 0 1 0 -2.1,0ZM-22.1,-68.6a1.05,1.05 0 1 0 2.1,0a1.05,1.05 0 1 0 -2.1,0ZM-20.3,-67.2a1,1 0 1 0 2,0a1,1 0 1 0 -2,0ZM20.0,-64.4a2.5,2 0 1 0 5.0,0a2.5,2 0 1 0 -5.0,0ZM18.8,-67.2a1,1 0 1 0 2,0a1,1 0 1 0 -2,0ZM20.5,-68.6a1.05,1.05 0 1 0 2.1,0a1.05,1.05 0 1 0 -2.1,0ZM22.4,-68.6a1.05,1.05 0 1 0 2.1,0a1.05,1.05 0 1 0 -2.1,0ZM24.2,-67.2a1,1 0 1 0 2,0a1,1 0 1 0 -2,0ZM-32.5,-59.22a2.0,1.6 0 1 0 4.0,0a2.0,1.6 0 1 0 -4.0,0ZM-33.46,-61.46a0.8,0.8 0 1 0 1.6,0a0.8,0.8 0 1 0 -1.6,0ZM-32.1,-62.58a0.8400000000000001,0.8400000000000001 0 1 0 1.68,0a0.8400000000000001,0.8400000000000001 0 1 0 -1.68,0ZM-30.58,-62.58a0.8400000000000001,0.8400000000000001 0 1 0 1.68,0a0.8400000000000001,0.8400000000000001 0 1 0 -1.68,0ZM-29.14,-61.46a0.8,0.8 0 1 0 1.6,0a0.8,0.8 0 1 0 -1.6,0ZM29.0,-59.22a2.0,1.6 0 1 0 4.0,0a2.0,1.6 0 1 0 -4.0,0ZM28.04,-61.46a0.8,0.8 0 1 0 1.6,0a0.8,0.8 0 1 0 -1.6,0ZM29.4,-62.58a0.8400000000000001,0.8400000000000001 0 1 0 1.68,0a0.8400000000000001,0.8400000000000001 0 1 0 -1.68,0ZM30.92,-62.58a0.8400000000000001,0.8400000000000001 0 1 0 1.68,0a0.8400000000000001,0.8400000000000001 0 1 0 -1.68,0ZM32.36,-61.46a0.8,0.8 0 1 0 1.6,0a0.8,0.8 0 1 0 -1.6,0Z']],
  milk: [['#fdf0da', 'M-40,-81H40V-41H-40Z'], ['#c98a52', 'M-40,-81H40V-70Q36,-62 33,-68Q30,-74 27,-66Q24,-59 21,-68Q18,-74 15,-67Q12,-60.500 9,-69Q6,-74 3,-66Q0,-59 -3,-68Q-6,-74 -9,-67Q-12,-60 -15,-68Q-18,-74 -21,-66Q-24,-59 -27,-68Q-30,-74 -33,-67Q-36,-62 -40,-70Z'], ['#6d3a1d', 'M-40,-81H40V-73Q37,-66 34,-72Q31,-76 27.500,-70Q24,-63 21,-72Q18,-76 15,-71Q12,-65 9,-73Q6,-76 3,-70Q0,-63 -3,-72Q-6,-76 -9,-71Q-12,-64 -15,-72Q-18,-76 -21,-70Q-24,-63 -27,-72Q-30,-76 -33,-71Q-36,-66 -40,-73Z'], ['#3a2020', 'M-30.9,-59.6a1.9,1.9 0 1 0 3.8,0a1.9,1.9 0 1 0 -3.8,0ZM-19.4,-60a1.9,1.9 0 1 0 3.8,0a1.9,1.9 0 1 0 -3.8,0ZM-7.9,-59.4a1.9,1.9 0 1 0 3.8,0a1.9,1.9 0 1 0 -3.8,0ZM4.1,-60a1.9,1.9 0 1 0 3.8,0a1.9,1.9 0 1 0 -3.8,0ZM15.6,-59.4a1.9,1.9 0 1 0 3.8,0a1.9,1.9 0 1 0 -3.8,0ZM27.6,-60a1.9,1.9 0 1 0 3.8,0a1.9,1.9 0 1 0 -3.8,0Z']],
  neon: [['#2a1c5c', 'M-40,-81H40V-41H-40Z'], ['#ff4fa8', 'M-35,-61.500L-26,-68L-17,-61.500L-8.700,-68L0,-61.500L8.700,-68L17,-61.500L26,-68L35,-61.500', 4.6, 0.35], ['#ff8fcb', 'M-35,-61.500L-26,-68L-17,-61.500L-8.700,-68L0,-61.500L8.700,-68L17,-61.500L26,-68L35,-61.500', 1.7], ['#35d6ff', 'M-29,-73.500H29', 4, 0.35], ['#a6f1ff', 'M-29,-73.500H29', 1.5], ['#ffe45c', 'M-17,-71.5L-16.1,-69.4L-14,-68.5L-16.1,-67.6L-17,-65.5L-17.9,-67.6L-20,-68.5L-17.9,-69.4ZM0,-71.5L0.9,-69.4L3,-68.5L0.9,-67.6L0,-65.5L-0.9,-67.6L-3,-68.5L-0.9,-69.4ZM17,-71.5L17.9,-69.4L20,-68.5L17.9,-67.6L17,-65.5L16.1,-67.6L14,-68.5L16.1,-69.4Z']],
  peach: [['#fff1df', 'M-40,-81H40V-41H-40Z'], ['#4aa25a', 'M-25,-59.9q-6.500,1.500 -8,-3q5,-1.500 8,3q3,-4.500 8,-3q-1.500,4.500 -8,3Z'], ['#ff9ab0', 'M-25,-71.3q6.800,4 6.200,8q-.7,4.300 -6.200,4.300q-5.500,0 -6.200,-4.300q-.6,-4 6.200,-8Z'], ['#e8607f', 'M-25,-70.7q-1.800,4.500 -.3,8', 1.1], ['#4aa25a', 'M-8.7,-61.9q-6.500,1.500 -8,-3q5,-1.500 8,3q3,-4.500 8,-3q-1.500,4.500 -8,3Z'], ['#ff9ab0', 'M-8.7,-73.3q6.800,4 6.200,8q-.7,4.300 -6.200,4.300q-5.500,0 -6.200,-4.300q-.6,-4 6.200,-8Z'], ['#e8607f', 'M-8.7,-72.7q-1.800,4.500 -.3,8', 1.1], ['#4aa25a', 'M8.7,-59.9q-6.500,1.500 -8,-3q5,-1.500 8,3q3,-4.500 8,-3q-1.500,4.500 -8,3Z'], ['#ff9ab0', 'M8.7,-71.3q6.800,4 6.200,8q-.7,4.300 -6.200,4.300q-5.500,0 -6.200,-4.300q-.6,-4 6.200,-8Z'], ['#e8607f', 'M8.7,-70.7q-1.800,4.500 -.3,8', 1.1], ['#4aa25a', 'M25,-61.9q-6.500,1.500 -8,-3q5,-1.500 8,3q3,-4.500 8,-3q-1.500,4.500 -8,3Z'], ['#ff9ab0', 'M25,-73.3q6.800,4 6.200,8q-.7,4.300 -6.200,4.300q-5.500,0 -6.200,-4.300q-.6,-4 6.200,-8Z'], ['#e8607f', 'M25,-72.7q-1.800,4.500 -.3,8', 1.1]],
};

/* 通行證：餵飽妖怪升級，越後面要餵越多。30 級共要餵 8,760 隻：21 關全部破完大約到 21 級，剩下的靠每天玩 */
const PASS = { need: i => 60 + i * 16, tiers: [
  { free: 40 }, { free: 'candy' }, { free: 40 }, { free: 40, pro: 80 }, { free: 'ring', pro: 'katsi' },
  { free: 40 }, { free: 40, pro: 100 }, { free: 'ticket' }, { free: 40, pro: 100 }, { free: 60, pro: 'floral' },
  { free: 'lucky' }, { free: 40, pro: 120 }, { free: 40 }, { free: 'stand', pro: 120 }, { free: 80, pro: 'tile' },
  { free: 50 }, { free: 'candy', pro: 140 }, { free: 50 }, { free: 50, pro: 140 }, { free: 'ticket', pro: 'pine' },
  { free: 50 }, { free: 50, pro: 160 }, { free: 'ring' }, { free: 60, pro: 160 }, { free: 80, pro: 'slip' },
  { free: 'lucky' }, { free: 60, pro: 180 }, { free: 60 }, { free: 'stand', pro: 200 }, { free: 'peach', pro: 'gold' },
] };
PASS.sum = [0]; for (let i = 0; i < PASS.tiers.length; i++) PASS.sum.push(PASS.sum[i] + PASS.need(i)); /* 升到第 n 級總共要餵幾隻 */

/* how 裡的 {slow} 換成數字：hows 是 1、2、3 級各一句，how 就是 1 級的 */
for (const k in STALLS) { const s = STALLS[k], raw = s.how; s.hows = [0, 1, 2].map(i => raw.replace(/\{(\w+)\}/g, (_, q) => { const v = s[q][i]; return v < 1 ? Math.round(v * 100) : v; })); s.how = s.hows[0]; }

/* ───────── 簽到、每日任務 ─────────
 * SIGN：七天一輪，漏一天不會重來。數字是代幣，文字是道具。
 * TASKS：每天三個，每一格（slot）抽一個。n 是要做幾次，pay 是給幾枚代幣，need 是過了哪一關才會抽到，max 是只看最高紀錄 */
const SIGN = [[30], ['lucky'], [50], ['candy'], [80], ['stand'], [150, 'ring']];
const TASKS = {
  fed: { slot: 0, n: [60, 80, 100], pay: 20, t: n => `餵飽 ${n} 隻妖怪` },
  up: { slot: 1, n: [8], pay: 30, t: n => `升級攤位 ${n} 次` },
  skill: { slot: 1, n: [4], pay: 30, t: n => `點英雄頭像 ${n} 次` },
  crack: { slot: 1, n: [3], pay: 30, t: n => `用 ${n} 次鞭炮` },
  claw: { slot: 1, n: [2], pay: 30, t: n => `玩 ${n} 次夾夾樂` },
  react: { slot: 1, n: [15], pay: 30, t: n => `讓妖怪吃到兩種口味 ${n} 次` },
  combo: { slot: 1, n: [8], pay: 30, max: 1, t: n => `連續餵飽 ${n} 隻` },
  win: { slot: 2, n: [2], pay: 40, t: n => `過 ${n} 關` },
  three: { slot: 2, n: [1], pay: 40, t: n => `拿 ${n} 次三星` },
  daily: { slot: 2, n: [1], pay: 40, need: '1-3', t: () => '打完一場今日特餐' },
  boss: { slot: 2, n: [1], pay: 40, need: '1-3', t: n => `餵飽 ${n} 隻頭目` },
  night: { slot: 2, n: [8], pay: 40, need: '1-3', max: 1, t: n => `不夜城撐到第 ${n} 波` },
};

Object.assign(NM, { SIGN, TASKS, FLAVORS, REACTIONS, SECRETS, TOOLS, BAG, ITEMS, ITEM_ORDER, PROPS, FOG, RAIN, STALLS, STALL_ORDER, FOES, FOE_ORDER, HEROES, HERO_ORDER, CARDS, PERKS, SPICE,
  WORLDS, STAGES, ENDLESS, DAILY_MODS, SKINS, PATTERN, PASS, COLS: 8, ROWS: 10 });
/* 活動用原地圖，獨立關卡設定不參與主線解鎖和每日抽選。 */
// 特殊地圖由路線生成道路格，和主線編號、星星、商店解鎖分開。
function nightBoard(id,world,paths,trees,plots) {
  const tiles=Array.from({length:10},()=>Array(8).fill('.')), edges={};
  for(const [x,y] of trees) tiles[y][x]='T';
  for(const [x,y] of plots) tiles[y][x]='o';
  for(const [key,p] of Object.entries(paths)) {
    edges[key]={p};
    for(let i=1;i<p.length;i++){
      const [x,y]=p[i-1],[a,b]=p[i], dx=Math.sign(a-x),dy=Math.sign(b-y);
      for(let j=0;j<=Math.abs(a-x)+Math.abs(b-y);j++){
        const row=tiles[y+dy*j], c=x+dx*j;
        if(row&&c>=0&&c<8) row[c]='#';
      }
    }
  }
  return {id,add:1,world,map:tiles.map(r=>r.join('')),edges,spawns:Object.keys(paths),props:[],unlock:[]};
}
const NIGHT = {
  'night-cross':nightBoard('night-cross',3,{
    a:[[1,-1],[1,2],[4,2],[4,5]],b:[[8,1],[6,1],[6,5],[4,5]],
    c:[[5,10],[5,7],[4,7],[4,5]],d:[[-1,8],[1,8],[1,5],[4,5]]
  },[[0,1],[0,4],[2,0],[5,0],[7,3],[7,8],[2,9],[3,8]],[[2,1],[0,2],[1,3],[3,3],[5,2],[5,4],[7,4],[2,4],[3,6],[5,6],[6,7],[2,7],[0,6],[4,8],[6,9]]),
  'night-grove':nightBoard('night-grove',0,{
    a:[[1,1],[1,3],[3,3],[3,5]],b:[[6,2],[6,5],[3,5]],c:[[1,6],[1,8],[3,8],[3,5]]
  },[[0,0],[1,0],[3,0],[4,0],[6,0],[7,0],[0,1],[5,1],[7,1],[7,2],[0,4],[5,3],[0,5],[6,7],[7,6],[7,8],[5,8],[0,9],[1,9],[4,9],[6,9],[7,9]],
    [[2,2],[4,3],[3,2],[0,3],[1,4],[2,5],[4,4],[5,6],[5,2],[7,4],[2,7],[4,7],[4,8],[2,9]])
};
NM.FESTIVALS = {
  wild: { name:'夜市奇襲', nested:true, permanent:true, dates:'奇襲雙關', skin:'grove27', levels:[
    {map:'night-cross', title:'百鬼夜行', tip:'四面來客，守住中央供桌！粉紅條是護盾，先用珍奶餵飽椅仔姑。',must:['boba','cutlet','ice','sausage','egg','hawker'],
      waves:['gho8/.5:a &mky6/.65:b','ppr16/.23:c &gho9/.52:d','chr3/1.2:a &mky8/.4:a &jsh4:b','fat4:d &ppr16/.23:c &mky8/.4:b','chr3/1.1:b &gho12/.3:b &wtr6:c &fat3:d &ppr12/.25:a','kng1:a &chr3/1.1:c &mky10/.5:c &gho9/.45:d &jsh6:b'],coins:760,hp:1.04,slope:.16,boss:.48,lives:12},
    {map:'night-grove',title:'森林迷蹤',tip:'樹叢裡有三道門。出怪的門隨波次變化，先看發亮的門，再把蛋放到必經路段。',shuffle:true,must:['egg','hawker','boba','sausage','ice','cutlet'],
      waves:['gho10/.42:a','mky8/.6:b &ppr12/.27:a','chr2/1.6:c &gho9/.48:c','jsh5:b &ppr20/.24:a','mky10/.42:c &jin1:a &fat4:a','chr3/1.2:a &gho12/.4:a &wtr7:b &fat5:c'],coins:660,hp:1.05,slope:.19,lives:10}
  ] },
  special: { name:'夜市挑戰', permanent:true, dates:'常駐特殊關卡', skin:'spark27', levels:[
    { map:'1-2', title:'最後一份', tip:'只有 1 份供品，沒有秘方。用剉冰減速，讓雞排沿路餵一整排。', must:['boba','cutlet','ice','hotpot','tanghulu','soda'], waves:['gho8','mky9/.58','ppr20/.24 &gho6','fat3 &mky9','mky12/.5 &ppr18/.35 fat3'], coins:295, hp:1.15, slope:.24, lives:1, nocards:true },
    { map:'2-1', title:'追回糕盒', tip:'點心鬼沿原路抱走供品，跑出入口才會扣。用珍奶把牠引進遠路，來回各餵一次。', must:['boba','cutlet','ice','tanghulu','egg','soda'], waves:['bao2/2 &mky4','wtr5 &bao3/1.8','bao4/1.2 &mky10','gho12 &bao6/1.1','bao10/.9 &fat4'], coins:325, hp:1.2, slope:.18, lives:6 },
    { map:'1-6', title:'雙王夜班', tip:'兩路分頭進場。大肚鬼王先上，最後一波虎姑婆帶著鬼王回來。守住交會點！', must:['boba','cutlet','ice','hotpot','stinky','tanghulu'], waves:['gho12 &mky8','fat4 &ppr18/.3','kng1:a &gho10:b','jsh5 &mky12','ppr25/.25 &fat5','tig1:b &kng1:a'], coins:390, hp:1.35, slope:.25, lives:8, boss:.85 }
  ] },
  spring: { name:'年獸回來了', start:'2027-01-30', end:'2027-02-20', dates:'1/30～2/20', skin:'luckyred', levels:[
    { map:'3-3', title:'年獸回來了', tip:'再戰山城年獸，所有攤位都能選。' }
  ] },
  lights: { name:'元宵燈會', start:'2027-02-21', end:'2027-03-07', dates:'2/21～3/7', skin:'lantern27', levels:[
    { map:'5-2', title:'天燈排排飛', tip:'天燈仔愛辣，會直飛供桌。把麻辣鍋和糖葫蘆擺在飛行路線旁。', must:['hotpot','tanghulu','boba','cutlet','ice'], waves:['gho6','ltn1 gho5','ltn3/1.7 &mky6','ltn6/1.2 &fat3 mky6'], coins:350, hp:1.15, slope:.18, lives:10 },
    { map:'2-1', title:'糕餅追逐戰', tip:'點心鬼愛甜，抱著糕盒折返時還能追回供品。把珍奶擺在兩條路交會處。', must:['boba','cutlet','ice','tanghulu'], waves:['mky7','bao1 gho4','bao2/2.4 &mky7','wtr5 &bao3/1.9','bao5/1.4 &fat4 mky8'], coins:220, hp:1.12, slope:.18, lives:10 }
  ] }
};
NM.festStage = (id, round = 0) => {
  const q = NM.FESTIVALS[id].levels[round], st = NM.stageById(q.map);
  if (!q.waves) return st;
  return { ...st, ...q, map: st.map, name:q.title, hint:q.tip, unlock:[], lift:null, day:null, was:null, hot:null };
};
NM.stageById = id => id === 'endless' ? ENDLESS : NIGHT[id] || STAGES.find(s => s.id === id);
})(typeof window !== 'undefined' ? window : globalThis);
