/* Nikkiflixs Poker Club table guard v2 — brand new 2026-12-29.
   One account, picked avatar, server wallet. Balance/avatar are read from
   the server BEFORE the engine loads, so the table never starts on a
   phone-stored balance. No guest, no second signup. */
(function () {
  'use strict';
  var API = 'https://129-146-136-28.sslip.io';
  var AVRE = /^\/assets\/avatars\/gallery\/avatar-(0[1-9]|1[0-9]|2[0-4])\.png$/;
  function tok() { try { return localStorage.getItem('nikkiflixs_session') || ''; } catch (e) { return ''; } }
  function toClub() {
    var here = location.pathname.split('/').pop() || '';
    location.replace('club-v2.html' + (/^table-[a-z]+-[0-9]+-v31\.html$/.test(here) ? '?return=' + here : ''));
  }
  if (!tok()) { toClub(); return; }
  var me = null;
  try {
    var x = new XMLHttpRequest();
    x.open('GET', API + '/api/me', false);
    x.setRequestHeader('Authorization', 'Bearer ' + tok());
    x.timeout = 8000;
    x.send();
    if (x.status === 200) me = JSON.parse(x.responseText);
  } catch (e) {}
  if (!me) {
    /* Server answer still coming: hold the engine until balance/avatar land. */
    fetch(API + '/api/me', { headers: { Authorization: 'Bearer ' + tok() } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (m) { if (!AVRE.test(m.avatar || '')) { toClub(); return; } start(m, true); })
      .catch(function () { toClub(); });
    return;
  }
  if (!AVRE.test(me.avatar || '')) { toClub(); return; }
  start(me, false);
  function start(me, asyncLoad) {
  var balance = Number(me.coins != null ? me.coins : me.bankroll) || 0;
  window.__nfServerCoins = balance;
  try {
    localStorage.setItem('nikkiflixs_avatar', me.avatar);
    localStorage.setItem('nikkiflixs_account', JSON.stringify({ username: me.username, role: me.role, avatar: me.avatar }));
    localStorage.removeItem('nikkiflixs_bankroll');
  } catch (e) {}
  /* Server wallet only: legacy bankroll writes post the delta to the server. */
  try {
    var proto = Storage.prototype, get = proto.getItem, set = proto.setItem;
    proto.getItem = function (k) {
      if (k === 'nikkiflixs_bankroll') return String(balance);
      return get.call(this, k);
    };
    proto.setItem = function (k, v) {
      if (k === 'nikkiflixs_bankroll') {
        var next = Number(v);
        if (isFinite(next) && next !== balance) {
          var delta = next - balance; balance = next; window.__nfServerCoins = balance;
          fetch(API + '/api/wallet/adjust', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() },
            body: JSON.stringify({ delta: delta, reason: 'table' })
          }).then(function (r) { return r.json(); }).then(function (j) {
            if (typeof j.coins === 'number') { balance = j.coins; window.__nfServerCoins = balance; }
          }).catch(function () {});
        }
        return;
      }
      return set.call(this, k, v);
    };
  } catch (e) {}
  window.__NIKKIFLIXS_CLUB__ = { balance: function () { return balance; }, me: me };
  document.addEventListener('DOMContentLoaded', function () {
    var hero = document.querySelector('.seat.you .portrait');
    if (hero) hero.src = me.avatar;
  });
  if (asyncLoad || document.readyState !== 'loading') {
    var s = document.createElement('script'); s.src = 'fresh-engine-v31.js?v=31';
    document.body.appendChild(s);
  } else {
    document.write('<script src="fresh-engine-v31.js?v=31"><\/script>');
  }
  }
})();
