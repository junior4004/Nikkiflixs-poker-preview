var CACHE='nikkiflixs-v371';
self.addEventListener('install',function(e){self.skipWaiting();});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(names){
    return Promise.all(names.map(function(n){if(n!==CACHE)return caches.delete(n);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return;
  var fresh=/\.(?:html|js)$/.test(url.pathname); e.respondWith(fetch(e.request,fresh?{cache:'no-store'}:undefined).then(function(r){
    if(r&&r.ok){var c=r.clone();caches.open(CACHE).then(function(cache){cache.put(e.request,c);});}
    return r;
  }).catch(function(){return caches.match(e.request,{ignoreSearch:true});}));
});
