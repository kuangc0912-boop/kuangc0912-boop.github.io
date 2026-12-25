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

/* 兩種不同口味先後吃到，就會起反應 */
const REACTIONS = {
  'salty+sweet': { name: '鹹甜交替', desc: '停不下來！追加大量飽足感，並且 3 秒內胃口大開（吃什麼都多 20%）。' },
  'spicy+sweet': { name: '甜辣醬',   desc: '黏踢踢。周圍的妖怪一起減速 2 秒，並受到濺射。' },
  'icy+sweet':   { name: '透心涼',   desc: '直接凍住 1.1 秒。' },
  'salty+spicy': { name: '重口味',   desc: '在原地炸開，周圍的妖怪一起吃到。' },
  'icy+salty':   { name: '涮嘴',     desc: '一口接一口，追加飽足感並多付 2 元。' },
  'icy+spicy':   { name: '冷熱交加', desc: '單體最高的爆發飽足感。' },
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
};

/* 三樣救急工具：按鈕上的字和說明 */
const TOOLS = {
  crack: { name: '鞭炮', how: '點人最多的地方，一圈妖怪都炸暈。' },
  extra: { name: '加菜', how: '點一台攤車，6 秒內出手快 2.4 倍。' },
};

/* ───────── 攤位 ─────────
 * short 是卡片上的短名；role 用兩三個字講效果；how 用一句白話說明；desc 是圖鑑裡的介紹
 * cost: [蓋, 升2, 升3, 升4(招牌菜)]；陣列數值依等級 1/2/3
 */
const STALLS = {
  boba: {
    name: '珍奶攤', short: '珍奶', sign: '茶', fl: 'sweet', kind: 'shot', vendor: '藍鵲',
    cost: [60, 55, 95, 210], dmg: [7, 13, 23], rate: [1.7, 1.85, 2.05], range: [2.3, 2.45, 2.6],
    desc: '連發珍珠，專治嘴饞。', role: '連發',
    how: '珍珠連發，出手最快，一次餵一位。',
    spec: [
      { name: '波霸重砲', desc: '每第 4 顆是巨大波霸：4 倍飽足、濺射並打暈。', dmg: 38, rate: 2.1, range: 2.8 },
      { name: '全糖手搖', desc: '超高速連發；每餵飽一隻，手速再快 6%（最多 +60%）。', dmg: 17, rate: 5.2, range: 2.7 },
    ],
  },
  cutlet: {
    name: '雞排攤', short: '雞排', sign: '雞', fl: 'salty', kind: 'boom', vendor: '土狗',
    cost: [90, 80, 140, 300], dmg: [19, 35, 62], rate: [0.75, 0.8, 0.85], range: [2.2, 2.35, 2.5],
    desc: '比臉大的雞排飛出去，還會飛回來。', role: '穿透',
    how: '飛出去又飛回來，整排客人都吃到。',
    spec: [
      { name: '比臉還大', desc: '超巨大雞排，來回都是全額飽足，還會把妖怪往回推。', dmg: 128, rate: 0.85, range: 2.8 },
      { name: '雞排三兄弟', desc: '一次丟出三片，扇形掃過整條街。', dmg: 66, rate: 0.9, range: 2.6 },
    ],
  },
  ice: {
    name: '剉冰攤', short: '剉冰', sign: '冰', fl: 'icy', kind: 'splash', vendor: '琵鷺',
    cost: [75, 70, 120, 260], dmg: [7, 13, 22], rate: [0.8, 0.85, 0.9], range: [2.0, 2.15, 2.3],
    splash: [0.9, 1.0, 1.1], slow: [0.35, 0.42, 0.5], slowDur: 1.6,
    desc: '一碗下去，走路都慢了。', role: '減速',
    how: '一碗砸下去，附近的客人全部變慢。',
    spec: [
      { name: '芒果冰山', desc: '每第 4 碗是整座冰山，把範圍內的妖怪凍住。', dmg: 46, rate: 0.95, range: 2.5, splash: 1.3, slow: 0.5 },
      { name: '暴雪綿綿冰', desc: '改成不停下雪：範圍內全部減速 50%，持續吃冰。', dmg: 46, rate: 1, range: 2.2, slow: 0.5, kind: 'aura' },
    ],
  },
  stinky: {
    name: '臭豆腐攤', short: '臭豆腐', sign: '臭', fl: 'spicy', kind: 'aura', vendor: '穿山甲',
    cost: [95, 85, 150, 320], dmg: [9, 17, 30], rate: [1, 1, 1], range: [1.5, 1.6, 1.7], vuln: [0.12, 0.16, 0.2],
    desc: '方圓百里都聞得到。聞到的妖怪胃口大開，吃什麼都更有感。', role: '開胃',
    how: '聞到香味的客人，吃什麼都更飽。',
    spec: [
      { name: '深坑老滷', desc: '臭味擴散到更遠，聞到的妖怪多吃 38%。', dmg: 42, rate: 1, range: 2.3, vuln: 0.38 },
      { name: '臭氣連環爆', desc: '在臭味裡吃飽的妖怪會打一個大臭嗝，炸到周圍。', dmg: 52, rate: 1, range: 1.85, vuln: 0.22 },
    ],
  },
  sausage: {
    name: '烤香腸攤', short: '香腸', sign: '腸', fl: 'salty', kind: 'shot', vendor: '白鼻心',
    cost: [80, 75, 130, 280], dmg: [14, 26, 46], rate: [1.05, 1.1, 1.15], range: [2.2, 2.3, 2.45],
    desc: '每一口都跟老闆擲骰子，擲到六就是 4 倍。', role: '拚手氣',
    how: '每次先擲骰子，擲到六就是 4 倍。',
    spec: [
      { name: '十八啦賭王', desc: '一次擲三顆：對子 3 倍，豹子 18 倍！', dmg: 74, rate: 1.25, range: 2.6 },
      { name: '大腸包小腸', desc: '改丟大腸包小腸，落地濺射，餵飽時多賺 2 元。', dmg: 62, rate: 1.15, range: 2.6, splash: 0.85 },
    ],
  },
  tanghulu: {
    name: '糖葫蘆攤', short: '糖葫蘆', sign: '糖', fl: 'sweet', kind: 'skewer', vendor: '獼猴',
    cost: [110, 100, 170, 360], dmg: [54, 100, 178], rate: [0.42, 0.45, 0.48], range: [3.7, 4.0, 4.3], pierce: [2, 3, 4],
    desc: '一支插到底，射程最遠，隱形的妖怪也躲不掉。', role: '射最遠',
    how: '射得最遠，隱形的客人也看得到。',
    spec: [
      { name: '糖霜長槍', desc: '貫穿整條街，對頭目多 60%。', dmg: 420, rate: 0.5, range: 5.2, pierce: 99 },
      { name: '水果連珠', desc: '改成連射；連續命中同一隻，每次多 10%（最多 +100%）。', dmg: 82, rate: 1.45, range: 4.3, pierce: 2 },
    ],
  },
  hotpot: {
    name: '麻辣鍋攤', short: '麻辣鍋', sign: '辣', fl: 'spicy', kind: 'lob', vendor: '梅花鹿',
    cost: [130, 115, 195, 400], dmg: [28, 52, 92], rate: [0.5, 0.52, 0.55], range: [3.2, 3.4, 3.6], splash: [0.85, 0.95, 1.05],
    burn: [8, 15, 26], burnDur: 3,
    desc: '遠遠潑一鍋過去，後勁還會燒 3 秒。', role: '燒一片',
    how: '遠遠潑一鍋，整群吃到，再燒 3 秒。',
    spec: [
      { name: '地獄赤湯', desc: '在地上留下一灘滾燙辣湯 4 秒，後勁 2 倍。', dmg: 150, rate: 0.55, range: 3.8, splash: 1.2, burn: 62 },
      { name: '流星火鍋', desc: '一次潑出 4 小鍋，隨機砸在人最多的地方。', dmg: 88, rate: 0.62, range: 3.8, splash: 0.85, burn: 30 },
    ],
  },
  soda: {
    name: '彈珠汽水攤', short: '汽水', sign: '涼', fl: 'icy', kind: 'chain', vendor: '水獺',
    cost: [100, 90, 155, 330], dmg: [17, 31, 55], rate: [0.9, 0.95, 1], range: [2.4, 2.55, 2.7], bounce: [3, 4, 5],
    slow: [0.15, 0.18, 0.22], slowDur: 1,
    desc: '彈珠在妖怪之間彈來彈去，人越多越划算。', role: '彈跳',
    how: '在客人之間彈來彈去，越擠越划算。',
    spec: [
      { name: '停不了彈珠台', desc: '最多彈 12 次，力道不會衰減。', dmg: 62, rate: 1.05, range: 2.9, bounce: 12 },
      { name: '搖一搖爆噴', desc: '每次彈跳都噴出汽水濺射，15% 機率凍住。', dmg: 50, rate: 1.05, range: 2.8, bounce: 5 },
    ],
  },
  hawker: {
    name: '叫賣攤', short: '叫賣', sign: '賣', fl: null, kind: 'support', vendor: '五色鳥',
    cost: [100, 110, 190, 350], dmg: [0, 0, 0], rate: [1, 1, 1], range: [1.6, 1.8, 2.0],
    haste: [0.14, 0.2, 0.28], tip: [0.1, 0.15, 0.22], lure: [2, 3, 5],
    desc: '來來來！旁邊攤位手腳變快，客人也比較捨得花錢，還會把人潮拉過來。', role: '幫加速',
    how: '讓旁邊的攤位變快，客人也多付錢。',
    spec: [
      { name: '買一送一', desc: '範圍內的攤位有 22% 機率一次出兩份。', haste: 0.3, tip: 0.25, range: 2.2, lure: 6, twin: 0.22 },
      { name: '清倉大拍賣', desc: '範圍內的攤位再多 30% 飽足，客人多付 45%。', haste: 0.3, tip: 0.45, range: 2.2, lure: 6, boost: 0.3 },
    ],
  },
};
const STALL_ORDER = ['boba', 'cutlet', 'ice', 'stinky', 'sausage', 'tanghulu', 'soda', 'hotpot', 'hawker'];

/* ───────── 妖怪 ─────────
 * hp = 胃口；cost = 沒吃飽衝到供桌會偷走幾份供品
 */
const FOES = {
  gho: { name: '小餓鬼', hp: 75, spd: 1.0, coin: 5, cost: 1, gap: 0.75, r: 0.26,
    desc: '農曆七月放假出來覓食，什麼都吃。' },
  mky: { name: '燈猴', hp: 60, spd: 1.7, coin: 5, cost: 1, gap: 0.5, r: 0.24, love: 'sweet', hate: 'icy',
    desc: '油燈座變成的小猴子。傳說牠氣人們忘了祭拜，還跑去天庭告狀。跑得很快。' },
  ppr: { name: '紙紮人', hp: 27, spd: 1.2, coin: 2, cost: 1, gap: 0.28, r: 0.22, love: 'spicy', flammable: true,
    desc: '一來就是一大群。紙做的身體，一燒起來加倍有感。' },
  fat: { name: '大肚鬼', hp: 400, spd: 0.62, coin: 16, cost: 2, gap: 1.9, r: 0.36, love: 'salty', split: ['gho', 2],
    desc: '食量超大。吃飽打嗝時，肚子裡會跑出兩隻小餓鬼。' },
  wtr: { name: '水鬼', hp: 190, spd: 0.95, coin: 9, cost: 1, gap: 0.9, r: 0.28, love: 'icy', hate: 'spicy', noSlow: true, regen: 0.04,
    desc: '在水裡泡太久，不怕冰也不會變慢；放著不餵，肚子會再餓回來。' },
  jsh: { name: '殭屍', hp: 200, spd: 0.88, coin: 10, cost: 1, gap: 0.9, r: 0.28, love: 'spicy', hate: 'sweet', guard: 4, hop: true,
    desc: '額頭的符會擋掉前 4 口，用出手快的攤位先撕掉它。' },
  hat: { name: '魔神仔', hp: 160, spd: 1.25, coin: 10, cost: 1, gap: 0.85, r: 0.25, love: 'sweet', hate: 'salty', hide: true,
    desc: '戴紅帽的山中精怪，愛把人帶去迷路。會隱身，只有糖葫蘆攤看得到。' },
  fsh: { name: '人面魚', hp: 300, spd: 0.85, coin: 13, cost: 1, gap: 1.1, r: 0.3, love: 'spicy', hate: 'icy', leap: true,
    desc: '「魚肉好吃嗎？」每隔幾秒會突然往前跳一大步。' },
  pky: { name: '挑嘴鬼', hp: 310, spd: 0.85, coin: 15, cost: 1, gap: 1.3, r: 0.28, picky: true,
    desc: '只吃頭上泡泡裡的口味，而且過幾秒就換一種。其他東西吃了幾乎沒感覺。' },
  lin: { name: '林投姐', hp: 400, spd: 0.8, coin: 0, cost: 1, gap: 2.4, r: 0.3, love: 'salty', aura: 'haste',
    desc: '傳說她拿冥紙買肉粽，所以這位客人不會付錢。身邊的妖怪會跟著她越走越快。' },
  chr: { name: '椅仔姑', hp: 240, spd: 0.8, coin: 14, cost: 1, gap: 2.4, r: 0.28, love: 'sweet', aura: 'shield',
    desc: '坐在竹椅上的小女孩，每隔幾秒幫身邊的同伴套上保護罩。先餵飽她。' },
  kng: { name: '大肚鬼王', hp: 4600, spd: 0.5, coin: 90, cost: 8, gap: 1, r: 0.6, love: 'salty', boss: true, split: ['fat', 2],
    title: '廟口的無底洞', desc: '大肚鬼的老大。吃飽以後，肚子裡會跑出兩隻大肚鬼。' },
  tig: { name: '虎姑婆', hp: 10000, spd: 0.5, coin: 140, cost: 10, gap: 1, r: 0.62, love: 'salty', hate: 'icy', boss: true, roar: true,
    title: '乖，讓姑婆看看你的手指頭', desc: '每隔幾秒大吼一聲，把附近的攤販嚇到停手。離她遠一點的攤位比較安全。' },
  nia: { name: '年獸', hp: 15000, spd: 0.62, coin: 180, cost: 10, gap: 1, r: 0.66, love: 'spicy', hate: 'icy', boss: true, charge: true,
    title: '怕鞭炮、怕紅色，就是不怕胖', desc: '會突然暴衝。鞭炮對牠是 3 倍效果，還能直接打斷暴衝。' },
  tao: { name: '饕餮', hp: 21000, spd: 0.42, coin: 300, cost: 20, gap: 1, r: 0.76, boss: true, devour: true,
    title: '貪吃到把自己身體都吃掉的上古凶獸', desc: '每隔一陣子就把附近的小妖怪一口吞掉，越吃越餓。先把牠身邊清乾淨。' },
};
const FOE_ORDER = ['gho', 'mky', 'ppr', 'fat', 'wtr', 'jsh', 'hat', 'fsh', 'pky', 'chr', 'lin', 'kng', 'tig', 'nia', 'tao'];

/* ───────── 英雄 ───────── */
const HEROES = {
  ama: { name: '阿嬤', act: '塞飯', title: '有一種餓，叫阿嬤覺得你餓', dmg: 46, rate: 0.95, range: 2.0, spd: 2.2, skillCd: 38,
    skill: '再吃一碗', skillDesc: '身邊一大圈的妖怪全部被塞一碗飯，大量飽足並撐到走不動 2.2 秒。',
    passive: '嘮叨：身邊的妖怪被抓著問東問西，走路慢 14%。', unlock: 0 },
  cat: { name: '石虎外送員', act: '外送', title: '準時送達，風雨無阻', dmg: 28, rate: 1.9, range: 2.4, spd: 4.2, skillCd: 34,
    skill: '極速外送', skillDesc: '騎車從供桌一路逆向衝到鬼門，沿路全部餵一輪並撞退。',
    passive: '抄捷徑：移動速度最快，剛移動完 3 秒出手快 40%。', unlock: 9 },
  bear: { name: '黑熊總鋪師', act: '辦桌', title: '辦桌三十年，沒有餓著回家的客人', dmg: 62, rate: 0.75, range: 1.5, spd: 1.9, skillCd: 42,
    skill: '辦桌開席', skillDesc: '在原地擺一張大圓桌 6 秒，經過的妖怪都會坐下來吃，走不掉。',
    passive: '請坐請坐：第一次經過他身邊的妖怪會停下來 1.3 秒。', unlock: 18 },
};
const HERO_ORDER = ['ama', 'cat', 'bear'];

/* ───────── 秘方（每 3 波三選一）─────────
 * r: 1 普通 / 2 稀有 / 3 傳說；m: 對局內加成
 */
const CARDS = [
  { id: 'sweet',  r: 1, max: 3, name: '全糖正常冰', desc: '甜味攤位飽足 +25%', m: { flSweet: .25 } },
  { id: 'salty',  r: 1, max: 3, name: '重鹹主義',   desc: '鹹味攤位飽足 +25%', m: { flSalty: .25 } },
  { id: 'spicy',  r: 1, max: 3, name: '加辣加爆',   desc: '辣味攤位飽足 +25%', m: { flSpicy: .25 } },
  { id: 'icy',    r: 1, max: 3, name: '冰塊正常',   desc: '冰味攤位飽足 +25%', m: { flIcy: .25 } },
  { id: 'big',    r: 1, max: 4, name: '大份量',     desc: '所有攤位飽足 +10%', m: { dmg: .10 } },
  { id: 'fast',   r: 1, max: 4, name: '手腳俐落',   desc: '所有攤位出手快 10%', m: { rate: .10 } },
  { id: 'far',    r: 1, max: 3, name: '黃金店面',   desc: '所有攤位範圍 +9%', m: { range: .09 } },
  { id: 'stamp',  r: 1, max: 2, name: '集點卡',     desc: '每餵飽 10 隻妖怪，多賺 22 元', m: { stamp: 22 } },
  { id: 'offer',  r: 1, max: 2, name: '添香油錢',   desc: '供品 +4 份，馬上生效', m: { lives: 4 } },
  { id: 'cash',   r: 1, max: 3, name: '老客戶匯款', desc: '立刻拿到 120 元', m: { cash: 120 } },
  { id: 'late',   r: 1, max: 2, name: '後勁很強',   desc: '辣味後勁持續時間 +60%', m: { burnDur: .6 } },
  { id: 'cold',   r: 1, max: 2, name: '冷凍宅配',   desc: '減速效果更強，時間 +30%', m: { slowPow: .08, slowDur: .3 } },
  { id: 'wheel',  r: 1, max: 1, name: '攤車加滑輪', desc: '推車換位不用重新擺攤；推完 5 秒內出手快 40%', m: { wheel: 1 } },
  { id: 'try',    r: 2, max: 2, name: '試吃盤',     desc: '妖怪一進場就先飽 9%（頭目 4%）', m: { sample: .09 } },
  { id: 'pack',   r: 2, max: 1, name: '打包帶走',   desc: '胃口剩 10% 以下的妖怪直接算吃飽（頭目除外）', m: { exec: .10 } },
  { id: 'pair',   r: 2, max: 2, name: '配著吃',     desc: '套餐反應效果 +40%', m: { react: .4 } },
  { id: 'stick',  r: 2, max: 2, name: '加長竹籤',   desc: '穿透 +1、彈跳 +2', m: { pierce: 1, bounce: 2 } },
  { id: 'member', r: 2, max: 2, name: '會員折扣',   desc: '升級費用 −12%', m: { upCost: .12 } },
  { id: 'bank',   r: 2, max: 1, name: '標會',       desc: '每波結束拿 9% 利息（最多 70 元）', m: { interest: .09 } },
  { id: 'hero',   r: 2, max: 2, name: '英雄便當',   desc: '英雄飽足 +45%，技能冷卻 −15%', m: { hero: .45, skillCd: .15 } },
  { id: 'crack',  r: 2, max: 1, name: '鞭炮大特價', desc: '鞭炮冷卻 −35%，威力 +30%', m: { crackCd: .35, crack: .3 } },
  { id: 'dice',   r: 2, max: 1, name: '手氣正旺',   desc: '香腸攤擲到五也算六；夾夾樂不再漲價', m: { dice: 1, clawFlat: 1 } },
  { id: 'night',  r: 3, max: 1, name: '深夜食堂',   desc: '每波開始的前 12 秒，所有攤位出手快 40%', m: { rush: .4 } },
  { id: 'master', r: 3, max: 1, name: '總鋪師手路', desc: '選了招牌菜的攤位飽足 +35%', m: { spec: .35 } },
  { id: 'crowd',  r: 3, max: 1, name: '人潮就是錢潮', desc: '場上每有 5 隻妖怪，飽足 +5%（最多 +50%）', m: { crowd: .05 } },
  { id: 'mix',    r: 3, max: 1, name: '一條街吃到飽', desc: '每擺一種不同的攤位，全體飽足 +5%', m: { mix: .05 } },
  { id: 'secret', r: 3, max: 1, name: '隱藏菜單',   desc: '隱藏菜單反應的效果再 ×1.6', m: { secret: .6 } },
];

/* ───────── 自治會（星星永久升級，可隨時重點）───────── */
const PERKS = [
  { id: 'start', name: '備料充足', desc: ['開局 +20 元', '開局 +45 元', '開局 +75 元'], v: [20, 45, 75], cost: [1, 2, 3] },
  { id: 'lives', name: '香火鼎盛', desc: ['供品 +2', '供品 +4', '供品 +6'], v: [2, 4, 6], cost: [1, 2, 3] },
  { id: 'dmg',   name: '師傅手藝', desc: ['攤位飽足 +4%', '攤位飽足 +8%', '攤位飽足 +13%'], v: [.04, .08, .13], cost: [1, 2, 4] },
  { id: 'range', name: '好地段',   desc: ['攤位範圍 +3%', '攤位範圍 +6%', '攤位範圍 +9%'], v: [.03, .06, .09], cost: [1, 2, 3] },
  { id: 'cheap', name: '殺價高手', desc: ['升級費 −3%', '升級費 −6%', '升級費 −10%'], v: [.03, .06, .10], cost: [1, 2, 3] },
  { id: 'react', name: '老饕食譜', desc: ['套餐反應 +12%', '套餐反應 +24%', '套餐反應 +40%'], v: [.12, .24, .40], cost: [1, 2, 3] },
  { id: 'hero',  name: '養生藥膳', desc: ['英雄飽足 +12%', '英雄飽足 +25%', '英雄飽足 +40%、技能冷卻 −10%'], v: [.12, .25, .40], cost: [1, 2, 3] },
  { id: 'crack', name: '年貨大街', desc: ['鞭炮威力 +20%', '鞭炮威力 +40%', '鞭炮威力 +60%、冷卻 −15%'], v: [.2, .4, .6], cost: [1, 2, 3] },
];

/* ───────── 辣度 = 難度 ───────── */
const SPICE = [
  { id: 0, name: '小辣', desc: '胃口 −25%，走得比較慢', hp: 0.75, spd: 0.94, token: 0.8 },
  { id: 1, name: '中辣', desc: '標準口味', hp: 1, spd: 1, token: 1 },
  { id: 2, name: '大辣', desc: '胃口 +50%，走得比較快，代幣 1.6 倍', hp: 1.5, spd: 1.06, token: 1.6 },
];

/* ───────── 地圖 ─────────
 * map 字元：# 路  o 攤位格  T 樹  h 店面  W 水  . 空地（自動擺小物）
 * edges: 每段路的轉折點；next 有兩個以上就是岔路，第一個是沒被香味吸引時走的路
 */
const WORLDS = [
  { id: 'temple', name: '廟口夜市' },
  { id: 'harbor', name: '漁港夜市' },
  { id: 'hill',   name: '山城老街' },
  { id: 'spirit', name: '鬼月普渡' },
];

const STAGES = [
  { id: '1-1', world: 0, name: '開張大吉', coins: 170, hp: 1.3, slope: 0.68, nocards: true, unlock: ['boba', 'cutlet'], hint: '先擺攤，再開門',
    map: ['T.#..hh.', '.o#o...T', '..####o.', '.T.oo#..', 'T.o.o#o.', '.o####..', '..#oo..T', '.o#.oo..', 'T.####..', '......T.'],
    edges: { a: { p: [[2, -1], [2, 2], [5, 2], [5, 5], [2, 5], [2, 8], [5, 8]] } }, spawns: ['a'],
    waves: ['gho5', 'gho9', 'mky6 gho5', 'gho9 &mky6', 'fat1 &gho9', 'gho12/.45 &mky9 fat2'] },

  { id: '1-2', world: 0, name: '人擠人', coins: 180, hp: 1.12, slope: 0.79, unlock: ['ice'], hint: '紙紮人很多，用範圍攤位',
    map: ['T.hh.#..', '.oo.o#o.', '.#####..', '.#oooo.T', '.#.o....', '.######.', 'T..oo.#o', '.oo.o.#.', '.######.', '.#o.T...'],
    edges: { a: { p: [[5, -1], [5, 2], [1, 2], [1, 5], [6, 5], [6, 8], [1, 8], [1, 9]] } }, spawns: ['a'],
    waves: ['gho7', 'ppr14', 'mky7 gho5', 'ppr16 &gho7', 'fat1 &gho8', 'mky10 &ppr14', 'fat2 &gho10', 'ppr30/.2 &mky12 fat3'] },

  { id: '1-3', world: 0, name: '無底洞上門', coins: 190, hp: 1.2, slope: 0.8, unlock: ['stinky'], hint: '大肚鬼愛吃鹹的',
    map: ['.#..hh..', 'o#oo.o.T', '.######.', 'T.oo.o#.', '.####.#o', '.#oo#.#.', 'o#.o#o#.', '.#..###.', 'o#o.oo..', '.#..T..T'],
    edges: { a: { p: [[1, -1], [1, 2], [6, 2], [6, 7], [4, 7], [4, 4], [1, 4], [1, 9]] } }, spawns: ['a'],
    waves: ['gho9', 'mky9', 'fat2 gho5', 'ppr22 &gho6', 'mky10 &fat2', 'gho16/.4', 'ppr24 &mky9', 'fat4/1.3 gho6', 'kng1 &gho12 ppr16 mky6'] },

  { id: '2-1', world: 1, name: '香味引路', coins: 210, hp: 1.15, slope: 0.36, unlock: ['sausage'], hint: '岔路：妖怪會往愛吃的口味那邊走',
    map: ['T..#...T', '..o#o...', 'W.o####.', 'WWo#oo#o', 'WW.#oo#.', 'W.o#oo#o', '..o####.', '..o#oo..', 'T..###..', 'WWW.o..T'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['s', 'l'] }, s: { p: [[3, 2], [3, 6]], next: ['z'] },
      l: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] }, z: { p: [[3, 6], [3, 8], [5, 8]] } }, spawns: ['a'],
    waves: ['gho8', 'mky8', 'wtr4 gho5', 'mky8 &ppr12', 'fat2 &wtr3', 'mky12/.4 gho6', 'wtr6 &ppr14', 'fat3 &mky8', 'wtr7 &fat2 mky12/.35'] },

  { id: '2-2', world: 1, name: '兩邊排隊', coins: 230, hp: 1.05, slope: 0.3, unlock: ['tanghulu'], hint: '兩個鬼門同時來客',
    map: ['.#.hh.#.', 'o#oWWo#o', '.#.WW.#.', 'o######o', '..o#o...', '.######.', 'o#oo.o#.', '.#.oo.#o', '.######.', 'T.o#o..T'],
    edges: { a: { p: [[1, -1], [1, 3], [3, 3]], next: ['m'] }, b: { p: [[6, -1], [6, 3], [3, 3]], next: ['m'] },
      m: { p: [[3, 3], [3, 5]], next: ['l', 'r'] }, l: { p: [[3, 5], [1, 5], [1, 8], [3, 8]], next: ['z'] },
      r: { p: [[3, 5], [6, 5], [6, 8], [3, 8]], next: ['z'] }, z: { p: [[3, 8], [3, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho10', 'jsh4 gho6', 'mky12', 'wtr6 &ppr14', 'jsh6 &gho8', 'fat4', 'mky10 &jsh5', 'ppr30/.2 wtr6', 'fat4 &jsh6', 'jsh8 &mky10 fat3'] },

  { id: '2-3', world: 1, name: '虎姑婆來了', coins: 250, hp: 1.2, slope: 0.48, unlock: ['hawker'], hint: '她一吼，附近攤販就停手',
    map: ['.o..o..T', '#######.', 'W.ooo.#o', 'W######.', 'o#.oo.#o', '.#oo..#.', 'W######o', 'WW.oo.#.', 'W.#####.', '..#o.o.T'],
    edges: { a: { p: [[-1, 1], [6, 1], [6, 3]], next: ['s', 'l'] }, s: { p: [[6, 3], [6, 6]], next: ['z'] },
      l: { p: [[6, 3], [1, 3], [1, 6], [6, 6]], next: ['z'] }, z: { p: [[6, 6], [6, 8], [2, 8], [2, 9]] } }, spawns: ['a'],
    waves: ['gho12/.6', 'mky10 &ppr12', 'jsh5 gho4', 'wtr7 &gho8', 'fat4 &mky6', 'jsh7 &wtr5', 'ppr30/.2 &fat3', 'mky16/.35 jsh6', 'fat5 &wtr6', 'tig1 &jsh6 mky10'] },

  { id: '3-1', world: 2, name: '山路十八彎', coins: 260, hp: 1.25, slope: 0.95, unlock: ['soda'], hint: '魔神仔會隱身，帶糖葫蘆攤',
    map: ['T..o..#.', '.######.', 'T#oooo..', '.######o', '.o.oo.#.', 'o######.', '.#oo.o.T', '.######.', 'T.o.oo#o', 'hh....#.'],
    edges: { a: { p: [[6, -1], [6, 1], [1, 1], [1, 3], [6, 3], [6, 5], [1, 5], [1, 7], [6, 7], [6, 9]] } }, spawns: ['a'],
    waves: ['gho14/.5', 'hat6', 'mky12 &gho6', 'jsh7 &hat4', 'fat5', 'hat9', 'wtr8 &ppr16', 'jsh8 &mky10', 'hat8 &fat4', 'fat5 &hat8 jsh8'] },

  { id: '3-2', world: 2, name: '挑嘴的客人', coins: 270, hp: 1.25, slope: 0.45, unlock: ['hotpot'], hint: '挑嘴鬼一直換口味，四種都要準備',
    map: ['T.o#o..T', '.######.', 'o#oo..#o', '.#..oo#.', '.######.', '.oo#oo.T', 'T.o####.', '..o#oo#o', '...####.', 'hh.#.o..'],
    edges: { a: { p: [[3, -1], [3, 1]], next: ['l', 'r'] }, l: { p: [[3, 1], [1, 1], [1, 4], [3, 4]], next: ['m'] },
      r: { p: [[3, 1], [6, 1], [6, 4], [3, 4]], next: ['m'] }, m: { p: [[3, 4], [3, 6]], next: ['s', 'g'] },
      s: { p: [[3, 6], [3, 8]], next: ['z'] }, g: { p: [[3, 6], [6, 6], [6, 8], [3, 8]], next: ['z'] }, z: { p: [[3, 8], [3, 9]] } }, spawns: ['a'],
    waves: ['gho14/.5', 'pky4', 'fsh5 &gho6', 'hat8 &mky6', 'pky5 &ppr16', 'fsh7', 'jsh8 &wtr6', 'fat5 &hat6', 'pky7 &mky10', 'fsh8 &jsh6', 'fat5 &pky6 fsh6'] },

  { id: '3-3', world: 2, name: '年獸下山', coins: 290, hp: 1.3, slope: 1.15, unlock: [], hint: '鞭炮留給年獸',
    map: ['..o..o.T', '.######.', 'o#o..o#.', '#####o#o', 'o#oo#.#.', '.#oo#.#o', '.#..#o#.', '.####.#o', '..o..o#.', 'Thh...#.'],
    edges: { a: { p: [[-1, 3], [4, 3], [4, 7], [1, 7], [1, 1], [6, 1], [6, 9]] } }, spawns: ['a'],
    waves: ['mky14/.4', 'jsh8 &gho8', 'hat9 &ppr16', 'fsh8', 'fat6 &mky8', 'pky6 &wtr6', 'jsh10 &hat6', 'fsh8 &fat4', 'ppr40/.16 &pky5', 'hat10 &fsh6 fat4', 'nia1 &mky12 jsh8'] },

  { id: '4-1', world: 3, name: '中元搶孤', coins: 310, hp: 1.3, slope: 0.5, unlock: [], hint: '先餵飽椅仔姑，保護罩才會消失',
    map: ['.oo..oo.', '########', '..o#.o..', '.######.', 'o#oo..#o', '.#..oo#.', '.######.', '.oo#oo.T', 'T.o####.', '....o.#.'],
    edges: { a: { p: [[-1, 1], [3, 1]], next: ['m'] }, b: { p: [[8, 1], [3, 1]], next: ['m'] }, m: { p: [[3, 1], [3, 3]], next: ['l', 'r'] },
      l: { p: [[3, 3], [1, 3], [1, 6], [3, 6]], next: ['z'] }, r: { p: [[3, 3], [6, 3], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [6, 8], [6, 9]] } }, spawns: ['a', 'b'],
    waves: ['gho18/.4', 'chr1 &mky12', 'jsh9 &wtr6', 'chr2 &fat5', 'hat10 &ppr18', 'fsh9 &chr1', 'pky8', 'fat6 &chr2 jsh6', 'wtr12 &mky12', 'chr3 &fsh8 hat8', 'fat8 &chr3 pky6'] },

  { id: '4-2', world: 3, name: '三條街', coins: 330, hp: 1.3, slope: 0.4, unlock: [], hint: '三條岔路，把客人分好流',
    map: ['T.o#o..T', '..o#o...', '.######.', 'o#o#oo#o', '.#.#.o#.', 'o#o#o.#o', '.######.', '.oo#o...', 'T..###..', '...o.#.T'],
    edges: { a: { p: [[3, -1], [3, 2]], next: ['m', 'l', 'r'] }, m: { p: [[3, 2], [3, 6]], next: ['z'] },
      l: { p: [[3, 2], [1, 2], [1, 6], [3, 6]], next: ['z'] }, r: { p: [[3, 2], [6, 2], [6, 6], [3, 6]], next: ['z'] },
      z: { p: [[3, 6], [3, 8], [5, 8], [5, 9]] } }, spawns: ['a'],
    waves: ['mky16/.35', 'lin1 &gho14/.4', 'jsh10 &chr1', 'hat10 &fsh5', 'lin2 &fat5', 'pky8 &ppr20', 'wtr12 &lin1', 'fsh10 &chr2', 'fat7 &hat8', 'lin2 &jsh12 mky12', 'chr2 &pky8 fsh7', 'fat10 &lin2 fsh6 &hat12'] },

  { id: '4-3', world: 3, name: '饕餮的最後一餐', coins: 350, hp: 1.35, slope: 0.85, unlock: [], hint: '把牠身邊的小妖怪先餵飽',
    map: ['T....o#.', '.####.#o', 'o#oo#o#.', '.#oo#.#o', 'o#..#o#.', '.#.o#.#o', 'o#.o..#.', '.#.o.o#.', '.######.', 'T..o..o.'],
    edges: { a: { p: [[6, -1], [6, 8], [1, 8], [1, 1], [4, 1], [4, 5]] } }, spawns: ['a'],
    waves: ['gho20/.35', 'hat10 &mky10', 'fsh10', 'chr2 &jsh10', 'fat8 &lin1', 'pky10', 'tig1 &ppr30/.2', 'wtr11 &chr1', 'fsh12 &hat8', 'lin2 &fat8 &chr2', 'jsh14/.6 &pky8', 'nia1 &mky16/.4', 'tao1 &gho16/1 mky14/.8 fat5'] },
];

/* 無盡模式專用地圖 */
const ENDLESS = { id: 'endless', world: 0, name: '不夜城', coins: 280, hp: 1.2, slope: .4, grow: 1.08, unlock: [], hint: '撐越久越厲害', endless: true,
  map: ['.#..oo.T', 'o######.', '..o.#o#o', '.oo.#.#.', '.######.', 'o#.oo.o.', '.######.', 'o#oo.o#o', '.######.', 'T.o.#o..'],
  edges: { a: { p: [[1, -1], [1, 1], [4, 1]], next: ['s', 'l'] }, s: { p: [[4, 1], [4, 4]], next: ['m'] },
    l: { p: [[4, 1], [6, 1], [6, 4], [4, 4]], next: ['m'] }, m: { p: [[4, 4], [1, 4], [1, 6]], next: ['t', 'g'] },
    t: { p: [[1, 6], [1, 8], [4, 8]], next: ['z'] }, g: { p: [[1, 6], [6, 6], [6, 8], [4, 8]], next: ['z'] }, z: { p: [[4, 8], [4, 9]] } }, spawns: ['a'], waves: [] };

/* 今日特餐：每天固定抽兩個條件 */
const DAILY_MODS = [
  { id: 'rushhour', name: '尖峰時段', desc: '妖怪走路快 15%', foeSpd: .15, bonus: 40 },
  { id: 'bighungry', name: '食量全開', desc: '妖怪胃口 +20%', foeHp: .2, bonus: 40 },
  { id: 'poor', name: '本錢不夠', desc: '開局少 60 元', coins: -60, bonus: 30 },
  { id: 'nohero', name: '英雄排休', desc: '英雄不能上場', noHero: true, bonus: 50 },
  { id: 'coupon', name: '全面八折', desc: '蓋攤與升級便宜 20%', price: -.2, bonus: 10 },
  { id: 'flavor', name: '口味強烈', desc: '愛吃的多吃 60%，不愛的只吃一半', taste: true, bonus: 20 },
  { id: 'reactor', name: '套餐日', desc: '套餐反應效果 +80%', react: .8, bonus: 10 },
  { id: 'fragile', name: '供品有限', desc: '供品只有 10 份', lives: 10, bonus: 40 },
];

/* ───────── 造型（純外觀，不影響強度）───────── */
const SKINS = {
  classic: { name: '傳統帆布', desc: '紅白條紋，越舊越有味道。', price: 0 },
  katsi:   { name: '茄芷袋', desc: '阿嬤買菜的紅藍綠條紋。', price: 300 },
  floral:  { name: '客家花布', desc: '大紅底牡丹花，喜氣洋洋。', price: 450 },
  tile:    { name: '老磁磚', desc: '浴室同款馬賽克，涼涼的。', price: 600 },
  gold:    { name: '廟會金紙', desc: '通行證限定。貼滿金箔，財神路過都回頭。', price: -1 },
};

/* 通行證：餵飽妖怪累積點數；所有獎勵都不影響強度 */
const PASS = { per: 60, tiers: [
  { free: 40 }, { free: 40, pro: 80 }, { free: 50 }, { free: 50, pro: 100 }, { free: 80, pro: 'katsi' },
  { free: 50 }, { free: 60, pro: 120 }, { free: 60 }, { free: 60, pro: 120 }, { free: 100, pro: 'floral' },
  { free: 60 }, { free: 70, pro: 140 }, { free: 70 }, { free: 80, pro: 160 }, { free: 150, pro: 'gold' },
] };

Object.assign(NM, { FLAVORS, REACTIONS, SECRETS, TOOLS, STALLS, STALL_ORDER, FOES, FOE_ORDER, HEROES, HERO_ORDER, CARDS, PERKS, SPICE,
  WORLDS, STAGES, ENDLESS, DAILY_MODS, SKINS, PASS, COLS: 8, ROWS: 10 });
NM.stageById = id => id === 'endless' ? ENDLESS : STAGES.find(s => s.id === id);
})(typeof window !== 'undefined' ? window : globalThis);
