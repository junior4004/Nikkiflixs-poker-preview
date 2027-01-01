/* Nikkiflixs Sit & Go v35 (lane D) — 3-player, real wheel, 70/30, no rake.
   Server owns buy-in/payout ledger + seating; table play runs here like the
   cash tables do today (full server game state is the known platform gap). */
(function(){
'use strict';
var Q=new URLSearchParams(location.search);
var LOCAL=/^(localhost|127\.)/.test(location.hostname)||location.protocol==='file:';
var API=(LOCAL&&Q.get('api'))?Q.get('api').replace(/\/$/,''):'https://129-146-136-28.sslip.io';
var $=function(id){return document.getElementById(id)};
function tok(){try{return localStorage.getItem('nikkiflixs_session')||''}catch(e){return ''}}
function fmt(n){return Number(n||0).toLocaleString('en-US')}
function thumb(av){return String(av||'').replace('/gallery/avatar-','/gallery/thumb/avatar-').replace(/\.png$/,'.jpg')}
function imgTag(av,alt,cls){return '<img class="'+cls+'" alt="'+esc(alt)+'" src="'+esc(thumb(av))+'" onerror="this.onerror=null;this.src=\''+esc(av)+'\'">'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function api(path,opts){
  opts=opts||{};
  return fetch(API+path,{method:opts.method||'GET',
    headers:Object.assign({'Content-Type':'application/json'},tok()?{Authorization:'Bearer '+tok()}:{}),
    body:opts.body?JSON.stringify(opts.body):undefined})
  .then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.error||'Something went wrong.');return j})});
}
function soundOff(){try{var p=JSON.parse(localStorage.getItem('nf_sound_prefs')||'{}');return !!p.cards}catch(e){return false}}
var AC=null;
function audio(){if(soundOff())return null;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();return AC}catch(e){return null}}
function tone(f,t0,dur,type,gain){
  var ac=audio();if(!ac)return;
  var o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.value=f;
  g.gain.setValueAtTime(gain||.12,ac.currentTime+t0);
  g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+t0+dur);
  o.connect(g);g.connect(ac.destination);o.start(ac.currentTime+t0);o.stop(ac.currentTime+t0+dur+.02);
}
function tickSnd(){tone(1900,0,.035,'square',.045)}
function chipSnd(){tone(2600,0,.05,'triangle',.07);tone(3400,.045,.06,'triangle',.06)}
function cardSnd(){tone(700,0,.05,'triangle',.05)}
function winSnd(){[880,1174,1568,2093].forEach(function(f,i){tone(f,i*.11,.34,'triangle',.11)})}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}

var me=null,offerings=[],ev=null,players=[],myIdx=0,startedAt=0,clockSkew=0;
var BLINDS=[[10,20],[15,30],[25,50],[40,80],[60,120],[100,200],[150,300],[250,500],[400,800],[600,1200],[1000,2000],[1500,3000],[2500,5000]];
var LEVEL_SECONDS=120,START_STACK=1500;
var handNo=0,button=0,board=[],deck=[],pot=0,currentBet=0,minRaise=0,street=0,handOver=true,heroResolve=null,turnTimer=null,lastLevel=0;
var testElapsedShift=0;

function show(id){['lobbyScreen','waitScreen','wheelScreen','tableScreen','resultScreen'].forEach(function(x){$(x).hidden=x!==id})}
function toClub(){location.href='club-v3.html?v=38'}

/* ---------- menu (owner TOP UP preserved) + X two-tap ---------- */
var xArmed=0;
$('menuBtn').onclick=function(){
  var m=$('menu');m.hidden=!m.hidden;if(m.hidden)return;
  m.innerHTML='';
  if(me&&me.owner){
    var b=document.createElement('button');b.id='topupBtn';b.textContent='TOP UP +5,000,000';
    b.onclick=function(){
      b.disabled=true;
      api('/api/wallet/owner-topup',{method:'POST',body:{idem:'sng-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)}})
      .then(function(j){me.coins=j.coins;$('bal').textContent='GC '+fmt(me.coins);b.textContent='TOP UP +5,000,000';b.disabled=false;chipSnd();})
      .catch(function(e){b.textContent=e.message;b.disabled=false;});
    };
    m.appendChild(b);
  }
  var s=document.createElement('button');s.className='alt';
  s.textContent='SOUND '+(soundOff()?'OFF':'ON');
  s.onclick=function(){
    try{var p=JSON.parse(localStorage.getItem('nf_sound_prefs')||'{}');p.cards=!p.cards;localStorage.setItem('nf_sound_prefs',JSON.stringify(p))}catch(e){}
    s.textContent='SOUND '+(soundOff()?'OFF':'ON');
  };
  m.appendChild(s);
  var c=document.createElement('button');c.className='alt';c.textContent='BACK TO CLUB';
  c.onclick=function(){leave(true)};m.appendChild(c);
};
$('xBtn').onclick=function(){
  var now=Date.now();
  if(now-xArmed<3500){leave(false);return}
  xArmed=now;var x=$('xBtn');x.classList.add('armed');
  x.textContent=(ev&&ev.state==='running'&&!$('tableScreen').hidden)?'TAP AGAIN — FORFEIT SEAT':'TAP AGAIN TO LEAVE';
  setTimeout(function(){x.classList.remove('armed');x.textContent='✕';xArmed=0},3500);
};
function leave(fromMenu){
  if(ev&&ev.state==='running'&&players.length&&aliveCount()>1&&!finished){
    // forfeit: place = players still in (3rd if 3 alive, 2nd heads-up)
    var place=aliveCount();
    finish(place).then(toClub).catch(toClub);
    return;
  }
  toClub();
}

/* ---------- lobby ---------- */
function renderOffers(){
  var h='';
  offerings.forEach(function(o){
    var afford=me.coins>=o.buyin;
    h+='<button class="offer" data-tier="'+o.tier+'" '+(afford?'':'disabled')+'>'
      +'<span class="buy">'+fmt(o.buyin)+' <small>GOLD COINS · 3 PLAYERS</small></span>'
      +'<span class="rows">'
      +'<span class="cell"><b>'+fmt(o.payouts.pool)+'</b><span>Prize pool</span></span>'
      +'<span class="cell"><b>'+fmt(o.payouts.first)+'</b><span>1st · 70%</span></span>'
      +'<span class="cell"><b>'+fmt(o.payouts.second)+'</b><span>2nd · 30%</span></span>'
      +'</span>'
      +'<span class="meta"><span>'+(o.waiting?('<span class="wait">'+o.waiting+' waiting</span> · '):'')+'1,500 chips · blinds up every 2 min</span>'
      +'<span class="go">'+(afford?'REGISTER':'NOT ENOUGH COINS')+'</span></span>'
      +'</button>';
  });
  $('offers').innerHTML=h;
  Array.prototype.forEach.call(document.querySelectorAll('.offer'),function(b){
    b.onclick=function(){register(b.getAttribute('data-tier'))};
  });
}
function loadLobby(){
  return api('/api/sitngo/list').then(function(j){
    offerings=j.offerings;me.coins=j.coins;
    $('bal').textContent='GC '+fmt(me.coins);
    renderOffers();show('lobbyScreen');
    return j;
  });
}
function register(tier){
  audio();chipSnd();
  $('lobbyMsg').textContent='Taking your buy-in…';
  api('/api/sitngo/register',{method:'POST',body:{tier:tier,idem:Date.now()+'-'+Math.random().toString(36).slice(2,10)}})
  .then(function(j){me.coins=j.coins;enterEvent(j)})
  .catch(function(e){$('lobbyMsg').textContent=e.message;loadLobby().catch(function(){})});
}
function enterEvent(j){
  ev=j;
  if(j.state==='running'){startWithWheel(j);return}
  show('waitScreen');
  $('waitLine').textContent='Buy-in paid: '+fmt(j.buyin)+' gold coins. Prize pool '+fmt(j.payouts.pool)+'.';
  $('waitSeats').textContent=j.players.length+' of 3 seated — your table starts the moment it fills.';
  $('waitMsg').textContent='';
  pollEvent();
}
var polling=false;
function pollEvent(){
  if(polling)return;polling=true;
  (function step(){
    if(!ev||ev.state!=='filling'){polling=false;return}
    api('/api/sitngo/state?event='+ev.event).then(function(j){
      ev=j;
      if(j.state==='running'){polling=false;startWithWheel(j);return}
      $('waitSeats').textContent=j.players.length+' of 3 seated — your table starts the moment it fills.';
      setTimeout(step,900);
    }).catch(function(){setTimeout(step,1600)});
  })();
}
$('waitCancel').onclick=function(){
  if(!ev)return;
  api('/api/sitngo/cancel',{method:'POST',body:{event:ev.event}})
  .then(function(j){me.coins=j.coins;ev=null;loadLobby()})
  .catch(function(e){$('waitMsg').textContent=e.message});
};

/* ---------- THE WHEEL: real continuous spin, ease-out, stops on one picture ---------- */
var wheel={rotation:0,spinning:false,samples:[]};
function buildWheel(candidates){
  var disc=$('wheelDisc');disc.innerHTML='';disc.style.transform='rotate(0deg)';
  candidates.forEach(function(c,i){
    var a=i*30;
    var f=document.createElement('div');f.className='wheel-face';f.setAttribute('data-i',i);
    f.style.transform='rotate('+a+'deg) translateY(-172%)';
    f.innerHTML=imgTag(c.avatar,c.name,'');
    disc.appendChild(f);
    var peg=document.createElement('div');peg.className='wheel-peg';
    peg.style.transform='rotate('+(a+15)+'deg) translateY(calc(min(93vw,430px)/-2 + 13px))';
    disc.appendChild(peg);
  });
}
function spinWheel(stopIndex){
  return new Promise(function(resolve){
    var disc=$('wheelDisc'),pointer=$('wheelPointer');
    var jitter=((ev.event*37)%13)-6; /* lands inside the segment, not dead-center every time */
    var target=360*6+((360-stopIndex*30)%360)+jitter;
    var overshoot=target+1.6,dur=5600,settle=320,t0=performance.now(),lastSeg=-1;
    wheel.spinning=true;wheel.samples=[];
    function frame(now){
      var t=now-t0,rot;
      if(t<dur){
        var p=t/dur,e=1-Math.pow(1-p,3); /* ease-out cubic: fast launch, long slow creep */
        rot=overshoot*e;
      }else if(t<dur+settle){
        var p2=(t-dur)/settle,e2=1-Math.pow(1-p2,2);
        rot=overshoot+(target-overshoot)*e2; /* peg settle-back */
      }else{rot=target}
      disc.style.transform='rotate('+rot+'deg)';
      wheel.rotation=rot;
      if(wheel.samples.length<400)wheel.samples.push({t:Math.round(t),rot:Math.round(rot*10)/10});
      var seg=Math.floor((rot+15)/30);
      if(seg!==lastSeg&&t<dur){lastSeg=seg;tickSnd();
        pointer.classList.remove('flick');void pointer.offsetWidth;pointer.classList.add('flick');}
      if(t<dur+settle)requestAnimationFrame(frame);
      else{wheel.spinning=false;resolve(rot)}
    }
    requestAnimationFrame(frame);
  });
}
function startWithWheel(j){
  ev=j;setupPlayers(j);
  var snap=loadSnapshot(j.event);
  if(snap&&snap.stacks){ /* rejoin: resume between hands, no wheel again */
    applySnapshot(snap);show('tableScreen');renderAll();nextHand();return;
  }
  show('wheelScreen');
  $('wheelResult').textContent='';$('wheelGo').hidden=true;
  $('wheelSub').textContent=fmt(j.buyin)+' buy-in · prize pool '+fmt(j.payouts.pool)+' · 1st '+fmt(j.payouts.first)+' · 2nd '+fmt(j.payouts.second);
  buildWheel(j.wheel.candidates);
  setTimeout(function(){
    spinWheel(j.wheel.stopIndex).then(function(){
      var faces=document.querySelectorAll('.wheel-face');
      if(faces[j.wheel.stopIndex])faces[j.wheel.stopIndex].classList.add('win');
      var opps=players.filter(function(p){return !p.you});
      $('wheelResult').textContent=j.wheel.stopName+' takes a seat'+(opps[1]?' — '+opps[1].name+' is at your table too.':'.');
      winSnd();
      $('wheelGo').hidden=false;
    });
  },650);
}
$('wheelGo').onclick=function(){audio();show('tableScreen');renderAll();nextHand()};

/* ---------- players / snapshot (rejoin between hands) ---------- */
function setupPlayers(j){
  startedAt=j.started||Math.floor(Date.now()/1000);
  clockSkew=(j.serverNow||Math.floor(Date.now()/1000))-Math.floor(Date.now()/1000);
  var sorted=j.players.slice().sort(function(a,b){return a.seat-b.seat});
  var mine=sorted.filter(function(p){return p.you})[0];
  var opps=sorted.filter(function(p){return !p.you});
  players=[mine,opps[0],opps[1]].filter(Boolean).map(function(p,i){
    return {name:p.you?me.username:p.name,avatar:p.you?me.avatar:p.avatar,you:!!p.you,
      stack:START_STACK,cards:[],bet:0,contrib:0,folded:false,allin:false,out:false,place:0,
      agg:.35+((p.name.charCodeAt(0)*7)%50)/100,loose:.3+((p.name.length*13)%45)/100};
  });
  myIdx=0;handNo=0;button=Math.floor(Math.random()*3);finished=false;lastLevel=0;
}
function saveSnapshot(){
  if(!ev)return;
  try{localStorage.setItem('nf_sng_'+ev.event,JSON.stringify({
    stacks:players.map(function(p){return p.stack}),button:button,handNo:handNo,
    out:players.map(function(p){return p.out}),places:players.map(function(p){return p.place})}))}catch(e){}
}
function loadSnapshot(eid){
  try{return JSON.parse(localStorage.getItem('nf_sng_'+eid)||'null')}catch(e){return null}
}
function applySnapshot(s){
  players.forEach(function(p,i){p.stack=s.stacks[i];p.out=!!s.out[i];p.place=s.places[i]||0});
  button=s.button;handNo=s.handNo||0;
}
function clearSnapshot(){try{localStorage.removeItem('nf_sng_'+ev.event)}catch(e){}}
function aliveCount(){return players.filter(function(p){return !p.out}).length}
function blindsNow(){
  var now=Math.floor(Date.now()/1000)+clockSkew+testElapsedShift;
  var el=Math.max(0,now-startedAt);
  var lv=Math.min(Math.floor(el/LEVEL_SECONDS),BLINDS.length-1);
  return {level:lv+1,sb:BLINDS[lv][0],bb:BLINDS[lv][1],
    nextIn:lv<BLINDS.length-1?LEVEL_SECONDS-(el%LEVEL_SECONDS):0};
}

/* ---------- cards + evaluator ---------- */
var RANKS='23456789TJQKA',SUITS=['♠','♥','♦','♣'];
function newDeck(){
  var d=[];for(var s=0;s<4;s++)for(var r=0;r<13;r++)d.push({r:r+2,s:s});
  for(var i=d.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=d[i];d[i]=d[j];d[j]=t}
  return d;
}
function eval5(cs){
  var rs=cs.map(function(c){return c.r}).sort(function(a,b){return b-a});
  var flush=cs.every(function(c){return c.s===cs[0].s});
  var uniq=rs.filter(function(v,i){return rs.indexOf(v)===i});
  var straight=0;
  if(uniq.length===5&&uniq[0]-uniq[4]===4)straight=uniq[0];
  if(uniq.join()=='14,5,4,3,2')straight=5;
  var counts={};rs.forEach(function(r){counts[r]=(counts[r]||0)+1});
  var groups=Object.keys(counts).map(function(r){return{rank:+r,n:counts[r]}})
    .sort(function(a,b){return b.n-a.n||b.rank-a.rank});
  var tie=groups.map(function(g){return g.rank});
  if(straight&&flush)return[8,straight];
  if(groups[0].n===4)return[7].concat(tie);
  if(groups[0].n===3&&groups[1].n===2)return[6].concat(tie);
  if(flush)return[5].concat(rs);
  if(straight)return[4,straight];
  if(groups[0].n===3)return[3].concat(tie);
  if(groups[0].n===2&&groups[1].n===2)return[2].concat(tie);
  if(groups[0].n===2)return[1].concat(tie);
  return[0].concat(rs);
}
function eval7(cs){
  var best=null;
  for(var a=0;a<7;a++)for(var b=a+1;b<7;b++){
    var five=cs.filter(function(_,i){return i!==a&&i!==b});
    var sc=eval5(five);
    if(!best||cmpScore(sc,best)>0)best=sc;
  }
  return best;
}
function cmpScore(a,b){
  for(var i=0;i<Math.max(a.length,b.length);i++){
    var d=(a[i]||0)-(b[i]||0);if(d)return d;
  }
  return 0;
}
var CAT=['high card','a pair','two pair','three of a kind','a straight','a flush','a full house','four of a kind','a straight flush'];
function strength(p){
  if(board.length===0){
    var a=p.cards[0],b=p.cards[1],hi=Math.max(a.r,b.r),lo=Math.min(a.r,b.r);
    if(a.r===b.r)return .55+(hi-2)/12*.45;
    var sc=(hi-2)/12*.42+(lo-2)/12*.18+(a.s===b.s?.07:0)+(hi-lo===1?.05:0);
    if(hi===14)sc+=.1;
    return Math.min(.92,sc);
  }
  var sc=eval7(p.cards.concat(board));
  var base=[.16,.42,.62,.76,.84,.88,.94,.98,1][sc[0]];
  if(sc[0]===1)base+=((sc[1]||2)-2)/12*.14;
  if(sc[0]===0)base+=((sc[1]||2)-2)/12*.1;
  /* draws */
  var all=p.cards.concat(board),suits=[0,0,0,0];
  all.forEach(function(c){suits[c.s]++});
  if(Math.max.apply(null,suits)===4&&board.length<5)base+=.14;
  return Math.min(1,base);
}

/* ---------- rendering ---------- */
function cardHTML(c,cls){
  if(!c)return '<span class="card slot"></span>';
  if(c.back)return '<span class="card back '+(cls||'')+'"></span>';
  var red=(c.s===1||c.s===2);
  var label=c.r===10?'10':RANKS[c.r-2];
  return '<span class="card'+(red?' red':'')+' '+(cls||'')+'">'+label+'<small>'+SUITS[c.s]+'</small></span>';
}
function seatClass(i){return i===0?'hero':(i===1?'opp-l':'opp-r')}
function renderAll(activeIdx,showCards){
  var bl=blindsNow();
  $('hud1').textContent='SIT & GO · '+fmt(ev.buyin)+' BUY-IN';
  $('hud2').textContent='Level '+bl.level+' · Blinds '+bl.sb+'/'+bl.bb+(bl.nextIn?' · up in '+Math.floor(bl.nextIn/60)+':'+String(bl.nextIn%60).padStart(2,'0'):'')
    ;
  $('board').innerHTML=[0,1,2,3,4].map(function(i){return cardHTML(board[i]||null)}).join('');
  $('potBox').hidden=pot<=0;
  $('potVal').textContent=pot>0?fmt(pot):'';
  var h='';
  players.forEach(function(p,i){
    var holes='';
    if(p.cards.length&&!p.out){
      if(p.you||showCards||p.revealed)holes=p.cards.map(function(c){return cardHTML(c)}).join('');
      else holes=cardHTML({back:1})+cardHTML({back:1});
    }
    var tag='';
    if(p.out)tag='<span class="tag">'+p.place+(p.place===2?'nd':'rd')+' · OUT</span>';
    else if(p.allin&&!handOver)tag='<span class="tag gold">ALL-IN</span>';
    h+='<div class="seat '+seatClass(i)+(i===activeIdx?' active':'')+(p.folded?' folded':'')+(p.out?' out':'')+'" data-seat="'+i+'">'
      +tag
      +imgTag(p.avatar,p.name,'portrait')
      +'<div class="holes">'+holes+'</div>'
      +'<div class="nameplate"><strong>'+esc(p.you?'You':p.name)+'</strong>'
      +'<span class="stack">'+fmt(p.stack)+'</span>'
      +'<i class="timer" id="timer'+i+'"></i></div>'
      +(p.bet>0?'<span class="bet">'+fmt(p.bet)+'</span>':'')
      +(i===button&&!handOver?'<span class="dealerBtn" style="'+dealerPos(i)+'">D</span>':'')
      +'</div>';
  });
  $('seats').innerHTML=h;
}
function dealerPos(i){
  return i===0?'left:-30px;top:30%':(i===1?'right:-32px;top:26%':'left:-32px;top:26%');
}
function toast(msg,ms){
  var t=$('toast');t.textContent=msg;t.hidden=false;
  clearTimeout(t._h);t._h=setTimeout(function(){t.hidden=true},ms||2200);
}
function setTurnLine(s){$('turnLine').textContent=s||''}
function startTimerBar(i,seconds){
  stopTimerBar();
  var el=$('timer'+i);if(!el)return;
  var t0=performance.now();
  turnTimer=setInterval(function(){
    var p=Math.min(1,(performance.now()-t0)/(seconds*1000));
    el.style.transform='scaleX('+(1-p)+')';
    if(p>=1)stopTimerBar();
  },50);
}
function stopTimerBar(){if(turnTimer){clearInterval(turnTimer);turnTimer=null}}

/* ---------- hand engine (3-handed; heads-up button = small blind) ---------- */
var finished=false;
function inHand(){return players.filter(function(p){return !p.out&&!p.folded})}
function canAct(){return players.filter(function(p){return !p.out&&!p.folded&&!p.allin})}
function nextAlive(from){
  for(var k=1;k<=3;k++){var i=(from+k)%3;if(!players[i].out)return i}
  return from;
}
function putIn(p,amt){
  amt=Math.min(amt,p.stack);
  p.stack-=amt;p.bet+=amt;p.contrib+=amt;pot+=amt;
  if(p.stack===0)p.allin=true;
  return amt;
}
async function nextHand(){
  if(finished)return;
  if(aliveCount()===1){endTournament();return}
  /* move button to next alive (first hand keeps random button) */
  if(handNo>0)button=nextAlive(button);
  handNo++;handOver=false;board=[];pot=0;street=0;
  players.forEach(function(p){p.cards=[];p.bet=0;p.contrib=0;p.folded=p.out;p.allin=false;p.revealed=false;p.acted=false});
  saveSnapshot();
  var bl=blindsNow();
  if(lastLevel&&bl.level>lastLevel)toast('Blinds up — '+bl.sb+'/'+bl.bb,2400);
  lastLevel=bl.level;
  deck=newDeck();
  var alive=players.map(function(p,i){return i}).filter(function(i){return !players[i].out});
  var sbIdx,bbIdx,firstIdx;
  if(alive.length===3){
    sbIdx=nextAlive(button);bbIdx=nextAlive(sbIdx);firstIdx=nextAlive(bbIdx);
  }else{ /* heads-up: button posts small blind, acts first preflop */
    sbIdx=button;bbIdx=nextAlive(button);firstIdx=button;
  }
  putIn(players[sbIdx],bl.sb);putIn(players[bbIdx],bl.bb);
  currentBet=Math.max(players[sbIdx].bet,players[bbIdx].bet);
  minRaise=bl.bb;
  /* deal two each, one at a time */
  for(var round=0;round<2;round++){
    for(var k=0;k<alive.length;k++){
      var idx=alive[(alive.indexOf(sbIdx)+k)%alive.length];
      players[idx].cards.push(deck.pop());cardSnd();renderAll(-1);
      await sleep(210);
    }
  }
  setTurnLine('Hand '+handNo+' · blinds '+bl.sb+'/'+bl.bb);
  await bettingRound(firstIdx);
  for(street=1;street<=3;street++){
    if(handOver)return;
    if(inHand().length<2)break;
    players.forEach(function(p){p.bet=0;p.acted=false});
    currentBet=0;minRaise=blindsNow().bb;
    if(street===1){deck.pop();board.push(deck.pop(),deck.pop(),deck.pop())}
    else{deck.pop();board.push(deck.pop())}
    cardSnd();renderAll(-1);
    await sleep(850);
    if(canAct().length>0&&(canAct().length>1||currentBet>0))await bettingRound(nextAlive(button));
    else if(canAct().length===1&&inHand().length>1){
      /* lone player who can act vs all-in(s): no betting needed, run it out */
    }
    if(handOver)return;
  }
  if(!handOver&&inHand().length<2)await foldWin();
  else if(!handOver)await showdown();
}
async function bettingRound(firstIdx){
  var idx=firstIdx,guard=0;
  while(!handOver&&guard++<60){
    if(inHand().length<2){await foldWin();return}
    var pending=canAct().filter(function(p){return !p.acted||p.bet<currentBet});
    if(pending.length===0)return;
    if(canAct().length===1&&canAct()[0].bet>=currentBet)return;
    var p=players[idx];
    if(p.out||p.folded||p.allin||(p.acted&&p.bet>=currentBet)){idx=(idx+1)%3;continue}
    renderAll(idx);
    var action;
    if(p.you)action=await heroAction(p);
    else{startTimerBar(idx,20);await sleep(850+Math.random()*850);stopTimerBar();action=botAction(p)}
    applyAction(idx,action);
    renderAll(-1);
    await sleep(420);
    idx=(idx+1)%3;
  }
}
function applyAction(idx,a){
  var p=players[idx];p.acted=true;
  var toCall=currentBet-p.bet;
  if(a.type==='fold'){p.folded=true;setTurnLine((p.you?'You fold':p.name+' folds'));return}
  if(a.type==='check'){setTurnLine((p.you?'You check':p.name+' checks'));return}
  if(a.type==='call'){
    putIn(p,toCall);chipSnd();
    setTurnLine((p.you?'You call ':p.name+' calls ')+fmt(p.bet)+(p.allin?' — ALL-IN':''));
    return;
  }
  if(a.type==='raise'){
    var target=Math.min(a.to,p.bet+p.stack);
    var raiseSize=target-currentBet;
    putIn(p,target-p.bet);chipSnd();
    if(raiseSize>=minRaise)minRaise=raiseSize;
    currentBet=Math.max(currentBet,p.bet);
    players.forEach(function(q){if(q!==p&&!q.folded&&!q.out&&!q.allin)q.acted=false});
    p.acted=true;
    setTurnLine((p.you?'You raise to ':p.name+' raises to ')+fmt(p.bet)+(p.allin?' — ALL-IN':''));
  }
}
function botAction(p){
  var toCall=currentBet-p.bet;
  var s=strength(p)+(Math.random()-.5)*.12;
  var potOdds=toCall>0?toCall/(pot+toCall):0;
  var callBar=potOdds*(1.25-p.loose*.7);
  if(toCall===0){
    if(s>.72&&Math.random()<.45+p.agg*.5){
      var amt=Math.max(minRaise,Math.round(pot*(.5+Math.random()*.6)/10)*10);
      return{type:'raise',to:Math.min(p.bet+p.stack,currentBet+amt)};
    }
    if(s<.3&&Math.random()<.07+p.agg*.08)return{type:'raise',to:Math.min(p.bet+p.stack,currentBet+minRaise)};
    return{type:'check'};
  }
  if(s<callBar&&p.stack>toCall)return{type:'fold'};
  if(s>.86&&Math.random()<.4+p.agg*.5&&p.stack>toCall){
    var amt2=Math.max(minRaise,Math.round((pot+toCall)*(.6+Math.random()*.7)/10)*10);
    return{type:'raise',to:Math.min(p.bet+p.stack,currentBet+amt2)};
  }
  if(s>.6&&toCall>=p.stack*.6&&Math.random()<.5)return{type:'raise',to:p.bet+p.stack};
  return{type:'call'};
}
function heroAction(p){
  return new Promise(function(resolve){
    heroResolve=resolve;
    var toCall=currentBet-p.bet;
    var fold=$('btnFold'),call=$('btnCall'),raise=$('btnRaise');
    fold.disabled=toCall===0;
    call.disabled=false;
    call.textContent=toCall===0?'CHECK':'CALL '+fmt(Math.min(toCall,p.stack));
    var maxTo=p.bet+p.stack,minTo=Math.min(maxTo,currentBet+minRaise);
    raise.disabled=maxTo<=currentBet;
    raise.textContent=(currentBet===0?'BET':'RAISE');
    setTurnLine('Your turn'+(toCall>0?' — '+fmt(toCall)+' to call':''));
    startTimerBar(0,25);
    var timeout=setTimeout(function(){done({type:toCall===0?'check':'fold'})},25000);
    function done(a){
      clearTimeout(timeout);stopTimerBar();
      fold.disabled=call.disabled=raise.disabled=true;
      $('raiseBox').hidden=true;heroResolve=null;resolve(a);
    }
    fold.onclick=function(){done({type:'fold'})};
    call.onclick=function(){done({type:toCall===0?'check':'call'})};
    raise.onclick=function(){
      var box=$('raiseBox');box.hidden=!box.hidden;
      var range=$('raiseRange');
      range.min=minTo;range.max=maxTo;range.step=10;range.value=minTo;
      paintRaise();
    };
    function paintRaise(){
      var v=+$('raiseRange').value;
      $('raiseAmt').textContent=(v>=maxTo?'ALL-IN ':'')+fmt(v);
      $('raiseGo').textContent=(currentBet===0?'BET ':'RAISE TO ')+fmt(v);
    }
    $('raiseRange').oninput=paintRaise;
    Array.prototype.forEach.call(document.querySelectorAll('#raiseQuick button'),function(b){
      b.onclick=function(){
        var q=b.getAttribute('data-q'),v=minTo;
        if(q==='half')v=currentBet+Math.max(minRaise,Math.round(pot/2/10)*10);
        if(q==='pot')v=currentBet+Math.max(minRaise,Math.round(pot/10)*10);
        if(q==='allin')v=maxTo;
        $('raiseRange').value=Math.max(minTo,Math.min(maxTo,v));paintRaise();
      };
    });
    $('raiseGo').onclick=function(){done({type:'raise',to:+$('raiseRange').value})};
  });
}
async function foldWin(){
  handOver=true;
  var winner=inHand()[0];
  winner.stack+=pot;
  setTurnLine((winner.you?'You win ':winner.name+' wins ')+fmt(pot));
  if(winner.you)winSnd();else chipSnd();
  pot=0;players.forEach(function(p){p.bet=0});
  renderAll(-1);
  await sleep(2100);
  await afterHand();
}
async function showdown(){
  handOver=true;
  inHand().forEach(function(p){p.revealed=true});
  renderAll(-1,true);
  await sleep(900);
  /* side pots by contribution layers */
  var contribs=players.map(function(p){return p.contrib});
  var levels=Array.from(new Set(contribs.filter(function(c){return c>0}))).sort(function(a,b){return a-b});
  var prev=0,won={},bestLine='';
  levels.forEach(function(lv){
    var layer=0,eligible=[];
    players.forEach(function(p,i){
      layer+=Math.max(0,Math.min(contribs[i],lv)-prev);
      if(contribs[i]>=lv&&!p.folded&&!p.out)eligible.push(i);
    });
    prev=lv;
    if(!eligible.length||layer<=0)return;
    var scores=eligible.map(function(i){return{i:i,sc:eval7(players[i].cards.concat(board))}});
    var best=scores[0].sc;
    scores.forEach(function(x){if(cmpScore(x.sc,best)>0)best=x.sc});
    var winners=scores.filter(function(x){return cmpScore(x.sc,best)===0});
    var share=Math.floor(layer/winners.length),rem=layer-share*winners.length;
    winners.forEach(function(w,k){won[w.i]=(won[w.i]||0)+share+(k===0?rem:0)});
    bestLine=CAT[best[0]];
  });
  var lines=[];
  Object.keys(won).forEach(function(i){
    players[i].stack+=won[i];
    lines.push((players[i].you?'You win ':players[i].name+' wins ')+fmt(won[i]));
    if(players[i].you)winSnd();
  });
  setTurnLine(lines.join(' · ')+' with '+bestLine);
  pot=0;players.forEach(function(p){p.bet=0});
  renderAll(-1,true);
  await sleep(3200);
  await afterHand();
}
async function afterHand(){
  /* eliminations: same-hand double bust — bigger stack at hand start ranks higher;
     simple order: sort busted by contrib desc */
  var busted=players.filter(function(p){return !p.out&&p.stack<=0})
    .sort(function(a,b){return b.contrib-a.contrib});
  var aliveBefore=aliveCount();
  busted.forEach(function(p,k){p.out=true;p.place=aliveBefore-k});
  renderAll(-1);
  saveSnapshot();
  var hero=players[0];
  if(hero.out){await finish(hero.place);return}
  if(aliveCount()===1){await finish(1);return}
  if(busted.length){
    toast(busted.map(function(p){return p.name+' is out — '+p.place+(p.place===2?'nd':'rd')}).join(' · '),2600);
    await sleep(2000);
  }
  nextHand();
}
function endTournament(){finish(1)}
var finishing=false;
async function finish(place){
  if(finished||finishing)return;finishing=true;finished=true;handOver=true;
  stopTimerBar();
  try{
    var j=await api('/api/sitngo/finish',{method:'POST',body:{event:ev.event,place:place}});
    me.coins=j.coins;clearSnapshot();
    showResult(j.place,j.payout);
  }catch(e){
    finishing=false;finished=false;
    toast('Payout did not go through — tap to retry',4000);
    $('toast').style.pointerEvents='auto';
    $('toast').onclick=function(){$('toast').style.pointerEvents='none';finish(place)};
  }
}
function showResult(place,payout){
  show('resultScreen');
  $('resultPlace').textContent=place===1?'You win!':(place===2?'2nd place':'3rd place');
  $('resultPay').textContent=payout>0?('+'+fmt(payout)+' gold coins'):'No payout this time';
  $('resultBal').textContent='Your balance: '+fmt(me.coins)+' gold coins';
  $('resultMsg').textContent='';
  if(payout>0)winSnd();
}
$('againBtn').onclick=function(){var tier=ev?ev.tier:'sng-10k';ev=null;finishing=false;loadLobby().then(function(){register(tier)})};
$('lobbyBtn').onclick=function(){ev=null;finishing=false;loadLobby()};

/* HUD clock: blinds countdown + level-up announce between hands */
setInterval(function(){
  if($('tableScreen').hidden||!ev)return;
  var bl=blindsNow();
  if(lastLevel&&bl.level>lastLevel&&handOver){toast('Blinds up — '+bl.sb+'/'+bl.bb,2400);lastLevel=bl.level}
  $('hud2').textContent='Level '+bl.level+' · Blinds '+bl.sb+'/'+bl.bb+(bl.nextIn?' · up in '+Math.floor(bl.nextIn/60)+':'+String(bl.nextIn%60).padStart(2,'0'):'')
    ;
},1000);

/* ---------- boot ---------- */
function boot(){
  if(!tok()){toClub();return}
  api('/api/me').then(function(j){
    me={username:j.username,coins:j.coins,avatar:j.avatar,owner:!!j.owner};
    if(!me.avatar){toClub();return}
    $('myAvatar').src=thumb(me.avatar);$('myAvatar').onerror=function(){this.onerror=null;this.src=me.avatar};$('who').textContent=me.username;
    return api('/api/sitngo/list');
  }).then(function(j){
    offerings=j.offerings;$('bal').textContent='GC '+fmt(me.coins);
    var want=Q.get('tier');
    if(j.myEvent){
      return api('/api/sitngo/state?event='+j.myEvent).then(function(s){enterEvent(s)});
    }
    renderOffers();show('lobbyScreen');
    if(want&&offerings.some(function(o){return o.tier===want})){
      document.querySelector('.offer[data-tier="'+want+'"]').scrollIntoView({block:'center'});
    }
  }).catch(function(){toClub()});
}
boot();

/* proof hooks (read-only state + clock shift for blind-up proof) */
window.__sngTest={
  state:function(){return{screen:['lobbyScreen','waitScreen','wheelScreen','tableScreen','resultScreen'].filter(function(x){return !$(x).hidden})[0],
    event:ev?ev.event:null,evState:ev?ev.state:null,hand:handNo,pot:pot,board:board.length,
    stacks:players.map(function(p){return p.stack}),names:players.map(function(p){return p.name}),
    out:players.map(function(p){return p.out}),places:players.map(function(p){return p.place}),
    blinds:ev?blindsNow():null,wheelRotation:wheel.rotation,wheelSpinning:wheel.spinning,
    wheelSamples:wheel.samples,coins:me?me.coins:null,
    heroTurn:!!heroResolve,scrollX:document.documentElement.scrollWidth-innerWidth}},
  shiftClock:function(sec){testElapsedShift+=sec},
  heroCards:function(){return players[0]?players[0].cards:[]}
};
})();
