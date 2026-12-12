const CACHE="jornada-pwa-shell-v6";
const ASSETS=["./","./index.html","./style.css","./app.mjs","./model.mjs","./vault.mjs","./xlsx.mjs","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png",...[300,400,500,600,700].map(w=>"./roboto-latin-"+w+"-normal.woff2")];
self.addEventListener("install",e=>e.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(x=>new Request(new URL(x,self.registration.scope),{cache:"reload"})));await self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("jornada-pwa-shell-")&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(e.request.method!=="GET"||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 if(e.request.mode==="navigate"){e.respondWith(caches.open(CACHE).then(c=>c.match(new URL("./index.html",scope))).then(r=>r||fetch(e.request)));return}
 const allowed=ASSETS.some(x=>new URL(x,scope).href===u.href);
 if(allowed)e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});