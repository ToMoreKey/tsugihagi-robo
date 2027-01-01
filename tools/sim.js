// BOTの共通部品。src/js の計算ファイルを読み込み、1ステージを通しで遊ばせる
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILES = ['10_data', '11_data2', '13_data3', '14_data4', '16_data5', '17_moon', '18_extra', '77_combo', '19_drill', '12_item', '40_battle', '41_drill', '42_modes', '50_drop', '52_town', '53_npc', '54_gacha', '55_daily'];
const src = FILES.map(f => fs.readFileSync(path.join(__dirname, '../src/js', f + '.js'), 'utf8')).join('\n');
const names = 'ROAD,DIRECT_SCREW,rollGold,goldPay,motoUp,motoLeft,roadOn,roadTake,wishQuirk,wishOk,lootSlots,Battle,PARTS,SLOTS,SLOT_NAME,STAGES,LAST_STAGE,CHAPTER1,ROUTES,areasOf,CHAPTERS,chapterOf,lvMul,mul,NEW_POWER,AREA_SCREWS,XP,AFF,TERRAIN_UP,ARTS,TRAITS,HARD,TOWN,HELPS,ROBO,MASTER,MS_AT,msLv,msOf,addMs,ensureMs,LEVEL,lvAim,addXp,statsOf,loadOf,tuneLv,tuneMax,canTune,featOf,hardDef,stageDef,newTrip,areaDef,passArea,rollRoutes,newRun,towerDef,passRun,rollHelps,floorsOf,rollDrops,dropRates,dropChance,gainPart,addItem,mateOf,isRaw,fuse,fusePreview,autoFuse,autoText,tune,costFor,build,buildOk,townSum,addMats,matGain,killsOf,keyOf,picksOwed,quirksOf,ensureTown,DIRECT_AFTER,FIG,FIGURES,rivalDef,rivalCh,rivalOrder,RIVAL,GUEST,GUESTS,COLLAB,guestDef,SERIES,OPEN,BOXES,GACHA,GACHA_REAL,boxParts,rollRank,pullGold,pullJunk,junkLeft,junkCost,planTrade,claimGold,takeLogin,ensureDay,goalUp,goalDone,rerollGoal,GOALS,weekGold,HUT_AT,freeDue,pullFree,cleanGacha,cleanDaily,LOGIN,gainPart,scrapWorth,ensureTown,bossSer,FOE5,foe5,SET_TEXT,PAINTS,PAINT_COST,paint,paintOf,paintTint,robotNameOk,shareText,readShare,shadeDef,REQS,reqNow,reqUp,reqDone,reqPay,cleanReqs,cleanMem,chalOf,chalSum,chalUp,decoOn,NPC,npcLine,wearSay,ACHS,achCheck,cleanExtra,QUIRKS,quirksOf,tuneMax,WEEK_LIST,weekOf,WEEK_JOB,ROBO5,weekDef,weekNow,rollRaid,millRate,MILL,KEYS,dayKey,DRILLS,DRILL_N,DrillBattle,drillItems,cleanDrill,newDrill,drillDue';
// 環境変数 CLOSED=1 で、大型アップデートの機能を閉じた形で動かす
const G = vm.runInNewContext((process.env.CLOSED ? src.replace('gacha: true, week: true, moon: true', 'gacha: false, week: false, moon: false') : src) + `;({${names}})`, { Math, Date, TextEncoder, TextDecoder, atob, btoa, Uint8Array });
// 1戦。戻り値 { win, t:ゲージの時間, c:行動した回数 }
function fight(b, plan = ['armR', 'armL'], guard = .7) { let c = 0; while (b.state !== 'win' && b.state !== 'lose' && b.time < 900) { if (b.state === 'command') { c++; b.command(b.autoPick(plan, guard)); } else if (b.state === 'clear') b.nextWave(); else b.step(.05); } return { win: b.state === 'win', t: b.time, c }; }
// 通しで1回。3エリア＋ボス。道は、耐久が減っていたら近道を選ぶ。onArea はエリアを越えたときに呼ぶ
function trip(items, st, { hard = false, plan, guard, onArea, onFight, brave = .55 } = {}) {
  const tr = G.newTrip(st, hard); let t = 0, c = 0, n = 0;
  for (;;) {
    const a = tr.a; if (!tr.route) { const low = tr.hp.body < brave; tr.route = low ? tr.opts[0] : tr.opts[1]; }
    const route = tr.route, b = new G.Battle(items, { stage: st, def: G.areaDef(tr), keep: tr }), r = fight(b, plan, guard); t += r.t; c += r.c; n++; if (onFight) onFight(b);
    if (!r.win) return { win: false, area: a, t, c, n, hp: tr.hp.body, left: b.foes[0].hp.body / b.foes[0].max.body };
    if (a >= G.areasOf(st)) return { win: true, area: a, t, c, n, b, hp: b.hp.body / b.max.body };
    G.passArea(tr, b); if (onArea) onArea(route, a);
  }
}
const WANT = { head: ['cool', 'eff', 'hp'], armR: ['power', 'wait', 'power'], armL: ['power', 'wait', 'aim'], body: ['hp', 'def', 'sp'], legs: ['spd', 'hp', 'eva'] };
// ser はシリーズ番号5つ（あたま・みぎうで・ひだりうで・どうたい・きゃくぶ）
const robo = (ser, t = 0, lv = 0, kai) => Object.fromEntries(G.SLOTS.map((s, i) => { const n = {}, it = { p: s + '_0' + ser[i], q: 'plain', t, n, ...(kai ? { k: 1 } : {}) }; for (let k = 0; k < Math.min(lv, 5 + it.t); k++) { const w = WANT[s][k % 3]; n[w] = (n[w] || 0) + 1; } return [s, it]; }));
const med = (a, q = .5) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
module.exports = { G, fight, trip, robo, med };
