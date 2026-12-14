# YouTube Checkmate — PIPELINE (what actually runs on the server)

How a topic becomes a finished Nikkiflixs film without Muse tokens.
$0 / free-tier first at every step. Honest split: **ENGINE** steps
need the AI brain Jerry's key pays for (legitimate free tier first —
Gemini route Jerry already picked); **CODE** steps are plain
programs that cost nothing and must never fail silently.

## File layout (one folder per film, no duplicates, no old versions)

```
films/
  <slug>/                     e.g. eppolito-mafia-cop/
    dossier.md                research + claim grades + source log
    script.md                 scenes, each with its visual marked
    assets/
      footage/                real clips, named sceneNN-<what>.mp4
      photos/                 real photos, named sceneNN-<who>.jpg
      audio/                  911/dispatch, interviews
      narration/              Gabby chunks sceneNN.wav + host clips
    captions.srt              script-exact
    thumbnail.jpg             custom, 1280x720
    listing.md                title / description / tags / chapters
    render/
      <slug>-UNCUT-master.mp4     -> theater + Master Backup
      <slug>-youtube.mp4          -> edited cut, own folder
    gates.json                gate results, all must pass
    SOURCE-LOG.md             every asset: origin + license basis
```

Masters also copy to the theater masters store (Drive folder
"THEATER MASTERS — DO NOT DELETE") and the ready-to-upload folder
only AFTER the uncut master is in the theater. Intro sting is
referenced, never copied-and-edited:
`jerry-tuter-full-intro-final.mp4` (28s, opens every video unchanged).

## Stages

| # | Stage | Who | Output | Gate |
|---|-------|-----|--------|------|
| 0 | Dedup check vs channel/theater/folders | CODE+ENGINE | go / already-done | duplicate = stop |
| 1 | Research dossier, claim grades, footage hunt list | ENGINE | dossier.md | 2+ sources/claim |
| 2 | Script in scenes w/ visuals marked | ENGINE | script.md | zero visual-less scenes |
| 3 | Asset gather (legal sources only) + source log | ENGINE+Jerry | assets/ | every asset logged |
| 4 | Narration (Gabby TTS / host) | ENGINE/service | narration/ | listen-check, same voice |
| 5 | Assembly (ffmpeg) uncut + edited renders | CODE | render/ | decode 0 errors |
| 6 | Captions SRT from script + sync audit | CODE+ENGINE | captions.srt | script-exact, full range |
| 7 | Thumbnail + listing (title/desc/tags/chapters) | ENGINE+CODE | thumbnail.jpg, listing.md | own image, topic clear |
| 8 | Full watch + full listen; Jerry phone verdict | Jerry | gates.json | all gates pass |
| 9 | Theater first, then YouTube upload | CODE+Jerry tap | live links | verify live maxres/captions |
| 10 | Comments watch + reply drafts | ENGINE | drafts to Jerry | verbatim approval (Hammock excepted) |

## Assembly (stage 5) — the ffmpeg recipe

Server-side ffmpeg (browser wasm can't carry 11–30 min films).
Normalize every asset to 1280×720, 24fps, yuv420p first, then concat:

```bash
# normalize a clip (letterbox, never stretch faces)
ffmpeg -i in.mp4 -vf "scale=1280:720:force_original_aspect_ratio=decrease,\
pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=24,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 -c:a aac -ar 48000 norm.mp4

# still photo scene (only where law allows) with slow zoom, narration audio
ffmpeg -loop 1 -i photo.jpg -i sceneNN.wav -vf "scale=2560:1440,\
zoompan=z='min(zoom+0.0008,1.15)':d=1:s=1280x720,fps=24,format=yuv420p" \
  -shortest -c:v libx264 -crf 18 -c:a aac sceneNN.mp4

# loudness: denoise + loudnorm to -14 LUFS on the narration bus
ffmpeg -i narration.wav -af "afftdn,loudnorm=I=-14:TP=-1.5:LRA=11" norm.wav

# concat scenes (intro sting first, unchanged) + faststart
ffmpeg -f concat -safe 0 -i scenes.txt -c copy -movflags +faststart master.mp4

# edited cut blurs: boxblur region / whole-screen for execution law
ffmpeg -i master.mp4 -vf "boxblur=20:5" -c:a copy blurred.mp4   # whole screen
# execution segment: also -af volume=0 for that range, narrator over
```

Real clips keep their own full audio (never narrated over); narration
scenes carry Gabby/host audio only. Blur decisions come from
dossier flags (living minor / dead body / execution), applied in the
edited render; the uncut master keeps only the living-minor blur.

## Captions (stage 6)
SRT generated from script.md scene timings measured off the actual
narration chunks (ffprobe durations), never guessed. Sync audit:
first/middle/last cue checked against audio; drift = regenerate.

## Upload (stage 9) — two honest routes
1. **Jerry taps (default, $0):** Checkmate prepares the ready folder
   (video, thumbnail, listing.md copy/paste blocks, captions.srt).
   Jerry uploads in YouTube Studio app: Create → Upload → pick file →
   paste title/description → custom thumbnail → audience "not made
   for kids" → captions file → chapters in description → publish.
   Checkmate then verifies live (plays, maxres thumbnail, captions).
2. **API (later, needs Jerry's Google OAuth consent once):** YouTube
   Data API v3 `videos.insert` + `thumbnails.set` + `captions.insert`
   under Jerry's own account. Free quota covers a few uploads/day.
   No credentials in code/chat — OAuth token lives in server settings
   Jerry controls. Until Jerry does that consent tap, route 1 only.
   Never upload unchecked either way; Jerry's verdict gates both.

## Engine vs code — the honest split
- **Needs the engine (Jerry's key, free tier first):** research,
  claim grading, script, footage judgment, thumbnail/listing copy,
  comment drafts, Spanish translation. This is where film quality
  lives; a weak engine = weak film.
- **Plain code ($0 forever):** dedup list check, file layout,
  ffmpeg assembly/blurs/loudnorm, captions timing, gate checks
  (decode, durations, zero-text-only audit from scene marks),
  upload prep, live verification.
- **Needs a service decision from Jerry:** Gabby TTS voice source and
  narrator-host generation (HeyGen was the pick; free plan can't do
  1–2 min host clips — no $0 believable host for monetized YouTube,
  prices dated 2026-12-01, recheck). Until decided, narration stage
  fails honestly instead of faking a voice.

## Failure behavior
Any missing input (no engine key, no footage, no narration, failed
gate) stops the pipeline at that stage with a plain-language reason
in gates.json and a message to Jerry. No placeholder film, no fake
"finished" render, no silent skip. Resume from the failed stage —
finished stages are never redone (token/money saving).
