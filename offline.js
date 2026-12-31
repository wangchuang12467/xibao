'use strict';
// Only the fixed public assets of this app go into the cache.
const prefix = 'men-dian-xibao-static-';
const key = prefix+'4';
const scope = self.registration.scope;
const home = new URL('./',scope).href;
const typeface = new URL('noto-sc.woff2',scope).href;
const files = ['index.html','brand.svg','chevron.svg','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','style.css?v=5','export.js?v=4','fonts.js?v=5','layout.js?v=5','read.js?v=4','app.js?v=5'].map(p=>new URL(p,scope).href);
// GitHub Pages also serves index.html at the extensionless address.
const pages=new Set([home,files[0],new URL('index',scope).href,new URL('mobile',scope).href,new URL('mobile.html',scope).href]);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache = await caches.open(key);
 await cache.addAll(files.map(u=>new Request(u,{cache:'reload'})));
 // The page also works with the system's Chinese typeface if this is unavailable.
 await cache.add(new Request(typeface,{cache:'force-cache'})).catch(()=>{});
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==key);
 await Promise.all(old.map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin)return;
 const isPage = event.request.mode==='navigate' && pages.has(url.origin+url.pathname);
 const asset=isPage?files[0]:url.href;
 if(!files.includes(asset)&&asset!==typeface)return;
 event.respondWith((async()=>{
   const cache=await caches.open(key);
   const saved=await cache.match(asset,{ignoreVary:true});
   return saved||fetch(event.request);
 })());
});
