// 開いたときの案内の表（22_tips.js）のテスト。手順の数、文の長さ、仕様書の表との食いちがいを見る:  node tools/test_tips.js [table]
//   table を付けると、仕様書（3.5.2）に貼る表を出す
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const TIPS = vm.runInNewContext(read('src/js/22_tips.js') + ';TIPS', {}), PLACE = { home: 'ホーム', garage: 'ガレージ', stage: 'ステージを選ぶ画面', battle: '戦闘', result: '道を選ぶ画面', town: '街', gacha: 'ガチャ小屋', special: 'スペシャル' };
const row = (t, i) => { const at = t.steps.find(s => !s.lead).at; return `| ${i + 1} | ${t.name} | ${t.when} | ${t.steps[0].lead ? `${PLACE[t.steps[0].at]} → ` : ''}${PLACE[at]} | ${t.steps.filter(s => !s.go).length}手 |${t.free ? ' その場で' : ''} |`; };
const table = ['| 順 | 教えること | 出る条件 | 出る所 | 押す手 | 数え方 |', '| --- | --- | --- | --- | --- | --- |', ...TIPS.map(row)].join('\n');
if (process.argv[2] === 'table') { console.log(table); process.exit(); }
for (const t of TIPS) {
  const push = t.steps.filter(s => !s.go), end = t.steps.length; assert(push.length >= 1 && push.length <= 3, t.id + ' は4手以上'); assert(t.steps.every(s => PLACE[s.at]), t.id); assert(t.steps.slice(push.length).every(s => s.go), t.id + ' 結果の文は、最後に置く'); assert(end > push.length || t.id === 'start', t.id + ' 結果の文がない'); assert(push.every(s => s.hl && s.hl.length), t.id + ' 光らせる所がない');
  for (const s of t.steps) { const src = typeof s.say === 'function' ? s.say.toString().match(/`([\s\S]*)`/)[1].replace(/\$\{[^}]*\}/g, '00').replace(/\\n/g, '\n') : s.say, a = src.split('\n'); assert(a.length <= 2 && a.every(x => x.length <= 21), `長い文：${src}`); if (s.at === 'home') assert(a.every(x => x.length <= 19), `ホームには長い：${src}`); }
}
assert.equal(new Set(TIPS.map(t => t.id)).size, TIPS.length); assert(read('docs/spec.md').includes(table), '仕様書の3.5.2の表が古い。node tools/test_tips.js table で作り直す');
console.log(`案内 ${TIPS.length}個\nRESULT: OK`);
