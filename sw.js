var CACHE='nikkiflixs-v352';
var ASSETS=['/','/manifest.json','/icon-192.png','/icon-512.png'];
self.addEventListener('install',function(e){self.skipWaiting();e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS).catch(function(){return null;});}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(names){return Promise.all(names.map(function(n){if(n!==CACHE)return caches.delete(n);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return;
  if(e.request.mode==='navigate'){
    e.respondWith(caches.open(CACHE).then(function(cache){
      return cache.match(e.request,{ignoreSearch:true}).then(function(hit){
        var net=fetch(e.request).then(function(r){if(r&&r.ok)cache.put(e.request,r.clone());return r;}).catch(function(){return hit;});
        return hit||net;
      });
    }));return;
  }
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(function(hit){
    if(hit)return hit;
    return fetch(e.request).then(function(r){if(r&&r.ok){var c=r.clone();caches.open(CACHE).then(function(cache){cache.put(e.request,c);});}return r;});
  }));
});
