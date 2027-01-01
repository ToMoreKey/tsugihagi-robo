// 機能が開いたときの案内の表。文・順番・出す条件を直すときは、ここだけを直せばよい（動かすのは 65_guide.js の tipTick）
//   1回のホームで出すのは1つまで。いくつも重なったら、上にあるもの（いちばん役に立つもの）を先に出し、残りは次のホームに回す
// ---- 書き方
//   id セーブの seen に残す名前　name 教えること　when 出る条件の説明（仕様書の表と同じ）　need 出してよいか　free 1回のホームに数えない（その場で必要なもの）
//   steps 手順（押すのは3手まで） { at:画面, pop:窓の中なら1, say:文, hl:光らせる所, lead:そこへ行くまでの道案内（とばして始めてもよい）, prep:出す前の用意, ok:押したあと、進んでよいか, when:この手順を出してよいか, go:'any' なら結果の文（どこかを押すと消える）, sec:結果の文を消すまでの秒 }
//   文は2行まで、1行は20字まで。数字は、データから入れる
const tipSel = x => { if (x.u !== gSel) { gSlot = PARTS[x.p].slot; gSel = x.u; drawGarage(); } };   // ガレージで、そのパーツを選ぶ
const wornList = () => SLOTS.map(worn), tipTune = () => { const ok = x => x && canGrow(x) && S.screws >= costOf(x), a = itemOf(S, gSel); return ok(a) && wearing(S, a.u) ? a : wornList().find(ok); };
const tipQuirk = () => { const ok = x => x && x.q !== 'plain', a = itemOf(S, gSel); return ok(a) ? a : wornList().find(ok) || S.items.find(ok); };
const tipFuse = () => S.items.filter(x => x.t === 0 && !x.f && mateOf(S, x).length).sort((a, b) => wearing(S, b.u) - wearing(S, a.u))[0];
// あと1つ付けると、3つそろうパーツ
const tipSet = () => { const n = {}; for (const x of wornList()) { const k = PARTS[x.p].series; n[k] = (n[k] || 0) + 1; } return S.items.find(x => { const k = PARTS[x.p].series; return n[k] === 2 && SET_TEXT[k] && PARTS[worn(PARTS[x.p].slot).p].series !== k; }); };
const loadNow = () => loadOf(Object.fromEntries(SLOTS.map(s => [s, statsOf(worn(s))]))), nextLand = () => STAGES[Math.min(LAST_STAGE, S.cleared + 1)].land;
const TIPS = [
  { id: 'start', name: 'はじめての出撃', when: '練習場を出たとき', free: 1, need: () => !S.cleared && !S.trip, steps: [
    { at: 'home', lead: 1, say: 'いよいよ、出発です！\n「出撃」を押しましょう', hl: ['#go'] },
    { at: 'stage', say: 'いよいよ、本番です！\n「出撃」を押しましょう', hl: ['#card .btns .main'] }] },
  { id: 'way', name: '道の選択と、耐久の持ちこし', when: 'はじめてエリアを越えたとき', free: 1, need: () => S.trip && S.trip.a > 0 && S.trip.a < areasOf(S.trip.st), steps: [
    { at: 'result', say: '減った耐久は、次のエリアへ持ちこします。\n道を1つ、選びましょう', hl: ['.ways .way'] },
    { at: 'battle', say: () => `「${ROUTES[S.trip.route].name}」を選びました！\n${ROUTES[S.trip.route].foe}`, go: 'any', sec: 5, when: () => S.trip && S.trip.route && ROUTES[S.trip.route].foe }] },
  { id: 'equip', name: '付け替えと、▲▼の見方', when: 'はじめてパーツをもらったとき', free: 1, need: () => !!newPart(), steps: [
    { at: 'home', lead: 1, say: 'パーツがもらえました！\n「ガレージ」で、付けてみましょう', hl: ['#togarage'] },
    { at: 'garage', prep: () => { const x = itemOf(S, gSel); if (wearing(S, x.u)) tipSel(newPart()); }, say: '▲は上がる所、▼は下がる所です。\n「付け替える」を押してみましょう', hl: ['#equip'] },
    { at: 'garage', say: '姿と、できることが変わりました！\nパーツに、強い弱いはありません', hl: ['#gback'], go: 'any' }] },
  { id: 'town', name: '街', when: 'ステージ1をクリアして、建てられる建物があるとき', need: () => townOpen(S) && Object.keys(TOWN).some(k => !townLv(S, k) && buildOk(S, k)), steps: [
    { at: 'home', lead: 1, say: '「街」が開きました！\n資材で、建物を建てましょう', hl: ['#totown'] },
    { at: 'town', say: '光っている空き地を、押しましょう', hl: ['#lots .lot.none.new'] },
    { at: 'town', pop: 1, say: '資材とネジで、建てられます。\n「建てる」を押しましょう', hl: ['#build'], ok: () => $('modal').hidden },
    { at: 'town', say: '建ちました！ 街の建物は、\nネジやパーツ集めを助けてくれます', go: 'any' }] },
  { id: 'hut', name: 'ガチャ小屋と、金のネジ', when: 'ステージ2をクリアしたとき', need: () => hutOpen(S), steps: [
    { at: 'home', lead: 1, say: '街に「ガチャ小屋」が建ちました！\n見に行ってみましょう', hl: ['#totown'] },
    { at: 'town', lead: 1, say: '「ガチャ小屋」を押しましょう', hl: ['#lots [data-k=gacha]'] },
    { at: 'gacha', say: 'お金は使わず「金のネジ」で回します。\n1回、まわしてみましょう', hl: ['#g-one'], when: () => !GS.play && GS.tab === 'gold', ok: () => !!GS.play },
    { at: 'gacha', say: () => `1回まわすと「設計図」が1枚。\n${GACHA.plan}枚で、好きなパーツを選べます`, hl: ['#g-plan'], go: 'any', when: () => !GS.play }] },
  { id: 'rival', name: 'スペシャル', when: '1章をクリアしたとき', need: () => rivalSeen().length > 0, steps: [
    { at: 'home', lead: 1, say: '「スペシャル」が開きました！\nお客さんが、待っていますよ', hl: ['#torival'] },
    { at: 'special', say: '上のタブで、相手の種類を選べます。\n押してみましょう', hl: ['#sptabs button:not(.sel)'] },
    { at: 'special', say: '勝つと、相手のパーツがもらえます。\n何度でも、いどめますよ', go: 'any' }] },
  { id: 'daily', name: 'ログインボーナスと、きょうの目標', when: 'ステージ2をクリアしたとき', need: () => hutOpen(S), steps: [
    { at: 'home', say: '「きょうの目標」ができました！\n押してみましょう', hl: ['#daily'] },
    { at: 'home', pop: 1, say: '1つ終えるごとに「金のネジ」が1個。\n毎日、はじめて開いたときにももらえます', go: 'any' }] },
  { id: 'tower', name: 'はてなしの塔', when: '1章をクリアしたとき', need: () => extraOpen(S) && !S.tower && !S.run, steps: [
    { at: 'home', say: '「塔」が開きました！\n終わりのない、力だめしの場所です', hl: ['#tower'] },
    { at: 'home', pop: 1, say: () => `${TOWER.step}階ごとにボスが出ます。勝つたびに、\n「帰る」か「続ける」かを選べますよ`, hl: ['#mbox .go2'], go: 'any' }] },
  { id: 'moon', name: '5章', when: '4章のエンディングを見たあと', need: () => OPEN.moon && S.cleared === END_STAGE && !!S.story[END_CH], steps: [
    { at: 'home', lead: 1, say: () => `5章「${CHAPTERS[5].name}」が開きました！\n「出撃」を押してみましょう`, hl: ['#go'] },
    { at: 'stage', say: '新しいロボたちが、待っています。\n準備ができたら「出撃」です', hl: ['#card .btns .main'], go: 'any' }] },
  { id: 'reqs', name: '依頼と、実績', when: 'ステージ6をクリアしたとき', need: () => S.cleared > CHAPTER1, steps: [
    { at: 'home', lead: 1, say: '街から「依頼」が届いています。\n「街」へ行ってみましょう', hl: ['#totown'] },
    { at: 'town', say: '「依頼」は、街の人のたのみごとです。\n押してみましょう', hl: ['#toreq'] },
    { at: 'town', pop: 1, say: 'かなえると、ネジと資材がもらえます。\n「実績」は、メニューで見られますよ', go: 'any' }] },
  // ---- ステージを選ぶ画面と、戦闘
  { id: 'road', name: '「出撃」と「ボス直行」のちがい', when: 'はじめてボス直行ができるようになって、ステージを選ぶ画面を開いたとき', need: () => !!document.querySelector('#card .roads'), steps: [
    { at: 'stage', say: '「ボス直行」が、できるようになりました！\nごほうびのちがいを、見てみましょう', hl: ['#card .roads'] },
    { at: 'stage', pop: 1, say: '「出撃」は、ごほうびが多くて、\n「ボス直行」は、早く終わりますよ', go: 'any' }] },
  { id: 'hard', name: 'ハードと「改」', when: '章をクリアして、ステージを選ぶ画面を開いたとき', need: () => hardOpen(S, stSel) && !stHard, steps: [
    { at: 'stage', say: '「ハード」が開きました！\n押すと、切り替わります', hl: ['#hard'], ok: () => stHard },
    { at: 'stage', say: '敵は強くなりますが、クセが2つ付いた\n「改」のパーツが落ちます', hl: ['#hard'], go: 'any' }] },
  { id: 'auto', name: 'AUTOと、ほしい部位を狙う', when: 'ステージ3をクリアして、戦っているとき', need: () => S.cleared >= 3 && !S.opt.auto && !lastRun.tower && !lastRun.ride && !!B && B.state === 'command' && V.hold <= 0 && V.walk <= 0, steps: [
    { at: 'battle', say: '「AUTO」で、ロボが自分で戦います。\n押してみましょう', hl: ['#auto'], ok: () => S.opt.auto, when: () => !!B && B.state === 'command' },
    { at: 'battle', say: 'もう一度押すと、自分で選べます。\nメニューの「設定」で、狙う部位も選べます', hl: ['#auto'], go: 'any', sec: 8 }] },
  // ---- ガレージ
  { id: 'tune', name: '強化', when: 'ネジがたまって、ガレージを開いたとき', need: () => seen('equip') && !!tipTune(), steps: [
    { at: 'garage', prep: () => tipSel(tipTune()), say: '「ネジ」がたまりましたね！\n「強化」を押してみましょう', hl: ['#tune'] },
    { at: 'garage', pop: 1, say: '伸ばしたい項目を、1つ押しましょう。\nあとで、やり直すこともできます', hl: ['#mbox .tunes button:not(:disabled)'] },
    { at: 'garage', pop: 1, say: 'もう一度押すと、決まります', hl: ['#mbox .tunes .arm'], ok: () => !document.querySelector('#mbox .tunes .arm') },
    { at: 'garage', pop: 1, say: '伸びました！ ネジは、エリアや\nボスに勝つと、もらえますよ', go: 'any' }] },
  { id: 'fuse', name: '★と、重ねる', when: 'ステージ3をクリアして、同じパーツが2つあるとき', need: () => S.cleared >= 3 && !!tipFuse(), steps: [
    { at: 'garage', prep: () => tipSel(tipFuse()), say: () => `同じ名前のパーツが、${mateOf(S, itemOf(S, gSel)).length + 1}個あります。\n「重ねる」を押してみましょう`, hl: ['#stack'] },
    { at: 'garage', pop: 1, say: '材料にするパーツを、1つ押しましょう', hl: ['#mbox .grid button'] },
    { at: 'garage', pop: 1, say: '材料は、なくなります。\nよければ、下のボタンで決定です', hl: ['#pick-go'], ok: () => $('modal').hidden },
    { at: 'garage', say: () => `★が増えて、強くなりました！\n★${TRAIT_AT}で、とくべつな力も付きますよ`, go: 'any' }] },
  { id: 'quirk', name: 'クセ', when: '付け替えたあと、クセのあるパーツを持っているとき', need: () => seen('equip') && !!tipQuirk(), steps: [
    { at: 'garage', prep: () => tipSel(tipQuirk()), say: 'パーツには「クセ」が1つ付きます。\n「くわしく」を押してみましょう', hl: ['#more'] },
    { at: 'garage', pop: 1, say: '「クセ」は、得意と苦手のことです。\n同じ名前でも、1個ずつちがいますよ', hl: ['#mbox .quirk'], go: 'any' }] },
  { id: 'load', name: '重さと積載', when: 'ステージ2をクリアしたか、重すぎるとき', need: () => seen('equip') && (S.cleared >= 2 || loadNow().k < 1), steps: [
    { at: 'garage', say: 'パーツには「重さ」があります。\n「きゃくぶ」を押してみましょう', hl: ['#slots [data-s=legs]'] },
    { at: 'garage', say: '「積載」は、脚がせおえる重さです。\nこえると、動きがおそくなります', hl: ['#load'], go: 'any' }] },
  { id: 'land', name: '脚と地形', when: 'ステージ3をクリアして、ガレージを開いたとき', need: () => S.cleared >= 3, steps: [
    { at: 'garage', say: () => `次のボスの場所は「${nextLand()}」です。\n「きゃくぶ」を押してみましょう`, hl: ['#slots [data-s=legs]'] },
    { at: 'garage', say: '脚には、得意な地形があります。\n「くわしく」を押してみましょう', hl: ['#more'] },
    { at: 'garage', pop: 1, say: '◎は速く、△はおそくなります。\nステージを選ぶ画面でも、分かりますよ', hl: ['#mbox .land'], go: 'any' }] },
  { id: 'set', name: 'シリーズ効果', when: 'ステージ3をクリアして、あと1つで同じ系列が3つそろうとき', need: () => S.cleared >= 3 && !seen('setsee') && !!tipSet(), steps: [
    { at: 'garage', prep: () => tipSel(tipSet()), say: '同じロボのパーツを3つ付けると、\n効果が出ます。これを付けてみましょう', hl: ['#equip'] },
    { at: 'garage', say: '効果が付きました！\n5つそろえると、もっと強くなります', hl: ['#setfx'], go: 'any' }] },
  { id: 'setsee', name: 'シリーズ効果（見る所）', when: 'ステージ6をクリアしても、上の案内が出ていないとき', need: () => S.cleared > CHAPTER1 && !seen('set'), steps: [
    { at: 'garage', say: 'ここに「シリーズ効果」が出ます。\n押してみましょう', hl: ['#setfx'], ok: () => !$('modal').hidden },
    { at: 'garage', pop: 1, say: '同じロボのパーツを3つ付けると、\n効果が付きますよ', go: 'any' }] },
  { id: 'sets', name: '装備セット', when: 'ステージ6をクリアして、ガレージを開いたとき', need: () => S.cleared > CHAPTER1 && !S.sets.some(e => e), steps: [
    { at: 'garage', say: () => `「装備セット」は、${SLOTS.length}か所の装備を\nまとめて残せます。押してみましょう`, hl: ['#gsets button:nth-of-type(2)'] },
    { at: 'garage', say: '新しいセットができました！ 付け替えは、\n選んだセットに、自動で残りますよ', hl: ['#gsets .sel'], go: 'any' }] },
  { id: 'look', name: '塗装・名前・撮影', when: 'ステージ6をクリアして、ガレージを開いたとき', need: () => S.cleared > CHAPTER1, steps: [
    { at: 'garage', say: '「見た目」では、色ぬりと、名前と、\n写真が使えます。押してみましょう', hl: ['#tolook'] },
    { at: 'garage', pop: 1, say: '強さは変わりません。\n好きなように、かざってくださいね', go: 'any' }] },
];
