(function(){try{if(!('serviceWorker'in navigator))return;var had=!!navigator.serviceWorker.controller,reg=null,dismissed=false,ready=false,bar=null;
function entryOK(){var b=document.getElementById('sitIn');if(b)return b.style.display!=='none';return !/table-/.test(location.pathname)}
function show(){if(dismissed||!ready)return;if(!bar){bar=document.createElement('div');bar.id='nfUpdateBar';bar.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:15000;background:#111;color:#ffd968;border:2px solid #ffd968;border-radius:12px;padding:8px 10px;font:700 14px sans-serif;display:flex;gap:8px;align-items:center;box-shadow:0 4px 18px #000c;max-width:94vw';
bar.innerHTML='<span>UPDATE AVAILABLE</span><button id="nfUpdateGo" style="background:#ffd968;color:#111;border:0;border-radius:8px;padding:8px 14px;font-weight:900">UPDATE</button><button id="nfUpdateX" aria-label="Dismiss" style="background:none;color:#ffd968;border:0;font-size:18px;padding:4px 6px">×</button>';
(document.body||document.documentElement).appendChild(bar);
bar.querySelector('#nfUpdateGo').onclick=function(){try{sessionStorage.removeItem('nk_sw_reloaded')}catch(e){}if(reg)reg.update().finally(function(){location.reload()});else location.reload()};
bar.querySelector('#nfUpdateX').onclick=function(){dismissed=true;bar.style.display='none'}}
bar.style.display=entryOK()?'flex':'none'}
setInterval(show,800);
navigator.serviceWorker.addEventListener('controllerchange',function(){if(had){ready=true;show()}});
navigator.serviceWorker.register('/sw.js').then(function(r){reg=r;if(r.waiting&&had){ready=true;show()}r.addEventListener('updatefound',function(){var w=r.installing;if(w)w.addEventListener('statechange',function(){if(w.state==='installed'&&had){ready=true;show()}})});return r.update()}).catch(function(){});
}catch(e){}})();
/* Nikkiflixs poker tables — minimum real shared-table adapter (2026-12-14,
 * generalized to all 40 tables 2026-12-15).
 *
 * Bridges the locked Red Table 1 client contract
 *   window.NikkiflixsPoker.attachLiveServer(adapter)
 * to the Socket.IO poker server (protocol v1) at
 *   https://129-146-136-28.sslip.io
 * All 8 colour pages x 5 lobby tables (table=<colour>-1..5):
 *   -1 low-001 (1/2, buy-in 1000)   -2 low-002 (1/2, buy-in 1000)
 *   -3 mid-001 (25/50, buy-in 5000) -4 mid-002 (25/50, buy-in 5000)
 *   -5 high-001 (100/200, buy-in 20000)
 * Promise seat 5 reserved server-side on every copy. Explicit
 * <colour>-<tier>[-NNN] honoured exactly; emerald-1 is emerald-low-001,
 * never the legacy 2/5 emerald room. No table param: the page colour's
 * low-001 (red page / invite = red-low-001). A table param that matches
 * nothing FAILS VISIBLY (gate pill) — it never falls back to red, which
 * silently seated black/mid/high players in the red-low room.
 *
 * Flow (spectate/local-engine fix 2026-12-14): the SERVER snapshot is
 * the only paint, always. On script load — synchronously, before any
 * socket work — a gate hides every local-engine paint surface (hole /
 * board cards, bets, deck, flights, nameplates, stacks, pot) and the
 * adapter attaches to fresh-main the moment it exists (attach kills the
 * local bot game: mpMode + liveSoloKilled + clearTimers), without
 * waiting for socket.io to load. The gate lifts only when the first
 * server snapshot is emitted to the client. There is no local fallback:
 * if the server never answers, the gate stays and a connecting pill
 * says so. An invite arrival (?invite=1) or a stored token claims its
 * seat straight away; any other arrival spectates — a signed-in account
 * by itself is not intent to sit — and SIT IN (or tapping an open
 * chair) joins the exact requested seat. Spectating paints the same
 * continuous server hand (backs only, no hole faces anywhere in the
 * snapshot) and keeps painting while a seat claim is in flight, so
 * spectating -> seated is the same hand/board/pot with no freeze,
 * restart, or re-deal. Token persists per table in localStorage so a
 * reload / reconnect resumes the same seat. No table code is changed —
 * this file is loaded by two added <script> tags only.
 *
 * Paint law (passed Red Table 1): seat 5 is Promise, always. The server
 * seats a regular bot in her chair under a bot name; the adapter maps
 * seat 5 to displayName 'Promise' with NO avatarKey (fresh-main paints
 * Promise's face only for that exact name, and an avatarKey would win
 * over her photo in one paint path), including lastResult winners /
 * showdown. Every other seat keeps its human/bot name untouched.
 * Red-low blinds paint 1/2, buy-in 1000, whatever the room payload says.
 *
 * Voice: tap TALK (fresh-main getUserMedia, mic-live/mic-stop window
 * events) and this adapter opens a WebRTC peer connection to every other
 * occupied seat, signaling over the poker socket (voice:offer/answer/
 * candidate, relayed seat-to-seat by the server). STUN only, no TURN.
 *
 * Dec 14 client faults (adapter-only, locked table code untouched):
 * fold flight origin, seat-flag placement, reveal MUCK + sequential
 * shown-card paint. Creator ADMIN (Jerry design, supersedes the separate
 * RELOAD / COIN CODE buttons): ONE creator-only ADMIN button under TALK,
 * invisible to players; tap opens the admin panel over the table
 * (RELOAD +8,000,000 / ADD COINS to an exact screen name / GENERATE CODE
 * tied to a screen name with a description); X returns to the table
 * with no leave/disconnect.
 *
 * The pure mapping functions (mapRoomToSnapshot / mapChoiceToEmit /
 * cardToPair) are exported for Node tests; browser init only runs when a
 * real window/document exists.
 */
(function (global) {
  'use strict';

  var SERVER_URL = 'https://129-146-136-28.sslip.io';
  var DEFAULT_TABLE = 'red-low-001';
  var BUY_IN = 1000; // low-tier buy-in (effective max; design max 200)
  var SMALL_BLIND = 1, BIG_BLIND = 2; // low-tier blinds
  var COLOURS = ['red', 'emerald', 'blue', 'purple', 'black', 'brown', 'turquoise', 'gold'];
  var TIERS = {
    low:    { smallBlind: 1,   bigBlind: 2,   buyIn: 1000 },
    mid:    { smallBlind: 25,  bigBlind: 50,  buyIn: 5000 },
    high:   { smallBlind: 100, bigBlind: 200, buyIn: 20000 },
    legacy: { smallBlind: 2,   bigBlind: 5,   buyIn: 1000 }
  };
  // Lobby slot -> server copy, per colour (Dec 15 mapping, Jerry order).
  var SLOT_TO_COPY = { 1: 'low-001', 2: 'low-002', 3: 'mid-001', 4: 'mid-002', 5: 'high-001' };

  function tierOfTable(tableId) {
    var m = /^[a-z]+-(low|mid|high|legacy)(?:-\d{3})?$/.exec(String(tableId || ''));
    return m ? m[1] : null;
  }
  function buyInForTable(tableId) {
    var t = TIERS[tierOfTable(tableId)];
    return t ? t.buyIn : BUY_IN;
  }
  /* Resolve a ?table= value to an exact server copy id, or null when it
   * matches nothing (caller fails visibly; NEVER a silent red fallback).
   * raw null/empty -> pageColour low-001 (red when unknown: invite path).
   * Forms: <colour>-1..5 (lobby), <colour>-<tier>, <colour>-<tier>-NNN,
   * <colour> alone (= that colour's low-001, emerald included — the
   * legacy 2/5 room is reachable only as explicit emerald-legacy). */
  function resolveTableParam(raw, pageColour) {
    var t = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!t) {
      var pc = COLOURS.indexOf(pageColour) >= 0 ? pageColour : 'red';
      return pc + '-low-001';
    }
    var m = /^([a-z]+)-([1-5])$/.exec(t);
    if (m) return COLOURS.indexOf(m[1]) >= 0 ? m[1] + '-' + SLOT_TO_COPY[m[2]] : null;
    m = /^([a-z]+)-(low|mid|high|legacy)(?:-(\d{3}))?$/.exec(t);
    if (m) {
      if (COLOURS.indexOf(m[1]) < 0) return null;
      if (m[2] === 'legacy' && m[1] !== 'emerald') return null;
      if (m[3] && parseInt(m[3], 10) < 1) return null;
      return m[1] + '-' + m[2] + '-' + (m[3] || '001');
    }
    if (COLOURS.indexOf(t) >= 0) return t + '-low-001';
    return null;
  }
  var PROMISE_SEAT = 5, PROMISE_NAME = 'Promise';
  // Lobby numbering (room.html): red 1-5, blue 6-10, black 11-15,
  // emerald 16-20, gold 21-25, purple 26-30, turquoise 31-35, brown 36-40.
  // Colour pages only paint "<Colour> Table" (locked clone label), so
  // Table 7 looked unnumbered/wrong on the phone. Adapter paints the
  // exact lobby number + blinds; locked table files untouched.
  var LOBBY_BASE = { red:1, blue:6, black:11, emerald:16, gold:21, purple:26, turquoise:31, brown:36 };
  function tableLabelFor(tableId) {
    var m = /^([a-z]+)-(low|mid|high|legacy)-(\d{3})$/.exec(String(tableId || ''));
    if (!m || LOBBY_BASE[m[1]] === undefined) return null;
    var tier = TIERS[m[2]];
    var slot = m[2] === 'low' && m[3] === '001' ? 1
      : m[2] === 'low' && m[3] === '002' ? 2
      : m[2] === 'mid' && m[3] === '001' ? 3
      : m[2] === 'mid' && m[3] === '002' ? 4
      : m[2] === 'high' && m[3] === '001' ? 5 : null;
    var colour = m[1].charAt(0).toUpperCase() + m[1].slice(1);
    var blinds = tier ? ' \u00b7 ' + tier.smallBlind + '/' + tier.bigBlind : '';
    return slot ? 'Table ' + (LOBBY_BASE[m[1]] + slot - 1) + ' \u00b7 ' + colour + blinds
                : colour + ' Table' + blinds;
  }
  var HUMAN_TURN_SECONDS = 30; // live server pace humanTurnMs=30000 (health 2026-12-14)

  /* Adapter-injected CSS (locked table CSS untouched):
   * 1) Fold origin: locked CSS `.seat.folded .pocket{display:none}` collapses
   *    the hole-card rects to 0,0, so fresh-main's fold flight (which
   *    measures the .hole nodes AFTER the folded paint) starts at the top
   *    of the screen instead of the player's seat. Keeping the folded
   *    pocket laid out (display:flex) leaves real seat geometry to measure;
   *    (fresh-main reparents .pocket into .pod, so no child selector.)
   *    The holes themselves stay opacity:0 in the live paint (hero's grayed
   *    private cards still show exactly as locked code paints them).
   * 2) Seat flag: locked `.seat-flag{top:-9px;right:-17px}` sits where the
   *    pocket lane lands on side seats (slot 1 pocket left:101px), so hole
   *    cards cover the flag. Move it above the portrait (above the emoji /
   *    emotion layer, z 40, pointer-events none), clear of every pocket
   *    lane (pocket tops by view slot: 1:-16 2:-18 3:28 4:154 5:28 6:-9
   *    7:-16; flag occupies pod y -42..-20). Hero slot 0 pocket rides above
   *    the pod (top:-87), so hero flag goes below the nameplate instead. */
  /* Pre-snapshot gate: from adapter script load until the first server
   * snapshot paints, NO local-engine surface may show — the locked
   * table auto-starts a fast-forward local bot hand ~600ms after load
   * (direct-start +250ms, GF_startLocalBots +350ms, gameSpeed 0.02),
   * which dealt/painted hero-side cards and showdown faces before the
   * server snapshot landed (friend saw hands before Jerry sat in;
   * funky fast deal / cards side-top until sit-in). Hiding every paint
   * surface the local engine can touch makes that hand invisible even
   * if it starts before attach; attach (below) kills it outright. */
  var GATE_CSS = [
    'html.nf-awaiting-server .hole,html.nf-awaiting-server .board-card,html.nf-awaiting-server .round-bet,html.nf-awaiting-server #deck,html.nf-awaiting-server #motion,html.nf-awaiting-server .flying-card,html.nf-awaiting-server .seat .nameplate,html.nf-awaiting-server .seat .seat-chips,html.nf-awaiting-server .pot-chips,html.nf-awaiting-server #potValue,html.nf-awaiting-server .pot-award-label{opacity:0!important;visibility:hidden!important}'
  ].join('\n');

  var ADAPTER_CSS = [
    'article.seat.folded .pocket{display:flex!important}',
    '.seat .portrait-wrap .seat-flag{top:-30px!important;right:auto!important;left:50%!important;transform:translateX(-50%);font-size:22px!important;line-height:1;z-index:40!important;pointer-events:none}',
    'html,body{overscroll-behavior:none!important}',
    '.stage{touch-action:none!important}',
    'button{touch-action:manipulation!important}',
    '.seat .pod{z-index:5!important}',
    '.seat[data-view-slot="1"] .pocket,.seat[data-view-slot="7"] .pocket{top:-24px!important}',
    '.seat[data-view-slot="2"] .pocket{top:-26px!important}',
    '.seat[data-view-slot="6"] .pocket{top:-20px!important}',
    '.seat[data-view-slot="3"] .pocket,.seat[data-view-slot="5"] .pocket{top:20px!important}',
    '.seat[data-view-slot="0"] .seat-flag{top:140px!important;left:calc(50% - 78px)!important;right:auto!important;transform:translateX(-50%);z-index:8!important}',
    '.seat[data-view-slot="4"] .seat-flag{top:140px!important;left:calc(50% - 78px)!important;right:auto!important;transform:translateX(-50%);z-index:8!important}',
    /* Jerry Dec14 21:52 geometry: nothing covers face/cards/buttons.
       Talk up ~2% (bottom 118->136), ADMIN aligned right:8 under it,
       clear of action bar top (93). Hero pocket lifted/left off face.
       Cards above chip stacks everywhere; top-left slot3 chips shifted
       left/down out of the pocket lane. */
    '.talk{bottom:152px!important;right:8px!important}',
    '.seat[data-view-slot="0"] .pocket{top:-96px!important;z-index:5!important}',
    '.seat.showdown-flash[data-view-slot="0"] .pocket{top:-96px!important}',
    '.seat[data-view-slot="0"] .portrait-wrap{z-index:6}',
    '.seat .pocket{z-index:14!important}',
    '.seat .seat-chips{z-index:4!important}',
    '.seat[data-view-slot="0"]{--kx:69%!important;--ky:87.8%!important}',
    '.seat[data-view-slot="3"] .seat-chips{left:22.5%!important;top:29.5%!important}',
    /* Jerry Dec23: middle players back ~2% off table, cards back with them */
    '.seat[data-view-slot="2"]{--x:5%!important}',
    '.seat[data-view-slot="6"]{--x:96%!important}',
    '.seat[data-view-slot="2"] .pocket{left:97px!important}',
    '.seat[data-view-slot="6"] .pocket{left:-49px!important}',
    /* FLAG back down where it was (Jerry final word Dec23 05:08) */
    '#flagBtn{top:auto!important;bottom:150px!important;left:8px!important;z-index:9000!important}',
    /* stray saying/toast bar under hero: never paint (text stays for targeting) */
    '#toast{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important}',
    /* other players face-down: left card slides under right, small fan,
       barely see two cards; right card stays put (pocket shifts right by
       the overlap). Face-up: spread with small gap, both readable. */
    '.seat:not([data-view-slot="0"]) .pocket{gap:3px!important}',
    '.seat:not([data-view-slot="0"]) .pocket:has(.hole.back){margin-left:17px!important}',
    '.seat:not([data-view-slot="0"]) .pocket .hole.back+.hole.back{margin-left:-20px!important;position:relative!important;z-index:2!important}',
    '.seat:not([data-view-slot="0"]) .pocket .hole.back:first-child{position:relative!important;z-index:1!important}',
    /* bet chips never cover cards: cards above, bets slide in front of
       player toward table centre, clear of pocket lane */
    '.seat .round-bet{z-index:3!important}',
    '.seat[data-view-slot="3"] .round-bet,.seat[data-view-slot="4"] .round-bet,.seat[data-view-slot="5"] .round-bet{margin-top:34px!important}',
    '.seat[data-view-slot="2"] .round-bet{margin-left:26px!important}',
    '.seat[data-view-slot="6"] .round-bet{margin-left:-26px!important}',
    '.seat[data-view-slot="1"] .round-bet{margin-left:18px!important;margin-top:-14px!important}',
    '.seat[data-view-slot="7"] .round-bet{margin-left:-18px!important;margin-top:-14px!important}',
    /* thrown item always visible flying thrower -> target */
    '.nf-thrown{position:fixed!important;z-index:99990!important;font-size:44px!important;line-height:1!important;pointer-events:none!important;opacity:1!important;visibility:visible!important;display:block!important;filter:drop-shadow(0 3px 4px #000a)}',
    /* old show/muck buttons never paint, no stray show-cards word */
    '.ws20-show,.ws20-muck{display:none!important;visibility:hidden!important;pointer-events:none!important}',
    '.ws20-strip[data-status="SHOWN"],.ws20-strip[data-status="MUCKED"]{display:none!important}',
    '.seat[data-view-slot="0"] .pocket{padding:16px 20px!important;margin:-16px -20px!important}',
    /* hero folded: own cards grayed out, locked during hand; light up after */
    '.seat[data-view-slot="0"].folded .pocket{display:flex!important;opacity:1!important;visibility:visible!important}',
    '.seat[data-view-slot="0"].folded .pocket .hole{opacity:.5!important;filter:grayscale(1)!important;visibility:visible!important}',
    '.seat[data-view-slot="0"].folded .pocket.nf-unlocked .hole{opacity:1!important;filter:none!important}',
    '.seat[data-view-slot="0"][data-ws20-seqhide="1"] .pocket{visibility:visible!important;opacity:1!important;pointer-events:auto!important}',
    '.seat[data-view-slot="0"] .pocket{pointer-events:auto!important}',
    '.seat[data-view-slot="5"] .seat-chips{left:77.5%!important;top:32%!important}',
    /* Dec16 Jerry faults: page must never pan/zoom/shift sideways or sit
       high — body locked to the viewport, stage exactly screen width,
       camera centred by the locked fitCamera scale only (adapter camera
       transform override removed: its 572x904/dvh math fought fitCamera). */
    'html,body{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;overflow:hidden!important;touch-action:none!important}',
    '.stage{left:0!important;right:0!important;width:100vw!important}',
    '.camera{left:50%!important}',
    /* ONE sit-in button ever: the locked #sitIn, lifted to body level by
       the adapter, centred in the empty lane under the hero plate —
       clear of FLAG/emojis (left), mic/ADMIN (right), action bar. */
    '#sitIn{position:fixed!important;left:50%!important;right:auto!important;top:auto!important;bottom:calc(112px + env(safe-area-inset-bottom))!important;transform:translateX(-50%)!important;width:min(170px,44vw)!important;height:38px!important;z-index:9000!important;border:2px solid #111!important;border-radius:10px!important;background:#ffd968!important;color:#111!important;font-weight:900!important;font-size:15px!important;letter-spacing:.04em;white-space:nowrap;box-shadow:0 4px 18px #000c;cursor:pointer}',
    /* OVERLAY LAYER LAW (Jerry Dec 21, rebuilt clean): one scale.
       Table chrome (ADMIN/SIT IN/gate/talk) sits at 9000. Every menu
       overlay sits ABOVE chrome: gift/throw/drinks + modal 20000,
       lobby + rules 21000, admin panel 22000. While any overlay is
       open, adapter chrome is hidden outright (body.nf-overlay-open)
       so nothing shows through, ever, on any menu. */
    '.gift-modal{z-index:20000!important}',
    '.modal{z-index:20000!important}',
    '.lobby-modal,.craps-rules-panel{z-index:21000!important}',
    'body.nf-overlay-open #nfAdminBtn,body.nf-overlay-open #sitIn,body.nf-overlay-open .talk,body.nf-overlay-open #nfGatePill,body.nf-overlay-open #nfUpdateBar{visibility:hidden!important;pointer-events:none!important}',
    /* REVEAL PAINT (rebuilt clean, server truth only): the locked
       client seq overlay is retired from paint — it auto-flipped
       every contender with a 3-turn spin and invented the order.
       Adapter paints shown hands itself (.nf-reveal), face up and
       readable, one clean lift when a hand is shown. No label.
       Mucked hands paint nothing: no flip, no wiggle, protected. */
    '.ws20-seq-cards{display:none!important}',
    '.nf-reveal{position:fixed;z-index:8000;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:2px;transform:translate(-50%,-50%)}',
    '.nf-reveal .nf-reveal-cards{display:flex;gap:3px}',
    '.nf-reveal .nf-card{width:var(--nf-cw,29px);height:var(--nf-ch,41px);background:#fff;border:2px solid #222;border-radius:5px;color:#111;font:900 17px/1 sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 3px 10px #000c}',
    '.nf-reveal .nf-card.red{color:#c8102e}',
    '.nf-reveal.nf-winner .nf-card{border-color:#ffd968;box-shadow:0 0 14px #ffd968cc}',
    '.nf-reveal.nf-in{animation:nfRevealIn .45s ease-out}',
    '@keyframes nfRevealIn{0%{transform:translate(-50%,-38%) scale(.92);opacity:.4}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}',
    '.nf-gesture-armed{filter:drop-shadow(0 0 10px #ffd968)}',
    '.pocket,.pocket *{user-select:none!important;-webkit-user-select:none!important;-webkit-touch-callout:none!important;touch-action:none!important}',
    '.nf-gesture-fly .nf-card{width:var(--nf-cw,29px);height:var(--nf-ch,41px);background:#fff;border:2px solid #222;border-radius:5px;color:#111;font:900 18px/1 sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 3px 10px #000c}',
    '.nf-gesture-fly .nf-card.red{color:#c8102e}',
    '.nf-gesture-fly .nf-back{width:var(--nf-cw,29px);height:var(--nf-ch,41px);background:repeating-linear-gradient(45deg,#7a1020,#7a1020 6px,#a01830 6px,#a01830 12px);border:2px solid #222;border-radius:5px;box-shadow:0 3px 10px #000c}'
  ].join('\n');

  /* Creator ADMIN geometry (fixed, right side, under the talk area).
   * TALK: right:12 bottom:120 56x56.
   * ADMIN: right:8 bottom:86 104x32 — directly under TALK (2px gap),
   *   35px above the action bar top (bottom:51), clear of MUCK
   *   (centered, bottom:182), FLAG (left), and SIT IN (centered,
   *   bottom:182 for creator). One button only; players never see it. */
  function creatorButtonRects(w, h) {
    return {
      talk:   { x: w - 64,  y: h - 208, w: 56,  h: 56 },
      admin:  { x: w - 112, y: h - 144, w: 104, h: 32 },
      muck:   null, /* in-strip locked MUCK, no overlay */
      flagBtn:{ x: 8, y: h - 188, w: 89, h: 38 }
    };
  }
  function actionButtonRects(w, h) {
    var bw = (w - 20 - 27) / 4, out = {}, names = ['fold', 'check', 'call', 'raise'];
    names.forEach(function (n, i) { out[n] = { x: 10 + i * (bw + 9), y: h - 51, w: bw, h: 42 }; });
    return out;
  }

  // Invite arrival = seat intent. Signed-in alone is not: opening the
  // table to look/check must not take a chair. (The invite page already
  // forces sign-in before landing with invite=1, so invite+signed-in is
  // covered.) A stored token is handled separately by resume.
  function isInviteIntent(search) {
    var v = null;
    try {
      if (search && typeof search.get === 'function') v = search.get('invite');
      else if (typeof search === 'string') v = new URLSearchParams(search).get('invite');
    } catch (e) { v = null; }
    return v === '1' || v === 'true' || v === 'yes';
  }
  function shouldAutoJoin(intent) {
    return !!(intent && intent.invite === true);
  }

  /* ---------------- pure mapping (Node-testable) ---------------- */

  var SUITS = { s: '♠', h: '♥', d: '♦', c: '♣' };

  // "As" -> ['A','♠'], "Td" -> ['10','♦']; invalid -> null
  function cardToPair(card) {
    if (typeof card !== 'string' || card.length !== 2) return null;
    var rank = card.charAt(0).toUpperCase();
    if (rank === 'T') rank = '10';
    var suit = SUITS[card.charAt(1).toLowerCase()];
    if (!suit || ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].indexOf(rank) < 0) return null;
    return [rank, suit];
  }

  function intOr(v, d) { var n = Math.floor(Number(v)); return isFinite(n) ? n : d; }

  // Server lastResult carries player tokens — strip them, add the showdown
  // seat (server omits it) by name lookup, keep hole as "As" strings (the
  // client's reveal converter expects that shape).
  function mapLastResult(lr, seats) {
    if (!lr || typeof lr !== 'object') return null;
    var seatByName = {};
    (seats || []).forEach(function (s) {
      if (s && !s.empty && s.name && seatByName[s.name] === undefined) seatByName[s.name] = s.seat;
    });
    // Seat 5's server bot name resolves to chair 5 above; 'Promise' itself
    // also resolves there (unless a real player named Promise sits elsewhere).
    if (seatByName[PROMISE_NAME] === undefined) seatByName[PROMISE_NAME] = PROMISE_SEAT;
    function resolveSeat(entry) {
      if (entry.seat !== undefined && entry.seat !== null) return intOr(entry.seat, -1);
      return seatByName[entry.name] !== undefined ? seatByName[entry.name] : -1;
    }
    function paintName(entry, seat) {
      return seat === PROMISE_SEAT ? PROMISE_NAME : String(entry.name || '');
    }
    return {
      hand: intOr(lr.hand, 0),
      wonByFold: lr.wonByFold === true,
      board: Array.isArray(lr.board) ? lr.board.slice() : [],
      winners: (Array.isArray(lr.winners) ? lr.winners : []).map(function (w) {
        var seat = resolveSeat(w);
        return {
          seat: seat,
          name: paintName(w, seat),
          amount: Math.max(0, intOr(w.amount, 0)),
          hand: String(w.hand || '')
        };
      }),
      showdown: (Array.isArray(lr.showdown) ? lr.showdown : []).map(function (sd) {
        var seat = resolveSeat(sd);
        return {
          seat: seat,
          name: paintName(sd, seat),
          hole: Array.isArray(sd.hole) ? sd.hole.slice() : [],
          handName: String(sd.handName || '')
        };
      })
    };
  }

  /* room = server 'room' payload (personalized getState + describe()).
   * opts = { revision:int, turnStartedAt:ms epoch|null, now:ms epoch,
   *          tableId:string } — blinds/min-buy-in paint from the server
   *          room payload (describe fields), tier defaults when absent;
   *          buy-in paints the tier buy-in (1000/5000/20000).
   * Returns the snapshot fresh-main.js restoreAuthoritativeSnapshot expects,
   * or null when the room cannot paint (fewer than 2 players). */
  /* Stable avatar identity: bots arrive with no avatarKey, so the client
   * hash-picked a face by name and emotion swaps could land on a
   * different person (Jerry Dec16: top player switched woman->man
   * mid-hand). Adapter now always sends one deterministic avatarKey per
   * display name, same gender pools the locked client uses, so the face
   * a seat shows never changes while that name sits there. */
  var FEMALE_FIRST = ['Rosa','Pearl','Ivy','Lena','Tara','Opal','Nina','Cleo','Sadie','Dee','Dana','Priya','Sofia','Maya','Nadia','Grace','Elena','Aisha','Holly','June','Mira','Ava','Lily','Ruth','Sara','Amy','Marcia','Promise','Nikki'];
  function avatarKeyForName(name) {
    var first = String(name || '').split(/[ .]/)[0];
    var pool = FEMALE_FIRST.indexOf(first) > -1
      ? [16,17,18,19,20,21,22,23,24]
      : [1,2,3,4,5,6,7,8,10,11,12,13,14,15];
    var h = 0, n = String(name || '');
    for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    var pick = pool[h % pool.length];
    return 'avatar-' + (pick < 10 ? '0' : '') + pick;
  }

  function mapRoomToSnapshot(room, opts) {
    if (!room || !Array.isArray(room.seats)) return null;
    opts = opts || {};
    var maxSeats = intOr(room.maxSeats, 8) === 6 ? 6 : 8;
    var occupied = room.seats.filter(function (s) { return s && !s.empty && s.name; });
    if (occupied.length < 2) return null; // client rejects players.length < 2

    var localSeat = intOr(room.yourSeat, -1);
    if (localSeat < 0 || localSeat >= maxSeats) localSeat = -1;
    var hero = null, acting = null, dealerSeat = 0;
    room.seats.forEach(function (s) {
      if (!s || s.empty) return;
      if (s.seat === localSeat) hero = s;
      if (s.acting) acting = s;
      if (s.dealer) dealerSeat = s.seat;
    });

    var players = occupied.map(function (s) {
      var isPromise = s.seat === PROMISE_SEAT;
      var p = {
        seat: s.seat,
        // Seat 5 always paints Promise (her face keys off this exact
        // name); every other seat keeps its human/bot name as sent.
        displayName: isPromise ? PROMISE_NAME : String(s.name).slice(0, 24),
        stack: Math.max(0, intOr(s.stack, 0)),
        folded: s.folded === true,
        allIn: s.allIn === true,
        sittingOut: s.sittingOut === true
      };
      // No avatarKey on Promise's chair: it would override her photo.
      if (!isPromise && typeof s.avatarKey === 'string' && /^avatar-\d{1,2}$/.test(s.avatarKey)) p.avatarKey = s.avatarKey;
      else if (!isPromise) p.avatarKey = avatarKeyForName(p.displayName);
      if (typeof s.flagGlyph === 'string' && s.flagGlyph) p.flag = s.flagGlyph;
      return p;
    });

    var bets = [];
    for (var i = 0; i < 8; i++) bets.push(0);
    room.seats.forEach(function (s) {
      if (s && !s.empty && s.seat >= 0 && s.seat < 8) bets[s.seat] = Math.max(0, intOr(s.bet, 0));
    });

    // 'reveal' is the showdown decision phase (bettor shown first, then
    // clockwise MUCK-or-auto-show): the hand is still running, backs stay
    // up until a hand is shown, and no payout paint runs yet.
    var handRunning = room.state !== 'waiting' && room.state !== undefined;
    var localCards = [];
    if (hero && Array.isArray(hero.hole)) {
      localCards = hero.hole.map(cardToPair).filter(Boolean);
      if (localCards.length !== 2) localCards = [];
    }
    // Client rejects: in a running hand, seated, not sitting out, no cards.
    // That state should not occur server-side; if it does, paint as sitting
    // out rather than dropping the whole snapshot (table would freeze).
    if (handRunning && hero && localCards.length === 0 && !hero.sittingOut) {
      players.forEach(function (p) { if (p.seat === localSeat) p.sittingOut = true; });
    }

    var tier = TIERS[tierOfTable(opts.tableId)] || TIERS.low;
    var smallBlind = Math.max(1, intOr(room.smallBlind, tier.smallBlind));
    var bigBlind = Math.max(2, intOr(room.bigBlind, tier.bigBlind));
    var currentBet = Math.max(0, intOr(room.currentBet, 0));

    var activeTurn = null;
    if (handRunning && acting) {
      var contribution = Math.max(0, intOr(acting.bet, 0));
      var toCall = Math.max(0, currentBet - contribution);
      var isHeroTurn = acting.seat === localSeat;
      var seconds = 30;
      if (isHeroTurn) {
        var now = opts.now || Date.now();
        var elapsed = opts.turnStartedAt ? Math.floor((now - opts.turnStartedAt) / 1000) : 0;
        seconds = Math.max(1, HUMAN_TURN_SECONDS - Math.max(0, elapsed));
      }
      var lastFullRaise = bigBlind;
      if (isHeroTurn && room.minRaiseTo !== null && room.minRaiseTo !== undefined) {
        lastFullRaise = Math.max(1, intOr(room.minRaiseTo, currentBet + bigBlind) - currentBet);
      }
      activeTurn = {
        seat: acting.seat,
        secondsRemaining: seconds,
        toCall: toCall,
        currentBet: currentBet,
        contribution: contribution,
        lastFullRaise: lastFullRaise,
        raiseState: {
          currentBet: currentBet,
          contribution: contribution,
          bigBlind: bigBlind,
          lastFullRaise: lastFullRaise,
          minimumRaise: lastFullRaise,
          minRaiseTo: room.minRaiseTo !== undefined ? room.minRaiseTo : null,
          maxRaiseTo: room.maxRaiseTo !== undefined ? room.maxRaiseTo : null
        }
      };
    }

    return {
      authoritative: true,
      serverRevision: intOr(opts.revision, 1),
      game: 'holdem',
      maxSeats: maxSeats,
      players: players,
      localSeat: localSeat,
      spectating: localSeat < 0,
      localCards: localCards,
      board: (Array.isArray(room.board) ? room.board : []).map(cardToPair).filter(Boolean),
      bets: bets,
      pot: Math.max(0, intOr(room.pot, 0)),
      handNumber: Math.max(0, intOr(room.hand, 0)),
      handRunning: handRunning,
      dealerSeat: dealerSeat,
      smallBlind: smallBlind,
      bigBlind: bigBlind,
      buyIn: Math.max(0, intOr(room.buyIn, tier.buyIn)),
      minimumBuyin: Math.max(0, intOr(room.minBuyIn, 1)),
      activeTurn: activeTurn,
      // During reveal, lastResult carries ONLY the hands shown so far
      // (sequential paint); winners stay empty until payout. After reveal
      // the server lastResult (shown hands only, mucked holes withheld)
      // passes through mapLastResult as before.
      // Spectating = backs only, NO hole faces anywhere in the snapshot:
      // shown/showdown holes are stripped while unseated (names and hand
      // names stay, so the result still reads). Seated snapshots carry
      // them exactly as before. localCards is already [] unseated.
      lastResult: (function () {
        var lr = room.state === 'reveal' && room.reveal ? {
          hand: Math.max(0, intOr(room.hand, 0)), wonByFold: false,
          board: Array.isArray(room.board) ? room.board.slice() : [],
          winners: [],
          showdown: (room.reveal.shown || []).map(function (sd) {
            return { seat: sd.seat, name: sd.seat === PROMISE_SEAT ? PROMISE_NAME : String(sd.name || ''),
                     hole: Array.isArray(sd.hole) ? sd.hole.slice() : [], handName: String(sd.handName || '') };
          })
        } : mapLastResult(room.lastResult, room.seats);
        if (lr && localSeat < 0) lr.showdown.forEach(function (sd) { sd.hole = []; });
        return lr;
      })(),
      reveal: room.reveal ? { order: room.reveal.order, idx: room.reveal.idx,
        currentSeat: room.reveal.currentSeat, deadline: room.reveal.deadline,
        muckedSeats: room.reveal.muckedSeats || [],
        shown: (room.reveal.shown || []).map(function (sd) {
          return { seat: sd.seat, name: sd.seat === PROMISE_SEAT ? PROMISE_NAME : String(sd.name || ''),
                   hole: localSeat < 0 ? [] : (Array.isArray(sd.hole) ? sd.hole.slice() : []),
                   handName: String(sd.handName || '') };
        }) } : null
    };
  }

  /* choice from fresh-main pendingUser: 'fold' | 'check' | 'call' |
   * {action:'raise', to:<raise-to total>} (confirmRaise) — also accept
   * {action:'fold'|'check'|'call'} defensively.
   * room (optional) guards legality: returns null when the action is not
   * legal right now (stale timeout fold, double tap, not hero's turn). */
  function mapChoiceToEmit(choice, room) {
    var action = null, to = null;
    if (typeof choice === 'string') action = choice;
    else if (choice && typeof choice === 'object') {
      action = choice.action;
      to = choice.to !== undefined ? choice.to : choice.amount;
    }
    if (action === 'muck' || action === 'show') {
      // Locked seq layer sendChoice: only on hero's reveal turn.
      if (room && room.reveal && Number(room.reveal.currentSeat) === Number(room.yourSeat))
        return { event: action, payload: undefined };
      return null;
    }
    if (['fold', 'check', 'call', 'raise'].indexOf(action) < 0) return null;
    if (room) {
      var legal = Array.isArray(room.legal) ? room.legal : [];
      if (legal.indexOf(action) < 0) return null;
    }
    if (action === 'raise') {
      var amount = Math.floor(Number(to));
      if (!isFinite(amount) || amount <= 0) return null;
      if (room) {
        if (room.minRaiseTo !== null && room.minRaiseTo !== undefined) amount = Math.max(amount, intOr(room.minRaiseTo, amount));
        if (room.maxRaiseTo !== null && room.maxRaiseTo !== undefined) amount = Math.min(amount, intOr(room.maxRaiseTo, amount));
      }
      return { event: 'raise', payload: { amount: amount } };
    }
    return { event: action, payload: undefined };
  }

  var pure = {
    cardToPair: cardToPair,
    mapRoomToSnapshot: mapRoomToSnapshot,
    mapChoiceToEmit: mapChoiceToEmit,
    mapLastResult: mapLastResult,
    isInviteIntent: isInviteIntent,
    shouldAutoJoin: shouldAutoJoin,
    resolveTableParam: resolveTableParam,
    tableLabelFor: tableLabelFor,
    tierOfTable: tierOfTable,
    buyInForTable: buyInForTable,
    COLOURS: COLOURS,
    TIERS: TIERS,
    SLOT_TO_COPY: SLOT_TO_COPY,
    SERVER_URL: SERVER_URL,
    DEFAULT_TABLE: DEFAULT_TABLE,
    BUY_IN: BUY_IN,
    SMALL_BLIND: SMALL_BLIND,
    BIG_BLIND: BIG_BLIND,
    PROMISE_SEAT: PROMISE_SEAT,
    PROMISE_NAME: PROMISE_NAME,
    ADAPTER_CSS: ADAPTER_CSS,
    GATE_CSS: GATE_CSS,
    creatorButtonRects: creatorButtonRects,
    actionButtonRects: actionButtonRects
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  global.NikkiflixsLiveAdapter = pure;

  /* ---------------- browser adapter ---------------- */

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }

  function queryParam(name) {
    try { return new URLSearchParams(window.location.search).get(name); } catch (e) { return null; }
  }

  function pageColour() {
    var m = /table-([a-z]+)\.html/.exec(String(window.location.pathname || ''));
    return m && COLOURS.indexOf(m[1]) >= 0 ? m[1] : null;
  }
  var rawTableParam = queryParam('table');
  // null = bad link: gate stays up with a visible message, no socket
  // join/spectate is ever sent, and the local bot game stays killed.
  function resolveTableId() {
    return resolveTableParam(rawTableParam, pageColour());
  }

  // Signed-in account name, or null. Presence alone never seats anyone
  // (see shouldAutoJoin); it only names the join when intent exists.
  function signedInName() {
    var keys = ['nikkiflixs_account', 'nikkiflixs_session', 'nikkiflixs_user'];
    for (var i = 0; i < keys.length; i++) {
      var raw = lsGet(keys[i]);
      if (!raw) continue;
      try {
        var obj = JSON.parse(raw);
        var n = obj && (obj.username || obj.displayName || obj.name || obj.screenName);
        if (n && String(n).trim()) return String(n).trim().slice(0, 24);
      } catch (e) { /* plain string value */ if (raw.trim()) return raw.trim().slice(0, 24); }
    }
    return null;
  }

  // Identity: signed-in account name first, then any stored name,
  // then a prompt-free guest name that sticks on this phone.
  function resolveName() {
    var signed = signedInName();
    if (signed) return signed;
    var plain = lsGet('nikkiflixs_name') || lsGet('nikkiflixs_display_name');
    if (plain && plain.trim()) return plain.trim().slice(0, 24);
    var guest = lsGet('nikkiflixs_guest_name');
    if (!guest) {
      guest = 'Guest ' + Math.floor(1000 + Math.random() * 9000);
      lsSet('nikkiflixs_guest_name', guest);
    }
    return guest;
  }

  function resolveAvatarKey() {
    // Gate stores the full gallery path (/assets/avatars/gallery/avatar-07.png)
    // in nikkiflixs_avatar — same shape the server account avatar uses.
    // Extract the key from a path or accept a bare key; anything else stays
    // undefined so the client paints hero avatar-03 / hash-by-name.
    var raw = lsGet('nikkiflixs_avatar') || lsGet('nikkiflixs_avatar_key') || lsGet('nf_avatar');
    if (!raw) return undefined;
    var m = String(raw).trim().match(/(?:^|\/)avatar-(\d{1,2})(?:\.png)?$/);
    if (!m) return undefined;
    var n = parseInt(m[1], 10);
    if (n < 1 || n > 24) return undefined; // gallery is avatar-01..avatar-24
    return 'avatar-' + (n < 10 ? '0' + n : String(n));
  }

  var tableId = resolveTableId();
  var invalidTable = tableId === null;
  var tableBuyIn = buyInForTable(tableId);
  var tokenKey = 'nikkiflixs_poker_token_' + tableId;
  var token = lsGet(tokenKey) || null;
  var seatParam = parseInt(queryParam('seat') || '', 10);
  var pendingSeat = (Number.isInteger(seatParam) && seatParam >= 0 && seatParam < 8 && seatParam !== 5)
    ? seatParam : null; // invite link may preselect a chair (never Promise's 5)

  var inviteIntent = isInviteIntent(window.location.search);
  var socket = null;
  var subscriber = null;
  var revision = 0;
  var joinedSeat = -1;        // seat we actually hold, -1 = not seated yet
  var myRole = null;
  function accountToken(){ var v=lsGet('nikkiflixs_session'); return v && v.trim() ? v.trim() : undefined; }
  // Creator everything free: locked table gates ammo/flamethrower/drinks/
  // pops/flag on creatorOn() = localStorage nikkiflixs_creator==='1' (the
  // PIN mode), NOT on the server account role — so a server-verified
  // creator with no PIN flag set got 'ammo is cash, coming soon' on the
  // machine gun (tomato has no ammo gate, so it worked). On a joined
  // message whose role the SERVER verified as creator, set the table's
  // own creator flag + top ammo/pops/flame to the locked creator levels;
  // locked consumeAmmo then refills to 10 forever (infinite, no buy).
  // Server money (ADMIN reload / add-coins / codes) stays server-gated by account token.
  function applyCreatorFree(isCreator){
    try{
      if(isCreator){
        lsSet('nikkiflixs_creator','1'); lsDel('nikkiflixs_creator_off');
        lsSet('nikkiflixs_unlock_flame','1');
        var a={mg:10,pt:10,sg:10,gr:10,ar:10,bo:10,ptShots:6};
        try{ var raw=JSON.parse(lsGet('nikkiflixs_ammo')||'{}');
          ['mg','pt','sg','gr','ar','bo'].forEach(function(k){ a[k]=Math.max(10,parseInt(raw[k],10)||0); });
        }catch(e){}
        lsSet('nikkiflixs_ammo',JSON.stringify(a));
        ['nikkiflixs_pops_taunt','nikkiflixs_pops_mad'].forEach(function(k){
          if((parseInt(lsGet(k),10)||0)<10) lsSet(k,'10');
        });
      } else if(!lsGet('nikkiflixs_creator_pin')){
        // Non-creator joined and no PIN creator mode on this phone: do not
        // leave a previous creator session's free flag behind.
        lsDel('nikkiflixs_creator');
      }
    }catch(e){}
  }
  // Creator ADMIN: ONE button under TALK, creator-only (server-verified
  // role from the joined message), invisible to players. Supersedes the
  // separate RELOAD + COIN CODE buttons — both live inside the panel now.
  // If a later join on this phone is not the creator, button + panel are
  // removed so nothing admin is left behind for a player.
  function syncAdminButton(){
    var existing=document.getElementById('nfAdminBtn');
    if(myRole!=='creator'){
      if(existing) existing.remove();
      var open=document.getElementById('nfAdminPanel'); if(open) open.remove();
      return;
    }
    if(existing) return;
    var b=document.createElement('button'); b.id='nfAdminBtn'; b.type='button'; b.textContent='ADMIN';
    b.style.cssText='position:fixed;right:8px;bottom:98px;z-index:9000;width:104px;height:32px;background:#241a12;color:#ffe9a8;border:2px solid #d7a44d;border-radius:999px;font-weight:900;font-size:13px;letter-spacing:.08em;cursor:pointer;padding:0;box-shadow:0 4px 14px #000a';
    b.onclick=openAdminPanel;
    document.body.appendChild(b);
    updateSitButton(); // keep SIT IN clear of the ADMIN button
  }
  function adminFetch(path, payload){
    var tok=accountToken();
    if(!tok) return Promise.resolve({status:0,j:{error:'Not signed in on this phone — sign in as the creator first. Nothing done.'}});
    return fetch(SERVER_URL+path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tok},body:JSON.stringify(payload)})
      .then(function(r){ return r.json().catch(function(){return {};}).then(function(j){ return {status:r.status,j:j}; }); })
      .catch(function(){ return {status:0,j:{error:'Server not answering — nothing done. Try again in a few seconds.'}}; });
  }
  function fmtCoins(n){ return Number(n).toLocaleString('en-US'); }
  // Admin panel over the table. X (or tapping the dim area outside the
  // card) only removes the panel: no leave, no disconnect, seat and hand
  // keep running underneath. Server routes (accounts.js, creator role
  // from Bearer session): POST /api/admin/add-coins {username,coins},
  // POST /api/admin/codes {coins,username,description} -> single-use,
  // no-expiry, name-tied code; player credits it via Enter Code at
  // signup/login (POST /api/redeem-code). RELOAD reuses the existing
  // creatorReload socket emit; creatorReloaded confirms in the panel.
  function openAdminPanel(){
    if(myRole!=='creator') return;
    var old=document.getElementById('nfAdminPanel'); if(old){ old.remove(); return; }
    var inp='width:100%;box-sizing:border-box;padding:10px;font-size:16px;font-weight:700;text-align:center;border-radius:8px;border:1px solid #d7a44d;background:#000;color:#ffe9a8;margin-bottom:8px';
    var lbl='display:block;font-size:12px;font-weight:800;letter-spacing:.04em;margin:0 0 5px';
    var gold='width:100%;height:46px;background:#ffd968;color:#111;border:2px solid #111;border-radius:999px;font-weight:900;font-size:15px;cursor:pointer;padding:0';
    var out='margin-top:10px;font-size:14px;line-height:1.45;word-break:break-word;min-height:20px';
    var sec='border-top:1px solid #d7a44d55;padding-top:14px;margin-top:14px';
    var panel=document.createElement('div'); panel.id='nfAdminPanel';
    panel.style.cssText='position:fixed;inset:0;z-index:22000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;font-family:sans-serif';
    panel.innerHTML='<div id="nfAdminCard" style="position:relative;width:min(340px,100%);box-sizing:border-box;background:#17120d;color:#ffe9a8;border:2px solid #d7a44d;border-radius:16px;box-shadow:0 10px 34px #000d;text-align:center">'
      +'<button id="nfAdminClose" type="button" aria-label="Back to table" style="position:absolute;top:8px;right:8px;z-index:2;width:38px;height:38px;background:#17120d;color:#ffe9a8;border:1px solid #d7a44d;border-radius:999px;font-weight:900;font-size:17px;cursor:pointer;padding:0">X</button>'
      +'<div style="max-height:92dvh;overflow-y:auto;box-sizing:border-box;padding:18px 16px 16px;border-radius:16px">'
      +'<div style="font-weight:900;font-size:18px;letter-spacing:.08em;margin-bottom:14px">ADMIN</div>'
      +'<button id="nfAdminReload" type="button" style="'+gold+'">RELOAD +8,000,000</button>'
      +'<div id="nfAdminReloadOut" style="'+out+'"></div>'
      +'<div style="'+sec+'"><div style="font-weight:900;font-size:15px;margin-bottom:10px">ADD COINS</div>'
      +'<label style="'+lbl+'">EXACT SCREEN NAME</label>'
      +'<input id="nfAddName" type="text" autocomplete="off" autocapitalize="none" placeholder="Screen name" style="'+inp+'">'
      +'<label style="'+lbl+'">GOLD COINS TO ADD</label>'
      +'<input id="nfAddAmt" type="number" inputmode="numeric" min="1" max="100000000" placeholder="Amount" style="'+inp+'">'
      +'<button id="nfAddGo" type="button" style="'+gold+'">ADD COINS NOW</button>'
      +'<div id="nfAddOut" style="'+out+'"></div></div>'
      +'<div style="'+sec+'"><div style="font-weight:900;font-size:15px;margin-bottom:10px">GENERATE CODE</div>'
      +'<label style="'+lbl+'">GOLD COINS ON THE CODE</label>'
      +'<input id="nfCodeAmt" type="number" inputmode="numeric" min="1" max="100000000" value="100000" style="'+inp+'">'
      +'<label style="'+lbl+'">SCREEN NAME THIS CODE IS FOR</label>'
      +'<input id="nfCodeName" type="text" autocomplete="off" autocapitalize="none" placeholder="Screen name" style="'+inp+'">'
      +'<label style="'+lbl+'">DESCRIPTION (WHAT THIS IS FOR)</label>'
      +'<input id="nfCodeDesc" type="text" maxlength="200" placeholder="e.g. cash deal, lifetime top tier" style="'+inp+'">'
      +'<button id="nfCodeGen" type="button" style="'+gold+'">GENERATE CODE</button>'
      +'<div id="nfCodeOut" style="'+out+'"></div></div>'
      +'</div></div>';
    document.body.appendChild(panel);
    function closePanel(){ panel.remove(); }
    panel.querySelector('#nfAdminClose').onclick=closePanel;
    panel.onclick=function(e){ if(e&&e.target===panel) closePanel(); };
    panel.querySelector('#nfAdminReload').onclick=function(){
      var o=panel.querySelector('#nfAdminReloadOut');
      if(socket&&socket.connected){ o.textContent='Reloading…'; socket.emit('creatorReload',{accountToken:accountToken()}); }
      else o.textContent='Not connected to the table right now — no reload sent.';
    };
    panel.querySelector('#nfAddGo').onclick=function(){
      var o=panel.querySelector('#nfAddOut');
      var name=String(panel.querySelector('#nfAddName').value||'').trim();
      var coins=Math.floor(Number(panel.querySelector('#nfAddAmt').value));
      if(!name){ o.textContent='Type the exact screen name first. Nothing added.'; return; }
      if(!isFinite(coins)||coins<1||coins>100000000){ o.textContent='Coins must be a whole number from 1 to 100,000,000. Nothing added.'; return; }
      o.textContent='Adding…';
      adminFetch('/api/admin/add-coins',{username:name,coins:coins}).then(function(res){
        if(res.status===200&&res.j&&res.j.ok){
          o.textContent='Added '+fmtCoins(res.j.coins)+' gold coins to '+res.j.username+'. Their account now has '+fmtCoins(res.j.bankroll)+' gold coins.';
        } else {
          o.textContent=(res.j&&res.j.error)?res.j.error:('Server answered '+res.status+' — nothing added.');
        }
      });
    };
    panel.querySelector('#nfCodeGen').onclick=function(){
      var o=panel.querySelector('#nfCodeOut');
      var coins=Math.floor(Number(panel.querySelector('#nfCodeAmt').value));
      var name=String(panel.querySelector('#nfCodeName').value||'').trim();
      var desc=String(panel.querySelector('#nfCodeDesc').value||'').trim();
      if(!isFinite(coins)||coins<1||coins>100000000){ o.textContent='Coins must be a whole number from 1 to 100,000,000. No code made.'; return; }
      if(!name){ o.textContent='Type the screen name this code is for. No code made.'; return; }
      o.textContent='Making code…';
      adminFetch('/api/admin/codes',{coins:coins,username:name,description:desc}).then(function(res){
        if(res.status===201&&res.j&&res.j.code){
          o.innerHTML='';
          var big=document.createElement('div'); big.textContent=res.j.code;
          big.style.cssText='font-size:24px;font-weight:900;letter-spacing:.06em;color:#ffd968;word-break:break-all';
          var sub=document.createElement('div');
          sub.textContent=fmtCoins(res.j.coins)+' gold coins · one use · no expiry · only for '+(res.j.username||name)
            +(res.j.description?(' · '+res.j.description):'')+' · they enter it at signup/login under Enter Code';
          var copy=document.createElement('button'); copy.type='button'; copy.textContent='COPY CODE';
          copy.style.cssText='margin-top:8px;height:36px;padding:0 18px;background:#241a12;color:#ffe9a8;border:1px solid #d7a44d;border-radius:999px;font-weight:800;cursor:pointer';
          copy.onclick=function(){ try{ navigator.clipboard.writeText(res.j.code); copy.textContent='COPIED'; }catch(e){} };
          o.appendChild(big); o.appendChild(sub); o.appendChild(copy);
        } else {
          o.textContent=(res.j&&res.j.error)?res.j.error:('Server answered '+res.status+' — no code made.');
        }
      });
    };
  }
  // Invite arrival seats without a spectate paint; signed-in alone does
  // not (shouldAutoJoin). SIT IN / chair tap set this later otherwise.
  var wantJoin = shouldAutoJoin({ invite: inviteIntent, signedIn: !!signedInName(), hasToken: !!token });
  var joinInFlight = false;   // one join/resume-for-seat on the wire at a time
  // No spectate hold (spectate fix): spectate snapshots paint the same
  // continuous server hand while a seat claim is in flight — holding
  // them froze the table, then jumped. Continuity is kept by painting
  // every room; the seated snapshot for the same hand diffs as sameHand
  // in fresh-main's FX queue (no re-deal, no restart).
  var firstSnapshotPainted = false; // gate lifts on first server paint
  var gatePill = null, gatePillTimer = null, gateSlowTimer = null;
  function installGate() {
    try {
      var st = document.createElement('style');
      st.id = 'nfGateCss'; st.textContent = GATE_CSS;
      (document.head || document.documentElement).appendChild(st);
      if (document.documentElement && document.documentElement.classList)
        document.documentElement.classList.add('nf-awaiting-server');
    } catch (e) {}
    var tries = 0;
    (function pill() {
      if (firstSnapshotPainted) return;
      if (document.body && !gatePill) {
        gatePill = document.createElement('div'); gatePill.id = 'nfGatePill';
        gatePill.textContent = invalidTable
          ? 'That table link is wrong \u2014 go back to the lobby and tap the table again.'
          : 'Connecting to the table\u2026';
        gatePill.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(44px + env(safe-area-inset-top));z-index:9000;background:#241a12;color:#ffe9a8;border:1px solid #d7a44d;border-radius:999px;padding:8px 16px;font:800 13px/1 sans-serif;pointer-events:none;box-shadow:0 4px 14px #000a';
        document.body.appendChild(gatePill);
        gateSlowTimer = setTimeout(function () {
          if (!firstSnapshotPainted && gatePill && !invalidTable)
            gatePill.textContent = 'Still connecting \u2014 the table opens when the server answers.';
        }, 12000);
        return;
      }
      if (++tries < 200) gatePillTimer = setTimeout(pill, 50);
    })();
  }
  /* Overlay layer manager (rebuilt clean): while ANY menu overlay
   * is open, body.nf-overlay-open hides adapter chrome (ADMIN /
   * SIT IN / talk / gate / update bar) so nothing shows through any
   * picker or panel. One poll, every overlay class the table uses. */
  function anyOverlayOpen() {
    return !!document.querySelector(
      '.gift-modal.open,.modal.open,.lobby-modal.open,.craps-rules-panel.open,#nfAdminPanel');
  }
  setInterval(function () {
    try {
      if (document.body) document.body.classList.toggle('nf-overlay-open', anyOverlayOpen());
    } catch (e) {}
  }, 200);


  /* PULL-BACK SHOW / FLICK-FORWARD MUCK (Jerry Dec 23 2026):
   * buttons stripped whole. NO hold (phone copy/paste popup).
   * Direction decides: touch hero cards, pull back/down, let
   * go = slide out to middle, reveal, disappear (SHOWN).
   * Quick flick forward/up = through gone, never reveal
   * (MUCKED). No gesture = server auto-decides. */
/* Pull-back SHOW / flick-forward MUCK — Jerry, Dec 23 2026.
 * No show button, no muck button. NO stationary hold: holding
 * triggers the phone copy/paste select popup. Direction decides,
 * so there is no timing confusion (Jerry 04:14 MST):
 *   touch cards, pull back (down, toward you), let go
 *     -> cards slide out to middle of table, reveal face-up,
 *        hold a beat, disappear. Stopped in middle = SHOWN.
 *   quick flick forward (up, away from you)
 *     -> cards slide smooth through and gone, never reveal.
 *        Went through = MUCKED.
 *   slow forward slide / tap / no gesture -> nothing here;
 *   server auto-decides (bettor auto-shows first; caller timeout
 *   auto-shows; folded hand stays mucked unseen).
 * Text selection / callout disabled on cards so the copy/paste
 * popup can never appear. Pure classifier + animation math are
 * exported for the harness; DOM attach is browser-only. */
(function (global) {
  'use strict';
  var SLIDE_PX = 40;        /* travel either way that commits the gesture */

  /* decide({dy, durationMs}) -> 'show'|'muck'|null
   * dy = signed travel: positive = pulled back/down toward the
   * player, negative = pushed forward/up away from the player.
   * Pull back + let go = SHOW at any speed. Only a clear quick
   * flick forward (short time AND fast speed) = MUCK; a slow
   * forward slide does nothing, so it can be taken back.
   * No travel (tap) = nothing. */
  function decide(g) {
    if (!g) return null;
    /* Direction decides, no timing/speed trap (Jerry Dec23: muck
       would not work at all). Pull down = SHOW, slide/flick up =
       MUCK, any speed. */
    if (g.dy >= SLIDE_PX) return 'show';
    if (g.dy <= -SLIDE_PX) return 'muck';
    return null;
  }

  function frame(kind, t, x0, y0, cx, cy) {
    function ease(u) { return 1 - Math.pow(1 - u, 3); }
    if (kind === 'show') {
      var u = ease(Math.min(1, t / 0.45));
      return { x: x0 + (cx - x0) * u, y: y0 + (cy - y0) * u,
               revealed: t >= 0.45, stopped: t >= 0.45 && t < 0.85,
               opacity: t < 0.85 ? 1 : Math.max(0, 1 - (t - 0.85) / 0.15) };
    }
    var v = ease(t), beyondY = y0 - 280;
    return { x: x0 + (cx - x0) * v, y: y0 + (beyondY - y0) * v,
             revealed: false, stopped: false,
             opacity: Math.max(0, 1 - t * 0.9) };
  }

  var pure = { decide: decide, frame: frame, SLIDE_PX: SLIDE_PX };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  global.NfGestureShowMuck = pure;

  pure.stripButtons = function () {
    function sweep() {
      document.querySelectorAll('.ws20-show,.ws20-muck').forEach(function (b) { b.remove(); });
    }
    sweep();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true });
    }
    return sweep;
  };

  /* Kill copy/paste select popup + callout on the cards, whole. */
  pure.noSelect = function (el) {
    [el].concat(Array.prototype.slice.call(el.querySelectorAll('*')))
      .forEach(function (n) {
        n.style.userSelect = 'none';
        n.style.webkitUserSelect = 'none';
        n.style.webkitTouchCallout = 'none';
        n.style.touchAction = 'none';
        n.setAttribute('draggable', 'false');
      });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.addEventListener('selectstart', function (e) { e.preventDefault(); });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  };

  pure.attach = function (el, opts) {
    if (!el || el.__nfGesture) return;
    el.__nfGesture = true;
    pure.noSelect(el);
    var start = null, done = false;

    function fly(kind) {
      var r = el.getBoundingClientRect();
      var c = opts.centre();
      var flyer = document.createElement('div');
      flyer.className = 'nf-gesture-fly';
      flyer.style.cssText = 'position:fixed;z-index:8100;pointer-events:none;' +
        'transform:translate(-50%,-50%);display:flex;gap:3px;' +
        'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none';
      flyer.innerHTML = opts.cardsHtml(kind === 'show');
      var hr = el.querySelector('.hole');
      if (hr) { var hrr = hr.getBoundingClientRect();
        if (hrr.width) { flyer.style.setProperty('--nf-cw', Math.round(hrr.width * 1.1) + 'px');
          flyer.style.setProperty('--nf-ch', Math.round(hrr.height * 1.1) + 'px'); } }
      document.body.appendChild(flyer);
      var x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
      var t0 = performance.now(), dur = kind === 'show' ? 1700 : 650, flipped = false;
      (function step(now) {
        var t = Math.min(1, (now - t0) / dur);
        var f = frame(kind, t, x0, y0, c.x, c.y);
        flyer.style.left = f.x + 'px'; flyer.style.top = f.y + 'px';
        flyer.style.opacity = String(f.opacity);
        if (f.revealed && !flipped) { flipped = true; flyer.innerHTML = opts.cardsHtml(true); }
        if (t < 1) requestAnimationFrame(step); else flyer.remove();
      })(t0);
    }

    el.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      start = { x: e.clientX, y: e.clientY,
                startT: performance.now(), dy: 0 };
      done = false;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (!start || done) return;
      e.preventDefault();
      start.dy = e.clientY - start.y;
      /* Cards follow the finger either way while sliding. */
      var travel = Math.max(-120, Math.min(start.dy, 120));
      el.style.translate = '0 ' + travel + 'px'; /* separate from transform: keeps centering */
      el.classList.toggle('nf-gesture-armed', Math.abs(start.dy) >= SLIDE_PX);
    });
    function end(e) {
      el.style.translate = '';
      el.classList.remove('nf-gesture-armed');
      if (start) start.dy = e.clientY - start.y;
      if (start && !done && Math.abs(start.dy) >= SLIDE_PX) {
        var can = opts.canAct();
        var kind = decide({ dy: start.dy,
                            durationMs: performance.now() - start.startT });
        if (kind && can[kind]) {
          done = true;
          fly(kind);
          if (kind === 'show') opts.onShow(); else opts.onMuck();
        }
      }
      start = null;
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', function () {
      el.style.translate = '';
      el.classList.remove('nf-gesture-armed');
      start = null;
    });
  };
})(typeof window !== 'undefined' ? window : this);

  (function installGesture() {
    var G = global.NfGestureShowMuck;
    if (!G) return;
    G.stripButtons();
    function heroSeat() {
      if (!lastRoom || joinedSeat < 0) return null;
      return (lastRoom.seats || []).filter(function (s) {
        return s && s.seat === joinedSeat; })[0] || null;
    }
    function canAct() {
      var none = { show: false, muck: false };
      if (!lastRoom || joinedSeat < 0) return none;
      if (lastRoom.state === 'reveal' && lastRoom.reveal &&
          Number(lastRoom.reveal.currentSeat) === joinedSeat) {
        /* bettor (idx 0) already auto-shown server-side; caller may
         * show or muck. Server rejects muck for first shower. */
        return { show: true, muck: true };
      }
      var me = heroSeat();
      /* Reveal waiting turn: pre-muck anytime (forfeit, never revealed) */
      if (lastRoom.state === 'reveal' && me && !me.folded &&
          Array.isArray(me.hole) && me.hole.length >= 2)
        return { show: false, muck: true };
      /* Folded hero / uncontested winner: after hand over + pot paid,
         cards light up/unlock; pull down reveals, no pull = mucked. */
      if (me && Array.isArray(me.hole) && me.hole.length >= 2 &&
          lastRoom.state === 'waiting' && lastRoom.lastResult &&
          intOr(lastRoom.lastResult.hand, 0) === intOr(lastRoom.hand, 0) &&
          heroFoldShownHand !== revealHand)
        return { show: true, muck: true };
      /* In hand, not folded: flick up forfeits/mucks anytime */
      if (me && !me.folded && Array.isArray(me.hole) && me.hole.length >= 2 &&
          lastRoom.state && lastRoom.state !== 'waiting')
        return { show: false, muck: true };
      return none;
    }
    function cardsHtml(revealed) {
      var me = heroSeat(), html = '';
      var hole = me && Array.isArray(me.hole) ? me.hole.slice(0, 2) : [];
      hole.forEach(function (card) {
        if (!revealed) { html += '<div class="nf-back"></div>'; return; }
        var pair = cardToPair(card);
        if (pair) html += '<div class="nf-card' +
          ((pair[1] === '\u2665' || pair[1] === '\u2666') ? ' red' : '') +
          '"><span>' + pair[0] + '</span><span>' + pair[1] + '</span></div>';
      });
      return html || '<div class="nf-back"></div><div class="nf-back"></div>';
    }
    setInterval(function () {
      try {
        if (joinedSeat < 0) return;
        var pocket = document.querySelector('.seat[data-view-slot="0"] .pocket') ||
          document.querySelector('.seat[data-index="' + joinedSeat + '"] .pocket');
        if (pocket) {
          var unlocked = !!(lastRoom && lastRoom.state === 'waiting' && lastRoom.lastResult &&
            intOr(lastRoom.lastResult.hand,0) === intOr(lastRoom.hand,0));
          pocket.classList.toggle('nf-unlocked', unlocked);
          /* Folded hero: own cards face-up grayed the WHOLE hand.
             Master flips them to backs after a second or two; repaint
             faces from his own server hole every tick until unlock. */
          var meF = heroSeat();
          if (meF && meF.folded && Array.isArray(meF.hole) && meF.hole.length >= 2 &&
              lastRoom && lastRoom.state !== 'waiting') {
            var holes = pocket.querySelectorAll('.hole');
            if (holes.length >= 2) {
              meF.hole.slice(0, 2).forEach(function (card, i) {
                var pair = cardToPair(card), h = holes[i];
                if (!pair || !h) return;
                if (h.classList.contains('back') || h.textContent.indexOf(pair[0]) < 0) {
                  h.classList.remove('back');
                  h.classList.toggle('red', pair[1] === '\u2665' || pair[1] === '\u2666');
                  h.setAttribute('data-suit', pair[1]);
                  h.textContent = pair[0];
                }
              });
            }
          }
        }
        if (pocket) G.attach(pocket, {
          canAct: canAct,
          cardsHtml: cardsHtml,
          centre: function () {
            /* just a little in front of the player, never out to
               the community cards */
            var r = pocket.getBoundingClientRect();
            return { x: r.left + r.width / 2,
                     y: Math.max(90, r.top - 46) };
          },
          onShow: function () {
            heroFoldShownHand = revealHand;
            if (socket && socket.connected) socket.emit('show');
          },
          onMuck: function () {
            /* after pot paid, flick up just dismisses his grayed cards */
            if (lastRoom && lastRoom.state === 'waiting') {
              heroFoldShownHand = -2;
              pocket.style.visibility = 'hidden';
              return;
            }
            if (!socket || !socket.connected) return;
            socket.emit('muck');
          }
        });
      } catch (e) {}
    }, 300);
  })();



  function liftGate() {
    if (firstSnapshotPainted) return;
    firstSnapshotPainted = true;
    try {
      if (document.documentElement && document.documentElement.classList)
        document.documentElement.classList.remove('nf-awaiting-server');
    } catch (e) {}
    if (gatePillTimer) { clearTimeout(gatePillTimer); gatePillTimer = null; }
    if (gateSlowTimer) { clearTimeout(gateSlowTimer); gateSlowTimer = null; }
    if (gatePill) { gatePill.remove(); gatePill = null; }
  }
  installGate(); // synchronous on script load, before any socket work
  var lastRoom = null;
  var lastSig = null;         // dedupe identical snapshots
  var turnKey = null, turnStartedAt = null;
  var everConnected = false;
  // Voice (talk button): one RTCPeerConnection per other seat.
  var micStream = null;       // local stream while TALK is on
  var voicePeers = {};        // seat -> {pc, audio, name, makingOffer, retries, pendingCandidates}
  var voiceClosingAll = false;

  function emitToClient(msg) { if (subscriber) { try { subscriber(msg); } catch (e) {} } }

  // fresh-main reads __NIKKIFLIXS_LIVE__.joined in nfIsJoined(). It must
  // read joined ONLY when really seated: reading joined during a seat
  // claim made restoreAuthoritativeSnapshot swallow spectate snapshots
  // (freeze, then jump). Unseated, spectate paint flows continuously.
  function publishLiveState() {
    try {
      global.__NIKKIFLIXS_LIVE__ = global.__NIKKIFLIXS_LIVE__ || {};
      global.__NIKKIFLIXS_LIVE__.joined = joinedSeat >= 0;
      global.__NIKKIFLIXS_LIVE__.seat = joinedSeat;
      global.__NIKKIFLIXS_LIVE__.table = tableId;
      global.__NIKKIFLIXS_LIVE__.invalidTable = invalidTable;
      global.__NIKKIFLIXS_LIVE__.invite = inviteIntent;
      global.__NIKKIFLIXS_LIVE__.pendingJoin = joinedSeat < 0 && wantJoin;
      global.__NIKKIFLIXS_LIVE__.awaitingSnapshot = !firstSnapshotPainted;
      /* Locked table seq/music layer reads __NIKKIFLIXS_LIVE__.lastRoom
         (spin reveal, showdown music, all-in stop) and
         .adapter.sendAction. Never publishing these was the Dec14 21:52
         root cause: no spin, all-in music never stopped, blink paint. */
      if (lastRoom) global.__NIKKIFLIXS_LIVE__.lastRoom = lastRoom;
      if (typeof adapter !== 'undefined' && adapter) global.__NIKKIFLIXS_LIVE__.adapter = adapter;
    } catch (e) {}
  }
  function setJoined(seat) {
    if (seat !== joinedSeat) closeAllVoicePeers();
    joinedSeat = seat;
    publishLiveState();
    try{updateSitButton()}catch(e){}
  }

  // SIT IN button rebuilt from scratch Dec 21, 2026 (Jerry no-patching law:
  // old multi-state button stripped out entirely). ONE button, ONE
  // label, ONE tap: tap SIT IN, character seats, next hand deals him
  // in automatically. No second tap, no other label, no explanation.
  // Button exists only before seating (or seated broke, tap = rebuy);
  // once seated with chips it is gone. Seated-but-sitting-out queues
  // for the next hand by itself in onRoom — never asks again.
  /* Final camera fit: locked fitCamera scales 560-wide camera to stage
   * width, but edge nameplates (94px) then hang ~6px off both sides
   * and the table sits high (Jerry Dec16). Adapter trims the same
   * --scale fitCamera set (so card-flight point() math stays exact)
   * to 93% and centres the camera a touch lower. Re-applied whenever
   * fitCamera rewrites --scale (resize/snapshot). */
  function fitCameraFix(){
    try{
      var cam=document.querySelector('.camera'); if(!cam) return;
      var raw=parseFloat(cam.style.getPropertyValue('--scale'));
      if(!raw||isNaN(raw)) return;
      var applied=parseFloat(cam.dataset.nfAppliedScale||'');
      if(isNaN(applied)||Math.abs(raw-applied)>0.0001){
        var target=raw*0.93;
        cam.style.setProperty('--scale',target);
        cam.dataset.nfAppliedScale=String(target);
      }
      cam.style.top='52.5%';
    }catch(e){}
  }
  setInterval(fitCameraFix,500);
  try{ window.addEventListener('resize',function(){ setTimeout(fitCameraFix,60); }); }catch(e){}

  var autoSitKey='';
  function sitButtonEl(){
    var all=document.querySelectorAll('#sitIn');
    for(var i=1;i<all.length;i++) all[i].remove();
    var b=all[0]||null;
    if(b&&b.parentNode!==document.body&&document.body) document.body.appendChild(b);
    return b;
  }
  function heroSeatRow(){
    if(!lastRoom||joinedSeat<0) return null;
    return (lastRoom.seats||[]).filter(function(x){return x&&x.seat===joinedSeat})[0]||null;
  }
  /* Broke is NOT all-in: stack 0 with chips in pot / live hand = all-in,
     never SIT IN, never rebuy mid-hand. */
  function heroBroke(){
    var s=heroSeatRow(); if(!s) return false;
    if(intOr(s.stack,0)!==0||s.allIn) return false;
    if(intOr(s.bet,0)>0) return false;
    if(lastRoom&&(lastRoom.state==='reveal')) return false;
    if(s.hole&&s.hole.length>=2&&!s.folded&&lastRoom&&lastRoom.state!=='waiting') return false;
    return true;
  }
  function maybeRebuy(){
    if(heroBroke()&&socket&&socket.connected) socket.emit('rebuy');
  }
  function updateSitButton(){
    try{
      var b=sitButtonEl(); if(!b) return;
      var show=firstSnapshotPainted&&(joinedSeat<0||heroBroke());
      b.style.display=show?'block':'none';
      if(show) b.textContent=joinedSeat<0?'SIT IN':'REBUY';
    }catch(e){}
  }
  // Seated and sitting out with chips: queue for the next hand by
  // itself, once per seat+hand. The one SIT IN tap already said yes.
  function autoSitIn(room){
    try{
      if(joinedSeat<0||!room||!socket||!socket.connected) return;
      var hero=(room.seats||[]).filter(function(x){return x&&x.seat===joinedSeat})[0];
      if(!hero||!hero.sittingOut||intOr(hero.stack,0)<=0) return;
      var key=joinedSeat+':'+room.hand;
      if(autoSitKey===key) return;
      autoSitKey=key;
      sendResume();
    }catch(e){}
  }


  function sendSpectate() {
    if (!socket || !socket.connected) return;
    socket.emit('spectate', { v: 1, table: tableId, token: token || undefined });
  }
  function sendJoin() {
    if (!socket || !socket.connected || joinInFlight) return;
    joinInFlight = true;
    var msg = { v: 1, table: tableId, name: resolveName(), buyIn: tableBuyIn, token: token || undefined, accountToken: accountToken() };
    if (pendingSeat !== null) msg.seat = pendingSeat; // exact chair, never 5
    var av = resolveAvatarKey();
    if (av) msg.avatarKey = av;
    socket.emit('join', msg);
  }
  function sendResume() {
    if (!socket || !socket.connected) return;
    if (joinedSeat < 0) { // claiming a held seat; spectate paint flows on
      if (joinInFlight) return;
      joinInFlight = true;
    }
    socket.emit('resume', { v: 1, table: tableId, token: token, accountToken: accountToken() });
  }

  // What to (re)establish on the wire right now.
  function establish() {
    if (invalidTable || !socket || !socket.connected) return;
    if (joinedSeat >= 0 && token) { sendResume(); return; }
    if (wantJoin) {
      if (token && joinedSeat < 0 && !everJoinedThisLoad) { sendResume(); return; } // seat may still be held
      sendJoin(); return;
    }
    if (token && !resumeTriedThisLoad) { sendResume(); return; } // reload: reclaim seat
    sendSpectate();
  }
  var everJoinedThisLoad = false;
  var resumeTriedThisLoad = false;

  function onRoom(room) {
    // Enrich for locked seq layer: aggressor = reveal order[0] (first
    // bet/last raise), shown-so-far into lastResult.showdown so holeFor
    // finds bettor at seq start. Mucked holes never sent by server.
    try{
      if(room&&room.reveal&&Array.isArray(room.reveal.order)&&room.reveal.order.length)
        room.aggressor=room.reveal.order[0];
      if(room&&room.state==='reveal'&&room.reveal&&!room.lastResult)
        room.lastResult={hand:room.hand,wonByFold:false,winners:[],
          showdown:(room.reveal.shown||[]).slice()};
    }catch(e){}
    lastRoom = room;
    try{
      var anyAllIn=(room.seats||[]).some(function(x){return x&&!x.empty&&x.allIn&&!x.folded});
      if(room.state==='reveal'||room.state==='waiting') global.__nfAnyAllIn=anyAllIn||global.__nfAnyAllIn&&room.state==='reveal';
      if(room.state!=='reveal'&&room.state!=='waiting') global.__nfAnyAllIn=anyAllIn;
      if(!global.__nfSoundGate){
        var orig=global.__nfSoundOff;
        global.__nfSoundOff=function(k){
          if(k==='showdown'&&!global.__nfAnyAllIn) return true; /* showdown music only all-in */
          return orig?orig(k):false;
        };
        global.__nfSoundGate=true;
      }
    }catch(e){}
    publishLiveState();
    // Track when hero's turn began so the client clock matches the server's.
    var actingSeat = -1;
    (room.seats || []).forEach(function (s) { if (s && s.acting) actingSeat = s.seat; });
    var key = room.hand + ':' + (room.board || []).length + ':' + actingSeat + ':' + room.currentBet;
    if (key !== turnKey) { turnKey = key; turnStartedAt = Date.now(); }

    if (intOr(room.yourSeat, -1) >= 0) { joinInFlight = false; setJoined(room.yourSeat); }
    else if (joinedSeat >= 0) {
      // Stale spectate room after we seated (claim race): never paint
      // the spectate view over the seated hand. Keep the seated paint;
      // the next seated room refreshes it.
      return;
    } else publishLiveState();

    // Paint every room — spectating, claim in flight, or seated — so
    // the hand on screen is always the one continuous server hand.
    paintRoom(room);
    paintFlags(room);
    autoSitIn(room);
    updateSitButton();
    trackReveal(room);
  }

  function paintRoom(room) {
    if (!subscriber) return; // fresh-main not attached yet: gate stays, room kept in lastRoom for attach repaint
    var snap = mapRoomToSnapshot(room, { revision: revision + 1, turnStartedAt: turnStartedAt, tableId: tableId });
    if (!snap) return;
    var sigObj = JSON.parse(JSON.stringify(snap));
    delete sigObj.serverRevision;
    if (sigObj.activeTurn) delete sigObj.activeTurn.secondsRemaining;
    var sig = JSON.stringify(sigObj);
    if (sig === lastSig) return; // identical repaint: don't queue it again
    lastSig = sig;
    revision += 1;
    snap.serverRevision = revision;
    emitToClient({ type: 'snapshot', snapshot: snap }); // client paints synchronously
    liftGate(); // first server paint is on screen: surfaces now hold server paint
    publishLiveState();
    voiceSyncTargets(); // a human may have just sat down while our mic is live
  }

  /* ---------------- reveal paint: server truth only ----------------
   * REBUILT FROM ZERO (Jerry, Dec 21). Old piece stripped whole: it
   * fought the locked client seq overlay (which auto-flipped every
   * contender with a 3-turn spin, inventing order) by hiding/showing
   * that overlay every 100ms — hero could not tell if his hand was
   * showing, and a mucked opponent's backs wiggled and never turned.
   * Now: locked seq overlay never paints (CSS). This painter owns
   * reveal presentation end to end, from server truth only:
   *   - bettor/last raiser auto-shows first (server order), face up,
   *     readable, no label;
   *   - each caller who shows (or times out) comes up the same way,
   *     in server decision order, one clean lift, no spin;
   *   - mucked hands paint NOTHING — no flip, no wiggle, bluffs
   *     protected, hole cards never leave the server;
   *   - hero's own shown hand paints just in front of him, normal size;
   *   - winner's shown cards get the gold border.
   * Folded hero gesture SHOW paints the same way from
   * his own hole cards, which the server already sent him. */
  var revealHand = -1, revealShown = {}, revealMucked = {}, revealWinners = {},
      revealPainted = {}, revealTimer = null, heroFoldShownHand = -1;
  function revealNode(seat) {
    var id = 'nfReveal' + seat, el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id; el.className = 'nf-reveal';
      el.setAttribute('data-seat', String(seat));
      document.body.appendChild(el);
    }
    return el;
  }
  function paintReveal() {
    try {
      document.querySelectorAll('.nf-reveal').forEach(function (el) {
        var seat = Number(el.getAttribute('data-seat'));
        if (!revealShown[seat]) el.remove();
      });
      Object.keys(revealShown).forEach(function (k) {
        var seat = Number(k), hole = revealShown[seat];
        var seatEl = document.querySelector('.seat[data-index="' + seat + '"]');
        var pocket = seatEl && seatEl.querySelector('.pocket');
        var anchor = pocket || seatEl;
        if (!anchor) return;
        var r = anchor.getBoundingClientRect();
        if (!r.width && !r.height) return;
        var el = revealNode(seat);
        el.className = 'nf-reveal' + (seat === joinedSeat ? ' nf-hero' : '')
          + (revealWinners[seat] ? ' nf-winner' : '')
          + (revealPainted[seat] ? '' : ' nf-in');
        var html = '<div class="nf-reveal-cards">';
        hole.slice(0, 2).forEach(function (card) {
          var pair = cardToPair(card);
          if (!pair) return;
          html += '<div class="nf-card' + ((pair[1] === '\u2665' || pair[1] === '\u2666') ? ' red' : '')
            + '"><span>' + pair[0] + '</span><span>' + pair[1] + '</span></div>';
        });
        html += '</div>';
        if (el.innerHTML !== html) el.innerHTML = html;
        var vs = seatEl ? seatEl.getAttribute('data-view-slot') : '';
        var outX = vs === '2' ? -18 : vs === '6' ? 18 : 0;
        el.style.left = (r.left + r.width / 2 + outX) + 'px';
        el.style.top = (seat === joinedSeat ? Math.max(70, r.top - 30)
                                            : r.top + r.height / 2) + 'px';
        var holeEl = pocket && pocket.querySelector('.hole');
        if (holeEl) { var hrr2 = holeEl.getBoundingClientRect();
          if (hrr2.width) { el.style.setProperty('--nf-cw', Math.round(hrr2.width * 1.1) + 'px');
            el.style.setProperty('--nf-ch', Math.round(hrr2.height * 1.1) + 'px'); } }
        revealPainted[seat] = true;
      });
    } catch (e) {}
  }
  function trackReveal(room) {
    try {
      if (joinedSeat < 0) { revealShown = {}; revealMucked = {}; return; }
      var hand = intOr(room.hand, 0);
      if (hand !== revealHand) {
        revealHand = hand; revealShown = {}; revealMucked = {};
        revealWinners = {}; revealPainted = {};
        document.querySelectorAll('.nf-reveal').forEach(function (el) { el.remove(); });
      }
      var shown = [];
      if (room.state === 'reveal' && room.reveal) {
        shown = room.reveal.shown || [];
        (room.reveal.muckedSeats || []).forEach(function (seat) { revealMucked[seat] = true; });
      } else if (room.lastResult && intOr(room.lastResult.hand, 0) === hand) {
        shown = room.lastResult.showdown || [];
        (room.lastResult.winners || []).forEach(function (w) { revealWinners[w.seat] = true; });
      }
      shown.forEach(function (sd) {
        if (sd && sd.seat !== undefined && Array.isArray(sd.hole) && sd.hole.length >= 2
            && !revealMucked[sd.seat]) revealShown[sd.seat] = sd.hole;
        else if (sd && sd.seat !== undefined) revealMucked[sd.seat] = true;
      });
      Object.keys(revealMucked).forEach(function (seat) { delete revealShown[seat]; });
      // Folded hero gesture SHOW: paint his own cards the same way.
      if (heroFoldShownHand === hand && !revealShown[joinedSeat]) {
        var me = (room.seats || []).filter(function (x) { return x && x.seat === joinedSeat; })[0];
        if (me && Array.isArray(me.hole) && me.hole.length >= 2) revealShown[joinedSeat] = me.hole;
      }
      var active = Object.keys(revealShown).length > 0;
      if (active && !revealTimer) revealTimer = setInterval(paintReveal, 150);
      if (!active && revealTimer) { clearInterval(revealTimer); revealTimer = null; }
      if (active) paintReveal();
    } catch (e) {}
  }

  /* ---------------- voice: talk buttons between seated humans ----------------
   * fresh-main owns the mic: tap TALK -> getUserMedia -> window event
   * 'nikkiflixs:mic-live' {detail:{stream}}; tap again / page hidden ->
   * tracks stopped -> 'nikkiflixs:mic-stop'. This adapter owns the wire:
   * one RTCPeerConnection per other occupied seat (Promise's chair 5
   * skipped; bots have no socket, so offers to them are silently dropped
   * server-side and simply never answered). Signaling rides the poker
   * socket: voice:offer/answer/candidate {toSeat,...} -> {fromSeat,...},
   * relayed by the server only between seated sockets.
   * STUN only, no TURN: works on most home/mobile networks; strict NAT /
   * some carrier networks will fail to connect audio (signaling still
   * flows). A TURN server is the fix if that bites.
   * Answering does not require our mic: if a friend taps TALK first we
   * answer recv-only and they are heard; tapping TALK ourselves adds our
   * track and renegotiates to two-way. */

  function voiceTargets() {
    if (joinedSeat < 0 || !lastRoom) return [];
    return (lastRoom.seats || []).filter(function (s) {
      return s && !s.empty && s.seat !== joinedSeat && s.seat !== 5;
    });
  }

  function closeVoicePeer(seat) {
    var peer = voicePeers[seat];
    if (!peer) return;
    delete voicePeers[seat];
    try { peer.pc.onicecandidate = null; peer.pc.ontrack = null; peer.pc.onnegotiationneeded = null; } catch (e) {}
    try { peer.pc.close(); } catch (e) {}
    if (peer.audio && peer.audio.parentNode) peer.audio.parentNode.removeChild(peer.audio);
  }

  function closeAllVoicePeers() {
    voiceClosingAll = true;
    Object.keys(voicePeers).forEach(function (seat) { closeVoicePeer(seat); });
    voiceClosingAll = false;
  }

  function ensureVoicePeer(seat, name) {
    var existing = voicePeers[seat];
    if (existing && existing.name === name) return existing;
    if (existing) closeVoicePeer(seat); // chair changed occupants: start clean
    if (typeof RTCPeerConnection === 'undefined') return null;
    var pc = new RTCPeerConnection({
      iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
    });
    var peer = { pc: pc, audio: null, name: name, makingOffer: false, retries: 0, pendingCandidates: [] };
    voicePeers[seat] = peer;

    if (micStream) {
      micStream.getAudioTracks().forEach(function (track) { pc.addTrack(track, micStream); });
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }
    pc.onicecandidate = function (e) {
      if (e.candidate && socket && socket.connected) {
        socket.emit('voice:candidate', { toSeat: seat, candidate: e.candidate });
      }
    };
    pc.ontrack = function (e) {
      if (!peer.audio) {
        var audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        audio.setAttribute('data-voice-seat', String(seat));
        audio.style.cssText = 'position:fixed;width:0;height:0;opacity:0;pointer-events:none';
        document.body.appendChild(audio);
        peer.audio = audio;
      }
      peer.audio.srcObject = e.streams[0];
      var p = peer.audio.play();
      if (p && p.catch) p.catch(function () {
        // Autoplay blocked (no gesture yet on this phone): retry on next tap.
        var retry = function () {
          document.removeEventListener('pointerdown', retry, true);
          if (peer.audio) peer.audio.play().catch(function () {});
        };
        document.addEventListener('pointerdown', retry, true);
      });
    };
    pc.onnegotiationneeded = function () {
      if (!micStream) return; // recv-only side never offers; the talker does
      peer.makingOffer = true;
      pc.setLocalDescription()
        .then(function () {
          if (socket && socket.connected) {
            socket.emit('voice:offer', { toSeat: seat, sdp: pc.localDescription });
          }
        })
        .catch(function () {})
        .then(function () { peer.makingOffer = false; });
    };
    pc.oniceconnectionstatechange = function () {
      var st = pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') { peer.retries = 0; return; }
      if (st === 'failed' || st === 'closed' || (st === 'disconnected' && !micStream)) {
        var retries = peer.retries;
        closeVoicePeer(seat);
        // Friend stopped their mic / dropped: if ours is still live and the
        // chair is still occupied, re-offer so they can still hear us.
        if (!voiceClosingAll && micStream && retries < 3) {
          setTimeout(function () {
            var target = voiceTargets().filter(function (s) { return s.seat === seat; })[0];
            if (target && micStream && !voicePeers[seat]) {
              var fresh = ensureVoicePeer(seat, target.name);
              if (fresh) fresh.retries = retries + 1;
            }
          }, 1500);
        }
      }
    };
    return peer;
  }

  function voiceSyncTargets() {
    if (!micStream || joinedSeat < 0) return;
    voiceTargets().forEach(function (s) { ensureVoicePeer(s.seat, s.name); });
    // Drop peers whose chair emptied.
    Object.keys(voicePeers).forEach(function (seat) {
      var still = voiceTargets().some(function (s) { return String(s.seat) === seat; });
      if (!still) closeVoicePeer(seat);
    });
  }

  function onVoiceOffer(msg) {
    if (!msg || joinedSeat < 0 || !Number.isInteger(msg.fromSeat) || msg.fromSeat === 5) return;
    var target = voiceTargets().filter(function (s) { return s.seat === msg.fromSeat; })[0];
    var peer = ensureVoicePeer(msg.fromSeat, target ? target.name : '');
    if (!peer) return;
    var pc = peer.pc;
    // Perfect negotiation: lower seat is impolite (its offer wins), higher
    // seat rolls back. Both tapping TALK at once still connects.
    var polite = joinedSeat > msg.fromSeat;
    var collision = peer.makingOffer || pc.signalingState !== 'stable';
    if (collision && !polite) return; // ignore their offer; ours stands
    var chain = Promise.resolve();
    if (collision && polite) chain = pc.setLocalDescription({ type: 'rollback' });
    chain
      .then(function () { return pc.setRemoteDescription(msg.sdp); })
      .then(function () {
        peer.pendingCandidates.splice(0).forEach(function (c) {
          pc.addIceCandidate(c).catch(function () {});
        });
        return pc.setLocalDescription();
      })
      .then(function () {
        if (socket && socket.connected) {
          socket.emit('voice:answer', { toSeat: msg.fromSeat, sdp: pc.localDescription });
        }
      })
      .catch(function () {});
  }

  function onVoiceAnswer(msg) {
    if (!msg || !Number.isInteger(msg.fromSeat)) return;
    var peer = voicePeers[msg.fromSeat];
    if (!peer || peer.pc.signalingState !== 'have-local-offer') return;
    peer.pc.setRemoteDescription(msg.sdp)
      .then(function () {
        peer.pendingCandidates.splice(0).forEach(function (c) {
          peer.pc.addIceCandidate(c).catch(function () {});
        });
      })
      .catch(function () {});
  }

  function onVoiceCandidate(msg) {
    if (!msg || !Number.isInteger(msg.fromSeat) || !msg.candidate) return;
    var peer = voicePeers[msg.fromSeat];
    if (!peer) return;
    if (peer.pc.remoteDescription) peer.pc.addIceCandidate(msg.candidate).catch(function () {});
    else peer.pendingCandidates.push(msg.candidate);
  }

  window.addEventListener('nikkiflixs:mic-live', function (e) {
    micStream = (e && e.detail && e.detail.stream) || null;
    if (!micStream) return;
    // Add our track to any recv-only peer (friend talked first), then
    // connect to every other occupied chair.
    Object.keys(voicePeers).forEach(function (seat) {
      var peer = voicePeers[seat];
      var senders = peer.pc.getSenders();
      var hasTrack = senders.some(function (s) { return s.track && s.track.kind === 'audio'; });
      if (!hasTrack) {
        micStream.getAudioTracks().forEach(function (track) { peer.pc.addTrack(track, micStream); });
      }
    });
    voiceSyncTargets();
  });
  window.addEventListener('nikkiflixs:mic-stop', function () {
    micStream = null;
    closeAllVoicePeers();
  });

  /* Flags / emotions / gifts relay (Dec 15 audit: these were local-only
   * or dropped — hero emotion never reached the table, Promise's laugh
   * emotion event had no listener, flag painted seat 0 only, a gift tap
   * fired a throwable and the thrown item was lost in relay). Locked
   * table code untouched: adapter captures the locked pickers' clicks,
   * relays over the socket, paints badges/faces via the locked
   * __pokerTest.playEmotion + .seat-flag badge the table already owns. */
  var lastPick = null; // {glyph,label,title,at} from locked gift/throw/flag picker
  var flagRestoredForSeat=-2;
  function paintFlags(room) {
    try {
      (room.seats || []).forEach(function (s) {
        if (!s || s.empty) return;
        var seatEl = document.querySelector('.seat[data-index="' + s.seat + '"]');
        if (!seatEl) return;
        var wrap = seatEl.querySelector('.portrait-wrap');
        if (!wrap) return;
        var badge = wrap.querySelector('.seat-flag');
        var glyph = s.flagGlyph;
        /* Nobody else had a flag (Jerry Dec23): every occupied seat
           flies one. Server assigns; this deterministic-by-name
           fallback covers seats seated before that / no pick yet.
           Hero keeps his own picked flag below. */
        if (!glyph && s.seat !== joinedSeat && s.name) {
          var FLAGS = ['\u{1F1FA}\u{1F1F8}','\u{1F1E8}\u{1F1E6}','\u{1F1EC}\u{1F1E7}','\u{1F1E6}\u{1F1FA}','\u{1F1E9}\u{1F1EA}','\u{1F1EB}\u{1F1F7}','\u{1F1EE}\u{1F1F9}','\u{1F1EA}\u{1F1F8}','\u{1F1F2}\u{1F1FD}','\u{1F1E7}\u{1F1F7}','\u{1F1EF}\u{1F1F5}','\u{1F1F0}\u{1F1F7}','\u{1F1EE}\u{1F1F3}','\u{1F1F5}\u{1F1ED}','\u{1F1FF}\u{1F1E6}','\u{1F1F3}\u{1F1FF}','\u{1F1EE}\u{1F1EA}','\u{1F1F8}\u{1F1EA}','\u{1F1F3}\u{1F1F1}','\u{1F1E8}\u{1F1ED}'];
          var fh = 0, nm = String(s.name);
          for (var ci = 0; ci < nm.length; ci++) fh = (fh * 31 + nm.charCodeAt(ci)) >>> 0;
          glyph = FLAGS[fh % FLAGS.length];
        }
        // Hero flag must always be visible (Jerry Dec16: sometimes not
        // visible at all). His picked flag is kept on this phone and
        // restored/re-sent if the server snapshot has none (rejoin).
        if (!glyph && s.seat === joinedSeat && joinedSeat >= 0) {
          glyph = lsGet('nikkiflixs_flag_glyph') || null;
          if (glyph && flagRestoredForSeat !== joinedSeat && socket && socket.connected) {
            flagRestoredForSeat = joinedSeat;
            socket.emit('flag', { glyph: glyph });
          }
        }
        if (glyph) {
          if (!badge) { badge = document.createElement('span'); badge.className = 'seat-flag'; wrap.appendChild(badge); }
          if (badge.textContent !== glyph) badge.textContent = glyph;
          badge.style.display = 'block';
          badge.style.opacity = '1';
          badge.style.visibility = 'visible';
        } else if (badge) {
          badge.textContent = ''; badge.style.display = 'none';
        }
      });
    } catch (e) {}
  }
  function animateThrow(msg, isGift) {
    try {
      if (!msg) return;
      if (msg.fromSeat === joinedSeat && Date.now() - (window.__nfOwnThrowAt||0) < 1500) return;
      var fromEl = document.querySelector('.seat[data-index="' + msg.fromSeat + '"] .portrait-wrap');
      var toEl = document.querySelector('.seat[data-index="' + msg.toSeat + '"] .portrait-wrap');
      if (!fromEl || !toEl) return;
      var fr0 = fromEl.getBoundingClientRect(), tr0 = toEl.getBoundingClientRect();
      if (!fr0.width || !tr0.width) return; /* never paint from 0,0 corner */
      var glyphs = { tomato: '\uD83C\uDF45', grenade: '\uD83D\uDCA3', mgun: '\uD83D\uDD2B', pistol: '\uD83D\uDD2B', sgun: '\uD83D\uDD2B', pie: '\uD83E\uDD67' };
      var el = document.createElement('div'); el.className = 'nf-thrown';
      el.textContent = (typeof msg.itemGlyph === 'string' && msg.itemGlyph) ? msg.itemGlyph
        : (glyphs[msg.item] || (isGift ? '\uD83C\uDF81' : '\uD83C\uDF45'));
      el.style.cssText = 'position:fixed;z-index:99990;font-size:44px;line-height:1;pointer-events:none;opacity:1;visibility:visible;left:' + (fr0.left + fr0.width / 2 - 22) + 'px;top:' + (fr0.top + fr0.height / 2 - 22) + 'px';
      document.body.appendChild(el);
      var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
      var dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      if (el.animate) {
        var an = el.animate([{ transform: 'translate(0,0) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(360deg)', opacity: 1 }], { duration: 750, easing: 'ease-out', fill: 'forwards' });
        var doneThrow = function () { el.remove(); if (!isGift) { toEl.classList.remove('splat-shake'); void toEl.offsetWidth; toEl.classList.add('splat-shake'); } };
        an.onfinish = doneThrow;
        setTimeout(function () { if (el.parentNode) doneThrow(); }, 1100);
      } else setTimeout(function () { el.remove(); }, 700);
    } catch (e) {}
  }

  function wireSocket() {
    socket.on('connect', function () {
      var reconnect = everConnected;
      everConnected = true;
      if (reconnect) lastSig = null; // force a repaint so the banner clears
      establish();
      if (micStream) setTimeout(voiceSyncTargets, 1000); // after resume lands
    });
    socket.on('disconnect', function (reason) {
      lastSig = null;
      joinInFlight = false; // reconnect re-establishes the seat claim
      closeAllVoicePeers(); // signaling gone; rebuilt on reconnect if mic live
      emitToClient({ type: 'disconnect', reason: String(reason || 'connection lost') });
    });
    socket.on('throwable', function (msg) { animateThrow(msg, false); });
    socket.on('gift', function (msg) { animateThrow(msg, true); });
    socket.on('emotion', function (msg) {
      try {
        if (!msg || msg.seat === joinedSeat) return; // own face already played locally
        var kind = msg.kind === 'wow' ? 'awe' : msg.kind;
        if (window.__pokerTest && typeof window.__pokerTest.playEmotion === 'function')
          window.__pokerTest.playEmotion(msg.seat, kind);
      } catch (e) {}
    });
    socket.on('voice:offer', onVoiceOffer);
    socket.on('voice:answer', onVoiceAnswer);
    socket.on('voice:candidate', onVoiceCandidate);
    socket.on('connect_error', function () {
      emitToClient({ type: 'disconnect', reason: 'cannot reach poker server' });
    });
    socket.on('spectating', function () {
      if (joinedSeat >= 0) return; // seated: a spectate ack changes nothing
      setJoined(-1); updateSitButton();
    });
    socket.on('joined', function (msg) { if(msg&&msg.role){myRole=msg.role; if(msg.username){try{localStorage.setItem('nikkiflixs_account',JSON.stringify({username:msg.username,role:msg.role}));}catch(e){}} applyCreatorFree(msg.role==='creator'); syncAdminButton();}
      if (!msg) return;
      everJoinedThisLoad = true;
      wantJoin = false;
      joinInFlight = false;
      if (msg.token) {
        token = msg.token;
        if(msg.table&&msg.table!==tableId){lsSet('nikkiflixs_poker_token_'+msg.table,token);lsDel(tokenKey);}else lsSet(tokenKey, token);
        if (msg.table && msg.table !== tableId) {
          // Server routed to a sibling copy (base full): remember it there too.
          lsSet('nikkiflixs_poker_token_' + msg.table, token);
        }
      }
      setJoined(intOr(msg.seat, -1));
      lastSig = null;
    });
    socket.on('resumeFailed', function () {
      // Stored seat is gone (swept). Drop the dead token; join if the player
      // asked to sit in, otherwise spectate.
      resumeTriedThisLoad = true;
      joinInFlight = false;
      token = null;
      lsDel(tokenKey);
      setJoined(-1);
      if (wantJoin) sendJoin(); // invite/SIT IN: fresh seat; spectate paint flows meanwhile
      else { publishLiveState(); sendSpectate(); }
    });
    socket.on('creatorReloaded', function (msg) {
      var o=document.getElementById('nfAdminReloadOut');
      if(o&&msg) o.textContent='Reloaded +'+fmtCoins(msg.added||8000000)+' gold coins. Your stack is now '+fmtCoins(msg.stack||0)+'.';
    });
    socket.on('room', onRoom);
    socket.on('error', function (err) {
      if (!err) return;
      // Stale-action rejections are noise (guarded in sendAction); the rest
      // go to the table so the player sees what happened.
      if (err.code === 'not-your-turn' || err.code === 'no-hand' || err.code === 'not-active') return;
      var joinFailed = joinedSeat < 0 && (wantJoin || joinInFlight);
      if (joinFailed) { // e.g. table-full: stay on spectate paint
        if (!(err && err.code === 'table-full')) wantJoin = false;
        joinInFlight = false;
        setJoined(-1);
      }
      emitToClient({ type: 'error', code: err.code || 'server-error', msg: err.msg || 'Server error' });
      if (joinFailed) { sendSpectate();
        // Table momentarily full mid-hand (no bot can yield without
        // corrupting the hand): queue the sit-in, retry until a seat
        // frees between hands / on a fold. Queue holds until seated.
        if (err && err.code === 'table-full' && wantJoin) {
          // No retry cap (Dec 21 multiplayer fix): a bot hand can run
          // minutes, and the old 20x2s cap stranded an invited friend
          // spectating. Keep queueing while the player still wants in;
          // joined / leaving the page ends it.
          setTimeout(function(){ if (wantJoin && joinedSeat < 0) sendJoin(); }, 2000);
        }
      }
    });
  }

  var adapter = {
    authenticated: true,
    subscribe: function (cb) { subscriber = cb; },
    // fresh-main attach: isJoined true -> requestResume, false ->
    // requestSpectate. Only a real seat reads joined; invite/token
    // intent is claimed inside requestSpectate/establish while the
    // spectate snapshot paints the same hand underneath.
    isJoined: function () { return joinedSeat >= 0; },
    requestSpectate: function () {
      if (joinedSeat >= 0) return; // already seated: snapshots keep flowing
      if (wantJoin) { establish(); return; } // claim seat; spectate rooms still paint
      if (token && !resumeTriedThisLoad) { establish(); return; } // reclaim seat first
      wantJoin = false;
      sendSpectate();
    },
    requestJoin: function (req) {
      // Exact chair tap: {seat} (null = any seat).
      if (req && Number.isInteger(req.seat) && req.seat >= 0 && req.seat < 8 && req.seat !== 5) {
        pendingSeat = req.seat;
      }
      if (joinedSeat >= 0) {
        maybeRebuy();
        return;
      }
      wantJoin = true;
      publishLiveState(); // exact chair tap; spectate paint flows until seated
      establish();
    },
    requestResume: function (req) {
      // fresh-main calls this three ways: on attach/reconnect (payload with
      // lastServerRevision), from its 45s watchdog (no payload), and from
      // the SIT IN button (no payload, mpMode). SIT IN intent is flagged by
      // the capture listener below, so a watchdog tick never seats a
      // spectator who didn't ask.
      if (req && Number.isInteger(req.seat) && req.seat >= 0 && req.seat < 8 && req.seat !== 5) {
        pendingSeat = req.seat;
      }
      if (joinedSeat >= 0) {
        if (heroBroke()) maybeRebuy();
        else if (socket && socket.connected) sendResume();
        return;
      }
      establish();
    },
    sendAction: function (choice) {
      if (!socket || !socket.connected) return;
      var mapped = mapChoiceToEmit(choice, lastRoom);
      if (!mapped) return; // not legal now: drop instead of erroring the table
      if (mapped.payload !== undefined) socket.emit(mapped.event, mapped.payload);
      else socket.emit(mapped.event);
    }
  };
  pure.adapter = adapter;
  pure.voiceState = function () {
    return {
      micLive: !!micStream,
      joinedSeat: joinedSeat,
      peers: Object.keys(voicePeers).map(function (seat) {
        var p = voicePeers[seat];
        return { seat: Number(seat), name: p.name, ice: p.pc.iceConnectionState,
                 signaling: p.pc.signalingState, hasAudio: !!p.audio };
      })
    };
  };

  // Table tap relay (emotions/gifts/throws) + the one SIT IN tap,
  // handled in capture phase before the locked table handler runs.
  document.addEventListener('click', function (e) {
    var t = e.target;
    try{
      // Locked emotion corner: relay so the whole table sees the face.
      var emoBtn = t && t.closest ? t.closest('[data-emotion]') : null;
      if (emoBtn && socket && socket.connected && joinedSeat >= 0) {
        var kind = emoBtn.getAttribute('data-emotion');
        socket.emit('emotion', { kind: kind === 'awe' ? 'wow' : kind });
      }
      // Locked gift/throw/flag picker item: remember glyph + picker title.
      var pick = t && t.closest ? t.closest('.gift-item') : null;
      if (pick) {
        var gEl = pick.querySelector('.g');
        var titleEl = document.getElementById('giftTitle');
        lastPick = { glyph: gEl ? gEl.textContent.trim() : '',
          title: titleEl ? titleEl.textContent : '', at: Date.now() };
        if (/flag/i.test(lastPick.title) && lastPick.glyph) {
          // Locked code charges + paints seat 0; relay only if it took.
          var glyph = lastPick.glyph;
          setTimeout(function () {
            try {
              var seat0 = document.querySelector('.seat[data-index="0"] .seat-flag');
              var took = seat0 && seat0.textContent === glyph;
              if (took && socket && socket.connected && joinedSeat >= 0)
                lsSet('nikkiflixs_flag_glyph', glyph);
                socket.emit('flag', { glyph: glyph });
            } catch (err2) {}
          }, 80);
        }
      }
      if(document.body.classList.contains('targeting')&&socket&&socket.connected&&joinedSeat>=0){
        var seatEl=t&&t.closest?t.closest('.seat'):null;
        if(seatEl){var toSeat=Number(seatEl.getAttribute('data-index'));
          if(toSeat>=0&&toSeat!==joinedSeat){
            e.stopPropagation(); e.preventDefault();
            window.__nfOwnThrowAt=Date.now();
            var toastEl=document.getElementById('toast');
            var toastText=toastEl?toastEl.textContent:'';
            var itemGlyph=(lastPick&&Date.now()-lastPick.at<30000&&lastPick.glyph)?lastPick.glyph:undefined;
            var isGift=/^Tap a player to send/.test(toastText);
            animateThrow({fromSeat:joinedSeat,toSeat:toSeat,itemGlyph:itemGlyph},isGift);
            if(isGift) socket.emit('gift',{toSeat:toSeat,itemGlyph:itemGlyph});
            else socket.emit('throwable',{toSeat:toSeat,itemGlyph:itemGlyph});
          }}
      }
    }catch(err){}
    var btn = t && t.closest ? t.closest('#sitIn') : null;
    // One tap, done. Not seated: claim the seat now, directly (never
    // chained behind any audio unlock). Seated broke: rebuy. Seated
    // with chips: button is hidden; autoSitIn already queued him.
    if (btn && joinedSeat < 0) { wantJoin = true; publishLiveState(); establish(); }
    else if (btn) maybeRebuy();
  }, true);

  // Fold-origin + seat-flag CSS (see ADAPTER_CSS). Injected once; locked
  // table files are not edited.
  try {
    var fixStyle = document.createElement('style');
    fixStyle.id = 'nfAdapterFixCss';
    fixStyle.textContent = ADAPTER_CSS;
    document.head.appendChild(fixStyle);
  } catch (e) {}

  publishLiveState();

  // Exact table identity on screen + keep the service worker current
  // from table pages too (only lobby/invite registered it before, so a
  // phone landing straight on a table could sit on an old SW/cache).
  try {
    var nfLabel = tableLabelFor(tableId);
    if (nfLabel) {
      var labelEl = document.getElementById('nf-table-label');
      if (labelEl) labelEl.textContent = nfLabel;
      var loadEl = document.getElementById('nf-loading-name');
      if (loadEl) loadEl.textContent = nfLabel;
      document.title = nfLabel + ' \u2014 Nikkiflixs';
    }
  } catch (e) {}
  try {
    if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
      navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(function (reg) {
        if (reg && reg.update) reg.update();
      }).catch(function () {});
    }
  } catch (e) {}

  // Attach IMMEDIATELY on script load — before/independent of socket.io.
  // attachLiveServer is what kills the local bot game (mpMode +
  // liveSoloKilled + clearTimers + resetVisuals); waiting for the
  // socket.io client to load first left a window where the locked
  // table's ~600ms local fast-forward hand dealt and painted. If
  // fresh-main is still parsing, poll tight (10ms) so attach lands
  // well before its direct-start/local-bots timers can deal. The
  // socket connects in parallel; establish() runs on connect.
  var attached = false;
  (function attach(tries) {
    if (attached) return;
    if (global.NikkiflixsPoker && typeof global.NikkiflixsPoker.attachLiveServer === 'function') {
      attached = global.NikkiflixsPoker.attachLiveServer(adapter) !== false;
      if (attached) { if (lastRoom) paintRoom(lastRoom); return; }
    }
    if ((tries || 0) < 1000) setTimeout(function () { attach((tries || 0) + 1); }, 10);
  })(0);

  function startSocket() {
    if (socket || typeof global.io !== 'function') return false;
    socket = global.io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000
    });
    wireSocket();
    return true;
  }

  if (!startSocket()) {
    // socket.io client tag missing/blocked: load it from the poker
    // server. Attach above already killed the local game; the gate
    // holds paint until the first snapshot either way.
    var s = document.createElement('script');
    s.src = SERVER_URL + '/socket.io/socket.io.js';
    s.onload = function () { startSocket(); };
    (document.head || document.documentElement).appendChild(s);
  }
})(typeof window !== 'undefined' ? window : this);
