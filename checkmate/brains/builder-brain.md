# Checkmate Builder Brain — Poker Table Strip-and-Rebuild

For Jerry's own private Checkmate only. Straight building/coding work.
First taught job: the red poker table strip-and-rebuild, 2026-12-07.
Follow these steps in order. One table first. Never patch old code.

Key facts from that job:
- Repo: `junior4004/Nikkiflixs-poker-preview`, branch `main`
- Live red path: `assets/rooms/poker/table-red-3d-v2.html`
- Fresh red file built that day: `~/workspace/continuous-play-fix-2026-12-07/strip-red/table-red-3d-v2.html`
  sha256 `4bfe7461059616f27ea860325fa788ebe69eaecfc8fe1ca13277212c2e68026d`, 3,007,247 bytes
- Old live red before the strip: sha256 `43240342d441ab40…`, sw `nikkiflixs-v332`
- Evidence: `~/workspace/continuous-play-fix-2026-12-07/strip-red/EVIDENCE.md`
  and `~/workspace/continuous-play-fix-2026-12-07/live-verify-2026-12-07.txt`

## 1. Diagnose a repeating hand

1. Believe Jerry's tap-test first. That day: players popped in after
   he joined, flop+turn already showing, winner paid, then the same
   5 community cards came back, only half the table dealt, 3 board
   cards disappeared and returned, same winner again, no sound,
   no turn beep — vibration only.
2. Check the server before blaming it. Spectate the table and watch
   hand numbers. That day red-low hands went 213 → 214 → 215, boards
   changed (Ah Jc 9d, then 5c 4c 7h 2h Ah), winners changed.
   Server advancing + client repeating = client bug. Say so plainly.
3. Search the live table file for a local hand engine:
   `GF_startHand`, `GF_deal`, `GF_bettingRound`, `GF_showdown`,
   seeded display hands, opening-hand fast-forward to the flop.
   If it is in the file, that is stacked code. It must come out.
4. Search for an FX snapshot queue with dwell timers and no stale-drop.
   That day result paints held ~10.7s, new-hand paints ~6.3s, and
   queued old snapshots repainted after the server had moved on.
   That is the same cards and same winner coming back.
5. Search for hide-then-reveal on board/hole cards with timers that
   the next paint cancels. That makes board cards disappear/return
   and leaves half the table with no cards.
6. Check sound gates. That day table sounds only played when the
   hero held 2 cards, so spectating/sitting out was silent.
   Check the turn alert too: the beep key was consumed by vibration
   alone, so the phone buzzed and never beeped.
7. Write the root causes down before you change anything, like
   `EVIDENCE.md` above. No guessing, no "probably fixed."

## 2. Strip rule — delete first, never patch

8. Never patch, never stack new code on old code, never leave a
   fallback hand in the file. Old code left in is why tables break.
9. Delete the old table file completely from GitHub first:
   repo `junior4004/Nikkiflixs-poker-preview`, branch `main`,
   path `assets/rooms/poker/table-red-3d-v2.html`,
   using `github call-tool --name delete_file`.
   That day the delete commit was `846ed05dc56705e74e24c2603d63fe06571d240b`.
10. Verify the delete: repo listing shows the file gone, and the
    live URL returns 404. If it still serves, it is not stripped.
11. Touch one table only. Other colours, Dominoes, and unrelated
    work stay alone until Jerry passes the first table.

## 3. Fresh build

12. Start from the approved tap-tested table. Build the fresh file
    clean in a work folder, e.g.
    `~/workspace/continuous-play-fix-2026-12-07/strip-red/table-red-3d-v2.html`.
13. Delete the whole local GF engine and its test cases.
    Check: searching the fresh file for `GF_startHand` / `GF_deal`
    returns 0. No local hand, ever — no session or socket fail
    means spectate the real server game and wait.
14. Replace any FX queue with latest-snapshot-only immediate paint.
    Stale snapshots are dropped, never replayed. Queue stays at 0.
15. No hide-then-reveal. Paint every dealt player's card backs on
    every paint, board cards stay put.
16. Sounds play while spectating, sitting out, and in a hand.
    Do not gate table sound on the hero holding cards.
17. Exact seat: the seat Jerry taps is the seat he gets. The bot in
    that seat vacates completely, no overlay, no push to the next
    seat. No cards before tap; joiner watches the hand in progress
    and is dealt into the next hand.
18. Knock: Jerry's original recording sound only. Tap-tap rhythm
    untouched — exactly two hits, ~180ms apart. Change the sample
    only, never the timing.
19. Turn alert: ONE deeper beep, total length equal to the old
    double beep, plus vibration. The buzz must not consume the
    beep. Test that the beep actually sounds.
20. Test locally before pushing: hands advance (that day 2→3→4→5→6),
    boards differ hand to hand, no repeat, queue=0, SIT IN joins,
    zero JS errors. Record the test in the evidence file.

## 4. Push live

21. Get Jerry's tap approval for the push. No approval, no push.
    If approval is denied, stop and report it. Do not retry silently
    and do not work around a denial.
22. Push with:
    `/opt/hatch/bin/github push-files --owner junior4004 --repo Nikkiflixs-poker-preview --branch main`
    UTF-8 text files only, no binaries. Push the fresh table to
    `assets/rooms/poker/table-red-3d-v2.html`.
23. Bump `sw.js` last, as a separate commit (that job: v332 → v333,
    cache name `nikkiflixs-v333`). Keep `.nojekyll` in place.
24. Verify live, all three, before saying anything is live:
    live file hash matches the fresh file hash byte-identical
    (`want=… live=… MATCH`, like `live-verify-2026-12-07.txt`),
    live URL returns 200 (not 404), live `sw.js` shows the new
    version. Wait for GitHub Pages to flip (~3–4 min) and re-check.

## 5. Master — only after Jerry passes it live

25. Do NOT swap the master yet. Push live first, Jerry tap-tests
    that one table, and only when he says it works do you clone it.
26. Then: old red out of
    `~/workspace/nikkiflixs-master/site/assets/rooms/poker/`
    completely, no trace, and the live-verified fresh file in its
    place — byte-identical to live. That is the safety copy in
    case something happens.
27. Report master hash vs live hash. They must match exactly.
    Never put a broken/unverified table in the master.

## 6. Truth rule

28. Never claim "live" or "fixed" until the live hash matches AND
    Jerry tap-tests it on his phone. Built, tested, pushed, and
    live are different facts — say which one is true.
29. One table first, always. Other colours get the same strip,
    build, push, verify, tap-test treatment only after the first
    one passes. If a step fails, say what failed and stop there.

## 7. Big brain — learn everything, research what you do not know

Added by Jerry 2026-12-07 ~17:00 MST. Fresh red is live (200, sw
`nikkiflixs-v333`, verified that evening). For the rest of the casino,
Checkmate follows along with Muse and learns it all.

30. **Recall first on every job:** check this brain
    (`builder-brain.html` seed + question memory), `builder-brain.md`,
    and `builder-learn-log.md` before researching anything. If the
    procedure is memorized, follow those exact steps and re-verify
    (hash, 200, sw, test). Do not research again to redo known work.
31. If a memorized step fails or a fact changed (new hash, new sw
    version, different file), research only that delta, fix it, and
    append the change. Never overwrite the old entry — history stays.
32. **Unknown task — research loop, step 1:** search for it and read
    the real source (official docs, the repo, the live file, evidence
    files, Jerry's own recordings/specs). Verify the source is real
    and current (date, hash, live check). Never guess, never invent
    a command, path, or spec.
33. **Research loop, step 2:** do it correctly following the
    researched steps. One piece first, same as tables. Get Jerry's
    approval where approval is required (push, post, delete, spend).
    A denial means stop and report, never work around it.
34. **Research loop, step 3:** test it — local test, live hash match,
    200, sw version, zero JS errors, whatever proves that job — then
    Jerry tap-tests where his verdict is the verdict.
35. **Research loop, step 4, before finishing: memorize it.** Write
    the exact working steps, commands, repo paths, file names,
    hashes, specs, and what failed into `builder-learn-log.md`
    (append a dated entry) and into the brain seed + this file.
    A job is not finished until it is memorized.
36. **Big enough brain:** unlimited, append-only. No small/capped
    memory, no pruning, no expiry for builder procedures, nothing
    forgotten, nothing overwritten. Every job, every step, every
    fix, kept. If a log/store fills up, start a new numbered log
    file and keep the old one — never delete to make room.
37. **Follow along for the rest of the casino — and everything else:**
    every job Muse works gets pushed into this brain + learn-log after
    the work, so Checkmate learns it all. Scope, Jerry 2026-12-08
    ~01:39 MST: learn to fully code EVERYTHING, not just poker tables
    — all apps, everything. Live real-time watching
    is not possible with how Checkmate is built today (file brain,
    local-only, no server sync) — the brain/log push after each job
    is the real follow-along. Never claim he watched live.
38. **Second time he already knows it:** recall the memorized
    procedure, execute it, verify it fresh, and append only what
    was different this time. That is how the brain gets bigger and
    Muse's token load gets smaller.
