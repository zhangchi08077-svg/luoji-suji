/* 每次更新程序，把 VERSION 加 1，手机才会拿到新版本 */
const VERSION="v1";
/* 前缀必须是本程序独有的：同一个 github.io 域名下还有「历史口诀」「法律速记」，绝不能删到它的缓存 */
const PREFIX="lj-suji-",CACHE=PREFIX+VERSION;
const FILES=["./","index.html","data.js","engine.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==="navigate"&&await c.match("./"));
    if(hit)return hit;
    const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r;
  }));
});
