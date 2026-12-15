/* Nikkiflixs Red Table 1 — minimum real shared-table adapter (2026-12-14).
 *
 * Bridges the locked Red Table 1 client contract
 *   window.NikkiflixsPoker.attachLiveServer(adapter)
 * to the Socket.IO poker server (protocol v1) at
 *   https://nikkiflixs-poker-server.onrender.com
 * table red-low-001 (blinds 1/2, buy-in 1000 = effective max, Promise seat 5
 * reserved server-side).
 *
 * Flow: an invite arrival (?invite=1 — the invite page forces sign-in
 * first, then lands here) seats straight away and never paints spectate;
 * a stored token resumes its seat the same way. Any other arrival
 * spectates first — a signed-in account by itself is not intent to sit at
 * this table — and SIT IN (or tapping an open chair) joins the exact
 * requested seat. Token persists per table in localStorage so a reload /
 * reconnect resumes the same seat. No table code is changed — this file is
 * loaded by two added <script> tags only.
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
 * The pure mapping functions (mapRoomToSnapshot / mapChoiceToEmit /
 * cardToPair) are exported for Node tests; browser init only runs when a
 * real window/document exists.
 */
(function (global) {
  'use strict';

  var SERVER_URL = 'https://nikkiflixs-poker-server.onrender.com';
  var DEFAULT_TABLE = 'red-low-001';
  var BUY_IN = 1000; // red-low max is 200, effective max 1000 (clone standard)
  var SMALL_BLIND = 1, BIG_BLIND = 2; // Red Table 1 blinds, painted as passed
  var PROMISE_SEAT = 5, PROMISE_NAME = 'Promise';
  var HUMAN_TURN_SECONDS = 30; // live server pace humanTurnMs=30000 (health 2026-12-14)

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
   *          tableId:string } — red-low (or no tableId: this adapter's
   *          table) paints blinds 1/2 + buy-in 1000 as passed.
   * Returns the snapshot fresh-main.js restoreAuthoritativeSnapshot expects,
   * or null when the room cannot paint (fewer than 2 players). */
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
      return p;
    });

    var bets = [];
    for (var i = 0; i < 8; i++) bets.push(0);
    room.seats.forEach(function (s) {
      if (s && !s.empty && s.seat >= 0 && s.seat < 8) bets[s.seat] = Math.max(0, intOr(s.bet, 0));
    });

    // 'reveal' is the live server's result-hold state: paint it as hand over
    // so the client's lastResult sequence runs.
    var handRunning = room.state !== 'waiting' && room.state !== 'reveal' && room.state !== undefined;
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

    var isRedLow = !opts.tableId || /^red-low(-\d{3})?$/.test(String(opts.tableId));
    var smallBlind = isRedLow ? SMALL_BLIND : Math.max(1, intOr(room.smallBlind, 1));
    var bigBlind = isRedLow ? BIG_BLIND : Math.max(2, intOr(room.bigBlind, 2));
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
      buyIn: isRedLow ? BUY_IN : Math.max(0, intOr(room.buyIn, 0)),
      minimumBuyin: isRedLow ? 1 : Math.max(0, intOr(room.minBuyIn, 1)),
      activeTurn: activeTurn,
      lastResult: mapLastResult(room.lastResult, room.seats)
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
    SERVER_URL: SERVER_URL,
    DEFAULT_TABLE: DEFAULT_TABLE,
    BUY_IN: BUY_IN,
    SMALL_BLIND: SMALL_BLIND,
    BIG_BLIND: BIG_BLIND,
    PROMISE_SEAT: PROMISE_SEAT,
    PROMISE_NAME: PROMISE_NAME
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

  // ?table=red-low-001 honoured exactly; red / red-1 / red-low -> base copy.
  function resolveTableId() {
    var t = (queryParam('table') || '').trim().toLowerCase();
    if (/^[a-z]+-(low|mid|high)-\d{3}$/.test(t)) return t;
    if (/^[a-z]+-(low|mid|high)$/.test(t)) return t + '-001';
    return DEFAULT_TABLE;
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
    var raw = lsGet('nikkiflixs_avatar') || lsGet('nikkiflixs_avatar_key') || lsGet('nf_avatar');
    if (raw && /^avatar-\d{1,2}$/.test(raw.trim())) return raw.trim();
    return undefined; // client paints hero avatar-03 / hash-by-name for others
  }

  var tableId = resolveTableId();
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
  function showReload(){ if(myRole!=='creator'||document.getElementById('nfCreatorReload')) return; var b=document.createElement('button'); b.id='nfCreatorReload'; b.type='button'; b.textContent='RELOAD +8,000,000'; b.style.cssText='position:fixed;left:10px;bottom:10px;z-index:9999;background:#ffd968;color:#111;border:2px solid #111;border-radius:999px;padding:10px 14px;font-weight:800;font-size:14px'; b.onclick=function(){ if(socket&&socket.connected) socket.emit('creatorReload',{accountToken:accountToken()}); }; document.body.appendChild(b); }
  // Invite arrival seats without a spectate paint; signed-in alone does
  // not (shouldAutoJoin). SIT IN / chair tap set this later otherwise.
  var wantJoin = shouldAutoJoin({ invite: inviteIntent, signedIn: !!signedInName(), hasToken: !!token });
  var joinInFlight = false;   // one join/resume-for-seat on the wire at a time
  // While a seat is being claimed (invite, token resume, SIT IN, chair
  // tap) spectate snapshots are held back so the table never paints the
  // spectate view first / flips hero perspective. Released on joined,
  // on join error, or by the hold timer if the server never answers.
  var holdSpectatePaint = wantJoin || !!token;
  var holdTimer = null;
  var lastRoom = null;
  var lastSig = null;         // dedupe identical snapshots
  var turnKey = null, turnStartedAt = null;
  var everConnected = false;
  // Voice (talk button): one RTCPeerConnection per other seat.
  var micStream = null;       // local stream while TALK is on
  var voicePeers = {};        // seat -> {pc, audio, name, makingOffer, retries, pendingCandidates}
  var voiceClosingAll = false;

  function emitToClient(msg) { if (subscriber) { try { subscriber(msg); } catch (e) {} } }

  // fresh-main reads __NIKKIFLIXS_LIVE__.joined in nfIsJoined(): while a
  // seat claim is pending it must read joined, or a spectate snapshot
  // paints the spectate view over the claim. seat stays -1 until real.
  function publishLiveState() {
    try {
      global.__NIKKIFLIXS_LIVE__ = global.__NIKKIFLIXS_LIVE__ || {};
      global.__NIKKIFLIXS_LIVE__.joined = joinedSeat >= 0 || wantJoin || holdSpectatePaint;
      global.__NIKKIFLIXS_LIVE__.seat = joinedSeat;
      global.__NIKKIFLIXS_LIVE__.table = tableId;
      global.__NIKKIFLIXS_LIVE__.invite = inviteIntent;
      global.__NIKKIFLIXS_LIVE__.pendingJoin = joinedSeat < 0 && (wantJoin || holdSpectatePaint);
    } catch (e) {}
  }
  function setJoined(seat) {
    if (seat !== joinedSeat) closeAllVoicePeers();
    joinedSeat = seat;
    if (seat >= 0) releaseSpectateHold();
    publishLiveState();
  }
  function releaseSpectateHold() {
    holdSpectatePaint = false;
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
  }
  function armSpectateHold() {
    holdSpectatePaint = true;
    publishLiveState();
    if (holdTimer) return;
    holdTimer = setTimeout(function () {
      holdTimer = null;
      if (joinedSeat >= 0) return;
      // Server never seated us: stop holding a blank table. Paint the
      // spectate view (SIT IN / chair tap still work; wantJoin intent
      // is kept so a reconnect still claims the seat).
      releaseSpectateHold();
      publishLiveState();
      if (lastRoom) paintRoom(lastRoom);
      else sendSpectate();
    }, 12000);
  }

  // SIT IN / SIT BACK IN overlay: locked table hides its #sitIn once
  // seated, so a hero seated mid-hand (sitting out, waiting next hand)
  // or spectating had no visible way in. Adapter owns this button;
  // master untouched. Visible whenever spectating or hero sitting out.
  var sitBtn=null, sitConfirmedHand=-1;
  function updateSitButton(){
    try{
      var hero=null;
      if(lastRoom&&joinedSeat>=0) hero=(lastRoom.seats||[]).filter(function(x){return x&&x.seat===joinedSeat})[0];
      var sitting=!!(hero&&hero.sittingOut);
      var show=(joinedSeat<0&&!holdSpectatePaint)||sitting;
      if(!show){ if(sitBtn) sitBtn.style.display='none'; return; }
      if(!sitBtn){
        sitBtn=document.createElement('button'); sitBtn.id='nfSitBackIn'; sitBtn.type='button';
        sitBtn.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:9999;background:#ffd968;color:#111;border:2px solid #111;border-radius:999px;padding:14px 26px;font-weight:900;font-size:18px;box-shadow:0 4px 18px #000c';
        sitBtn.onclick=function(){
          if(joinedSeat<0){ wantJoin=true; armSpectateHold(); establish(); }
          else {
            sitConfirmedHand=lastRoom?lastRoom.hand:-1;
            if(heroStack()===0&&socket&&socket.connected) socket.emit('rebuy');
            else if(socket&&socket.connected) sendResume();
          }
          updateSitButton();
        };
        document.body.appendChild(sitBtn);
      }
      sitBtn.style.display='block';
      sitBtn.textContent = joinedSeat<0 ? 'SIT IN' : (sitConfirmedHand===(lastRoom?lastRoom.hand:-2) ? 'YOU ARE IN — NEXT HAND' : 'SIT BACK IN');
    }catch(e){}
  }

  function heroStack() {
    if (!lastRoom || joinedSeat < 0) return null;
    var s = (lastRoom.seats || []).filter(function (x) { return x && x.seat === joinedSeat; })[0];
    return s ? intOr(s.stack, 0) : null;
  }

  function sendSpectate() {
    if (!socket || !socket.connected) return;
    socket.emit('spectate', { v: 1, table: tableId, token: token || undefined });
  }
  function sendJoin() {
    if (!socket || !socket.connected || joinInFlight) return;
    joinInFlight = true;
    armSpectateHold();
    var msg = { v: 1, table: tableId, name: resolveName(), buyIn: BUY_IN, token: token || undefined, accountToken: accountToken() };
    if (pendingSeat !== null) msg.seat = pendingSeat; // exact chair, never 5
    var av = resolveAvatarKey();
    if (av) msg.avatarKey = av;
    socket.emit('join', msg);
  }
  function sendResume() {
    if (!socket || !socket.connected) return;
    if (joinedSeat < 0) { // claiming a held seat: no spectate paint first
      if (joinInFlight) return;
      joinInFlight = true;
      armSpectateHold();
    }
    socket.emit('resume', { v: 1, table: tableId, token: token, accountToken: accountToken() });
  }

  // What to (re)establish on the wire right now.
  function establish() {
    if (!socket || !socket.connected) return;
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
    lastRoom = room;
    // Track when hero's turn began so the client clock matches the server's.
    var actingSeat = -1;
    (room.seats || []).forEach(function (s) { if (s && s.acting) actingSeat = s.seat; });
    var key = room.hand + ':' + (room.board || []).length + ':' + actingSeat + ':' + room.currentBet;
    if (key !== turnKey) { turnKey = key; turnStartedAt = Date.now(); }

    if (intOr(room.yourSeat, -1) >= 0) { joinInFlight = false; setJoined(room.yourSeat); }
    else if (!wantJoin && !holdSpectatePaint) setJoined(-1);
    else publishLiveState();

    // Seat claim pending and this room still has us unseated: hold the
    // spectate paint. First paint must be the hero seated view.
    if (holdSpectatePaint && joinedSeat < 0 && intOr(room.yourSeat, -1) < 0) {
      armSpectateHold();
      return;
    }
    paintRoom(room);
    updateSitButton();
  }

  function paintRoom(room) {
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
    emitToClient({ type: 'snapshot', snapshot: snap });
    voiceSyncTargets(); // a human may have just sat down while our mic is live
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
    socket.on('voice:offer', onVoiceOffer);
    socket.on('voice:answer', onVoiceAnswer);
    socket.on('voice:candidate', onVoiceCandidate);
    socket.on('connect_error', function () {
      emitToClient({ type: 'disconnect', reason: 'cannot reach poker server' });
    });
    socket.on('spectating', function () {
      if (wantJoin || holdSpectatePaint) return; // seat claim owns the paint
      setJoined(-1); updateSitButton();
    });
    socket.on('joined', function (msg) { if(msg&&msg.role){myRole=msg.role; if(msg.username){try{localStorage.setItem('nikkiflixs_account',JSON.stringify({username:msg.username,role:msg.role}));}catch(e){}} showReload();}
      if (!msg) return;
      everJoinedThisLoad = true;
      wantJoin = false;
      joinInFlight = false;
      if (msg.token) {
        token = msg.token;
        lsSet(tokenKey, token);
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
      if (wantJoin) sendJoin(); // invite/SIT IN: fresh seat, still no spectate paint
      else { releaseSpectateHold(); publishLiveState(); sendSpectate(); }
    });
    socket.on('room', onRoom);
    socket.on('error', function (err) {
      if (!err) return;
      // Stale-action rejections are noise (guarded in sendAction); the rest
      // go to the table so the player sees what happened.
      if (err.code === 'not-your-turn' || err.code === 'no-hand' || err.code === 'not-active') return;
      var joinFailed = joinedSeat < 0 && (wantJoin || joinInFlight);
      if (joinFailed) { // e.g. table-full: fall back to spectate paint
        wantJoin = false;
        joinInFlight = false;
        releaseSpectateHold();
        setJoined(-1);
      }
      emitToClient({ type: 'error', code: err.code || 'server-error', msg: err.msg || 'Server error' });
      if (joinFailed) sendSpectate();
    });
  }

  var adapter = {
    authenticated: true,
    subscribe: function (cb) { subscriber = cb; },
    // fresh-main attach: isJoined true -> requestResume (seat claim),
    // false -> requestSpectate. Invite/token/SIT IN intent must read
    // joined here or attach spectates first.
    isJoined: function () { return joinedSeat >= 0 || !!token || wantJoin || holdSpectatePaint; },
    requestSpectate: function () {
      if (joinedSeat >= 0) return; // already seated: snapshots keep flowing
      if (wantJoin || holdSpectatePaint) { establish(); return; } // seat claim owns arrival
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
        if (heroStack() === 0 && socket && socket.connected) socket.emit('rebuy');
        return;
      }
      wantJoin = true;
      armSpectateHold(); // exact chair tap: no spectate repaint while claiming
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
        if (heroStack() === 0 && socket && socket.connected) socket.emit('rebuy');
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

  // SIT IN button: fresh-main's mpMode handler calls requestResume(), which
  // is indistinguishable from a watchdog resume. Flag the intent in the
  // capture phase, before the table's own handler runs.
  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = t && t.closest ? t.closest('#sitIn') : null;
    if (btn && joinedSeat < 0) { wantJoin = true; armSpectateHold(); }
  }, true);

  publishLiveState(); // invite/token claim visible before fresh-main attaches

  function start() {
    if (typeof global.io !== 'function') return false;
    socket = global.io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000
    });
    wireSocket();
    var tries = 0;
    (function attach() {
      if (global.NikkiflixsPoker && typeof global.NikkiflixsPoker.attachLiveServer === 'function') {
        global.NikkiflixsPoker.attachLiveServer(adapter);
        return;
      }
      if (++tries < 100) setTimeout(attach, 100); // fresh-main may still be parsing
    })();
    return true;
  }

  if (!start()) {
    // socket.io client tag missing/blocked: load it from the poker server.
    var s = document.createElement('script');
    s.src = SERVER_URL + '/socket.io/socket.io.js';
    s.onload = function () { start(); };
    document.head.appendChild(s);
  }
})(typeof window !== 'undefined' ? window : this);
