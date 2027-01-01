/* Nikkiflixs tournament table guard v35 (Lane C) — clone of club-gate-v3.
   One account, picked avatar, server wallet. Differences from cash:
   - the seat only opens for a registered entry in a started tournament
     (late registration included); anyone else goes back to the club;
   - tournament chips are NOT wallet coins: bankroll writes are swallowed,
     never posted to /api/wallet/adjust, so chip swings cannot move the
     wallet. The only wallet moves are buy-in / refund / payout, all
     server-side through the tournament endpoints;
   - no always-on table clock: the tournament clock comes from the server
     state (start time + level schedule), blinds change between hands. */
(function () {
  'use strict';
  var API = (location.hostname === '127.0.0.1' || location.hostname === 'localhost')
    ? (localStorage.getItem('nf_api_override') || location.origin)
    : 'https://129-146-136-28.sslip.io';
  var AVRE = /^\/assets\/avatars\/gallery\/avatar-(0[1-9]|1[0-9]|2[0-4])\.png$/;
  function tok() { try { return localStorage.getItem('nikkiflixs_session') || ''; } catch (e) { return ''; } }
  function toClub() { location.replace('club-v3.html?v=38'); }
  var tid = new URLSearchParams(location.search).get('t') || '';
  if (!tok() || !tid) { toClub(); return; }
  Promise.all([
    fetch(API + '/api/me', { headers: { Authorization: 'Bearer ' + tok() } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }),
    fetch(API + '/api/tournaments/state?id=' + encodeURIComponent(tid),
      { headers: { Authorization: 'Bearer ' + tok() } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
  ]).then(function (res) {
    var me = res[0], st = res[1];
    if (!AVRE.test(me.avatar || '')) { toClub(); return; }
    if (!st.you || !st.you.registered || st.status === 'registering') { toClub(); return; }
    start(me, st);
  }).catch(function () { toClub(); });
  return;
  function start(me, st) {
    var balance = Number(me.coins != null ? me.coins : me.bankroll) || 0;
    window.__nfServerCoins = balance;
    window.__nfOwner = !!me.owner;
    window.__nfTournament = {
      id: st.id, start: st.start, serverNow: st.serverNow, buyin: st.buyin,
      startStack: st.startStack, field: st.field, pool: st.pool,
      paidPlaces: st.paidPlaces, payouts: st.payouts, levels: st.levels,
      levelSeconds: st.levelSeconds, breakEvery: st.breakEvery,
      breakSeconds: st.breakSeconds
    };
    try {
      localStorage.setItem('nikkiflixs_avatar', me.avatar);
      localStorage.setItem('nikkiflixs_account',
        JSON.stringify({ username: me.username, role: me.role, avatar: me.avatar }));
      localStorage.removeItem('nikkiflixs_bankroll');
    } catch (e) {}
    /* Chips are not coins: reads see the wallet, writes go nowhere. */
    try {
      var proto = Storage.prototype, get = proto.getItem, set = proto.setItem;
      proto.getItem = function (k) {
        if (k === 'nikkiflixs_bankroll') return String(balance);
        return get.call(this, k);
      };
      proto.setItem = function (k, v) {
        if (k === 'nikkiflixs_bankroll') return;
        return set.call(this, k, v);
      };
    } catch (e) {}
    window.__nfSetServerCoins = function (v) { balance = Number(v) || 0; window.__nfServerCoins = balance; };
    window.__NIKKIFLIXS_CLUB__ = { balance: function () { return balance; }, me: me, owner: !!me.owner };
    /* Finish: server computes the payout from the table and credits the
       wallet once (idempotent per entry). */
    window.__nfTourneyFinish = function (place) {
      return fetch(API + '/api/tournaments/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() },
        body: JSON.stringify({ id: st.id, place: place })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (typeof j.coins === 'number') window.__nfSetServerCoins(j.coins);
        if (typeof j.payout !== 'number') throw new Error(j.error || 'finish rejected');
        return j;
      });
    };
    document.addEventListener('DOMContentLoaded', function () {
      var hero = document.querySelector('.seat.you .portrait');
      if (hero) hero.src = me.avatar;
    });
    var s = document.createElement('script');
    s.src = 'fresh-engine-tournament-v35.js?v=35';
    document.body.appendChild(s);
  }
})();
