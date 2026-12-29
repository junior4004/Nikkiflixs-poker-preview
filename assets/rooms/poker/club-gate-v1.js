/* Nikkiflixs Poker Club table guard — brand new 2026-12-29.
   One account, picked avatar, server wallet. No guest, no second signup:
   signed-in players sit straight down; everyone else goes to the club
   front door once and comes back to this table. */
(function () {
  'use strict';
  var API = 'https://129-146-136-28.sslip.io';
  var AVRE = /^\/assets\/avatars\/gallery\/avatar-(0[1-9]|1[0-9]|2[0-4])\.png$/;
  function tok() { try { return localStorage.getItem('nikkiflixs_session') || ''; } catch (e) { return ''; } }
  function toClub() {
    var here = location.pathname.split('/').pop() || '';
    location.replace('club-v1.html' + (/^table-[a-z]+-[0-9]+-v26\.html$/.test(here) ? '?return=' + here : ''));
  }
  if (!tok()) { toClub(); return; }

  /* Server wallet only: legacy bankroll key reads/writes go to the server. */
  var balance = null;
  function refresh() {
    return fetch(API + '/api/me', { headers: { Authorization: 'Bearer ' + tok() } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (me) {
        balance = Number(me.coins != null ? me.coins : me.bankroll) || 0;
        if (!AVRE.test(me.avatar || '')) { toClub(); return me; }
        try {
          localStorage.setItem('nikkiflixs_avatar', me.avatar);
          localStorage.setItem('nikkiflixs_account', JSON.stringify({ username: me.username, role: me.role, avatar: me.avatar }));
          localStorage.removeItem('nikkiflixs_bankroll');
        } catch (e) {}
        var hero = document.querySelector('.seat.you .portrait');
        if (hero) hero.src = me.avatar;
        return me;
      })
      .catch(function () { toClub(); });
  }
  try {
    var proto = Storage.prototype, get = proto.getItem, set = proto.setItem;
    proto.getItem = function (k) {
      if (k === 'nikkiflixs_bankroll' && balance != null) return String(balance);
      return get.call(this, k);
    };
    proto.setItem = function (k, v) {
      if (k === 'nikkiflixs_bankroll') {
        var next = Number(v);
        if (balance != null && isFinite(next) && next !== balance) {
          var delta = next - balance; balance = next;
          fetch(API + '/api/wallet/adjust', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() },
            body: JSON.stringify({ delta: delta, reason: 'table' })
          }).then(function (r) { return r.json(); }).then(function (j) {
            if (typeof j.coins === 'number') balance = j.coins;
          }).catch(function () {});
        }
        return;
      }
      return set.call(this, k, v);
    };
  } catch (e) {}
  window.__NIKKIFLIXS_CLUB__ = { refresh: refresh, balance: function () { return balance; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
  else refresh();
})();
