// ホーム画面への追加とオフライン対応。オフラインの中身は src/sw.js
const APP = {
  ask: null,                                                       // Androidなどで、追加の確認を出すためのもの
  on: () => matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  ios: () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
};
if (location.protocol.startsWith('http')) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); APP.ask = e; });
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* オフライン対応なしで続ける */ }));
  if (APP.on() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* 端末に任せる */ });
}
function appPane(d) {
    d.append(el('h3', '', 'ホーム画面に追加'));
    const p = t => d.append(el('p', '', t));
    if (APP.on()) { p('ホーム画面のアプリとして起動しています。電波がなくても遊べます。'); p('新しい版が出たときは、電波のあるところで開き直すと切り替わります。'); return; }
    p('ホーム画面にアイコンを置くと、アプリのように大きな画面で開けます。電波がなくても遊べます。');
    if (APP.ios()) { p('① Safariの共有ボタン（四角から上向きの矢印）を押す'); p('② 「ホーム画面に追加」を選ぶ'); d.append(el('p', 'msg', 'iPhone・iPadでは、いまのセーブが引きつがれないことがあります。先に書き出して、追加したアプリの「メニュー」→「セーブ」で読み込んでください。'), button('先にセーブを書き出す', () => openMenu('save'))); return; }
    if (APP.ask) { d.append(button('追加する', async () => { const a = APP.ask; APP.ask = null; a.prompt(); await a.userChoice; openHome(); }, 'go2')); return; }
    p('ブラウザのメニュー（︙など）から、「ホーム画面に追加」か「アプリをインストール」を選んでください。セーブはそのまま使えます。');
}
