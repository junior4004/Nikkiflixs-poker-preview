/* Nikkiflixs FRIENDS pill v3 — replaces friends-v2.js WHOLE (little in-table
   panel stripped, no stacking). Pill keeps its exact top-left spot and covers
   nothing; tapping it leaves the table/lobby for the full friends & chat room
   (friends-room.html), whose BACK button returns to this exact page.
   Server-side only; phone holds the login token. */
(function(){
'use strict';
var API='https://129-146-136-28.sslip.io';
function tok(){try{return localStorage.getItem('nikkiflixs_session')||localStorage.getItem('nikkiflixs_session_token')||''}catch(e){return ''}}
var m=location.pathname.match(/(table-[a-z]+-[0-9]+-v[0-9]+)\.html/);
var myTable=m?m[1]:'';
/* capture invite link before signup; redeem once logged in */
try{var q=new URLSearchParams(location.search);if(q.get('invite'))localStorage.setItem('nf_invite',q.get('invite'));}catch(e){}
function api(method,path,body){
  return fetch(API+path,{method:method,headers:Object.assign({'Content-Type':'application/json'},tok()?{Authorization:'Bearer '+tok()}:{}),body:body?JSON.stringify(body):undefined})
    .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Something went wrong.');return j})});
}
var redeemed=false;
function tryRedeem(){
  var t='';try{t=localStorage.getItem('nf_invite')||''}catch(e){}
  if(!t||!tok()||redeemed)return;
  redeemed=true;
  api('POST','/api/invite-redeem',{token:t}).then(function(r){
    try{localStorage.removeItem('nf_invite')}catch(e){}
    banner('You are friends with '+r.inviter+(r.hold?' — your seat is held 10 minutes.':''));
    if(r.hold&&!myTable)setTimeout(function(){location.href=r.hold.table+'.html?v=38&hold=1'},1600);
    refresh();
  }).catch(function(){try{localStorage.removeItem('nf_invite')}catch(e){}});
}
function banner(txt){
  var b=document.createElement('div');b.className='nf-fr-banner';b.textContent=txt;
  var x=document.createElement('button');x.textContent='✕';x.onclick=function(){b.remove()};
  b.appendChild(x);document.body.appendChild(b);setTimeout(function(){if(b.parentNode)b.remove()},9000);
}
var css=document.createElement('style');css.textContent=
'.nf-fr-pill{width:auto!important;margin:0!important;position:fixed;left:calc(8px + env(safe-area-inset-left));top:calc(50px + env(safe-area-inset-top));z-index:99990;background:linear-gradient(180deg,#a01c29,#6d1119);color:#ffe9b0;border:2px solid #efc46e;border-radius:999px;padding:10px 16px;font:800 14px Montserrat,Arial,sans-serif;letter-spacing:.06em;box-shadow:0 4px 14px #000a;cursor:pointer;min-height:44px}'+
'.nf-fr-badge{background:#c1121f;color:#fff;border:1.5px solid #efc46e;border-radius:999px;padding:1px 7px;margin-left:6px;font-size:12px}'+
'.nf-fr-banner{position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));z-index:99992;background:#170b09;color:#ffe9b0;border:2px solid #efc46e;border-radius:12px;padding:12px 14px;font:700 14px Montserrat,Arial;box-shadow:0 10px 30px #000;max-width:92vw}'+
'.nf-fr-banner button{margin-left:10px;background:none;border:none;color:#ffe9b0;font-size:16px;cursor:pointer}';
document.head.appendChild(css);
var pill=document.createElement('button');pill.className='nf-fr-pill';
pill.innerHTML='FRIENDS<span class="nf-fr-badge" style="display:none"></span>';
pill.onclick=function(){
  var here=location.pathname.split('/').pop()+location.search;
  location.href='friends-room.html?v=38&from='+encodeURIComponent(here);
};
var onLobby=/club-v3\.html$/.test(location.pathname);
function mount(){
  if(!document.body)return setTimeout(mount,300);
  if(!onLobby)document.body.appendChild(pill);
  if(/[?&]hold=1/.test(location.search))banner('Your seat is held for 10 minutes — tap SIT IN.');
  tryRedeem();refresh();heartbeat();
}
mount();
function refresh(){
  if(!tok()){pill.style.display='none';return}
  pill.style.display='';
  api('GET','/api/friends').then(function(d){
    var n=(typeof d.unread_total==='number')?d.unread_total
      :(d.unread_mail||0)+(d.friends||[]).reduce(function(s,f){return s+(f.unread||0)},0);
    var el=pill.querySelector('.nf-fr-badge');
    el.style.display=n?'':'none';el.textContent=n;
  }).catch(function(){});
}
function heartbeat(){
  if(tok())api('POST','/api/presence',{table:myTable}).catch(function(){});
  tryRedeem();setTimeout(heartbeat,30000);
}
setInterval(refresh,20000);
})();
