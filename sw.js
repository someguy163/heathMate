// 인터넷이 없어도 앱이 열리게 파일을 폰에 보관함
const CACHE='gym-helper-v2',FILES=['./','manifest.webmanifest','PretendardVariable.woff2','icon-180.png','icon-192.png','icon-512.png'];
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

// 휴식 알림: 앱이 화면에 안 보일 때만 남은 시간을 알림으로 보여줌
let rest=null,job=null;
const O={icon:'icon-192.png',lang:'ko'},wait=ms=>new Promise(r=>setTimeout(r,ms));
const shown=async()=>(await self.clients.matchAll({type:'window',includeUncontrolled:true})).some(c=>c.visibilityState==='visible');
const close=async tag=>(await self.registration.getNotifications({tag})).forEach(n=>n.close());
const hms=t=>new Date(t).toLocaleTimeString('ko-KR',{hour12:false});
const left=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const info=r=>[r.next,r.load].filter(Boolean).join(' · ');
const from=m=>({end:m.end,next:String(m.next||''),load:String(m.load||'')});
async function finish(r){
  if(r.done)return;r.done=true;await close('rest');if(await shown())return;
  const old=await self.registration.getNotifications({tag:'rest-end'});if(old.some(n=>n.data?.end===r.end))return;
  await self.registration.showNotification('휴식 끝!',{...O,tag:'rest-end',renotify:true,vibrate:[300,120,300,120,300],body:info(r)||'다음 세트 시작하세요',data:{end:r.end}});
}
async function run(){
  let last=0;
  while(rest&&!rest.done){
    const r=rest,ms=r.end-Date.now();
    if(ms<=0){await finish(r);break}
    if(await shown()){if(last){last=0;await close('rest')}}
    else if(!last||Date.now()-last>=(ms<11000?1000:5000)-50){last=Date.now();
      if(rest===r)await self.registration.showNotification(hms(r.end)+'까지 휴식',{...O,tag:'rest',silent:true,timestamp:r.end,body:(info(r)?info(r)+'\n':'')+left(r.end-Date.now())+' 남음 ('+hms(Date.now())+' 기준)',actions:[{action:'add',title:'+15초'},{action:'end',title:'휴식 끝내기'}]})}
    await wait(Math.min(1000,Math.max(20,r.end-Date.now())));
  }
  if(!rest||rest.done)await close('rest');
}
const begin=()=>job??=run().catch(()=>{}).finally(()=>{job=null});
self.addEventListener('message',e=>{const m=e.data||{};
  if(m.type==='rest'&&m.end>Date.now()){if(!rest||rest.end!==m.end)rest={...from(m),done:false};e.waitUntil(Promise.all([begin(),close('work'),close('rest-end')]))}
  if(m.type==='stop'){if(rest&&!rest.done&&rest.end-Date.now()<400)return;rest=null;e.waitUntil(close('rest'))}
  if(m.type==='done')e.waitUntil(finish(rest?.end===m.end?rest:from(m)));
  // 휴식이 아닐 때 앱을 나가면 지금 할 운동을 보여줌
  if(m.type==='work')e.waitUntil(shown().then(v=>v?0:self.registration.showNotification('운동 중 · '+String(m.next||''),{...O,tag:'work',silent:true,body:String(m.load||'')})));
  if(m.type==='seen')e.waitUntil(Promise.all([close('rest'),close('rest-end'),close('work')]));
});
self.addEventListener('notificationclick',e=>{const a=e.action;
  e.waitUntil((async()=>{const cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    if(a){if(a==='add'&&rest&&!rest.done){rest={...rest,end:rest.end+15000};begin()}else{rest=null;await close('rest')}cs.forEach(c=>c.postMessage({type:a}));if(job)await job;return}
    e.notification.close();return cs[0]?cs[0].focus():self.clients.openWindow('./')})());
});
