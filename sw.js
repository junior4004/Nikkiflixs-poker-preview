var CACHE='nikkiflixs-v349';
// v349 BOOT FIX: v348 precached BOTH 3.27MB tables + index + intro media on
// install (~7.5MB) and fetched every request cache:'reload', so opening the
// table on a phone competed with the precache and re-downloaded 3.27MB fresh
// every time -- stuck behind the PWA splash. Now: tiny precache, navigation
// network-first with 4s timeout to cache, assets cache-first + revalidate.
var ASSETS=['/','/manifest.json','/icon-192.png','/icon-512.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS).catch(function(){return null})}).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(names){return Promise.all(names.map(function(n){if(n!==CACHE)return caches.delete(n)}))}).then(function(){return self.clients.claim()}));
});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return;
  if(e.request.mode==='navigate'){
    e.respondWith(Promise.race([
      fetch(e.request).then(function(r){var c=r.clone();caches.open(CACHE).then(function(cache){cache.put(e.request,c)});return r}),
      new Promise(function(res){setTimeout(function(){caches.match(e.request).then(function(m){if(m)res(m)})},4000)})
    ]).catch(function(){return caches.match(e.request)}));
    return;
  }
  e.respondWith(caches.match(e.request).then(function(hit){
    var net=fetch(e.request).then(function(r){if(r&&r.ok){var c=r.clone();caches.open(CACHE).then(function(cache){cache.put(e.request,c)})}return r}).catch(function(){return hit});
    return hit||net;
  }));
});
