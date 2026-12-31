/* Lane B v35: bonus cards for Store/Lobby. Drop-in:
   <div id="nf-bonus-cards"></div><script src="bonus-cards.js"></script>
   Every claim hits the server; nothing is granted by this page.
   Copy is plain; amounts come from /api/bonus/status, not hardcoded grants. */
(function () {
  var API = 'https://129-146-136-28.sslip.io';
  var box = document.getElementById('nf-bonus-cards');
  if (!box) return;
  function tok() { try { return localStorage.getItem('nikkiflixs_session') || ''; } catch (e) { return ''; } }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }
  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }
  var css = 'background:linear-gradient(150deg,#5b21d6,#1c0b45 60%,#7a1030);border:2px solid #ffd968;border-radius:20px;padding:16px;margin:0 0 12px;color:#fff;font-family:sans-serif;box-shadow:0 14px 34px #000b,inset 0 1px 0 #ffffff55';
  var btn = 'display:block;width:100%;min-height:52px;margin-top:11px;border-radius:14px;border:0;background:linear-gradient(180deg,#4be363,#0e9e2e);box-shadow:0 5px 0 #076b1e,inset 0 1px 0 #ffffff88;color:#fff;font:900 16px/1 sans-serif;cursor:pointer;text-shadow:0 1px 2px #0007';
  var btnOff = btn + ';opacity:.45;cursor:default';
  function card(title, body, btnText, enabled, id) {
    return '<div style="' + css + '"><div style="font:900 18px/1.2 sans-serif;color:#ffd968;text-shadow:0 2px 8px #000">' + title + '</div>' +
      '<div style="font-size:14px;line-height:1.45;margin-top:6px;color:#f7f0ff;text-shadow:0 1px 4px #000">' + body + '</div>' +
      (btnText ? '<button type="button" id="' + id + '" style="' + (enabled ? btn : btnOff) + '"' + (enabled ? '' : ' disabled') + '>' + btnText + '</button>' : '') + '</div>';
  }
  function render(st, msg) {
    var h = '<h2 style="margin:24px 2px 11px;font:900 21px/1.2 sans-serif;letter-spacing:.05em;color:#fff;text-shadow:0 0 14px #ff2fb388,0 2px 3px #000">BONUSES &amp; QUESTS</h2>';
    if (msg) h += '<div style="background:linear-gradient(180deg,#0e9e2e,#076b1e);border:2px solid #ffd968;border-radius:10px;padding:10px;margin:8px 0;color:#fff3cf;font:700 14px/1.4 sans-serif">' + msg + '</div>';
    h += card('Daily top-up — back to 1,000,000',
      st.daily.claimed_today ? 'Claimed today. Come back tomorrow.' :
        (st.daily.can_claim ? 'You are below 1,000,000 gold coins. Tap to top back up to 1,000,000. Once a day.' :
          'You already have 1,000,000 or more. Your daily top-up waits until you drop below.'),
      'CLAIM DAILY TOP-UP', st.daily.can_claim, 'nf-b-daily');
    h += card('Bust bonus — 100,000 gold coins',
      st.bust.can_claim ? 'You are broke. Tap for 100,000 gold coins to get back in the game.' :
        'When your wallet drops under 10,000, claim 100,000 free. Up to 3 times a day, 4 hours apart. (' + st.bust.claimed_today + '/3 claimed today)',
      'CLAIM 100,000', st.bust.can_claim, 'nf-b-bust');
    h += card('Bring a friend — 250,000 each',
      'Your code is your username: <strong>' + st.referral.your_code + '</strong>. A new friend who signs up with your code gets 250,000, and so do you. Friends paid so far: ' + st.referral.friends_paid + '.' +
      (st.referral.claimed ? '' : '<div style="margin-top:8px">New here? Type your friend\'s username (first 7 days):<input id="nf-b-refcode" type="text" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:12px;border:1px solid #d8a94b;border-radius:8px;background:#171115;color:#ffe9a8;font:700 15px sans-serif"></div>'),
      st.referral.claimed ? '' : 'CLAIM REFERRAL 250,000', !st.referral.claimed, 'nf-b-ref');
    h += card('First coin pack — DOUBLED',
      st.first_buy.available ? 'Your first coin pack is doubled — buy 1,000,000, get 2,000,000. Bonus up to 12,000,000. One time only, paid packs only.' :
        'Already used — your first pack was doubled. Thank you.',
      st.first_buy.available ? 'SEE COIN PACKS' : '', st.first_buy.available, 'nf-b-first');
    var inv = st.throwables, b = st.bundles;
    h += card('Chargeables — paid throwables, never free',
      'Dynamite x' + inv.dyn + ' · Flamethrower x' + inv.fl + ' · Grenades x' + inv.gr + ' · Clips x' + inv.mg + ' · Cylinders x' + inv.pt + ' · Shells x' + inv.sg + ' · Arrows x' + inv.ar + ' · Bolts x' + inv.bo +
      '<br>Dynamite ' + b.dyn.count + ' for ' + b.dyn.price + ' · Flamethrower ' + b.fl.count + ' for ' + b.fl.price + ' in the Store.',
      'OPEN STORE', true, 'nf-b-store');
    box.innerHTML = h;
    function wire(id, fn) { var el = document.getElementById(id); if (el && !el.disabled) el.addEventListener('click', fn); }
    wire('nf-b-daily', function () { post('/api/wallet/daily').then(function (r) { load(r.j.topped ? 'Topped up +' + fmt(r.j.added) + ' — wallet ' + fmt(r.j.coins) + '.' : (r.j.reason || 'No top-up right now.')); }); });
    wire('nf-b-bust', function () { post('/api/bonus/bust', { idem: Date.now() + '-' + Math.random().toString(36).slice(2, 10) }).then(function (r) { load(r.ok ? 'Bust bonus +' + fmt(r.j.added) + ' — wallet ' + fmt(r.j.coins) + '.' : r.j.error); }); });
    wire('nf-b-ref', function () { var code = (document.getElementById('nf-b-refcode') || {}).value || ''; post('/api/bonus/referral', { code: code }).then(function (r) { load(r.ok ? 'Referral paid — you and your friend each got 250,000.' : r.j.error); }); });
    wire('nf-b-first', function () { location.href = 'store-v35.html?v=37'; });
    wire('nf-b-store', function () { location.href = 'store-v35.html?v=37'; });
  }
  function syncBal() {
    var b = document.getElementById('bal'); if (!b || !tok()) return;
    fetch(API + '/api/me', { headers: { Authorization: 'Bearer ' + tok() } })
      .then(function (r) { return r.json(); })
      .then(function (me) { if (typeof me.coins === 'number') b.textContent = 'GC ' + fmt(me.coins); })
      .catch(function () {});
  }
  function load(msg) {
    syncBal();
    post('/api/bonus/status').then(function (r) {
      if (!r.ok) { box.innerHTML = card('Bonuses', 'Log in first — bonuses are tied to your account.', '', false, ''); return; }
      render(r.j, msg);
    }).catch(function () { box.innerHTML = card('Bonuses', 'Could not reach the server — try again in a minute.', '', false, ''); });
  }
  document.addEventListener('nf-wallet-changed', function () { load(); });
  load();
})();
