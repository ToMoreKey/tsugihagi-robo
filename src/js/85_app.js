// ホーム画面への追加とオフライン対応。オフラインの中身は src/sw.js
const APP = {
  ask: null,                                                       // Androidなどで、追加の確認を出すためのもの
  on: () => matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  ios: () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
};
// Android用のアプリ（android/）の中で動いているとき。ブラウザではないので、コピー・写真・画面の向きは、アプリの機能（TGApp）を使う
const NATIVE = window.TGApp || null;
if (NATIVE) {
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => NATIVE.copy(t) } }); } catch (e) { /* もとのコピーを使う */ }
  // 「戻る」：開いている窓を閉じるか、画面の「もどる」を押したことにする。戻る先がなければ false（アプリが後ろへ下がる）
  window.appBack = () => {
    const tap = q => { const e = [...document.querySelectorAll(q)].find(x => x.offsetParent !== null && !x.disabled && getComputedStyle(x).visibility !== 'hidden'); if (e) e.click(); return !!e; };
    if (!$('modal').hidden) { tap('#mbox .close'); return true; }
    if (['title', 'home', 'start'].includes(screen)) return false;
    if (screen === 'battle') { tap('#quit,#skip,#dr-skip'); return true; }
    tap({ garage: '#gback', stage: '#back', special: '#rback', town: '#fromtown', gacha: '#fromhut', menu: '#mback', ending: '#endback', talk: '#tkskip' }[screen] || '#none'); return true;
  };
}
// アプリの自動更新（TEST版だけ）。新しい版がそろったら、Web版と同じように、ホームで読み込み直す。ok=false は、アプリそのものを入れ直さないと使えない版
if (NATIVE) window.appNews = ok => { if (!ok) { if (!NEWS.old) toast('新しい版は、アプリの入れ直しが必要です'); NEWS.old = true; return; } NEWS.ready = true; if (screen === 'title' && $('modal').hidden) { NEWS.ready = false; location.reload(); return; } if (screen === 'home' && $('modal').hidden && !CO) newsGo(); };
// 取っているところを、上の帯に出す。done=-1 は失敗（理由つき。アプリが自分で取り直す）
if (NATIVE) window.appLoad = (done, all, why) => { const d = $('devBadge'); if (!d) return; let e = $('devNews'); if (!e) { e = el('span'); e.id = 'devNews'; d.append(e); } e.textContent = done < 0 ? `　更新できず：${why}` : done < all ? `　更新 ${done}/${all}` : '　更新の準備ができました'; };
// 写真を残す・送る。むずかしいときは理由を出す
function nativePhoto(f, send) { const r = new FileReader(); r.onload = () => { const a = NATIVE.photo(r.result.split(',')[1], send); toast(a === 'ok' ? '画像を保存した' : a === 'ask' ? '許可したあと、もう一度押してください' : '画像を保存できませんでした'); }; r.readAsDataURL(f); }
// 新しい版への切り替え。ページにもどったときと、ホームを開いたときに調べ、とっておく分がそろったら、ホームで読み込み直す（戦闘や会話のとちゅうでは切り替えない）
const NEWS = { ready: false, at: 0, every: 60e3, key: 'tsugihagi-renew', sw: () => navigator.serviceWorker };
const newsBox = f => { try { return f(sessionStorage); } catch (e) { return null; } };   // 使えないときは、タイトルから始まるだけ
function newsLook() { if (NEWS.ready || !NEWS.sw() || !NEWS.sw().controller || Date.now() - NEWS.at < NEWS.every) return; NEWS.at = Date.now(); NEWS.sw().getRegistration().then(r => r && r.update()).catch(() => { /* 電波がないとき。また次に */ }); }
// 切り替わったものが、いま動いているページとちがうときだけ、読み込み直す
async function newsCheck() { try { const t = await (await fetch('./')).text(); if ([...document.querySelectorAll('script,head style')].some(e => !t.includes(e.textContent))) { NEWS.ready = true; if (screen === 'home' && $('modal').hidden && !CO) newsGo(); } } catch (e) { /* いまの版のまま続ける */ } }
function newsGo() { if (!NEWS.ready) return false; NEWS.ready = false; if (S.start != null) { save(); newsBox(b => b.setItem(NEWS.key, '1')); } location.reload(); return true; }
// 読み込み直したあとは、タイトルをとばしてホームへ
function newsBack() { if (!newsBox(b => b.getItem(NEWS.key))) return; newsBox(b => b.removeItem(NEWS.key)); if (S.start == null) return; openHome(); toast('新しい版に切り替わりました'); }
if (location.protocol.startsWith('http') && !NATIVE) {
  if (NEWS.sw()) NEWS.sw().addEventListener('controllerchange', newsCheck); document.addEventListener('visibilitychange', () => { if (!document.hidden) newsLook(); });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); APP.ask = e; });
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* オフライン対応なしで続ける */ }));
  if (APP.on() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* 端末に任せる */ });
}
function appPane(d) {
    if (NATIVE) { d.append(el('h3', '', 'Android用のアプリ'), el('p', '', `版 ${NATIVE.version()}。電波がなくても遊べます。`), ...($('devBadge') ? [el('p', '', '新しい版が出ると、電波のあるところで自動で取り、タイトルかホームで切り替わります。取っているあいだは、上の帯に数が出ます。')] : []), el('p', '', 'Web版とは、セーブが別です。「セーブ」のタブで書き出した文字を読み込むと、引きつげます。'), el('p', '', 'アプリを消すと、セーブも消えます。ときどき書き出しておくと安心です。')); return; }
    d.append(el('h3', '', 'ホーム画面に追加'));
    const p = t => d.append(el('p', '', t));
    if (APP.on()) { p('ホーム画面のアプリとして起動しています。電波がなくても遊べます。'); p('新しい版が出たときは、電波のあるところでホームにもどると、自動で切り替わります。'); return; }
    p('ホーム画面にアイコンを置くと、アプリのように大きな画面で開けます。電波がなくても遊べます。');
    if (APP.ios()) { p('① Safariの共有ボタン（四角から上向きの矢印）を押す'); p('② 「ホーム画面に追加」を選ぶ'); d.append(el('p', 'msg', 'iPhone・iPadでは、いまのセーブが引きつがれないことがあります。先に書き出して、追加したアプリの「メニュー」→「セーブ」で読み込んでください。'), button('先にセーブを書き出す', () => openMenu('save'))); return; }
    if (APP.ask) { d.append(button('追加する', async () => { const a = APP.ask; APP.ask = null; a.prompt(); await a.userChoice; openHome(); }, 'go2')); return; }
    p('ブラウザのメニュー（︙など）から、「ホーム画面に追加」か「アプリをインストール」を選んでください。セーブはそのまま使えます。');
}
