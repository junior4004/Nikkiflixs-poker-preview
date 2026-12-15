/* NIKKIFLIXS LOGIN GATE — Build 272, location-switch revision
   (Jerry's orders 2026-10-24 and 2026-12-04).
   Flow: 18-or-older warning (always; no guest bypass) → username +
   password (NO rules at all — any password, any length) OR BROWSE AS
   GUEST → avatar pick (chosen + stuck) → in. After a successful
   SIGN UP / LOG IN the ENTER CODE step shows (Jerry 2026-12-14):
   a tied single-use code redeems to the account wallet via
   POST /api/redeem-code (Bearer session); NO CODE — CONTINUE
   always moves on (avatar pick if still missing, then in). The
   gate is not 'done' until Continue, so invite.html cannot
   redirect to the table before the code step is answered. A recognized guest (18+
   passed, guest flag stored) passes every gate.js page — lobby, table
   pages, direct links, fresh tabs — without a wall.
   LOCATION SWITCH: LOCATION_GATE_ENABLED is OFF for gold-coins play
   (not real-money gambling; play from anywhere). The location step and
   its permission ask are skipped entirely while off. The location code
   below is retained, not deleted: flip the switch ON only if/when
   sweepstakes coins (SC) launch. The lobby sets the same switch on
   window before this file loads; an explicit window value wins.
   Shared module: included by index.html and both Hold'em table files.
   State keys (localStorage unless noted): nikkiflixs_age_ok ('1'),
   nikkiflixs_session + nikkiflixs_account (existing account keys),
   nikkiflixs_guest ('1') + sessionStorage nikkiflixs_guest_session,
   nikkiflixs_location_ok (ms timestamp, re-asked after 24h when the
   location switch is ON), nikkiflixs_avatar (existing picker key),
   nikkiflixs_gate_done ('1').
   Steps are checked independently: a returner missing only one step sees
   only that step. No dependencies on table internals — on table pages the
   gate talks to the live wire only through window.__NIKKIFLIXS_START_LIVE__
   and updates the hero portrait through the DOM. */
(function () {
  'use strict';
  if (window.__NIKKIFLIXS_GATE_LOADED__) return;
  window.__NIKKIFLIXS_GATE_LOADED__ = true;

  var API_BASE = 'https://nikkiflixs-poker-server.onrender.com';
  /* LOCATION SWITCH — OFF for gold-coins play; turn ON only for
     sweepstakes coins (SC). Do not delete the location step below. */
  var LOCATION_GATE_ENABLED = false;
  if (window.NIKKIFLIXS_LOCATION_GATE_ENABLED === true) LOCATION_GATE_ENABLED = true;
  if (window.NIKKIFLIXS_LOCATION_GATE_ENABLED === false) LOCATION_GATE_ENABLED = false;
  window.__NIKKIFLIXS_LOCATION_GATE_ENABLED__ = LOCATION_GATE_ENABLED;
  var AGE_KEY = 'nikkiflixs_age_ok';
  var SESSION_KEY = 'nikkiflixs_session';
  var ACCOUNT_KEY = 'nikkiflixs_account';
  var LOC_KEY = 'nikkiflixs_location_ok';
  var AVATAR_KEY = 'nikkiflixs_avatar';
  var DONE_KEY = 'nikkiflixs_gate_done';
  var GUEST_KEY = 'nikkiflixs_guest';
  var GUEST_SESSION_KEY = 'nikkiflixs_guest_session';
  var LOC_TTL = 24 * 60 * 60 * 1000;
  var AVATAR_RE = /^\/assets\/avatars\/gallery\/avatar-(0[1-9]|1[0-9]|2[0-4])\.png$/;

  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function ssRemove(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  function isGuest() { return lsGet(GUEST_KEY) === '1' || ssGet(GUEST_SESSION_KEY) === '1'; }
  function avatarPathFor(n) { return '/assets/avatars/gallery/avatar-' + (n < 10 ? '0' : '') + n + '.png'; }
  function avatarKeyForPath(p) { var m = String(p || '').match(/avatar-(\d+)\.png$/); return m ? 'avatar-' + Number(m[1]) : ''; }

  /* Avatar persistence (Jerry 2026-12-13): a returning logged-in player
     never re-picks. Restore from the stored account record, or from the
     server login response, before ever showing the picker. */
  function restoreAvatar() {
    if (AVATAR_RE.test(lsGet(AVATAR_KEY))) return lsGet(AVATAR_KEY);
    try {
      var acct = JSON.parse(lsGet(ACCOUNT_KEY) || '{}');
      if (acct && AVATAR_RE.test(acct.avatar || '')) { lsSet(AVATAR_KEY, acct.avatar); return acct.avatar; }
    } catch (e) {}
    return '';
  }
  function saveAvatarToServer(path) {
    var tok = lsGet(SESSION_KEY);
    if (!tok || !AVATAR_RE.test(path || '')) return;
    try { fetch(API_BASE + '/api/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify({ avatar: path }) }).catch(function () {}); } catch (e) {}
  }
  function rememberAvatar(path) {
    if (!AVATAR_RE.test(path || '')) return;
    lsSet(AVATAR_KEY, path);
    saveAvatarToServer(path);
    try {
      var acct = JSON.parse(lsGet(ACCOUNT_KEY) || '{}');
      if (acct && (acct.username || acct.role)) {
        acct.avatar = path;
        lsSet(ACCOUNT_KEY, JSON.stringify(acct));
      }
    } catch (e) {}
  }

  var justSignedUp = false;
  function missingSteps() {
    var steps = [];
    if (lsGet(AGE_KEY) !== '1') steps.push('age');
    /* Recognized guest: 18+ is the only step that can still apply.
       Login, location, and avatar never re-block a guest. */
    if (isGuest()) return steps;
    if (!lsGet(SESSION_KEY)) steps.push('login');
    if (LOCATION_GATE_ENABLED) {
      var loc = Number(lsGet(LOC_KEY) || 0);
      if (!loc || (Date.now() - loc) > LOC_TTL) steps.push('location');
    }
    if (!restoreAvatar()) {
      /* Signed-in session = existing account: never re-pick. Default face
         only until /api/me restores the saved one; first-timers with no
         session still pick their own. */
      if (lsGet(SESSION_KEY) && !justSignedUp && ssGet('nikkiflixs_oauth_new') !== '1') rememberAvatar(avatarPathFor(3));
      else steps.push('avatar');
    }
    return steps;
  }

  /* Signed-in session recognized: restore profile (username/role/avatar/
     balance) from the server; dead session clears and asks login once. */
  if (lsGet(SESSION_KEY) && !isGuest()) {
    try {
      fetch(API_BASE + '/api/me', { headers: { 'Authorization': 'Bearer ' + lsGet(SESSION_KEY) } })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (x) {
          if (!x.ok) {
            if (ssGet('nikkiflixs_session_rechecked') === '1') return;
            ssSet('nikkiflixs_session_rechecked', '1');
            lsRemove(SESSION_KEY); lsRemove(ACCOUNT_KEY); lsRemove(DONE_KEY);
            try { location.reload(); } catch (e) {}
            return;
          }
          var acct = { username: x.j.username, role: x.j.role };
          if (AVATAR_RE.test(x.j.avatar || '')) { acct.avatar = x.j.avatar; lsSet(AVATAR_KEY, x.j.avatar); }
          else if (restoreAvatar()) { acct.avatar = lsGet(AVATAR_KEY); saveAvatarToServer(acct.avatar); }
          lsSet(ACCOUNT_KEY, JSON.stringify(acct));
          if (typeof x.j.bankroll === 'number') lsSet('nikkiflixs_bankroll', String(x.j.bankroll));
          lsSet(DONE_KEY, '1');
          try { var hero = document.querySelector('.seat.you .portrait'); if (hero && acct.avatar) hero.src = acct.avatar; } catch (e) {}
        }).catch(function () {});
    } catch (e) {}
  }

  var pending = missingSteps();
  if (pending.length === 0) {
    lsSet(DONE_KEY, '1');
    window.__NIKKIFLIXS_GATE__ = { done: true, step: null, guest: isGuest(), locationGateEnabled: LOCATION_GATE_ENABLED };
    return;
  }

  var creatorLogin = false;
  var pickedAvatar = '';

  var style = document.createElement('style');
  style.textContent =
    '#nkGate{position:fixed;inset:0;z-index:99999;background:rgba(10,7,5,.97);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}' +
    '#nkGate .nk-panel{width:100%;max-width:420px;max-height:92dvh;max-height:92vh;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;background:linear-gradient(180deg,#241a12,#120d09);border:2px solid #d9b557;border-radius:14px;box-shadow:0 18px 50px #000;padding:20px;box-sizing:border-box;color:#f2e7c8;font-family:sans-serif}' +
    '#nkGate h2{margin:0 0 10px;font-size:21px;letter-spacing:.04em;color:#ffd968;text-align:center}' +
    '#nkGate p{margin:0 0 12px;font-size:15px;line-height:1.5;color:#e8ddc4}' +
    '#nkGate p.nk-small{font-size:13px;color:#c9b489}' +
    '#nkGate .nk-msg{min-height:22px;color:#ffd968;font-size:14px;margin:6px 0}' +
    '#nkGate .nk-msg.nk-ok{color:#9fe8a9;font-weight:700}' +
    '#nkGate .nk-msg.nk-err{color:#ff9d8a;font-weight:700}' +
    '#nkGate input.nk-code{text-transform:uppercase;letter-spacing:.08em;text-align:center}' +
    '#nkGate input{width:100%;padding:12px;border-radius:9px;border:1px solid #7a5b1e;background:#171310;color:#fff;font-size:16px;margin-bottom:10px;box-sizing:border-box}' +
    '#nkGate button.nk-btn{display:block;width:100%;padding:14px 10px;margin-top:8px;border-radius:10px;border:1px solid #e2af4f;background:linear-gradient(180deg,#b8872d,#654216);color:#fff9df;font-size:17px;font-weight:800;letter-spacing:.03em;cursor:pointer}' +
    '#nkGate button.nk-btn:disabled{opacity:.45;cursor:default}' +
    '#nkGate button.nk-btn.nk-secondary{background:#2a2119;border-color:#7a5b1e}' +
    '#nkGate a.nk-leave{display:block;text-align:center;margin-top:14px;color:#f2c76f;font-size:14px}' +
    '#nkGate .nk-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;overflow-y:auto;max-height:46dvh;max-height:46vh;padding:2px}' +
    '#nkGate .nk-grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;border:3px solid transparent;cursor:pointer;background:#21151d}' +
    '#nkGate .nk-grid img.nk-picked{border-color:#ffd968;box-shadow:0 0 0 2px #ffd968,0 0 14px #ffd96888}' +'#nkGateTop{display:flex;gap:8px;margin-bottom:14px}' +'#nkGateTop button{flex:1;min-height:44px;padding:10px 8px;border-radius:10px;border:1px solid #e2af4f;background:linear-gradient(180deg,#2a2119,#171008);color:#ffe19b;font-size:15px;font-weight:800;letter-spacing:.03em;cursor:pointer}' +'#nkGateTop button:first-child{background:linear-gradient(180deg,#b8872d,#654216);color:#fff9df}' +'#nkGateTop.hidden{display:none}';
  document.head.appendChild(style);

  var root = document.createElement('div');
  root.id = 'nkGate';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Nikkiflixs entry gate');
  root.innerHTML = '<div class="nk-panel"><div id="nkGateTop"><button id="nkGateAdmin" type="button">Admin</button><button id="nkGateSupport" type="button">Support</button></div><div id="nkGateBody"></div></div>';
  document.body.appendChild(root);
  var body = document.getElementById('nkGateBody');

  /* 2026-10-30: Admin + Support live on this gate, at the top, BEFORE player sign-in.
     They open the EXISTING showroom panels (index.html) — no new panels, no admin
     controls on the gate itself, no player-sign-in bypass, no admin-PIN bypass.
     While a panel is open the gate is hidden behind that panel's own full-screen
     shade, so the showroom behind it cannot be used; when the panel closes, the
     gate returns to the same step. If this page has no showroom panels (table
     pages), the top row is hidden and the gate is unchanged. */
  (function wireGateTopButtons() {
    var top = document.getElementById('nkGateTop');
    var adminBtn = document.getElementById('nkGateAdmin');
    var supportBtn = document.getElementById('nkGateSupport');
    var adminPanel = document.getElementById('adminPanel');
    var supportPanel = document.getElementById('supportPanel');
    if (!top || !adminPanel || !supportPanel) { if (top) top.classList.add('hidden'); return; }
    var gateHiddenForPanel = false;
    function panelsOpen() {
      return (adminPanel && adminPanel.classList.contains('open')) ||
             (supportPanel && supportPanel.classList.contains('open'));
    }
    function restoreGate() {
      if (gateHiddenForPanel && !panelsOpen()) {
        gateHiddenForPanel = false;
        root.style.display = '';
      }
    }
    var observer = new MutationObserver(restoreGate);
    observer.observe(adminPanel, { attributes: true, attributeFilter: ['class'] });
    observer.observe(supportPanel, { attributes: true, attributeFilter: ['class'] });
    function openFromGate(kind) {
      var fn = kind === 'admin' ? window.__NIKKIFLIXS_OPEN_ADMIN__ : window.__NIKKIFLIXS_OPEN_SUPPORT__;
      gateHiddenForPanel = true;
      root.style.display = 'none';
      try {
        if (typeof fn === 'function') fn();
        else {
          var launcher = document.getElementById(kind === 'admin' ? 'adminLauncher' : 'supportLauncher');
          if (launcher) launcher.click();
        }
      } catch (e) { gateHiddenForPanel = false; root.style.display = ''; return; }
      /* Safety: if the panel did not actually open, put the gate straight back. */
      setTimeout(function () { if (!panelsOpen()) restoreGate(); }, 400);
    }
    if (adminBtn) adminBtn.addEventListener('click', function () { openFromGate('admin'); });
    if (supportBtn) supportBtn.addEventListener('click', function () { openFromGate('support'); });
  })();

  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function finish(asGuest) {
    lsSet(DONE_KEY, '1');
    window.__NIKKIFLIXS_GATE__ = { done: true, step: null, guest: !!asGuest || isGuest(), locationGateEnabled: LOCATION_GATE_ENABLED };
    if (root.parentNode) root.parentNode.removeChild(root);
    try { if (typeof window.__NIKKIFLIXS_START_LIVE__ === 'function') window.__NIKKIFLIXS_START_LIVE__(); } catch (e) {}
    /* Creator role is applied by the table's own load path (it validates the
       token via /api/me at load). A creator who just signed in through the
       gate reloads once so that path runs with the fresh token; the gate
       flag makes the reload skip straight in. */
    if (creatorLogin) { try { location.reload(); } catch (e) {} }
  }

  function dismissAsGuest() {
    if (lsGet(AGE_KEY) !== '1') return false;
    ssSet(GUEST_SESSION_KEY, '1');
    lsSet(GUEST_KEY, '1');
    finish(true);
    return true;
  }

  /* BROWSE AS GUEST on every step after 18+ (login, avatar, and the
     location step when the switch is ON). Never on the 18+ step. */
  function addGuestButton() {
    if (lsGet(AGE_KEY) !== '1' || document.getElementById('nkGuestBrowse')) return;
    var btn = document.createElement('button');
    btn.className = 'nk-btn nk-secondary';
    btn.id = 'nkGuestBrowse';
    btn.type = 'button';
    btn.textContent = 'BROWSE AS GUEST';
    btn.addEventListener('click', dismissAsGuest);
    body.appendChild(btn);
  }

  function showStep(step) {
    window.__NIKKIFLIXS_GATE__ = { done: false, step: step, guest: isGuest(), locationGateEnabled: LOCATION_GATE_ENABLED };
    if (step === 'age') {
      body.innerHTML =
        '<h2>18 OR OLDER ONLY</h2>' +
        '<p>Nikkiflixs is a <strong>free-to-play social poker club</strong> for players <strong>18 and older</strong>. It is not a casino and no real-money gambling happens here.</p>' +
        '<p>Gold coins have no cash value. They cannot be cashed out, exchanged, or redeemed for money or prizes — ever.</p>' +
        '<button class="nk-btn" id="nkAgeYes" type="button">I AM 18 OR OLDER — ENTER</button>' +
        '<a class="nk-leave" href="/about.html">I am under 18 — take me to About</a>';
      document.getElementById('nkAgeYes').addEventListener('click', function () {
        lsSet(AGE_KEY, '1');
        nextStep();
      });
    } else if (step === 'login') {
      body.innerHTML =
        '<h2>YOUR ACCOUNT</h2>' +
        '<p>One account for everything — your coins, pops, dice and gifts follow <strong>you</strong>, not the phone. New here? Pick a username and a password and tap SIGN UP.</p>' +
        '<p class="nk-small">Any password you want — no rules at all. If you make it too easy, that is your business.</p>' +
        '<input id="nkUser" type="text" placeholder="Username" autocapitalize="none" autocomplete="username">' +
        '<input id="nkPass" type="password" placeholder="Password" autocomplete="current-password">' +
        '<button class="nk-btn" id="nkSignup" type="button">SIGN UP</button>' +
        '<button class="nk-btn nk-secondary" id="nkLogin" type="button">LOG IN</button>' +
        '<div id="nkOauth"></div>' +
        '<div class="nk-msg" id="nkLoginMsg"></div>';
      /* Google + Facebook sign-in (Jerry 2026-12-14): buttons light up
         only when the server says the provider is configured; until
         Jerry pastes the IDs/secrets in Render they show honest
         setup-pending state, never a dead tap. Return path = this page,
         so invite.html lands back here and then Red Table 1. */
      (function () {
        var box = document.getElementById('nkOauth');
        if (!box) return;
        var ret = encodeURIComponent(location.pathname + location.search);
        var mk = function (provider, label, configured) {
          var b = document.createElement('button');
          b.className = 'nk-btn nk-secondary';
          b.type = 'button';
          b.textContent = configured ? ('CONTINUE WITH ' + label) : ('CONTINUE WITH ' + label + ' — SETUP PENDING');
          b.disabled = !configured;
          if (configured) b.addEventListener('click', function () {
            location.href = API_BASE + '/api/oauth/' + provider + '/start?return=' + ret;
          });
          box.appendChild(b);
        };
        fetch(API_BASE + '/api/oauth/status').then(function (r) { return r.json(); }).then(function (j) {
          mk('google', 'GOOGLE', !!(j && j.google));
          mk('facebook', 'FACEBOOK', !!(j && j.facebook));
        }).catch(function () { mk('google', 'GOOGLE', false); mk('facebook', 'FACEBOOK', false); });
      })();
      var doAuth = function (mode) {
        var u = (document.getElementById('nkUser').value || '').trim();
        var p = document.getElementById('nkPass').value || '';
        var msg = document.getElementById('nkLoginMsg');
        if (!u || !p) { msg.textContent = 'Username + a password.'; return; }
        msg.textContent = 'Talking to the server…';
        fetch(API_BASE + '/api/' + mode, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u, password: p }) })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (x) {
            if (!x.ok) { msg.textContent = (mode === 'signup' && /taken/i.test((x.j && x.j.error) || '')) ? 'That account already exists — tap LOG IN with your password.' : ((x.j && x.j.error) || 'Something went wrong.'); return; }
            lsSet(SESSION_KEY, x.j.token || '');
            var acct = { username: x.j.username, role: x.j.role };
            var serverAvatar = x.j.avatar || x.j.avatarPath || '';
            if (AVATAR_RE.test(serverAvatar)) acct.avatar = serverAvatar;
            else if (restoreAvatar()) acct.avatar = lsGet(AVATAR_KEY);
            lsSet(ACCOUNT_KEY, JSON.stringify(acct));
            if (acct.avatar) lsSet(AVATAR_KEY, acct.avatar);
            if (typeof x.j.bankroll === 'number') lsSet('nikkiflixs_bankroll', String(x.j.bankroll));
            lsRemove(GUEST_KEY);
            ssRemove(GUEST_SESSION_KEY);
            if (x.j.role === 'creator') creatorLogin = true;
            if (mode === 'signup') justSignedUp = true;
            if (mode === 'login') {
              /* Returning account: profile restored, no code, no avatar pick. */
              if (!acct.avatar) rememberAvatar(avatarPathFor(3));
              else if (!AVATAR_RE.test(serverAvatar)) saveAvatarToServer(acct.avatar);
              lsSet(AGE_KEY, '1');
              finish();
            } else showStep('code');
          })
          .catch(function () { msg.textContent = 'Could not reach the server — check your connection and try again.'; });
      };
      document.getElementById('nkSignup').addEventListener('click', function () { doAuth('signup'); });
      document.getElementById('nkLogin').addEventListener('click', function () { doAuth('login'); });
      addGuestButton();
    } else if (step === 'code') {
      /* ENTER CODE (Jerry 2026-12-14): right after signup/login success,
         before avatar/table. Signed-in only — the session token just
         stored is the Bearer for POST /api/redeem-code, which credits
         the tied single-use code to this account's wallet. Continue is
         always available; an error never traps the player here. */
      body.innerHTML =
        '<h2>ENTER CODE</h2>' +
        '<p>Did Jerry give you a code? Type it exactly as given and tap REDEEM CODE — the gold coins land in your account right away.</p>' +
        '<p class="nk-small">No code? Tap NO CODE — CONTINUE and you are in.</p>' +
        '<input id="nkCode" class="nk-code" type="text" placeholder="NFG-XXXXXXXX" autocapitalize="characters" autocomplete="off" spellcheck="false">' +
        '<button class="nk-btn" id="nkRedeem" type="button">REDEEM CODE</button>' +
        '<div class="nk-msg" id="nkCodeMsg" aria-live="polite"></div>' +
        '<button class="nk-btn nk-secondary" id="nkCodeSkip" type="button">NO CODE — CONTINUE</button>';
      var codeInput = document.getElementById('nkCode');
      var redeemBtn = document.getElementById('nkRedeem');
      var skipBtn = document.getElementById('nkCodeSkip');
      var codeMsg = document.getElementById('nkCodeMsg');
      var redeeming = false;
      var doRedeem = function () {
        if (redeeming) return;
        var code = (codeInput.value || '').trim().toUpperCase();
        if (!code) { codeMsg.className = 'nk-msg nk-err'; codeMsg.textContent = 'Type your code first — or tap NO CODE — CONTINUE.'; return; }
        redeeming = true;
        redeemBtn.disabled = true;
        codeMsg.className = 'nk-msg';
        codeMsg.textContent = 'Checking your code…';
        fetch(API_BASE + '/api/redeem-code', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + lsGet(SESSION_KEY) }, body: JSON.stringify({ code: code }) })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (x) {
            redeeming = false;
            redeemBtn.disabled = false;
            if (!x.ok) {
              codeMsg.className = 'nk-msg nk-err';
              codeMsg.textContent = (x.j && x.j.error) || 'That code did not work — check it and try again, or tap NO CODE — CONTINUE.';
              return;
            }
            if (typeof x.j.bankroll === 'number') lsSet('nikkiflixs_bankroll', String(x.j.bankroll));
            codeInput.value = '';
            skipBtn.textContent = 'CONTINUE';
            codeMsg.className = 'nk-msg nk-ok';
            codeMsg.textContent = '✓ +' + Number(x.j.coins || 0).toLocaleString('en-US') + ' gold coins added to your account' +
              (typeof x.j.bankroll === 'number' ? ' — balance ' + Number(x.j.bankroll).toLocaleString('en-US') + '.' : '.') +
              (x.j.description ? ' (' + x.j.description + ')' : '') + ' Tap CONTINUE.';
          })
          .catch(function () {
            redeeming = false;
            redeemBtn.disabled = false;
            codeMsg.className = 'nk-msg nk-err';
            codeMsg.textContent = 'Could not reach the server — check your connection and try again, or tap NO CODE — CONTINUE.';
          });
      };
      redeemBtn.addEventListener('click', doRedeem);
      codeInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') doRedeem(); });
      skipBtn.addEventListener('click', function () { nextStep(); });
    } else if (step === 'location') {
      body.innerHTML =
        '<h2>LOCATION MUST BE ON</h2>' +
        '<p>To enter, your location must be turned on. No VPNs, no workarounds. This protects the tables — if something goes wrong, we know where the person is.</p>' +
        '<p class="nk-small">Your phone will ask permission. Tap Allow. Your exact spot is only used to confirm you are really where you say you are.</p>' +
        '<button class="nk-btn" id="nkLocBtn" type="button">ALLOW LOCATION</button>' +
        '<div class="nk-msg" id="nkLocMsg"></div>';
      var askLoc = function () {
        var msg = document.getElementById('nkLocMsg');
        if (!navigator.geolocation) {
          msg.textContent = 'This browser cannot share location. Open nikkiflixs.com in your phone browser with location turned on.';
          return;
        }
        msg.textContent = 'Waiting for your phone…';
        navigator.geolocation.getCurrentPosition(function () {
          lsSet(LOC_KEY, String(Date.now()));
          nextStep();
        }, function (err) {
          var denied = err && err.code === 1;
          msg.textContent = denied
            ? 'Location is blocked for this site. Allow Location for nikkiflixs.com in your browser or phone settings, then tap Try Again.'
            : 'Could not get your location. Make sure location is on, then tap Try Again.';
          var btn = document.getElementById('nkLocBtn');
          if (btn) btn.textContent = 'TRY AGAIN';
        }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 0 });
      };
      document.getElementById('nkLocBtn').addEventListener('click', askLoc);
      addGuestButton();
    } else if (step === 'avatar') {
      var stored = AVATAR_RE.test(lsGet(AVATAR_KEY)) ? lsGet(AVATAR_KEY) : '';
      pickedAvatar = stored;
      body.innerHTML =
        '<h2>PICK YOUR AVATAR</h2>' +
        '<p>Choose who sits at the table as you. This one <strong>sticks</strong> — it will not change on its own. You can still change it later from your profile.</p>' +
        '<div class="nk-grid" id="nkAvatarGrid"></div>' +
        '<button class="nk-btn" id="nkAvatarGo" type="button">' + (stored ? 'KEEP THIS AVATAR' : 'ENTER WITH THIS AVATAR') + '</button>';
      var grid = document.getElementById('nkAvatarGrid');
      var goBtn = document.getElementById('nkAvatarGo');
      var mark = function () {
        var imgs = grid.querySelectorAll('img');
        for (var i = 0; i < imgs.length; i++) imgs[i].classList.toggle('nk-picked', imgs[i].getAttribute('data-avatar') === pickedAvatar);
        goBtn.disabled = !pickedAvatar;
        goBtn.textContent = (stored && pickedAvatar === stored) ? 'KEEP THIS AVATAR' : 'ENTER WITH THIS AVATAR';
      };
      for (var n = 1; n <= 24; n++) {
        (function (path) {
          var im = document.createElement('img');
          im.src = path;
          im.alt = 'Avatar';
          im.setAttribute('data-avatar', path);
          im.addEventListener('click', function () { pickedAvatar = path; mark(); });
          grid.appendChild(im);
        })(avatarPathFor(n));
      }
      mark();
      goBtn.addEventListener('click', function () {
        if (!pickedAvatar) return;
        rememberAvatar(pickedAvatar);
        ssRemove('nikkiflixs_oauth_new');
        window.__NIKKIFLIXS_AVATAR_KEY__ = avatarKeyForPath(pickedAvatar);
        /* On table pages, move the hero portrait at once (the table's own
           load path already applied the old stored avatar, if any). */
        try {
          var hero = document.querySelector('.seat.you .portrait');
          if (hero) hero.src = pickedAvatar;
        } catch (e) {}
        finish();
      });
      addGuestButton();
    }
  }

  function nextStep() {
    var rest = missingSteps();
    if (rest.length === 0) { finish(); return; }
    showStep(rest[0]);
  }

  showStep(pending[0]);
})();
