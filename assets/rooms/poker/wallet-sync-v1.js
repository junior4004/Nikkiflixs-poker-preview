/* Nikkiflixs ONE server wallet. Balance lives on server account only.
   Intercepts legacy localStorage bankroll key: reads return server balance,
   writes post the delta to server. Phone stores only login token. */
(function(){
  var API='https://129-146-136-28.sslip.io';
  var KEY='nikkiflixs_bankroll';
  var tok=''; try{tok=localStorage.getItem('nikkiflixs_session')||localStorage.getItem('nikkiflixs_session_token')||''}catch(e){}
  // OAuth return token
  try{var m=location.search.match(/[?&]nf_token=([^&]+)/);if(m){tok=decodeURIComponent(m[1]);localStorage.setItem('nikkiflixs_session',tok);history.replaceState(null,'',location.pathname+location.search.replace(/([?&])nf_token=[^&]+&?/,'$1').replace(/[?&]$/,''))}}catch(e){}
  function xhr(method,path,body){
    try{var x=new XMLHttpRequest();x.open(method,API+path,false);
      if(tok)x.setRequestHeader('Authorization','Bearer '+tok);
      if(body)x.setRequestHeader('Content-Type','application/json');
      x.withCredentials=true;x.send(body?JSON.stringify(body):null);
      if(x.status>=200&&x.status<300)return JSON.parse(x.responseText||'{}');
    }catch(e){}
    return null;
  }
  var me=xhr('GET','/api/me');
  var bal=(me&&typeof me.bankroll==='number')?me.bankroll:null;
  window.__NF_SERVER_WALLET__={balance:function(){return bal},loggedIn:bal!==null};
  if(bal===null)return; // not logged in: gate handles login; no local wallet created
  // daily top-up server-side once/day (engine also tries locally; server rule wins)
  var d=xhr('POST','/api/wallet/daily',{});
  if(d&&typeof d.bankroll==='number')bal=d.bankroll;
  var ls=window.localStorage;
  var origGet=ls.getItem.bind(ls),origSet=ls.setItem.bind(ls),origRemove=ls.removeItem.bind(ls);
  try{origRemove(KEY);origRemove('nikkiflixs_gold_coins');origRemove('nikkiflixs_daily_topup')}catch(e){}
  ls.getItem=function(k){if(k===KEY||k==='nikkiflixs_gold_coins')return String(bal);return origGet(k)};
  ls.setItem=function(k,v){
    if(k===KEY||k==='nikkiflixs_gold_coins'){
      var nv=Math.max(0,Math.floor(Number(v)||0));
      if(nv===bal)return;
      var r=xhr('POST','/api/wallet/adjust',{delta:nv-bal,reason:'play/store'});
      if(r&&typeof r.bankroll==='number')bal=r.bankroll;
      return;
    }
    return origSet(k,v);
  };
  ls.removeItem=function(k){if(k===KEY||k==='nikkiflixs_gold_coins')return;return origRemove(k)};
})();
