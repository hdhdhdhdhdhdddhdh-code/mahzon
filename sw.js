/* SAT PWA: network-first navigation with NO application/data cache.
   Never intercept API requests, writes, authentication or other resources. */
'use strict';
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});
const offlinePage = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0B1220"><title>SAT Inventory Cloud</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0B1220;color:#fff;font:16px Tahoma,Arial,sans-serif}main{box-sizing:border-box;max-width:450px;padding:32px;text-align:center;line-height:1.9}h1{font-size:23px;color:#FFA91F}p{color:#cbd5e1}button{border:0;border-radius:10px;padding:12px 24px;background:#FFA91F;color:#0B1220;font:inherit;cursor:pointer}</style></head>
<body><main><h1>SAT Inventory Cloud</h1><h2>الاتصال غير متاح</h2><p>يتطلب نظام المخزون اتصالاً بالإنترنت لضمان عرض البيانات الحالية. أعد الاتصال ثم حاول مجدداً.</p><button onclick="location.reload()">إعادة المحاولة</button></main></body></html>`;
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const entry = new URL('index.html', self.registration.scope);
  const scope = new URL(self.registration.scope);
  if (url.pathname !== scope.pathname && url.pathname !== entry.pathname) return;
  event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => new Response(offlinePage, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  })));
});
