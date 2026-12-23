const version='lifeos-shell-v12'
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(['./','./index.html','./life.css','./life.js','./manifest.json','./holidays.json','./icons/icon-192.png','./icons/icon-512.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==version&&/^(calendar-planner-v|lifeos-shell-v|calendar-2026-v)/.test(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(url.href.startsWith(self.registration.scope)&&!url.pathname.endsWith('/briefing'))e.respondWith(fetch(e.request).catch(()=>caches.match(url.pathname)))
})
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(a=>a.length?a[0].focus():self.clients.openWindow(self.registration.scope)))})
