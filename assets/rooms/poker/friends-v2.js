/* Nikkiflixs friends + invite + chat v2 (pill top-left, never over betting). Server-side only; phone holds login token.
   Collapsed pill by default — covers nothing until the player opens it. X closes. */
(function(){
'use strict';
var API='https://129-146-136-28.sslip.io';
function tok(){try{return localStorage.getItem('nikkiflixs_session')||localStorage.getItem('nikkiflixs_session_token')||''}catch(e){return ''}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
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
    if(r.hold&&!myTable)setTimeout(function(){location.href='/assets/rooms/poker/'+r.hold.table+'.html?v=28&hold=1'},1600);
    refresh();
  }).catch(function(){try{localStorage.removeItem('nf_invite')}catch(e){}});
}
function banner(txt){
  var b=document.createElement('div');b.className='nf-fr-banner';b.textContent=txt;
  var x=document.createElement('button');x.textContent='✕';x.onclick=function(){b.remove()};
  b.appendChild(x);document.body.appendChild(b);setTimeout(function(){if(b.parentNode)b.remove()},9000);
}
var css=document.createElement('style');css.textContent=
'.nf-fr-pill{width:auto!important;margin:0!important;position:fixed;left:calc(8px + env(safe-area-inset-left));top:calc(72px + env(safe-area-inset-top));z-index:99990;background:linear-gradient(180deg,#a01c29,#6d1119);color:#ffe9b0;border:2px solid #efc46e;border-radius:999px;padding:10px 16px;font:800 14px Montserrat,Arial,sans-serif;letter-spacing:.06em;box-shadow:0 4px 14px #000a;cursor:pointer}'+
'.nf-fr-badge{background:#efc46e;color:#1a1005;border-radius:999px;padding:1px 7px;margin-left:6px;font-size:12px}'+
'.nf-fr-panel{position:fixed;left:8px;top:calc(120px + env(safe-area-inset-top));z-index:99991;width:min(360px,94vw);max-height:72vh;display:none;flex-direction:column;background:linear-gradient(170deg,#170b09,#0b0506);color:#f5ead2;border:2px solid #c9a24d;border-radius:16px;box-shadow:0 18px 50px #000;font-family:Montserrat,Arial,sans-serif;overflow:hidden}'+
'.nf-fr-panel.open{display:flex}'+
'.nf-fr-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #8a6a34}'+
'.nf-fr-head b{flex:1;color:#f2c76f;letter-spacing:.05em}'+
'.nf-fr-x{background:none;border:1px solid #a37c33;color:#ffe9b0;border-radius:8px;width:34px;height:34px;font-size:16px;cursor:pointer}'+
'.nf-fr-tabs{display:flex;gap:6px;padding:8px 10px 0}'+
'.nf-fr-tabs button{flex:1;padding:9px 4px;border-radius:9px;border:1px solid #77592c;background:#1d1108;color:#d9cbb1;font:800 12px Montserrat,Arial;letter-spacing:.05em;cursor:pointer}'+
'.nf-fr-tabs button.on{background:linear-gradient(180deg,#a01c29,#6d1119);color:#ffe9b0;border-color:#efc46e}'+
'.nf-fr-body{overflow-y:auto;padding:10px 12px;min-height:120px}'+
'.nf-fr-row{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #3a2a16}'+
'.nf-fr-dot{width:10px;height:10px;border-radius:50%;background:#555;flex:0 0 auto}.nf-fr-dot.on{background:#37d67a}'+
'.nf-fr-name{flex:1;min-width:0}.nf-fr-name b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nf-fr-name small{color:#cbbda6}'+
'.nf-fr-btn{padding:8px 10px;border-radius:8px;border:1px solid #c9a24d;background:#241708;color:#f2c76f;font:800 11px Montserrat,Arial;cursor:pointer}'+
'.nf-fr-btn.hot{background:linear-gradient(180deg,#a01c29,#6d1119);color:#ffe9b0}'+
'.nf-fr-small{background:none;border:none;color:#9c8a6a;font-size:11px;cursor:pointer;padding:4px}'+
'.nf-fr-in{width:100%;box-sizing:border-box;padding:11px;border-radius:9px;border:1px solid #77592c;background:#0a0503;color:#fff;font-size:15px;margin:6px 0}'+
'.nf-fr-big{width:100%;padding:14px;border-radius:11px;border:2px solid #efc46e;background:linear-gradient(180deg,#a01c29,#6d1119);color:#ffe9b0;font:900 16px Montserrat,Arial;letter-spacing:.05em;cursor:pointer;margin:6px 0}'+
'.nf-fr-msg{margin:6px 0;font-size:14px;line-height:1.35}.nf-fr-msg b{color:#f2c76f}'+
'.nf-fr-note{color:#cbbda6;font-size:13px;line-height:1.45}'+
'.nf-fr-banner{position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));z-index:99992;background:#170b09;color:#ffe9b0;border:2px solid #efc46e;border-radius:12px;padding:12px 14px;font:700 14px Montserrat,Arial;box-shadow:0 10px 30px #000;max-width:92vw}'+
'.nf-fr-banner button{margin-left:10px;background:none;border:none;color:#ffe9b0;font-size:16px;cursor:pointer}'+
'.nf-fr-sendrow{display:flex;gap:6px;padding:8px 10px;border-top:1px solid #8a6a34}'+
'.nf-fr-sendrow input{flex:1;min-width:0;padding:11px;border-radius:9px;border:1px solid #77592c;background:#0a0503;color:#fff;font-size:15px}';
document.head.appendChild(css);

var pill=document.createElement('button');pill.className='nf-fr-pill';pill.innerHTML='FRIENDS<span class="nf-fr-badge" style="display:none"></span>';
var panel=document.createElement('div');panel.className='nf-fr-panel';
panel.innerHTML='<div class="nf-fr-head"><b>FRIENDS &amp; CHAT</b><button class="nf-fr-x" aria-label="Close">✕</button></div>'+
'<div class="nf-fr-tabs"><button data-t="friends" class="on">FRIENDS</button><button data-t="chat">CHAT</button><button data-t="invite">INVITE</button></div>'+
'<div class="nf-fr-body"></div><div class="nf-fr-sendrow" style="display:none"><input placeholder="Type a message…" maxlength="500"><button class="nf-fr-btn hot">SEND</button></div>';
function mount(){if(!document.body)return setTimeout(mount,300);document.body.appendChild(pill);document.body.appendChild(panel);
  if(/[?&]hold=1/.test(location.search))banner('Your seat is held for 10 minutes — tap SIT IN.');
  tryRedeem();refresh();heartbeat();}
mount();
var body=panel.querySelector('.nf-fr-body'),sendRow=panel.querySelector('.nf-fr-sendrow'),sendIn=sendRow.querySelector('input');
var tab='friends',data={friends:[],mail:[],holds:[]},chatWith=myTable?('table:'+myTable):'',chatSince=0,chatTimer=null;
pill.onclick=function(){panel.classList.toggle('open');if(panel.classList.contains('open')){refresh();render()}};
panel.querySelector('.nf-fr-x').onclick=function(){panel.classList.remove('open')};
panel.querySelectorAll('.nf-fr-tabs button').forEach(function(b){b.onclick=function(){tab=b.dataset.t;panel.querySelectorAll('.nf-fr-tabs button').forEach(function(x){x.classList.toggle('on',x===b)});render()}});
function badge(){var n=(data.unread_mail||0)+data.friends.reduce(function(s,f){return s+(f.unread||0)},0);var el=pill.querySelector('.nf-fr-badge');el.style.display=n?'':'none';el.textContent=n}
function refresh(){if(!tok()){pill.style.display='none';return}pill.style.display='';
  api('GET','/api/friends').then(function(d){data=d;badge();if(panel.classList.contains('open')&&tab==='friends')render()}).catch(function(){});}
function heartbeat(){if(tok())api('POST','/api/presence',{table:myTable}).catch(function(){});tryRedeem();setTimeout(heartbeat,30000)}
function prettyTable(t){return t.replace('table-','').replace(/-v[0-9]+$/,'').replace('-',' ').toUpperCase()}
function render(){
  sendRow.style.display=tab==='chat'?'flex':'none';
  if(chatTimer){clearInterval(chatTimer);chatTimer=null}
  if(!tok()){body.innerHTML='<p class="nf-fr-note">Log in first — friends and chat live on your account.</p>';return}
  if(tab==='friends'){
    var h='';
    (data.mail||[]).forEach(function(m){h+='<div class="nf-fr-row"><div class="nf-fr-name"><b>'+esc(m.frm)+'</b><small>'+esc(m.body)+'</small></div>'+(m.link?'<a class="nf-fr-btn hot" style="text-decoration:none" href="'+esc(m.link)+'">JOIN TABLE</a>':'')+'</div>'});
    if(data.mail&&data.mail.length)h+='<button class="nf-fr-small" id="nfFrRead">Mark read</button>';
    h+='<input class="nf-fr-in" id="nfFrAdd" placeholder="Friend username"><button class="nf-fr-big" id="nfFrAddBtn">ADD FRIEND</button>';
    if(!data.friends.length)h+='<p class="nf-fr-note">No friends yet. Tap INVITE and send your link — when they sign up you are friends right away.</p>';
    data.friends.forEach(function(f){
      h+='<div class="nf-fr-row"><span class="nf-fr-dot'+(f.online?' on':'')+'"></span><div class="nf-fr-name"><b>'+esc(f.username)+(f.unread?' ('+f.unread+')':'')+'</b><small>'+(f.online?(f.table?'At '+esc(prettyTable(f.table)):'Online'):'Offline')+'</small></div>'+
      '<button class="nf-fr-btn" data-chat="'+esc(f.username)+'">CHAT</button>'+
      '<button class="nf-fr-btn hot" data-inv="'+esc(f.username)+'">INVITE</button>'+
      '<button class="nf-fr-small" data-block="'+esc(f.username)+'">block</button>'+
      '<button class="nf-fr-small" data-report="'+esc(f.username)+'">report</button></div>';
    });
    body.innerHTML=h;
    var rb=body.querySelector('#nfFrRead');if(rb)rb.onclick=function(){api('POST','/api/mail-read',{}).then(refresh)};
    body.querySelector('#nfFrAddBtn').onclick=function(){var v=body.querySelector('#nfFrAdd').value.trim();if(!v)return;
      api('POST','/api/friend',{username:v}).then(function(){banner(v+' added.');refresh()}).catch(function(e){banner(e.message)})};
    body.querySelectorAll('[data-chat]').forEach(function(b){b.onclick=function(){chatWith=b.dataset.chat;chatSince=0;tab='chat';panel.querySelectorAll('.nf-fr-tabs button').forEach(function(x){x.classList.toggle('on',x.dataset.t==='chat')});render()}});
    body.querySelectorAll('[data-inv]').forEach(function(b){b.onclick=function(){
      api('POST','/api/invite',{username:b.dataset.inv,table:myTable||'table-red-1-v26'}).then(function(){banner('Invite sent — seat held 10 minutes.')}).catch(function(e){banner(e.message)})}});
    body.querySelectorAll('[data-block]').forEach(function(b){b.onclick=function(){if(confirm('Block '+b.dataset.block+'?'))api('POST','/api/block',{username:b.dataset.block}).then(refresh)}});
    body.querySelectorAll('[data-report]').forEach(function(b){b.onclick=function(){var r=prompt('Report '+b.dataset.report+' — what happened?');if(r)api('POST','/api/report',{username:b.dataset.report,reason:r}).then(function(){banner('Report sent.')})}});
  }
  if(tab==='invite'){
    body.innerHTML='<p class="nf-fr-note">Send this link to a friend. They sign up, get 1,000,000 coins, and you are friends right away'+(myTable?' — with a seat held at your table for 10 minutes':'')+'.</p>'+
    '<button class="nf-fr-big" id="nfFrShare">INVITE FRIENDS</button><input class="nf-fr-in" id="nfFrLink" readonly placeholder="Your invite link"><button class="nf-fr-btn" id="nfFrCopy" style="width:100%;padding:12px">COPY LINK</button>';
    function getLink(cb){api('POST','/api/invite-link',{table:myTable}).then(function(r){body.querySelector('#nfFrLink').value=r.url;cb(r.url)}).catch(function(e){banner(e.message)})}
    body.querySelector('#nfFrShare').onclick=function(){getLink(function(url){
      if(navigator.share)navigator.share({title:'Nikkiflixs Poker Club',text:'Come play poker with me at Nikkiflixs — 1,000,000 free coins when you sign up.',url:url}).catch(function(){});
      else if(navigator.clipboard)navigator.clipboard.writeText(url).then(function(){banner('Invite link copied — send it to your friend.')});
    })};
    body.querySelector('#nfFrCopy').onclick=function(){getLink(function(url){if(navigator.clipboard)navigator.clipboard.writeText(url).then(function(){banner('Invite link copied.')})})};
  }
  if(tab==='chat'){
    var opts=(myTable?'<option value="table:'+myTable+'">TABLE CHAT — '+esc(prettyTable(myTable))+'</option>':'')+
      data.friends.map(function(f){return '<option value="'+esc(f.username)+'">'+esc(f.username)+'</option>'}).join('');
    if(!chatWith&&data.friends.length)chatWith=data.friends[0].username;
    body.innerHTML='<select class="nf-fr-in" id="nfFrWho">'+opts+'</select><div id="nfFrMsgs"><p class="nf-fr-note">'+(opts?'':'Add a friend first, or open chat at a table.')+'</p></div>';
    var sel=body.querySelector('#nfFrWho');sel.value=chatWith;
    sel.onchange=function(){chatWith=sel.value;chatSince=0;body.querySelector('#nfFrMsgs').innerHTML='';pollChat()};
    chatSince=0;pollChat();chatTimer=setInterval(pollChat,3000);
  }
}
function pollChat(){
  if(tab!=='chat'||!chatWith)return;
  var path=chatWith.indexOf('table:')===0?('/api/chat?table='+encodeURIComponent(chatWith.slice(6))+'&since='+chatSince)
    :('/api/chat?with='+encodeURIComponent(chatWith)+'&since='+chatSince);
  api('GET',path).then(function(r){
    var box=body.querySelector('#nfFrMsgs');if(!box)return;
    if(chatSince===0)box.innerHTML=r.messages.length?'':'<p class="nf-fr-note">No messages yet. Say hello.</p>';
    r.messages.forEach(function(m){chatSince=Math.max(chatSince,m.id);
      var d=document.createElement('div');d.className='nf-fr-msg';d.innerHTML='<b>'+esc(m.frm)+':</b> '+esc(m.body);box.appendChild(d)});
    body.scrollTop=body.scrollHeight;refresh();
  }).catch(function(e){var box=body.querySelector('#nfFrMsgs');if(box)box.innerHTML='<p class="nf-fr-note">'+esc(e.message)+'</p>'});
}
sendRow.querySelector('button').onclick=sendChat;
sendIn.addEventListener('keydown',function(e){if(e.key==='Enter')sendChat()});
function sendChat(){
  var v=sendIn.value.trim();if(!v||!chatWith)return;
  var payload=chatWith.indexOf('table:')===0?{table:chatWith.slice(6),body:v}:{to:chatWith,body:v};
  api('POST','/api/chat/send',payload).then(function(){sendIn.value='';pollChat()}).catch(function(e){banner(e.message)});
}
setInterval(refresh,20000);
})();
