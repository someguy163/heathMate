// 인터넷이 없어도 앱이 열리게 파일을 폰에 보관함
const CACHE='gym-helper-v1',FILES=['./','manifest.webmanifest','PretendardVariable.woff2','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('gym-helper-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(e.request.mode==='navigate'){
    // 새 버전을 먼저 받고, 3초 안에 안 되면 보관한 화면을 엶
    const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{if(r.ok){const k=r.clone();await(await caches.open(CACHE)).put('./',k)}return r});
    e.waitUntil(net.catch(()=>{}));
    e.respondWith(Promise.race([net.then(r=>r.ok?r:Promise.reject()),new Promise((_,n)=>setTimeout(n,3000))]).catch(async()=>await caches.match('./')||net));
    return;
  }
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
