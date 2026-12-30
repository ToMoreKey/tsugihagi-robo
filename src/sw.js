// オフライン対応（Service Worker）。tools/build.py の --pwa が、版とファイル一覧を入れて公開用に書き出す
const PREFIX = '__PREFIX__', CACHE = PREFIX + '__VERSION__', SONGS = PREFIX + 'bgm', FILES = __FILES__;
const BASE = new URL('./', self.location).href;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// 自分の古い版だけを消す（本番とテスト版は、同じ場所を共有しているため）
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE && k !== SONGS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = e.request.url; if (e.request.method !== 'GET' || !u.startsWith(BASE) || u.startsWith(BASE + 'dev/')) return; // 本番は、テスト版に手を出さない
  if (e.request.mode === 'navigate') { e.respondWith(page(e.request)); return; }
  if (u.startsWith(BASE + 'assets/bgm/') || u.startsWith(BASE + 'assets/amb/') || u.startsWith(BASE + 'assets/cut/')) { e.respondWith(song(e.request)); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});
// 音楽と必殺の絵・音は大きいので、先には取らない。一度使ったものだけを残し、中身が新しくなったら前のものを消す
async function song(req) {
  const c = await caches.open(SONGS), had = await c.match(req); if (had) return had;
  const r = await fetch(req); if (r.status === 200) { const copy = r.clone(); (async () => { await c.delete(req, { ignoreSearch: true }); await c.put(req, copy); })().catch(() => {}); }
  return r;
}
// ページは新しいものを優先し（ブラウザが残した古いページは使わない）、つながらないか遅いときは、とっておいたものを出す
async function page(req) {
  const c = await caches.open(CACHE), saved = await c.match('./'); if (!saved) return fetch(req);
  const net = fetch(new Request(req, { cache: 'no-cache' })).then(r => r.ok ? r : saved.clone()).catch(() => saved.clone());
  return Promise.race([net, new Promise(ok => setTimeout(() => ok(saved.clone()), 3000))]);
}
