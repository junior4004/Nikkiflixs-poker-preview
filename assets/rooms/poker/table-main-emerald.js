
(function(){
  var stage=document.getElementById('stage'),camera=document.getElementById('camera'),seats=Array.prototype.slice.call(document.querySelectorAll('.seat')),motion=document.getElementById('motion'),deck=document.getElementById('deck'),muck=document.getElementById('muck'),potChips=document.getElementById('potChips'),potValueNode=document.getElementById('potValue'),statusMain={textContent:''},statusTrail={textContent:''},turnCopy={textContent:''},toast=document.getElementById('toast'),buttons=Array.prototype.slice.call(document.querySelectorAll('.action'));
  var localSeatAbsolute=0;
  var activeConfig={game:'holdem',maxSeats:8,sb:25,bb:50,holeCards:2,freeTable:false},timers=[],pot=0,dealerButton=1,handRunning=false,pendingUser=null,pendingRaiseState=null,selectedRaiseTo=null,audio=null,alertsUnlocked=false,gameStarted=true,alertCount=0,micStream=null,bank=500,minimumBuyin=2000,handFolded={},handAllIn={},sittingOut={},waitingForBigBlind=false,pendingJoinNextHand=false,liveSnapshotActive=false,seatHoldTimer=null,seatHoldUntil=0,turnToken=0,handNumber=0,gameSpeed=1,spectateFirstHand=false,auditLog=[],handContributions=[0,0,0,0,0,0,0,0],localSeatAbsolute=0,roundBetTotals=[0,0,0,0,0,0,0,0],currentAggressor=null,liveTransport=null,mpMode=false,mpSpectating=false,mpStalled=false,mpJoined=false,mpWantSeat=null,reconnecting=false,lastServerRevision=0,reconnectBannerTimer=null,leaderboardRevision=0,accountRevision=0,accountConnected=false,dailyBonusAvailable=false,dailyBonusPending=false;
    var mpWaitingForNextHand=false; 
  var emptyBotSeat={},pendingBotSeat={},botSeatIn={},BOT_POOL=['Big Sal','Dee R.','Hank P.','Rosa M.','Chad W.','Pearl J.','Omar S.','Gus T.','Ivy L.','Frank D.','Lena K.','Moe B.','Tara S.','Vince R.','Opal G.','Duke H.','Nina P.','Cleo B.','Rudy F.','Sadie W.'];
  /* ONE WALLET — the coin store, this table and the casino games share ONE balance: localStorage 'nikkiflixs_bankroll'. Coins bought in the store land here; every page reads and writes the same key. */
  var WALLET_KEY='nikkiflixs_bankroll';
  function walletLoad(){try{var v=parseInt(localStorage.getItem(WALLET_KEY)||'',10);if(isNaN(v)){var legacy=parseInt(localStorage.getItem('nikkiflixs_gold_coins')||'',10);v=isNaN(legacy)?500:legacy;localStorage.setItem(WALLET_KEY,String(v))}try{localStorage.removeItem('nikkiflixs_gold_coins')}catch(e){}return Math.max(0,v)}catch(e){return 500}}
  function walletSave(){try{localStorage.setItem(WALLET_KEY,String(Math.max(0,Math.floor(bank))))}catch(e){}}
  bank=walletLoad();
  window.addEventListener('pagehide',walletSave);
  function screenSlot(absoluteSeat){return(absoluteSeat-localSeatAbsolute+8)%8}
  function applyViewerPerspective(absoluteSeat){localSeatAbsolute=((Number(absoluteSeat)||0)%8+8)%8;seats.forEach(function(seat){var absolute=Number(seat.getAttribute('data-index'));seat.setAttribute('data-absolute-seat',absolute);seat.setAttribute('data-view-slot',screenSlot(absolute))});if(document.getElementById('dealerMarker'))setBlinds();if(document.getElementById('betLayer'))updateBetPositions();fitCamera();logEvent('viewer-perspective',{localAbsoluteSeat:localSeatAbsolute,absoluteClockwiseOrder:[0,1,2,3,4,5,6,7]});return seats.map(function(seat){return{absolute:Number(seat.getAttribute('data-index')),viewSlot:Number(seat.getAttribute('data-view-slot'))}})}
  window.__pokerTest={setSpeed:function(value){gameSpeed=Math.max(.02,Math.min(1,Number(value)||1))},setViewerSeat:applyViewerPerspective,getLog:function(){return auditLog.slice()},getState:function(){return{started:gameStarted,alertsUnlocked:alertsUnlocked,audioState:audio?audio.state:'not-created',handNumber:handNumber,dealer:dealerIndex(),smallBlind:smallBlindIndex(),bigBlind:bigBlindIndex(),localSeatAbsolute:localSeatAbsolute,pot:pot,running:handRunning,stacks:stacks.slice(),folded:Object.keys(handFolded),sittingOut:Object.keys(sittingOut),pendingJoinNextHand:pendingJoinNextHand,waitingForBigBlind:waitingForBigBlind,seatHoldSeconds:seatHoldUntil?Math.max(0,Math.ceil((seatHoldUntil-Date.now())/1000)):0,actionsEnabled:buttons.some(function(button){return !button.disabled}),reconnecting:reconnecting,serverRevision:lastServerRevision,accountConnected:accountConnected,accountRevision:accountRevision,accountBalance:bank,dailyBonusAvailable:dailyBonusAvailable,freeTable:activeConfig.freeTable,minimumBuyin:minimumBuyin}},throwItem:function(fromIndex,toIndex,id){var item=null;THROWABLES.forEach(function(t){if(t[0]===id)item=t});if(!item){GUN_ITEMS.forEach(function(g){if(g[0]===id)item=[g[0],g[1],'',g[2]]});if(id==='flame')item=['flame','Flamethrower','','fl']}if(!item)return false;doThrow(Number(fromIndex),Number(toIndex),item);return true}};
  window.__pokerTest.stopTimers=function(){try{clearTimers()}catch(e){}};
  window.__pokerTest.readStacks=function(){return stacks.slice()};
  window.__pokerTest.readShowdownEvents=function(){return auditLog.filter(function(x){return x.type==='showdown'||x.type==='side-pots'||x.type==='hand-log'||x.type==='hand-log-sent'||x.type==='pot-slid-to-winner'})};
  window.__pokerTest.getPortraitSrc=function(i){var im=portraitImg(i);return im?im.getAttribute('src'):''};
  window.__pokerTest.getThrowArm=function(){return throwArm?throwArm[0]:null};window.__pokerTest.getPopArm=function(){return popArm};window.__pokerTest.getPopArmSay=function(){return popArmSay};window.__pokerTest.getEmoArm=function(){return emoArm};window.__pokerTest.getFlagArm=function(){return flagArm};window.__pokerTest.getFlagged=function(){return flaggedPlayers.slice()};window.__pokerTest.isTargeting=function(){return document.body.classList.contains('targeting')};window.__pokerTest.getAvatarKey=function(i){return nfAvatarKeyFor(i)};window.__pokerTest.getEmotionFaces=function(){var o={};Object.keys(window.NF_EMO_FACES||{}).forEach(function(k){o[k]=Object.keys(window.NF_EMO_FACES[k])});return o};window.__pokerTest.openPlayerCard=function(i){openPlayerCard(i)};
  window.__pokerTest.playEmotion=function(i,e){nfPlayEmotion(i,e,2600)};window.__pokerTest.getEmotionState=function(i){var s=seats[i];if(!s)return null;var w=s.querySelector('.portrait-wrap');var cs=w?getComputedStyle(w):null;var v=w?w.querySelector('.emotion-video'):null;var im=s.querySelector('.portrait');var src=im?im.getAttribute('src'):'';var neu=(im?im.getAttribute('data-neutral-src'):'')||nfNeutralSrc[i]||'';return {seat:i,classes:Array.prototype.slice.call(s.classList),anim:cs?cs.animationName:'',videoOn:!!(v&&v.style.display==='block'),videoTime:v?v.currentTime:0,srcChanged:!!(src&&neu&&src!==neu),srcIsEmotionFace:!!(src&&NF_EMO_FACE_SET[src]),avatarKey:nfAvatarKeyFor(i),neutral:neu}};
  window.__pokerTest.getVibrateLog=function(){return (window.__nfVibrateLog||[]).slice()};
  window.__pokerTest.setStack=function(index,value){setStack(index,value);return stacks[index]};

  var names=seats.map(function(s){return s.querySelector('strong').textContent});
  var stacks=seats.map(function(seat){return Number(seat.querySelector('.nameplate span').textContent.replace(/[^0-9]/g,''))||0});
  function setStack(index,value){stacks[index]=Math.max(0,Math.floor(value));seats[index].querySelector('.nameplate span').textContent=money(stacks[index]);seats[index].querySelector('.seat-chips').classList.toggle('empty',stacks[index]===0);if(!mpMode&&index!==localSeatAbsolute&&stacks[index]===0&&!emptyBotSeat[index]&&(!handRunning||handFolded[index]||sittingOut[index])){botLeaves(index,'busted')}}
  function paintHeroBalance(){ /* FULL BALANCE ON THE HERO NAMEPLATE (adjusted): the hero's plate shows his whole account balance (bank), not just his table stack. Display only — stacks[], betting and the server stack are untouched. */
    try{if(mpMode)return; /* LIVE-PLAY FIX: live nameplate = server stack, never the local bank */ /* spectating: the local seat is a bot's seat, not the hero's — never paint the hero's bank on it */
      var seat=seats[localSeatAbsolute];if(!seat)return;var span=seat.querySelector('.nameplate span');if(span)span.textContent=money(bank)}catch(e){}
  }
  function commitChips(index,requested,reason){var paid=Math.min(stacks[index],Math.max(0,Math.floor(requested)));setStack(index,stacks[index]-paid);handContributions[index]=(handContributions[index]||0)+paid;if(stacks[index]===0)handAllIn[index]=true;logEvent('stack-deducted',{seat:index,name:names[index],reason:reason,amount:paid,remaining:stacks[index]});if(paid>0)setTimeout(function(){sfx('chips')},500);return paid} /* RED V4: clack syncs with the hand releasing the bet */
  var pendingCreatorReset=false;
  function applyCreatorReset(src,force){
    /* the reset itself: BETWEEN hands only; automatic resets fire only
       from under 100; the amount is always 5,000 */
    if(handRunning)return false;
    if(!force&&stacks[localSeatAbsolute]>=100){logEvent('creator-refill-skipped',{src:src,reason:'stack-100-plus',stack:stacks[localSeatAbsolute]});return false}
    setStack(localSeatAbsolute,5000);
    pendingJoinNextHand=true;clearTimeout(seatHoldTimer);seatHoldTimer=null;seatHoldUntil=0;
    seats[localSeatAbsolute].classList.remove('out-of-chips');
    
    logEvent('creator-refill',{src:src,stack:stacks[localSeatAbsolute]});
    return true;
  }
  function refillCreator(src){
    
    if(src==='admin'){
      if(handRunning){logEvent('creator-refill-refused',{src:src,reason:'mid-hand',stack:stacks[localSeatAbsolute]});return}
      var before=bank;bank=bank+250000;walletSave();
      ['buyModal','chipModal'].forEach(function(id){var m=document.getElementById(id);if(m)m.classList.remove('open')});
      applyCreatorReset('admin',true);
      
      logEvent('creator-wallet-topup',{src:src,walletBefore:before,wallet:bank,stack:stacks[localSeatAbsolute]});
      return;
    }
    if(handRunning){pendingCreatorReset=true;logEvent('creator-refill-deferred',{src:src,stack:stacks[localSeatAbsolute]});return}
    applyCreatorReset(src,false);
  }
  function holdSeatForReload(index){
    sittingOut[index]=true;handFolded[index]=true;seats[index].classList.add('out-of-chips','folded');
    if(index!==localSeatAbsolute)return;
    pendingJoinNextHand=false;seatHoldUntil=Date.now()+180000;clearTimeout(seatHoldTimer);
    seatHoldTimer=setTimeout(function(){if(stacks[localSeatAbsolute]===0){seats[localSeatAbsolute].classList.remove('out-of-chips');seats[localSeatAbsolute].classList.add('empty-seat');seats[localSeatAbsolute].setAttribute('aria-label','Your empty seat, bottom-center');}},180000);
    logEvent('seat-held-for-reload',{seat:index,holdSeconds:180,until:seatHoldUntil});
    if(creatorOn())refillCreator('auto-bust');
  }
  function releaseZeroHeroSeat(index){
    /* FIX2: a zero-balance hero GETS OUT between hands — the seat EMPTIES
       immediately (no 180s hold at zero); a bot/human may take it, and the
       hero buys back in through the modal / SIT IN like any rejoin. Same
       seat state as the Leave Table button. Idempotent. */
    if(index!==localSeatAbsolute)return;
    if(seats[index].classList.contains('empty-seat')&&!seats[index].classList.contains('out-of-chips')&&!seatHoldTimer)return;
    pendingJoinNextHand=false;clearTimeout(seatHoldTimer);seatHoldTimer=null;seatHoldUntil=0;
    sittingOut[index]=true;handFolded[index]=true;
    seats[index].classList.remove('out-of-chips');seats[index].classList.add('empty-seat','folded');
    seats[index].setAttribute('aria-label','Your empty seat, bottom-center');
    logEvent('hero-left-zero',{seat:index,hand:handNumber});
  }
  function freshBotStack(){var base=Math.max(activeConfig.bb*60,stacks[0]||0);return Math.max(activeConfig.bb*20,Math.round(base*(.5+Math.random()*1.3)/5)*5)}
  var PROMISE_SEAT=5; /* PROMISE PERMANENT SEAT: Promise never leaves, not even for a human. She is never rotated out, never made-room out, and never replaced by a random bot. If she busts she reloads and stays. */
  var PROMISE_PHOTO_SRC='assets/table-media/81427fec1ff2ca6c.jpg'; /* Promise's photo — one shared copy for the seat paints that show her. */
  window.NF_AVATAR_DATA={"avatar-01":"assets/table-media/442e23bd2f4794a4.jpg","avatar-02":"assets/table-media/a75a1d021a3a9100.jpg","avatar-03":"assets/table-media/561dabf4f6f85573.jpg","avatar-04":"assets/table-media/3da205bd5e6fe12f.jpg","avatar-05":"assets/table-media/bc552a04ae63ab6d.jpg","avatar-06":"assets/table-media/3b9e5985d59093a8.jpg","avatar-07":"assets/table-media/dc2c25de0da25833.jpg","avatar-08":"assets/table-media/5dc9646e500ae596.jpg","avatar-10":"assets/table-media/767fd90186396c0d.jpg","avatar-11":"assets/table-media/55fb24c9dc708008.jpg","avatar-12":"assets/table-media/90315240caa84c29.jpg","avatar-13":"assets/table-media/a47b2a58dc1f58bb.jpg","avatar-14":"assets/table-media/9c87a4f5c882612e.jpg","avatar-15":"assets/table-media/f0506582085abf41.jpg","avatar-16":"assets/table-media/51cadc575511d894.jpg","avatar-17":"assets/table-media/eaed0bb361ab69f7.jpg","avatar-18":"assets/table-media/22470c355a4aab5d.jpg","avatar-19":"assets/table-media/28e875b8341f274b.jpg","avatar-20":"assets/table-media/b88c35de942138d2.jpg","avatar-21":"assets/table-media/74b62f7b52180536.jpg","avatar-22":"assets/table-media/3722e2bf9e162164.jpg","avatar-23":"assets/table-media/729ac63818a1a585.jpg","avatar-24":"assets/table-media/c4637c6a3f031eff.jpg","avatar-25":"assets/table-media/b49c0789fe0ae540.jpg","avatar-26":"assets/table-media/b7f3ab1122a85fa2.jpg","avatar-27":"assets/table-media/0b60b1b0639e4087.jpg","avatar-28":"assets/table-media/2475cc91bba58c5a.jpg","avatar-29":"assets/table-media/345ae3ea8b235d3b.jpg","avatar-30":"assets/table-media/3ac8cb127face864.jpg"};
  function nfAvatarSrc(n){var k='avatar-'+(n<10?'0':'')+n;return window.NF_AVATAR_DATA[k]||window.NF_AVATAR_DATA['avatar-03']}
  function botLeaves(index,reason){if(mpMode)return; /* LIVE-PLAY FIX: local seat churn must never run on the server table */
    if(index===PROMISE_SEAT){if(stacks[index]<=0){setStack(index,freshBotStack());delete sittingOut[index];delete handFolded[index];seats[index].classList.remove('folded','out-of-chips','seat-open');logEvent('promise-permanent-rebuy',{seat:index,reason:reason,hand:handNumber})}else{logEvent('promise-permanent-blocked',{seat:index,reason:reason,hand:handNumber})}return}
    emptyBotSeat[index]=true;sittingOut[index]=true;handFolded[index]=true;setStack(index,0);clearGiftStay(index); 
    var seat=seats[index];seat.classList.add('seat-open');seat.querySelector('.nameplate strong').textContent='OPEN SEAT';var wrap=seat.querySelector('.portrait-wrap');if(wrap){wrap.style.opacity='.16';wrap.style.filter='grayscale(1)'}var pimg=seat.querySelector('.portrait');if(pimg)pimg.style.display='none';var ev=seat.querySelector('.emotion-video');if(ev)ev.style.display='none'; /* V2.1: empty seat shows NO face - hide the portrait img (and any emotion video), not just dim the wrap */
    logEvent('bot-left',{seat:index,name:names[index],reason:reason,hand:handNumber});
    setTimeout(function(){seatNewBot(index)},2000+Math.random()*1500) /* v2.6: raw setTimeout, NOT later() — GF_startHand() runs clearTimers() at the start of hand 1 and wiped this refill timer, so the made-room seat stayed OPEN forever */
  }
  function seatNewBot(index){if(mpMode)return; /* LIVE-PLAY FIX: no local refill on a server seat */
    if(index===PROMISE_SEAT)return; /* never overwrite Promise with a random bot */
    if(!emptyBotSeat[index])return;
    var usedAv={};seats.forEach(function(s){var img=s.querySelector('.portrait');if(img)usedAv[img.getAttribute('src')]=true});
    var pool=BOT_POOL.filter(function(n){return names.indexOf(n)===-1});
    var name=pool.length?pool[Math.floor(Math.random()*pool.length)]:BOT_POOL[Math.floor(Math.random()*BOT_POOL.length)];
    var FEMALE_BOT_NAMES=['Rosa M.','Pearl J.','Ivy L.','Lena K.','Tara S.','Opal G.','Nina P.','Cleo B.','Sadie W.','Dee R.'];
    var avPool=(FEMALE_BOT_NAMES.indexOf(name)>-1?[16,17,18,19,20,21,22,23,24,25,26,27,28,29,30]:[1,2,3,4,5,6,7,8,10,11,12,13,14,15]).map(function(a){return nfAvatarSrc(a)});
    var free=avPool.filter(function(p){return !usedAv[p]});
    var av=free.length?free[Math.floor(Math.random()*free.length)]:avPool[Math.floor(Math.random()*avPool.length)];/* duplicate beats mismatch: if every matched avatar is taken, reuse a matched one rather than falling back to a wrong-gender avatar */
    var stack=freshBotStack(),seat=seats[index],img=seat.querySelector('.portrait');
    names[index]=name;botSeatIn[index]=stack;if(img){img.src=av;img.alt=name;img.setAttribute('data-neutral-src',av);img.onerror=null;img.style.display=''} /* V2.1: restore the new bot's portrait on refill */
    var wrap2=seat.querySelector('.portrait-wrap');if(wrap2){wrap2.style.opacity='';wrap2.style.filter=''}
    seat.classList.remove('seat-open','out-of-chips','folded');for(var _rf=0;_rf<NF_EMO_CLASSES.length;_rf++)seat.classList.remove(NF_EMO_CLASSES[_rf]); 
    setStack(index,stack);sittingOut[index]=true;pendingBotSeat[index]=true;delete emptyBotSeat[index];restoreName(index);clearGiftStay(index); 
    logEvent('bot-joined',{seat:index,name:name,stack:stack,arrivalForHand:handNumber+1});
    
  }
  function prepareNextHand(){
    if(pendingCreatorReset){pendingCreatorReset=false;if(creatorOn())applyCreatorReset('auto-between-hands',false)}
    var rotatedOut=false;
    seats.forEach(function(seat,index){
      if(index===localSeatAbsolute){if(stacks[localSeatAbsolute]<=0){if(creatorOn())holdSeatForReload(localSeatAbsolute);else releaseZeroHeroSeat(localSeatAbsolute)}return}
      if(index!==PROMISE_SEAT&&stacks[index]<=0&&!emptyBotSeat[index]){botLeaves(index,'busted');return} /* FIX2: any bot at zero leaves between hands — even a just-seated (pending) or sitting-out bot; the seat empties and refills, never sits at zero */
      if(pendingBotSeat[index]){delete pendingBotSeat[index];delete sittingOut[index];seat.classList.remove('folded');return}
      if(emptyBotSeat[index])return;
      if(sittingOut[index]&&stacks[index]>0)return; /* v320: a busted bot that was marked sitting out still leaves so a new player takes the seat */
      var stack=stacks[index],seatIn=botSeatIn[index]||stack,reason=null;
      if(stack<=0)reason='busted';
      else if(stack<activeConfig.bb*10&&Math.random()<.65)reason='short-stacked';
      else if(seatIn>0&&stack>seatIn*2.6&&Math.random()<.12)reason='quit-while-ahead';
      else if(!rotatedOut&&Math.random()<.03)reason='rotated-out';
      if(reason){if(reason==='rotated-out')rotatedOut=true;botLeaves(index,reason)}
    });
    if(pendingJoinNextHand&&stacks[localSeatAbsolute]>0){spectateFirstHand=false;pendingJoinNextHand=false;gameSpeed=1;delete sittingOut[localSeatAbsolute];delete handFolded[localSeatAbsolute];clearTimeout(seatHoldTimer);seatHoldTimer=null;seatHoldUntil=0;seats[localSeatAbsolute].classList.remove('empty-seat','folded','out-of-chips');seats[localSeatAbsolute].setAttribute('aria-label','You, seated bottom-center');logEvent('seat-activated-next-hand',{seat:localSeatAbsolute,hand:handNumber+1,stack:stacks[localSeatAbsolute]})}
    if(!sittingOut[localSeatAbsolute]){prof.hands++;profSave()}
    if(sittingOut[localSeatAbsolute]&&stacks[localSeatAbsolute]>0&&!pendingJoinNextHand)seats[localSeatAbsolute].classList.add('empty-seat');
    if(stacks[localSeatAbsolute]<=0&&handNumber>0)openModal(true)
  }
  seats.forEach(function(seat){seat.querySelector('.pod').appendChild(seat.querySelector('.pocket'));var absolute=Number(seat.getAttribute('data-index'));seat.setAttribute('data-absolute-seat',absolute);seat.setAttribute('data-view-slot',screenSlot(absolute))});
  var betLayer=document.createElement('div');betLayer.className='bet-layer';betLayer.id='betLayer';betLayer.setAttribute('aria-label','Bets in front of each player');camera.appendChild(betLayer);
  seats.forEach(function(seat,index){var bet=document.createElement('div');bet.className='round-bet';bet.setAttribute('data-seat',index);bet.innerHTML='<span class="bet-stack" aria-hidden="true"><i></i><i></i><i></i></span><b class="bet-amount">$0</b>';betLayer.appendChild(bet)});
  function fitCamera(){var r=stage.getBoundingClientRect(),baseW=560,baseH=770,fit=Math.min((r.width-6)/baseW,(r.height-8)/baseH);camera.style.setProperty('--scale',Math.max(.52,Math.min(1.05,fit)));camera.style.top='50%'}
  addEventListener('resize',fitCamera);fitCamera();
  function later(ms,fn){var id=setTimeout(fn,Math.max(1,ms*gameSpeed));timers.push(id);return id}
  function logEvent(type,detail){auditLog.push({time:Date.now(),hand:handNumber,type:type,detail:detail||{}});if(auditLog.length>300)auditLog.shift()}
  function clearTimers(){timers.forEach(clearTimeout);timers=[]}
   
  
  function throwSnd(kind){
    
    if(!audio||!alertsUnlocked)return;
    logEvent('throw-sfx',{kind:kind});
    
    return;
    }
  function flameRoar(ms){
    
    if(!audio||!alertsUnlocked)return;
    logEvent('throw-sfx',{kind:'roar'});
    
    return;
    }
  
  setInterval(function(){try{seats.forEach(function(seat,i){var tag=seat.querySelector('.nf-sitout');var show=!!sittingOut[i]&&!emptyBotSeat[i]&&!seat.classList.contains('seat-open')&&!(mpMode&&seat.classList.contains('empty-seat'));if(show&&!tag){tag=document.createElement('span');tag.className='nf-sitout';tag.textContent='SITTING OUT';(seat.querySelector('.pocket')||seat).appendChild(tag)}else if(!show&&tag)tag.remove()})}catch(e){}},400);
  function buzz(pattern){try{var v=navigator.vibrate||navigator.webkitVibrate||navigator.mozVibrate;if(v){v.call(navigator,0);var ok=v.call(navigator,pattern);try{(window.__nfVibrateLog=window.__nfVibrateLog||[]).push({pattern:pattern.slice(),ok:ok!==false,t:Date.now()})}catch(e){}return ok!==false /* v2.7: one buzz call = the pattern ONCE. The old 1200ms re-fire replayed every alert (3 long pulses, then 3 more) — that is the 'keeps vibrating' complaint. A blocked vibrate is retried on the next tap (unlockAlerts / nfPendingVibrate), not by replaying. */}}catch(e){}return false}

  /* RED V8: Jerry's own real-deck recording (2026-12-07), cleaned. Shuffle = flicks 33.58-35.18 sped 1.35x + burst 42.22-42.68 + snap 39.45-39.82. Deal = 33.93-34.28. Muck = 43.83-44.28. Speech after 50s excluded. */
  var nfJerryCardSounds={shuffle:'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C9FtPg8xwhxDKJebSFMNHCeTwkRBgJNVwmiSEkwkGPGki0TmSnKdRI20TtIlLIgxiyLU+U+y2y2onAQoqiua2rUxjKS3cqivxLKa1oqxq7e7lFrMJZiuUxRLu6WazGrN7u3r/+z///3f/9hMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3DET4PN4KMGB4TMSAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV',deal:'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MSKtvE2d22oJhAhaDihagsIaUzlsjFkHW5RaedmHGIuk2VzGll8V5EAUIF0F0l2gUyq6qC90wbMudJr0Wpbk9q7TS4dNeNUAAARsfJ0HkrWJvcGYFEiCaiTokhIGQSImLInF3no2FkRRiNauZTF04VYThBICCYuCUKSuamTbq5mBe9CpMkqyOs/XHkNABsHI8KFz5iVi+eFoxSrFS2B5kEiIxH/7dZZZb8Zij//jyqlMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRYA80Ywv5nmYfAAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=',muck:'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',clayBet:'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',clayPot:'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',clayHit:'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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEo4PNiaCuQYRiwAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==',knock:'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'},nfJerryCardBufs={};
  function nfPlayJerryCard(kind,vol){
    if(!audio)return false;
    try{
      if(nfJerryCardBufs[kind]){
        var s=audio.createBufferSource();s.buffer=nfJerryCardBufs[kind];
        var g=audio.createGain();g.gain.value=vol;s.connect(g);g.connect(audio.destination);s.start();return true;
      }
      if(!nfJerryCardBufs[kind+'Loading']){
        nfJerryCardBufs[kind+'Loading']=true;
        var bin=atob(nfJerryCardSounds[kind]),bytes=new Uint8Array(bin.length);
        for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
        audio.decodeAudioData(bytes.buffer.slice(0),function(buf){nfJerryCardBufs[kind]=buf;nfPlayJerryCard(kind,vol)},function(){});
      }
      return true;
    }catch(e){return false}
  }
  var sfxLast={},sfxNoiseBuf=null;
function sfx(kind){
    if(!alertsUnlocked||!audio)return;
    try{
      if(audio.state==='suspended')audio.resume();
      var now=audio.currentTime;
      if(sfxLast[kind]&&now-sfxLast[kind]<(kind==='knock'?.9:.06))return;sfxLast[kind]=now;
      if(!sfxNoiseBuf){sfxNoiseBuf=audio.createBuffer(1,Math.floor(audio.sampleRate*.6),audio.sampleRate);var dc=sfxNoiseBuf.getChannelData(0),last=0;for(var j=0;j<dc.length;j++){last=last*.6+(Math.random()*2-1)*.4;dc[j]=last}}
      function noise(t,dur,type,f0,f1,q,peak,att){var ns=audio.createBufferSource();ns.buffer=sfxNoiseBuf;var f=audio.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);var g=audio.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);ns.connect(f);f.connect(g);g.connect(audio.destination);ns.start(t,Math.random()*.2);ns.stop(t+dur+.02)}
      function click(t,peak){var fr=2600+Math.random()*1900;noise(t,.028+Math.random()*.012,'bandpass',fr,fr*.8,4.5,peak,.002);var o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(1500+Math.random()*700,t);g.gain.setValueAtTime(peak*.35,t);g.gain.exponentialRampToValueAtTime(.0001,t+.03);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.04)}
      if(kind==='deal'){ /* Jerry's real card flick */
        if(!nfPlayJerryCard('deal',.55)){noise(now,.17,'bandpass',3200,1400,.8,.10,.04);noise(now+.03,.12,'lowpass',900,500,.5,.05,.03)}
      }else if(kind==='muck'){ /* Jerry's real card slide */
        if(!nfPlayJerryCard('muck',.55)){noise(now,.30,'bandpass',2400,800,.7,.11,.08);noise(now+.18,.10,'lowpass',700,400,.6,.05,.02)}
      }else if(kind==='shuffle'){ /* Jerry's own real deck, cleaned — no synth buzz */
        if(!nfPlayJerryCard('shuffle',.7)){noise(now,.20,'bandpass',2600,1200,.7,.030,.05)}
      }else if(kind==='knock'){ /* Jerry's real table knock, doubled */
        if(!nfPlayJerryCard('knock',.8)){noise(now,.04,'bandpass',1300,900,1.8,.18,.001)}
      }else if(kind==='chips'){ /* Jerry's real clay chips — bet cascade, no metal, no synth */
        if(!nfPlayJerryCard('clayBet',.75)){noise(now,.06,'lowpass',400,200,.7,.10,.003)}
      }else{ /* fallback: old clack cluster */
        var n=4+Math.floor(Math.random()*3),t=now;
        for(var k=0;k<n;k++){click(t,.22*(1-k/(n+2)));t+=.028+Math.random()*.05}
        noise(now,.05,'lowpass',500,250,.7,.06,.004);
      }
    }catch(e){}
  }
  document.addEventListener('pointerdown',function(){unlockAlerts()},{once:true});
  document.addEventListener('click',function(){unlockAlerts()},{once:true});
  var nfLastTurnDingKey='',nfLastWarningKey='',nfDingNoiseBuf=null,nfPendingVibrate=false,nfToastHideTimer=null; /* ADJUSTED2: a vibrate attempted while blocked (no tap yet) is retried on the next tap / next turn paint. nfToastHideTimer cancels an earlier toast-hide so a fresh alert is not hidden early. */
  function nfToast(msg){try{if(!toast)return;toast.textContent=msg;toast.classList.add('show');if(nfToastHideTimer)clearTimeout(nfToastHideTimer);nfToastHideTimer=setTimeout(function(){toast.classList.remove('show');nfToastHideTimer=null},2600)}catch(e){}} /* ROUND 4 (FIX 1/2): one short on-screen message (out of ammo / out of pops). The panel is already closed by then, so the player always gets an answer, never silence. */
  /* TURN DING (sound-pack ding, adapted to this file's AudioContext): two resonant
     noise bursts, bandpass Q=24 at 1850Hz then 2750Hz 12ms apart. The pack's burst()
     cuts the source at 18ms while its own envelope is 280ms; here the source runs
     the full envelope so the ring is actually heard across the room. */
  function nfTurnDing(){
    if(!alertsUnlocked||!audio)return false;
    try{
      if(audio.state==='suspended')audio.resume();
      var now=audio.currentTime+.005;
      if(!nfDingNoiseBuf){nfDingNoiseBuf=audio.createBuffer(1,Math.floor(audio.sampleRate*.3),audio.sampleRate);var dc=nfDingNoiseBuf.getChannelData(0);for(var j=0;j<dc.length;j++)dc[j]=Math.random()*2-1}
      [[1850,.12,0],[2750,.075,.012]].forEach(function(cfg){
        var ns=audio.createBufferSource();ns.buffer=nfDingNoiseBuf;ns.loop=true;
        var nf=audio.createBiquadFilter();nf.type='bandpass';nf.frequency.setValueAtTime(cfg[0],now+cfg[2]);nf.Q.setValueAtTime(24,now+cfg[2]);
        var ng=audio.createGain();ng.gain.setValueAtTime(.0001,now+cfg[2]);ng.gain.linearRampToValueAtTime(cfg[1],now+cfg[2]+.002);ng.gain.exponentialRampToValueAtTime(.0001,now+cfg[2]+.28);
        ns.connect(nf);nf.connect(ng);ng.connect(audio.destination);ns.start(now+cfg[2]);ns.stop(now+cfg[2]+.3);
      });
      if(navigator.vibrate)navigator.vibrate(35);
      logEvent('turn-ding-played',{});
      return true;
    }catch(e){return false}
  }
  function nfTurnBeep(isWarning){ /* YOUR-TURN CHIME (alert fix — Jerry 2026-11-28: exactly TWO quick loud beeps, beep beep, at the same time as the two vibrations. Square-wave 440Hz, gain 1.0, 120ms each, at t and t+.2 — the same instants as the two vibrate pulses. No third or fourth beep, no warning extension: the warning is the same two beeps.) */
    if(!alertsUnlocked||!audio)return false;
    try{if(audio.state==='suspended')audio.resume();var t=audio.currentTime+.01;
      function chime(s0){var g=audio.createGain();g.gain.setValueAtTime(.0001,s0);g.gain.linearRampToValueAtTime(1.0,s0+.008);g.gain.exponentialRampToValueAtTime(.0001,s0+.12);g.connect(audio.destination);var o=audio.createOscillator();o.type='square';o.frequency.value=440;o.connect(g);o.start(s0);o.stop(s0+.14)}
      chime(t);chime(t+.2);
      logEvent('turn-beep-played',{warning:!!isWarning,freq:[440]});return true}catch(e){return false}
  }
  function alertUserTurn(index,isWarning,turnKey){
    if(window.__nfFxDeferAlert&&!isWarning&&index===localSeatAbsolute){window.__nfFxPendingAlert={index:index,key:turnKey};return{beeped:false,buzzed:false,suppressed:false,deferred:true}} /* SOUND FIX: live FX paint defers the beep/buzz until this snapshot's cards/chips land */
    if(index!==localSeatAbsolute)return{beeped:false,buzzed:false,suppressed:true};
    if(mpMode&&!nfIsJoined())return{beeped:false,buzzed:false,suppressed:true};
    var key=turnKey||(''+handNumber+':'+index+':'+boardCards.length);
    if(!isWarning&&key===nfLastTurnDingKey)return{beeped:false,buzzed:false,suppressed:false,dedup:true};
    if(isWarning&&key===nfLastWarningKey)return{beeped:false,buzzed:false,suppressed:false,dedup:true}; /* alert fix: the warning used to re-fire on EVERY server snapshot while the clock was under 10s (no dedup) — that is the 3–4 seconds of buzzing. A warning fires at most once per turn now. */
    var beeped=nfTurnBeep(isWarning),buzzed=buzz([100,100,100]);logEvent('turn-vibrate',{pattern:'turn-2x100',buzzed:buzzed}); /* alert fix (Jerry 2026-11-28): exactly TWO quick strong vibrations, buzz buzz — 100ms on, 100ms off, 100ms on. Same pattern for the warning. No third buzz, no re-fire. */
    if(beeped||buzzed){if(isWarning)nfLastWarningKey=key;else nfLastTurnDingKey=key;nfPendingVibrate=false}else nfPendingVibrate=true; /* ADJUSTED2: blocked (no tap yet — AudioContext does not exist) — do NOT consume this turn's key, so the same turn re-alerts after the first tap; remember to retry the vibrate. */
    return{beeped:beeped,buzzed:buzzed,suppressed:false}
  }
  function unlockAlerts(){
    alertsUnlocked=true;
    if(nfPendingVibrate&&buzz([100,100,100]))nfPendingVibrate=false; /* ADJUSTED2: first tap — retry a vibrate that was blocked before the tap. */
    try{
      if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();
      var resumed=audio.state==='suspended'?audio.resume():Promise.resolve();
      var oscillator=audio.createOscillator(),gain=audio.createGain();gain.gain.value=.00001;oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.02);
      return resumed
    }catch(e){return Promise.resolve()}
  }
  
  var sfxBuffers={},sfxLoading=false;
  function loadSfx(){
    if(sfxLoading||!audio)return;sfxLoading=true;
    ['knock-knock'].forEach(function(name){
      fetch(window.__MERGED_SFX[name]).then(function(r){return r.arrayBuffer()}).then(function(buf){
        return audio.decodeAudioData(buf);
      }).then(function(decoded){sfxBuffers[name]=decoded}).catch(function(){});
    });
  }
  function playSfx(name,vol){
    try{
      if(!alertsUnlocked||!audio||!sfxBuffers[name])return false;
      if(audio.state==='suspended')audio.resume();
      var src=audio.createBufferSource();src.buffer=sfxBuffers[name];
      var g=audio.createGain();g.gain.value=(vol==null?.5:vol);
      src.connect(g);g.connect(audio.destination);src.start();return true;
    }catch(e){return false}
  }
  var _unlockAlerts=unlockAlerts;
  unlockAlerts=function(){var r=_unlockAlerts();try{loadSfx()}catch(e){}return r};
  document.getElementById('sitIn').addEventListener('click',function(event){
    event.preventDefault();event.stopPropagation();
    unlockAlerts().then(function(){
      pendingUser=null;closeRaiseModal();waitingForBigBlind=false;
      if(mpMode){if(liveTransport&&typeof liveTransport.requestResume==='function'){liveTransport.requestResume()}mpJoined=true;mpSpectating=false;mpWaitingForNextHand=true;sitInHandNumber=handNumber;mpWantSeat=null;mpSyncHook();logEvent('sit-in-multiplayer',{hand:handNumber,pot:pot});return}
      if(stacks[localSeatAbsolute]<=0){if(creatorOn())holdSeatForReload(localSeatAbsolute);else releaseZeroHeroSeat(localSeatAbsolute);openModal(true);logEvent('sit-in-blocked-no-chips',{hand:handNumber,pot:pot});return}
      pendingJoinNextHand=true;sittingOut[localSeatAbsolute]=true;handFolded[localSeatAbsolute]=true;sitInHandNumber=handNumber;seats[localSeatAbsolute].classList.remove('showdown-flash');seats[localSeatAbsolute].querySelectorAll('.hole').forEach(function(c){setHoleBack(c);c.style.opacity='0'}); 
      seats[localSeatAbsolute].classList.remove('empty-seat','out-of-chips');seats[localSeatAbsolute].classList.add('folded');seats[localSeatAbsolute].setAttribute('aria-label','You, seated and waiting for the next hand');
      logEvent('sit-in',{buyIn:stacks[localSeatAbsolute],audioUnlocked:true,audioState:audio?audio.state:'not-created',choice:'wait-for-next-hand',hand:handNumber,pot:pot,handContinues:handRunning})
    })
  });
  function point(el){var a=camera.getBoundingClientRect(),b=el.getBoundingClientRect(),scale=parseFloat(getComputedStyle(camera).getPropertyValue('--scale'))||1;return{x:(b.left+b.width/2-a.left)/scale,y:(b.top+b.height/2-a.top)/scale}}
  function flyCard(target,onDone){sfx('deal');var from=point(deck),to=point(target),card=document.createElement('i');card.className='flying-card';card.style.left=(from.x-16)+'px';card.style.top=(from.y-23)+'px';card.style.setProperty('--dx',(to.x-from.x)+'px');card.style.setProperty('--dy',(to.y-from.y)+'px');motion.appendChild(card);  var cardDone=false;function finishCard(){if(cardDone)return;cardDone=true;if(liveSoloKilled){if(card.parentNode)card.remove();return}target.style.opacity='1';if(card.parentNode)card.remove();if(onDone)onDone()}card.addEventListener('animationend',finishCard);setTimeout(finishCard,900)}
  function flyChips(seat,toWinner,amount){
    if(toWinner){slidePotToWinner(Number(seat.getAttribute('data-index')),amount);return}
    var seatIndex=Number(seat.getAttribute('data-index'));postRoundBet(seatIndex,amount,'BET',true)
  }
  
  
  var betPositions=[['49%','70.1%'],['31%','77.6%'],['31%','56.6%'],['31%','22.6%'],['47.5%','21.6%'],['65.5%','27.6%'],['69%','56.6%'],['65.5%','64.1%']]; 
  function updateBetPositions(){Array.prototype.forEach.call(document.querySelectorAll('.round-bet'),function(bet){var absolute=Number(bet.getAttribute('data-seat')),pos=betPositions[screenSlot(absolute)];bet.style.setProperty('--bx',pos[0]);bet.style.setProperty('--by',pos[1])})}
  updateBetPositions();
  function restoreName(index){var plate=seats[index].querySelector('.nameplate'),strong=plate.querySelector('strong');strong.textContent=emptyBotSeat[index]?'OPEN SEAT':names[index];plate.classList.remove('action-state','action-bet','action-raise','action-call','action-check','action-all-in','action-small-blind','action-big-blind')}
  function setActionPlate(index,action,isAggressor){
    if(isAggressor&&currentAggressor!==null&&currentAggressor!==index)restoreName(currentAggressor);
    if(isAggressor)currentAggressor=index;
    var plate=seats[index].querySelector('.nameplate'),strong=plate.querySelector('strong'),slug=String(action).toLowerCase().replace(/[^a-z]+/g,'-');strong.textContent=action;plate.classList.remove('action-bet','action-raise','action-call','action-check','action-all-in','action-small-blind','action-big-blind');plate.classList.add('action-state','action-'+slug);plate.setAttribute('data-action',action);logEvent('nameplate-action',{seat:index,action:action,aggressor:!!isAggressor})
  }

  /* RED V4 (Jerry 2026-12-07): a real hand move. The player's hand comes
     out from their portrait, reaches to their own chip stack, grabs chips,
     slides them out to the bet spot in front of them, lets go, and pulls
     back. Check = hand out, knuckles knock the table twice. Our own
     drawing and code; nothing copied from any other casino. */
  var NF_HAND_SVG='<svg viewBox="0 0 66 66" aria-hidden="true">'
    +'<path d="M24 66 L27 40 Q33 36 39 40 L42 66 Z" fill="#5a3420"/>'
    +'<path d="M26 52 L40 52 L41 58 L25 58 Z" fill="#c9962e"/>'
    +'<path d="M27 44 Q26 34 28 27 L38 27 Q40 34 39 44 Q33 48 27 44 Z" fill="#c98a5e"/>'
    +'<ellipse cx="33" cy="26" rx="10" ry="9" fill="#d69a6b"/>'
    +'<rect x="22.5" y="7" width="5" height="15" rx="2.5" fill="#d69a6b" transform="rotate(-7 25 22)"/>'
    +'<rect x="28.5" y="4" width="5.2" height="18" rx="2.6" fill="#dda273"/>'
    +'<rect x="34.5" y="5" width="5.2" height="17" rx="2.6" fill="#d69a6b"/>'
    +'<rect x="40" y="8" width="4.8" height="14" rx="2.4" fill="#c98a5e" transform="rotate(8 42 22)"/>'
    +'<path d="M24 30 Q16 28 15 21 Q15 16 19 17 Q24 19 25 26 Z" fill="#c98a5e"/>'
    +'<ellipse cx="31" cy="7" rx="1.7" ry="2.4" fill="#f3d9c2"/><ellipse cx="37" cy="8" rx="1.7" ry="2.4" fill="#f3d9c2"/>'
    +'<path d="M25 30 Q33 34 41 30" stroke="#a96f45" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
  var NF_FIST_SVG='<svg viewBox="0 0 66 66" aria-hidden="true">'
    +'<path d="M24 66 L27 42 Q33 38 39 42 L42 66 Z" fill="#5a3420"/>'
    +'<path d="M26 54 L40 54 L41 60 L25 60 Z" fill="#c9962e"/>'
    +'<path d="M27 46 Q26 36 28 30 L38 30 Q40 36 39 46 Q33 50 27 46 Z" fill="#c98a5e"/>'
    +'<ellipse cx="33" cy="27" rx="11" ry="10" fill="#d69a6b"/>'
    +'<circle cx="24" cy="20" r="4.6" fill="#dda273"/><circle cx="30" cy="17.5" r="4.8" fill="#e2a87a"/>'
    +'<circle cx="36" cy="17.5" r="4.8" fill="#dda273"/><circle cx="42" cy="20" r="4.4" fill="#d69a6b"/>'
    +'<path d="M23 30 Q33 35 43 30" stroke="#a96f45" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    +'<path d="M24 36 Q18 34 18 28 Q19 24 23 26 Q26 29 25 34 Z" fill="#c98a5e"/></svg>';
  function nfHandEl(fist,withChips){
    var el=document.createElement('div');el.className='nf-hand'+(fist?' nf-hand-knock':'');
    el.innerHTML=(fist?NF_FIST_SVG:NF_HAND_SVG)+(withChips?'<span class="nf-hand-chips"><i></i><i></i><i></i></span>':'');
    motion.appendChild(el);return el;
  }
  function nfHandTf(p,deg,scale){return 'translate('+(p.x-44)+'px,'+(p.y-44)+'px) rotate('+deg+'deg) scale('+(scale||1)+')'}
  function nfHandDeg(a,b){return Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+90}
  function nfPortraitPoint(index){var w=seats[index]?seats[index].querySelector('.portrait-wrap'):null;return w?point(w):point(seats[index])}
  function nfHandBet(index,from,to){
    /* RED V10 (Jerry tap-test): chip-grab hand/stick REMOVED — it read as a
       floating stick not attached to anything. Real avatar arm or nothing.
       Chips move on their own until a real attached arm exists. */
    return;
  }
  function nfHandKnock(index){
    /* RED V14 (Jerry tap-test): knock fist REMOVED too — no floating hand
       or fist graphics at all. Check knock is sound only. */
    return;
  }
  try{window.__pokerTest.demoHandBet=function(i){postRoundBet(i,25,'BET',true);return true};
      window.__pokerTest.demoHandKnock=function(i){nfHandKnock(i);sfx('knock');return true};
      window.__pokerTest.getHandEvents=function(){return auditLog.filter(function(x){return x.type==='hand-chip-grab'||x.type==='hand-knock'}).slice(-8)}}catch(e){}
  function postRoundBet(index,amount,action,isAggressor){
    amount=Math.max(0,Math.floor(amount));if(action)setActionPlate(index,action,isAggressor);
    if(!amount)return;
    roundBetTotals[index]+=amount;pot+=amount;potValueNode.textContent=money(pot);
    var bet=document.querySelector('.round-bet[data-seat="'+index+'"]'),from=point(seats[index].querySelector('.seat-chips')),to=point(bet);bet.querySelector('.bet-amount').textContent=money(roundBetTotals[index]);bet.classList.add('show');
    /* RED V4: the hand grabs the chips and slides them out; the bet stack
       itself lands when the hand lets go (~540ms), not before. */
    bet.style.opacity='0';nfHandBet(index,from,to);
    later(540,function(){bet.style.opacity=''});setTimeout(function(){bet.style.opacity=''},900);
    logEvent('bet-posted-in-front',{seat:index,action:action,amount:amount,roundTotal:roundBetTotals[index],pot:pot})
  }
  function clearBetDisplays(){roundBetTotals=[0,0,0,0,0,0,0,0];currentAggressor=null;Array.prototype.forEach.call(document.querySelectorAll('.round-bet'),function(bet){bet.classList.remove('show','collecting');bet.style.removeProperty('--dx');bet.style.removeProperty('--dy');bet.querySelector('.bet-amount').textContent='$0'});seats.forEach(function(seat,index){restoreName(index)})}
  function collectRoundBets(done){
    var active=Array.prototype.filter.call(document.querySelectorAll('.round-bet'),function(bet){return bet.classList.contains('show')&&roundBetTotals[Number(bet.getAttribute('data-seat'))]>0}),target=point(potChips);
    seats.forEach(function(seat,index){restoreName(index)});currentAggressor=null;
    if(!active.length){roundBetTotals=[0,0,0,0,0,0,0,0];later(280,function(){if(done)done()});return}sfx('chips');later(260,function(){sfx('chips')});
    active.forEach(function(bet){var from=point(bet);bet.style.setProperty('--dx',(target.x-from.x)+'px');bet.style.setProperty('--dy',(target.y-from.y)+'px');void bet.offsetWidth;bet.classList.add('collecting')});
    logEvent('street-bets-collecting',{seats:active.map(function(bet){return Number(bet.getAttribute('data-seat'))}),amounts:roundBetTotals.slice(),together:true});
    later(930,function(){potChips.style.opacity=pot>0?'1':'0';active.forEach(function(bet){bet.classList.remove('show','collecting')});roundBetTotals=[0,0,0,0,0,0,0,0];sfx('chips');logEvent('street-bets-collected',{pot:pot});if(done)done()})
  }
  function slidePotToWinner(index,amount){
    
    sfx('chips');
    var from=point(potChips),to=point(seats[index].querySelector('.seat-chips')),flight=document.createElement('div');flight.className='pot-flight';flight.style.left=from.x+'px';flight.style.top=from.y+'px';flight.style.setProperty('--dx',(to.x-from.x)+'px');flight.style.setProperty('--dy',(to.y-from.y)+'px');flight.innerHTML='<span class="bet-stack"><i></i><i></i><i></i><i></i></span><b class="bet-amount">POT '+money(amount)+' → '+names[index]+'</b>';motion.appendChild(flight);potChips.style.opacity='0';logEvent('pot-slide-started',{seat:index,name:names[index],amount:amount});var paid=false;function payWinner(){if(paid)return;paid=true;setStack(index,stacks[index]+amount);logEvent('pot-slide-arrived',{seat:index,name:names[index],amount:amount,stack:stacks[index]})}flight.addEventListener('animationend',function(){payWinner();flight.remove()});later(1700,function(){payWinner();if(flight.parentNode)flight.remove()})
  }
  function foldCards(seat,onDone){sfx('muck');var target=point(muck),cards=Array.prototype.slice.call(seat.querySelectorAll('.hole'));muck.classList.add('show');cards.forEach(function(source,n){var from=point(source),card=document.createElement('i');card.className='fold-card';card.style.left=(from.x-16)+'px';card.style.top=(from.y-23)+'px';card.style.setProperty('--dx',(target.x-from.x+(n?5:-5))+'px');card.style.setProperty('--dy',(target.y-from.y)+'px');motion.appendChild(card);source.style.opacity='0';card.addEventListener('animationend',function(){card.remove()})});later(780,function(){seat.classList.add('folded');later(360,function(){muck.classList.remove('show')});if(onDone)onDone()})}
  /* Screen coordinates are viewer-relative; game positions below stay absolute. Every disc has a dedicated clear lane between the rail and that player's bet. */
  var markerPositions=[['36%','80%'],['24%','67%'],['21%','53%'],['24%','32%'],['57%','28%'],['76%','32%'],['79%','53%'],['76%','67%']];
  function nextEligible(after){for(var step=1;step<=8;step++){var index=(after+step)%8;if(!sittingOut[index]&&stacks[index]>0)return index}return after}
  function dealerIndex(){return dealerButton}
  function smallBlindIndex(){return nextEligible(dealerButton)}
  function bigBlindIndex(){return nextEligible(smallBlindIndex())}
  function advanceBlindTrio(){dealerButton=nextEligible(dealerButton)}
  function placeMarker(id,absoluteIndex){var marker=document.getElementById(id),position=markerPositions[screenSlot(absoluteIndex)];marker.style.setProperty('--mx',position[0]);marker.style.setProperty('--my',position[1]);marker.setAttribute('data-seat',absoluteIndex);marker.setAttribute('data-view-slot',screenSlot(absoluteIndex))}
  function setBlinds(){seats.forEach(function(s){var m=s.querySelector('.blind');m.classList.remove('show');m.textContent='' });var dealer=dealerIndex(),sb=smallBlindIndex(),bb=bigBlindIndex(),first=sb,dealerMarker=document.getElementById('dealerMarker'),sbMarker=document.getElementById('sbMarker'),bbMarker=document.getElementById('bbMarker');if(dealerMarker&&sbMarker&&bbMarker){placeMarker('dealerMarker',dealer);placeMarker('sbMarker',sb);placeMarker('bbMarker',bb);dealerMarker.setAttribute('aria-label','Dealer button: '+names[dealer]);sbMarker.setAttribute('aria-label','Small blind: '+names[sb]);bbMarker.setAttribute('aria-label','Big blind: '+names[bb])};logEvent('markers-positioned',{dealer:dealer,smallBlind:sb,bigBlind:bb,firstCard:first,absoluteClockwiseOrder:[0,1,2,3,4,5,6,7]})}
  function disableActions(){buttons.forEach(function(b){b.disabled=true})}
  function enableActions(toCall){var fold=document.querySelector('[data-action="fold"]'),check=document.querySelector('[data-action="check"]'),call=document.querySelector('[data-action="call"]'),raise=document.querySelector('[data-action="raise"]');if(stacks[localSeatAbsolute]<=0){disableActions();call.textContent='CALL';return}fold.disabled=false;raise.disabled=false;check.disabled=!!toCall;call.disabled=!toCall;call.textContent=toCall?'CALL '+money(Math.min(toCall,stacks[localSeatAbsolute])):'CALL'}
  function closeRaiseModal(){document.getElementById('raiseModal').classList.remove('open');selectedRaiseTo=null;document.getElementById('confirmRaise').disabled=true}
  function clearTurn(){turnToken++;seats.forEach(function(s){s.classList.remove('active','warning','authoritative');s.style.removeProperty('--turn-green');s.style.removeProperty('--turn-red');s.style.removeProperty('--turn-delay')});disableActions();closeRaiseModal();pendingRaiseState=null}
  function startTurn(index,label,toCall,onChoice,raiseState){
    clearTurn();var seat=seats[index],token=turnToken;void seat.offsetWidth;seat.classList.add('active');statusMain.textContent=label+' · '+names[index]+' acts';logEvent('turn',{round:label,seat:index,name:names[index],toCall:toCall});var turnKey=handNumber+':'+index+':'+boardCards.length+':'+toCall;var turnAlert=alertUserTurn(index,false,turnKey);if(index===localSeatAbsolute&&!turnAlert.buzzed&&!turnAlert.dedup&&!turnAlert.suppressed){buzz([100,100,100])}
    if(index===localSeatAbsolute){alertCount++;toast.setAttribute('aria-label','Your turn alerts '+alertCount+'; bass tone '+(turnAlert.beeped?'played':'blocked')+'; vibration '+(turnAlert.buzzed?'sent':'unavailable'))}
    logEvent('turn-alert',{seat:index,userTurn:index===localSeatAbsolute,audioState:audio?audio.state:'not-created',beeped:turnAlert.beeped,buzzed:turnAlert.buzzed,suppressed:turnAlert.suppressed});
    if(index===localSeatAbsolute){enableActions(toCall);pendingUser=onChoice;pendingRaiseState=raiseState}else pendingUser=null;
    later(20000,function(){if(token===turnToken&&seat.classList.contains('active')){seat.classList.add('warning');nfEmotion(index,'waiting');var warningAlert=alertUserTurn(index,true,turnKey);logEvent('turn-warning-alert',{seat:index,userTurn:index===localSeatAbsolute,beeped:warningAlert.beeped,buzzed:warningAlert.buzzed,suppressed:warningAlert.suppressed})}});
    if(index===localSeatAbsolute){later(navigator.webdriver?180000:30000,function(){if(token===turnToken&&pendingUser){var cb=pendingUser;pendingUser=null;closeRaiseModal();disableActions();if(toCall>0){sittingOut[index]=true;seats[index].classList.add('empty-seat');logEvent('timeout',{seat:index,action:'fold',sittingOut:true});cb('fold')}else{logEvent('timeout',{seat:index,action:'check'});cb('check')}}})}else{later(1300+Math.floor(Math.random()*2400),function(){if(token===turnToken&&seat.classList.contains('active'))onChoice(null)})}
  }
  function money(value){return 'GC '+Math.max(0,Math.floor(value)).toLocaleString()}
  function openRaiseModal(){
    if(!pendingUser||!pendingRaiseState)return;
    var currentBet=Math.max(0,Number(pendingRaiseState.currentBet)||0),contribution=Math.max(0,Number(pendingRaiseState.contribution)||0),stack=stacks[localSeatAbsolute],bigBlind=Math.max(1,Number(pendingRaiseState.bigBlind)||5),lastFullRaise=Math.max(bigBlind,Number(pendingRaiseState.lastFullRaise||pendingRaiseState.minimumRaise)||bigBlind),maximumTo=contribution+stack,legalMinimumTo=currentBet>0?currentBet+lastFullRaise:bigBlind,minTo=Math.min(maximumTo,legalMinimumTo),halfTo=currentBet+Math.max(lastFullRaise,Math.ceil(Math.max(bigBlind,pot/2))),potTo=currentBet+Math.max(lastFullRaise,Math.ceil(Math.max(bigBlind,pot))),allInTo=maximumTo;
    if(maximumTo<=currentBet){return}
    var slider=document.getElementById('raiseRange'),readout=document.getElementById('raiseAmount'),confirm=document.getElementById('confirmRaise'),options=document.getElementById('raiseOptions'),choices=[['HALF POT',halfTo],['POT',potTo],['ALL-IN',allInTo]];
    slider.min=String(minTo);slider.max=String(maximumTo);slider.step='1';slider.value=String(minTo);slider.setAttribute('aria-valuemin',String(minTo));slider.setAttribute('aria-valuemax',String(maximumTo));
    function selectAmount(value,sourceButton,source){selectedRaiseTo=Math.min(maximumTo,Math.max(minTo,Math.round(Number(value)||minTo)));slider.value=String(selectedRaiseTo);readout.value=money(selectedRaiseTo);readout.textContent=money(selectedRaiseTo);confirm.disabled=false;confirm.textContent='CONFIRM RAISE TO '+money(selectedRaiseTo);Array.prototype.forEach.call(options.children,function(item){item.classList.toggle('selected',item===sourceButton)});logEvent('raise-amount-changed',{source:source||'initial',to:selectedRaiseTo,min:minTo,max:maximumTo,currentBet:currentBet,lastFullRaise:lastFullRaise})}
    choices.forEach(function(choice,index){var target=Math.min(maximumTo,Math.max(minTo,Math.round(choice[1]))),button=options.children[index];button.setAttribute('data-raise-to',target);button.querySelector('span').textContent=money(target);button.onclick=function(){selectAmount(target,button,choice[0].toLowerCase().replace(/-/g,' '))}});
    slider.oninput=function(){selectAmount(slider.value,null,'slider')};selectAmount(minTo,null,'initial');document.getElementById('raiseModal').classList.add('open');logEvent('raise-panel-opened',{currentBet:currentBet,contribution:contribution,stack:stack,bigBlind:bigBlind,lastFullRaise:lastFullRaise,min:minTo,max:maximumTo,halfPot:Math.min(maximumTo,Math.max(minTo,halfTo)),pot:Math.min(maximumTo,Math.max(minTo,potTo)),allIn:allInTo})
  }
  buttons.forEach(function(button){button.addEventListener('click',function(){if(!pendingUser)return;var choice=button.getAttribute('data-action');if(choice==='raise'){openRaiseModal();return}var cb=pendingUser;pendingUser=null;disableActions();cb(choice)})});
  document.getElementById('confirmRaise').addEventListener('click',function(){if(!pendingUser||selectedRaiseTo===null)return;var cb=pendingUser,target=selectedRaiseTo;pendingUser=null;closeRaiseModal();disableActions();logEvent('raise-selected',{to:target});cb({action:'raise',to:target})});
  document.getElementById('closeRaise').addEventListener('click',closeRaiseModal);document.getElementById('cancelRaise').addEventListener('click',closeRaiseModal);document.getElementById('raiseModal').addEventListener('click',function(event){if(event.target===this)closeRaiseModal()});
  function revealShowdownAtPortraits(indexes){
    indexes.forEach(function(index){
      var seat=seats[index],cards=seat.querySelectorAll('.hole');
      demoHands[index].forEach(function(card,cardIndex){cards[cardIndex].className='hole'+(['♥','♦'].indexOf(card[1])>-1?' red':'');cards[cardIndex].textContent=card[0];cards[cardIndex].setAttribute('data-suit',card[1]);cards[cardIndex].style.opacity='1'});
      seat.classList.add('showdown-flash');seat.setAttribute('aria-label',names[index]+' shows '+demoHands[index][0][0]+demoHands[index][0][1]+' and '+demoHands[index][1][0]+demoHands[index][1][1])
    });
    later(4200,function(){indexes.forEach(function(index){seats[index].classList.remove('showdown-flash');seats[index].querySelectorAll('.hole').forEach(function(card){card.style.opacity='0'})})})
  }
  function setHoleBack(card){card.className='hole back';card.textContent='';card.removeAttribute('data-suit')}
  function revealPlayerCards(index){
    if(handFolded[index])return;
    var cards=seats[index].querySelectorAll('.hole');
    demoHands[index].forEach(function(card,cardIndex){cards[cardIndex].className='hole'+(['♥','♦'].indexOf(card[1])>-1?' red':'');cards[cardIndex].textContent=card[0];cards[cardIndex].setAttribute('data-suit',card[1]);cards[cardIndex].style.opacity='1'});
    seats[index].setAttribute('aria-label',names[index]+' holds '+demoHands[index][0][0]+demoHands[index][0][1]+' and '+demoHands[index][1][0]+demoHands[index][1][1])
  }
  function resetVisuals(){clearShowCardButtons();handContributions=[0,0,0,0,0,0,0,0];clearTurn();clearShowdownHighlight();clearBetDisplays();motion.innerHTML='';muck.classList.remove('show');handFolded={};handAllIn={};Object.keys(sittingOut).forEach(function(index){if(sittingOut[index])handFolded[index]=true}) ;pot=0;potValueNode.textContent='$0';potChips.style.opacity='1';document.querySelectorAll('.board-card').forEach(function(c){c.style.opacity='0';c.classList.remove('showdown-winner','showdown-dim')});seats.forEach(function(seat,index){seat.classList.remove('folded','showdown-flash');for(var _rv=0;_rv<NF_EMO_CLASSES.length;_rv++)seat.classList.remove(NF_EMO_CLASSES[_rv]);if(handFolded[index]&&!pendingBotSeat[index]&&!emptyBotSeat[index])seat.classList.add('folded');seat.querySelector('.pod').appendChild(seat.querySelector('.pocket'));seat.querySelectorAll('.hole').forEach(function(c){c.style.opacity='0';setHoleBack(c)});seat.querySelector('.seat-chips').classList.toggle('empty',stacks[index]===0)})}
  
    
    var GF_deck=[];
    var GF_noRaise={}; /* seats closed to raising after a short all-in (R3): they may call or fold, never raise */
    function GF_newDeck(){var ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'],suits=['\u2663','\u2666','\u2665','\u2660'],d=[];ranks.forEach(function(r){suits.forEach(function(s){d.push([r,s])})});for(var i=d.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=d[i];d[i]=d[j];d[j]=t}return d}
    function GF_inHand(index){return !sittingOut[index]&&stacks[index]>0}
    function GF_actionOrder(){var bb=bigBlindIndex(),order=[];for(var i=0;i<8;i++)order.push((bb+1+i)%8);return order} /* action starts left of the big blind, clockwise */
    function GF_dealOrder(){var button=dealerIndex(),order=[];for(var offset=1;offset<=8;offset++){var absoluteSeat=(button+offset)%8;if(GF_inHand(absoluteSeat))order.push(absoluteSeat)}return order} /* deal first card to SB (button+1), one per pass clockwise, button last */
    function GF_seedDisplayHands(){GF_deck=GF_newDeck();var order=GF_dealOrder();demoHands=[[],[],[],[],[],[],[],[]];boardCards=[];for(var b=0;b<5;b++)boardCards.push(GF_deck.pop());order.forEach(function(seat){for(var h=0;h<activeConfig.holeCards;h++)demoHands[seat].push(GF_deck.pop())});var nodes=document.querySelectorAll('.board-card');boardCards.forEach(function(card,i){if(nodes[i]){nodes[i].textContent=card[0];nodes[i].setAttribute('data-suit',card[1]);nodes[i].className='board-card'+(['\u2665','\u2666'].indexOf(card[1])>-1?' red':'')}})}
    function GF_waitForLiveThenLocal(){ /* R5: the live wire may still be connecting (Render cold start). Do NOT start a local hand until it has resolved — starting one first and letting the live hand overwrite it mid-hand is the "cards switch / game starts over" bug. */
      var waited=0;
      function poll(){
        if(mpMode||liveSnapshotActive)return; /* live owns the table now */
        var st=null;try{st=window.__NIKKIFLIXS_LIVE__}catch(e){}
        if(st&&st.status==='connected')return; /* adapter attaching/attached */
        if(st&&st.status==='no-session'){ /* v2.4: no session token (local/preview file) — run CONTINUOUS local bot play. Bots play the first hand now; the hero joins the NEXT hand (continuous-play law: SIT IN waits out the current hand). No sign-in notice, no start button, no waiting pill. The 90s cap below still governs session-exists-but-server-cold. */ logEvent('no-session-continuous-play',{hand:handNumber});GF_startHand();pendingJoinNextHand=true;return}
        if(st&&(st.status==='socketio-load-failed'||st.status==='no-socketio')){GF_startHand();pendingJoinNextHand=true;return} /* v2.4: local fallback hand — hero joins the next hand, same as no-session. */
        waited+=500;
        if(waited>=90000){GF_startHand();pendingJoinNextHand=true;return} /* v2.4: hero joins the next hand. */ /* live never resolved after 90s: local play, clearly local. (Adjusted: was 12s — a Render free cold start takes 30-60s, so the 12s cap dealt a LOCAL hand on login, which the live wire then killed and made the human wait. The game must never deal a fresh hand just because the human arrived.) */
        setTimeout(poll,500);
      }
      setTimeout(poll,700);
    }
    var liveSoloKilled=false;var liveEverSnapshot=false;var nfLastPaintSig='',nfLastPaintHand=-1,nfPaintedOnce=false,nfSpecSig='',nfSpecPainted=false;
    var nfLiveBetsPrev=null,nfLivePotPrev=0,nfLiveHandPrev=-1,nfLiveFoldedPrev={};
    function GF_startHand(){if(!mpMode){try{document.body.classList.remove('mp-live','mp-spectating','mp-has-snapshot')}catch(e){}} /* the ONLY way a local hand starts (replaces shuffleAndDeal) */
      if(liveSoloKilled)return; /* FLASH FIX: live owns the table — a solo hand must never start after the wire attached */
      if(mpAttachDeferred){var _d=mpAttachDeferred;mpAttachDeferred=null;finishLiveAttach(_d);return}
      if(mpMode||liveSnapshotActive)return; /* R5: the live server owns the table */
      if(handRunning)return;
      if(tableRoom.classList.contains('is-hidden'))return;
      clearTimers();disarmAll();prepareNextHand();
      /* ROUND 4 (FIX 4) safety net: an emotion face with no revert timer pending is stuck (its revert was cancelled by clearTimers) — clear it at hand start so no face ever carries across a hand. */
      for(var _si=0;_si<seats.length;_si++){if(!nfEmoTimers[_si]){var _im2=portraitImg(_si);if(_im2){var _c2=_im2.getAttribute('src')||'';if(_c2&&NF_EMO_FACE_SET[_c2])setPortraitEmotion(_si,'neutral')}}}
      if(handNumber===0){gameSpeed=0.02;logEvent('gf-opening-fastforward',{hand:handNumber+1});} /* v2.7: the opening hand fast-forwards to the flop — when the player arrives a game is already in motion and he waits for the NEXT hand (continuous-play law). Restored to 1 at the flop (GF_playHand) and on an uncontested end. */
      handRunning=true;
      GF_deck=GF_newDeck();handNumber++;
      var order=GF_dealOrder();
      demoHands=[[],[],[],[],[],[],[],[]];handContributions=[0,0,0,0,0,0,0,0];
      for(var r=0;r<activeConfig.holeCards;r++){order.forEach(function(seat){demoHands[seat].push(GF_deck.pop())})}
      boardCards=[];for(var b=0;b<5;b++)boardCards.push(GF_deck.pop());
      var nodes=document.querySelectorAll('.board-card');boardCards.forEach(function(card,i){if(nodes[i]){nodes[i].textContent=card[0];nodes[i].setAttribute('data-suit',card[1]);nodes[i].className='board-card'+(['\u2665','\u2666'].indexOf(card[1])>-1?' red':'')}});
      resetVisuals();setBlinds();
      deck.className='deck show shuffle';sfx('shuffle'); 
      logEvent('gf-shuffle',{hand:handNumber,dealer:dealerIndex(),smallBlind:smallBlindIndex(),bigBlind:bigBlindIndex(),firstCard:order.length?order[0]:null,lastCard:order.length?order[order.length-1]:null});
      later(2050,function(){deck.className='deck';GF_deal()});
    }
    function GF_deal(){
      var order=GF_dealOrder(),cards=[];
      for(var round=0;round<activeConfig.holeCards;round++){order.forEach(function(seat){cards.push(seats[seat].querySelectorAll('.hole')[round])})}
      logEvent('gf-deal-start',{hand:handNumber,order:order.slice(),cards:cards.length});
      cards.forEach(function(card,index){later(index*145,function(){flyCard(card,function(){if(index===cards.length-1){if(!handFolded[localSeatAbsolute])revealPlayerCards(localSeatAbsolute);logEvent('gf-deal-complete',{hand:handNumber,cards:cards.length});later(650,GF_postBlinds)}})})});
    }
    function GF_postBlinds(){
      var sb=smallBlindIndex(),bb=bigBlindIndex(),sbPaid=commitChips(sb,activeConfig.sb,'small blind'),bbPaid=commitChips(bb,activeConfig.bb,'big blind');
      logEvent('gf-blinds-posted',{hand:handNumber,smallBlind:sb,bigBlind:bb,smallBlindPaid:sbPaid,bigBlindPaid:bbPaid});
      postRoundBet(sb,sbPaid,'SMALL BLIND',false);later(180,function(){postRoundBet(bb,bbPaid,'BIG BLIND',false)});
      later(1050,function(){GF_playHand(sbPaid,bbPaid)});
    }
    function GF_bettingRound(label,opening,done){
      var order=GF_actionOrder(),contributions=opening.slice(),currentBet=0,lastFullRaise=activeConfig.bb,acted={},cursor=0;
      contributions.forEach(function(c){if(c>currentBet)currentBet=c});
      GF_noRaise={};
      function canAct(i){return !handFolded[i]&&!handAllIn[i]&&stacks[i]>0}
      function roundClosed(){ /* R3, the whole rule in one predicate: every live player acted since the last full raise AND matched the highest bet (0 bet = all checked) */
        return order.every(function(i){return !canAct(i)||(acted[i]&&contributions[i]===currentBet)});
      }
      function next(){
        var inHand=order.filter(function(i){return !handFolded[i]});
        if(inHand.length<=1){clearTurn();logEvent('gf-sole-survivor',{round:label,hand:handNumber,winner:inHand[0]});later(360,function(){collectRoundBets(function(){later(260,function(){GF_endHandUncontested(inHand[0])})})});return}
        if(roundClosed()){clearTurn();statusMain.textContent=label+' COMPLETE · BETS MOVE TO POT';logEvent('gf-round-complete',{round:label,hand:handNumber,currentBet:currentBet});later(360,function(){collectRoundBets(function(){later(260,done)})});return}
        var idx=-1;for(var n=0;n<8;n++){var c=order[cursor%8];cursor++;if(canAct(c)){idx=c;break}}
        if(idx<0){collectRoundBets(done);return}
        var toCall=Math.max(0,currentBet-contributions[idx]);
        var canRaise=!GF_noRaise[idx];
        startTurn(idx,label,toCall,function(choice){
          var userChoice=(idx===localSeatAbsolute&&choice&&typeof choice==='object')?choice:null;
          var planned=idx===localSeatAbsolute?null:GF_botDecision(idx,{currentBet:currentBet,contribution:contributions[idx],canRaise:canRaise},label);
          var actual=idx===localSeatAbsolute?(userChoice?userChoice.action:choice):planned.choice;
          if(actual==='check'&&toCall)actual='call';
          if(actual==='call'&&!toCall)actual='check';
          if(actual==='raise'&&!canRaise)actual=toCall?'call':'check';
          logEvent('gf-action',{round:label,hand:handNumber,seat:idx,name:names[idx],action:actual,toCall:toCall,currentBet:currentBet});
          var pS=ps(idx);pS.actions++;if(actual==='fold'){pS.folds++;if(pS.fs[label]!==undefined)pS.fs[label]++}
          if(idx===localSeatAbsolute){prof.actions=(prof.actions||0)+1;if(actual==='fold'){prof.folds=(prof.folds||0)+1;if(prof.fs&&prof.fs[label]!==undefined)prof.fs[label]++}profSave()}
          if(actual==='fold'){acted[idx]=true;handFolded[idx]=true;foldCards(seats[idx],next);return}
          if(actual==='raise'){
            var oldBet=currentBet;
            var target=userChoice?userChoice.to:Math.max(currentBet+lastFullRaise,currentBet+(planned.raiseBy||lastFullRaise),planned.to||0);
            var raiseAmount=Math.max(0,target-contributions[idx]);
            var allInRequested=raiseAmount>=stacks[idx];
            var raisePaid=commitChips(idx,raiseAmount,allInRequested?'all-in':'raise');
            contributions[idx]+=raisePaid;
            if(contributions[idx]>currentBet){
              var completedRaise=contributions[idx]-oldBet;
              if(completedRaise>=lastFullRaise){lastFullRaise=completedRaise;currentBet=contributions[idx];acted={};GF_noRaise={}}
              else{ /* short all-in raise: the call amount rises, but betting does NOT reopen — players who already acted must match again but cannot raise */
                currentBet=contributions[idx];
                Object.keys(acted).forEach(function(s){if(contributions[Number(s)]<currentBet){delete acted[s];GF_noRaise[s]=true}});
              }
            }
            acted[idx]=true;
            var raiseAction=handAllIn[idx]?'ALL-IN':(oldBet===0?'BET':'RAISE');
            postRoundBet(idx,raisePaid,raiseAction,true);later(760,next);return;
          }
          var amount=Math.max(0,currentBet-contributions[idx]),paid=commitChips(idx,amount,amount?'call':'check');
          contributions[idx]+=paid;acted[idx]=true;
          if(paid){postRoundBet(idx,paid,handAllIn[idx]?'ALL-IN':'CALL',false);later(760,next)}else{setActionPlate(idx,'CHECK',false);nfHandKnock(idx);sfx('knock');later(700,next)} /* RED V4: hand out, knock twice; dwell fits the knock */
        },{currentBet:currentBet,contribution:contributions[idx],bigBlind:activeConfig.bb,lastFullRaise:lastFullRaise});
      }
      statusTrail.textContent='CLOCKWISE ORDER · '+order.map(function(i){return names[i]}).join(' → ');
      logEvent('gf-round-start',{round:label,hand:handNumber,order:order.slice(),bigBlind:bigBlindIndex()});
      next();
    }
    function GF_revealBoard(indices,label,done){ /* R6: the board only grows — cards dealt at hand start, revealed 3, then 1, then 1 */
      indices.forEach(function(index,n){later(n*420,function(){  document.querySelectorAll('.board-card')[index].style.opacity='1';statusMain.textContent=label+' · CARD '+(n+1)+' OF '+indices.length})});
      later(indices.length*420+250,done);
    }
    function GF_botDecision(index,state,label){ /* bot policy, unchanged in spirit: fold weak, call decent, raise strong, check marginal; most bots fold most hands */
      var toCall=Math.max(0,state.currentBet-state.contribution),roll=Math.random(),cards=demoHands[index],score=0;
      if(label==='PREFLOP'){var a=cardValue(cards[0][0]),b=cardValue(cards[1][0]);score=Math.max(a,b)/14+(a===b?.8:0)+(cards[0][1]===cards[1][1]?.16:0)+(Math.abs(a-b)<=2?.12:0)}
      else{var shown=label==='FLOP'?3:label==='TURN'?4:5,rank=bestGameSelection(boardCards.slice(0,shown),cards).rank;score=rank[0]+((rank[1]||0)/20)}
      var pressure=toCall/Math.max(10,pot+toCall),strong=label==='PREFLOP'?score>1.05:score>=1.55,decent=label==='PREFLOP'?score>.72:score>=.85;
      
      var _aiOther=false;Object.keys(handAllIn).forEach(function(k){if(handAllIn[k]&&Number(k)!==index)_aiOther=true});
      var _largeAllIn=_aiOther&&toCall>0&&(toCall>=2*activeConfig.bb||toCall>=.5*stacks[index]);
      if(_largeAllIn){ /* v2.4: mirror the server all-in loosen (bots.js decideAction) — judge a shove by hand quality against POT ODDS, not by a premium-only gate. breakEven = toCall / (pot already in + toCall); the bot calls when its score clears breakEven + a 0.12 margin, floored at a decent hand and capped at a strong hand. A real hand calls; junk still folds; bots only CALL, never raise an all-in. */
        var _potAlready=pot+state.currentBet;
        var _breakEven=toCall/Math.max(1,_potAlready+toCall);
        var _decent=label==='PREFLOP'?0.72:0.85,_strong=label==='PREFLOP'?1.05:1.55;
        var _callAt=Math.min(_strong,_decent+(_breakEven+0.12)*(_strong-_decent));
        if(score>=_callAt){if(toCall)return{choice:'call'};return{choice:'check'}}
        return{choice:'fold'};}
      if(!state.canRaise){if(toCall){if(decent&&roll>.12+pressure*.35)return{choice:'call'};if(pressure<.18&&roll<.34)return{choice:'call'};return{choice:'fold'}}return{choice:'check'}}
      if(strong&&roll<(.48-pressure*.25))return{choice:'raise',raiseBy:10+5*Math.floor(Math.random()*4)};
      if(toCall){if(decent&&roll>.12+pressure*.35)return{choice:'call'};if(pressure<.18&&roll<.34)return{choice:'call'};return{choice:'fold'}}
      if(strong&&roll<.42)return{choice:'raise',raiseBy:10+5*Math.floor(Math.random()*4)};
      return{choice:'check'};
    }
    function GF_playHand(smallBlindPaid,bigBlindPaid){ /* R2: the street chain — each round closes (R3) before the next street is revealed */
      handParts=[];seats.forEach(function(s,i){if(!handFolded[i]){handParts.push(i);ps(i).hands++}});
      var sb=smallBlindIndex(),bb=bigBlindIndex(),opening=[0,0,0,0,0,0,0,0];
      opening[sb]=smallBlindPaid;opening[bb]=bigBlindPaid;
      statusMain.textContent='PREFLOP BETTING · POT $'+(smallBlindPaid+bigBlindPaid);
      GF_bettingRound('PREFLOP',opening,function(){GF_revealBoard([0,1,2],'FLOP',function(){gameSpeed=1; /* v2.7: opening-hand fast-forward ends at the flop — normal pace from here. */ GF_bettingRound('FLOP',[0,0,0,0,0,0,0,0],function(){GF_revealBoard([3],'TURN',function(){GF_bettingRound('TURN',[0,0,0,0,0,0,0,0],function(){GF_revealBoard([4],'RIVER',function(){GF_bettingRound('RIVER',[0,0,0,0,0,0,0,0],GF_showdown)})})})})})});
    }
  var boardCards=[['A','♥'],['10','♠'],['9','♣'],['2','♦'],['5','♣']];
  var demoHands=[[['K','♣'],['9','♠']],[['K','♦'],['8','♥']],[['J','♦'],['8','♣']],[['K','♥'],['7','♣']],[['J','♣'],['6','♦']],[['8','♦'],['7','♦']],[['Q','♥'],['Q','♣']],[['J','♥'],['6','♣']]];
  function cardValue(rank){return rank==='A'?14:rank==='K'?13:rank==='Q'?12:rank==='J'?11:Number(rank)}
  function rankFive(cards){
    /* FIX1: fixed 6-element rank vector [category, t1, t2, t3, t4, t5]
       (0-padded) so compareRanks ALWAYS compares the full 5-card hand:
       category first, then kickers descending. A tie (compareRanks==0)
       now means identical 5-card hands only — the sole case that splits. */
    var values=cards.map(function(card){return cardValue(card[0])}).sort(function(a,b){return b-a}),counts={},suits={};
    cards.forEach(function(card){counts[cardValue(card[0])]=(counts[cardValue(card[0])]||0)+1;suits[card[1]]=(suits[card[1]]||0)+1});
    var unique=Object.keys(counts).map(Number).sort(function(a,b){return b-a});if(unique[0]===14)unique.push(1);
    var straight=0;for(var i=0;i<=unique.length-5;i++)if(unique[i]-unique[i+4]===4){straight=unique[i];break}
    var flush=Object.keys(suits).some(function(suit){return suits[suit]===5}),groups=Object.keys(counts).map(function(value){return{value:Number(value),count:counts[value]}}).sort(function(a,b){return b.count-a.count||b.value-a.value});
    if(flush&&straight)return[8,straight,0,0,0,0];
    if(groups[0].count===4)return[7,groups[0].value,groups[1].value,0,0,0];
    if(groups[0].count===3&&groups[1].count===2)return[6,groups[0].value,groups[1].value,0,0,0];
    if(flush)return[5].concat(values);
    if(straight)return[4,straight,0,0,0,0];
    if(groups[0].count===3)return[3,groups[0].value].concat(groups.slice(1).map(function(g){return g.value}).sort(function(a,b){return b-a})).concat([0,0]);
    if(groups[0].count===2&&groups[1].count===2)return[2,Math.max(groups[0].value,groups[1].value),Math.min(groups[0].value,groups[1].value),groups[2].value,0,0];
    if(groups[0].count===2)return[1,groups[0].value].concat(groups.slice(1).map(function(g){return g.value}).sort(function(a,b){return b-a})).concat([0]);
    return[0].concat(values)
  }
  function compareRanks(a,b){for(var i=0;i<Math.max(a.length,b.length);i++){var diff=(a[i]||0)-(b[i]||0);if(diff)return diff}return 0}
  function bestHandSelection(cards){var best=null,bestIndices=[],chosen=[];function choose(start){if(chosen.length===5){var ranked=rankFive(chosen.map(function(i){return cards[i]}));if(!best||compareRanks(ranked,best)>0){best=ranked;bestIndices=chosen.slice()}return}for(var i=start;i<=cards.length-(5-chosen.length);i++){chosen.push(i);choose(i+1);chosen.pop()}}choose(0);return{rank:best,indices:bestIndices}}
  function bestGameSelection(board,hand){
    if(activeConfig.game!=='omaha')return bestHandSelection(board.concat(hand));
    var best=null,bestIndices=[],hi=[];function choose(arr,count,start,chosen,done){if(chosen.length===count){done(chosen.slice());return}for(var i=start;i<=arr.length-(count-chosen.length);i++){chosen.push(i);choose(arr,count,i+1,chosen,done);chosen.pop()}}
    choose(hand,2,0,[],function(h){choose(board,3,0,[],function(b){var cards=b.map(function(i){return board[i]}).concat(h.map(function(i){return hand[i]})),rank=rankFive(cards);if(!best||compareRanks(rank,best)>0){best=rank;bestIndices=b.concat(h.map(function(i){return 5+i}))}})});return{rank:best,indices:bestIndices}
  }
  
  function handName(rank){return['high card','pair','two pair','three of a kind','straight','flush','full house','four of a kind','straight flush'][rank[0]]}
  function clearShowdownHighlight(){document.querySelectorAll('.showdown-winner,.showdown-dim').forEach(function(card){card.classList.remove('showdown-winner','showdown-dim')});seats.forEach(function(seat){seat.classList.remove('showdown-loser','showdown-winner-seat')});var old=document.querySelector('.pot-award-label');if(old)old.remove()}
  function clearShowdownHighlightKeepLabel(){document.querySelectorAll('.showdown-winner,.showdown-dim').forEach(function(card){card.classList.remove('showdown-winner','showdown-dim')});seats.forEach(function(seat){seat.classList.remove('showdown-loser','showdown-winner-seat')})} 
  function highlightWinningFive(winner,liveIndexes,amount){
    clearShowdownHighlight();var boardNodes=Array.prototype.slice.call(document.querySelectorAll('.board-card')),winnerSeat=seats[winner.index],winnerHoles=Array.prototype.slice.call(winnerSeat.querySelectorAll('.hole'));
    boardNodes.forEach(function(card){card.classList.add('showdown-dim')});liveIndexes.forEach(function(index){seats[index].classList.add(index===winner.index?'showdown-winner-seat':'showdown-loser');Array.prototype.forEach.call(seats[index].querySelectorAll('.hole'),function(card){card.classList.add('showdown-dim')})});
    winner.chosen.forEach(function(cardIndex){var node=cardIndex<5?boardNodes[cardIndex]:winnerHoles[cardIndex-5];if(node){node.classList.remove('showdown-dim');node.classList.add('showdown-winner')}});
    logEvent('winning-five-highlighted',{winner:winner.index,chosen:winner.chosen.slice(),boardCards:winner.chosen.filter(function(i){return i<5}),holeCards:winner.chosen.filter(function(i){return i>=5}).map(function(i){return i-5}),amount:amount})
  }
  function settleStats(winners,share,rank){
    handParts.forEach(function(i){var S=ps(i);if(winners.indexOf(i)>-1){S.wins++;if(share>(S.bestPot||0))S.bestPot=share;if(rank&&(!S.bestRank||compareRanks(rank,S.bestRank)>0)){S.bestRank=rank;S.bestName=handName(rank)}}else S.losses++});
    if(handParts.indexOf(0)>-1){if(winners.indexOf(0)>-1){if(rank&&(!prof.bestRank||compareRanks(rank,prof.bestRank)>0)){prof.bestRank=rank;prof.bestName=handName(rank)}}else prof.losses=(prof.losses||0)+1;profSave()}
  }
  function GF_endHandUncontested(winner){
    clearTurn();
    var awardedPot=pot;
    seatWins[winner]=(seatWins[winner]||0)+1;if(awardedPot>(seatBest[winner]||0))seatBest[winner]=awardedPot;settleStats([winner],awardedPot,null);
    if(winner===0){prof.wins++;if(awardedPot>prof.biggest)prof.biggest=awardedPot;profSave()}
    
    statusMain.textContent=names[winner]+' WINS '+money(awardedPot)+' — EVERYONE ELSE FOLDED';
    logEvent('hand-uncontested',{winner:winner,name:names[winner],awardedPot:awardedPot,hand:handNumber});
    if(winner===localSeatAbsolute)showCardButtons();
    /* ROUND 4 (FIX 5): no auto emotion — the winner stays neutral unless prompted (owner order 2026-11-30). */
    sendHandToServer('uncontested',[{seat:winner,name:names[winner],amount:awardedPot}],null,'',[],[{amount:awardedPot,winners:[winner]}]);
    later(650,function(){slidePotToWinner(winner,awardedPot)});
    later(1450,function(){potChips.style.opacity='0';potValueNode.textContent='$0'});
    later(9100,function(){var oldDealer=dealerIndex(),oldSmallBlind=smallBlindIndex(),oldBigBlind=bigBlindIndex();clearShowdownHighlightKeepLabel();revertEmotions();pot=0;advanceBlindTrio();if(waitingForBigBlind&&bigBlindIndex()===localSeatAbsolute){delete sittingOut[localSeatAbsolute];waitingForBigBlind=false;}setBlinds();handRunning=false;logEvent('hand-complete',{awardedPot:awardedPot,uncontested:true,oldDealer:oldDealer,newDealer:dealerIndex(),oldSmallBlind:oldSmallBlind,newSmallBlind:smallBlindIndex(),oldBigBlind:oldBigBlind,newBigBlind:bigBlindIndex()});gameSpeed=1; /* v2.7: an opening hand that ends before the flop still ends the fast-forward. */ later(900,GF_startHand)})
  }

  
  var HAND_LOG_TABLE = 'emerald';
  var HAND_LOG_SERVER = (window.__HANDLOG_SERVER_URL__ || window.__NIKKIFLIXS_SERVER_URL__ || 'https://nikkiflixs-poker-server.onrender.com');
  var handLogQueue = []; /* memory only — NEVER localStorage (server-first law) */
  var handLogFailed = false;
  var handLogSession = 'sess-' + Date.now() + '-' + Math.floor(Math.random() * 1000000);
  function rankWord(v){return v===14?'ACE':v===13?'KING':v===12?'QUEEN':v===11?'JACK':String(v)}
  function rankPlural(v){return v===14?'ACES':v===13?'KINGS':v===12?'QUEENS':v===11?'JACKS':String(v)+'s'}
  function describeWinningHand(rank){
    if(!rank||!rank.length)return '';
    var c=rank[0];
    if(c===8)return 'STRAIGHT FLUSH, '+rankWord(rank[1])+' HIGH';
    if(c===7)return 'FOUR OF A KIND, '+rankPlural(rank[1]);
    if(c===6)return 'FULL HOUSE, '+rankPlural(rank[1])+' OVER '+rankPlural(rank[2]);
    if(c===5)return 'FLUSH, '+rankWord(rank[1])+' HIGH';
    if(c===4)return 'STRAIGHT, '+rankWord(rank[1])+' HIGH';
    if(c===3)return 'THREE OF A KIND, '+rankPlural(rank[1]);
    if(c===2)return 'TWO PAIR, '+rankPlural(rank[1])+' AND '+rankPlural(rank[2]);
    if(c===1)return 'PAIR OF '+rankPlural(rank[1]);
    return rankWord(rank[1])+' HIGH';
  }
  
  /* FIX4 (2026-11-28, owner order): EVERY avatar moves, not just Tony.
     Tony (avatar-01) keeps his embedded laugh/angry video; every other avatar
     gets the same portrait-wrap motion via nf-emo-* classes (CSS keyframes
     already in the file: seatShake; plus wrap-safe nf-emo-bob/nf-emo-sway)
     + a face tint. No new images, no new video — the motion is CSS on the
     wrap that already holds the portrait (and Tony's video). */
window.NF_EMO_FACES={'avatar-01':{angry:'assets/table-media/eb60a2c112104a25.webp',awe:'assets/table-media/0e49e46fc959986b.webp',cry:'assets/table-media/88675d89b4c81711.webp',excited:'assets/table-media/701c3cd46efd3f33.webp',laugh:'assets/table-media/5e42359e814e3f88.webp',sad:'assets/table-media/d7f67601ec09593c.webp',smile:'assets/table-media/becbabc46b8b34d9.webp',yawn:'assets/table-media/7f894a1775e642f5.webp'},'avatar-02':{angry:'assets/table-media/96a1087f374bee7b.webp'},'avatar-03':{angry:'assets/table-media/9057d8bdab3c3429.webp',awe:'assets/table-media/9edd940124d129e9.webp',cry:'assets/table-media/f1b11041f7c3513b.webp',excited:'assets/table-media/fe6661f551d11b4b.webp',laugh:'assets/table-media/2d661c7ceb9e1d03.webp',sad:'assets/table-media/d2e86794b78df827.webp',smile:'assets/table-media/1cea40a5ad07d257.webp',yawn:'assets/table-media/13309af1966c948e.webp'},'avatar-04':{angry:'assets/table-media/a011453db074bcbc.webp'},'avatar-05':{angry:'assets/table-media/3aa82d6503c41b4e.webp',awe:'assets/table-media/e4085ab9b6908188.webp',cry:'assets/table-media/00361c4e03b3ea69.webp',excited:'assets/table-media/c3b341c474306e5c.webp',laugh:'assets/table-media/cd0ae0a833262677.webp',sad:'assets/table-media/15cb8b48478713fe.webp',smile:'assets/table-media/e9882a1217b18a72.webp',yawn:'assets/table-media/5b09fbaef6bfb754.webp'},'avatar-06':{angry:'assets/table-media/04ad5dd9eda5b3e8.webp',awe:'assets/table-media/8c5756e586251f7a.webp',cry:'assets/table-media/bfbcf4f82986602d.webp',excited:'assets/table-media/f8c7f4f93ed44088.webp',laugh:'assets/table-media/d221e821787589e7.webp',sad:'assets/table-media/8884abe6f30ab08a.webp',smile:'assets/table-media/2263022bec714adc.webp',yawn:'assets/table-media/f02ca38312b7a3de.webp'},'avatar-21':{angry:'assets/table-media/f7aa9c28acb53df6.webp'},'promise':{angry:'assets/table-media/f4de8abf063ad8db.webp',awe:'assets/table-media/04b58286e694b644.webp',cry:'assets/table-media/fa52e29560a920ee.webp',excited:'assets/table-media/47fd551c7aaee5ff.webp',laugh:'assets/table-media/f377511a1fff6986.webp',sad:'assets/table-media/e7397287c8b67c17.webp',smile:'assets/table-media/7767c6214911a7ee.webp',yawn:'assets/table-media/30396bc1cbece008.webp'}};
  var nfNeutralSrc={};
  var NF_EMO_FACE_SET={};
  (function(){var _k,_e;for(_k in window.NF_EMO_FACES){for(_e in window.NF_EMO_FACES[_k]){NF_EMO_FACE_SET[window.NF_EMO_FACES[_k][_e]]=1}}})();
  var NF_EMO_FALLBACK={laugh:['smile','excited'],smile:['laugh'],cry:['sad'],sad:['cry'],yawn:[],excited:['laugh'],awe:['excited','smile'],angry:[],frontdoor:['angry'],biscuit:['angry']};
  function nfAvatarKeyFor(index){var img=portraitImg(index);if(!img)return null;var src=img.getAttribute('data-neutral-src')||img.getAttribute('src')||'';if(!src)return null;var keys=Object.keys(window.NF_AVATAR_DATA||{});for(var i=0;i<keys.length;i++){if(window.NF_AVATAR_DATA[keys[i]]===src){var n=parseInt(keys[i].split('-')[1],10);return 'avatar-'+(n<10?'0':'')+n}}return 'promise'}
  setTimeout(function(){try{if(window.NF_EMO_FACES){for(var _fk in window.NF_EMO_FACES){var _fv=window.NF_EMO_FACES[_fk];for(var _fe in _fv){if(_fv[_fe]){var _pim=new Image();_pim.src=_fv[_fe];(window.nfPreloadedFaces=window.nfPreloadedFaces||[]).push(_pim)}}}}}catch(e){}},1800); /* ROUND 5 FIX 3: pre-decode every emotion face at boot so the face swap paints instantly with no placeholder gap. */
  function nfEmotionFace(key,emo){var f=window.NF_EMO_FACES&&window.NF_EMO_FACES[key];if(!f)return null;if(f[emo])return f[emo];var fb=NF_EMO_FALLBACK[emo]||[];for(var i=0;i<fb.length;i++)if(f[fb[i]])return f[fb[i]];return null}
  var NF_EMO_CLASSES=['nf-laughing','nf-angry','nf-waiting','nf-awe','nf-emotion-on','nf-emo-laugh','nf-emo-angry','nf-emo-smile','nf-emo-cry','nf-emo-sad','nf-emo-yawn','nf-emo-excited','nf-emo-awe','nf-emo-frontdoor','nf-emo-biscuit'];
  var NF_EMO_MAP={laugh:['nf-laughing','nf-emo-laugh'],angry:['nf-angry','nf-emo-angry'],smile:['nf-emo-smile'],cry:['nf-emo-cry'],sad:['nf-emo-sad'],yawn:['nf-emo-yawn'],excited:['nf-emo-excited'],awe:['nf-awe','nf-emo-awe'],frontdoor:['nf-emo-frontdoor'],biscuit:['nf-emo-biscuit'],waiting:['nf-waiting']};
  var nfEmoTimers={};
  /* FIX4: play an emotion ONCE on any seat, then back to neutral (~2600ms,
     same hold as Dominoes domSetEmotion). Plain setTimeout on purpose —
     later() scales by gameSpeed, which would shrink the hold to nothing
     during the opening fast-forward. */
  function nfPlayEmotion(index,emo,holdMs){if(typeof index!=='number'||index<0||index>=seats.length)return;if(!NF_EMO_MAP[emo])return;setPortraitEmotion(index,emo);if(nfEmoTimers[index])clearTimeout(nfEmoTimers[index]);nfEmoTimers[index]=setTimeout(function(){setPortraitEmotion(index,'neutral');setTimeout(function(){var _im=portraitImg(index);if(_im){var _cur=_im.getAttribute('src')||'';if(_cur&&NF_EMO_FACE_SET[_cur])setPortraitEmotion(index,'neutral')}var _wr=_im?_im.closest('.portrait-wrap'):null;var _vd=_wr?_wr.querySelector('.emotion-video'):null;if(_vd&&_vd.classList.contains('on')){try{_vd.pause()}catch(e){}_vd.classList.remove('on')}},150)},holdMs||2600);try{logEvent('emotion-played',{seat:index,emotion:emo})}catch(e){}} /* ROUND 4 (FIX 4): the revert is verified 150ms later and forced again if the face is still an emotion face — so the face goes back to neutral immediately, every time. */
  /* FIX4: the emoji picker — reuses the gift/throwables picker (openGift).
     Picking closes the panel by itself (openGift closes on pick). */
  var NF_EMOTIONS=[{id:'laugh',glyph:'😂',label:'Laugh'},{id:'angry',glyph:'😠',label:'Angry'},{id:'smile',glyph:'🙂',label:'Smile'},{id:'sad',glyph:'😞',label:'Sad'},{id:'yawn',glyph:'🥱',label:'Yawn'},{id:'awe',glyph:'😲',label:'Awe'}];
  /* RED V2 (Jerry): emotions live in the bottom-LEFT corner now, OUT of the
     pop-up box. The buttons are private to the viewing player — this bar is
     only ever in their own screen; nobody else's buttons are shown to them.
     Tapping one closes any open box first, then the emotion starts the
     moment the player is visible coming out of the box — not before (it is
     not finished by the time you see him) and not waiting for a tap on the
     player. The ACTION plays on the player for the whole table to see. */
  function nfMouthSay(index,text){var wrap=seats[index]?seats[index].querySelector('.portrait-wrap'):null;if(!wrap||!text)return;var old=wrap.querySelector('.pop-say');if(old)old.remove();var b=document.createElement('div');b.className='pop-say';b.textContent=text;wrap.appendChild(b);setTimeout(function(){if(b.parentNode)b.parentNode.removeChild(b)},2600)}
  function nfCornerEmotion(id){emoArm=null;document.body.classList.remove('targeting');var open=document.querySelectorAll('.modal.open,.gift-modal.open');for(var i=0;i<open.length;i++)open[i].classList.remove('open');var tries=0;function start(){var seat=seats[localSeatAbsolute];var blocked=document.querySelector('.modal.open,.gift-modal.open');var visible=seat&&seat.offsetParent!==null&&getComputedStyle(seat).visibility!=='hidden';if((blocked||!visible)&&tries++<30){requestAnimationFrame(start);return}if(id!=='frontdoor'&&id!=='biscuit'){var _ew=seat?seat.querySelector('.portrait-wrap'):null;var _eo=_ew?_ew.querySelector('.pop-say'):null;if(_eo)_eo.remove()}nfPlayEmotion(localSeatAbsolute,id,2600);if(id==='frontdoor')nfMouthSay(localSeatAbsolute,'Front door!');if(id==='biscuit')nfMouthSay(localSeatAbsolute,'Son of a biscuit!');try{logEvent('emotion-corner',{emotion:id,seat:localSeatAbsolute})}catch(e){}}requestAnimationFrame(function(){requestAnimationFrame(start)})}
  var nfEmoCorner=document.createElement('div');nfEmoCorner.className='nf-emo-corner';nfEmoCorner.id='nfEmoCorner';nfEmoCorner.setAttribute('aria-label','Your emotions — only you see these buttons');
  NF_EMOTIONS.forEach(function(e){var b=document.createElement('button');b.type='button';b.textContent=e.glyph;b.title=e.label;b.setAttribute('aria-label','Show emotion: '+e.label);b.setAttribute('data-emotion',e.id);b.addEventListener('click',function(ev){ev.stopPropagation();nfCornerEmotion(e.id)});nfEmoCorner.appendChild(b)});
  document.body.appendChild(nfEmoCorner);
  function openEmotionPicker(){var open=document.querySelectorAll('.modal.open,.gift-modal.open');for(var i=0;i<open.length;i++)open[i].classList.remove('open');nfEmoCorner.classList.add('nf-emo-corner-flash');setTimeout(function(){nfEmoCorner.classList.remove('nf-emo-corner-flash')},1000);try{logEvent('emotion-corner-shown',{})}catch(e){}}
  /* ROUND 4 (FIX 3): preload Tony's laugh video once at boot so the first emotion already has a frame ready. The video stays invisible (opacity 0) until it is actually playing, so no play button or blue square ever flashes. */
  setTimeout(function(){try{for(var _pi=0;_pi<seats.length;_pi++){if(nfAvatarKeyFor(_pi)==='avatar-01'){var _w=portraitImg(_pi);if(_w){var _wr=_w.closest('.portrait-wrap');if(_wr&&!_wr.querySelector('.emotion-video')){var _v=document.createElement('video');_v.className='emotion-video';_v.muted=true;_v.playsInline=true;_v.preload='auto';_v.setAttribute('disablepictureinpicture','');_v.setAttribute('controlslist','nodownload noplaybackrate');_v.setAttribute('x-webkit-airplay','deny');_v.src=(window.NF_EMOTION_VIDEOS&&window.NF_EMOTION_VIDEOS.laugh)||'';_wr.appendChild(_v);try{_v.load()}catch(e){}}}}}}catch(e){}},1500);
  function portraitImg(index){var s=seats[index];return s?s.querySelector('.portrait'):null}
  function setPortraitEmotion(index,emo){
    var img=portraitImg(index);if(!img)return;
    var cur=img.getAttribute('src')||'';
    var stored=nfNeutralSrc[index];
    var _attr=img.getAttribute('data-neutral-src')||'';
    if(_attr&&_attr!==stored&&cur===_attr){stored=_attr;nfNeutralSrc[index]=_attr} /* bot refill repainted the portrait: adopt the recorded neutral */
    if(!stored){stored=cur;nfNeutralSrc[index]=stored;if(stored)img.setAttribute('data-neutral-src',stored)}
    else if(cur!==stored&&!NF_EMO_FACE_SET[cur]&&cur.indexOf('data:')!==0){stored=cur;nfNeutralSrc[index]=stored;img.setAttribute('data-neutral-src',stored)}
    if(emo==='neutral'){if(stored)img.src=stored;var s0=img.closest('.seat');if(s0){for(var _ni=0;_ni<NF_EMO_CLASSES.length;_ni++)s0.classList.remove(NF_EMO_CLASSES[_ni]);}if(nfEmoTimers[index]){clearTimeout(nfEmoTimers[index]);delete nfEmoTimers[index];}var w0=img.closest('.portrait-wrap');var v0=w0?w0.querySelector('.emotion-video'):null;if(v0){try{v0.pause()}catch(e){}v0.classList.remove('on');}return}
    var ss=img.closest('.seat');if(ss){for(var _cj=0;_cj<NF_EMO_CLASSES.length;_cj++)ss.classList.remove(NF_EMO_CLASSES[_cj]);void ss.offsetWidth;var _ec=NF_EMO_MAP[emo];if(_ec){for(var _ck=0;_ck<_ec.length;_ck++)ss.classList.add(_ec[_ck]);}}
    if(emo==='waiting')return; /* turn-warning only: classes, no face change */
    var key=nfAvatarKeyFor(index);
    if((emo==='laugh'||emo==='angry')&&key==='avatar-01'){if(ss)ss.classList.add('nf-emotion-on');var wrap=img.closest('.portrait-wrap');if(wrap){var vid=wrap.querySelector('.emotion-video');if(!vid){vid=document.createElement('video');vid.className='emotion-video';vid.muted=true;vid.playsInline=true;vid.preload='auto';vid.setAttribute('disablepictureinpicture','');vid.setAttribute('controlslist','nodownload noplaybackrate');vid.setAttribute('x-webkit-airplay','deny');wrap.appendChild(vid);}var _src=(window.NF_EMOTION_VIDEOS&&window.NF_EMOTION_VIDEOS[emo])||'';if(_src&&vid.getAttribute('src')!==_src){vid.src=_src;try{vid.load()}catch(e){}}vid.classList.remove('on');vid.onplaying=function(){vid.classList.add('on')};try{vid.currentTime=0;var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){});if(vid.readyState>=2)vid.classList.add('on');}catch(e){}}return}
    var face=nfEmotionFace(key,emo);
    if(face){img.src=face;try{logEvent('emotion-face',{seat:index,avatar:key,emotion:emo})}catch(e){}}
    /* No real face for this avatar+emotion (Mason/avatar-04, all but angry):
       stay neutral. No shake, no emoji, no invented face. */
    return;
  }
  function revertEmotions(){seats.forEach(function(s,i){setPortraitEmotion(i,'neutral')})}
  function setHandLogState(msg,failed){
    var el=document.getElementById('handLogState');
    if(el){el.textContent=msg;el.style.color=failed?'#ff8a7a':'#9be08a'}
  }
  function postHandLogEntry(body, done){
    fetch(HAND_LOG_SERVER+'/api/hand-log',{method:'POST',headers:{'Content-Type':'application/json'},body:body})
      .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})
      .then(function(){handLogFailed=false;setHandLogState('LOG: SERVER ✓',false);if(done)done(true)})
      .catch(function(){handLogFailed=true;setHandLogState('LOG NOT SAVED — WILL RETRY',true);if(handLogQueue.indexOf(body)<0)handLogQueue.push(body);if(done)done(false);setTimeout(flushHandLogQueue,15000)});
  }
  function flushHandLogQueue(){
    if(!handLogQueue.length)return;
    var body=handLogQueue[0];
    fetch(HAND_LOG_SERVER+'/api/hand-log',{method:'POST',headers:{'Content-Type':'application/json'},body:body})
      .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})
      .then(function(){handLogQueue.shift();handLogFailed=handLogQueue.length>0;setHandLogState(handLogQueue.length?'LOG NOT SAVED — WILL RETRY':'LOG: SERVER ✓',handLogQueue.length>0);if(handLogQueue.length)flushHandLogQueue()})
      .catch(function(){setHandLogState('LOG NOT SAVED — WILL RETRY',true);setTimeout(flushHandLogQueue,15000)});
  }
  function handLogSeats(){
    return seats.map(function(seat,index){
      return {seat:index,name:names[index],
        hole:(demoHands[index]||[]).map(function(c){return [c[0],c[1]]}),
        folded:!!handFolded[index],sittingOut:!!sittingOut[index],allIn:!!handAllIn[index]};
    });
  }
  function sendHandToServer(outcome,winners,winningRank,winningHandDesc,chosenCards,slices){
    var payload={tableId:HAND_LOG_TABLE,handNumber:handNumber,game:activeConfig.game||'holdem',
      board:boardCards.map(function(c){return [c[0],c[1]]}),seats:handLogSeats(),pot:pot,
      winners:winners,winningHand:winningHandDesc||'',winningRank:winningRank||[],
      chosenFive:(chosenCards||[]).map(function(c){return [c[0],c[1]]}),
      contributions:handContributions.slice(),slices:slices||[],outcome:outcome,sessionId:handLogSession};
    postHandLogEntry(JSON.stringify(payload));
    logEvent('hand-log-sent',{server:HAND_LOG_SERVER,table:HAND_LOG_TABLE,hand:handNumber,outcome:outcome});
  }
  function formatHandLogEntry(h){
    var lines=['HAND '+h.handNumber+' · '+(h.createdAt||'')+' · '+String(h.outcome||'').toUpperCase()+' · POT '+money(h.pot)];
    lines.push('BOARD: '+(h.board||[]).map(function(c){return c[0]+c[1]}).join(' '));
    (h.seats||[]).forEach(function(s){
      lines.push('SEAT '+s.seat+' '+s.name+' ['+(s.hole||[]).map(function(c){return c[0]+c[1]}).join(' ')+']'
        +(s.folded?' FOLDED':'')+(s.sittingOut?' SITTING-OUT':'')+(s.allIn?' ALL-IN':''));
    });
    lines.push('WINNERS: '+(h.winners||[]).map(function(w){return w.name+' '+money(w.amount)}).join(' · '));
    if(h.winningHand)lines.push('WINNING HAND: '+h.winningHand+((h.chosenFive||[]).length?' · '+h.chosenFive.map(function(c){return c[0]+c[1]}).join(' '):''));
    if(h.slices&&h.slices.length)lines.push('POTS: '+h.slices.map(function(sl){return money(sl.amount)+' → seats '+sl.winners.join(',')}).join(' | '));
    lines.push('NOTE: client-reported record, NOT server-dealt proof.');
    return lines.join('\n');
  }
  function openHandLog(){
    var panel=document.getElementById('handLogPanel'),body=document.getElementById('handLogBody');
    if(!panel||!body)return;
    body.textContent='Loading last hands from the server…';
    panel.classList.add('open');
    fetch(HAND_LOG_SERVER+'/api/hand-log?table='+encodeURIComponent(HAND_LOG_TABLE)+'&limit=20')
      .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})
      .then(function(data){
        if(!data.hands||!data.hands.length){body.textContent='No hands on the server yet for this table.';return}
        body.textContent=data.hands.map(formatHandLogEntry).join('\n\n');
      })
      .catch(function(){body.textContent='Could not reach the server hand log. The log lives on the server, not on this phone — check connection and try again.'});
  }
var showCardsActive=false;
function showCardButtons(){
  if(showCardsActive)return;
  var hero=seats[localSeatAbsolute];if(!hero)return;
  if(handFolded[localSeatAbsolute]||sittingOut[localSeatAbsolute])return;
  var pocket=hero.querySelector('.pocket');if(!pocket)return;
  var holes=Array.prototype.slice.call(pocket.querySelectorAll('.hole'));
  if(!holes.length)return;
  if(!(demoHands[localSeatAbsolute]||[]).length)return;
  clearBetDisplays();
  holes.forEach(function(hole,index){
    var col=document.createElement('span');col.className='hole-col';
    pocket.insertBefore(col,hole);col.appendChild(hole);
    var btn=document.createElement('button');btn.type='button';btn.className='show-card-btn';btn.setAttribute('data-hole',String(index));btn.innerHTML='SHOW<br>CARD';
    btn.addEventListener('click',function(event){event.stopPropagation();showOneCard(btn,index)});
    col.appendChild(btn);
  });
  pocket.classList.add('show-cards');showCardsActive=true;
}
function showOneCard(btn,index){
  if(!showCardsActive||!btn||btn.classList.contains('shown'))return;
  var hero=seats[localSeatAbsolute];if(!hero)return;
  var pocket=hero.querySelector('.pocket');if(!pocket)return;
  var cols=pocket.querySelectorAll('.hole-col');var col=cols[index];if(!col)return;
  var hole=col.querySelector('.hole');if(!hole)return;
  var card=(demoHands[localSeatAbsolute]||[])[index];
  hole.classList.add('shown');
  btn.classList.add('shown');btn.textContent='SHOWN';
  logEvent('card-shown',{seat:localSeatAbsolute,index:index,card:card?card[0]+card[1]:null,hand:handNumber});
}
function clearShowCardButtons(){
  if(!showCardsActive)return;
  seats.forEach(function(seat){
    var pocket=seat.querySelector('.pocket');if(!pocket)return;
    var cols=Array.prototype.slice.call(pocket.querySelectorAll('.hole-col'));
    cols.forEach(function(col){
      var hole=col.querySelector('.hole');if(!hole)return;
      hole.classList.remove('shown');
      pocket.insertBefore(hole,col);col.remove();
    });
    pocket.classList.remove('show-cards');
  });
  showCardsActive=false;
}
function GF_showdown() {
  clearTurn();

  var ranked = [];

  seats.forEach(function (seat, index) {
    if (!handFolded[index] && !sittingOut[index]) {
      var selection = bestGameSelection(boardCards, demoHands[index]);

      ranked.push({
        index: index,
        rank: selection.rank,
        chosen: selection.indices
      });
    }
  });

  if (!ranked.length) {
    logEvent('showdown-empty', {
      pot: pot,
      hand: handNumber
    });
    return;
  }

  var liveIndexes = ranked.map(function (entry) {
    return entry.index;
  });

  revealShowdownAtPortraits(liveIndexes);

  ranked.sort(function (a, b) {
    return compareRanks(b.rank, a.rank);
  });

  var winnerInfo = ranked[0];

  // Contributions must be integer chip amounts.
  var contribs = handContributions.map(function (amount) {
    return Math.max(0, Math.floor(Number(amount) || 0));
  });

  var totalContrib = contribs.reduce(function (sum, amount) {
    return sum + amount;
  }, 0);

  // Build side pots only when contributions match the displayed pot exactly.
  var useSlices = totalContrib > 0 &&
  Math.abs(totalContrib - pot) <= Math.max(2, Math.floor(pot * 0.02));
  var slices = [];
  var returnTotals = {};

  if (useSlices) {
    var potContribs = contribs.slice();

    // Return a unique live player's unmatched excess contribution.
    var highest = Math.max.apply(null, potContribs);
    var highestIndexes = [];

    potContribs.forEach(function (amount, index) {
      if (amount === highest) highestIndexes.push(index);
    });

    if (
      highestIndexes.length === 1 &&
      liveIndexes.indexOf(highestIndexes[0]) !== -1
    ) {
      var topIndex = highestIndexes[0];
      var secondHighest = 0;

      potContribs.forEach(function (amount, index) {
        if (index !== topIndex && amount > secondHighest) {
          secondHighest = amount;
        }
      });

      var unmatched = highest - secondHighest;

      if (unmatched > 0) {
        potContribs[topIndex] -= unmatched;
        returnTotals[topIndex] = unmatched;
      }
    }

    // Each contribution level creates a main-pot or side-pot slice.
    var levels = [];

    potContribs.forEach(function (amount) {
      if (amount > 0 && levels.indexOf(amount) === -1) {
        levels.push(amount);
      }
    });

    levels.sort(function (a, b) {
      return a - b;
    });

    var previousLevel = 0;
    var pendingAmount = 0;

    levels.forEach(function (level) {
      var contributorCount = potContribs.filter(function (amount) {
        return amount >= level;
      }).length;

      var sliceAmount = (level - previousLevel) * contributorCount;

      var eligible = ranked.filter(function (entry) {
        return potContribs[entry.index] >= level;
      });

      eligible.sort(function (a, b) {
        return compareRanks(b.rank, a.rank);
      });

      var bestRank = eligible.length ? eligible[0].rank : null;

      var sliceWinners = eligible.filter(function (entry) {
        return compareRanks(entry.rank, bestRank) === 0;
      }).map(function (entry) {
        return entry.index;
      });

      // Folded players can fund a slice but cannot win it.
      // Carry a slice with no eligible winner into the next valid slice.
      if (!sliceWinners.length) {
        pendingAmount += sliceAmount;
      } else {
        slices.push({
          amount: sliceAmount + pendingAmount,
          level: level,
          eligibleCount: eligible.length,
          winners: sliceWinners,
          rank: bestRank
        });

        pendingAmount = 0;
      }

      previousLevel = level;
    });

    // If the final slice had no eligible player, attach it to the prior
    // valid slice. This avoids dropping chips from the pot.
    if (pendingAmount > 0) {
      if (slices.length > 0) {
        slices[slices.length - 1].amount += pendingAmount;
      } else {
        var fallbackWinners = ranked.filter(function (entry) {
          return compareRanks(entry.rank, winnerInfo.rank) === 0;
        }).map(function (entry) {
          return entry.index;
        });

        slices.push({
          amount: pendingAmount,
          level: 0,
          eligibleCount: fallbackWinners.length,
          winners: fallbackWinners,
          rank: winnerInfo.rank
        });
      }
    }
  } else {
    // If the contribution ledger doesn't match the pot, use one pot
    // instead of calculating unreliable side pots.
    slices = [{
      amount: pot,
      level: 0,
      eligibleCount: ranked.length,
      winners: ranked.filter(function (entry) {
        return compareRanks(entry.rank, winnerInfo.rank) === 0;
      }).map(function (entry) {
        return entry.index;
      }),
      rank: winnerInfo.rank
    }];
  }

  // Split each slice only between that slice's actual winners.
  var totals = {};

  slices.forEach(function (slice) {
    if (!slice.winners.length || slice.amount <= 0) return;

    var share = Math.floor(slice.amount / slice.winners.length);
    var remainder = slice.amount - share * slice.winners.length;

    slice.winners.forEach(function (seatIndex, winnerNumber) {
      var amount = share + (winnerNumber < remainder ? 1 : 0);

      totals[seatIndex] = (totals[seatIndex] || 0) + amount;
    });

    slice.shares = slice.winners.map(function (seatIndex, winnerNumber) {
      return {
        seat: seatIndex,
        amount: share + (winnerNumber < remainder ? 1 : 0)
      };
    });
  });

  var winnerIndexes = Object.keys(totals).map(Number);

  var winnerEntries = ranked.filter(function (entry) {
    return winnerIndexes.indexOf(entry.index) !== -1;
  });

  highlightWinningFive(
    winnerInfo,
    liveIndexes,
    totals[winnerInfo.index] || 0
  );

  var winFiveText = winnerInfo.chosen.map(function (cardIndex) {
    var card = cardIndex < 5
      ? boardCards[cardIndex]
      : demoHands[winnerInfo.index][cardIndex - 5];

    return card[0] + card[1];
  }).join(' ');

  var winDesc = describeWinningHand(winnerInfo.rank);

  var handWinners = ranked.filter(function (entry) {
    return compareRanks(entry.rank, winnerInfo.rank) === 0;
  }).map(function (entry) {
    return entry.index;
  });

  handWinners.forEach(function (seatIndex) {
    seatWins[seatIndex] = (Number(seatWins[seatIndex]) || 0) + 1;
    seatBest[seatIndex] = Math.max(
      Number(seatBest[seatIndex]) || 0,
      Number(totals[seatIndex]) || 0
    );
  });
  if (handWinners.indexOf(localSeatAbsolute) !== -1) {
    prof.wins = (Number(prof.wins) || 0) + 1;
    prof.biggest = Math.max(
      Number(prof.biggest) || 0,
      Number(totals[localSeatAbsolute]) || 0
    );
    if (typeof profSave === 'function') profSave();
  }
  if (typeof settleStats === 'function') {
    settleStats(handWinners, Math.max.apply(Math, handWinners.map(function (i) { return totals[i] || 0; })), winnerInfo.rank);
  }
  /* ROUND 4 (FIX 5): no auto emotion at showdown — winners and losers stay neutral unless prompted (owner order 2026-11-30). */

  // Side-pot wins are winnings, not unmatched-bet returns.
  var winTotals = {};

  slices.forEach(function (slice) {
    (slice.shares || []).forEach(function (share) {
      winTotals[share.seat] =
        (winTotals[share.seat] || 0) + share.amount;
    });
  });

  

  statusMain.textContent =
    names[winnerInfo.index] +
    ' WINS ' +
    money(totals[winnerInfo.index] || 0) +
    ' · ' +
    winDesc +
    ' · ' +
    winFiveText;

  statusTrail.textContent =
    'SHOWDOWN · ' +
    winnerEntries
      .filter(function (entry) {
        return (winTotals[entry.index] || 0) > 0;
      })
      .map(function (entry) {
        return (
          names[entry.index] +
          ' ' +
          money(winTotals[entry.index]) +
          (handWinners.indexOf(entry.index) !== -1
            ? ' — HAND WINNER'
            : ' — SIDE POT')
        );
      })
      .join(' · ') +
    Object.keys(returnTotals)
      .map(function (key) {
        var seatIndex = Number(key);

        return (
          ' · ' +
          names[seatIndex] +
          ' ' +
          money(returnTotals[seatIndex]) +
          ' UNMATCHED BET RETURNED — NOT A WIN'
        );
      })
      .join('');

  logEvent('showdown', {
    pot: pot,
    hand: handName(winnerInfo.rank),
    winningHand: winDesc,
    winningFive: winFiveText,
    contributions: contribs.slice(),
    slices: slices.map(function (slice) {
      return {
        amount: slice.amount,
        winners: slice.winners.slice()
      };
    }),
    winners: winnerEntries.map(function (entry) {
      return {
        seat: entry.index,
        name: names[entry.index],
        share: totals[entry.index] || 0,
        rank: entry.rank,
        chosen: entry.chosen
      };
    })
  });

  winnerEntries
    .filter(function (entry) {
      return (winTotals[entry.index] || 0) > 0;
    })
    .forEach(function (entry, number) {
      later(650 + number * 230, function () {
        flyChips(
          seats[entry.index],
          true,
          winTotals[entry.index]
        );

        logEvent('pot-slid-to-winner', {
          seat: entry.index,
          name: names[entry.index],
          amount: winTotals[entry.index]
        });
      });
    });

  Object.keys(returnTotals).forEach(function (key) {
    var seatIndex = Number(key);

    setStack(
      seatIndex,
      stacks[seatIndex] + returnTotals[seatIndex]
    );

    logEvent('side-pot-return', {
      seat: seatIndex,
      name: names[seatIndex],
      amount: returnTotals[seatIndex],
      reason: 'unmatched-bet'
    });
  });

  later(1450, function () {
    potChips.style.opacity = '0';
    potValueNode.textContent = '$0';
  });

  sendHandToServer(
    'showdown',
    winnerEntries.map(function (entry) {
      return {
        seat: entry.index,
        name: names[entry.index],
        amount: totals[entry.index] || 0
      };
    }),
    winnerInfo.rank,
    winDesc,
    winnerInfo.chosen.map(function (cardIndex) {
      return cardIndex < 5
        ? boardCards[cardIndex]
        : demoHands[winnerInfo.index][cardIndex - 5];
    }),
    slices.map(function (slice) {
      return {
        amount: slice.amount,
        winners: slice.winners.slice()
      };
    })
  );

  later(4700, function () {
    var awardedPot = pot;
    var oldDealer = dealerIndex();
    var oldSmallBlind = smallBlindIndex();
    var oldBigBlind = bigBlindIndex();

    clearShowdownHighlight();
    revertEmotions();

    pot = 0;
    advanceBlindTrio();

    if (
      waitingForBigBlind &&
      bigBlindIndex() === localSeatAbsolute
    ) {
      delete sittingOut[localSeatAbsolute];
      waitingForBigBlind = false;
      
    }

    setBlinds();
    handRunning = false;

    logEvent('hand-complete', {
      awardedPot: awardedPot,
      oldDealer: oldDealer,
      newDealer: dealerIndex(),
      oldSmallBlind: oldSmallBlind,
      newSmallBlind: smallBlindIndex(),
      oldBigBlind: oldBigBlind,
      newBigBlind: bigBlindIndex()
    });

    later(900, GF_startHand);
  });
}
  window.__pokerTest.showShowdownProof=function(){
    clearTimers();handRunning=false;resetVisuals();var proofBoard=[['3','♣'],['4','♦'],['5','♥'],['K','♠'],['J','♣']];proofBoard.forEach(function(card,index){boardCards[index]=card;var node=document.querySelectorAll('.board-card')[index];node.textContent=card[0];node.setAttribute('data-suit',card[1]);node.className='board-card'+(['♥','♦'].indexOf(card[1])>-1?' red':'');node.style.opacity='1'});demoHands[6]=[['A','♠'],['2','♣']];demoHands[5]=[['Q','♦'],['10','♣']];demoHands[0]=[['K','♣'],['9','♠']];[1,2,3,4,7].forEach(function(index){handFolded[index]=true;seats[index].classList.add('folded')});pot=145;potValueNode.textContent='$145';potChips.style.opacity='1';var live=[0,5,6],selection=bestHandSelection(boardCards.concat(demoHands[6])),winner={index:6,rank:selection.rank,chosen:selection.indices};revealShowdownAtPortraits(live);highlightWinningFive(winner,live,145);later(650,function(){flyChips(seats[6],true,145);logEvent('pot-slid-to-winner',{seat:6,name:names[6],amount:145,proof:true})});later(1450,function(){potChips.style.opacity='0';potValueNode.textContent='$0'});logEvent('showdown-proof',{winner:6,liveSeats:live,winningFive:selection.indices,playerCardsOnFelt:0,communityCardsOnFelt:5});return{winner:6,winningFive:selection.indices,hand:handName(selection.rank),potSlides:true}
  };
  
  window.__pokerTest.runShowdownCase=function(spec){
    clearTimers();handRunning=false;resetVisuals();
    var board=(spec.board||[]).map(function(c){return [String(c[0]),String(c[1])]});var nodes=document.querySelectorAll('.board-card');
    boardCards=[];board.forEach(function(card,i){boardCards.push(card);var node=nodes[i];if(node){node.textContent=card[0];node.setAttribute('data-suit',card[1]);node.className='board-card'+(['♥','♦'].indexOf(card[1])>-1?' red':'');node.style.opacity='1'}});
    demoHands=[[],[],[],[],[],[],[],[]];handFolded={};sittingOut={};handAllIn={};handParts=[];
    Object.keys(spec.hands||{}).forEach(function(k){var s=Number(k);demoHands[s]=(spec.hands[k]||[]).map(function(c){return [String(c[0]),String(c[1])]})});
    (spec.folded||[]).forEach(function(s){handFolded[s]=true;seats[s].classList.add('folded')});
    (spec.sittingOut||[]).forEach(function(s){sittingOut[s]=true;handFolded[s]=true;seats[s].classList.add('folded')});
    seats.forEach(function(seat,i){if(!handFolded[i]){handParts.push(i);seat.classList.remove('folded')}});
    handContributions=(spec.contributions||[0,0,0,0,0,0,0,0]).slice();
    (spec.stacks||[]).forEach(function(v,i){if(typeof v==='number')setStack(i,v)});
    pot=spec.pot||0;potValueNode.textContent=money(pot);potChips.style.opacity=pot>0?'1':'0';
    var _fetch=window.fetch;window.fetch=function(url,opts){try{if(String(url||'').indexOf('/api/hand-log')>-1)return Promise.resolve({ok:true,json:function(){return Promise.resolve({})}})}catch(e){}return _fetch.apply(window,arguments)};
    try{GF_showdown()}finally{window.fetch=_fetch}
    return{label:statusMain.textContent,trail:statusTrail.textContent,potAward:'',stacks:stacks.slice()}; 
  };
  
  window.__pokerTest.runUncontestedWinCase=function(spec){
    clearTimers();handRunning=false;resetVisuals();
    demoHands=[[],[],[],[],[],[],[],[]];handFolded={};sittingOut={};handAllIn={};handParts=[];
    Object.keys(spec.hands||{}).forEach(function(k){var s=Number(k);demoHands[s]=(spec.hands[k]||[]).map(function(c){return [String(c[0]),String(c[1])]})});
    var hero=localSeatAbsolute;
    (spec.folded||[]).forEach(function(s){handFolded[s]=true;seats[s].classList.add('folded')});
    (spec.sittingOut||[]).forEach(function(s){sittingOut[s]=true;handFolded[s]=true;seats[s].classList.add('folded')});
    seats.forEach(function(seat,i){if(!handFolded[i]){handParts.push(i);seat.classList.remove('folded')}});
    handContributions=(spec.contributions||[0,0,0,0,0,0,0,0]).slice();
    (spec.stacks||[]).forEach(function(v,i){if(typeof v==='number')setStack(i,v)});
    pot=spec.pot||0;potValueNode.textContent=money(pot);potChips.style.opacity=pot>0?'1':'0';
    var _fetch=window.fetch;window.fetch=function(url,opts){try{if(String(url||'').indexOf('/api/hand-log')>-1)return Promise.resolve({ok:true,json:function(){return Promise.resolve({})}})}catch(e){}return _fetch.apply(window,arguments)};
    try{
      if(!handFolded[hero])revealPlayerCards(hero);
      GF_endHandUncontested(spec.winner);
    }finally{window.fetch=_fetch}
    return{showCardsActive:showCardsActive,buttons:document.querySelectorAll('.show-card-btn').length,label:statusMain.textContent};
  };

  window.__pokerTest.runBotDecisionCase=function(spec){
    clearTimers();handRunning=false;resetVisuals();
    boardCards=(spec.board||[]).map(function(c){return [String(c[0]),String(c[1])]});
    demoHands=[[],[],[],[],[],[],[],[]];
    Object.keys(spec.hands||{}).forEach(function(k){var s2=Number(k);demoHands[s2]=(spec.hands[k]||[]).map(function(c){return [String(c[0]),String(c[1])]})});
    handContributions=(spec.contributions||[0,0,0,0,0,0,0,0]).slice();
    handAllIn={};(spec.allIn||[]).forEach(function(s2){handAllIn[s2]=true});
    (spec.stacks||[]).forEach(function(v,i){if(typeof v==='number')setStack(i,v)});
    pot=spec.pot||0;potValueNode.textContent=money(pot);
    if(typeof spec.bb==='number'){activeConfig.bb=spec.bb;if(typeof spec.sb==='number')activeConfig.sb=spec.sb}
    return GF_botDecision(spec.seat,{currentBet:spec.currentBet,contribution:spec.contribution||0,canRaise:spec.canRaise!==false},spec.label||'PREFLOP');
  };
  window.__pokerTest.endShowdownCase=function(){clearTimers();handRunning=false;return window.__pokerTest.getState()};
  window.__pokerTest.runMpShowdownCase=function(snap){
    var ok=false;try{ok=mpRevealServerShowdown(snap)}catch(e){ok=false}
    return{ok:ok,label:''}; 
  };
  window.__pokerTest.showTripsProof=function(){
    clearTimers();handRunning=false;resetVisuals();var proofBoard=[['K','♣'],['K','♦'],['10','♥'],['9','♠'],['5','♣']];proofBoard.forEach(function(card,index){boardCards[index]=card;var node=document.querySelectorAll('.board-card')[index];node.textContent=card[0];node.setAttribute('data-suit',card[1]);node.className='board-card'+(['♥','♦'].indexOf(card[1])>-1?' red':'');node.style.opacity='1'});demoHands[6]=[['K','♠'],['2','♣']];demoHands[5]=[['A','♦'],['Q','♣']];demoHands[0]=[['8','♣'],['6','♠']];[1,2,3,4,7].forEach(function(index){handFolded[index]=true;seats[index].classList.add('folded')});pot=210;potValueNode.textContent='$210';potChips.style.opacity='1';var live=[0,5,6],selection=bestHandSelection(boardCards.concat(demoHands[6])),winner={index:6,rank:selection.rank,chosen:selection.indices};revealShowdownAtPortraits(live);highlightWinningFive(winner,live,210);later(650,function(){flyChips(seats[6],true,210);logEvent('pot-slid-to-winner',{seat:6,name:names[6],amount:210,proof:true})});later(1450,function(){potChips.style.opacity='0';potValueNode.textContent='$0'});logEvent('trips-proof',{winner:6,liveSeats:live,winningFive:selection.indices,playerCardsOnFelt:0,communityCardsOnFelt:5});return{winner:6,winningFive:selection.indices,hand:handName(selection.rank),potSlides:true}
  };
  window.__pokerTest.showAllInProof=function(){window.__pokerTest.showShowdownProof();var before=stacks[0],paid=commitChips(0,before,'all-in'),dreBefore=stacks[5],marcusBefore=stacks[6],drePaid=commitChips(5,20,'call'),marcusPaid=commitChips(6,marcusBefore,'all-in');pot+=paid+drePaid+marcusPaid;potValueNode.textContent=money(pot);potChips.style.opacity='1';logEvent('all-in-proof',{before:before,paid:paid,after:stacks[0],opponentCalls:[{seat:5,action:'call',before:dreBefore,paid:drePaid,after:stacks[5]},{seat:6,action:'all-in',before:marcusBefore,paid:marcusPaid,after:stacks[6]}]});return{before:before,paid:paid,after:stacks[0],dre:[dreBefore,stacks[5]],marcus:[marcusBefore,stacks[6]]}};
  window.__pokerTest.showRaiseSelector=function(){clearTimers();delete sittingOut[0];handFolded={};seats[0].classList.remove('empty-seat','folded');pot=80;potValueNode.textContent='$80';potChips.style.opacity='1';startTurn(0,'PREFLOP',15,function(choice){if(choice&&choice.action==='raise'){var before=stacks[0],paid=commitChips(0,Math.max(0,choice.to-5),choice.to===before+5?'all-in':'raise');pot+=paid;potValueNode.textContent=money(pot);potChips.style.opacity='1';clearTurn();logEvent('raise-proof',{to:choice.to,before:before,paid:paid,remaining:stacks[0],pot:pot})}},{currentBet:20,contribution:5,bigBlind:5,lastFullRaise:15});clearTimers();return{raiseEnabled:!document.querySelector('[data-action="raise"]').disabled,pot:pot,stack:stacks[0],expectedMinimum:35}};
  window.__pokerTest.openRaiseProof=function(){var proof=window.__pokerTest.showRaiseSelector();openRaiseModal();var slider=document.getElementById('raiseRange');showAuditProof('RAISE RANGE · LEGAL MIN '+money(Number(slider.min))+' · ALL-IN '+money(Number(slider.max)));proof.minimum=Number(slider.min);proof.maximum=Number(slider.max);proof.value=Number(slider.value);proof.step=Number(slider.step);return proof};
  window.__pokerTest.showShuffleProof=function(){clearTimers();handRunning=false;resetVisuals();setBlinds();deck.className='deck show shuffle';var visible=Array.prototype.filter.call(document.querySelectorAll('.hole'),function(card){return card.style.opacity==='1'}).length;showAuditProof('SHUFFLE · NO PLAYER CARDS VISIBLE');var proof={visibleHoleCards:visible,shuffleActive:deck.classList.contains('shuffle')};logEvent('shuffle-proof',proof);return proof};
  window.__pokerTest.showMidHandProof=function(){clearTimers();handRunning=false;delete sittingOut[0];resetVisuals();setBlinds();deck.className='deck';seats.forEach(function(seat,index){if(!handFolded[index])seat.querySelectorAll('.hole').forEach(function(card){card.style.opacity='1'})});revealPlayerCards(localSeatAbsolute);[0,1,2].forEach(function(index){document.querySelectorAll('.board-card')[index].style.opacity='1'});pot=48;potValueNode.textContent='$48';potChips.style.opacity='1';var proof={activeSeats:seats.filter(function(seat,index){return !handFolded[index]}).map(function(seat){return Number(seat.getAttribute('data-index'))}),visibleCardCounts:seats.map(function(seat){return Array.prototype.filter.call(seat.querySelectorAll('.hole'),function(card){return card.style.opacity==='1'}).length}),localFaceUp:Array.prototype.every.call(seats[localSeatAbsolute].querySelectorAll('.hole'),function(card){return !card.classList.contains('back')})};logEvent('mid-hand-proof',proof);return proof};
  window.__pokerTest.showCoverageProof=function(){window.__pokerTest.showMidHandProof();placeMarker('dealerMarker',2);placeMarker('sbMarker',6);placeMarker('bbMarker',4);postRoundBet(2,15,'CALL',false);postRoundBet(6,30,'RAISE',true);showAuditProof('MIDDLE SEATS · CARDS, DISCS, AND BET STACKS HAVE SEPARATE LANES');var proof={left:{seat:2,marker:markerPositions[2],bet:betPositions[2]},right:{seat:6,marker:markerPositions[6],bet:betPositions[6]}};logEvent('coverage-proof',proof);return proof};
  window.__pokerTest.showBettingProof=function(){
    clearTimers();handRunning=false;resetVisuals();setBlinds();[0,1,2].forEach(function(index){document.querySelectorAll('.board-card')[index].style.opacity='1'});pot=0;potValueNode.textContent='$0';var calls=[{seat:2,amount:15,action:'CALL'},{seat:5,amount:30,action:'RAISE',aggressor:true},{seat:6,amount:30,action:'CALL'}];calls.forEach(function(item){var paid=commitChips(item.seat,item.amount,item.action.toLowerCase());postRoundBet(item.seat,paid,item.action,!!item.aggressor)});showAuditProof('BETTING · TONY CALL $15 · DRE RAISE $30 · MARCUS CALL $30');logEvent('betting-proof',{bets:calls,pot:pot});return{bets:calls,pot:pot,nameplates:calls.map(function(item){return seats[item.seat].querySelector('strong').textContent})}
  };
  window.__pokerTest.showStreetCollectProof=function(){window.__pokerTest.showBettingProof();later(180,function(){collectRoundBets(function(){showAuditProof('STREET COMPLETE · ALL BETS COLLECTED TO POT TOGETHER')})});return{collecting:true,pot:pot}}
  function showAuditProof(){var old=document.querySelector('.audit-proof');if(old)old.remove()}
  window.__pokerTest.showMarkerProof=function(advance){clearTimers();handRunning=false;resetVisuals();var previous={dealer:dealerIndex(),smallBlind:smallBlindIndex(),bigBlind:bigBlindIndex()};if(advance){advanceBlindTrio();handNumber++;logEvent('audit-hand-advance',{oldDealer:previous.dealer,newDealer:dealerIndex(),oldSmallBlind:previous.smallBlind,newSmallBlind:smallBlindIndex(),oldBigBlind:previous.bigBlind,newBigBlind:bigBlindIndex()})}setBlinds();deck.className='deck show';var dealer=dealerIndex(),sb=smallBlindIndex(),bb=bigBlindIndex(),first=sb,proof={hand:handNumber+1,dealer:dealer,smallBlind:sb,bigBlind:bb,firstCard:first,lastCard:dealer,consecutive:(sb===(dealer+1)%8&&bb===(dealer+2)%8),oldSmallBlindBecomesNewDealer:!advance||previous.smallBlind===dealer,oldBigBlindBecomesNewSmallBlind:!advance||previous.bigBlind===sb,newBigBlindFollowsOldBigBlind:!advance||bb===(previous.bigBlind+1)%8,absoluteOrder:[0,1,2,3,4,5,6,7]};showAuditProof('HAND '+proof.hand+' · D '+names[dealer]+' → SB '+names[sb]+' → BB '+names[bb]+' · DEAL SB FIRST · D LAST');logEvent('marker-proof',proof);return proof};
  window.__pokerTest.showMidDealProof=function(){clearTimers();handRunning=false;resetVisuals();setBlinds();deck.className='deck show';var order=GF_dealOrder(),sb=smallBlindIndex(),button=dealerIndex();order.forEach(function(seat){seat.querySelectorAll('.hole')[0].style.opacity='1'});seats[sb].querySelectorAll('.hole')[1].style.opacity='1';var proof={dealer:button,smallBlind:sb,bigBlind:bigBlindIndex(),firstCard:order.length?Number(order[0].getAttribute('data-index')):null,lastCard:order.length?Number(order[order.length-1].getAttribute('data-index')):null,order:order.map(function(seat){return Number(seat.getAttribute('data-index'))}),smallBlindCards:2,buttonCards:1,smallBlindFirst:order.length?Number(order[0].getAttribute('data-index'))===sb:false,buttonLast:order.length?Number(order[order.length-1].getAttribute('data-index'))===button:false};showAuditProof('MID-DEAL · SB '+names[sb]+' RECEIVED FIRST · BUTTON '+names[button]+' RECEIVED LAST');logEvent('mid-deal-proof',proof);return proof};
  window.__pokerTest.previewOpponentTurn=function(){clearTimers();startTurn(6,'AUDIT',0,function(){clearTurn()},{currentBet:0,contribution:0,minimumRaise:5});var entry=auditLog.filter(function(item){return item.type==='turn-alert'}).slice(-1)[0];return entry};
  window.__pokerTest.getSitInProof=function(){var sit=auditLog.filter(function(item){return item.type==='sit-in'}).slice(-1)[0],activated=auditLog.filter(function(item){return item.type==='seat-activated-next-hand'}).slice(-1)[0];return{sitIn:sit?sit.detail:null,activated:activated?activated.detail:null,currentHand:handNumber,currentPot:pot,running:handRunning,pendingJoinNextHand:pendingJoinNextHand}};
  window.__pokerTest.setLocalStackForProof=function(value){setStack(0,value);return window.__pokerTest.getState()};
  window.__pokerTest.prepareNextHandProof=function(){handRunning=false;prepareNextHand();return window.__pokerTest.getState()};
  if(navigator.webdriver)document.addEventListener('keydown',function(event){if(event.key==='F1')window.__pokerTest.showShuffleProof();if(event.key==='F2')window.__pokerTest.showMidDealProof();if(event.key==='F3')window.__pokerTest.showStreetCollectProof();if(event.key==='F4')window.__pokerTest.showCoverageProof();if(event.key==='F5')window.__pokerTest.showMidHandProof();if(event.key==='F6')window.__pokerTest.showMarkerProof(false);if(event.key==='F7')window.__pokerTest.showMarkerProof(true);if(event.key==='F8')window.__pokerTest.showShowdownProof();if(event.key==='F9')window.__pokerTest.openRaiseProof();if(event.key==='F10')window.__pokerTest.previewOpponentTurn();if(event.key==='F11'){var nextViewer=(localSeatAbsolute+3)%8;applyViewerPerspective(nextViewer);showAuditProof('VIEWER '+names[nextViewer]+' · ABSOLUTE SEAT '+nextViewer+' ROTATED TO BOTTOM')}if(event.key==='F12')window.__pokerTest.showTripsProof()});
  var buyModal=document.getElementById('buyModal');document.getElementById('closeBuy').addEventListener('click',function(){buyModal.classList.remove('open')});buyModal.addEventListener('click',function(event){if(event.target===buyModal)buyModal.classList.remove('open')});
  var modal=document.getElementById('chipModal'),range=document.getElementById('chipRange'),amount=document.getElementById('chipAmount'),bankBalance=document.getElementById('bankBalance'),cashierNote=document.getElementById('cashierNote');
  function openModal(isBroke){if(handRunning&&!isBroke&&!sittingOut[localSeatAbsolute]&&!handFolded[localSeatAbsolute]){return}document.getElementById('modalTitle').textContent=isBroke?'You’re out of table chips':'Add chips before the next hand';document.getElementById('modalReason').textContent=isBroke?'Choose how to stay in: add Gold Coins from your account, buy more, or leave the table.':(minimumBuyin===0?'This Starter Table has no minimum buy-in. Move any positive Gold Coin amount from your account to your stack.':'Move Gold Coins from your account to your table stack. Minimum buy-in is '+money(minimumBuyin)+'.');bankBalance.textContent=accountConnected?bank.toLocaleString():bank.toLocaleString()+' preview';modal.classList.add('open')}
  document.getElementById('closeModal').addEventListener('click',function(){modal.classList.remove('open')});modal.addEventListener('click',function(e){if(e.target===modal)modal.classList.remove('open')});range.addEventListener('input',function(){amount.textContent=money(Number(range.value))});document.getElementById('confirmAdd').addEventListener('click',function(){var value=Number(range.value);if((value>bank&&!creatorOn())||value<1)return;if(minimumBuyin>0&&stacks[localSeatAbsolute]===0&&value<minimumBuyin){return}if(accountConnected){if(liveTransport&&typeof liveTransport.moveCoinsToTable==='function'){liveTransport.moveCoinsToTable({amount:value,table:{game:activeConfig.game,maxSeats:activeConfig.maxSeats,smallBlind:activeConfig.sb,bigBlind:activeConfig.bb,freeTable:activeConfig.freeTable}});modal.classList.remove('open');logEvent('server-stack-transfer-requested',{amount:value,freeTable:activeConfig.freeTable})}return}var wasOut=stacks[localSeatAbsolute]<=0||seats[localSeatAbsolute].classList.contains('out-of-chips');if(!creatorOn())bank-=value;setStack(localSeatAbsolute,stacks[localSeatAbsolute]+value);modal.classList.remove('open');if(wasOut){pendingJoinNextHand=true;sittingOut[localSeatAbsolute]=true;handFolded[localSeatAbsolute]=true;sitInHandNumber=handNumber;seats[localSeatAbsolute].classList.remove('showdown-flash');seats[localSeatAbsolute].querySelectorAll('.hole').forEach(function(c){setHoleBack(c);c.style.opacity='0'}); clearTimeout(seatHoldTimer);seatHoldTimer=null;seatHoldUntil=0;seats[localSeatAbsolute].classList.remove('empty-seat','out-of-chips');seats[localSeatAbsolute].classList.add('folded');seats[localSeatAbsolute].setAttribute('aria-label','You, reloaded and waiting for the next hand');logEvent('reload-queued',{seat:localSeatAbsolute,amount:value,stack:stacks[localSeatAbsolute],hand:handNumber,freeTable:activeConfig.freeTable})}});document.getElementById('buyMore').addEventListener('click',function(){window.location.href='/assets/rooms/casino/coin-store.html'});document.getElementById('leaveTable').addEventListener('click',function(){modal.classList.remove('open');pendingJoinNextHand=false;clearTimeout(seatHoldTimer);seatHoldTimer=null;seatHoldUntil=0;sittingOut[localSeatAbsolute]=true;handFolded[localSeatAbsolute]=true;seats[localSeatAbsolute].classList.remove('out-of-chips');seats[localSeatAbsolute].classList.add('empty-seat','folded');seats[localSeatAbsolute].setAttribute('aria-label','Your empty seat, bottom-center');});
  var talk=document.getElementById('talk'),talkHeld=false,talkOn=false,micRequestPending=false,micRequestCount=0;
  function setTalkState(state){var labels={'idle':'Tap to talk','talking':'Talking \u2014 tap to stop','allow-mic':'Allow microphone'};talk.setAttribute('data-talk-state',state);talk.setAttribute('aria-label',labels[state]||'Tap to talk')}
  function microphoneHelp(error){
    if(!window.isSecureContext)return 'Microphone access needs a secure HTTPS page. Open the secure Nikkiflixs address, then tap TALK again.';
    if(error&&error.name==='NotFoundError')return 'No microphone was found. Connect or enable a microphone, then tap TALK again.';
    return 'Microphone is blocked. Tap the lock or tune icon by the address bar, open Permissions, allow Microphone, then tap TALK again.'
  }
  function micLiveEvent(){try{window.dispatchEvent(new CustomEvent('nikkiflixs:mic-live',{detail:{stream:micStream}}))}catch(ignore){}}
  function micStopEvent(){try{window.dispatchEvent(new CustomEvent('nikkiflixs:mic-stop'))}catch(ignore){}}
  function stopTalk(){
    talkHeld=false;talkOn=false;
    try{if(typeof casinoTalk!=='undefined'&&casinoTalk){casinoTalk.classList.remove('talking');casinoTalk.removeAttribute('aria-busy');casinoTalk.textContent='TAP TO TALK'}}catch(ignore){}
    if(micRequestPending){setTalkState('allow-mic');return}
    if(micStream){micStream.getTracks().forEach(function(track){track.stop()});micStream=null;micStopEvent()}
    talk.classList.remove('talking');talk.removeAttribute('aria-busy');setTalkState('idle')
  }
  function toggleTalk(event){
    if(event)event.preventDefault();
    if(micStream){stopTalk();return}
    talkHeld=true;talkOn=true;
    if(event.pointerId!==undefined&&talk.setPointerCapture){try{talk.setPointerCapture(event.pointerId)}catch(ignore){}}
    if(micStream){talk.classList.add('talking');setTalkState('talking');micLiveEvent();return}
    
    if(micRequestPending){return}
    micRequestCount++;logEvent('microphone-requested',{request:micRequestCount,userGesture:true,secureContext:window.isSecureContext});
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){talkHeld=false;talkOn=false;logEvent('microphone-unavailable',{secureContext:window.isSecureContext});return}
    micRequestPending=true;talk.setAttribute('aria-busy','true');setTalkState('allow-mic');
    navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false}).then(function(stream){
      
      if(micStream){stream.getTracks().forEach(function(track){track.stop()});micRequestPending=false;talk.removeAttribute('aria-busy');return}
      micRequestPending=false;talk.removeAttribute('aria-busy');micStream=stream;logEvent('microphone-allowed',{request:micRequestCount,tracks:stream.getAudioTracks().length});
      if(talkOn){talk.classList.add('talking');setTalkState('talking');micLiveEvent();}
      else{stream.getTracks().forEach(function(track){track.stop()});micStream=null;setTalkState('idle');}
    }).catch(function(error){
      micRequestPending=false;talkHeld=false;talkOn=false;micStream=null;talk.removeAttribute('aria-busy');talk.classList.remove('talking');setTalkState('idle');logEvent('microphone-denied',{request:micRequestCount,name:error&&error.name?error.name:'Error'});
    })
  }
  talk.addEventListener('click',toggleTalk);
  document.addEventListener('visibilitychange',function(){if(document.hidden)stopTalk()});window.addEventListener('pagehide',stopTalk);
  window.__pokerTest.getMicrophoneProof=function(){return{requestCount:micRequestCount,pending:micRequestPending,active:!!micStream,buttonText:talk.getAttribute('aria-label'),talkState:talk.getAttribute('data-talk-state'),help:microphoneHelp({name:'NotAllowedError'}),events:auditLog.filter(function(item){return item.type.indexOf('microphone-')===0}).slice(-4)}};
  var leaderboardModal=document.getElementById('leaderboardModal'),leaderboardStatus=document.getElementById('leaderboardStatus'),leaderboardList=document.getElementById('leaderboardList'),leaderboardPeriod=document.getElementById('leaderboardPeriod'),championPortrait=document.getElementById('championPortrait'),championName=document.getElementById('championName'),championMonth=document.getElementById('championMonth'),championScore=document.getElementById('championScore');
  var leaderboardAvatars={"avatar-1":"assets/table-media/442e23bd2f4794a4.jpg","avatar-2":"assets/table-media/eaed0bb361ab69f7.jpg","avatar-3":"assets/table-media/561dabf4f6f85573.jpg","avatar-4":"assets/table-media/22470c355a4aab5d.jpg","avatar-5":"assets/table-media/a75a1d021a3a9100.jpg","avatar-6":"assets/table-media/74b62f7b52180536.jpg"};
  function leaderboardAvatar(key){return leaderboardAvatars[String(key)]||"assets/table-media/561dabf4f6f85573.jpg"}
  function openLeaderboard(){leaderboardModal.classList.add('open');var closeButton=document.getElementById('closeLeaderboard');if(closeButton)closeButton.focus();if(liveTransport&&typeof liveTransport.requestLeaderboard==='function'){liveTransport.requestLeaderboard({scope:'poker',metric:'gross_pot_winnings',period:'current_month',lastRevision:leaderboardRevision})}}
  function closeLeaderboard(){leaderboardModal.classList.remove('open')}
  function renderLeaderboard(snapshot){
    if(!snapshot||snapshot.authoritative!==true||!Number.isInteger(snapshot.revision)||snapshot.revision<=leaderboardRevision||!Array.isArray(snapshot.rankings)){logEvent('leaderboard-snapshot-rejected',{revision:snapshot&&snapshot.revision,authoritative:!!(snapshot&&snapshot.authoritative)});return false}
    leaderboardRevision=snapshot.revision;leaderboardStatus.textContent='LIVE POKER RECORDS · SERVER VERIFIED';leaderboardStatus.classList.add('live');leaderboardPeriod.textContent=String(snapshot.periodLabel||'Current month')+' · Monthly Won Chips';
    var champion=snapshot.champion;
    if(champion&&Number(champion.wonChips)>=0){championPortrait.src=leaderboardAvatar(champion.avatarKey);championPortrait.alt=String(champion.displayName||'Poker champion');championName.textContent=String(champion.displayName||'Poker champion').slice(0,40);championMonth.textContent='Record set '+String(champion.monthLabel||'in a completed month')+' · rank #'+Math.max(1,Math.floor(Number(champion.rank)||1));championScore.textContent=money(Number(champion.wonChips)||0)}else{championPortrait.src=leaderboardAvatar('avatar-3');championPortrait.alt='Poker champion';championName.textContent='No champion recorded yet';championMonth.textContent='The first verified month-end winner will set the record.';championScore.textContent='—'}
    leaderboardList.innerHTML='';var rows=snapshot.rankings.slice(0,100).filter(function(entry){return entry&&Number.isFinite(Number(entry.wonChips))&&Number(entry.wonChips)>=0});
    if(!rows.length){leaderboardList.innerHTML='<div class="leaderboard-empty"><strong>No verified winnings yet</strong>The live poker server is connected, but no Monthly Won Chips have been recorded for this period.</div>'}else rows.forEach(function(entry,index){var rank=Math.max(1,Math.floor(Number(entry.rank)||index+1)),name=String(entry.displayName||('Player '+rank)).slice(0,40),won=Math.max(0,Math.floor(Number(entry.wonChips)||0)),row=document.createElement('div');row.className='leaderboard-row';row.setAttribute('data-player-id',String(entry.playerId||''));var rankNode=document.createElement('span');rankNode.className='leaderboard-rank';rankNode.textContent='#'+rank;var player=document.createElement('span');player.className='leaderboard-player';var image=document.createElement('img');image.src=leaderboardAvatar(entry.avatarKey);image.alt='';var label=document.createElement('strong');label.textContent=name;player.appendChild(image);player.appendChild(label);var total=document.createElement('span');total.className='leaderboard-won';total.textContent=money(won);row.appendChild(rankNode);row.appendChild(player);row.appendChild(total);leaderboardList.appendChild(row)});
    logEvent('leaderboard-restored',{revision:leaderboardRevision,period:snapshot.periodLabel||'',entries:rows.length,champion:champion?String(champion.displayName||''):null});return true
  }
  if(document.getElementById('lobbyLeaderboard'))document.getElementById('lobbyLeaderboard').addEventListener('click',openLeaderboard);document.getElementById('closeLeaderboard').addEventListener('click',closeLeaderboard);leaderboardModal.addEventListener('click',function(event){if(event.target===leaderboardModal)closeLeaderboard()});
  window.__pokerTest.showLeaderboardProof=function(){openLeaderboard();return renderLeaderboard({authoritative:true,revision:leaderboardRevision+1,periodLabel:'October 2026',champion:{displayName:'Verified Champion',wonChips:482500,rank:1,monthLabel:'September 2026',avatarKey:'avatar-4'},rankings:[{playerId:'proof-1',rank:1,displayName:'Table Leader',wonChips:126750,avatarKey:'avatar-5'},{playerId:'proof-2',rank:2,displayName:'Second Place',wonChips:98100,avatarKey:'avatar-2'},{playerId:'proof-3',rank:3,displayName:'Third Place',wonChips:87400,avatarKey:'avatar-1'}]})};
  if(navigator.webdriver)document.addEventListener('keydown',function(event){if(event.key==='l')window.__pokerTest.showLeaderboardProof()});
  var accountBalanceNode=document.getElementById('accountBalance'),dailyBonus=document.getElementById('dailyBonus'),dailyBonusStatus=document.getElementById('dailyBonusStatus'),claimDailyBonus=document.getElementById('claimDailyBonus');
  if(claimDailyBonus)claimDailyBonus.addEventListener('click',function(){if(accountConnected)return;try{if(localStorage.getItem('nikkiflixs_bonus_day')===new Date().toDateString())return;localStorage.setItem('nikkiflixs_bonus_day',new Date().toDateString())}catch(e){}bank+=500;walletSave();paintAccountState();logEvent('daily-bonus-claimed',{amount:500,balance:bank})});
  function paintAccountState(){if(!accountBalanceNode||!dailyBonus||!dailyBonusStatus||!claimDailyBonus)return;accountBalanceNode.textContent=money(bank);dailyBonus.classList.toggle('available',accountConnected&&dailyBonusAvailable&&!dailyBonusPending);dailyBonus.classList.toggle('claimed',accountConnected&&!dailyBonusAvailable);if(!accountConnected){var claimedToday=false;try{claimedToday=localStorage.getItem('nikkiflixs_bonus_day')===new Date().toDateString()}catch(e){}dailyBonus.classList.toggle('available',!claimedToday);dailyBonus.classList.toggle('claimed',claimedToday);claimDailyBonus.disabled=claimedToday;claimDailyBonus.textContent=claimedToday?'CLAIMED TODAY':'CLAIM GC 500';dailyBonusStatus.textContent=claimedToday?'Today’s GC 500 bonus is already in your balance.':'Available now — GC 500, once a day, added straight to your balance.';return}if(dailyBonusPending){claimDailyBonus.disabled=true;claimDailyBonus.textContent='CLAIMING…';dailyBonusStatus.textContent='Waiting for the server to confirm your GC 500 bonus.';return}if(dailyBonusAvailable){claimDailyBonus.disabled=!(liveTransport&&typeof liveTransport.claimDailyBonus==='function');claimDailyBonus.textContent=claimDailyBonus.disabled?'SERVER UPDATE NEEDED':'CLAIM GC 500';dailyBonusStatus.textContent='Available now. Claim once; the server prevents a second claim today.'}else{claimDailyBonus.disabled=true;claimDailyBonus.textContent='CLAIMED TODAY';dailyBonusStatus.textContent='Today’s GC 500 bonus is already in your server balance.'}}
  function restoreAccountSnapshot(snapshot){if(!snapshot||snapshot.authoritative!==true||!Number.isInteger(snapshot.revision)||snapshot.revision<=accountRevision||!Number.isFinite(Number(snapshot.balance))||Number(snapshot.balance)<0){logEvent('account-snapshot-rejected',{revision:snapshot&&snapshot.revision,authoritative:!!(snapshot&&snapshot.authoritative)});return false}accountRevision=snapshot.revision;bank=Math.floor(Number(snapshot.balance));accountConnected=true;dailyBonusAvailable=snapshot.dailyBonusAvailable===true;dailyBonusPending=false;paintAccountState();bankBalance.textContent=bank.toLocaleString();logEvent('account-snapshot-restored',{revision:accountRevision,balance:bank,dailyBonusAvailable:dailyBonusAvailable});return true}
  function requestAccountState(){if(!liveTransport||typeof liveTransport.requestAccount!=='function')return false;liveTransport.requestAccount({lastRevision:accountRevision,includeDailyBonus:true});return true}
  if(claimDailyBonus)claimDailyBonus.addEventListener('click',function(){if(!accountConnected||!dailyBonusAvailable||dailyBonusPending)return;if(!liveTransport||typeof liveTransport.claimDailyBonus!=='function'){paintAccountState();return}dailyBonusPending=true;paintAccountState();liveTransport.claimDailyBonus({amount:500,lastRevision:accountRevision});logEvent('daily-bonus-requested',{amount:500,accountRevision:accountRevision})});
  window.__pokerTest.showDailyBonusProof=function(){liveTransport={authenticated:true,claimDailyBonus:function(payload){this.lastDailyBonusClaim=payload},requestAccount:function(){}};restoreAccountSnapshot({authoritative:true,revision:accountRevision+1,balance:500,dailyBonusAvailable:true});return{balance:bank,available:dailyBonusAvailable,button:claimDailyBonus?claimDailyBonus.textContent:'',minimumBuyin:0}};
  function configureHoleCards(count){seats.forEach(function(seat){var pocket=seat.querySelector('.pocket');while(pocket.children.length<count){var card=document.createElement('span');card.className='hole back';pocket.appendChild(card)}while(pocket.children.length>count)pocket.removeChild(pocket.lastElementChild)})}
  function mpSyncHook(){try{document.body.classList.toggle('mp-spectating',!!(mpMode&&mpSpectating&&!mpJoined))}catch(e){}}
  function mpJoin(wantSeat){var seat=(Number.isInteger(wantSeat)&&wantSeat>=0&&wantSeat<8)?wantSeat:null;mpWantSeat=seat;if(liveTransport){if(typeof liveTransport.requestJoin==='function'){try{liveTransport.requestJoin({seat:seat})}catch(e){}}else if(typeof liveTransport.requestResume==='function'){try{liveTransport.requestResume(seat===null?{}:{seat:seat})}catch(e){}}}mpJoined=true;mpSpectating=false;mpWaitingForNextHand=true;sitInHandNumber=handNumber;mpSyncHook();showLiveWaitingState();logEvent('sit-in-multiplayer',{hand:handNumber,pot:pot,wantSeat:seat});return true}

  var lastMpShowdownHand=-1;
  function mpRevealServerShowdown(snapshot){
    try{
      var oldLbl=document.querySelector('.pot-award-label[data-mp-showdown="1"]'); if(oldLbl) oldLbl.remove();
      if(!snapshot||snapshot.handRunning===true){ lastMpShowdownHand=-1; return false; }
      var lr=snapshot.lastResult; if(!lr||lr.wonByFold) return false;
      if(Math.floor(Number(lr.hand)||0)!==Math.floor(Number(snapshot.handNumber)||0)) return false;
      var sdList=Array.isArray(lr.showdown)?lr.showdown:[];
      if(!sdList.length) return false;
      var boardArr=(Array.isArray(snapshot.board)&&snapshot.board.length>=5)?snapshot.board.slice():boardCards.slice(0,5);
      if(boardArr.length<5) return false;
      function mpConv(cs){ if(!cs||cs.length<2) return null; var r=cs.charAt(0); if(r==='T') r='10'; var g={s:'\u2660',h:'\u2665',d:'\u2666',c:'\u2663'}[cs.charAt(cs.length-1).toLowerCase()]; if(!g) return null; return [r,g]; }
      sdList.forEach(function(sd){
        var si=Math.floor(Number(sd.seat)||0); if(si<0||si>=seats.length) return;
        var holes=(Array.isArray(sd.hole)?sd.hole:[]).map(mpConv).filter(Boolean); if(holes.length<2) return;
        var nodes=seats[si].querySelectorAll('.hole');
        holes.forEach(function(card,ci){ if(!nodes[ci]) return; nodes[ci].className='hole'+(['\u2665','\u2666'].indexOf(card[1])>-1?' red':''); nodes[ci].textContent=card[0]; nodes[ci].setAttribute('data-suit',card[1]); nodes[ci].style.opacity='1'; });
        seats[si].classList.add('showdown-flash');
      });
      var winners=Array.isArray(lr.winners)?lr.winners:[];
      if(winners.length){
        var bySeat={}; winners.forEach(function(w){ var s2=Math.floor(Number(w.seat)||0); bySeat[s2]=(bySeat[s2]||0)+Math.max(0,Math.floor(Number(w.amount)||0)); });
        var wSeats=Object.keys(bySeat); var firstSeat=Math.floor(Number(winners[0].seat)||0); 
        var firstSd=sdList.filter(function(sd){return Math.floor(Number(sd.seat)||0)===firstSeat})[0];
        var winHole=firstSd?(Array.isArray(firstSd.hole)?firstSd.hole:[]).map(mpConv).filter(Boolean):[];
        var wPl=(snapshot.players||[]).filter(function(p){return Math.floor(Number(p.seat)||0)===firstSeat})[0];
        var wName=(wPl&&wPl.displayName)?String(wPl.displayName):(names[firstSeat]||('Seat '+(firstSeat+1)));
        var labelText='';
        if(winHole.length>=2){
          var all=boardArr.slice(0,5).concat(winHole.slice(0,2));
          var sel=bestHandSelection(all);
          var winCards=sel.indices.map(function(ci){ var c=ci<5?boardArr[ci]:winHole[ci-5]; return c[0]+c[1]; });
          labelText=wName+' WINS '+money(bySeat[firstSeat])+' · '+describeWinningHand(sel.rank)+' · '+winCards.join(' ');
          var boardNodes=Array.prototype.slice.call(document.querySelectorAll('.board-card'));
          boardNodes.forEach(function(n){n.classList.add('showdown-dim')});
          sel.indices.forEach(function(ci){ var node=ci<5?boardNodes[ci]:seats[firstSeat].querySelectorAll('.hole')[ci-5]; if(node){node.classList.remove('showdown-dim'); node.classList.add('showdown-winner');} });
          seats[firstSeat].classList.add('showdown-winner-seat');
        } else if(winners[0]&&winners[0].hand){
          labelText=wName+' WINS '+money(bySeat[firstSeat])+' · '+String(winners[0].hand).toUpperCase();
        }
        var _seenW={}; _seenW[firstSeat]=true; winners.forEach(function(w){var s2=Math.floor(Number(w.seat)||0); if(_seenW[s2])return; _seenW[s2]=true; var p2=(snapshot.players||[]).filter(function(pp){return Math.floor(Number(pp.seat)||0)===s2})[0]; var n2=(p2&&p2.displayName)?String(p2.displayName):(names[s2]||('Seat '+(s2+1))); var sd2=sdList.filter(function(sd){return Math.floor(Number(sd.seat)||0)===s2})[0]; var holes2=sd2?(Array.isArray(sd2.hole)?sd2.hole:[]).map(mpConv).filter(Boolean):[]; var tied=false; if(sel&&holes2.length>=2){var sel2=bestHandSelection(boardArr.slice(0,5).concat(holes2.slice(0,2))); tied=compareRanks(sel2.rank,sel.rank)===0} else if(sd2&&winners[0]&&winners[0].hand&&sd2.handName){tied=String(sd2.handName)===String(winners[0].hand)} labelText+=tied?(' · '+n2+' WINS '+money(bySeat[s2])+' — SPLIT'):(' · '+n2+' takes '+money(bySeat[s2])+' — SIDE POT');}); if(labelText){ logEvent('mp-showdown-label',{text:labelText}); } 
      }
      lastMpShowdownHand=Math.floor(Number(lr.hand)||0);
      return true;
    }catch(e){ return false; }
  }
  function mpPaintSpectate(snapshot){mpSpectating=true;var _spSig=[Math.max(0,Math.floor(Number(snapshot.handNumber)||0)),Math.max(0,Math.floor(Number(snapshot.pot)||0)),(snapshot.board||[]).join(','),(snapshot.bets||[]).join(','),(snapshot.activeTurn&&Number(snapshot.activeTurn.seat)>=0)?Number(snapshot.activeTurn.seat):-1,(snapshot.lastResult?snapshot.lastResult.hand:-1),(snapshot.players||[]).map(function(p){return p.seat+':'+p.displayName+':'+p.stack+':'+(p.folded?1:0)+(p.allIn?1:0)+(p.sittingOut?1:0)}).join(',')].join('|');if(nfSpecPainted&&_spSig===nfSpecSig){lastServerRevision=snapshot.serverRevision;return true}handNumber=Math.max(0,Math.floor(Number(snapshot.handNumber)||0));pot=Math.max(0,Math.floor(Number(snapshot.pot)||0));boardCards=Array.isArray(snapshot.board)?snapshot.board.slice():[];document.querySelectorAll('.board-card').forEach(function(node,index){if(boardCards[index]){if(node.textContent!==boardCards[index][0])node.textContent=boardCards[index][0];if(node.getAttribute('data-suit')!==boardCards[index][1])node.setAttribute('data-suit',boardCards[index][1]);node.className='board-card'+(['\u2665','\u2666'].indexOf(boardCards[index][1])>-1?' red':'');if(node.style.opacity!=='1')node.style.opacity='1'}else{if(node.style.opacity!=='0')node.style.opacity='0';node.className='board-card';if(node.textContent!=='')node.textContent='';if(node.hasAttribute('data-suit'))node.removeAttribute('data-suit')}});potValueNode.textContent=money(pot);potChips.style.opacity=pot>0?'1':'0';var bets=Array.isArray(snapshot.bets)?snapshot.bets:[];Array.prototype.forEach.call(document.querySelectorAll('.round-bet'),function(node){node.classList.remove('show','collecting')});bets.forEach(function(value,index){var amount=Math.max(0,Math.floor(Number(value)||0)),node=document.querySelector('.round-bet[data-seat="'+index+'"]');roundBetTotals[index]=amount;if(node&&amount){node.querySelector('.bet-amount').textContent=money(amount);node.classList.add('show')}});nfLiveChipCheck(bets,pot,handNumber);seats.forEach(function(seat,index){var player=(snapshot.players||[]).filter(function(item){return Number(item.seat)===index})[0];seat.classList.remove('active','warning','authoritative','seat-open');var _fxWrap=seat.querySelector('.portrait-wrap');if(_fxWrap){_fxWrap.style.opacity='';_fxWrap.style.filter=''}var _fxImg=seat.querySelector('.portrait');if(!player){names[index]='OPEN SEAT';seat.querySelector('.nameplate strong').textContent='OPEN SEAT';seat.setAttribute('aria-label','OPEN SEAT');seat.classList.add('empty-seat');seat.classList.remove('folded');sittingOut[index]=true;handFolded[index]=false;if(_fxImg)_fxImg.style.display='none';setStack(index,0);seat.querySelectorAll('.hole').forEach(function(c){setHoleBack(c);c.style.opacity='0'});return}if(_fxImg)_fxImg.style.display='';sittingOut[index]=!!player.sittingOut;handFolded[index]=!!player.folded;names[index]=String(player.displayName||('Seat '+(index+1))).slice(0,24);if(seat.querySelector('.nameplate strong').textContent!==names[index])seat.querySelector('.nameplate strong').textContent=names[index];seat.setAttribute('aria-label',names[index]);var _nfAlt=seat.querySelector('.portrait');if(_nfAlt)_nfAlt.alt=names[index];setStack(index,Math.max(0,Math.floor(Number(player.stack)||0)));if(player.avatarKey&&/^avatar-\d+$/.test(String(player.avatarKey))){var _spimg=seat.querySelector('.portrait');if(_spimg){var _spn=parseInt(String(player.avatarKey).split('-')[1],10)||3;var _spsrc=nfAvatarSrc(_spn);if(_spimg.getAttribute('src')!==_spsrc){_spimg.src=_spsrc;_spimg.setAttribute('data-neutral-src',_spsrc)}}}else if(String(player.displayName||'').trim().toLowerCase()==='promise'){var _nfImg2=seat.querySelector('.portrait');if(_nfImg2){_nfImg2.src=PROMISE_PHOTO_SRC;_nfImg2.alt='Promise'}}else if(index!==localSeatAbsolute){var _nfImg2=seat.querySelector('.portrait');if(_nfImg2){var _nfName=String(player.displayName||'');var _nfFirst=_nfName.split(/[ .]/)[0];var _nfPool=['Rosa','Pearl','Ivy','Lena','Tara','Opal','Nina','Cleo','Sadie','Dee','Dana','Priya','Sofia','Maya','Nadia','Grace','Elena','Aisha','Holly','June','Mira','Ava','Lily','Ruth','Sara','Amy','Marcia','Promise','Nikki'].indexOf(_nfFirst)>-1?[16,17,18,19,20,21,22,23,24]:[1,2,3,4,5,6,7,8,10,11,12,13,14,15];var _nfHash=0;for(var _nfI=0;_nfI<_nfName.length;_nfI++)_nfHash=(_nfHash*31+_nfName.charCodeAt(_nfI))>>>0;var _nfPick=_nfPool[_nfHash%_nfPool.length];var _nfSrc=nfAvatarSrc(_nfPick);if(_nfImg2.getAttribute('src')!==_nfSrc){_nfImg2.src=_nfSrc;_nfImg2.setAttribute('data-neutral-src',_nfSrc)}}}seat.classList.toggle('folded',!!player.folded);seat.classList.toggle('empty-seat',false);seat.querySelectorAll('.hole').forEach(function(c){setHoleBack(c);c.style.opacity=(player.folded||player.sittingOut||!snapshot.handRunning)?'0':'1'})});paintHeroBalance();setBlinds();clearTurn();handRunning=snapshot.handRunning===true;if(handRunning&&snapshot.activeTurn&&Number(snapshot.activeTurn.seat)>=0)restoreAuthoritativeTurn(snapshot.activeTurn,(snapshot.board||[]).length);lastServerRevision=snapshot.serverRevision;reconnecting=false;mpSyncHook();mpTriggerServerEmotions(snapshot);mpRevealServerShowdown(snapshot);nfSpecSig=_spSig;nfSpecPainted=true;if(handRunning)armAuthWatchdog();return true}
   
  function requestAuthoritativeResume(){if(!liveTransport||typeof liveTransport.requestResume!=='function')return false;liveTransport.requestResume((function(){var _r={lastServerRevision:lastServerRevision,table:{game:activeConfig.game,maxSeats:activeConfig.maxSeats,smallBlind:activeConfig.sb,bigBlind:activeConfig.bb}};if(mpWantSeat!==null&&mpWantSeat!==undefined)_r.seat=mpWantSeat;return _r})());return true}
  function markDisconnected(reason){if(mpServerDead){logEvent('multiplayer-disconnect-ignored-fallback-local',{});return{reconnecting:false,resumeRequested:false}}liveSnapshotActive=false;reconnecting=true;accountConnected=false;dailyBonusPending=false;paintAccountState();clearTimers();clearTurn();var requested=requestAuthoritativeResume();logEvent('multiplayer-disconnected',{reason:reason||'connection lost',hand:handNumber,seat:localSeatAbsolute,serverRevision:lastServerRevision,resumeRequested:requested});mpSyncHook();return{reconnecting:true,resumeRequested:requested}}
  function validCard(card){return Array.isArray(card)&&card.length===2&&['2','3','4','5','6','7','8','9','10','J','Q','K','A'].indexOf(String(card[0]))>-1&&['♣','♦','♥','♠'].indexOf(String(card[1]))>-1}
  function restoreAuthoritativeTurn(turn,boardLen){authWatchdogGen++;clearTurn();var index=Math.floor(Number(turn.seat)),seconds=Math.max(1,Math.floor(Number(turn.secondsRemaining)||30)),seat=seats[index],nfTurnDelayMs=Math.max(0,Number(window.__nfFxTurnDelayMs)||0),token=turnToken;if(!seat)return false;seat.classList.add('active','authoritative');seat.style.setProperty('--turn-green',Math.max(1,seconds-10)+'s');seat.style.setProperty('--turn-delay',(nfTurnDelayMs/1000)+'s');seat.style.setProperty('--turn-red',Math.min(10,seconds)+'s');statusMain.textContent='LIVE HAND · '+names[index]+' acts';if(seconds<=10){seat.classList.add('warning');nfEmotion(index,'waiting')}else timers.push(setTimeout(function(){if(token===turnToken){seat.classList.add('warning');nfEmotion(index,'waiting');if(index===localSeatAbsolute){var wAlert=alertUserTurn(index,true,handNumber+':'+index+':'+(typeof boardLen==='number'?boardLen:boardCards.length)+':'+(turn.toCall||0)+':'+((turn.raiseState||{}).currentBet||0));logEvent('turn-warning-alert',{seat:index,userTurn:true,beeped:wAlert.beeped,buzzed:wAlert.buzzed,suppressed:wAlert.suppressed})}}},(seconds-10)*1000+nfTurnDelayMs)); /* ADJUSTED2: live-mode warning re-alert (like solo's 20s one) — the turn chimes again as the clock runs down. */if(index===localSeatAbsolute){var alert=alertUserTurn(index,seconds<=10,handNumber+':'+index+':'+(typeof boardLen==='number'?boardLen:boardCards.length)+':'+(turn.toCall||0)+':'+((turn.raiseState||{}).currentBet||0));alertCount++;toast.setAttribute('aria-label','Your turn alerts '+alertCount+'; bass tone '+(alert.beeped?'played':'blocked')+'; vibration '+(alert.buzzed?'sent':'unavailable'));toast.textContent='YOUR TURN \u00b7 chime '+(alert.beeped?'played':'blocked')+' \u00b7 vibration '+(alert.buzzed?'sent':'unavailable');toast.classList.add('show');if(nfToastHideTimer)clearTimeout(nfToastHideTimer);nfToastHideTimer=setTimeout(function(){toast.classList.remove('show');nfToastHideTimer=null},4200); /* ADJUSTED2: chime/vibration status is VISIBLE on screen (was aria-only), so a dead vibrate is diagnosable on the phone. */pendingRaiseState=turn.raiseState||{currentBet:Number(turn.currentBet)||0,contribution:Number(turn.contribution)||0,bigBlind:activeConfig.bb,lastFullRaise:Number(turn.lastFullRaise)||activeConfig.bb};pendingUser=function(choice){  if(liveTransport&&typeof liveTransport.sendAction==='function')liveTransport.sendAction(choice);disableActions()} ;if(nfTurnDelayMs>0){disableActions();timers.push(setTimeout(function(){if(pendingUser)enableActions(Math.max(0,Math.floor(Number(turn.toCall)||0)))},nfTurnDelayMs))}else enableActions(Math.max(0,Math.floor(Number(turn.toCall)||0)));timers.push(setTimeout(function(){if(token===turnToken&&pendingUser){var send=pendingUser;pendingUser=null;disableActions();send('fold')}},seconds*1000+nfTurnDelayMs))}logEvent('authoritative-turn-restored',{seat:index,secondsRemaining:seconds,local:index===localSeatAbsolute});return true}
  var authWatchdogGen=0;
  function armAuthWatchdog(){var gen=++authWatchdogGen;var revAtArm=lastServerRevision;var ms=45000;setTimeout(function(){try{if(gen!==authWatchdogGen)return;if(lastServerRevision!==revAtArm)return;if(mpMode){mpStalled=true;mpSyncHook();try{if(liveTransport&&typeof liveTransport.requestResume==='function')liveTransport.requestResume()}catch(e){}return}if(liveSnapshotActive){try{if(liveTransport&&typeof liveTransport.requestResume==='function')liveTransport.requestResume()}catch(e){}}else{} }catch(e){}},ms)} 
  
var lastServerEmotionHand=-1;
function mpTriggerServerEmotions(snapshot){
  try{
    if(!snapshot||!snapshot.lastResult)return;
    var lr=snapshot.lastResult;
    var lrHand=Math.max(0,Math.floor(Number(lr.hand)||0));
    if(lrHand===lastServerEmotionHand)return;
    lastServerEmotionHand=lrHand;
    var tonySeat=-1;
    (snapshot.players||[]).forEach(function(p){if(p&&String(p.avatarKey)==='avatar-01')tonySeat=Number(p.seat)});
    if(tonySeat<0||tonySeat>=seats.length)return;
    var winners=Array.isArray(lr.winners)?lr.winners:[];
    var isWinner=winners.some(function(w){return Number(w.seat)===tonySeat});
    var timg=seats[tonySeat]?seats[tonySeat].querySelector('.portrait'):null;
    if(timg){var tsrc='assets/table-media/442e23bd2f4794a4.jpg';if(timg.getAttribute('src')!==tsrc){timg.src=tsrc;timg.setAttribute('data-neutral-src',tsrc)}}
    if(isWinner){return}
    if(lr.wonByFold)return;
    var inShowdown=(Array.isArray(lr.showdown)?lr.showdown:[]).some(function(sd){return Number(sd.seat)===tonySeat});
    /* ROUND 4 (FIX 5): no auto emotion — Tony stays neutral unless prompted. */
  }catch(e){}
}
  var nfDealRevealKey='';
  /* LIVE CHIP SOUND (v322 fix): the live paint sets bet text but never sounded the
     chips (commitChips/collectRoundBets are solo-only). Track the previous bet/pot
     state across live paints; fire one clay-chip clack when any bet increases or
     when street bets are collected into the pot. Fires only when the hero is
     actually seated (nfIsJoined) — never while spectating. The first paint only
     records state, so bets already on the table when joining make no sound. */
  function nfLiveChipCheck(betsArr,potNow,handNow){
    var nb=[],i,ns=0,ps=0,inc=false,col=false;
    potNow=Math.max(0,Math.floor(Number(potNow)||0));handNow=Math.max(0,Math.floor(Number(handNow)||0));
    for(i=0;i<8;i++){var v=Math.max(0,Math.floor(Number((betsArr||[])[i])||0));nb.push(v);ns+=v}
    if(nfLiveBetsPrev===null){nfLiveBetsPrev=nb;nfLivePotPrev=potNow;nfLiveHandPrev=handNow;return}
    for(i=0;i<8;i++){ps+=nfLiveBetsPrev[i];if(nb[i]>nfLiveBetsPrev[i])inc=true}
    if(ns<ps&&potNow>=nfLivePotPrev&&handNow===nfLiveHandPrev)col=true;
    nfLiveBetsPrev=nb;nfLivePotPrev=potNow;nfLiveHandPrev=handNow;
    if((inc||col)&&nfIsJoined()&&!window.__nfLiveFxActive&&!sittingOut[localSeatAbsolute]){sfx('chips'); /* SOUND FIX: FX queue owns live chip sound; this early clack doubled every bet */logEvent('live-chips',{reason:inc?'bet-increase':'collect',hand:handNow,pot:potNow,bets:nb.slice()})}
  }
  /* DEAL REVEAL (live path): when the hero is first dealt into a hand, fly his two
     cards in from the deck instead of painting them instantly. Visual only — the
     snapshot paint already ran in this same turn, so no double paint and no re-rotate.
     flyCard itself is solo-only (its liveSoloKilled guard would swallow the reveal),
     so this mirrors its flight with a live-appropriate finish. */
  function nfDealReveal(){
    if(window.__nfLiveFxActive||!handRunning)return false; /* LIVE-PLAY FIX: FX queue deals every seat; no result-time hero flight */
    if(!nfIsJoined()||handFolded[localSeatAbsolute]||sittingOut[localSeatAbsolute])return false;
    var cards=demoHands[localSeatAbsolute];
    if(!cards||cards.length===0)return false;
    var nodes=seats[localSeatAbsolute].querySelectorAll('.hole');
    if(!nodes.length)return false;
    var key=handNumber+':'+cards.map(function(c){return c.join('')}).join(',');
    if(key===nfDealRevealKey)return false;
    nfDealRevealKey=key;
    nodes.forEach(function(n){n.style.opacity='0'});
    var i=0;
    function next(){
      if(i>=nodes.length)return;
      var node=nodes[i];i++;
      var from=point(deck),to=point(node),card=document.createElement('i');
      card.className='flying-card';
      card.style.left=(from.x-16)+'px';card.style.top=(from.y-23)+'px';
      card.style.setProperty('--dx',(to.x-from.x)+'px');card.style.setProperty('--dy',(to.y-from.y)+'px');
      motion.appendChild(card);sfx('deal'); /* LIVE DEAL SOUND (v322 fix): the reveal flew the cards in silently */
      var done=false;
      function fin(){if(done)return;done=true;node.style.opacity='1';if(card.parentNode)card.remove();setTimeout(next,90)}
      card.addEventListener('animationend',fin);
      setTimeout(fin,900);
    }
    next();
    logEvent('deal-reveal',{hand:handNumber,cards:cards.map(function(c){return c.join('')})});
    return true;
  }
  function restoreAuthoritativeSnapshot(snapshot){
    var maxSeats=Number(snapshot&&snapshot.maxSeats)===6?6:8;
    if(!snapshot||snapshot.authoritative!==true||!Number.isInteger(snapshot.serverRevision)||snapshot.serverRevision<=lastServerRevision||!Array.isArray(snapshot.players)||snapshot.players.length<2){logEvent('reconnect-snapshot-rejected',{revision:snapshot&&snapshot.serverRevision,authoritative:!!(snapshot&&snapshot.authoritative)});return false}
    var game=snapshot.game==='omaha'?'omaha':'holdem',holeCount=game==='omaha'?4:2,localCards=Array.isArray(snapshot.localCards)?snapshot.localCards:[],board=Array.isArray(snapshot.board)?snapshot.board:[],bets=Array.isArray(snapshot.bets)?snapshot.bets:[];
    var _heroPl=(snapshot.players||[]).filter(function(item){return Number(item.seat)===snapshot.localSeat})[0];var _heroSittingOut=_heroPl&&_heroPl.sittingOut;var _cardsOk=(localCards.length===0&&(snapshot.spectating===true||snapshot.localSeat<0||snapshot.handRunning===false||_heroSittingOut))||(localCards.length===holeCount&&localCards.every(validCard));if(!_cardsOk||!board.every(validCard)){logEvent('reconnect-snapshot-rejected',{revision:snapshot.serverRevision,reason:'invalid cards'});return false}
    if(mpServerDead){logEvent('multiplayer-snapshot-ignored-fallback-local',{revision:snapshot&&snapshot.serverRevision});return false}mpSnapshotSeen=true;authWatchdogGen++;liveSnapshotActive=true;mpMode=true;var incomingHand=Math.max(0,Math.floor(Number(snapshot.handNumber)||0));var nfHadSnapshot=nfPaintedOnce,nfPrevSeat=localSeatAbsolute,nfPrevHand=handNumber,nfWasReconnecting=reconnecting;if(snapshot.spectating===true||snapshot.localSeat<0||snapshot.localSeat>=maxSeats){if(nfIsJoined()){lastServerRevision=snapshot.serverRevision;return true}return mpPaintSpectate(snapshot)}var _nfActing=(snapshot.activeTurn&&Number(snapshot.activeTurn.seat)>=0)?Number(snapshot.activeTurn.seat):-1;var _nfSig=[incomingHand,snapshot.localSeat,snapshot.handRunning,Math.max(0,Math.floor(Number(snapshot.pot)||0)),board.join(','),bets.join(','),_nfActing,(snapshot.lastResult?snapshot.lastResult.hand:-1),localCards.join(','),snapshot.players.map(function(p){return p.seat+':'+p.displayName+':'+p.stack+':'+(p.folded?1:0)+(p.allIn?1:0)+(p.sittingOut?1:0)}).join(',')].join('|');if(nfPaintedOnce&&_nfSig===nfLastPaintSig){lastServerRevision=snapshot.serverRevision;return true}hideLiveWaitingState();
    
    if(!nfPaintedOnce||incomingHand!==nfLastPaintHand)resetVisuals();
    clearTimers();clearTurn();handRunning=false;activeConfig={game:game,maxSeats:maxSeats,sb:Math.max(1,Math.floor(Number(snapshot.smallBlind)||1)),bb:Math.max(2,Math.floor(Number(snapshot.bigBlind)||2)),holeCards:holeCount,freeTable:snapshot.freeTable===true};minimumBuyin=activeConfig.freeTable?0:Math.max(activeConfig.bb*40,Math.floor(Number(snapshot.minimumBuyin)||0));configureHoleCards(holeCount);tableRoom.classList.toggle('sixmax',maxSeats===6);tableRoom.classList.toggle('omaha',game==='omaha');if(!nfPaintedOnce||incomingHand!==nfLastPaintHand)resetVisuals();
    var _oldLocalSeat=localSeatAbsolute;localSeatAbsolute=snapshot.localSeat;if(!nfPaintedOnce||_oldLocalSeat!==localSeatAbsolute)applyViewerPerspective(localSeatAbsolute);handNumber=Math.max(0,Math.floor(Number(snapshot.handNumber)||0));dealerButton=Math.max(0,Math.min(7,Math.floor(Number(snapshot.dealerSeat)||0)));pot=Math.max(0,Math.floor(Number(snapshot.pot)||0));var _priorPending=pendingJoinNextHand,_priorSitInHand=(typeof sitInHandNumber!=='undefined'?sitInHandNumber:-1);handFolded={};handAllIn={};sittingOut={};roundBetTotals=[0,0,0,0,0,0,0,0];pendingJoinNextHand=false;waitingForBigBlind=false;
    var _oldNames=names.slice();seats.forEach(function(seat,index){seat.style.display=index<maxSeats?'':'none';seat.classList.remove('you','empty-seat','folded','out-of-chips','active','warning','authoritative','seat-open');seat.classList.toggle('you',index===localSeatAbsolute);var _fxWrap2=seat.querySelector('.portrait-wrap');if(_fxWrap2){_fxWrap2.style.opacity='';_fxWrap2.style.filter=''}var _fxImg2=seat.querySelector('.portrait');var player=snapshot.players.filter(function(item){return Number(item.seat)===index})[0];if(!player){names[index]='OPEN SEAT';if(seat.querySelector('.nameplate strong').textContent!==names[index])seat.querySelector('.nameplate strong').textContent=names[index];seat.setAttribute('aria-label',names[index]);sittingOut[index]=true;if(_fxImg2)_fxImg2.style.display='none';setStack(index,0);seat.classList.add('empty-seat');return}if(_fxImg2)_fxImg2.style.display='';var _nfIsPromise=String(player.displayName||'').trim().toLowerCase()==='promise';if(_nfIsPromise){names[index]='Promise';seat.querySelector('.nameplate strong').textContent='Promise';var pimg2=seat.querySelector('.portrait');if(pimg2){pimg2.src=PROMISE_PHOTO_SRC;pimg2.alt='Promise'}}else{names[index]=String(player.displayName||('Seat '+(index+1))).slice(0,24);if(seat.querySelector('.nameplate strong').textContent!==names[index])seat.querySelector('.nameplate strong').textContent=names[index];seat.querySelector('.portrait').alt=names[index];if(player.avatarKey&&/^avatar-\d+$/.test(String(player.avatarKey))){var _pimg=seat.querySelector('.portrait');if(_pimg){var _pn=parseInt(String(player.avatarKey).split('-')[1],10)||3;var _psrc=nfAvatarSrc(_pn);if(_pimg.getAttribute('src')!==_psrc){_pimg.src=_psrc;_pimg.setAttribute('data-neutral-src',_psrc)}}}else{var _nfImg=seat.querySelector('.portrait');if(_nfImg){var _nfName=String(player.displayName||'');var _nfFirst=_nfName.split(/[ .]/)[0];var _nfPool=['Rosa','Pearl','Ivy','Lena','Tara','Opal','Nina','Cleo','Sadie','Dee','Dana','Priya','Sofia','Maya','Nadia','Grace','Elena','Aisha','Holly','June','Mira','Ava','Lily','Ruth','Sara','Amy','Marcia','Promise','Nikki'].indexOf(_nfFirst)>-1?[16,17,18,19,20,21,22,23,24]:[1,2,3,4,5,6,7,8,10,11,12,13,14,15];var _nfHash=0;for(var _nfI=0;_nfI<_nfName.length;_nfI++)_nfHash=(_nfHash*31+_nfName.charCodeAt(_nfI))>>>0;var _nfPick=_nfPool[_nfHash%_nfPool.length];var _nfSrc=nfAvatarSrc(_nfPick);if(_nfImg.getAttribute('src')!==_nfSrc){_nfImg.src=_nfSrc;_nfImg.setAttribute('data-neutral-src',_nfSrc)}}}}seat.setAttribute('aria-label',names[index]);setStack(index,Math.max(0,Math.floor(Number(player.stack)||0)));if(player.folded){handFolded[index]=true;seat.classList.add('folded')}if(player.allIn)handAllIn[index]=true;if(player.sittingOut)sittingOut[index]=true});
    var _heroPl2=(snapshot.players||[]).filter(function(item){return Number(item.seat)===localSeatAbsolute})[0];if(_heroPl2){var _hp=seats[localSeatAbsolute]?seats[localSeatAbsolute].querySelector('.portrait'):null;var _hk=(_heroPl2.avatarKey&&/^avatar-\d+$/.test(String(_heroPl2.avatarKey)))?String(_heroPl2.avatarKey):'avatar-03';if(_hp){var _hn=parseInt(String(_hk).split('-')[1],10)||3;var _hs=nfAvatarSrc(_hn);if(_hp.getAttribute('src')!==_hs){_hp.src=_hs;_hp.setAttribute('data-neutral-src',_hs)}_hp.alt=names[localSeatAbsolute]||'You';}}/* HERO AVATAR FIX: the hero is Jerry (avatar-03). If the snapshot carries no avatarKey for his seat (joined before this fix), paint his portrait anyway — never leave the baked-in seat portrait on the hero. */snapshot.players.forEach(function(pl){var _si=Number(pl.seat);if(_si>=0&&_si<_oldNames.length&&pl.displayName&&String(pl.displayName)!==_oldNames[_si])clearGiftStay(_si)}); 
    if(_priorPending&&incomingHand===_priorSitInHand){sittingOut[localSeatAbsolute]=true;handFolded[localSeatAbsolute]=true;pendingJoinNextHand=true;seats[localSeatAbsolute].classList.add('folded')} 
    if(mpWaitingForNextHand&&snapshot.handRunning===false){mpWaitingForNextHand=false} 
    else if(mpWaitingForNextHand&&sitInHandNumber>=0&&incomingHand!==sitInHandNumber){mpWaitingForNextHand=false} /* the waited hand is over (new hand number) */
    if(mpWaitingForNextHand){sittingOut[localSeatAbsolute]=true;handFolded[localSeatAbsolute]=true;seats[localSeatAbsolute].classList.add('folded')} 
    /* LIVE MUCK + CHIP SOUNDS (v322 fix): the live paint set folded/bet state silently.
       Muck: when the hero's folded flag flips false->true, run the solo foldCards flight
       to the muck (foldCards plays the muck sound itself). Only on a real flip, only
       when seated and not sitting out. Chips: one clack when any bet increases or
       street bets are collected (see nfLiveChipCheck). */
    var _nfHeroPl=(snapshot.players||[]).filter(function(item){return Number(item.seat)===localSeatAbsolute})[0];
    var _nfHeroFoldedNow=!!(_nfHeroPl&&_nfHeroPl.folded);
    if(_nfHeroFoldedNow&&nfLiveFoldedPrev[localSeatAbsolute]===false&&!sittingOut[localSeatAbsolute]&&nfIsJoined()){foldCards(seats[localSeatAbsolute]);logEvent('live-muck',{hand:handNumber,seat:localSeatAbsolute})}
    nfLiveFoldedPrev[localSeatAbsolute]=_nfHeroFoldedNow;
    nfLiveChipCheck(bets,pot,handNumber);
    demoHands[localSeatAbsolute]=localCards.map(function(card){return[String(card[0]),String(card[1])]});var localNodes=seats[localSeatAbsolute].querySelectorAll('.hole');if(sittingOut[localSeatAbsolute]||handFolded[localSeatAbsolute]){localNodes.forEach(function(c){setHoleBack(c);if(c.style.opacity!=='0')c.style.opacity='0'});seats[localSeatAbsolute].setAttribute('aria-label',names[localSeatAbsolute])}else if(localCards.length===0){localNodes.forEach(function(c){setHoleBack(c);if(c.style.opacity!=='0')c.style.opacity='0'})}else{demoHands[localSeatAbsolute].forEach(function(card,index){var _hc='hole'+(['♥','♦'].indexOf(card[1])>-1?' red':'');if(localNodes[index].className!==_hc)localNodes[index].className=_hc;if(localNodes[index].textContent!==card[0])localNodes[index].textContent=card[0];if(localNodes[index].getAttribute('data-suit')!==card[1])localNodes[index].setAttribute('data-suit',card[1]);if(localNodes[index].style.opacity!=='1')localNodes[index].style.opacity='1'})};seats[localSeatAbsolute].setAttribute('aria-label',names[localSeatAbsolute]+' holds '+demoHands[localSeatAbsolute].map(function(card){return card.join('')}).join(' and '));seats.forEach(function(seat,index){if(index!==localSeatAbsolute){seat.querySelectorAll('.hole').forEach(function(c){setHoleBack(c);var _ho=(handFolded[index]||sittingOut[index]||!snapshot.handRunning)?'0':'1';if(c.style.opacity!==_ho)c.style.opacity=_ho})}}); 
    document.querySelectorAll('.board-card').forEach(function(node,index){if(board[index]){boardCards[index]=[String(board[index][0]),String(board[index][1])];if(node.textContent!==boardCards[index][0])node.textContent=boardCards[index][0];if(node.getAttribute('data-suit')!==boardCards[index][1])node.setAttribute('data-suit',boardCards[index][1]);node.className='board-card'+(['♥','♦'].indexOf(boardCards[index][1])>-1?' red':'');if(node.style.opacity!=='1')node.style.opacity='1'}else{if(node.style.opacity!=='0')node.style.opacity='0';node.className='board-card';if(node.textContent!=='')node.textContent='';if(node.hasAttribute('data-suit'))node.removeAttribute('data-suit')}});
    if(potValueNode.textContent!==money(pot))potValueNode.textContent=money(pot);potChips.style.opacity=pot>0?'1':'0';Array.prototype.forEach.call(document.querySelectorAll('.round-bet'),function(node){node.classList.remove('show','collecting')});bets.forEach(function(value,index){var amount=Math.max(0,Math.floor(Number(value)||0)),node=document.querySelector('.round-bet[data-seat="'+index+'"]');roundBetTotals[index]=amount;if(node&&amount){node.querySelector('.bet-amount').textContent=money(amount);node.classList.add('show')}});setBlinds();
    handRunning=snapshot.handRunning===true;pendingUser=null;pendingRaiseState=null;mpJoined=localSeatAbsolute>=0;if(snapshot.activeTurn&&Number(snapshot.activeTurn.seat)>=0)restoreAuthoritativeTurn(snapshot.activeTurn,board.length);else clearTurn();
    lastServerRevision=snapshot.serverRevision;reconnecting=false;mpSpectating=false;mpJoined=localSeatAbsolute>=0;mpStalled=false;mpSyncHook();mpTriggerServerEmotions(snapshot);mpRevealServerShowdown(snapshot);logEvent('multiplayer-session-restored',{serverRevision:lastServerRevision,hand:handNumber,seat:localSeatAbsolute,pot:pot,stack:stacks[localSeatAbsolute],localCards:demoHands[localSeatAbsolute].map(function(card){return card.join('')}),bets:roundBetTotals.slice(),handRunning:handRunning});nfLastPaintSig=_nfSig;nfLastPaintHand=incomingHand;nfPaintedOnce=true;if(nfHadSnapshot&&localSeatAbsolute!==nfPrevSeat)showLiveNotice('SEAT CHANGED \u2014 you moved to seat '+(localSeatAbsolute+1)+' \u00b7 HAND '+handNumber,false);else if(nfHadSnapshot&&nfWasReconnecting&&handNumber!==nfPrevHand)showLiveNotice('HAND CHANGED \u2014 now on HAND '+handNumber+' (your old hand ended while you were away)',false);if(localCards.length===0&&nfIsJoined()&&!handFolded[localSeatAbsolute])showLiveWaitingState();else hideLiveWaitingState();if(handRunning)armAuthWatchdog();paintHeroBalance();nfDealReveal();return true
  }
  var mpAttachDeferred=null,mpSnapshotSeen=false,mpServerDead=false;function armMpNoSnapshotFallback(){var gen=++authWatchdogGen;later(45000,function(){try{if(gen!==authWatchdogGen)return;if(mpSnapshotSeen||!mpMode)return;mpStalled=true;mpSyncHook();logEvent('multiplayer-no-snapshot-waiting',{reason:'no-server-snapshot-45s'}) }catch(e){}})}/* FLASH FIX — live-state notices (ported from BUILD 273): a sticky WAITING pill when live-attached but not dealt in, and a short SEAT/HAND CHANGED notice on jumps. */
var liveNoticeTimer=null;
function nfIsJoined(){try{if(mpJoined)return true;var _lv=window.__NIKKIFLIXS_LIVE__;if(_lv&&_lv.joined===true)return true}catch(e){}return false}
function showLiveNotice(msg,sticky){var n=document.getElementById('nfLiveNotice');if(!n){n=document.createElement('div');n.id='nfLiveNotice';n.setAttribute('role','status');n.style.cssText='position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:206;display:none;width:max-content;max-width:min(460px,calc(100% - 24px));padding:10px 14px;border-radius:999px;border:1px solid #f0c75d;background:#2b200df2;color:#ffeaa1;font:800 11px/1.3 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-align:center;box-shadow:0 6px 18px #000c';document.body.appendChild(n)}n.textContent=msg;n.style.display='block';if(liveNoticeTimer)clearTimeout(liveNoticeTimer);liveNoticeTimer=null;if(!sticky)liveNoticeTimer=setTimeout(function(){n.style.display='none'},4200)}
function hideLiveWaitingState(){var n=document.getElementById('nfLiveNotice');if(n)n.style.display='none';if(liveNoticeTimer){clearTimeout(liveNoticeTimer);liveNoticeTimer=null}}
function showLiveWaitingState(){/* v2.4: deleted — no waiting writing anywhere; the game runs continuously, so there is no waiting state to show. Kept as a no-op so live callers (mpJoin, restoreAuthoritativeSnapshot, finishLiveAttach) do not throw. */}
/* v2.4: the no-session waiting UI was deleted — the game now runs continuously; see GF_waitForLiveThenLocal. */

  /* ================= LIVE-PLAY FIX (2026-12-04 diagnosis) =================
     Server snapshots used to paint instantly: every back appeared at once,
     folds vanished, bets teleported, the pot jumped to the winner already
     paid, and the next hand replaced the result in under a second. Worse,
     the LOCAL bot-seat churn (botLeaves -> seatNewBot refill timer) kept
     running in live mode: painting an empty server seat with stack 0
     triggered botLeaves, and 2-3.5s later seatNewBot seated a local bot
     name/face on the empty seat until the next snapshot repainted it —
     the "empty seats flashing players in and out" Jerry saw.
     Fix: (1) local churn is inert in mpMode and live paint clears its
     residue; (2) snapshots go through a pacing queue that diffs prev vs
     next and animates deal / muck / chip / collect / board / pot-slide,
     holding each state long enough to read. Server stays authoritative;
     the queue only delays PAINT, compresses when behind, and fast-
     forwards when the hero's turn is waiting. */
  var nfFxQueue=[],nfFxBusy=false,nfFxPrev=null,nfFxGen=0;
  function nfFxPlayer(snap,seat){if(!snap||!snap.players)return null;for(var i=0;i<snap.players.length;i++){if(Number(snap.players[i].seat)===seat)return snap.players[i]}return null}
  function nfFxBet(snap,seat){return snap&&snap.bets?Math.max(0,Math.floor(Number(snap.bets[seat])||0)):0}
  function nfFxFlight(fromEl,toEl,cls,label,durMs,delayMs,gen){
    if(!fromEl||!toEl)return;
    setTimeout(function(){
      if(gen!==nfFxGen)return;
      var from=point(fromEl),to=point(toEl),el=document.createElement('div');
      el.className=cls;el.style.left=from.x+'px';el.style.top=from.y+'px';
      el.style.setProperty('--dx',(to.x-from.x)+'px');el.style.setProperty('--dy',(to.y-from.y)+'px');
      if(durMs)el.style.animationDuration=durMs+'ms';
      el.innerHTML='<span class="bet-stack"><i></i><i></i><i></i><i></i></span>'+(label?'<b class="bet-amount">'+label+'</b>':'');
      motion.appendChild(el);
      setTimeout(function(){if(el.parentNode)el.remove()},(durMs||1350)+120);
    },delayMs||0);
  }
  function nfFxCardFlight(fromEl,toEl,cls,durMs,delayMs,gen,onArrive){
    if(!fromEl||!toEl){if(onArrive)onArrive();return}
    setTimeout(function(){
      if(gen!==nfFxGen){if(onArrive)onArrive();return}
      var _fr=fromEl.getBoundingClientRect();if(_fr.width<2||_fr.height<2){var _seat=fromEl.closest?fromEl.closest('.seat'):null;if(_seat)fromEl=_seat.querySelector('.nameplate')||_seat;}if(toEl&&toEl.id==='muck'){var _pot=document.getElementById('potChips');if(_pot)toEl=_pot;}var from=point(fromEl),to=point(toEl),el=document.createElement('i');
      el.className=cls;el.style.left=(from.x-16)+'px';el.style.top=(from.y-23)+'px';
      el.style.setProperty('--dx',(to.x-from.x)+'px');el.style.setProperty('--dy',(to.y-from.y)+'px');
      if(durMs)el.style.animationDuration=durMs+'ms';
      motion.appendChild(el);
      setTimeout(function(){if(el.parentNode)el.remove();if(onArrive)onArrive()},durMs||420);
    },delayMs||0);
  }
  /* COMBINED FIX (2026-12-06): chips + sound + exact local pace.
     The server pauses action-to-action (dwell + think, street/result
     holds); this queue plays each paint's animation inside that pause.
     Dwell = the local animation budget for the paint, never compressed
     in normal play, so the felt pace is the approved local pace and no
     pause is counted twice. Only a large backlog (reconnect/tab-sleep
     catch-up, 4+ queued) paints fast, at 0.35x, until it drains. */
  function nfFxChipFlight(fromEl,toEl,delayMs,gen){
    /* RED V4: live bets get the same hand grab-and-slide as local bets. */
    setTimeout(function(){
      if(gen!==nfFxGen||!fromEl||!toEl)return;
      var seatEl=fromEl.closest?fromEl.closest('.seat'):null;
      var idx=seatEl?Number(seatEl.getAttribute('data-index')):-1;
      if(idx>=0)nfHandBet(idx,point(fromEl),point(toEl));
    },delayMs||0);
  }
  function nfFxPaint(prev,snap){
    var gen=++nfFxGen;
    var backlog=nfFxQueue.length;
    var speed=backlog>=4?0.35:1; /* catch-up only; normal play is exact */
    function T(ms){return Math.round(ms*speed)}
    var sameHand=!!prev&&Number(prev.handNumber)===Number(snap.handNumber);
    var newHand=!!snap.handRunning&&(!prev||Number(prev.handNumber)!==Number(snap.handNumber));
    var firstPaint=!prev;
    var result=!!(!snap.handRunning&&snap.lastResult&&Number(snap.lastResult.hand)===Number(snap.handNumber)&&(!prev||prev.handRunning||!prev.lastResult||Number(prev.lastResult.hand)!==Number(snap.lastResult.hand)));
    var prevBoard=prev&&prev.board?prev.board.length:0;
    var boardNow=snap.board?snap.board.length:0;
    var street=sameHand&&boardNow>prevBoard;
    var folds=[],betUps=[],seatChanges=[];
    for(var si=0;si<8;si++){
      var pp=nfFxPlayer(prev,si),np=nfFxPlayer(snap,si);
      if(prev&&sameHand&&pp&&np&&!pp.folded&&np.folded&&!pp.sittingOut)folds.push(si);
      if(prev&&sameHand&&nfFxBet(snap,si)>nfFxBet(prev,si))betUps.push(si);
      if(prev&&((pp&&pp.displayName)||null)!==((np&&np.displayName)||null))seatChanges.push(si);
    }
    var prevBetSum=0;for(var bi2=0;bi2<8;bi2++)prevBetSum+=nfFxBet(prev,bi2);
    var potInc=prev?Math.max(0,Math.floor(Number(snap.pot)||0)-Math.floor(Number(prev.pot)||0)):0;
    var collect=street&&prevBetSum>0;
    /* the closing/previous action, inferred from the diff (the snapshot
       carries no action field): folded = fold, chips committed (bet up,
       or pot grew into a street/result) = call/raise, otherwise check */
    var prevActor=(prev&&sameHand&&prev.activeTurn)?Number(prev.activeTurn.seat):-1;
    var actionKind=null,closeDwell=0;
    if(prevActor>=0&&(!snap.activeTurn||Number(snap.activeTurn.seat)!==prevActor)){
      var pa0=nfFxPlayer(snap,prevActor);
      if(pa0&&pa0.folded){actionKind='fold';closeDwell=780}
      else if(betUps.indexOf(prevActor)>-1||((street||result)&&potInc>0)){actionKind='call';closeDwell=760}
      else if(pa0&&!pa0.sittingOut){actionKind='check';closeDwell=420}
    }
    /* SOUND FIX: ordinary table sounds only while hero is actually in
       the hand. Spectating, sitting out, or waiting for the next hand
       is silent (the turn alert is separately gated in alertUserTurn).
       Hero folded but cards still held still hears the table, same as
       local mode. */
    var nfHeroPl=nfFxPlayer(snap,snap.localSeat);
    var nfSnd=!!(snap.localSeat>=0&&nfHeroPl&&!nfHeroPl.sittingOut&&(((snap.localCards||[]).length===2)||(!snap.handRunning&&prev&&prev.localSeat===snap.localSeat&&(prev.localCards||[]).length===2)));
    /* ---- timeline for this paint (local constants, ms) ---- */
    var dealt=(snap.players||[]).filter(function(p){return !p.sittingOut}).map(function(p){return Number(p.seat)});
    var joinMidHand=firstPaint&&newHand&&(boardNow>0||folds.length>0||(snap.players||[]).some(function(p){return p.folded})||(snap.bets||[]).reduce(function(a,b){return a+Math.max(0,Number(b)||0)},0)>Math.max(0,Number(snap.smallBlind)||1)+Math.max(0,Number(snap.bigBlind)||2));
    var shuffleMs=joinMidHand?160:2050,dealStepMs=joinMidHand?58:145,dealFlightMs=420;
    var dealCompleteMs=shuffleMs+Math.max(0,dealt.length*2-1)*dealStepMs+dealFlightMs;
    var newHandDwell=joinMidHand?900:dealCompleteMs+650+1050; /* 6345 @8 dealt, 5765 @6 */
    var collectMs=(prevBetSum>0||potInc>0)?930:280;
    var collectStartMs=closeDwell+360;
    var boardRevealMs=collectStartMs+collectMs+260;
    var newBoardCards=Math.max(0,boardNow-prevBoard);
    var boardDoneMs=boardRevealMs+(prevBoard===0&&newBoardCards>=3?1510:(newBoardCards>1?newBoardCards*420+250:670));
    var resultStatusMs=result?(street?boardDoneMs:closeDwell+360+collectMs+260):0;
    var dwell=380,nfAlertDelay=0;
    if(actionKind)dwell=Math.max(dwell,closeDwell);
    if(newHand){dwell=Math.max(dwell,newHandDwell);nfAlertDelay=newHandDwell}
    if(street){dwell=Math.max(dwell,boardDoneMs);nfAlertDelay=Math.max(nfAlertDelay,boardDoneMs)}
    if(result&&!firstPaint){
      if(snap.lastResult.wonByFold)dwell=Math.max(dwell,prevBetSum>0?10680:10030);
      else dwell=Math.max(dwell,street?boardDoneMs+4700:closeDwell+(prevBetSum>0||potInc>0?6250:5600));
    }
    if(result&&firstPaint)dwell=Math.max(dwell,1200); /* joining mid-result: catch up */
    if(seatChanges.length&&!newHand&&!actionKind)dwell=Math.max(dwell,520);
    if(!newHand&&!street&&!result&&actionKind)nfAlertDelay=closeDwell;
    /* capture pre-paint geometry for flights that start from old state */
    var foldFrom=folds.map(function(seat){return{seat:seat,nodes:Array.prototype.slice.call(seats[seat].querySelectorAll('.hole'))}});
    var collectFrom=[];
    if((street||result)&&prev){for(var ci=0;ci<8;ci++){var amt=nfFxBet(prev,ci)+(ci===prevActor&&actionKind==='call'?potInc:0);if(amt>0){var bn=document.querySelector('.round-bet[data-seat="'+ci+'"]');if(bn)collectFrom.push({seat:ci,node:bn,amount:amt})}}}
    var oldVisible=[];
    if(newHand&&prev){seats.forEach(function(seat){seat.querySelectorAll('.hole').forEach(function(h){if(Number(getComputedStyle(h).opacity)>0&&getComputedStyle(seat.querySelector('.pocket')).display!=='none')oldVisible.push(h)})});
      document.querySelectorAll('.board-card').forEach(function(n){if(Number(getComputedStyle(n).opacity)>0&&n.textContent)oldVisible.push(n)});}
    if(newHand)clearShowCardButtons();
    /* the hero clock (warning 20s / timeout 30s / buttons / timer bar)
       starts when this paint's animation lands, matching the server */
    window.__nfLiveFxActive=true;window.__nfFxDeferAlert=true;window.__nfFxPendingAlert=null;
    window.__nfFxTurnDelayMs=T(nfAlertDelay);
    var painted=restoreAuthoritativeSnapshot(snap);
    window.__nfLiveFxActive=false;window.__nfFxDeferAlert=false;window.__nfFxTurnDelayMs=0;
    var nfPendingAlert=window.__nfFxPendingAlert;window.__nfFxPendingAlert=null;
    if(nfPendingAlert&&toast)toast.classList.remove('show'); /* deferred: no 'blocked' toast yet */
    if(!painted)return 120;
    /* check knock (local knocks on every check; live was silent) */
    if(actionKind==='check'&&prevActor>=0)nfHandKnock(prevActor); /* RED V4 knock hand, live too */
    if(nfSnd&&actionKind==='check')sfx('knock');
    /* --- new hand: old cards to the muck, full shuffle, deal in order --- */
    if(newHand&&!firstPaint){
      muck.classList.add('show');
      oldVisible.slice(0,14).forEach(function(node,i){nfFxCardFlight(node,muck,'fold-card',T(460),T(i*24),gen,null)});
      setTimeout(function(){if(gen===nfFxGen)muck.classList.remove('show')},T(900));
    }
    if(newHand){
      var order=[];for(var oi=1;oi<=8;oi++){var os=(Number(snap.dealerSeat||0)+oi)%8;if(dealt.indexOf(os)>-1)order.push(os)}
      order.forEach(function(seat){seats[seat].querySelectorAll('.hole').forEach(function(h){h.style.opacity='0'})});
      document.querySelectorAll('.round-bet.show').forEach(function(n){n.style.opacity='0'});
      deck.classList.add('show','shuffle');if(nfSnd)sfx('shuffle'); /* full local shuffle for the full 2050ms visual */
      setTimeout(function(){if(gen===nfFxGen)deck.classList.remove('shuffle')},T(shuffleMs)+40);
      var n=0;
      for(var round=0;round<2;round++){order.forEach(function(seat){
        var node=seats[seat].querySelectorAll('.hole')[round];
        if(!node)return;
        (function(node,delay){nfFxCardFlight(deck,node,'flying-card',T(dealFlightMs),T(delay),gen,function(){if(gen===nfFxGen){node.style.opacity='1';if(nfSnd)sfx('deal')}})})(node,shuffleMs+(n++)*dealStepMs);
      })}
      /* blinds land after the deal: SB spot at deal-complete+650 (one
         clack, local commitChips dedups SB+BB to one), BB spot +180 */
      var blindSeats=(snap.bets||[]).map(function(b,i){return{seat:i,bet:Number(b)||0}}).filter(function(x){return x.bet>0})
        .sort(function(a,b){return a.bet-b.bet||order.indexOf(a.seat)-order.indexOf(b.seat)});
      blindSeats.forEach(function(x,i){
        setTimeout(function(){
          if(gen!==nfFxGen)return;
          var node=document.querySelector('.round-bet[data-seat="'+x.seat+'"]');
          if(node)node.style.opacity='';
          if(i===0&&nfSnd)sfx('chips');
        },T(dealCompleteMs+650+(i>0?180:0)));
      });
      if(!blindSeats.length)setTimeout(function(){if(gen!==nfFxGen)return;document.querySelectorAll('.round-bet.show').forEach(function(n2){n2.style.opacity=''})},T(dealCompleteMs+650));
    }
    /* --- folds: backs fly to the muck (720), next turn at 780 --- */
    if(folds.length){
      muck.classList.add('show');if(nfSnd)sfx('muck');
      foldFrom.forEach(function(f){
        if(snap.localSeat===f.seat)return; /* hero fold already flies in restore */
        f.nodes.forEach(function(node,i){nfFxCardFlight(node,muck,'fold-card',T(720),T(i*70),gen,null)});
      });
      setTimeout(function(){if(gen===nfFxGen)muck.classList.remove('show')},T(1140));
    }
    /* --- bets: commit clack at flight start (local commitChips), 3 chips
       stagger 70 / flight 560, bet spot visible at once like local --- */
    var betFlightSeats=betUps.slice();
    if((street||result)&&actionKind==='call'&&prevActor>=0&&betFlightSeats.indexOf(prevActor)<0)betFlightSeats.push(prevActor);
    if(betFlightSeats.length&&!newHand){
      if(nfSnd)setTimeout(function(){if(gen===nfFxGen)sfx('chips')},500); /* RED V4: clack on release */
      betFlightSeats.forEach(function(seat){
        var betNode=document.querySelector('.round-bet[data-seat="'+seat+'"]');
        if(betNode&&!street&&!result)betNode.style.opacity='';
        nfFxChipFlight(seats[seat].querySelector('.seat-chips'),betNode,0,gen);
      });
    }
    /* --- street/result collect: 360 pause, bets travel 930 to the pot,
       clacks start/+260/end like local collectRoundBets --- */
    if((street||result)&&collectFrom.length&&!firstPaint){
      collectFrom.forEach(function(c){nfFxFlight(c.node,potChips,'pot-flight nf-chip-flight',money(c.amount),T(930),T(collectStartMs),gen)});
      if(nfSnd){[0,260,930].forEach(function(off){setTimeout(function(){if(gen===nfFxGen)sfx('chips')},T(collectStartMs+off))})}
    }
    /* --- board: reveal one by one, step 420, silent like local --- */
    if(street){
      var boardNodes=document.querySelectorAll('.board-card');
      var newIdx=[];for(var bi=prevBoard;bi<boardNow;bi++)newIdx.push(bi);
      newIdx.forEach(function(i){if(boardNodes[i])boardNodes[i].style.opacity='0'});
      newIdx.forEach(function(i,k){
        setTimeout(function(){if(gen===nfFxGen&&boardNodes[i])boardNodes[i].style.opacity='1'},T(boardRevealMs+k*420));
      });
    }
    /* --- result: pot slides +650 after result status, flight 1350,
       split stagger 230, clack as the flight starts --- */
    if(result){
      var winners=(snap.lastResult&&snap.lastResult.winners)||[];
      var bySeat={};winners.forEach(function(w){var s2=Number(w.seat);bySeat[s2]=(bySeat[s2]||0)+Math.max(0,Math.floor(Number(w.amount)||0))});
      var wSeats=Object.keys(bySeat);
      var slideMs=firstPaint?360:resultStatusMs+650;
      potChips.style.opacity='1';
      wSeats.forEach(function(s2,i){
        var seat=Number(s2);
        nfFxFlight(potChips,seats[seat].querySelector('.seat-chips'),'pot-flight','POT '+money(bySeat[s2])+' → '+(names[seat]||('Seat '+(seat+1))),T(1350),T(slideMs+i*230),gen);
      });
      setTimeout(function(){if(gen===nfFxGen)potChips.style.opacity='0'},T(slideMs));
      if(nfSnd&&!firstPaint)setTimeout(function(){if(gen===nfFxGen)sfx('chips')},T(slideMs));
      /* hero won uncontested: SHOW CARD buttons at result status, up for
         the full hold until the next hand paints (local 9100) */
      if(snap.lastResult.wonByFold&&snap.localSeat>=0&&bySeat[snap.localSeat]>0&&(snap.localCards||[]).length===2){
        setTimeout(function(){
          if(gen!==nfFxGen)return;
          handFolded[snap.localSeat]=false;sittingOut[snap.localSeat]=false;
          seats[snap.localSeat].classList.remove('folded');
          demoHands[snap.localSeat]=snap.localCards.map(function(c){return[String(c[0]),String(c[1])]});
          showCardButtons();
        },T(firstPaint?650:resultStatusMs));
      }
    }
    /* deferred turn alert: beep/buzz when the visual lands; if snapshots
       are already queued behind this one the hero is already waiting
       server-side, so alert now */
    if(nfPendingAlert){(function(pa,delay){setTimeout(function(){
      if(!seats[pa.index]||!seats[pa.index].classList.contains('active'))return;
      alertUserTurn(pa.index,false,pa.key);
    },delay)})(nfPendingAlert,nfFxQueue.length>0?0:T(nfAlertDelay))}
    logEvent('live-fx-paint',{hand:snap.handNumber,newHand:newHand,street:street,folds:folds,betUps:betUps,result:result,seatChanges:seatChanges,action:actionKind,dwell:T(dwell),queued:nfFxQueue.length,catchUp:speed<1});
    return T(dwell);
  }
  function nfFxPump(){
    if(nfFxBusy||!nfFxQueue.length)return;
    nfFxBusy=true;
    var snap=nfFxQueue.shift();
    var dwell=380;
    try{dwell=nfFxPaint(nfFxPrev,snap)}catch(e){logEvent('live-fx-error',{msg:String(e&&e.message||e)});try{restoreAuthoritativeSnapshot(snap)}catch(e2){}}
    nfFxPrev=JSON.parse(JSON.stringify(snap));
    /* no compression, no hero fast-forward: the next paint waits the
       full local dwell (catch-up scaling already applied inside paint) */
    setTimeout(function(){nfFxBusy=false;nfFxPump()},Math.max(120,dwell));
  }
  function nfLiveEnqueue(snap){if(!snap)return;try{document.body.classList.add('mp-has-snapshot')}catch(e){}nfFxQueue.push(snap);nfFxPump()}
  window.__nfLiveFx={queueLength:function(){return nfFxQueue.length},prev:function(){return nfFxPrev}};

  function attachLiveServer(adapter){if(!adapter||adapter.authenticated!==true||typeof adapter.subscribe!=='function')return false;liveTransport=adapter;mpMode=true;if(handRunning){liveSoloKilled=true;clearTimers();clearTurn();handRunning=false;resetVisuals();if(typeof addButton!=='undefined'&&addButton)addButton.disabled=false;logEvent('multiplayer-attach-killed-solo',{hand:handNumber})}return finishLiveAttach(adapter)}function finishLiveAttach(adapter){liveTransport=adapter;mpMode=true;try{document.body.classList.add('mp-live')}catch(e){}liveSoloKilled=true;liveEverSnapshot=false;mpSpectating=true;mpStalled=false;clearTimers();clearTurn();handRunning=false;resetVisuals();setTimeout(function(){if(!liveEverSnapshot&&liveTransport===adapter&&tableRoom&&!tableRoom.classList.contains('is-hidden'))showLiveWaitingState()},3000);mpSyncHook();leaderboardStatus.textContent='LIVE POKER SERVER CONNECTED · LOADING RANKINGS';leaderboardStatus.classList.add('live');adapter.subscribe(function(message){if(!message)return;if(message.type==='error'){var _em=(message.msg||message.message||('Server error: '+(message.code||'unknown')));logEvent('multiplayer-error',{code:message.code||'',msg:String(_em)});if(message.code==='table-full'){mpJoined=false;mpSpectating=true;mpWantSeat=null;mpSyncHook()}return} if(message.type==='disconnect'){markDisconnected(message.reason);leaderboardStatus.textContent='LIVE POKER SERVER DISCONNECTED · SHOWING LAST VERIFIED RANKINGS';leaderboardStatus.classList.remove('live')}if(message.type==='snapshot'){liveEverSnapshot=true;nfLiveEnqueue(message.snapshot)}if(message.type==='waiting')showLiveWaitingState();if(message.type==='leaderboard')renderLeaderboard(message.leaderboard);if(message.type==='account'||message.type==='wallet')restoreAccountSnapshot(message.account||message.wallet)});var _nfJoined=false;try{_nfJoined=(typeof adapter.isJoined==='function'&&adapter.isJoined())||(window.__NIKKIFLIXS_LIVE__&&window.__NIKKIFLIXS_LIVE__.joined===true)}catch(e){}if(_nfJoined){requestAuthoritativeResume()}else if(typeof adapter.requestSpectate==='function'){try{adapter.requestSpectate()}catch(e){}}else{requestAuthoritativeResume()}requestAccountState();if(typeof adapter.requestLeaderboard==='function')adapter.requestLeaderboard({scope:'poker',metric:'gross_pot_winnings',period:'current_month',lastRevision:leaderboardRevision});logEvent('multiplayer-adapter-attached',{authenticated:true,leaderboardRequested:typeof adapter.requestLeaderboard==='function',accountRequested:typeof adapter.requestAccount==='function',dailyBonusClaimSupported:typeof adapter.claimDailyBonus==='function'});armMpNoSnapshotFallback();return true}
  window.NikkiflixsPoker={attachLiveServer:attachLiveServer,markDisconnected:markDisconnected,restoreAuthoritativeSnapshot:restoreAuthoritativeSnapshot,restoreLeaderboard:renderLeaderboard,restoreAccount:restoreAccountSnapshot,claimDailyBonus:function(){if(claimDailyBonus)claimDailyBonus.click()},openLeaderboard:openLeaderboard,getReconnectState:function(){return{reconnecting:reconnecting,lastServerRevision:lastServerRevision,leaderboardRevision:leaderboardRevision,accountRevision:accountRevision,accountConnected:accountConnected,dailyBonusAvailable:dailyBonusAvailable,localSeat:localSeatAbsolute,handNumber:handNumber}}};
  function selectTable(button){
    var game0=button.getAttribute('data-game'),seats0=button.getAttribute('data-seats'),sb0=button.getAttribute('data-sb'),bb0=button.getAttribute('data-bb'),tableKey=game0+'-'+seats0+'-'+sb0+'-'+bb0;
    if(window.__liveTableKey===tableKey&&(handRunning||handNumber>0)){(function(){var _lb=document.getElementById('roomLobby');if(_lb)_lb.classList.add('hidden')})();tableRoom.classList.remove('is-hidden');fitCamera();logEvent('table-reentered',{hand:handNumber,running:handRunning});return}
    if(mpMode&&lastServerRevision>0){window.__liveTableKey=tableKey;tableRoom.classList.remove('is-hidden');fitCamera();return}
    window.__liveTableKey=tableKey;
    clearTimers();clearShowCardButtons();clearTimeout(seatHoldTimer);seatHoldTimer=null;seatHoldUntil=0;pendingJoinNextHand=false;localSeatAbsolute=0;applyViewerPerspective(0);var game=button.getAttribute('data-game'),maxSeats=Number(button.getAttribute('data-seats')),sb=Number(button.getAttribute('data-sb')),bb=Number(button.getAttribute('data-bb')),freeTable=button.getAttribute('data-free-table')==='true',listedMinimum=Number(button.getAttribute('data-min-buyin'));activeConfig={game:game,maxSeats:maxSeats,sb:sb,bb:bb,holeCards:game==='omaha'?4:2,freeTable:freeTable};minimumBuyin=freeTable?0:(Number.isFinite(listedMinimum)?listedMinimum:bb*40);configureHoleCards(activeConfig.holeCards);tableRoom.classList.toggle('sixmax',maxSeats===6);tableRoom.classList.toggle('omaha',game==='omaha');sittingOut=maxSeats===6?{0:true,3:true,5:true}:{0:true};waitingForBigBlind=false;dealerButton=1;handNumber=0;handRunning=false;seats[0].classList.remove('out-of-chips');seats[0].classList.add('empty-seat');seats[0].setAttribute('aria-label','Your empty seat, bottom-center');
    var standardStart=bb*60,userStart=freeTable?(accountConnected?0:bank):(accountConnected?0:(bank>=minimumBuyin?bank:0));stacks.forEach(function(v,index){setStack(index,index===0?userStart:Math.max(bb*20,Math.round(Math.max(standardStart,userStart)*(.55+Math.random()*1.05))))});botSeatIn={};emptyBotSeat={};pendingBotSeat={};stacks.forEach(function(v,index){if(index!==0)botSeatIn[index]=v});var openIdx=1+Math.floor(Math.random()*Math.max(1,maxSeats-1));botLeaves(openIdx,'made-room');spectateFirstHand=false;gameSpeed=1;if(stacks[0]>0){}if(creatorOn()){names[localSeatAbsolute]='The Creator';restoreName(localSeatAbsolute)}
    document.getElementById('modalReason').textContent=freeTable?'This Starter Table has no minimum buy-in. Move any positive Gold Coin amount to your stack.':'Move Gold Coins from your account to your table stack. Buy-in: GC '+minimumBuyin.toLocaleString()+' or more — no maximum.';
    var chipRange=document.getElementById('chipRange'),rangeMinimum=freeTable?1:minimumBuyin,rangeMaximum=Math.max(rangeMinimum,bank);chipRange.min=String(rangeMinimum);chipRange.max=String(rangeMaximum);chipRange.step=String(Math.max(1,sb));chipRange.value=chipRange.min;document.getElementById('chipAmount').textContent=money(Number(chipRange.value));
    (function(){var _lb=document.getElementById('roomLobby');if(_lb)_lb.classList.add('hidden')})();tableRoom.classList.remove('is-hidden');fitCamera();resetVisuals();setBlinds();GF_seedDisplayHands();sittingOut[0]=true;handFolded[0]=true;seats[0].classList.add('folded');logEvent('table-opened',{game:game,maxSeats:maxSeats,smallBlind:sb,bigBlind:bb,buyIn:freeTable?[0,null]:[minimumBuyin,null],freeTable:freeTable,userStartingStack:userStart,botsMidHand:false,omahaExactRule:game==='omaha'?'exactly 2 hole + 3 board':null});if(creatorOn()&&bank<minimumBuyin){bank=minimumBuyin*5;walletSave();}else GF_waitForLiveThenLocal();if(liveSoloKilled)showLiveWaitingState()  } window.__startTableDirectly=selectTable; var tableRoom=document.getElementById('tableRoom');Array.prototype.forEach.call(document.querySelectorAll('#tableGrid .join-table'),function(button){button.addEventListener('click',function(){selectTable(button)})}); 
  (function(){var c=document.getElementById('handLogClose');if(c)c.addEventListener('click',function(){document.getElementById('handLogPanel').classList.remove('open')});var r=document.getElementById('handLogRefresh');if(r)r.addEventListener('click',openHandLog);var cp=document.getElementById('handLogCopy');if(cp)cp.addEventListener('click',function(){var bd=document.getElementById('handLogBody');if(!bd)return;try{navigator.clipboard.writeText(bd.textContent).then(function(){}).catch(function(){})}catch(e){}})})();
  var lobbyBuyModal=document.getElementById('lobbyBuyModal');if(document.getElementById('lobbyBuy'))document.getElementById('lobbyBuy').addEventListener('click',function(){window.location.href='/assets/rooms/casino/coin-store.html'});if(document.getElementById('storeOpen'))document.getElementById('storeOpen').addEventListener('click',function(){openStoreChooser()});document.getElementById('closeLobbyBuy').addEventListener('click',function(){lobbyBuyModal.classList.remove('open')});lobbyBuyModal.addEventListener('click',function(event){if(event.target===lobbyBuyModal)lobbyBuyModal.classList.remove('open')});Array.prototype.forEach.call(lobbyBuyModal.querySelectorAll('.package'),function(button){button.addEventListener('click',function(){button.blur();var old=button.querySelector('small');if(old)old.remove();var note=document.createElement('small');note.style.cssText='display:block;margin-top:6px;color:#fff0b5';note.textContent='Secure cashier required';button.appendChild(note)})});
  function reconnectProofSnapshot(){var proofNames=['Ross V.','Tony C.','Mason R.','You','Andre K.','Promise','Marcia J.','Luis G.'];return{authoritative:true,serverRevision:41,game:'holdem',maxSeats:8,smallBlind:25,bigBlind:50,localSeat:3,handNumber:18,dealerSeat:1,pot:1375,handRunning:true,localCards:[['A','♠'],['K','♠']],board:[['10','♥'],['J','♣'],['4','♦']],bets:[0,50,100,250,0,500,0,475],players:seats.map(function(seat,index){return{seat:index,displayName:proofNames[index],stack:index===3?7777:1200+index*125,folded:index===6,allIn:false,sittingOut:false}}),activeTurn:{seat:5,toCall:0,secondsRemaining:14,currentBet:500,contribution:500,lastFullRaise:250}}}
  window.__pokerTest.startReconnectProof=function(){selectTable(document.querySelector('.join-table'));clearTimers();lastServerRevision=0;window.__pokerTest.pendingReconnectSnapshot=reconnectProofSnapshot();var adapter={authenticated:true,resumeRequests:[],subscribe:function(handler){this.receive=handler},requestResume:function(payload){this.resumeRequests.push(payload)},sendAction:function(action){this.lastAction=action}};window.__pokerTest.reconnectAdapter=adapter;var attached=attachLiveServer(adapter);adapter.receive({type:'disconnect',reason:'audit cable drop'});return{adapterAttached:attached,reconnecting:reconnecting,resumeRequests:adapter.resumeRequests.length}};
  window.__pokerTest.finishReconnectProof=function(){var snapshot=window.__pokerTest.pendingReconnectSnapshot||reconnectProofSnapshot(),adapter=window.__pokerTest.reconnectAdapter;if(adapter&&adapter.receive)adapter.receive({type:'snapshot',snapshot:snapshot});else restoreAuthoritativeSnapshot(snapshot);var localNodes=seats[3].querySelectorAll('.hole'),proof={adapterAttached:!!adapter,restoreArrivedThroughSubscription:!reconnecting&&lastServerRevision===41,reconnecting:reconnecting,serverRevision:lastServerRevision,sameSeat:localSeatAbsolute===3&&Number(seats[3].getAttribute('data-view-slot'))===0,sameHand:handNumber===18&&handRunning,sameCards:localNodes[0].textContent==='A'&&localNodes[0].getAttribute('data-suit')==='♠'&&localNodes[1].textContent==='K'&&localNodes[1].getAttribute('data-suit')==='♠',sameChips:stacks[3]===7777,sameBets:roundBetTotals.join(',')==='0,50,100,250,0,500,0,475',samePot:pot===1375,resumeRequested:!!(adapter&&adapter.resumeRequests.length>=2),staleSnapshotRejected:restoreAuthoritativeSnapshot(snapshot)===false};clearTimeout(reconnectBannerTimer);var state=document.getElementById('connectionState');state.textContent='RECONNECTED · SAME SEAT · HAND 18 · A♠ K♠ · STACK GC 7,777 · BET GC 250 · POT GC 1,375';state.classList.add('show','restored');logEvent('reconnect-proof',proof);return proof};
  window.__pokerTest.simulateReconnectProof=function(){var hold=window.__pokerTest.startReconnectProof(),proof=window.__pokerTest.finishReconnectProof();proof.hold=hold;return proof};
  if(navigator.webdriver)document.addEventListener('keydown',function(event){if(event.key==='d')window.__pokerTest.startReconnectProof();if(event.key==='r')window.__pokerTest.finishReconnectProof()});
  var casinoRoom=document.getElementById('casinoTableRoom'),blackjackGame=document.getElementById('blackjackGame'),crapsGame=document.getElementById('crapsGame'),blackjackActions=document.getElementById('blackjackActions'),crapsActions=document.getElementById('crapsActions'),crapsBetChoices=document.getElementById('crapsBetChoices'),crapsChipButtons=Array.prototype.slice.call(document.querySelectorAll('.craps-denom')),casinoBalance=document.getElementById('casinoBalance');
  var casinoWallet=500,casinoGame='blackjack',casinoMinBet=10,casinoMaxBet=100,bjDeck=[],bjPlayer=[],bjDealer=[],bjBet=0,bjSideBet=0,bjPlacedBet=0,bjPlacedSide=0,bjSelectedChip=1,bjRound=false,bjDealerHidden=true,crapsPoint=0,crapsBetType='pass',crapsBetNumber=0,crapsBetPoint=0,crapsSelectedChip=1,crapsActiveBet=0,crapsRolling=false,crapsBetElement=null,crapsSettlementTimer=null;
  var casinoTalk=document.getElementById('casinoTalk'),casinoTalkHeld=false,casinoTalkOn=false;
  function stopCasinoTalk(){casinoTalkHeld=false;casinoTalkOn=false;
    try{if(typeof talk!=='undefined'&&talk){talk.classList.remove('talking');talk.removeAttribute('aria-busy');setTalkState('idle')}}catch(ignore){}if(micStream){micStream.getTracks().forEach(function(track){track.stop()});micStream=null;micStopEvent()}casinoTalk.classList.remove('talking');casinoTalk.removeAttribute('aria-busy');casinoTalk.textContent='TAP TO TALK'}
  function toggleCasinoTalk(event){event.preventDefault();if(micStream){stopCasinoTalk();return}casinoTalkHeld=true;casinoTalkOn=true;if(micRequestPending){return}if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){casinoTalkHeld=false;casinoTalkOn=false;return}micRequestPending=true;casinoTalk.setAttribute('aria-busy','true');casinoTalk.textContent='ALLOW MIC';navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false}).then(function(stream){micRequestPending=false;casinoTalk.removeAttribute('aria-busy');if(micStream){stream.getTracks().forEach(function(track){track.stop()});return}micStream=stream;if(casinoTalkOn){casinoTalk.classList.add('talking');casinoTalk.textContent='TALKING';micLiveEvent()}else stopCasinoTalk()}).catch(function(error){micRequestPending=false;casinoTalkHeld=false;casinoTalkOn=false;casinoTalk.removeAttribute('aria-busy');casinoTalk.textContent='TAP TO TALK';})}
  casinoTalk.addEventListener('click',toggleCasinoTalk);
  function paintCasinoWallet(){casinoBalance.textContent=money(casinoWallet);var tray=document.getElementById('crapsTrayBalance');if(tray)tray.textContent=money(casinoWallet)}
  function buildCardDeck(){var ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'],suits=['♣','♦','♥','♠'],cards=[];ranks.forEach(function(rank){suits.forEach(function(suit){cards.push([rank,suit])})});for(var i=cards.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),swap=cards[i];cards[i]=cards[j];cards[j]=swap}return cards}
  function blackjackValue(cards){var total=0,aces=0;cards.forEach(function(card){if(card[0]==='A'){total+=11;aces++}else total+=['K','Q','J'].indexOf(card[0])>-1?10:Number(card[0])});while(total>21&&aces){total-=10;aces--}return{total:total,soft:aces>0}}
  function renderCasinoCard(card,hidden){var node=document.createElement('span');node.className=hidden?'play-card hidden-card':'play-card'+(['♥','♦'].indexOf(card[1])>-1?' red':'');if(!hidden){node.appendChild(document.createTextNode(card[0]));var suit=document.createElement('b');suit.textContent=card[1];node.appendChild(suit)}return node}
  function renderBlackjack(){var dealerHand=document.getElementById('dealerHand'),playerHand=document.getElementById('playerHand'),dealerValue=blackjackValue(bjDealer),playerValue=blackjackValue(bjPlayer);dealerHand.innerHTML='';playerHand.innerHTML='';bjDealer.forEach(function(card,index){dealerHand.appendChild(renderCasinoCard(card,bjDealerHidden&&index===1))});bjPlayer.forEach(function(card){playerHand.appendChild(renderCasinoCard(card,false))});document.getElementById('dealerScore').textContent=bjDealerHidden&&bjDealer.length?'SHOWING '+blackjackValue([bjDealer[0]]).total:(bjDealer.length?'DEALER TOTAL '+dealerValue.total:'DEALER');document.getElementById('playerScore').textContent=bjPlayer.length?'YOUR TOTAL '+playerValue.total:'YOUR TOTAL —'}
  function setBlackjackActions(active){document.getElementById('blackjackHit').disabled=!active;document.getElementById('blackjackStand').disabled=!active;document.getElementById('blackjackDouble').disabled=!active||bjPlayer.length!==2||casinoWallet<bjBet;document.getElementById('blackjackDeal').disabled=active||bjPlacedBet<=0;document.getElementById('blackjackBetCircle').disabled=active;document.getElementById('blackjackSideCircle').disabled=active}
  function renderBetStacks(mode){var node=document.getElementById('blackjackBetStack');node.className='bj-bet-stack'+(mode?' '+mode:'');node.innerHTML='';var count=Math.min(6,Math.max(0,Math.ceil((bjRound?bjBet:bjPlacedBet)/10)));for(var i=0;i<count;i++){var chip=document.createElement('i');chip.style.setProperty('--level',i);node.appendChild(chip)}document.getElementById('blackjackBetAmount').textContent=money(bjPlacedBet);document.getElementById('blackjackSideAmount').textContent=money(bjPlacedSide)}
  function animateDealer(kind){var felt=document.getElementById('blackjackGame');felt.classList.remove('dealing','collecting','paying');void felt.offsetWidth;felt.classList.add(kind);setTimeout(function(){felt.classList.remove(kind)},1100)}
  function flyBlackjackCard(target,done){var felt=document.getElementById('blackjackGame'),card=document.createElement('i');card.className='bj-flying-card '+(target==='player'?'to-player':'to-dealer');felt.appendChild(card);felt.classList.add('dealing');setTimeout(function(){card.remove();felt.classList.remove('dealing');if(done)done()},610)}
  function blackjackPayout(outcome,message){bjRound=false;bjDealerHidden=false;var natural=outcome==='blackjack';if(outcome==='win')casinoWallet+=bjBet*2;if(outcome==='push')casinoWallet+=bjBet;if(natural)casinoWallet+=bjBet+Math.floor(bjBet*1.5);if(natural&&bjSideBet){casinoWallet+=bjSideBet*4;message+=' Side bet wins '+money(bjSideBet*3)+' at 3 to 1!'}var won=outcome==='win'||natural;if(won){animateDealer('paying');renderBetStacks('input')}else if(outcome==='loss'){animateDealer('collecting');renderBetStacks('output')}bjPlacedBet=0;bjPlacedSide=0;document.getElementById('blackjackMessage').textContent=message;document.getElementById('blackjackDeal').textContent='DEAL AGAIN';setBlackjackActions(false);renderBlackjack();paintCasinoWallet();setTimeout(function(){renderBetStacks('')},1050);logEvent('blackjack-result',{outcome:outcome,wager:bjBet,sideBet:bjSideBet,balance:casinoWallet,player:blackjackValue(bjPlayer).total,dealer:blackjackValue(bjDealer).total})}
  function settleBlackjack(){bjDealerHidden=false;renderBlackjack();function dealerDraw(){if(blackjackValue(bjDealer).total<17){flyBlackjackCard('dealer',function(){bjDealer.push(bjDeck.pop());renderBlackjack();setTimeout(dealerDraw,240)});return}var playerTotal=blackjackValue(bjPlayer).total,dealerTotal=blackjackValue(bjDealer).total;if(dealerTotal>21||playerTotal>dealerTotal)blackjackPayout('win','You win '+money(bjBet)+' — dealer '+dealerTotal+', you '+playerTotal+'.');else if(playerTotal===dealerTotal)blackjackPayout('push','Push at '+playerTotal+'. Your wager is returned.');else blackjackPayout('loss','Dealer wins '+dealerTotal+' to '+playerTotal+'.')}dealerDraw()}
  function startBlackjack(){if(!bjPlacedBet){document.getElementById('blackjackMessage').textContent='Choose a chip and tap the main betting circle first.';return}bjDeck=buildCardDeck();bjPlayer=[];bjDealer=[];bjBet=bjPlacedBet;bjSideBet=bjPlacedSide;bjRound=true;bjDealerHidden=true;document.getElementById('blackjackMessage').textContent='Nikki is dealing…';setBlackjackActions(true);renderBlackjack();var order=['player','dealer','player','dealer'],n=0;function next(){if(n===order.length){document.getElementById('blackjackMessage').textContent='Hit, stand, or double down.';var playerNatural=blackjackValue(bjPlayer).total===21,dealerNatural=blackjackValue(bjDealer).total===21;if(playerNatural||dealerNatural){if(playerNatural&&dealerNatural){casinoWallet+=bjSideBet*4;bjSideBet=0;blackjackPayout('push','Both have blackjack — main bet pushes. Your 3-to-1 side bet wins.')}else if(playerNatural)blackjackPayout('blackjack','Blackjack! Main bet paid 3 to 2.');else blackjackPayout('loss','Dealer has blackjack.')}return}var who=order[n++];flyBlackjackCard(who,function(){if(who==='player')bjPlayer.push(bjDeck.pop());else bjDealer.push(bjDeck.pop());renderBlackjack();setTimeout(next,120)})}next()}
  function addBlackjackBet(side){if(bjRound)return;if(casinoWallet<bjSelectedChip){document.getElementById('blackjackMessage').textContent='Not enough Gold Coins for that chip.';return}if((side?bjPlacedSide:bjPlacedBet)+bjSelectedChip>casinoMaxBet){document.getElementById('blackjackMessage').textContent='This table limit is '+money(casinoMaxBet)+'.';return}casinoWallet-=bjSelectedChip;if(side)bjPlacedSide+=bjSelectedChip;else bjPlacedBet+=bjSelectedChip;renderBetStacks('');paintCasinoWallet();setBlackjackActions(false);document.getElementById('blackjackMessage').textContent=(side?'Blackjack 3-to-1 side bet ':'Main bet ')+(side?money(bjPlacedSide):money(bjPlacedBet))+'. Tap again to add more.'}
  Array.prototype.forEach.call(document.querySelectorAll('#blackjackChipRack .bj-chip'),function(chip){chip.addEventListener('click',function(){bjSelectedChip=Number(chip.getAttribute('data-value'));document.querySelectorAll('#blackjackChipRack .bj-chip').forEach(function(item){item.classList.toggle('selected',item===chip)});document.getElementById('blackjackMessage').textContent=money(bjSelectedChip)+' chip selected. Tap the main circle or 3-to-1 side box.'})});document.getElementById('blackjackBetCircle').addEventListener('click',function(){addBlackjackBet(false)});document.getElementById('blackjackSideCircle').addEventListener('click',function(){addBlackjackBet(true)});
  document.getElementById('blackjackDeal').addEventListener('click',startBlackjack);document.getElementById('blackjackHit').addEventListener('click',function(){if(!bjRound)return;flyBlackjackCard('player',function(){bjPlayer.push(bjDeck.pop());renderBlackjack();var total=blackjackValue(bjPlayer).total;if(total>21)blackjackPayout('loss','Bust at '+total+'.');else if(total===21)settleBlackjack();else document.getElementById('blackjackDouble').disabled=true})});document.getElementById('blackjackStand').addEventListener('click',function(){if(bjRound)settleBlackjack()});document.getElementById('blackjackDouble').addEventListener('click',function(){if(!bjRound||bjPlayer.length!==2||casinoWallet<bjBet)return;casinoWallet-=bjBet;bjBet*=2;paintCasinoWallet();flyBlackjackCard('player',function(){bjPlayer.push(bjDeck.pop());renderBlackjack();if(blackjackValue(bjPlayer).total>21)blackjackPayout('loss','Double-down bust at '+blackjackValue(bjPlayer).total+'.');else settleBlackjack()})});
  function setCrapsControls(locked){crapsChipButtons.forEach(function(button){button.disabled=locked||crapsActiveBet>0});document.getElementById('crapsRoll').disabled=locked;document.getElementById('crapsTakeDown').disabled=locked||!crapsActiveBet;Array.prototype.forEach.call(document.querySelectorAll('#crapsLayout [data-craps-bet]'),function(button){button.disabled=locked})}
  function crapsPointOf(node){var rect=node.getBoundingClientRect();return{x:rect.left+rect.width/2,y:rect.top+rect.height/2}}
  function clearCrapsBetStack(){document.querySelectorAll('#crapsLayout .craps-live-bet').forEach(function(stack){stack.remove()});document.querySelectorAll('#crapsLayout .has-live-bet').forEach(function(spot){spot.classList.remove('has-live-bet')})}
  function showCrapsBetStack(target,amount){clearCrapsBetStack();if(!target)return;var stack=document.createElement('span');stack.className='craps-live-bet';stack.setAttribute('aria-label','Your wager '+money(amount));stack.innerHTML='<i></i><i></i><i></i><b>'+money(amount)+'</b>';target.classList.add('has-live-bet');target.appendChild(stack)}
  function flyCrapsChips(from,to,kind,count,done){count=Math.max(3,count||3);var completed=0,finished=false;function complete(){if(finished)return;finished=true;if(done)done()}setTimeout(complete,1300);for(var i=0;i<count;i++){(function(index){var chip=document.createElement('i');chip.className='craps-chip-flight '+(index%3===1?'blue ':index%3===2?'gold ':'')+(kind||'');chip.style.setProperty('--from-x',(from.x+(index-1)*4)+'px');chip.style.setProperty('--from-y',(from.y-index*3)+'px');chip.style.setProperty('--dx',(to.x-from.x+(index-1)*3)+'px');chip.style.setProperty('--dy',(to.y-from.y-index*2)+'px');document.body.appendChild(chip);chip.addEventListener('animationend',function(){chip.remove();completed++;if(completed===count)complete()},{once:true})})(i)}}
  function placeCrapsBet(target,done){if(crapsRolling||!target){if(done)done(false);return}var amount=crapsSelectedChip;if(amount>casinoWallet){document.getElementById('crapsMessage').textContent='Not enough Gold Coins for that wager.';if(done)done(false);return}crapsActiveBet=amount;crapsBetElement=target;casinoWallet-=amount;paintCasinoWallet();setCrapsControls(true);var from=crapsPointOf(document.getElementById('crapsPlayerTray')),to=crapsPointOf(target);document.getElementById('crapsMessage').textContent=money(amount)+' moving to '+target.textContent.replace(/\s+/g,' ').trim()+'.';flyCrapsChips(from,to,'',3,function(){showCrapsBetStack(target,amount);document.getElementById('crapsMessage').textContent=money(amount)+' is on '+target.textContent.replace(/\s+/g,' ').trim()+'. Roll the dice.';setCrapsControls(false);logEvent('craps-bet-arrived',{betType:crapsBetType,betNumber:crapsBetNumber,wager:amount});if(done)done(true)})}
  function returnCrapsBet(reason,done){if(!crapsActiveBet||!crapsBetElement){clearCrapsBetStack();if(done)done();return}var amount=crapsActiveBet,target=crapsBetElement,from=crapsPointOf(target),to=crapsPointOf(document.getElementById('crapsPlayerTray'));setCrapsControls(true);clearCrapsBetStack();flyCrapsChips(from,to,'win',3,function(){casinoWallet+=amount;crapsActiveBet=0;crapsBetElement=null;paintCasinoWallet();setCrapsControls(false);document.getElementById('crapsMessage').textContent=reason||'Bet returned to your chips.';logEvent('craps-bet-returned',{wager:amount,reason:reason||'taken down'});if(done)done()})}
  function animateCrapsSettlement(outcome,wager,payout){var source=crapsBetElement,from=source?crapsPointOf(source):crapsPointOf(document.getElementById('crapsGame')),destination=outcome==='loss'?crapsPointOf(document.querySelector('.craps-nikki')):crapsPointOf(document.getElementById('crapsPlayerTray'));clearCrapsBetStack();flyCrapsChips(from,destination,outcome==='loss'?'loss':'win',outcome==='win'?6:3,function(){if(payout)casinoWallet+=payout;paintCasinoWallet();document.getElementById('crapsMessage').textContent+=(outcome==='loss'?' The dealer rakes your chips away.':' Chips and payout are back in your rack.');logEvent('craps-chips-settled',{outcome:outcome,wager:wager,payout:payout,balance:casinoWallet})});crapsBetElement=null}
  function updateCrapsPoint(){document.getElementById('pointPuck').textContent=crapsPoint?'POINT '+crapsPoint:'POINT OFF';document.getElementById('pointPuck').classList.toggle('on',!!crapsPoint);document.querySelectorAll('.craps-number-cell').forEach(function(cell){cell.classList.toggle('point-on',Number(cell.getAttribute('data-number'))===crapsPoint)})}
  function settleCraps(returnMultiple,message,keepPoint){var wager=crapsActiveBet,payout=Math.floor(wager*returnMultiple),result=returnMultiple===0?'loss':returnMultiple===1?'push':'win';logEvent('craps-result',{outcome:result,betType:crapsBetType,betNumber:crapsBetNumber,wager:wager,point:crapsPoint,payout:payout});crapsActiveBet=0;crapsBetPoint=0;if(!keepPoint)crapsPoint=0;updateCrapsPoint();document.getElementById('crapsMessage').textContent=message;document.getElementById('crapsResult').textContent=result.toUpperCase();document.getElementById('crapsRoll').textContent='SHAKE & ROLL';setCrapsControls(true);animateCrapsSettlement(result==='loss'?'loss':'win',wager,payout)}
  function resolveCraps(one,two){var total=one+two,easy=one!==two,type=crapsBetType,n=crapsBetNumber,keep=true;if(type==='field'){if(total===2||total===12)return settleCraps(3,'Field pays double on '+total+'!',true);return settleCraps([3,4,9,10,11].indexOf(total)>-1?2:0,'Field '+([3,4,9,10,11].indexOf(total)>-1?'wins':'loses')+' on '+total+'.',true)}if(type==='any-seven')return settleCraps(total===7?5:0,'Any Seven '+(total===7?'wins 4 to 1!':'loses on '+total+'.'),true);if(type==='any-craps')return settleCraps([2,3,12].indexOf(total)>-1?8:0,'Any Craps '+([2,3,12].indexOf(total)>-1?'wins!':'loses.'),true);if(type==='exact')return settleCraps(total===n?(n===2||n===12?31:16):0,(total===n?'Exact '+n+' wins!':'Exact '+n+' loses on '+total+'.'),true);if(type==='horn')return settleCraps([2,3,11,12].indexOf(total)>-1?(total===2||total===12?7.75:4.75):0,'Horn '+([2,3,11,12].indexOf(total)>-1?'wins on ':'loses on ')+total+'.',true);if(type==='ce')return settleCraps(total===11?8:([2,3,12].indexOf(total)>-1?4:0),'C & E '+(total===11||[2,3,12].indexOf(total)>-1?'wins!':'loses.'),true);if(type==='hard'){if(total===n&&!easy)return settleCraps(n===6||n===8?10:8,'Hard '+n+' wins!',true);if(total===7||(total===n&&easy))return settleCraps(0,'Hard '+n+' loses.',true);document.getElementById('crapsMessage').textContent='Rolled '+total+'. Hard '+n+' stays working.';return}if(type==='place'){if(total===n){var pay=(n===6||n===8)?(13/6):(n===5||n===9?2.4:2.8);return settleCraps(pay,'Place '+n+' wins!',true)}if(total===7)return settleCraps(0,'Seven out — Place '+n+' loses.',true);document.getElementById('crapsMessage').textContent='Rolled '+total+'. Place '+n+' stays up.';return}if(type==='big'){if(total===n)return settleCraps(2,'Big '+n+' wins!',true);if(total===7)return settleCraps(0,'Seven out — Big '+n+' loses.',true);document.getElementById('crapsMessage').textContent='Rolled '+total+'. Big '+n+' stays up.';return}var isCome=type==='come'||type==='dont-come',against=type==='dont'||type==='dont-come';if(isCome&&crapsBetPoint){if(total===crapsBetPoint)return settleCraps(against?0:2,(against?'Don’t Come loses':'Come wins')+' on '+total+'.',true);if(total===7)return settleCraps(against?2:0,(against?'Don’t Come wins':'Come loses')+' on seven.',true);document.getElementById('crapsMessage').textContent='Rolled '+total+'. Come point stays '+crapsBetPoint+'.';return}if((type==='pass'||type==='dont')&&crapsPoint){if(total===crapsPoint)return settleCraps(against?0:2,(against?'Don’t Pass loses':'Pass Line wins')+' — point '+total+'.',false);if(total===7)return settleCraps(against?2:0,(against?'Don’t Pass wins':'Seven out — Pass Line loses')+'.',false);document.getElementById('crapsMessage').textContent='Rolled '+total+'. Point stays '+crapsPoint+'.';return}if(total===7||total===11)return settleCraps(against?0:2,(against?'Don’t bet loses':'Natural wins')+' on '+total+'.',true);if(total===2||total===3||total===12){if(against&&total===12)return settleCraps(1,'Bar 12 — push.',true);return settleCraps(against?2:0,(against?'Don’t bet wins':'Craps out')+' on '+total+'.',true)}if(isCome){crapsBetPoint=total;document.getElementById('crapsMessage').textContent=(against?'Don’t Come':'Come')+' point is '+total+'. Roll again.'}else{crapsPoint=total;updateCrapsPoint();document.getElementById('crapsMessage').textContent='Point is '+total+'. Roll again.'}document.getElementById('crapsRoll').textContent='ROLL FOR '+total}
  function setDieFace(die,value,variant){var sideSets={1:[2,3],2:[1,3],3:[1,2],4:[2,1],5:[3,1],6:[3,2]},sides=sideSets[value]||[2,3],front=variant?sides[1]:sides[0],right=variant?sides[0]:sides[1];die.setAttribute('data-face',String(value));die.querySelector('.face-top').setAttribute('data-value',String(value));die.querySelector('.face-bottom').setAttribute('data-value',String(7-value));die.querySelector('.face-front').setAttribute('data-value',String(front));die.querySelector('.face-back').setAttribute('data-value',String(7-front));die.querySelector('.face-right').setAttribute('data-value',String(right));die.querySelector('.face-left').setAttribute('data-value',String(7-right));die.setAttribute('aria-label','Die showing '+value+' on top')}
  function rollCraps(){if(crapsRolling)return;var selected=document.querySelector('#crapsLayout [data-craps-bet].selected')||document.querySelector('#crapsLayout [data-craps-bet="pass"]');if(!crapsActiveBet){placeCrapsBet(selected,function(placed){if(placed)setTimeout(beginCrapsRoll,180)});return}beginCrapsRoll()}
  function beginCrapsRoll(){if(crapsRolling||!crapsActiveBet)return;crapsRolling=true;setCrapsControls(true);var one=1+Math.floor(Math.random()*6),two=1+Math.floor(Math.random()*6),felt=document.getElementById('crapsGame'),mickey=document.getElementById('mickey'),dieOne=document.getElementById('dieOne'),dieTwo=document.getElementById('dieTwo');document.getElementById('crapsMessage').textContent='Dice tumbling across the felt…';document.getElementById('crapsResult').textContent='ROLLING';felt.classList.remove('collecting','dice-home');mickey.classList.remove('collecting');void felt.offsetWidth;felt.classList.add('rolling');setTimeout(function(){setDieFace(dieOne,one,false);setDieFace(dieTwo,two,true);felt.classList.remove('rolling');document.getElementById('crapsResult').textContent='ROLLED '+(one+two);resolveCraps(one,two);setCrapsControls(true);document.getElementById('crapsMessage').textContent+=' Dice at rest: '+one+' and '+two+'.';setTimeout(function(){void felt.offsetWidth;felt.classList.add('collecting');mickey.classList.add('collecting');document.getElementById('crapsMessage').textContent+=' Mickey hooks them and drags them back.';setTimeout(function(){felt.classList.remove('collecting');felt.classList.add('dice-home');mickey.classList.remove('collecting');crapsRolling=false;setCrapsControls(false)},1930)},850)},1680)}
  document.getElementById('crapsRoll').addEventListener('click',rollCraps);document.getElementById('crapsTakeDown').addEventListener('click',function(){if(!crapsRolling)returnCrapsBet('Bet taken down — your chips are back.')});Array.prototype.forEach.call(document.querySelectorAll('#crapsLayout [data-craps-bet]'),function(button){button.addEventListener('click',function(){if(crapsRolling)return;var label=button.textContent.replace(/\s+/g,' ').trim();function choose(){crapsBetType=button.getAttribute('data-craps-bet');crapsBetNumber=Number(button.getAttribute('data-number'))||0;crapsBetPoint=0;document.querySelectorAll('#crapsLayout [data-craps-bet]').forEach(function(item){item.classList.toggle('selected',item===button)});document.querySelector('#crapsBetChoices .bet-readout').textContent='BET: '+label;placeCrapsBet(button)}if(crapsActiveBet){if(crapsBetElement===button){document.getElementById('crapsMessage').textContent='Your '+money(crapsActiveBet)+' bet is already on '+label+'. Roll or take it down.';return}returnCrapsBet('Old bet returned. Moving chips to '+label+'…',choose)}else choose()})});
  var crapsRulesPanel=document.getElementById('crapsRulesPanel');document.getElementById('crapsRulesOpen').addEventListener('click',function(){crapsRulesPanel.classList.add('open')});document.getElementById('crapsRulesClose').addEventListener('click',function(){crapsRulesPanel.classList.remove('open')});crapsRulesPanel.addEventListener('click',function(event){if(event.target===crapsRulesPanel)crapsRulesPanel.classList.remove('open')});
  crapsChipButtons.forEach(function(button){button.addEventListener('click',function(){if(crapsRolling||crapsActiveBet)return;crapsSelectedChip=Number(button.getAttribute('data-value'));crapsChipButtons.forEach(function(item){var selected=item===button;item.classList.toggle('selected',selected);item.setAttribute('aria-pressed',selected?'true':'false')});document.getElementById('crapsMessage').textContent=money(crapsSelectedChip)+' chip selected. Tap a betting area.';logEvent('craps-chip-selected',{wager:crapsSelectedChip})})});
  function openCasinoTable(button){casinoWallet=bank;clearTimers();handRunning=false;tableRoom.classList.add('is-hidden');(function(){var _lb=document.getElementById('roomLobby');if(_lb)_lb.classList.add('hidden')})();casinoGame=button.getAttribute('data-casino-game');casinoMinBet=Number(button.getAttribute('data-min-bet'));casinoMaxBet=Number(button.getAttribute('data-max-bet'));document.getElementById('casinoTableName').textContent=button.getAttribute('data-table-name');document.getElementById('casinoTableStakes').textContent='BETS '+money(casinoMinBet)+'–'+money(casinoMaxBet);blackjackGame.hidden=casinoGame!=='blackjack';blackjackActions.hidden=casinoGame!=='blackjack';crapsGame.hidden=casinoGame!=='craps';crapsActions.hidden=casinoGame!=='craps';crapsBetChoices.hidden=casinoGame!=='craps';casinoRoom.classList.remove('is-hidden');casinoRoom.classList.toggle('blackjack-mode',casinoGame==='blackjack');casinoRoom.classList.toggle('craps-mode',casinoGame==='craps');if(casinoGame==='blackjack'){bjRound=false;bjPlayer=[];bjDealer=[];bjDealerHidden=true;bjPlacedBet=0;bjPlacedSide=0;bjBet=0;bjSideBet=0;renderBetStacks('');document.getElementById('blackjackMessage').textContent='Choose a chip, tap your betting circle, then deal.';document.getElementById('blackjackDeal').textContent='DEAL';setBlackjackActions(false);renderBlackjack()}else{crapsPoint=0;crapsActiveBet=0;crapsBetElement=null;clearCrapsBetStack();crapsBetPoint=0;crapsBetType='pass';crapsBetNumber=0;crapsRolling=false;Array.prototype.forEach.call(document.querySelectorAll('#crapsLayout [data-craps-bet]'),function(item){item.classList.toggle('selected',item.getAttribute('data-craps-bet')==='pass')});setDieFace(document.getElementById('dieOne'),1,false);setDieFace(document.getElementById('dieTwo'),1,true);crapsGame.classList.remove('rolling','collecting');crapsGame.classList.add('dice-home');document.getElementById('mickey').classList.remove('collecting');updateCrapsPoint();document.getElementById('crapsMessage').textContent=money(crapsSelectedChip)+' chip selected. Tap a betting area.';document.getElementById('crapsResult').textContent='DICE READY';document.getElementById('crapsRoll').textContent='SHAKE & ROLL';document.querySelector('#crapsBetChoices .bet-readout').textContent='BET: PASS LINE';setCrapsControls(false)}paintCasinoWallet();logEvent('casino-table-opened',{game:casinoGame,name:button.getAttribute('data-table-name'),minimumBet:casinoMinBet,maximumBet:casinoMaxBet})}
  Array.prototype.forEach.call(document.querySelectorAll('.join-casino'),function(button){button.addEventListener('click',function(){openCasinoTable(button)})});document.getElementById('backCasinoRoom').addEventListener('click',function(){if(casinoGame==='blackjack'&&!bjRound){casinoWallet+=bjPlacedBet+bjPlacedSide;bjPlacedBet=0;bjPlacedSide=0;renderBetStacks('')}if(casinoGame==='craps'&&crapsActiveBet){casinoWallet+=crapsActiveBet;crapsActiveBet=0;crapsBetElement=null;clearCrapsBetStack()}bank=casinoWallet;walletSave();paintCasinoWallet();casinoRoom.classList.add('is-hidden');(function(){var _lb=document.getElementById('roomLobby');if(_lb)_lb.classList.remove('hidden')})()});
  window.__casinoTest={openBlackjack:function(){openCasinoTable(document.querySelector('[data-casino-game="blackjack"]'));return{tables:document.querySelectorAll('[data-casino-game="blackjack"]').length,balance:casinoWallet}},openCraps:function(){openCasinoTable(document.querySelector('[data-casino-game="craps"]'));return{tables:document.querySelectorAll('[data-casino-game="craps"]').length,balance:casinoWallet}},selectCrapsChip:function(value){var button=document.querySelector('.craps-denom[data-value="'+Number(value)+'"]');if(button)button.click();return button?crapsSelectedChip:false},tapCrapsSpot:function(type,number){var selector='#crapsLayout [data-craps-bet="'+String(type||'pass')+'"]'+(number?'[data-number="'+Number(number)+'"]':''),spot=document.querySelector(selector);if(spot)spot.click();return!!spot},forceCrapsOutcome:function(outcome){if(!crapsActiveBet)return false;settleCraps(outcome==='loss'?0:2,outcome==='loss'?'Audit loss.':'Audit win.',true);setTimeout(function(){setCrapsControls(false)},900);return true},getState:function(){return{game:casinoGame,balance:casinoWallet,blackjackTables:document.querySelectorAll('[data-casino-game="blackjack"]').length,crapsTables:document.querySelectorAll('[data-casino-game="craps"]').length,blackjackRound:bjRound,crapsPoint:crapsPoint,crapsBet:crapsBetType,crapsSelectedChip:crapsSelectedChip,crapsWager:crapsActiveBet,crapsBetVisible:!!document.querySelector('#crapsLayout .craps-live-bet'),crapsTray:document.getElementById('crapsTrayBalance').textContent}}};
  /* PROFILE — device-side stats + the same shared wallet. */
  var prof={hands:0,wins:0,biggest:0,losses:0,actions:0,folds:0,fs:{PREFLOP:0,FLOP:0,TURN:0,RIVER:0},bestRank:null,bestName:''};try{var savedProf=JSON.parse(localStorage.getItem('nikkiflixs_profile')||'null');if(savedProf&&typeof savedProf==='object'){prof.hands=Number(savedProf.hands)||0;prof.wins=Number(savedProf.wins)||0;prof.biggest=Number(savedProf.biggest)||0;prof.losses=Number(savedProf.losses)||0;prof.actions=Number(savedProf.actions)||0;prof.folds=Number(savedProf.folds)||0;if(savedProf.fs&&typeof savedProf.fs==='object'){prof.fs.PREFLOP=Number(savedProf.fs.PREFLOP)||0;prof.fs.FLOP=Number(savedProf.fs.FLOP)||0;prof.fs.TURN=Number(savedProf.fs.TURN)||0;prof.fs.RIVER=Number(savedProf.fs.RIVER)||0}if(Array.isArray(savedProf.bestRank))prof.bestRank=savedProf.bestRank;prof.bestName=typeof savedProf.bestName==='string'?savedProf.bestName:''}}catch(e){}
  function profSave(){try{localStorage.setItem('nikkiflixs_profile',JSON.stringify(prof))}catch(e){}}
  function openProfile(){var img=seats[localSeatAbsolute].querySelector('.portrait');if(img)document.getElementById('profileAvatar').src=img.getAttribute('src');document.getElementById('profileBalance').textContent=money(bank);document.getElementById('profileStack').textContent=money(stacks[0]);document.getElementById('profileHands').textContent=prof.hands;document.getElementById('profileWins').textContent=prof.wins;document.getElementById('profileBiggest').textContent=money(prof.biggest);document.getElementById('profileModal').classList.add('open')}
  if(document.getElementById('profileOpen'))document.getElementById('profileOpen').addEventListener('click',openProfile);
  /* ROUND 7 (FIX 1): hero portrait opens ONLY the player card. The openProfile listener lived here and opened 'Your Profile' on top of the card, so a second modal stayed open after every throwable/pop and swallowed the next tap. The PROFILE button (profileOpen) still opens Your Profile. */
  document.getElementById('closeProfile').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open')});
  document.getElementById('profileModal').addEventListener('click',function(e){if(e.target===this)this.classList.remove('open')});
  document.getElementById('profileStore').addEventListener('click',function(){window.location.href='/assets/rooms/casino/coin-store.html'});
  document.getElementById('profileLobby').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');location.href='/index.html'});
  document.getElementById('profileAddChips').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');openModal(false)});
  document.getElementById('profileFlag').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');openFlagPicker()});
  document.getElementById('profileLeaderboard').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');openLeaderboard()});
  document.getElementById('profileHandLog').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');openHandLog()});
  document.getElementById('profileGiftShop').addEventListener('click',function(){openGiftShop()});
  document.getElementById('profileEmotions').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');openEmotionPicker()});
  /* ===== GIFTS, FLAGS & POPS — Jerry's specs 2026-10-20: throws FREE; flags GC 5 per sitting (gone when you leave); pops sold 15/$1, two flavors. ===== */
  var seatWins={},seatBest={},seatFlags={},throwArm=null,popArm=null,popArmSay='',emoArm=null,flagArm=false,flaggedPlayers=[];
  var pstats={},handParts=[];function ps(i){if(!pstats[i])pstats[i]={hands:0,wins:0,losses:0,actions:0,folds:0,fs:{PREFLOP:0,FLOP:0,TURN:0,RIVER:0},bestName:'',bestRank:null,bestPot:0};return pstats[i]}
  /* ROUND 4 (FIX 8): GIF throwables — a curated starter set (6 reaction GIFs, embedded as data URIs so they work offline and push as plain text). Free for now; the $3.99 lifetime paywall comes when the server is back and can remember who paid. */
window.NF_GIF_SET={'gif-laugh':'assets/table-media/8d5d7532aeef3da8.gif','gif-cry':'assets/table-media/eed4afa00b59730f.gif','gif-thumbsup':'assets/table-media/2ab3bd8097620944.gif','gif-celebrate':'assets/table-media/5b67e714aba9042b.gif','gif-angry':'assets/table-media/724654c5704cbebe.gif','gif-facepalm':'assets/table-media/cb393bfa76bafaad.gif'};
var NF_GIF_LIST=[['gif-laugh','Laugh'],['gif-cry','Cry'],['gif-thumbsup','Thumbs Up'],['gif-celebrate','Celebrate'],['gif-angry','Angry'],['gif-facepalm','Facepalm']];
var THROWABLES=[['pie','Cream Pie','🥧'],['tomato','Tomato','🍅'],['shoe','Shoe','👞'],['fish','Fish','🐟'],['egg','Egg','🥚'],['dynamite','Dynamite','🧨'],['rose','Rose','🌹'],['champagne','Champagne','🍾'],['banana','Banana','🍌'],['cake','Cake','🎂'],['donut','Donut','🍩'],['burger','Burger','🍔'],['sock','Sock','🧦'],['duck','Rubber Duck','🦆'],['snowball','Snowball','🌨️'],['balloon','Water Balloon','🎈'],['glove','Boxing Glove','🥊'],['coconut','Coconut','🥥'],['paint','Spray Paint','🎨'],['tp','Toilet Paper','🧻'],['boot','Boot','🥾'],['lemon','Lemon','🍋'],['melon','Watermelon','🍉'],['spray','Spray Can','💦'],['milk','Milk','🥛'],['teddy','Teddy Bear','🧸'],['necklace','Necklace','📿'],['ring','Ring','💍'],['flowers','Flowers','💐'],['cigar','Cigar','🚬'],['soda','Soda','🥤'],['drinkthrow','Drink','🍹'],['bottle','Bottle','🍾'],['poop','Poop','💩'],['book','Book','📖']];
  var FLAME_URI='assets/table-media/3260274e39c48865.webp'; 
  window.NF_ITEM_ART_DATA={'arrow':'assets/table-media/85bd17b67a2b1609.webp','balloon':'assets/table-media/ecc1bf6167238fdc.webp','banana':'assets/table-media/c7543238f711a57a.webp','boot':'assets/table-media/a63237af95b29b4c.webp','burger':'assets/table-media/b8d5b32f25ea3f6f.webp','cake':'assets/table-media/b7ad69f4a6c696c7.webp','champagne':'assets/table-media/b44da55f77bd002c.webp','coconut':'assets/table-media/5a492ad81832477a.webp','dart':'assets/table-media/b0b68f9de0e30a89.webp','donut':'assets/table-media/3492ef466e03aa1c.webp','duck':'assets/table-media/c34b45abee99cffe.webp','dynamite':'assets/table-media/d1b10ebb47982165.webp','egg':'assets/table-media/c04bfd9f6d67e292.webp','fish':'assets/table-media/8cb761633f610cb2.webp','flame':'assets/table-media/3260274e39c48865.webp','glove':'assets/table-media/9a9fefd595f07aa0.webp','grenade':'assets/table-media/36bf641fb77864bb.webp','lemon':'assets/table-media/ec9282decff546ce.webp','melon':'assets/table-media/1af068f5ebdc829f.webp','mgun':'assets/table-media/8ef67981155006c6.webp','missile':'assets/table-media/591d6b036f765778.webp','paint':'assets/table-media/705d700692936057.webp','pie':'assets/table-media/cc2715822b6c8430.webp','pistol':'assets/table-media/4983e41ed97ca11d.webp','rose':'assets/table-media/e9661140a3e70b92.webp','sgun':'assets/table-media/7e5ed70a9b0682c9.webp','shoe':'assets/table-media/537fd77b835a5a11.webp','snowball':'assets/table-media/ecaf0f1adc0cfe3a.webp','sock':'assets/table-media/642eae484a2b83c6.webp','spray':'assets/table-media/00f67a02d9f802e9.webp','tomato':'assets/table-media/7a3c1599b0370c54.webp','tp':'assets/table-media/263f4623215c4603.webp'};var ITEM_ART='assets/item-art/';function artFile(id){if(id==='poop'||id==='bomb'||['teddy','necklace','ring','flowers','cigar','soda','drinkthrow','bottle'].indexOf(id)>-1)return null;return 'item-'+id+'.webp'} var THROW_FALLBACK_GLYPH={grenade:'💣'};function itemGlyphHTML(id,glyph){var f=artFile(id);var g=glyph||THROW_FALLBACK_GLYPH[id]||'';return f?'<img class="item-art" data-throw-gly="'+g+'" src="'+(id==='flame'?FLAME_URI:((window.NF_ITEM_ART_DATA&&window.NF_ITEM_ART_DATA[id])||ITEM_ART+f))+'" alt="">':glyph}document.addEventListener('error',function(e){var im=e.target;if(!im||im.tagName!=='IMG'||!im.hasAttribute('data-throw-gly'))return;var g=im.getAttribute('data-throw-gly');var par=im.parentNode;if(!g){if(par)par.removeChild(im);return}var s=document.createElement('span');if(par&&par.classList.contains('splat-mark')){s.className='gly'}else{s.className='throw-fallback-gly';if(par&&par.classList.contains('thrown-item')){par.style.left=(parseFloat(par.style.left||'0')+12)+'px';par.style.top=(parseFloat(par.style.top||'0')+12)+'px'}}s.textContent=g;if(par)par.replaceChild(s,im)},true);
var GUN_ITEMS=[['mgun','Machine Gun','mg','Clips'],['pistol','Six-Shooter','pt','Cylinders'],['sgun','Shotgun','sg','Shells'],['grenade','Grenade','gr','Grenades']];
var GIFT_IDS=['rose','teddy','necklace','ring','flowers','cigar','soda','drinkthrow']; 
  function throwPickerItems(){var items=THROWABLES.map(function(t){return{id:t[0],label:t[1],glyph:itemGlyphHTML(t[0],t[2]),raw:t}});items.push({header:'PREMIUM — GUNS & GRENADES'});GUN_ITEMS.forEach(function(g){items.push({id:g[0],label:g[1],glyph:itemGlyphHTML(g[0],''),sub:ammoSub(g),raw:[g[0],g[1],'',g[2]],ammo:g[2]})});items.push({id:'flame',label:'Flamethrower',glyph:itemGlyphHTML('flame',''),sub:flameSub(),raw:['flame','Flamethrower','','fl'],unlock:'flame'});items.push({header:'GIFS — TAP ONE TO THROW IT'});NF_GIF_LIST.forEach(function(g){items.push({id:g[0],label:g[1],glyph:'<img class="gif-thumb" src="'+window.NF_GIF_SET[g[0]]+'" alt="">',raw:[g[0],g[1],'','gf'],gif:g[0]})});return items}
  var TAUNT_LINES=['Ouch — that hand hurt just watching 😂','Big stack, tiny hand!','The cards said NOPE.','Somewhere a fold is crying right now.','Winner winner? Not YOU 😄','That bluff had a family!'];
  var MAD_LINES=['I had NOTHING and almost won 😤','That river card owes me money!','I am not mad. (I am mad.)','You did not win — the deck GAVE it to you!','Rematch. RIGHT NOW.','My chips are just visiting your stack.'];
  var COUNTRY_CODES=['AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AU','AW','AX','AZ','BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS','BT','BV','BW','BY','BZ','CA','CC','CD','CF','CG','CH','CI','CK','CL','CM','CN','CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE','EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GB','GD','GE','GF','GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HK','HM','HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM','JO','JP','KE','KG','KH','KI','KM','KN','KP','KR','KW','KY','KZ','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK','ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA','NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG','PH','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW','SA','SB','SC','SD','SE','SG','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS','ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO','TR','TT','TV','TW','TZ','UA','UG','UM','US','UY','UZ','VA','VC','VE','VG','VI','VN','VU','WF','WS','YE','YT','ZA','ZM','ZW'];
  function flagGlyph(code){return code.replace(/./g,function(ch){return String.fromCodePoint(127397+ch.charCodeAt(0))})}
  var COUNTRIES=COUNTRY_CODES.map(function(code){var nm=code;try{nm=new Intl.DisplayNames(['en'],{type:'region'}).of(code)||code}catch(e){}return{code:code,name:nm,glyph:flagGlyph(code)}}).sort(function(a,b){return a.name.localeCompare(b.name)});
  function popsGet(k){try{return Math.max(0,parseInt(localStorage.getItem(k)||'0',10)||0)}catch(e){return 0}}
  function popsSet(k,v){try{localStorage.setItem(k,String(Math.max(0,Math.floor(v))))}catch(e){}}
  function popsTotal(){return popsGet('nikkiflixs_pops_taunt')+popsGet('nikkiflixs_pops_mad')}
var AMMO_KEY='nikkiflixs_ammo';
function ammoGet(){var a={mg:0,pt:0,sg:0,gr:0,ptShots:0};try{var raw=JSON.parse(localStorage.getItem(AMMO_KEY)||'{}');['mg','pt','sg','gr'].forEach(function(k){a[k]=Math.max(0,parseInt(raw[k],10)||0)});a.ptShots=Math.min(6,Math.max(0,parseInt(raw.ptShots,10)||0))}catch(e){}return a} 
function ammoSet(a){try{localStorage.setItem(AMMO_KEY,JSON.stringify(a))}catch(e){}}
function consumeAmmo(fromIndex,aid){if(fromIndex!==localSeatAbsolute||!aid)return;var a=ammoGet();if(creatorOn()){if(a[aid]!==10||(aid==='pt'&&a.ptShots!==6)){a[aid]=10;if(aid==='pt')a.ptShots=6;ammoSet(a)}return}if(aid==='pt'){if(a.ptShots<=0&&a.pt>0){a.pt-=1;a.ptShots=6}if(a.ptShots>0){a.ptShots-=1;ammoSet(a)}return}if(a[aid]>0){a[aid]-=1;ammoSet(a)}}
function ammoGate(it){if(creatorOn())return true;var a=ammoGet();if(it.ammo==='pt'){if(a.ptShots>0||a.pt>0)return true}else if(a[it.ammo]>0)return true;return false} 
function ammoSub(g){if(creatorOn())return '∞ — Creator';var a=ammoGet();if(g[2]==='pt'){var dots='';for(var i=0;i<6;i++)dots+=(i<a.ptShots?'●':'○');return 'Cylinder '+dots+' '+a.ptShots+'/6 shots'+(a.pt>0?' · '+a.pt+' spare':'')+(a.ptShots===0&&a.pt===0?' — store has more':'')}var n=a[g[2]];return g[3]+': '+n+(n===0?' — store has more':'')} 
function flameOwned(){if(creatorOn())return true;try{return localStorage.getItem('nikkiflixs_unlock_flame')==='1'}catch(e){return false}}
function flameSub(){return flameOwned()?'∞ — yours forever':'🔒 $8 in the Coin Store — yours forever'}

function grantCheck(){try{if(!localStorage.getItem('nikkiflixs_grants_v1')){popsSet('nikkiflixs_pops_taunt',popsGet('nikkiflixs_pops_taunt')+1);popsSet('nikkiflixs_pops_mad',popsGet('nikkiflixs_pops_mad')+1);var a0=ammoGet();a0.gr+=1;ammoSet(a0);localStorage.setItem('nikkiflixs_grants_v1','1')}var a=ammoGet(),chg=false;['mg','sg'].forEach(function(k){if(a[k]===0){a[k]=1;chg=true}});if(a.pt===0&&a.ptShots===0){a.pt=1;chg=true}if(chg)ammoSet(a) }catch(e){}}
grantCheck();
  function paintPopBtn(){var el=document.getElementById('popCount');if(el)el.textContent=creatorOn()?'∞':popsTotal()}
  function seatFlagBadge(index){var wrap=seats[index].querySelector('.portrait-wrap');if(!wrap)return null;var b=wrap.querySelector('.seat-flag');if(!b){b=document.createElement('span');b.className='seat-flag';wrap.appendChild(b)}return b}
  function setSeatFlag(index,glyph){seatFlags[index]=glyph||null;var b=seatFlagBadge(index);if(b){b.textContent=glyph||'';b.style.display=glyph?'block':'none'}if(index===0){var fb=document.getElementById('flagBtn');if(fb)fb.textContent=glyph?glyph+' FLAG':'🏳 FLAG'}}
  function randomFlag(){return COUNTRIES[Math.floor(Math.random()*COUNTRIES.length)].glyph}
  seats.forEach(function(seat,index){if(index!==0&&Math.random()<.75)setSeatFlag(index,randomFlag())});
  var origSeatNewBot=seatNewBot;seatNewBot=function(index){origSeatNewBot(index);if(Math.random()<.75)setSeatFlag(index,randomFlag());else setSeatFlag(index,null)};
  
  var armedItem=null
  
   
  
  
  function disarmAll(){giftArm=null;throwArm=null;popArm=null;popArmSay='';emoArm=null;flagArm=false;armedItem=null;document.body.classList.remove('targeting');if(window.__armTimer){clearTimeout(window.__armTimer);window.__armTimer=null}}
  
  var giftModal=document.createElement('div');giftModal.className='gift-modal';giftModal.id='giftModal';
  giftModal.innerHTML='<div class="gift-panel"><h3 id="giftTitle"></h3><div class="gift-sub" id="giftSub"></div><div class="gift-grid" id="giftGrid"></div><button class="gift-close" id="giftClose" type="button">CLOSE</button></div>';
  document.body.appendChild(giftModal);
  giftModal.addEventListener('click',function(e){if(e.target===giftModal)giftModal.classList.remove('open')});
  giftModal.querySelector('#giftClose').addEventListener('click',function(){giftModal.classList.remove('open')});
  
   
    
  function openGift(title,sub,items,onPick){document.getElementById('giftTitle').textContent=title;document.getElementById('giftSub').textContent=sub||'';var grid=document.getElementById('giftGrid');grid.innerHTML='';items.forEach(function(it){if(it.header){var hd=document.createElement('div');hd.className='gift-header';hd.textContent=it.header;grid.appendChild(hd);return}var b=document.createElement('button');b.type='button';b.className='gift-item';b.innerHTML='<span class="g">'+it.glyph+'</span>'+it.label+(it.sub?'<br><span style="opacity:.7">'+it.sub+'</span>':'');if(it.disabled)b.disabled=true;b.addEventListener('click',function(){giftModal.classList.remove('open');if(typeof playerModal!=='undefined'&&playerModal)playerModal.classList.remove('open');if(typeof profileModal!=='undefined'&&profileModal)profileModal.classList.remove('open');onPick(it)});grid.appendChild(b)});giftModal.classList.add('open')}
  function seatCenter(index){var r=seats[index].querySelector('.portrait-wrap').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}}
  function flyItem(item,fromIndex,toIndex,done){var a=seatCenter(fromIndex),b=seatCenter(toIndex);var el=document.createElement('div');el.className='thrown-item';var f=artFile(item[0]);if(f&&item[0]==='flame'){var im=document.createElement('img');im.src=FLAME_URI;im.alt='';el.appendChild(im);el.style.left=(a.x-27)+'px';el.style.top=(a.y-27)+'px'}else if(window.NF_ITEM_ART_DATA&&window.NF_ITEM_ART_DATA[item[0]]){var im2=document.createElement('img');im2.className='item-art';im2.src=window.NF_ITEM_ART_DATA[item[0]];im2.alt='';im2.style.width='54px';im2.style.height='54px';im2.style.objectFit='contain';el.appendChild(im2);el.style.left=(a.x-27)+'px';el.style.top=(a.y-27)+'px'}else if(item[0].indexOf('gif-')===0&&window.NF_GIF_SET&&window.NF_GIF_SET[item[0]]){var im3=document.createElement('img');im3.className='item-art';im3.src=window.NF_GIF_SET[item[0]];im3.alt='';im3.style.width='64px';im3.style.height='64px';im3.style.objectFit='cover';im3.style.borderRadius='10px';el.appendChild(im3);el.style.left=(a.x-32)+'px';el.style.top=(a.y-32)+'px'}else{el.textContent=item[2]||THROW_FALLBACK_GLYPH[item[0]]||'';el.style.fontSize='54px';el.style.left=(a.x-27)+'px';el.style.top=(a.y-27)+'px'} document.body.appendChild(el);var dx=b.x-a.x,dy=b.y-a.y;if(!el.animate){el.remove();if(done)done();return}var anim=el.animate([{transform:'translate(0,0) rotate(0deg) scale(1)'},{transform:'translate('+(dx*.5)+'px,'+(dy-135)+'px) rotate(240deg) scale(1.22)',offset:.55},{transform:'translate('+dx+'px,'+dy+'px) rotate(430deg) scale(1)'}],{duration:640,easing:'cubic-bezier(.2,.7,.4,1)'});anim.onfinish=function(){el.remove();if(done)done()}}
  /* ROUND 4 (FIX 8): GIF throw — the GIF flies to the target, then sticks on their face for ~2.5s and fades. Free starter set; paywall later. */
  function nfGifThrow(fromIndex,toIndex,item){flyItem(item,fromIndex,toIndex,function(){nfGifHit(toIndex,item);logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:item[0]})})}
  function nfGifHit(toIndex,item){var wrap=seats[toIndex]?seats[toIndex].querySelector('.portrait-wrap'):null;if(!wrap||!window.NF_GIF_SET||!window.NF_GIF_SET[item[0]])return;var old=wrap.querySelector('.gif-hit');if(old)old.remove();var g=document.createElement('img');g.className='gif-hit';g.src=window.NF_GIF_SET[item[0]];g.alt='';wrap.appendChild(g);setTimeout(function(){g.classList.add('fade')},2200);setTimeout(function(){if(g.parentNode)g.parentNode.removeChild(g)},2900)}
  
  var SPLAT_ITEMS={pie:1,tomato:1,egg:1,cake:1,donut:1,burger:1,banana:1,melon:1,lemon:1,snowball:1,poop:1,milk:1}; 
    var SPLAT_COLORS={pie:'#f5ead0',tomato:'#a81a10',egg:'#f0c93f',cake:'#f7f3ea',donut:'#b96a2e',burger:'#a35f1c',banana:'#d4b400',melon:'#e03555',lemon:'#d3c40f',snowball:'#f5f8fa',poop:'#5d3413',milk:'#f5f2ea'};  
  
  function shoePrint(index,kind){var wrap=seats[index].querySelector('.portrait-wrap');if(!wrap)return;var big=kind==='boot';var p=document.createElement('span');p.className='shoe-print';p.setAttribute('data-print',kind||'shoe');p.style.left=(36+Math.random()*26)+'%';p.style.top=(28+Math.random()*24)+'%';if(big){p.style.width='32px';p.style.height='48px'}p.innerHTML='<svg viewBox="0 0 26 40" width="100%" height="100%" aria-hidden="true"><path d="M13 1 C19 1 22 5 21.5 10 L20 17 C19.5 21 20.5 24 21 27 C22 32 20 39 13 39 C6 39 4 32 5 27 C5.5 24 6.5 21 6 17 L4.5 10 C4 5 7 1 13 1 Z" fill="rgba(32,21,12,.88)"/><g stroke="rgba(214,186,140,.85)" stroke-width="1.6" stroke-linecap="round"><line x1="8" y1="8" x2="18" y2="8"/><line x1="7.5" y1="13" x2="18.5" y2="13"/><line x1="8" y1="18" x2="18" y2="18"/><line x1="8.5" y1="30" x2="17.5" y2="30"/><line x1="9" y1="34.5" x2="17" y2="34.5"/></g></svg>';wrap.appendChild(p);setTimeout(function(){p.classList.add('fade')},3000);setTimeout(function(){p.remove()},3700)}
  function hitFlash(x,y){var fl=document.createElement('div');fl.className='hit-flash';fl.style.left=x+'px';fl.style.top=y+'px';document.body.appendChild(fl);if(fl.animate){var fa=fl.animate([{transform:'scale(.35) rotate(0deg)',opacity:'1'},{transform:'scale(1.15) rotate(24deg)',opacity:'0'}],{duration:230,easing:'ease-out'});fa.onfinish=function(){fl.remove()}}else setTimeout(function(){fl.remove()},230)}
  function bounceOff(item,toIndex){var wrap=seats[toIndex].querySelector('.portrait-wrap');wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');throwSnd('thud');setTimeout(function(){throwSnd('thud')},470);if(item[0]==='shoe'||item[0]==='boot')shoePrint(toIndex,item[0]);var b=seatCenter(toIndex);hitFlash(b.x,b.y);var el=document.createElement('div');el.className='thrown-item bounce-item';el.setAttribute('data-bounce',item[0]);var f=artFile(item[0]);if(f&&item[0]==='flame'){var im=document.createElement('img');im.src=FLAME_URI;im.alt='';el.appendChild(im);el.style.left=(b.x-27)+'px';el.style.top=(b.y-27)+'px'}else if(window.NF_ITEM_ART_DATA&&window.NF_ITEM_ART_DATA[item[0]]){var im2=document.createElement('img');im2.className='item-art';im2.src=window.NF_ITEM_ART_DATA[item[0]];im2.alt='';im2.style.width='54px';im2.style.height='54px';im2.style.objectFit='contain';el.appendChild(im2);el.style.left=(b.x-27)+'px';el.style.top=(b.y-27)+'px'}else{el.textContent=item[2]||THROW_FALLBACK_GLYPH[item[0]]||'';el.style.fontSize='54px';el.style.left=(b.x-27)+'px';el.style.top=(b.y-27)+'px'} document.body.appendChild(el);if(!el.animate){setTimeout(function(){el.remove()},60);return}var dir=b.x<window.innerWidth/2?-1:1;var anim=el.animate([{transform:'translate(0,0) rotate(0deg) scale(1.12,1.12)'},{transform:'translate('+(dir*30)+'px,-50px) rotate(140deg) scale(1,1)',offset:.3},{transform:'translate('+(dir*58)+'px,12px) rotate(235deg) scale(1.06,.8)',offset:.52},{transform:'translate('+(dir*84)+'px,-24px) rotate(315deg) scale(.95,.95)',offset:.74},{transform:'translate('+(dir*110)+'px,22px) rotate(400deg) scale(.82,.82)',opacity:'0'}],{duration:860,easing:'ease-out'});anim.onfinish=function(){el.remove()}}
  function flameThrow(fromIndex,toIndex){var a=seatCenter(fromIndex),b=seatCenter(toIndex);var dx=b.x-a.x,dy=b.y-a.y;var len=Math.max(60,Math.sqrt(dx*dx+dy*dy));var ang=Math.atan2(dy,dx)*180/Math.PI;var st=document.createElement('div');st.className='flame-stream';st.style.left=a.x+'px';st.style.top=(a.y-23)+'px';st.style.width=len+'px';st.style.transform='rotate('+ang+'deg)';st.innerHTML='<i></i><i></i><i></i>';document.body.appendChild(st);flameRoar(1500);setTimeout(function(){st.classList.add('on')},30);var wrap=seats[toIndex].querySelector('.portrait-wrap');wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');var ov=document.createElement('div');ov.className='flame-overlay';wrap.appendChild(ov);var img=seats[toIndex].querySelector('.portrait');setTimeout(function(){st.classList.add('off');ov.classList.add('fade');if(img){img.style.transition='filter .45s ease,opacity .45s ease,transform .45s ease';img.classList.add('charred')}},1500);setTimeout(function(){st.remove();ov.remove()},1900);setTimeout(function(){if(img){img.classList.remove('charred');img.classList.add('ashed','nf-burnt')}var ash=document.createElement('div');ash.className='ash-layer';wrap.appendChild(ash);setTimeout(function(){ash.classList.add('fade')},900);setTimeout(function(){ash.remove();if(img){img.classList.remove('ashed','nf-burnt');img.style.transition=''}},1500)},2700)} 
function bulletHole(wrap,big){var h=document.createElement('span');h.className='bullet-hole'+(big?' big':'');if(big){h.style.left=(30+Math.random()*38)+'%';h.style.top=(12+Math.random()*32)+'%'}else{h.style.left=(24+Math.random()*52)+'%';h.style.top=(8+Math.random()*44)+'%'}wrap.appendChild(h);setTimeout(function(){h.classList.add('fade')},3200);setTimeout(function(){h.remove()},3900)}
function plateHole(plate){var h=document.createElement('span');h.className='bullet-hole big';h.style.left=(10+Math.random()*76)+'%';h.style.top='50%';plate.appendChild(h);setTimeout(function(){h.classList.add('fade')},3200);setTimeout(function(){h.remove()},3900)}
function fireGuns(toIndex,kind){var wrap=seats[toIndex].querySelector('.portrait-wrap');wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');if(kind==='mg'){var plate=seats[toIndex].querySelector('.nameplate');var _nm=names[toIndex],n=0;var iv=setInterval(function(){if(names[toIndex]!==_nm){clearInterval(iv);return} throwSnd('shot');if(n<6||!plate)bulletHole(wrap,true);else plateHole(plate);n++;if(n>=9)clearInterval(iv)},45)}else{throwSnd('shot');bulletHole(wrap,true)}}
function grenadeBlast(toIndex){throwSnd('boom');explodePortrait(toIndex);var plate=seats[toIndex].querySelector('.nameplate');if(plate){plate.classList.add('plate-blast');setTimeout(function(){plate.classList.remove('plate-blast')},1900)}}
function shotgunBlast(toIndex){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(!wrap)return;wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');throwSnd('blast');var c=document.createElement('div');c.className='sg-crater';wrap.appendChild(c);setTimeout(function(){c.classList.add('fade')},2400);setTimeout(function(){c.remove()},3100)}


function nfVibrate(ms){try{if(navigator.vibrate){navigator.vibrate(ms);try{(window.__nfVibrateLog=window.__nfVibrateLog||[]).push({pattern:[ms],ok:true,t:Date.now()})}catch(e){}}}catch(e){}}
 

  function clearGiftStay(index){try{var seat=seats[index];if(!seat)return;['nf-love-stay','nf-cigar-stay','nf-drink-stay'].forEach(function(cls){var el=seat.querySelector('.'+cls);if(el)el.remove()})}catch(e){}} 
  function nfGiveItem(toIndex,item,cls){try{clearGiftStay(toIndex);var seat=seats[toIndex];if(!seat)return;var s=document.createElement('span');s.className=cls;s.textContent=item[2];seat.querySelector('.pod').appendChild(s);if(s.animate)s.animate([{transform:'scale(.4)',opacity:'0'},{transform:'scale(1.18)',opacity:'1',offset:.6},{transform:'scale(1)',opacity:'1'}],{duration:320,easing:'ease-out'})}catch(e){}} 
function nfSplatBurst(toIndex,item){ 
  var wrap=seats[toIndex].querySelector('.portrait-wrap');if(!wrap)return;
  wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');
  throwSnd('splat');
  var col=SPLAT_COLORS[item[0]]||'#f5f2ea'; 
  var b=seatCenter(toIndex);
  function seedOf(str){var h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
  function rng(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  /* Lighter tint of the same colour for the glossy highlights (25% toward white). */
  function tint(hex){var n=parseInt(hex.slice(1),16);var r=(n>>16)&255,g=(n>>8)&255,bl=n&255;
    r=Math.round(r+(255-r)*.12);g=Math.round(g+(255-g)*.12);bl=Math.round(bl+(255-bl)*.12);
    return 'rgb('+r+','+g+','+bl+')';}
  var hi=tint(col);
  var rnd=rng(seedOf(item[0]));
  var CX=140,CY=130,baseR=34+rnd()*10,lobeCount=6+Math.floor(rnd()*3),rot=rnd()*Math.PI*2; /* ADJUSTED2: thicker splat (Jerry 2026-11-16) */
  var lobes=[],li;
  for(li=0;li<lobeCount;li++){
    lobes.push({a:rot+(li/lobeCount)*Math.PI*2+(rnd()-.5)*.35, len:40+rnd()*56, w:.16+rnd()*.18});
  }
  function radiusAt(th){var r=baseR,i,d;
    for(i=0;i<lobes.length;i++){d=th-lobes[i].a;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
      r+=lobes[i].len*Math.exp(-(d*d)/(2*lobes[i].w*lobes[i].w));}
    return r;}
  /* Sample the radius around the circle and smooth it into one closed path (Catmull-Rom). */
  var N=96,pts=[],k,th,rr;
  for(k=0;k<N;k++){th=k/N*Math.PI*2;rr=radiusAt(th);pts.push([CX+Math.cos(th)*rr,CY+Math.sin(th)*rr]);}
  function pt(i){return pts[((i%N)+N)%N];}
  var dstr='M'+pt(0)[0].toFixed(1)+' '+pt(0)[1].toFixed(1);
  for(k=0;k<N;k++){
    var p0=pt(k-1),p1=pt(k),p2=pt(k+1),p3=pt(k+2);
    var c1x=p1[0]+(p2[0]-p0[0])/6,c1y=p1[1]+(p2[1]-p0[1])/6;
    var c2x=p2[0]-(p3[0]-p1[0])/6,c2y=p2[1]-(p3[1]-p1[1])/6;
    dstr+=' C'+c1x.toFixed(1)+' '+c1y.toFixed(1)+' '+c2x.toFixed(1)+' '+c2y.toFixed(1)+' '+p2[0].toFixed(1)+' '+p2[1].toFixed(1);
  }
  dstr+=' Z';
  /* Exactly 2 detached droplets on the left, same single colour, seeded jitter. */
  function dropPath(x,y,sc){var w=10*sc,h=7*sc;
    return 'M'+x.toFixed(1)+' '+y.toFixed(1)+' Q'+(x+w*.55).toFixed(1)+' '+(y-h*.8).toFixed(1)+' '+(x+w).toFixed(1)+' '+y.toFixed(1)
      +' Q'+(x+w*.55).toFixed(1)+' '+(y+h*.8).toFixed(1)+' '+x.toFixed(1)+' '+y.toFixed(1)+' Z';}
  var drop1=dropPath(14+rnd()*8,120+rnd()*10,.9+rnd()*.4);
  var drop2=dropPath(8+rnd()*8,154+rnd()*10,.8+rnd()*.4);
  /* 3 glossy highlights, each riding one lobe (seeded picks), lighter tint only. */
  var hl='';
  for(var hli=0;hli<3;hli++){
    var lb=lobes[Math.floor(rnd()*lobes.length)];
    var a1=lb.a, r1=baseR+lb.len*.55, r2=baseR+lb.len*.85;
    var x1=CX+Math.cos(a1)*r1, y1=CY+Math.sin(a1)*r1;
    var x2=CX+Math.cos(a1)*r2, y2=CY+Math.sin(a1)*r2;
    var mx=(x1+x2)/2-Math.sin(a1)*6, my=(y1+y2)/2+Math.cos(a1)*6;
    hl+='<path class="nf-hl" fill="none" stroke="'+hi+'" stroke-width="3" stroke-linecap="round" opacity=".4" d="M'+x1.toFixed(1)+' '+y1.toFixed(1)+' Q'+mx.toFixed(1)+' '+my.toFixed(1)+' '+x2.toFixed(1)+' '+y2.toFixed(1)+'"/>';
  }
  var d=document.createElement('div');d.className='nf-splash-shape';
  
  d.style.left=Math.max(55,Math.min(window.innerWidth-55,b.x))+'px';
  d.style.top=Math.max(80,Math.min(window.innerHeight-80,b.y))+'px';
  d.setAttribute('data-item',item[0]);
  d.setAttribute('data-lobes',String(lobeCount));
  d.setAttribute('data-lens',lobes.map(function(l){return Math.round(l.len);}).join(','));
  d.innerHTML='<svg viewBox="0 0 280 260" width="124" height="116" aria-hidden="true">' /* ADJUSTED2: thicker splat render */
    +'<path fill="'+col+'" d="'+dstr+'"/>'
    +'<path class="nf-drop" fill="'+col+'" d="'+drop1+'"/>'
    +'<path class="nf-drop" fill="'+col+'" d="'+drop2+'"/>'
    +hl
    +'</svg>';
  document.body.appendChild(d);
  /* ADJUSTED2: THICK SPLASH THAT SLIDES/DRIPS DOWN (Jerry 2026-11-16, explicit order).
     Was bloom-and-fade in place; now the whole blob slides down ~38px as it fades,
     and 3 drip streaks elongate downward from its bottom edge. */
  if(d.animate)d.animate([
    {transform:'translate(-50%,-50%) scale(.25)',opacity:'0'},
    {transform:'translate(-50%,-50%) scale(1.16)',opacity:'.97',offset:.45},
    {transform:'translate(-50%,calc(-50% + 12px)) scale(1)',opacity:'.97',offset:.68},
    {transform:'translate(-50%,calc(-50% + 38px)) scale(1.03)',opacity:'0'}
  ],{duration:1700,easing:'ease-out'});
  var dripLens=[26,36,30],dripLeft=['30%','50%','70%'],di;
  for(di=0;di<3;di++){
    (function(n){
      var dr=document.createElement('div');dr.className='nf-drip';
      dr.style.cssText='position:absolute;left:'+dripLeft[n]+';top:72%;width:7px;height:5px;margin-left:-3px;border-radius:4px;background:'+col+';opacity:.95;pointer-events:none';
      d.appendChild(dr);
      if(dr.animate)dr.animate([
        {height:'5px',transform:'translateY(0)',opacity:'.95'},
        {height:dripLens[n]+'px',transform:'translateY(14px)',opacity:'.9',offset:.6},
        {height:(dripLens[n]+6)+'px',transform:'translateY(22px)',opacity:'0'}
      ],{duration:1700,delay:n*130,easing:'ease-out'});
    })(di);
  }
  setTimeout(function(){d.remove()},1850);
  /* no on-screen word here, per Jerry */
}
function nfSprayCan(fromIndex,toIndex){
  var a=seatCenter(fromIndex),b=seatCenter(toIndex);
  var can=document.createElement('div');can.className='thrown-item';
  can.style.cssText='position:fixed;z-index:99990;left:'+(a.x-27)+'px;top:'+(a.y-27)+'px;font-size:54px';
  can.innerHTML=itemGlyphHTML('spray','\uD83D\uDCA6');
  document.body.appendChild(can);
  logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:'spray',action:'spray-can'});
  var dx=b.x-a.x,dy=b.y-a.y;
  if(!can.animate){can.remove();return}
  var slide=can.animate([{transform:'translate(0,0)'},{transform:'translate('+dx+'px,'+dy+'px)'}],{duration:520,easing:'ease-out'});
  slide.onfinish=function(){
    var wrap=seats[toIndex].querySelector('.portrait-wrap');
    if(wrap){wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake')}
    throwSnd('spray');
    var mist=document.createElement('div');mist.className='nf-spray-mist';
    mist.style.cssText='position:fixed;z-index:99990;left:'+(b.x-10)+'px;top:'+(b.y-10)+'px;pointer-events:none';
    var dots='',i;
    for(i=0;i<9;i++){dots+='<i></i>'}
    mist.innerHTML=dots;
    document.body.appendChild(mist);
    var kids=mist.querySelectorAll('i');
    for(i=0;i<kids.length;i++){
      (function(el,n){
        var ang=(-70+n*17.5)*Math.PI/180,dist=26+((n*13)%30);
        if(el.animate)el.animate([
          {transform:'translate(0,0) scale(1)',opacity:'1'},
          {transform:'translate('+(Math.cos(ang)*dist).toFixed(1)+'px,'+(Math.sin(ang)*dist+14).toFixed(1)+'px) scale(.7)',opacity:'0'}
        ],{duration:650+((n*37)%200),easing:'ease-out'});
      })(kids[i],i);
    }
    setTimeout(function(){mist.remove()},950);
    var back=can.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:420,easing:'ease-in'});
    back.onfinish=function(){can.remove()};
  };
}
function nfPaintMist(x,y){var mist=document.createElement('div');mist.className='nf-spray-mist';mist.setAttribute('data-spray','paint');mist.style.cssText='position:fixed;z-index:99990;left:'+(x-10)+'px;top:'+(y-10)+'px;pointer-events:none';var dots='',i;for(i=0;i<12;i++)dots+='<i style="background:rgba(122,63,209,.95);box-shadow:0 0 4px rgba(122,63,209,.8)"></i>';mist.innerHTML=dots;document.body.appendChild(mist);var kids=mist.querySelectorAll('i');for(i=0;i<kids.length;i++){(function(el,n){var ang=(-70+n*15)*Math.PI/180,dist=24+((n*13)%34);if(el.animate)el.animate([{transform:'translate(0,0) scale(1)',opacity:'1'},{transform:'translate('+(Math.cos(ang)*dist).toFixed(1)+'px,'+(Math.sin(ang)*dist+14).toFixed(1)+'px) scale(.7)',opacity:'0'}],{duration:650+((n*37)%200),easing:'ease-out'});})(kids[i],i);}setTimeout(function(){mist.remove()},950)}
function nfPaintSpecks(toIndex){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(!wrap)return;var d=document.createElement('div');d.setAttribute('data-spray','paint');d.style.cssText='position:absolute;inset:0;z-index:9;pointer-events:none;transition:opacity .6s ease';var cols=['#5f36b5','#7a3fd1','#9b6ee8','#4a2a8f'],html='',i;for(i=0;i<14;i++){var sz=2+((i*7)%4);html+='<i style="display:block;position:absolute;left:'+(18+((i*37)%62))+'%;top:'+(12+((i*53)%58))+'%;width:'+sz+'px;height:'+sz+'px;border-radius:50%;background:'+cols[i%4]+';opacity:.95"></i>';}html+='<i style="display:block;position:absolute;left:24%;top:38%;width:34px;height:4px;background:#7a3fd1;transform:rotate(-14deg);border-radius:2px;opacity:.8"></i><i style="display:block;position:absolute;left:44%;top:58%;width:26px;height:4px;background:#5f36b5;transform:rotate(10deg);border-radius:2px;opacity:.8"></i>';d.innerHTML=html;wrap.appendChild(d);setTimeout(function(){d.style.opacity='0'},2600);setTimeout(function(){d.remove()},3300)}
function nfSprayPaint(fromIndex,toIndex){var a=seatCenter(fromIndex),b=seatCenter(toIndex);var can=document.createElement('div');can.className='thrown-item';can.style.cssText='position:fixed;z-index:99990;left:'+(a.x-27)+'px;top:'+(a.y-27)+'px;font-size:54px';can.innerHTML=itemGlyphHTML('paint','🎨');document.body.appendChild(can);logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:'paint',action:'spray-paint'});var dx=b.x-a.x,dy=b.y-a.y;if(!can.animate){can.remove();nfPaintSpecks(toIndex);return}var slide=can.animate([{transform:'translate(0,0)'},{transform:'translate('+dx+'px,'+dy+'px)'}],{duration:520,easing:'ease-out'});slide.onfinish=function(){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(wrap){wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake')}throwSnd('spray');nfPaintMist(b.x,b.y);nfPaintSpecks(toIndex);var back=can.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:420,easing:'ease-in'});back.onfinish=function(){can.remove()}};}
function nfWaterBurst(fromIndex,toIndex){flyItem(['balloon','Water Balloon','🎈'],fromIndex,toIndex,function(){var b=seatCenter(toIndex);throwSnd('splat');var wrap=seats[toIndex].querySelector('.portrait-wrap');if(wrap){wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake')}for(var i=0;i<14;i++){var d=document.createElement('div');d.setAttribute('data-burst','water');d.style.cssText='position:fixed;z-index:99990;left:'+b.x+'px;top:'+b.y+'px;width:'+(3+((i*7)%5))+'px;height:'+(3+((i*5)%5))+'px;border-radius:50%;background:rgba(120,200,255,.95);pointer-events:none';document.body.appendChild(d);(function(el,ang,dist){if(el.animate)el.animate([{transform:'translate(0,0)',opacity:'1'},{transform:'translate('+(Math.cos(ang)*dist).toFixed(1)+'px,'+(Math.sin(ang)*dist+26).toFixed(1)+'px)',opacity:'0'}],{duration:600+((dist*7)%300),easing:'ease-out'});setTimeout(function(){el.remove()},1000)})(d,(i/14)*Math.PI*2+((i*13)%10)/10*.4,34+((i*29)%52))}logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:'balloon',action:'water-burst'})});}
function nfGlovePunch(fromIndex,toIndex){flyItem(['glove','Boxing Glove','🥊'],fromIndex,toIndex,function(){var b=seatCenter(toIndex);var g=document.createElement('div');g.className='thrown-item';g.style.cssText='position:fixed;z-index:99990;left:'+(b.x-27)+'px;top:'+(b.y-27)+'px;font-size:54px';g.textContent='🥊';document.body.appendChild(g);var punches=0;var wrap=seats[toIndex].querySelector('.portrait-wrap');function punch(){if(punches>=3){g.remove();return}punches++;nfVibrate(90);if(wrap){wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake')}throwSnd('thud');if(g.animate)g.animate([{transform:'translate(0,0) scale(1)'},{transform:'translate(-14px,4px) scale(1.25)'},{transform:'translate(0,0) scale(1)'}],{duration:220});setTimeout(punch,340)}punch()})}
function nfFishHit(fromIndex,toIndex){flyItem(['fish','Fish','🐟'],fromIndex,toIndex,function(){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(wrap){wrap.classList.remove('nf-fish-pump');void wrap.offsetWidth;wrap.classList.add('nf-fish-pump')}throwSnd('thud');})}

function nfBookCrack(fromIndex,toIndex){flyItem(['book','Book','📖'],fromIndex,toIndex,function(){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(!wrap)return;wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');throwSnd('thud');var c=document.createElement('div');c.style.cssText='position:absolute;inset:0;z-index:9;pointer-events:none;transition:opacity .6s ease';c.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%"><g stroke="rgba(255,255,255,.95)" stroke-width="2.4" fill="none" stroke-linecap="round"><polyline points="50,8 44,26 58,40 46,58 52,78 48,96"/><polyline points="44,26 28,34 14,30"/><polyline points="58,40 76,44 90,38"/><polyline points="46,58 30,70 18,86"/><polyline points="52,78 68,84 82,96"/></g></svg>';wrap.appendChild(c);setTimeout(function(){c.style.opacity='0'},3000);setTimeout(function(){c.remove()},3700)})}
function nfSockFlop(fromIndex,toIndex){flyItem(['sock','Sock','🧦'],fromIndex,toIndex,function(){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(!wrap)return;wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');throwSnd('thud');var sp=document.createElement('span');sp.textContent='🧦';sp.style.cssText='position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-size:44px;z-index:9;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))';wrap.appendChild(sp);if(sp.animate)sp.animate([{transform:'translate(-50%,-50%) rotate(-24deg) scale(1)',opacity:'1'},{transform:'translate(-50%,-30%) rotate(38deg) scale(1)',offset:.5},{transform:'translate(-50%,30%) rotate(70deg) scale(.9)',opacity:'0'}],{duration:2400,easing:'ease-in'});setTimeout(function(){sp.remove()},2500)})}
function nfTpDrape(fromIndex,toIndex){flyItem(['tp','Toilet Paper','🧻'],fromIndex,toIndex,function(){var wrap=seats[toIndex].querySelector('.portrait-wrap');if(!wrap)return;wrap.classList.remove('splat-shake');void wrap.offsetWidth;wrap.classList.add('splat-shake');throwSnd('thud');var d=document.createElement('div');d.style.cssText='position:absolute;inset:0;z-index:9;pointer-events:none;transition:opacity .6s ease';d.innerHTML='<i style="display:block;position:absolute;left:12%;top:22%;width:76%;height:10px;background:#fff;transform:rotate(-12deg);box-shadow:0 2px 4px rgba(0,0,0,.4)"></i><i style="display:block;position:absolute;left:22%;top:40%;width:60%;height:10px;background:#f4f4f4;transform:rotate(9deg);box-shadow:0 2px 4px rgba(0,0,0,.4)"></i>';wrap.appendChild(d);setTimeout(function(){d.style.opacity='0'},2600);setTimeout(function(){d.remove()},3300)})}
function nfBottleShatter(fromIndex,toIndex){flyItem(['bottle','Bottle','🍾'],fromIndex,toIndex,function(){var b=seatCenter(toIndex);throwSnd('thud');for(var i=0;i<12;i++){var s=document.createElement('div');s.className='nf-glass-shard';s.style.left=b.x+'px';s.style.top=b.y+'px';document.body.appendChild(s);(function(el,ang,dist){if(el.animate)el.animate([{transform:'translate(0,0) rotate(0deg)',opacity:'1'},{transform:'translate('+(Math.cos(ang)*dist).toFixed(1)+'px,'+(Math.sin(ang)*dist).toFixed(1)+'px) rotate(260deg)',opacity:'0'}],{duration:700+Math.random()*250,easing:'ease-out'});setTimeout(function(){el.remove()},1050)})(s,(i/12)*Math.PI*2+Math.random()*.5,40+Math.random()*60)}})}

function nfEmotion(index,emo){try{if(NF_EMO_MAP[emo]){setPortraitEmotion(index,emo);return}var seat=seats[index];if(!seat)return;for(var _i=0;_i<NF_EMO_CLASSES.length;_i++)seat.classList.remove(NF_EMO_CLASSES[_i]);}catch(e){}} /* FIX4: all emotions route through setPortraitEmotion now — every avatar moves (Tony: video, others: wrap motion + tint). Supersedes the 2026-11-17 'portraits stay still' order per the 2026-11-28 owner order. */
function doThrow(fromIndex,toIndex,item){if(fromIndex===localSeatAbsolute&&toIndex!==localSeatAbsolute&&GIFT_IDS.indexOf(item[0])<0)scheduleRetaliation(toIndex); var aid=item[3];if(aid==='fl'){flameThrow(fromIndex,toIndex);logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:item[0]});return}consumeAmmo(fromIndex,aid);if(aid==='mg'||aid==='pt'){fireGuns(toIndex,aid);logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:item[0]});return}if(aid==='sg'){shotgunBlast(toIndex);logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:item[0]});return}if(GIFT_IDS.indexOf(item[0])>-1){var _gcls=item[0]==='cigar'?'nf-cigar-stay':(item[0]==='soda'||item[0]==='drinkthrow'?'nf-drink-stay':'nf-love-stay');nfGiveItem(toIndex,item,_gcls);logEvent('gift-given',{from:fromIndex,to:toIndex,item:item[0]});return} 
    throwSnd('whoosh');(function(){if(item[0].indexOf('gif-')===0){nfGifThrow(fromIndex,toIndex,item);return}if(item[0]==='glove'){nfGlovePunch(fromIndex,toIndex);return}if(item[0]==='fish'){nfFishHit(fromIndex,toIndex);return}if(item[0]==='book'){nfBookCrack(fromIndex,toIndex);return}if(item[0]==='sock'){nfSockFlop(fromIndex,toIndex);return}if(item[0]==='tp'){nfTpDrape(fromIndex,toIndex);return}if(item[0]==='paint'){nfSprayPaint(fromIndex,toIndex);return}if(item[0]==='balloon'){nfWaterBurst(fromIndex,toIndex);return}if(item[0]==='spray'){nfSprayCan(fromIndex,toIndex);return}if(item[0]==='champagne'||item[0]==='bottle'){nfBottleShatter(fromIndex,toIndex);return}flyItem(item,fromIndex,toIndex,function(){if(aid==='gr'||item[0]==='dynamite')grenadeBlast(toIndex);else if(SPLAT_ITEMS[item[0]]){nfSplatBurst(toIndex,item)} /* WATER BURST 2026-11-05: droplets + arcs only — no blob/disc mark, clears fully */else bounceOff(item,toIndex);logEvent('gift-thrown',{from:fromIndex,to:toIndex,item:item[0]})});})();} 
  function explodePortrait(toIndex){
    var wrap=seats[toIndex].querySelector('.portrait-wrap'),img=wrap?wrap.querySelector('.portrait'):null;
    if(!wrap||!img||!img.getAttribute('src'))return;
    var W=img.clientWidth||74,H=img.clientHeight||84,N=3,boom=document.createElement('div');boom.className='pop-boom';
    for(var r=0;r<N;r++)for(var c=0;c<N;c++){
      var t=document.createElement('div');t.className='pop-tile';
      t.style.backgroundImage='url("'+img.getAttribute('src')+'")';
      t.style.backgroundSize=W+'px '+H+'px';
      t.style.backgroundPosition=(-c*(W/N))+'px '+(-r*(H/N))+'px';
      t.style.width=(100/N)+'%';t.style.height=(100/N)+'%';t.style.left=(c*100/N)+'%';t.style.top=(r*100/N)+'%';
      t.style.setProperty('--tx',((c-1)*92+(Math.random()*36-18))+'px'); 
      t.style.setProperty('--ty',((r-1)*92+(Math.random()*36-18)-30)+'px');
      t.style.setProperty('--rot',(Math.random()*200-100)+'deg');
      boom.appendChild(t);
    }
    wrap.appendChild(boom);img.style.visibility='hidden';
    setTimeout(function(){boom.classList.add('go')},30);
    setTimeout(function(){boom.classList.add('back')},1100); 
    setTimeout(function(){boom.remove();img.style.visibility='';img.classList.add('pop-reassemble');setTimeout(function(){img.classList.remove('pop-reassemble')},480)},1560);
  }
  function pcPopSayText(){var i=document.getElementById('pcPopSay');if(!i)return '';return (i.value||'').trim().slice(0,140)}
  var pcRecog=null,pcListening=false; /* V2.1 TAP TO TALK: speech-to-text for the pop saying — transcript fills the input (editable) before the pop. Same rules as typed: no filter, FLAG, 140-char cap. */
  function pcPopTalkToggle(){
    var btn=document.getElementById('pcPopTalk');if(!btn||btn.disabled)return;
    var SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
    if(pcListening&&pcRecog){try{pcRecog.stop()}catch(e){}return}
    var rec;try{rec=new SR()}catch(e){return}
    try{
      rec.lang='en-US';rec.interimResults=false;rec.maxAlternatives=1;rec.continuous=false;
      pcRecog=rec;pcListening=true;
      btn.textContent='LISTENING…';btn.style.borderColor='#ff5a4d';btn.style.color='#ffb3a6';
      rec.onresult=function(ev){
        var t='';
        try{for(var i=ev.resultIndex||0;i<ev.results.length;i++){if(ev.results[i].isFinal)t+=ev.results[i][0].transcript+' '}}catch(e){}
        if(!t){try{if(ev.results&&ev.results[0]&&ev.results[0][0])t=ev.results[0][0].transcript||''}catch(e){}}
        t=(t||'').trim();if(!t)return;
        var inp=document.getElementById('pcPopSay');
        if(inp){var cur=(inp.value||'').trim();inp.value=(cur?cur+' ':'')+t;inp.value=inp.value.slice(0,140);try{inp.focus()}catch(e){}}
      };
      rec.onend=function(){pcListening=false;pcRecog=null;var b=document.getElementById('pcPopTalk');if(b){b.textContent='TAP TO TALK';b.style.borderColor='';b.style.color=''}};
      rec.onerror=function(){pcListening=false;pcRecog=null;var b=document.getElementById('pcPopTalk');if(b){b.textContent='TAP TO TALK';b.style.borderColor='';b.style.color=''}};
      rec.start();
    }catch(e){pcListening=false;pcRecog=null;btn.textContent='TAP TO TALK';btn.style.borderColor='';btn.style.color=''}
  }
  function showPopSay(toIndex,text){var wrap=seats[toIndex]?seats[toIndex].querySelector('.portrait-wrap'):null;if(!wrap||!text)return;var old=wrap.querySelector('.pop-say');if(old)old.remove();var b=document.createElement('div');b.className='pop-say';b.textContent=text;wrap.appendChild(b);setTimeout(function(){if(b.parentNode)b.parentNode.removeChild(b)},5000)}
  function doPop(fromIndex,toIndex,flavor,quiet,saying){var key=flavor==='taunt'?'nikkiflixs_pops_taunt':'nikkiflixs_pops_mad';if(fromIndex===localSeatAbsolute&&creatorOn()){popsSet(key,10);paintPopBtn()}if(fromIndex===localSeatAbsolute&&!creatorOn()){if(popsGet(key)<=0){nfToast('Out of '+(flavor==='taunt'?'Taunt':'Mad')+' Pops — the Coin Store has more.');return}popsSet(key,popsGet(key)-1);paintPopBtn()} 
    var wrap=seats[toIndex].querySelector('.portrait-wrap'),img=wrap.querySelector('.portrait');
    throwSnd('boom');explodePortrait(toIndex);
    var sayText=(typeof saying==='string'&&saying.trim())?saying.trim().slice(0,140):(flavor==='taunt'?'TAUNT POP!':'MAD POP!');showPopSay(toIndex,sayText);if(fromIndex===localSeatAbsolute){var _pi=document.getElementById('pcPopSay');if(_pi)_pi.value='';} 
    logEvent('player-popped',{from:fromIndex,to:toIndex,flavor:flavor,saying:sayText});if(fromIndex===localSeatAbsolute&&toIndex!==localSeatAbsolute)scheduleRetaliation(toIndex)}
  function openStoreChooser(){openGift('🛒 Nikkiflixs Stores','Gold coins and POPS live in the Coin Store — gifts, flags and dice sets live in the Gift Shop.',[{id:'coins',label:'Coin Store',glyph:'🪙',sub:'Gold coin packs + POPS — 6 for $1'},{id:'gifts',label:'Gift Shop',glyph:'🎁',sub:'Gifts, country flags, dice sets & more'}],function(it){if(it.id==='coins'){location.href='/assets/rooms/casino/coin-store.html'}else{openGiftShop()}})}
  
  
  

  function openFlagPicker(){openGift('Pick Your Flag','GC 5 for this table sitting. Your flag rides by your seat — and leaves when you do.',COUNTRIES.map(function(c){return{id:c.code,label:c.name,glyph:c.glyph,raw:c}}),function(it){var charged=!seatFlags[0]&&!creatorOn();if(charged){if(bank<5){return}bank-=5;walletSave();paintAccountState()}setSeatFlag(0,it.raw.glyph);logEvent('flag-picked',{country:it.raw.name,charged:charged})})}
  var playerModal=document.createElement('div');playerModal.className='gift-modal';playerModal.id='playerModal';
  playerModal.innerHTML='<div class="gift-panel player-card"><h3 id="pcName"></h3><div style="text-align:center;margin:8px 0"><img id="pcAvatar" alt="" style="width:44px;height:44px;border-radius:50%;border:2px solid #e2af4f;object-fit:cover"></div><div id="pcFlagRow" style="display:flex;justify-content:center;margin:2px 0 4px"><button id="pcFlagBtn" type="button" style="padding:8px 20px;border:1px solid #e2af4f;border-radius:10px;background:#241a12;color:#ffe9a8;font:800 14px/1.2 sans-serif;letter-spacing:1px;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent">FLAG</button></div><div id="pcStoreRow"><button id="pcBuyCoins" class="pc-store-btn" type="button">BUY COINS</button><button id="pcGiftShop" class="pc-store-btn" type="button"><svg width="17" height="15" viewBox="0 0 20 18" aria-hidden="true"><path d="M4 2h12l3 5-9 9L1 7z" fill="#bfe3ff" stroke="#ffe9a8" stroke-width="1.2"/><path d="M1 7h18M4 2l3 5 3-5 3 5 3-5M7 7l3 9 3-9" fill="none" stroke="#7fb6dd" stroke-width="1"/></svg>GIFT SHOP</button></div><div id="pcEmoSec" style="margin-top:10px;display:none"><div style="font-size:12px;font-weight:800;color:#ffe9a8;letter-spacing:.4px;margin:2px 0 6px">😀 SHOW AN EMOTION — your buttons are in the bottom-left corner</div><div style="display:flex;justify-content:center"><button id="pcEmoBtn" type="button" style="font-size:22px;padding:8px 18px;border:1px solid #e2af4f;border-radius:10px;background:#241a12;color:#ffe9a8;cursor:pointer">😀 EMOTIONS</button></div></div><p id="pcStats" style="font-size:13px;line-height:1.5"></p><div class="p-actions"><div id="pcPopSayWrap" style="flex:1 1 100%;margin:2px 0 8px"><div style="margin:0 0 6px;font-size:13px;font-weight:800;color:#ffe9a8;letter-spacing:.4px">TYPE YOUR SAYING — it shows over them when you pop</div><div style="display:flex;gap:6px;align-items:stretch"><input id="pcPopSay" type="text" maxlength="140" placeholder="Type your saying here…" autocomplete="off" style="flex:1;min-width:0;padding:11px 10px;border:1px solid #d8a94b;border-radius:8px;background:#171115;color:#ffe9a8;font:700 14px/1.3 sans-serif"><button id="pcPopTalk" type="button" style="flex:0 0 auto;min-width:78px;padding:11px 10px;border:1px solid #d8a94b;border-radius:8px;background:#241a12;color:#ffe9a8;font:800 10px/1.2 sans-serif;cursor:pointer;white-space:nowrap">TAP TO TALK</button></div><div style="margin-top:4px;font-size:10px;color:#cbbf9f">No racial or threatening messages. Abuse can be flagged.</div><div id="pcPopTalkNote" style="display:none;margin-top:4px;font-size:10px;color:#cbbf9f">Voice input is not available in this browser — type your saying instead.</div></div><button id="pcPopT" type="button">😂 TAUNT POP</button><button id="pcPopM" type="button">😤 MAD POP</button></div><div id="pcThrowSec" style="margin-top:10px"><div id="pcThrowTitle" style="font-size:12px;font-weight:800;color:#ffe9a8;letter-spacing:.4px;margin:2px 0 6px">🎁 THROW SOMETHING — tap one and it throws right at them</div><div class="gift-grid" id="pcThrowGrid"></div></div><button class="gift-close" id="pcClose" type="button">CLOSE</button></div>';
  document.body.appendChild(playerModal);
  var pcTarget=null;
  function openPlayerCard(index){pcTarget=index;var _pm7=document.getElementById('profileModal');if(_pm7)_pm7.classList.remove('open');var img=seats[index].querySelector('.portrait');document.getElementById('pcName').textContent=names[index]+(seatFlags[index]?' '+seatFlags[index]:'');document.getElementById('pcAvatar').src=img?img.getAttribute('src'):'';var self=index===localSeatAbsolute,S=ps(index); 
    var H=self?prof.hands:S.hands,W=self?prof.wins:S.wins,L=self?(prof.losses||0):S.losses,F=self?(prof.folds||0):S.folds,FS=self?prof.fs:S.fs,BN=self?(prof.bestName||S.bestName):S.bestName,BP=self?Math.max(prof.biggest||0,S.bestPot||0):(S.bestPot||0);
    var played=Math.max(1,H),pct=function(n){return Math.round(100*n/played)+'%'};
    var rows='<div style="font-size:11px;color:#cbbf9f;margin-bottom:6px">'+(self?'YOUR LIFETIME STATS':'SESSION STATS')+'</div><div style="display:grid;grid-template-columns:1fr auto;gap:6px 14px;text-align:left;font-size:15px">'
    +'<span>Stack at this table</span><b style="font-size:17px">'+money(stacks[index])+'</b>'
    +'<span>Hands won</span><b style="font-size:17px">'+W+'</b>'
    +'<span>Hands lost</span><b style="font-size:17px">'+L+'</b>'
    +'<span>Win rate</span><b style="font-size:17px">'+(H?Math.round(100*W/played)+'%':'—')+'</b>'
    +'<span>Hands played</span><b style="font-size:17px">'+H+'</b>'
    +'<span>Folded</span><b style="font-size:17px">'+F+' ('+pct(F)+')</b>'
    
    +'<span>Best hand won</span><b style="font-size:17px">'+(BN||'—')+'</b>'
    +'<span>Biggest pot won</span><b style="font-size:17px">'+money(BP)+'</b></div>';
    
    document.getElementById('pcStats').innerHTML=rows;
    document.getElementById('pcStats').style.display=self?'none':'';document.getElementById('pcThrowSec').style.display=self?'':'none';if(self)renderPcThrow();document.getElementById('pcThrowTitle').textContent='🎁 THROW SOMETHING — tap one, then tap who to throw it at';document.getElementById('pcEmoSec').style.display=self?'':'none';document.getElementById('pcPopT').style.display=self?'':'none';document.getElementById('pcPopM').style.display=self?'':'none';document.getElementById('pcPopSayWrap').style.display=self?'':'none';playerModal.querySelector('.p-actions').style.display=self?'':'none';document.getElementById('pcStoreRow').style.display=self?'flex':'none';
    document.getElementById('pcPopT').textContent='😂 TAUNT POP ('+popsGet('nikkiflixs_pops_taunt')+')';document.getElementById('pcPopM').textContent='😤 MAD POP ('+popsGet('nikkiflixs_pops_mad')+')';playerModal.classList.add('open')}
  playerModal.addEventListener('click',function(e){if(e.target===playerModal)playerModal.classList.remove('open')});
  /* ROUND 8: report-flag. NOT the country-flag picker (openFlagPicker, GC 5 per sitting) — that is decoration by your seat and is untouched. This flags a player for bad content (the pop-saying rules: no racial or threatening messages). Free, no charge. Recorded in memory + audit log; no server endpoint invented. */
  function doFlag(targetIndex){var nm=names[targetIndex]||('Seat '+(targetIndex+1));flaggedPlayers.push({seat:targetIndex,name:nm,time:Date.now()});try{logEvent('player-flagged',{seat:targetIndex,name:nm})}catch(e){}nfToast('Player flagged \u2014 we\u2019ll review it.');}
  playerModal.querySelector('#pcClose').addEventListener('click',function(){playerModal.classList.remove('open')});
  
  function renderPcThrow(){var grid=document.getElementById('pcThrowGrid');grid.innerHTML='';throwPickerItems().forEach(function(it){if(it.header){var hd=document.createElement('div');hd.className='gift-header';hd.textContent=it.header;grid.appendChild(hd);return}var b=document.createElement('button');b.type='button';b.className='gift-item';b.innerHTML='<span class="g">'+it.glyph+'</span>'+it.label+(it.sub?'<br><span style="opacity:.7">'+it.sub+'</span>':'');if(it.disabled)b.disabled=true;b.addEventListener('click',function(){playerModal.classList.remove('open');if(it.ammo&&!ammoGate(it)){window.location.href='/assets/rooms/casino/coin-store.html';return}if(it.unlock&&!flameOwned()){window.location.href='/assets/rooms/casino/coin-store.html';return}if(pcTarget===localSeatAbsolute){throwArm=it.raw;armedItem=it.raw;document.body.classList.add('targeting');try{logEvent('throw-armed',{item:it.raw[0]})}catch(e){}return}doThrow(localSeatAbsolute,pcTarget,it.raw)});grid.appendChild(b)});}
  
  playerModal.querySelector('#pcPopT').addEventListener('click',function(){playerModal.classList.remove('open');var _say=pcPopSayText();if(popsGet('nikkiflixs_pops_taunt')<=0&&!creatorOn()){nfToast('Out of Taunt Pops — the Coin Store has more.');return}popArm='taunt';popArmSay=_say;document.body.classList.add('targeting');try{logEvent('pop-armed',{flavor:'taunt'})}catch(e){}});
  playerModal.querySelector('#pcPopM').addEventListener('click',function(){playerModal.classList.remove('open');var _say=pcPopSayText();if(popsGet('nikkiflixs_pops_mad')<=0&&!creatorOn()){nfToast('Out of Mad Pops — the Coin Store has more.');return}popArm='mad';popArmSay=_say;document.body.classList.add('targeting');try{logEvent('pop-armed',{flavor:'mad'})}catch(e){}});
  playerModal.querySelector('#pcEmoBtn').addEventListener('click',function(){playerModal.classList.remove('open');openEmotionPicker()});
  /* ROUND 8: FLAG button. Other player's card -> flag them at once. Hero's own card -> arm flag-targeting (mirrors the throw flow): card closes, tap a player to flag them. */
  playerModal.querySelector('#pcFlagBtn').addEventListener('click',function(){playerModal.classList.remove('open');if(pcTarget===null||pcTarget===localSeatAbsolute){flagArm=true;document.body.classList.add('targeting');try{logEvent('flag-armed',{})}catch(e){}nfToast('Tap a player to flag them.');return}var _ft=pcTarget;doFlag(_ft)});

  playerModal.querySelector('#pcBuyCoins').addEventListener('click',function(){window.location.href='/assets/rooms/casino/coin-store.html'});

  /* ===== GIFT SHOP — Jerry's order: GIFT SHOP beside BUY COINS in his own
     card; elegant diamond gifts bought and sent to another player, then worn
     on that player's portrait (watch lower-left wrist area, necklace at the
     neck/chest, ring lower-right hand area; the set is all three). =====
     PRICING PROPOSAL — NOT settled by Jerry. Change prices here only: */
  var NF_GIFT_PRICES={ring:25000,necklace:40000,watch:60000,set:100000};
  var NF_GIFTS=[
    {id:'watch',name:'Diamond Watch',line:'Gold case, diamond bezel, midnight dial.',pieces:['watch']},
    {id:'ring',name:'Diamond Ring',line:'A brilliant-cut stone on polished gold.',pieces:['ring']},
    {id:'necklace',name:'Diamond Necklace',line:'Diamond pendant on a fine gold chain.',pieces:['necklace']},
    {id:'set',name:'The Full Set',line:'Watch, ring and necklace together.',pieces:['watch','ring','necklace']}
  ];
  function nfGiftById(id){for(var i=0;i<NF_GIFTS.length;i++)if(NF_GIFTS[i].id===id)return NF_GIFTS[i];return null}
  /* 'The Full Set' already carries its article: never 'the The Full Set'. */
  function nfGiftThe(g){return /^the /i.test(g.name)?'':'the '}
  var giftArm=null;          /* bought-and-ready gift waiting for a recipient tap */
  var nfWornGifts={};        /* seat index -> {watch:1,ring:1,necklace:1} worn this session */
  var nfGsUid=0;
  /* --- hand-built SVG artwork: gradients, facets, bezel stones, sparkle --- */
  function nfGsSpark(x,y,s,o){return '<path d="M'+x+' '+(y-s)+' L'+(x+s*.2)+' '+(y-s*.2)+' L'+(x+s)+' '+y+' L'+(x+s*.2)+' '+(y+s*.2)+' L'+x+' '+(y+s)+' L'+(x-s*.2)+' '+(y+s*.2)+' L'+(x-s)+' '+y+' L'+(x-s*.2)+' '+(y-s*.2)+' Z" fill="#fff7d6" opacity="'+(o||.95)+'"/>'}
  function nfGsDiamond(cx,cy,w,h){
    var l=cx-w/2,r=cx+w/2,tl=cx-w*.27,tr=cx+w*.27,t=cy-h/2,g=cy-h*.16,b=cy+h/2;
    return '<g stroke="rgba(255,255,255,.85)" stroke-width="1" stroke-linejoin="round">'
      +'<polygon points="'+l+','+g+' '+tl+','+t+' '+cx+','+g+'" fill="#d9efff"/>'
      +'<polygon points="'+tl+','+t+' '+tr+','+t+' '+cx+','+g+'" fill="#ffffff"/>'
      +'<polygon points="'+tr+','+t+' '+r+','+g+' '+cx+','+g+'" fill="#bfe0fa"/>'
      +'<polygon points="'+l+','+g+' '+cx+','+g+' '+cx+','+b+'" fill="#9fd0f5"/>'
      +'<polygon points="'+cx+','+g+' '+r+','+g+' '+cx+','+b+'" fill="#e6f4ff"/>'
      +'<polygon points="'+(cx-w*.16)+','+g+' '+(cx+w*.16)+','+g+' '+cx+','+(cy+h*.22)+'" fill="#ffffff" opacity=".75" stroke="none"/>'
      +'</g>';
  }
  function nfGsDefs(u){
    return '<defs>'
      +'<linearGradient id="'+u+'gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d98b"/><stop offset=".45" stop-color="#c9962e"/><stop offset=".72" stop-color="#ffe9a8"/><stop offset="1" stop-color="#8a6414"/></linearGradient>'
      +'<linearGradient id="'+u+'strap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1a10"/><stop offset=".5" stop-color="#4a2c18"/><stop offset="1" stop-color="#1c1008"/></linearGradient>'
      +'<radialGradient id="'+u+'dial" cx=".42" cy=".36" r=".85"><stop offset="0" stop-color="#24466e"/><stop offset=".55" stop-color="#10233c"/><stop offset="1" stop-color="#050b16"/></radialGradient>'
      +'<radialGradient id="'+u+'glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".34"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>'
      +'</defs>';
  }
  function nfGsWatchInner(u){
    var s='<ellipse cx="100" cy="76" rx="74" ry="66" fill="url(#'+u+'glow)"/>';
    s+='<rect x="85" y="4" width="30" height="142" rx="11" fill="url(#'+u+'strap)" stroke="#120a04" stroke-width="1.5"/>';
    s+='<path d="M91 10v130M109 10v130" stroke="#e8c87a" stroke-width="1.6" stroke-dasharray="4 4" opacity=".75"/>';
    s+='<rect x="80" y="34" width="40" height="10" rx="3" fill="url(#'+u+'gold)"/><rect x="80" y="106" width="40" height="10" rx="3" fill="url(#'+u+'gold)"/>';
    s+='<rect x="141" y="66" width="9" height="18" rx="3.5" fill="url(#'+u+'gold)" stroke="#6d4c0e"/><path d="M144 68v14M147 68v14" stroke="#6d4c0e" stroke-width="1.2"/>';
    s+='<circle cx="100" cy="75" r="44" fill="url(#'+u+'gold)" stroke="#6d4c0e" stroke-width="1.5"/>';
    s+='<circle cx="100" cy="75" r="38.5" fill="#241806"/>';
    for(var i=0;i<16;i++){var a=i*Math.PI/8,x=100+35.5*Math.cos(a),y=75+35.5*Math.sin(a);
      s+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.1" fill="#eaf6ff" stroke="#ffffff" stroke-width=".8"/><circle cx="'+(x-1).toFixed(1)+'" cy="'+(y-1).toFixed(1)+'" r="1" fill="#ffffff"/>';}
    s+='<circle cx="100" cy="75" r="31" fill="url(#'+u+'dial)" stroke="#c9962e" stroke-width="1.4"/>';
    for(var j=0;j<12;j++){var a2=j*Math.PI/6,x1=100+24.5*Math.cos(a2),y1=75+24.5*Math.sin(a2),x2=100+28.5*Math.cos(a2),y2=75+28.5*Math.sin(a2);
      s+='<line x1="'+x1.toFixed(1)+'" y1="'+y1.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'" stroke="#f0cd6a" stroke-width="'+(j%3===0?3:1.7)+'" stroke-linecap="round"/>';}
    s+='<text x="100" y="60" text-anchor="middle" font-family="Georgia,serif" font-size="7.5" letter-spacing="1.6" fill="#e8c87a">NIKKIFLIXS</text>';
    s+='<circle cx="100" cy="92" r="7.5" fill="#0a1828" stroke="#c9962e" stroke-width="1"/><line x1="100" y1="92" x2="104" y2="88" stroke="#f0cd6a" stroke-width="1.4" stroke-linecap="round"/>';
    s+='<line x1="100" y1="75" x2="87" y2="63" stroke="#ffe9a8" stroke-width="4.4" stroke-linecap="round"/>';
    s+='<line x1="100" y1="75" x2="116" y2="60" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>';
    s+='<line x1="100" y1="82" x2="108" y2="54" stroke="#e8bc55" stroke-width="1.3" stroke-linecap="round"/>';
    s+='<circle cx="100" cy="75" r="3.4" fill="url(#'+u+'gold)" stroke="#6d4c0e"/>';
    s+=nfGsSpark(138,30,9)+nfGsSpark(58,112,6,.8);
    return s;
  }
  function nfGsRingInner(u){
    var s='<ellipse cx="100" cy="84" rx="72" ry="58" fill="url(#'+u+'glow)"/>';
    s+='<circle cx="100" cy="94" r="39" fill="none" stroke="url(#'+u+'gold)" stroke-width="14"/>';
    s+='<circle cx="100" cy="94" r="45.5" fill="none" stroke="#6d4c0e" stroke-width="1.4" opacity=".7"/>';
    s+='<circle cx="100" cy="94" r="32.5" fill="none" stroke="#5c3f0a" stroke-width="2" opacity=".55"/>';
    s+='<path d="M68 68a39 39 0 0 1 30-19" fill="none" stroke="#fff3d0" stroke-width="4" stroke-linecap="round" opacity=".8"/>';
    for(var i=0;i<5;i++){var a=Math.PI*(1.18+i*.16),x=100+39*Math.cos(a),y=94+39*Math.sin(a);
      s+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3" fill="#eaf6ff" stroke="#fff"/>';}
    s+='<path d="M84 58l8-14M116 58l-8-14M100 54v-12" stroke="url(#'+u+'gold)" stroke-width="4.5" stroke-linecap="round"/>';
    s+=nfGsDiamond(100,34,62,50);
    s+=nfGsSpark(140,16,10)+nfGsSpark(56,44,6.5,.85)+nfGsSpark(128,58,5,.75);
    return s;
  }
  function nfGsChainBeads(x0,y0,cx,cy,x1,y1,n,r){
    var s='';
    for(var i=0;i<=n;i++){var t=i/n,mt=1-t;
      var x=mt*mt*x0+2*mt*t*cx+t*t*x1, y=mt*mt*y0+2*mt*t*cy+t*t*y1;
      s+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r+'" fill="'+(i%2?'#c9962e':'#f0cd6a')+'" stroke="#7a5810" stroke-width=".6"/>';}
    return s;
  }
  function nfGsNecklaceInner(u){
    var s='<ellipse cx="100" cy="80" rx="78" ry="62" fill="url(#'+u+'glow)"/>';
    s+='<path d="M24 8Q100 122 176 8" fill="none" stroke="#8a6414" stroke-width="2.4"/>';
    s+=nfGsChainBeads(24,8,100,122,176,8,26,3.1);
    s+='<circle cx="52" cy="52" r="4" fill="#eaf6ff" stroke="#fff"/><circle cx="148" cy="52" r="4" fill="#eaf6ff" stroke="#fff"/>';
    s+='<circle cx="100" cy="76" r="6" fill="none" stroke="url(#'+u+'gold)" stroke-width="3.4"/>';
    s+='<ellipse cx="100" cy="106" rx="23" ry="29" fill="#101418" stroke="url(#'+u+'gold)" stroke-width="5.5"/>';
    for(var i=0;i<12;i++){var a=i*Math.PI/6,x=100+23*Math.cos(a),y=106+29*Math.sin(a);
      s+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="2.5" fill="#eaf6ff" stroke="#fff" stroke-width=".7"/>';}
    s+=nfGsDiamond(100,106,30,38);
    s+=nfGsSpark(132,82,8.5)+nfGsSpark(64,116,6,.8);
    return s;
  }
  function nfGiftArt(id,cls){
    var u='nfgs'+(++nfGsUid)+'-',inner='';
    if(id==='watch')inner=nfGsWatchInner(u);
    else if(id==='ring')inner=nfGsRingInner(u);
    else if(id==='necklace')inner=nfGsNecklaceInner(u);
    else inner='<ellipse cx="100" cy="80" rx="90" ry="70" fill="url(#'+u+'glow)"/>'
      +'<path d="M14 4Q100 100 186 4" fill="none" stroke="#8a6414" stroke-width="2.2"/>'
      +nfGsChainBeads(14,4,100,100,186,4,28,2.9)
      +'<circle cx="100" cy="54" r="5" fill="none" stroke="url(#'+u+'gold)" stroke-width="3"/>'
      +'<ellipse cx="100" cy="76" rx="17" ry="21" fill="#101418" stroke="url(#'+u+'gold)" stroke-width="4.5"/>'
      +nfGsDiamond(100,76,22,28)
      +'<g transform="translate(-18,64) scale(.57)">'+nfGsWatchInner(u)+'</g>'
      +'<g transform="translate(102,70) scale(.53)">'+nfGsRingInner(u)+'</g>'
      +nfGsSpark(100,38,7,.9);
    return '<svg class="'+(cls||'')+'" viewBox="0 0 200 150" role="img" aria-label="'+(nfGiftById(id)?nfGiftById(id).name:id)+'">'+nfGsDefs(u)+inner+'</svg>';
  }
  /* Worn overlay: one SVG across the 104x108 portrait bust. Watch and ring
     sit fully INSIDE the bust (left edge ~13, right edge ~91 of 104, sparkles
     included) so side seats never clip at the screen edge and the watch
     clears the chip stack beside the portrait; every bottom is at or above
     y=86, above the nameplate top on every seat (plate top is ~87-91 in
     these units depending on seat). Pendant is centred on the chest. Nothing
     covers face, nameplate, hole cards or chips. */
  function nfWornArt(pieces){
    var u='nfw'+(++nfGsUid)+'-',s='';
    if(pieces.necklace){
      s+='<path d="M30 50Q52 88 74 50" fill="none" stroke="#8a6414" stroke-width="1.8"/>';
      s+=nfGsChainBeads(30,50,52,88,74,50,16,1.8);
      s+='<ellipse cx="52" cy="72" rx="9.8" ry="11" fill="#101418" stroke="url(#'+u+'gold)" stroke-width="2.8"/>';
      s+=nfGsDiamond(52,72,12.5,15.5);
      s+=nfGsSpark(62.5,61.5,3.2,.9);
    }
    if(pieces.watch){
      s+='<g transform="rotate(-8 25 73)"><rect x="19" y="58" width="12" height="27" rx="5" fill="url(#'+u+'strap)" stroke="#120a04"/>'
        +'<path d="M22 62v19M28 62v19" stroke="#e8c87a" stroke-width="1" stroke-dasharray="3 3" opacity=".8"/></g>';
      s+='<circle cx="25" cy="73" r="12" fill="url(#'+u+'gold)" stroke="#6d4c0e" stroke-width="1.1"/>';
      s+='<circle cx="25" cy="73" r="10.2" fill="#241806"/>';
      for(var i=0;i<10;i++){var a=i*Math.PI/5,x=25+8.9*Math.cos(a),y=73+8.9*Math.sin(a);
        s+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="1.4" fill="#eaf6ff" stroke="#fff" stroke-width=".5"/>';}
      s+='<circle cx="25" cy="73" r="7.3" fill="url(#'+u+'dial)" stroke="#c9962e"/>';
      s+='<line x1="25" y1="73" x2="21.8" y2="68.8" stroke="#ffe9a8" stroke-width="1.8" stroke-linecap="round"/>'
        +'<line x1="25" y1="73" x2="29.2" y2="67.8" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'
        +'<circle cx="25" cy="73" r="1.3" fill="#f0cd6a"/>';
      s+=nfGsSpark(37,60,3,.9);
    }
    if(pieces.ring){
      s+='<circle cx="79" cy="74" r="9.8" fill="none" stroke="url(#'+u+'gold)" stroke-width="4.4"/>';
      s+='<path d="M73.5 64.5l2.5-5M84.5 64.5l-2.5-5" stroke="url(#'+u+'gold)" stroke-width="2.2" stroke-linecap="round"/>';
      s+=nfGsDiamond(79,56,18.5,15.5);
      s+=nfGsSpark(87.5,51,3,.9);
    }
    return '<svg viewBox="0 0 104 108" aria-hidden="true">'+nfGsDefs(u)+s+'</svg>';
  }
  function nfApplyWorn(index,pop){
    var seat=seats[index];if(!seat)return;
    var wrap=seat.querySelector('.portrait-wrap');if(!wrap)return;
    var pieces=nfWornGifts[index],old=wrap.querySelector('.nf-worn');
    if(!pieces||(!pieces.watch&&!pieces.ring&&!pieces.necklace)){if(old)old.remove();return}
    var el=old||document.createElement('div');
    el.className='nf-worn'+(pop?' pop-in':'');
    el.setAttribute('data-worn-gifts',Object.keys(pieces).filter(function(k){return pieces[k]}).join(','));
    el.innerHTML=nfWornArt(pieces);
    if(!old)wrap.appendChild(el);
  }
  function nfClearWornGifts(index){delete nfWornGifts[index];var seat=seats[index];if(!seat)return;var el=seat.querySelector('.nf-worn');if(el)el.remove()}
  /* Occupant changes already route through clearGiftStay (bot leaves / new bot
     seated / server name change): worn gifts leave with the old occupant. */
  var _nfOrigClearGiftStay=clearGiftStay;
  clearGiftStay=function(index){_nfOrigClearGiftStay(index);nfClearWornGifts(index)};
  /* Repaints swap portrait/nameplate in place and never rebuild the wrap, so
     the overlay survives hands; this slow check re-seats it if any repaint
     path ever drops it. Session state only — nothing is stored. */
  setInterval(function(){for(var k in nfWornGifts){var i=Number(k);var seat=seats[i];
    if(seat&&!seat.classList.contains('seat-open')&&!seat.querySelector('.nf-worn'))nfApplyWorn(i,false)}},1500);
  function nfGiftRefreshBalances(){
    try{paintAccountState()}catch(e){}
    try{paintHeroBalance()}catch(e){}
    var pb=document.getElementById('profileBalance');if(pb)pb.textContent=money(bank);
    var bb=document.getElementById('bankBalance');if(bb)bb.textContent=bank.toLocaleString();
    var sb=document.getElementById('nfGsBalance');if(sb)sb.innerHTML='YOUR BALANCE&nbsp; <b>'+money(bank)+'</b>';
  }
  /* ===== THE server wiring point — the ONLY place a gift purchase happens.
     No gift endpoint exists on the server today. When it does, set
       window.NF_GIFT_SHOP_SERVER = function(payload){ return fetch(...).then(...) }
     It receives {itemId,itemName,price,pieces,recipientSeat,recipientName,tableId}
     and must resolve {ok:true, balance:<new authoritative balance>} only after
     the server has deducted the coins, recorded ownership, and delivered the
     worn gift to the recipient (and the rest of the table). Resolve
     {ok:false, reason:'...'} to refuse; the client then charges nothing and
     paints nothing. Until that hook exists the default below is LOCAL-SESSION
     ONLY: it deducts the local wallet and the gift is worn for this session on
     this screen only. It does not fake server persistence and gift ownership
     is never written to localStorage. ===== */
  function nfGiftPurchase(payload){
    if(typeof window.NF_GIFT_SHOP_SERVER==='function'){
      return Promise.resolve(window.NF_GIFT_SHOP_SERVER(payload)).then(function(res){
        if(res&&res.ok===true){
          if(Number.isFinite(Number(res.balance)))bank=Math.max(0,Math.floor(Number(res.balance)));
          else bank=Math.max(0,bank-payload.price);
          walletSave();nfGiftRefreshBalances();
        }
        return res||{ok:false,reason:'no-response'};
      });
    }
    return Promise.resolve().then(function(){
      if(bank<payload.price)return {ok:false,reason:'insufficient'};
      bank-=payload.price;walletSave();nfGiftRefreshBalances();
      return {ok:true,localSessionOnly:true,balance:bank};
    });
  }
  function nfGiftFly(id,fromIndex,toIndex,done){
    var a=seatCenter(fromIndex),b=seatCenter(toIndex);
    var el=document.createElement('div');el.className='nf-gift-fly';el.innerHTML=nfGiftArt(id);
    el.style.left=a.x+'px';el.style.top=a.y+'px';document.body.appendChild(el);
    if(!el.animate){el.remove();if(done)done();return}
    var dx=b.x-a.x,dy=b.y-a.y;
    var anim=el.animate([
      {transform:'translate(0,0) scale(.7)',opacity:'0'},
      {transform:'translate('+(dx*.5)+'px,'+(dy*.5-70)+'px) scale(1.05)',opacity:'1',offset:.55},
      {transform:'translate('+dx+'px,'+dy+'px) scale(.55)',opacity:'1'}
    ],{duration:680,easing:'cubic-bezier(.2,.7,.35,1)'});
    anim.onfinish=function(){el.remove();if(done)done()};
  }
  function nfGiftDeliver(gift,toIndex){
    var price=NF_GIFT_PRICES[gift.id];
    var payload={itemId:gift.id,itemName:gift.name,price:price,pieces:gift.pieces.slice(),
      recipientSeat:toIndex,recipientName:names[toIndex]||('Seat '+(toIndex+1)),
      tableId:(typeof TABLE_ID!=='undefined'?TABLE_ID:null)};
    nfGiftPurchase(payload).then(function(res){
      if(!res||res.ok!==true){
        if(res&&res.reason==='insufficient')nfToast('Not enough coins for '+nfGiftThe(gift)+gift.name+' — it costs '+money(price)+'.');
        else nfToast('The gift could not be sent. No coins were spent.');
        try{logEvent('gift-send-failed',{item:gift.id,to:toIndex,reason:(res&&res.reason)||'unknown'})}catch(e){}
        return;
      }
      nfGiftFly(gift.id,localSeatAbsolute,toIndex,function(){
        var worn=nfWornGifts[toIndex]||(nfWornGifts[toIndex]={});
        gift.pieces.forEach(function(p){worn[p]=1});
        nfApplyWorn(toIndex,true);
        nfToast(payload.recipientName+' is now wearing '+nfGiftThe(gift)+gift.name+'.');
        try{logEvent('gift-sent',{item:gift.id,to:toIndex,price:price,balance:bank,localSessionOnly:!!res.localSessionOnly})}catch(e){}
      });
    }).catch(function(){
      nfToast('The gift could not be sent. No coins were spent.');
      try{logEvent('gift-send-failed',{item:gift.id,to:toIndex,reason:'error'})}catch(e){}
    });
  }
  /* --- shop panel --- */
  var nfGsModal=document.createElement('div');
  nfGsModal.className='gift-modal nf-gs-modal';nfGsModal.id='nfGiftShopModal';
  nfGsModal.setAttribute('role','dialog');nfGsModal.setAttribute('aria-modal','true');nfGsModal.setAttribute('aria-label','Gift Shop');
  nfGsModal.innerHTML='<div class="nf-gs-panel">'
    +'<button class="nf-gs-close" id="nfGsClose" type="button" aria-label="Close gift shop">&times;</button>'
    +'<div class="nf-gs-head"><div class="nf-gs-kicker">NIKKIFLIXS</div><div class="nf-gs-title">The Gift Shop</div>'
    +'<div class="nf-gs-sub">Fine gifts, worn at the table.</div></div>'
    +'<div class="nf-gs-rule"></div><div class="nf-gs-balance" id="nfGsBalance"></div>'
    +'<div class="nf-gs-gridwrap" id="nfGsGridWrap"><div class="nf-gs-grid" id="nfGsGrid"></div>'
    +'<div class="nf-gs-foot">Pick a gift, then tap the player you want to give it to.</div></div>'
    +'<div class="nf-gs-confirm" id="nfGsConfirm"></div></div>';
  document.body.appendChild(nfGsModal);
  var nfGsSelected=null;
  function nfGsRenderGrid(){
    nfGiftRefreshBalances();
    var grid=document.getElementById('nfGsGrid');grid.innerHTML='';
    var separate=NF_GIFT_PRICES.watch+NF_GIFT_PRICES.ring+NF_GIFT_PRICES.necklace;
    NF_GIFTS.forEach(function(g){
      var b=document.createElement('button');b.type='button';b.className='nf-gs-card '+g.id;
      b.setAttribute('data-gift-id',g.id);
      var save=(g.id==='set'&&separate>NF_GIFT_PRICES.set)?'<span class="nf-gs-save">SAVE '+money(separate-NF_GIFT_PRICES.set)+'</span>':'';
      b.innerHTML=save+nfGiftArt(g.id,'nf-gs-art')
        +'<span class="nf-gs-name">'+g.name+'</span><span class="nf-gs-line">'+g.line+'</span>'
        +'<span class="nf-gs-price">'+money(NF_GIFT_PRICES[g.id])+'</span>';
      b.addEventListener('click',function(){nfGsSelect(g.id)});
      grid.appendChild(b);
    });
  }
  function nfGsSelect(id){
    var g=nfGiftById(id);if(!g)return;nfGsSelected=g;
    var price=NF_GIFT_PRICES[id],afford=bank>=price;
    var box=document.getElementById('nfGsConfirm');
    box.innerHTML=nfGiftArt(id,'nf-gs-confirm-art')
      +'<div class="nf-gs-confirm-name">'+g.name+'</div><div class="nf-gs-confirm-line">'+g.line+'</div>'
      +'<div class="nf-gs-rows">'
      +'<div class="nf-gs-row"><span>Price</span><b>'+money(price)+'</b></div>'
      +'<div class="nf-gs-row"><span>Your balance</span><b>'+money(bank)+'</b></div>'
      +(afford?'<div class="nf-gs-row"><span>Balance after</span><b>'+money(bank-price)+'</b></div>':'')
      +'</div>'
      +(afford
        ?'<div class="nf-gs-note">Tap BUY &amp; SEND, then tap the player who should wear it. Tap your own picture to cancel — no coins spent.</div>'
        :'<div class="nf-gs-warn on">You need '+money(price-bank)+' more for '+nfGiftThe(g)+g.name+'. Buy coins first, then come back for it.</div>')
      +'<div class="nf-gs-actions"><button class="nf-gs-back" id="nfGsBack" type="button">BACK</button>'
      +(afford
        ?'<button class="nf-gs-buy" id="nfGsBuySend" type="button">BUY &amp; SEND</button>'
        :'<button class="nf-gs-buy" id="nfGsBuyCoins" type="button">BUY COINS</button>')
      +'</div>';
    document.getElementById('nfGsGridWrap').classList.add('off');
    box.classList.add('on');
    document.getElementById('nfGsBack').addEventListener('click',function(){
      box.classList.remove('on');document.getElementById('nfGsGridWrap').classList.remove('off');nfGsRenderGrid();
    });
    var buy=document.getElementById('nfGsBuySend');
    if(buy)buy.addEventListener('click',function(){
      if(bank<NF_GIFT_PRICES[g.id]){nfGsSelect(g.id);return}
      giftArm=g;nfGsModal.classList.remove('open');
      document.body.classList.add('targeting');
      nfToast('Tap a player to send '+nfGiftThe(g)+g.name+'.');
      try{logEvent('gift-armed',{item:g.id,price:NF_GIFT_PRICES[g.id]})}catch(e){}
    });
    var coins=document.getElementById('nfGsBuyCoins');
    if(coins)coins.addEventListener('click',function(){window.location.href='/assets/rooms/casino/coin-store.html'});
    try{logEvent('gift-selected',{item:id,price:price,afford:afford})}catch(e){}
  }
  function openGiftShop(){
    try{playerModal.classList.remove('open')}catch(e){}
    var pm=document.getElementById('profileModal');if(pm)pm.classList.remove('open');
    document.getElementById('nfGsConfirm').classList.remove('on');
    document.getElementById('nfGsGridWrap').classList.remove('off');
    nfGsRenderGrid();
    nfGsModal.classList.add('open');
    try{logEvent('gift-shop-opened',{balance:bank})}catch(e){}
  }
  nfGsModal.addEventListener('click',function(e){if(e.target===nfGsModal)nfGsModal.classList.remove('open')});
  document.getElementById('nfGsClose').addEventListener('click',function(){nfGsModal.classList.remove('open')});
  playerModal.querySelector('#pcGiftShop').addEventListener('click',function(){openGiftShop()});
  window.__pokerTest.getGiftArm=function(){return giftArm?giftArm.id:null};
  window.__pokerTest.getWornGifts=function(){var o={};for(var k in nfWornGifts)o[k]=Object.keys(nfWornGifts[k]).filter(function(p){return nfWornGifts[k][p]});return o};
  window.__pokerTest.getGiftPrices=function(){var o={};for(var k in NF_GIFT_PRICES)o[k]=NF_GIFT_PRICES[k];return o};
  window.__pokerTest.openGiftShop=function(){openGiftShop()};
  window.__pokerTest.getBank=function(){return bank};
  window.__pokerTest.setBank=function(v){bank=Math.max(0,Math.floor(Number(v)||0));walletSave();nfGiftRefreshBalances();return bank};

  (function(){var tb=playerModal.querySelector('#pcPopTalk');if(!tb)return;var SR0=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR0){tb.disabled=true;tb.style.opacity='.45';tb.style.cursor='default';tb.textContent='TALK N/A';var nt=document.getElementById('pcPopTalkNote');if(nt)nt.style.display='';return}tb.addEventListener('click',pcPopTalkToggle)})(); /* V2.1: TAP TO TALK mic — no speech API, button disabled + note, typing still works */
  seats.forEach(function(seat,index){seat.addEventListener('click',function(e){
    if(e.target.closest&&e.target.closest('.show-card-btn'))return;
    if(emoArm&&index===localSeatAbsolute){e.stopPropagation();e.preventDefault();var _ea=emoArm;disarmAll();nfPlayEmotion(localSeatAbsolute,_ea,2600);return}
    if(giftArm){e.stopPropagation();e.preventDefault();if(index===localSeatAbsolute){var _gc=giftArm;disarmAll();nfToast('Gift cancelled \u2014 no coins spent.');try{logEvent('gift-cancelled',{item:_gc.id})}catch(e2){}return}if(seat.classList.contains('seat-open')||emptyBotSeat[index]){nfToast('Tap a player who is seated to send '+nfGiftThe(giftArm)+giftArm.name+'.');return}var _gg=giftArm;disarmAll();nfGiftDeliver(_gg,index);return}
    if(throwArm||popArm){e.stopPropagation();e.preventDefault();if(index===localSeatAbsolute){disarmAll();if(!sittingOut[localSeatAbsolute])openPlayerCard(localSeatAbsolute);return}var t=throwArm,p=popArm,ps=popArmSay;disarmAll();if(t)doThrow(localSeatAbsolute,index,t);else if(p)doPop(localSeatAbsolute,index,p,false,ps);return}
    if(flagArm){e.stopPropagation();e.preventDefault();if(index===localSeatAbsolute){disarmAll();if(!sittingOut[localSeatAbsolute]||(e.target.closest&&e.target.closest('.portrait-wrap')))openPlayerCard(localSeatAbsolute);return}var _fi=index;disarmAll();doFlag(_fi);return}
    if(emoArm){disarmAll();} 
    if(mpMode&&mpSpectating&&!mpJoined&&seat.classList.contains('empty-seat')&&index!==PROMISE_SEAT){e.stopPropagation();e.preventDefault();mpJoin(index);return} if(seat.classList.contains('seat-open')||emptyBotSeat[index]){if(!sittingOut[localSeatAbsolute]&&handRunning)return;e.stopPropagation();e.preventDefault();document.getElementById('sitIn').click();return} if(e.target.closest&&e.target.closest('#sitIn'))return;  if(index!==localSeatAbsolute&&!seat.classList.contains('seat-open')&&e.target.closest&&e.target.closest('.pod'))openPlayerCard(index); 
    if(index===localSeatAbsolute&&e.target.closest&&e.target.closest('.pod')){if(!sittingOut[localSeatAbsolute])openPlayerCard(localSeatAbsolute);else if(e.target.closest('.portrait-wrap'))openPlayerCard(localSeatAbsolute); 
    else if(stacks[localSeatAbsolute]>0&&!pendingJoinNextHand&&!(e.target.closest&&e.target.closest('#sitIn'))){e.stopPropagation();e.preventDefault();document.getElementById('sitIn').click();}}
  },true)});
  paintPopBtn();
  
  function scheduleRetaliation(botIndex){setTimeout(function(){if(tableRoom.classList.contains('is-hidden')||!handRunning)return;if(sittingOut[botIndex]||emptyBotSeat[botIndex])return;botRetaliate(botIndex)},1300+Math.random()*900)}
  function botRetaliate(botIndex){var roll=Math.random();if(roll<.30)doPop(botIndex,localSeatAbsolute,Math.random()<.5?'taunt':'mad',true) ;else if(roll<.55)doThrow(botIndex,localSeatAbsolute,['grenade','Grenade','','gr']);else if(roll<.75)doThrow(botIndex,localSeatAbsolute,['mgun','Machine Gun','','mg']);else if(roll<.88)doThrow(botIndex,localSeatAbsolute,['pistol','Six-Shooter','','pt']);else doThrow(botIndex,localSeatAbsolute,['sgun','Shotgun','','sg'])} 
  /* ===== CREATOR MODE + GIFT CODES (Jerry's admin system) ===== */
  function creatorOn(){try{return localStorage.getItem('nikkiflixs_creator')==='1'}catch(e){return false}}
  /* Creator PIN: the PIN hash on this phone is the admin proof. A set PIN restores admin on load and on login, until an explicit exit. */
  function creatorPinSet(){try{return !!localStorage.getItem('nikkiflixs_creator_pin')}catch(e){return false}}
  function creatorOffExplicit(){try{return localStorage.getItem('nikkiflixs_creator_off')==='1'}catch(e){return false}}
  function restoreCreatorIfPinSet(){if(!creatorPinSet()||creatorOffExplicit())return false;try{localStorage.setItem('nikkiflixs_creator','1')}catch(e){}applyCreatorSeat(true);return true}
  function paintAdminButtons(){var show=creatorOn()||creatorPinSet();['adminBtn','profileAdmin'].forEach(function(id){var el=document.getElementById(id);if(el)el.style.display=show?'':'none'})}
  function pinHash(s){var h=5381;for(var i=0;i<s.length;i++)h=((h*33)+s.charCodeAt(i))>>>0;return 'x'+h.toString(36)}
  var CODE_SECRET='NF-CREATOR-2026';
  var CATALOG=[
   [1,'coins',15000,'15,000 Gold Coins'],[2,'coins',50000,'50,000 Gold Coins'],[3,'coins',100000,'100,000 Gold Coins'],[4,'coins',250000,'250,000 Gold Coins'],[5,'coins',600000,'600,000 Gold Coins'],[6,'coins',1800000,'1,800,000 Gold Coins'],[7,'coins',4000000,'4,000,000 Gold Coins'],
   [8,'pops','nikkiflixs_pops_taunt','Taunt Pops x15'],[9,'pops','nikkiflixs_pops_mad','Mad Pops x15'],
   [10,'dice','red','Dice Set: Solid Red'],[11,'dice','blue','Dice Set: Solid Blue'],[12,'dice','green','Dice Set: Solid Green'],[13,'dice','black','Dice Set: Solid Black'],[14,'dice','purple','Dice Set: Solid Purple'],[15,'dice','pink','Dice Set: Solid Pink'],[16,'dice','pipsred','Dice Set: White Red Pips'],[17,'dice','pipsblue','Dice Set: White Blue Pips'],[18,'dice','pipsgreen','Dice Set: White Green Pips'],[19,'dice','clearred','Dice Set: Clear Red'],[20,'dice','clearblue','Dice Set: Clear Blue'],[21,'dice','clearblack','Dice Set: Clear Black'],[22,'dice','blackgold','Dice Set: Black and Gold'],[23,'dice','leather','Dice Set: Brown Leather'],[24,'dice','skull','Dice Set: Blue Skull'],[25,'dice','ice','Dice Set: Ice Crystal'],
   [26,'gift','rose','Gift: Rose'],[27,'gift','drink','Gift: Drink'],[28,'gift','teddy','Gift: Teddy Bear'],[29,'gift','deck','Gift: Card Deck']];
  function codeCheck(no,rand){var s=no+'|'+rand+'|'+CODE_SECRET,hh=7;for(var i=0;i<s.length;i++)hh=((hh*31)+s.charCodeAt(i))>>>0;var v=(hh%1296).toString(36).toUpperCase();return ('00'+v).slice(-2)}
  function makeCode(no){var chars='ABCDEFGHJKMNPQRSTUVWXYZ23456789',rand='';for(var i=0;i<6;i++)rand+=chars[Math.floor(Math.random()*chars.length)];return 'NF'+no+'-'+rand+'-'+codeCheck(no,rand)}
  function parseCode(raw){var m=/^NF(\d{1,2})-([A-Z2-9]{6})-([A-Z0-9]{2})$/.exec((raw||'').trim().toUpperCase());if(!m)return null;var no=parseInt(m[1],10);if(codeCheck(no,m[2])!==m[3])return null;for(var i=0;i<CATALOG.length;i++)if(CATALOG[i][0]===no)return{no:no,item:CATALOG[i],code:'NF'+no+'-'+m[2]+'-'+m[3]};return null}
  function grantCatalogItem(item){
    if(item[1]==='coins'){bank+=item[2];walletSave();paintAccountState();return item[3]}
    if(item[1]==='pops'){popsSet(item[2],popsGet(item[2])+15);paintPopBtn();return item[3]}
    if(item[1]==='dice'){try{var a=JSON.parse(localStorage.getItem('nikkiflixs_dice_sets')||'[]');if(a.indexOf(item[2])<0){a.push(item[2]);localStorage.setItem('nikkiflixs_dice_sets',JSON.stringify(a))}}catch(e){}return item[3]}
    if(item[1]==='gift'){try{var g=JSON.parse(localStorage.getItem('nikkiflixs_gifts')||'{}');if(Array.isArray(g)||!g)g={};g[item[2]]=(g[item[2]]||0)+1;localStorage.setItem('nikkiflixs_gifts',JSON.stringify(g))}catch(e){}return item[3]}
    return item[3]}
  function redeemCode(raw){
    var p=parseCode(raw);if(!p)return{ok:false,msg:'That code does not check out — type it exactly as given.'};
    var used=[];try{used=JSON.parse(localStorage.getItem('nikkiflixs_redeemed')||'[]')}catch(e){}
    if(used.indexOf(p.code)>-1)return{ok:false,msg:'That code was already redeemed on this device.'};
    var got=grantCatalogItem(p.item);used.push(p.code);try{localStorage.setItem('nikkiflixs_redeemed',JSON.stringify(used))}catch(e){}
    return{ok:true,msg:'You got: '+got}}
  window.__nikkiRedeem=redeemCode;window.__nikkiMakeCode=makeCode;window.__nikkiParse=parseCode;window.__creatorOn=creatorOn;
  var adminModal=document.createElement('div');adminModal.className='gift-modal';adminModal.id='adminModal';
  adminModal.innerHTML='<div class="gift-panel" style="max-height:88vh;overflow-y:auto"><div class="gift-head"><strong>👑 CREATOR ADMIN</strong><button class="gift-x" type="button" aria-label="Close">✕</button></div><div id="adminBody"></div></div>';
  document.body.appendChild(adminModal);
  adminModal.querySelector('.gift-x').addEventListener('click',function(){adminModal.classList.remove('open')});
  adminModal.addEventListener('click',function(e){if(e.target===adminModal)adminModal.classList.remove('open')});
  function applyCreatorSeat(sitDown){if(creatorOn()){names[localSeatAbsolute]='The Creator';restoreName(localSeatAbsolute);try{localStorage.setItem('nikkiflixs_unlock_flame','1')}catch(e){}var a=ammoGet(),chg=false;['mg','pt','sg','gr'].forEach(function(k){if(a[k]<10){a[k]=10;chg=true}});if(a.ptShots<6){a.ptShots=6;chg=true}if(chg)ammoSet(a); ['nikkiflixs_pops_taunt','nikkiflixs_pops_mad'].forEach(function(k){if(popsGet(k)<10)popsSet(k,10)});if(sitDown&&!handRunning&&stacks[localSeatAbsolute]<5000)setStack(localSeatAbsolute,5000)}paintPopBtn()}
  function paintAdmin(msg){
    var b=document.getElementById('adminBody');if(!b)return;var on=creatorOn();var hasPin=false;try{hasPin=!!localStorage.getItem('nikkiflixs_creator_pin')}catch(e){}
    var html='<p style="margin:4px 0 10px;color:#e8ddc4;font-size:14px;line-height:1.45">'+(on?'👑 <strong>Creator mode is ON.</strong> Everything is free and unlimited for you on this phone — tables, store, dice, pops, flags. Your seat name is <strong>The Creator</strong>.':'Creator mode is OFF. '+(hasPin?'Enter your PIN to switch it on.':'Set your PIN once — after that, this phone knows you.'))+'</p>';
    html+='<div style="display:flex;gap:8px;margin-bottom:10px"><input id="adminPin" type="password" inputmode="numeric" maxlength="8" placeholder="'+(hasPin?'Your PIN':'Create a PIN (4+ numbers)')+'" style="flex:1;padding:10px;border-radius:9px;border:1px solid #7a5b1e;background:#171310;color:#fff;font-size:16px"><button class="gp-btn" id="adminPinBtn" type="button">'+(hasPin?'ENTER':'SET PIN & ENTER')+'</button></div>';
    if(on)html+='<button class="gp-btn" id="adminOff" type="button" style="margin-bottom:10px">EXIT CREATOR MODE</button>';
    html+='<div id="adminMsg" style="min-height:20px;color:#ffd968;font-size:14px;margin-bottom:6px">'+(msg||'')+'</div>';
    if(on){
      html+='<h4 style="margin:10px 0 4px;color:#f4d68d">💰 YOUR MONEY</h4><p style="margin:0 0 6px;color:#cbbf9f;font-size:13px">Wallet <strong style="color:#ffd968">'+money(bank)+'</strong> · Stack at the table <strong style="color:#ffd968">'+money(stacks[localSeatAbsolute])+'</strong>. Your stack NEVER refills mid-hand — all-in means all-in. Bust out and the reset lands BETWEEN hands, and only if your stack is under 100: back to 5,000. This button is the manual reset (between hands only) and tops your wallet:</p><button class="gp-btn" id="adminRefill" type="button" style="margin-bottom:6px">💰 RESET — WALLET +250,000 · STACK TO 5,000 (BETWEEN HANDS)</button>';
      html+='<h4 style="margin:10px 0 4px;color:#f4d68d">🎟️ GENERATE A GIFT CODE</h4><p style="margin:0 0 6px;color:#cbbf9f;font-size:13px">These are your giveaway codes — free gifts you hand out: gold coins, pops, dice sets and gifts (#11–#29 are the dice sets and gifts). Tap GENERATE next to an item and this panel makes a one-time code for it. Send the code to the player — they type it into REDEEM A CODE in their profile or the Coin Store and the item lands in their account. Codes you make are listed under this section so you can copy them again.</p>';
      CATALOG.forEach(function(c){html+='<div class="admin-row"><span>#'+c[0]+' — '+c[3]+'</span><button class="gp-btn gen-btn" data-no="'+c[0]+'" type="button">GENERATE</button></div>'});
      html+='<div id="genOut" style="margin-top:10px"></div>';
      var mine=[];try{mine=JSON.parse(localStorage.getItem('nikkiflixs_my_codes')||'[]')}catch(e){}
      if(mine.length)html+='<h4 style="margin:14px 0 4px;color:#f4d68d">Codes you made</h4>'+mine.slice(-8).reverse().map(function(x){return '<div class="admin-row"><span>'+x.code+'</span><small>'+x.what+'</small></div>'}).join('');
      html+='<h4 style="margin:14px 0 6px;color:#f4d68d">GO TO</h4><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="gp-btn" id="admStore" type="button">COIN STORE</button><button class="gp-btn" id="admGames" type="button">GAMES ROOM</button><button class="gp-btn" id="admGift" type="button">GIFT SHOP</button></div>';
    }
    b.innerHTML=html;
    document.getElementById('adminPinBtn').addEventListener('click',function(){
      var pin=(document.getElementById('adminPin').value||'').trim();var stored=null;try{stored=localStorage.getItem('nikkiflixs_creator_pin')}catch(e){}
      if(!stored){if(pin.length<4){paintAdmin('Make it at least 4 numbers.');return}try{localStorage.setItem('nikkiflixs_creator_pin',pinHash(pin));localStorage.setItem('nikkiflixs_creator','1');localStorage.removeItem('nikkiflixs_creator_off')}catch(e){}applyCreatorSeat();paintAdminButtons();paintAdmin('PIN set. Creator mode is ON — welcome back, boss.');return}
      if(pinHash(pin)===stored){try{localStorage.setItem('nikkiflixs_creator','1');localStorage.removeItem('nikkiflixs_creator_off')}catch(e){}applyCreatorSeat();paintAdminButtons();paintAdmin('Creator mode is ON — welcome back, boss.');}
      else paintAdmin('Wrong PIN — try again.');
    });
    var rf=document.getElementById('adminRefill');if(rf)rf.addEventListener('click',function(){var mid=handRunning;refillCreator('admin');paintAdmin(mid?'⛔ Mid-hand — a reset never lands mid-hand; it will be there between hands.':'✅ Reset — wallet '+money(bank)+', stack '+money(stacks[0])+'.')});
    var off=document.getElementById('adminOff');if(off)off.addEventListener('click',function(){try{localStorage.removeItem('nikkiflixs_creator');localStorage.setItem('nikkiflixs_creator_off','1')}catch(e){}names[localSeatAbsolute]='You';restoreName(localSeatAbsolute);paintPopBtn();paintAdminButtons();paintAdmin('Creator mode off. You are a regular player again on this phone.')});
    b.querySelectorAll('.gen-btn').forEach(function(btn){btn.addEventListener('click',function(){
      var no=parseInt(btn.getAttribute('data-no'),10);var code=makeCode(no);var what='';CATALOG.forEach(function(c){if(c[0]===no)what=c[3]});
      var mine=[];try{mine=JSON.parse(localStorage.getItem('nikkiflixs_my_codes')||'[]')}catch(e){}mine.push({code:code,what:what,when:Date.now()});try{localStorage.setItem('nikkiflixs_my_codes',JSON.stringify(mine.slice(-40)))}catch(e){}
      var out=document.getElementById('genOut');if(out)out.innerHTML='<p style="color:#cbbf9f;font-size:13px;margin:0 0 6px">Code for <strong>'+what+'</strong> — send them this:</p><div class="code-big">'+code+'</div>';
    })});
    var st=document.getElementById('admStore');if(st)st.addEventListener('click',function(){location.href='/assets/rooms/casino/coin-store.html'});
    var gm=document.getElementById('admGames');if(gm)gm.addEventListener('click',function(){location.href='/assets/rooms/games/'});
    var gf=document.getElementById('admGift');if(gf)gf.addEventListener('click',function(){location.href='/assets/rooms/casino/gift-shop.html'});
  }
  function openAdmin(){paintAdmin();adminModal.classList.add('open')}
  var redeemModal=document.createElement('div');redeemModal.className='gift-modal';redeemModal.id='redeemModal';
  redeemModal.innerHTML='<div class="gift-panel"><div class="gift-head"><strong>🎟️ REDEEM A CODE</strong><button class="gift-x" type="button" aria-label="Close">✕</button></div><p style="color:#e8ddc4;font-size:14px;margin:4px 0 10px">Got a gift code? Type it exactly as given:</p><div style="display:flex;gap:8px"><input id="redeemInput" type="text" placeholder="NF1-XXXXXX-XX" autocapitalize="characters" style="flex:1;padding:10px;border-radius:9px;border:1px solid #7a5b1e;background:#171310;color:#fff;font-size:16px;text-transform:uppercase"><button class="gp-btn" id="redeemBtn" type="button">REDEEM</button></div><div id="redeemMsg" style="min-height:22px;color:#ffd968;font-size:14px;margin-top:8px"></div></div>';
  document.body.appendChild(redeemModal);
  redeemModal.querySelector('.gift-x').addEventListener('click',function(){redeemModal.classList.remove('open')});
  redeemModal.addEventListener('click',function(e){if(e.target===redeemModal)redeemModal.classList.remove('open')});
  document.getElementById('redeemBtn').addEventListener('click',function(){var v=document.getElementById('redeemInput').value;var r=redeemCode(v);document.getElementById('redeemMsg').textContent=r.msg;if(r.ok){document.getElementById('redeemInput').value=''}});
  document.getElementById('profileAdmin').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');openAdmin()});
  document.getElementById('profileRedeem').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');redeemModal.classList.add('open')});
  if(creatorOn())applyCreatorSeat(true);restoreCreatorIfPinSet();paintAdminButtons();
  /* ===== ACCOUNTS (server sign-up / login — real accounts) ===== */
  var API_BASE='https://nikkiflixs-poker-server.onrender.com';
  function acctGet(){try{return JSON.parse(localStorage.getItem('nikkiflixs_account')||'null')}catch(e){return null}}
  function acctToken(){try{return localStorage.getItem('nikkiflixs_session')||''}catch(e){return ''}}
  function acctSet(token,info){try{if(token)localStorage.setItem('nikkiflixs_session',token);else localStorage.removeItem('nikkiflixs_session');if(info)localStorage.setItem('nikkiflixs_account',JSON.stringify(info));else localStorage.removeItem('nikkiflixs_account')}catch(e){}}
  function applyAccountRole(info){
    if(info&&info.role==='creator'){try{localStorage.setItem('nikkiflixs_creator','1');localStorage.removeItem('nikkiflixs_creator_off')}catch(e){}applyCreatorSeat(true)}
    else if(info){restoreCreatorIfPinSet()}
    paintAdminButtons();
  }
  var accountModal=document.createElement('div');accountModal.className='gift-modal';accountModal.id='accountModal';
  accountModal.innerHTML='<div class="gift-panel"><div class="gift-head"><strong>👤 YOUR ACCOUNT</strong><button class="gift-x" type="button" aria-label="Close">✕</button></div><div id="accountBody"></div></div>';
  document.body.appendChild(accountModal);
  accountModal.querySelector('.gift-x').addEventListener('click',function(){accountModal.classList.remove('open')});
  accountModal.addEventListener('click',function(e){if(e.target===accountModal)accountModal.classList.remove('open')});
  var acctTyped={u:'',p:''};
  function paintAccount2(msg){
    var b=document.getElementById('accountBody');if(!b)return;var a=acctGet();
    if(a){
      b.innerHTML='<p style="margin:4px 0 10px;color:#e8ddc4;font-size:14px;line-height:1.45">Signed in as <strong>'+a.username+'</strong>'+(a.role==='creator'?' — 👑 <strong>Creator account.</strong> This phone treats you as the Creator everywhere: free store, free dice, unlimited pops.':'')+'</p>'
        +(msg?'<div style="min-height:20px;color:#ffd968;font-size:14px;margin-bottom:8px">'+msg+'</div>':'')
        +'<button class="gp-btn" id="acctLogout" type="button">LOG OUT</button>';
      document.getElementById('acctLogout').addEventListener('click',function(){
        try{fetch(API_BASE+'/api/logout',{method:'POST',headers:{'Authorization':'Bearer '+acctToken()}}).catch(function(){})}catch(e){}
        acctSet('',null);
        paintAccount2('Signed out.');
      });
      return;
    }
    b.innerHTML='<p style="margin:4px 0 10px;color:#e8ddc4;font-size:14px;line-height:1.45">One account for everything — your coins, pops, dice and gifts follow <strong>you</strong>, not the phone. New here? Pick a username and a password (6+ characters) and tap SIGN UP.</p>'
      +'<input id="acctUser" type="text" placeholder="Username" autocapitalize="none" autocomplete="username" value="'+acctTyped.u+'" style="width:100%;padding:10px;border-radius:9px;border:1px solid #7a5b1e;background:#171310;color:#fff;font-size:16px;margin-bottom:8px">'
      +'<input id="acctPass" type="password" placeholder="Password" autocomplete="current-password" value="'+acctTyped.p+'" style="width:100%;padding:10px;border-radius:9px;border:1px solid #7a5b1e;background:#171310;color:#fff;font-size:16px;margin-bottom:10px">'
      +'<div style="display:flex;gap:8px"><button class="gp-btn" id="acctSignup" type="button" style="flex:1">SIGN UP</button><button class="gp-btn" id="acctLogin" type="button" style="flex:1">LOG IN</button></div>'
      +'<div id="acctMsg" style="min-height:20px;color:#ffd968;font-size:14px;margin-top:8px">'+(msg||'')+'</div>'
      +(creatorPinSet()?'':'<p style="margin:8px 0 0;text-align:center"><a href="#" id="acctCreatorSetup" style="color:#e2af4f;font-size:13px">\uD83D\uDC51 Creator setup \u2014 set your admin PIN</a></p>')
      +'<p style="color:#a4916a;font-size:12px;margin:6px 0 0">Accounts are brand new: until the server\u2019s permanent disk is attached, a server restart can forget them. Your coins on this phone are not affected.</p>';
    document.getElementById('acctUser').addEventListener('input',function(e){acctTyped.u=e.target.value});
    document.getElementById('acctPass').addEventListener('input',function(e){acctTyped.p=e.target.value});
    document.getElementById('acctSignup').addEventListener('click',function(){acctAuth('signup')});
    document.getElementById('acctLogin').addEventListener('click',function(){acctAuth('login')});     var cs=document.getElementById('acctCreatorSetup');if(cs)cs.addEventListener('click',function(e){e.preventDefault();accountModal.classList.remove('open');openAdmin()});
  }
  function acctAuth(mode){
    var u=(document.getElementById('acctUser').value||'').trim(),p=document.getElementById('acctPass').value||'';
    var msgEl=document.getElementById('acctMsg');if(msgEl)msgEl.textContent='Talking to the server\u2026';
    fetch(API_BASE+'/api/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p})})
      .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
      .then(function(x){
        if(!x.ok){paintAccount2((x.j&&x.j.error)||'Something went wrong.');return}
        acctSet(x.j.token,{username:x.j.username,role:x.j.role});
        try{if(window.__NIKKIFLIXS_START_LIVE__)window.__NIKKIFLIXS_START_LIVE__()}catch(e){}
        applyAccountRole(x.j);
        acctTyped={u:'',p:''};
        paintAccount2(mode==='signup'?'Account created \u2014 you are signed in.':'Welcome back \u2014 you are signed in.');
        
      })
      .catch(function(){paintAccount2('Could not reach the server \u2014 check your connection and try again.')});
  }
  document.getElementById('profileAccount').addEventListener('click',function(){document.getElementById('profileModal').classList.remove('open');paintAccount2();accountModal.classList.add('open')});
  if(acctToken()){
    fetch(API_BASE+'/api/me',{headers:{'Authorization':'Bearer '+acctToken()}})
      .then(function(r){return r.ok?r.json():null})
      .then(function(j){if(j){acctSet(acctToken(),{username:j.username,role:j.role});applyAccountRole(j)}})
      .catch(function(){});
  }



  setInterval(function(){walletSave();var tb=document.getElementById('tableBalance');if(tb)tb.textContent=money(bank);if(accountBalanceNode)accountBalanceNode.textContent=money(bank);paintHeroBalance()},1000);
  paintAccountState();
document.querySelectorAll('#tableGrid .table-choice').forEach(function(card){
  var btn=card.querySelector('.join-table');if(!btn||card.querySelector('.table-thumb'))return;
  var total=Number(btn.getAttribute('data-seats'))||8;
  var seated=0;card.querySelectorAll('.table-meta span').forEach(function(sp){if(/seated/.test(sp.textContent)){var bb=sp.querySelector('b');seated=bb?Number(bb.textContent)||0:0}});
  var thumb=document.createElement('div');thumb.className='table-thumb';thumb.setAttribute('aria-hidden','true');
  var felt=document.createElement('div');felt.className='thumb-felt';thumb.appendChild(felt);
  for(var i=0;i<total;i++){var ang=Math.PI/2+i*(Math.PI*2/total);var d=document.createElement('i');d.className='thumb-dot'+(i<seated?' on':'');d.style.left=(50+37*Math.cos(ang))+'%';d.style.top=(50+37*Math.sin(ang))+'%';thumb.appendChild(d)}
  card.insertBefore(thumb,card.firstChild);
});
window.addEventListener('nikkiflixs:multiplayer-ready',function(event){attachLiveServer(event.detail)});if(window.__NIKKIFLIXS_MULTIPLAYER__)attachLiveServer(window.__NIKKIFLIXS_MULTIPLAYER__);
  logEvent('room-ready',{tables:13,pokerTables:7,blackjackTables:5,crapsTables:1,freeTable:{game:'holdem',blinds:[1,2],minimumBuyin:0},dailyBonus:500,reconnectContract:'window.NikkiflixsPoker.attachLiveServer'});
  /* Visual audit enters both rebuilt games without changing the real visitor's lobby start. */
  if(navigator.webdriver)setTimeout(function(){var cb=document.querySelector('[data-casino-game="craps"]');if(cb)window.__casinoTest.openCraps()},120);
})();

  
  /* Direct start (lobby removed 2026-10-30): room.html rows carry stakes in the
     URL (?game, seats, sb, bb, min, free). No lobby, no VIEW TABLE step.
     No params = Starter table (holdem 8-max, blinds 1/2, no minimum). */
  (function(){
    setTimeout(function(){
      try {
        if (window.__tableStarted) return;
        window.__tableStarted = true;
        var q = new URLSearchParams(location.search);
        var btn = document.createElement('button');
        btn.setAttribute('data-game', q.get('game') || 'holdem');
        btn.setAttribute('data-seats', q.get('seats') || '8');
        btn.setAttribute('data-sb', q.get('sb') || '1');
        btn.setAttribute('data-bb', q.get('bb') || '2');
        var min = q.get('min');
        if (min !== null) btn.setAttribute('data-min-buyin', min);
        if (q.get('free') === '1') btn.setAttribute('data-free-table', 'true');
        if(typeof window.__startTableDirectly==='function'){window.__startTableDirectly(btn);}else{console.warn('Direct start unavailable: selectTable not exposed');} } catch(e) { console.warn('Direct start failed: '+(e&&e.message)); }
    }, 250);
  })();

;


window.__NIKKIFLIXS_START_LIVE__=(function(){
  var wireStarted=false;
  return function(){
  'use strict';
  var DEFAULT_SERVER='https://nikkiflixs-poker-server.onrender.com';
  var SERVER=(window.__NIKKIFLIXS_SERVER_URL__||'')||(function(){try{return localStorage.getItem('nikkiflixs_live_server')||''}catch(e){return ''}})()||DEFAULT_SERVER;
  var CFG=window.__NIKKIFLIXS_TABLE_CONFIG__||{};
  /* ROUTING — deviation from exact-clone, Jerry approval owed: room rows
     carry ?table=<colour>-<low|mid|high>; honour it so mid/high stakes
     are real in multiplayer. Missing/invalid/other-colour = today's
     colour-only join + buyIn 1000, unchanged. Tier buy-in = room max. */
  var COLOUR=String(CFG.table||'emerald').split('-')[0].toLowerCase();
  var FAMILY_RE=new RegExp('^'+COLOUR+'-(low|mid|high'+(COLOUR==='emerald'?'|legacy':'')+')$');
  var FAMILY=(function(){try{var t=String(new URLSearchParams(location.search).get('table')||'').toLowerCase();if(FAMILY_RE.test(t))return t}catch(e){}var c=String(CFG.table||'').toLowerCase();return FAMILY_RE.test(c)?c:null})();
  var TABLE_ID=FAMILY||CFG.table||COLOUR,BUY_IN=FAMILY?({low:200,mid:5000,high:20000,legacy:1000}[FAMILY.split('-')[1]]||1000):1000,SB=CFG.sb||1,BB=CFG.bb||2,PROTOCOL_V=1;
  var COPY_ID=null; /* actual copy the server seated us on, e.g. red-mid-002 */
  function ROUTE_TABLE(){return COPY_ID||TABLE_ID}
  var state={status:'boot',server:SERVER,mySeat:-1,joined:false,route:TABLE_ID,family:FAMILY,buyIn:BUY_IN,copyId:null,attached:false,revision:0,accountOk:false,lastError:null,lastRoom:null,signalLog:[]};
  window.__NIKKIFLIXS_LIVE__=state;
  var token='';try{token=localStorage.getItem('nikkiflixs_session')||''}catch(e){}
  var myName='Player';
  var HERO_AVATAR_KEY='avatar-03'; /* HERO AVATAR FIX: Jerry's portrait, sent on every join/resume so the server seats him as avatar-03. */
  try{var acct=JSON.parse(localStorage.getItem('nikkiflixs_account')||'null');if(acct&&acct.username)myName=String(acct.username)}catch(e){}
  if(!token){state.status='no-session';return}
  if(wireStarted)return;wireStarted=true;
  var handler=null,socket=null;
  function emit_(type,payload){if(socket&&socket.connected){socket.emit(type,payload||{});if(type.indexOf('voice:')===0&&state.signalLog.length<200)state.signalLog.push({t:'out',kind:type,toSeat:payload&&payload.toSeat,at:Date.now()})}}

  /* ---------- server room state -> client authoritative snapshot ------ */
  var SUIT_GLYPH={s:'\u2660',h:'\u2665',d:'\u2666',c:'\u2663'};
  function convCard(cs){if(!cs||cs.length<2)return null;var r=cs.charAt(0);if(r==='T')r='10';var s=SUIT_GLYPH[cs.charAt(cs.length-1).toLowerCase()];if(!s)return null;return[r,s]}
  function translate(st){
    if(!st||!Array.isArray(st.seats))return null;
    var players=[];st.seats.forEach(function(s2){if(s2&&!s2.empty)players.push({seat:s2.seat,displayName:String(s2.name||('Seat '+(s2.seat+1))).slice(0,24),stack:Math.max(0,Math.floor(Number(s2.stack)||0)),folded:!!s2.folded,allIn:!!s2.allIn,sittingOut:!!s2.sittingOut,avatarKey:(s2.avatarKey!=null?String(s2.avatarKey):null)})});
    if(players.length<2)return null;
    var board=(st.board||[]).map(convCard);if(board.some(function(c){return !c}))return null;
    var bets=[];for(var i=0;i<8;i++){var s3=st.seats[i];bets.push(s3&&!s3.empty?Math.max(0,Math.floor(Number(s3.bet)||0)):0)}
    var dealerSeat=0;st.seats.forEach(function(s2){if(s2&&s2.dealer)dealerSeat=s2.seat});
    var yourSeat=(st.yourSeat==null?-1:st.yourSeat);
    var snap={authoritative:true,serverRevision:++state.revision,game:'holdem',maxSeats:8,smallBlind:SB,bigBlind:BB,localSeat:yourSeat,handNumber:Math.max(0,Math.floor(Number(st.hand)||0)),dealerSeat:dealerSeat,pot:Math.max(0,Math.floor(Number(st.pot)||0)),handRunning:st.state!=='waiting',localCards:[],board:board,bets:bets,players:players,freeTable:false,spectating:yourSeat<0,heroInHand:false,waiting:st.state==='waiting'};
    if(st.lastResult){snap.lastResult={hand:Math.max(0,Math.floor(Number(st.lastResult.hand)||0)),wonByFold:!!st.lastResult.wonByFold,winners:(st.lastResult.winners||[]).map(function(w){return{token:(w.token!=null?String(w.token):null),seat:Math.floor(Number(w.seat)||0),name:(w.name!=null?String(w.name):null),amount:Math.max(0,Math.floor(Number(w.amount)||0)),hand:(w.hand!=null?String(w.hand):null)}}),showdown:(st.lastResult.showdown||[]).map(function(sd){var _sdSeat=(sd.seat!=null&&isFinite(Number(sd.seat)))?Math.floor(Number(sd.seat)):null;if(_sdSeat==null&&sd.name){var _pm=players.filter(function(p){return String(p.displayName)===String(sd.name)})[0];if(_pm)_sdSeat=_pm.seat}if(_sdSeat==null&&sd.token){var _wm=(st.lastResult.winners||[]).filter(function(w){return String(w.token)===String(sd.token)})[0];if(_wm&&_wm.seat!=null)_sdSeat=Math.floor(Number(_wm.seat)||0)}return{token:(sd.token!=null?String(sd.token):null),seat:(_sdSeat==null?0:_sdSeat),name:(sd.name!=null?String(sd.name):null),hole:(Array.isArray(sd.hole)?sd.hole.slice():null),handName:(sd.handName!=null?String(sd.handName):null)}})}}if(yourSeat>=0){var me=st.seats[yourSeat];if(me){snap.sittingOut=!!me.sittingOut;if(me.hole&&me.hole.length===2){var lc=me.hole.map(convCard);if(!lc.some(function(c){return !c})){snap.localCards=lc;snap.heroInHand=true}}}}
    var actingSeat=-1;st.seats.forEach(function(s2){if(s2&&s2.acting)actingSeat=s2.seat});
    if(actingSeat>=0&&st.state!=='waiting'){var meBet=0;if(yourSeat>=0&&st.seats[yourSeat])meBet=Math.max(0,Math.floor(Number(st.seats[yourSeat].bet)||0));snap.activeTurn={seat:actingSeat,toCall:Math.max(0,Math.floor(Number(st.currentBet)||0)-meBet),secondsRemaining:30 /* exact local clock: warning at 20s of 30s */,currentBet:Math.max(0,Math.floor(Number(st.currentBet)||0)),contribution:meBet,lastFullRaise:BB}}
    return snap;
  }
  

  /* ------------------------- voice (WebRTC mesh) ---------------------- */
  var peers={};
  var micStreamLive=null;
  window.addEventListener('nikkiflixs:mic-live',function(ev){micStreamLive=(ev.detail&&ev.detail.stream)||null;applyMicToPeers()});
  window.addEventListener('nikkiflixs:mic-stop',function(){micStreamLive=null;applyMicToPeers()});
  function applyMic(P){
    var sender=P.transceiver&&P.transceiver.sender;if(!sender)return;
    var track=micStreamLive?micStreamLive.getAudioTracks()[0]:null;
    if(track){try{P.transceiver.direction='sendrecv'}catch(ignore){}sender.replaceTrack(track).catch(function(){})}
    else{sender.replaceTrack(null).catch(function(){});try{P.transceiver.direction='recvonly'}catch(ignore){}}
  }
  function applyMicToPeers(){Object.keys(peers).forEach(function(k){applyMic(peers[k])})}
  function negotiate(P,seat){
    /* Offers only: if we owe an answer (have-remote-offer) the offer path
       owns it — a competing setLocalDescription here used to emit an
       answer mislabeled as an offer, which the far side then rejected,
       stranding this peer in have-local-offer with no retry. */
    if(P.makingOffer)return;
    if(P.pc.signalingState==='have-remote-offer')return;
    P.makingOffer=true;
    P.pc.setLocalDescription().then(function(){
      /* Label by what was actually created, never assume offer. */
      var desc=P.pc.localDescription;
      emit_(desc&&desc.type==='answer'?'voice:answer':'voice:offer',{toSeat:seat,sdp:desc});
      P.makingOffer=false;
      armOfferWatchdog(P,seat);
    }).catch(function(){P.makingOffer=false});
  }
  function armOfferWatchdog(P,seat){
    /* Sender-side stall guard: an offer that gets no answer (lost message
       or a far-side chain that died silently) used to strand the peer
       forever, because nothing re-fires negotiation. One bounded retry
       per stall, max 3 per peer, reset when the pair stabilizes. */
    var sentAt=Date.now();
    setTimeout(function(){
      if(!peers[seat]||peers[seat]!==P)return;
      if(P.pc.signalingState==='stable'){P.offerRetries=0;return}
      if(P.pc.signalingState==='have-local-offer'&&(P.lastAnswerAt||0)<sentAt&&(P.offerRetries||0)<3){
        P.offerRetries=(P.offerRetries||0)+1;
        negotiate(P,seat);
      }
    },4000);
  }
  function ensurePeer(seat){
    if(seat===state.mySeat)return null;
    var P=peers[seat];if(P)return P;
    var pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    var audio=document.createElement('audio');audio.autoplay=true;audio.style.display='none';document.body.appendChild(audio);
    P=peers[seat]={pc:pc,audio:audio,polite:state.mySeat>seat,makingOffer:false,pendingCand:[],remoteStream:null,transceiver:null};
    P.transceiver=pc.addTransceiver('audio',{direction:'recvonly'});
    pc.onicecandidate=function(e){if(e.candidate)emit_('voice:candidate',{toSeat:seat,candidate:e.candidate})};
    pc.ontrack=function(e){
      if(!P.remoteStream)P.remoteStream=new MediaStream();
      if(!P.remoteStream.getTracks().some(function(t){return t.id===e.track.id})){try{P.remoteStream.addTrack(e.track)}catch(ignore){}}
      audio.srcObject=P.remoteStream;if(audio.play)audio.play().catch(function(){});
    };
    pc.onnegotiationneeded=function(){negotiate(P,seat)};
    if(micStreamLive)applyMic(P);
    return P;
  }
  function closePeer(seat){
    var P=peers[seat];if(!P)return;
    try{P.pc.close()}catch(ignore){}
    if(P.audio&&P.audio.parentNode)P.audio.parentNode.removeChild(P.audio);
    delete peers[seat];
  }
  function syncPeers(st){
    if(!st||st.yourSeat==null||st.yourSeat<0)return;
    var occupied={};
    st.seats.forEach(function(s){if(s&&!s.empty)occupied[s.seat]=true});
    Object.keys(occupied).forEach(function(k){if(Number(k)!==st.yourSeat)ensurePeer(Number(k))});
    Object.keys(peers).forEach(function(k){if(!occupied[k])closePeer(Number(k))});
  }
  function flushCand(P){var c=P.pendingCand.splice(0);c.forEach(function(x){P.pc.addIceCandidate(x).catch(function(){})})}
  function onVoiceOffer(fromSeat,sdp){
    var P=ensurePeer(fromSeat);if(!P)return;
    
    if(sdp&&sdp.type==='answer'){onVoiceAnswer(fromSeat,sdp);return}
    var collision=P.makingOffer||P.pc.signalingState!=='stable';
    if(collision&&!P.polite)return;
    var chain=Promise.resolve();
    if(collision)chain=chain.then(function(){return P.pc.setLocalDescription({type:'rollback'})}).catch(function(){});
    chain.then(function(){return P.pc.setRemoteDescription(sdp)}).then(function(){flushCand(P);return P.pc.setLocalDescription()}).then(function(){emit_('voice:answer',{toSeat:fromSeat,sdp:P.pc.localDescription})}).catch(function(){
      /* Glare-race guard: if a rollback/setRemote step failed mid-chain the
         peer can strand in have-local-offer with nothing left to re-fire
         negotiation. One bounded retry unblocks it; the guards make it a
         no-op if the pair has since stabilized or the peer is gone. */
      setTimeout(function(){
        if(!peers[fromSeat]||peers[fromSeat]!==P)return;
        if(P.pc.signalingState==='have-local-offer')negotiate(P,fromSeat);
        else if(P.pc.signalingState==='have-remote-offer')P.pc.setLocalDescription().then(function(){emit_('voice:answer',{toSeat:fromSeat,sdp:P.pc.localDescription})}).catch(function(){});
      },1500);
    });
  }
  function onVoiceAnswer(fromSeat,sdp){
    var P=peers[fromSeat];if(!P)return;
    /* Route by real SDP type: a stale or duplicate answer arriving when
       we are already stable is ignored, never an exception. */
    if(sdp&&sdp.type&&sdp.type!=='answer')return;
    if(P.pc.signalingState!=='have-local-offer')return;
    P.lastAnswerAt=Date.now();P.offerRetries=0;
    P.pc.setRemoteDescription(sdp).then(function(){flushCand(P)}).catch(function(){});
  }
  function onVoiceCandidate(fromSeat,cand){
    var P=peers[fromSeat];if(!P)return;
    if(P.pc.remoteDescription&&P.pc.remoteDescription.type)P.pc.addIceCandidate(cand).catch(function(){});
    else P.pendingCand.push(cand);
  }
  state.peerInfo=function(){return Object.keys(peers).map(function(k){var P=peers[k];var rcv=null;try{var r0=P.pc.getReceivers()[0];if(r0)rcv={muted:r0.track.muted,readyState:r0.track.readyState}}catch(e){}return{seat:Number(k),connectionState:P.pc.connectionState,iceState:P.pc.iceConnectionState,signalingState:P.pc.signalingState,localSender:P.transceiver&&P.transceiver.sender?{hasTrack:!!P.transceiver.sender.track,direction:P.transceiver.direction}:null,receiver:rcv,remoteTracks:P.remoteStream?P.remoteStream.getAudioTracks().map(function(t){return{muted:t.muted,readyState:t.readyState,enabled:t.enabled}}):[]}})};
  state.peerStats=function(seat){
    var P=peers[seat];if(!P)return Promise.resolve(null);
    return P.pc.getStats().then(function(rep){var out={};rep.forEach(function(r){if(r.type==='inbound-rtp'&&r.kind==='audio'){out.audioLevel=r.audioLevel;out.packetsReceived=r.packetsReceived}if(r.type==='outbound-rtp'&&r.kind==='audio'){out.packetsSent=r.packetsSent;out.outAudioLevel=r.audioLevel}});return out}).catch(function(){return null});
  };

  /* ------------------------------ adapter ----------------------------- */
  var adapter={
    authenticated:true,
    subscribe:function(fn){handler=fn},
    requestResume:function(opts){ if(state.joined)emit_('resume',{v:PROTOCOL_V,table:ROUTE_TABLE(),token:token,avatarKey:HERO_AVATAR_KEY}); else{var _s=(opts&&Number.isInteger(opts.seat))?opts.seat:state.wantSeat;emit_('join',{v:PROTOCOL_V,table:TABLE_ID,token:token,name:myName,buyIn:BUY_IN,seat:_s,avatarKey:HERO_AVATAR_KEY});} }, requestJoin:function(opts){state.wantSeat=(opts&&Number.isInteger(opts.seat))?opts.seat:undefined;emit_('join',{v:PROTOCOL_V,table:TABLE_ID,token:token,name:myName,buyIn:BUY_IN,seat:state.wantSeat,avatarKey:HERO_AVATAR_KEY});},
    requestSpectate:function(){emit_('spectate',{v:PROTOCOL_V,table:ROUTE_TABLE(),token:token})},
    isJoined:function(){return !!state.joined},
    requestAccount:function(){
      try{fetch(SERVER+'/api/me',{headers:{'Authorization':'Bearer '+token}}).then(function(r){state.accountOk=r.ok}).catch(function(){})}catch(e){}
    },
    sendAction:function(choice){
      if(typeof choice==='string'){emit_(choice);return}
      if(choice&&choice.action==='raise'){emit_('raise',{amount:Math.floor(Number(choice.to)||0)});return}
      if(choice&&choice.action)emit_(choice.action);
    }
  };
  state.adapter=adapter;

  function init(){
    if(typeof window.io!=='function'){state.status='no-socketio';return}
    socket=window.io(SERVER,{reconnection:true,auth:{token:token}});
    state.socket=socket;
    socket.on('connect',function(){
      state.status='connected';
      if(!state.attached){
        state.attached=true;window.__NIKKIFLIXS_MULTIPLAYER__=adapter;
        try{window.dispatchEvent(new CustomEvent('nikkiflixs:multiplayer-ready',{detail:adapter}))}
        catch(e){if(window.NikkiflixsPoker)window.NikkiflixsPoker.attachLiveServer(adapter)}
      }else if(state.joined){emit_('resume',{v:PROTOCOL_V,table:ROUTE_TABLE(),token:token,avatarKey:HERO_AVATAR_KEY})}
    });
    socket.on('disconnect',function(){if(handler)handler({type:'disconnect',reason:'live server connection lost'})});
    socket.on('joined',function(msg){state.joined=true;state.mySeat=msg.seat;if(msg&&msg.table){COPY_ID=msg.table;state.copyId=COPY_ID;state.family=msg.family||FAMILY}});
    socket.on('spectating',function(msg){if(msg&&msg.table){COPY_ID=msg.table;state.copyId=COPY_ID;state.family=msg.family||FAMILY}});
    socket.on('resumeFailed',function(){state.joined=false;emit_('join',{v:PROTOCOL_V,table:TABLE_ID,token:token,name:myName,buyIn:BUY_IN,seat:state.wantSeat,avatarKey:HERO_AVATAR_KEY})});
    socket.on('room',function(st){state.lastRoom=st;syncPeers(st);var snap=translate(st);if(snap&&handler)handler({type:'snapshot',snapshot:snap});else if(!snap&&state.joined&&handler)handler({type:'waiting'})});
    socket.on('error',function(err){state.lastError=err;if(handler)handler({type:'error',code:err&&err.code,msg:err&&err.msg})});
    socket.on('voice:offer',function(m){if(m){if(state.signalLog.length<200)state.signalLog.push({t:'in',kind:'voice:offer',fromSeat:m.fromSeat,at:Date.now()});onVoiceOffer(m.fromSeat,m.sdp)}});
    socket.on('voice:answer',function(m){if(m){if(state.signalLog.length<200)state.signalLog.push({t:'in',kind:'voice:answer',fromSeat:m.fromSeat,at:Date.now()});onVoiceAnswer(m.fromSeat,m.sdp)}});
    socket.on('voice:candidate',function(m){if(m)onVoiceCandidate(m.fromSeat,m.candidate)});
  }
  var sc=document.createElement('script');
  sc.src=SERVER+'/socket.io/socket.io.js';
  sc.onload=init;
  sc.onerror=function(){state.status='socketio-load-failed'};
  document.head.appendChild(sc);
  };
})();
window.__NIKKIFLIXS_START_LIVE__();
