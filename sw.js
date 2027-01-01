// ホーム画面に追加したアプリを、端末に保存した本体からすぐ起動するための仕組み（Service Worker）
// ・アプリ本体（このフォルダのファイル）は端末に保存し、起動するときは常に端末の中の版を使う（ネットを待たない）
// ・起動したあと裏でネットに新しい版がないか見に行き、あれば保存しておく
// ・新しい版を取りに行くときは、ブラウザの一時保存（最大10分古いことがある）を通さず、必ずサーバーから取る
// ・天気や雲のデータは保存しない（毎回ネットから最新を取る）
const CACHE = 'tenki-tokei-v19';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
// 同じ github.io にある ほかのアプリの保存には触らない（自分の古い版だけを消す）
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.startsWith('tenki-tokei-') && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // 天気・雲・フォントなど外部のデータには関わらない
  const update = fetch(url.href, { cache: 'no-cache' }).then(function (res) {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return res;
  });
  e.respondWith(
    caches.open(CACHE).then(function (c) { return c.match(e.request, { ignoreSearch: true }); }).then(function (saved) {
      if (saved) { e.waitUntil(update.catch(function () {})); return saved; }   // 端末の版ですぐ起動、更新は裏で
      return update.catch(function () { return caches.match('./index.html'); });  // 初回や未保存のファイルだけネットから
    })
  );
});
