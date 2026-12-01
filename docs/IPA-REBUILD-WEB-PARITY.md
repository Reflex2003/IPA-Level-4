# IPA Rebuild — Web Parity Note

**Date:** 2026-12-01 · **Scope:** design note only. No web code was changed for this note.
**Rule:** the laptop web app and the Android app must say the same things, offer
the same choices, and refuse the same things. Where they differ today, the web
side is listed below. Work is for Ian's laptop later — do not rebuild the web
app from this note alone; check each item against the live files first.

Android reference: branch `phase1-standalone` (commits 5592e84, b51a0cf,
be85202, a0fe322, 47abafa + UI-fit commit). Web files checked 2026-12-01:
`public/index.html`, `public/app.js`, `public/styles.css`,
`src/core/model-manager.js`, `src/core/device-permission-model.js`,
`src/services/network-manager.js`.

---

## 1. Simple English copy

Android now uses plain words everywhere (Home: "Your private assistant on
this phone"; Ask: "Local commands work offline…"; Settings, Models, Network,
Voice, Permissions screens all rewritten). The web app still uses technical
words in places. Fix the worst ones first — the 10 replacements are listed in
`docs/IPA-REBUILD-PHASE1.md` (e.g. "Per-task model routes" →
"Pick which model answers each kind of question"; "Discover provider models"
→ "Find models"). Apply the same replacements to every web heading, button
and empty-state, so a screen on the web reads the same as the same screen on
the phone. Keep the existing rule: never invent a feature in copy — if the
web cannot do it yet, say so in one plain sentence.

## 2. Model picker — Find → Pick → Test → Use

Android has one simple screen (`MainActivity.showModelPicker()`): sections
"On this phone" / "On the laptop" / "Online", buttons "Find models…", a
picked model, "Say hello" (test) and "Use this model". Discovery uses only
verified endpoints: Ollama `GET /api/tags`, OpenAI/Gemini/OpenRouter
`GET /models`. The web has the machinery but not the screen:
`src/core/model-manager.js` already has `route()`, `discover()`, `test()`,
`chat()` with per-task routes and `allowRemote` (cloud models refused unless
explicitly allowed), and `public/app.js` has `loadModels()` — but the web UI
exposes routes/discovery in technical terms, not as Find/Pick/Test/Use.

Web work:
- Add one "Choose a model" view mirroring the Android sections and flow,
  reusing `model-manager.js` (`discover`/`test`/`route`) — no new provider
  code, no new endpoints.
- Same honest line as Android, in the same place: "Models inside the Google
  AI Edge Gallery app can't be used here yet — use Ollama models instead."
  (Verified: Edge Gallery has no public API; do not promise it.)
- Same per-message cloud rule as Android: an online model is used only when
  Ian allows that message; otherwise the web says no permitted local model
  is available instead of quietly using the cloud.

## 3. Nyumbani theme

Android has 5 themes: Forest, Arctic, Graphite, AMOLED, **Nyumbani · Safari**
(palette: background rgb(46,26,14), surface rgb(92,52,26), accent gold
rgb(255,183,77), text cream rgb(255,244,220), muted tan rgb(232,196,150);
background = a Kenya flag that waves, then fades into a sunset savannah with
acacia tree and giraffe — drawn in `NyumbaniBackgroundView`).

The web has only 4 themes: `applyTheme()` in `public/app.js` (~line 1311)
and the `#theme-select` in `public/index.html` list forest/arctic/graphite/
amoled, with matching `body.theme-*` variables in `public/styles.css`.

Web work:
- Add `nyumbani` to the theme select and to `applyTheme()`'s supported set.
- Add `body.theme-nyumbani` CSS variables with the Android palette above.
- Recreate the scene in CSS/SVG (no image needed): waving flag stripes
  (CSS animation) that fade out after a few seconds, revealing a sunset
  gradient + acacia/giraffe silhouette. Re-selecting Nyumbani restarts the
  wave and fade, as on Android.
- When Nyumbani is on, nav, buttons and cards must pick up the safari
  colours automatically through the theme variables — no per-page recolouring.

## 4. Connect devices + permission levels

Android has a "Connect devices" screen (Network) with three separate opt-ins,
all off by default, each revocable: (1) laptop internet via Tailscale exit
node, (2) workspace link phone↔laptop with saved address + "Check the laptop
link", (3) device abilities; plus a "Device abilities" (Permissions) screen
with the two locks — Android permission AND IPA level (view-only →
interactive → apps → files → device-management → maximum-authorized, with a
timestamped audit of the last 10 changes and a "Stop all access" revoke).
Fallback order everywhere: this phone → home network → Tailscale → offline.
The laptop already has the matching pieces — `src/core/device-permission-model.js`
(the same 6 levels) and `src/services/network-manager.js` (Tailscale status,
exit node; now prefers local first) — and a Devices view in the web app.

Web work:
- Check the web Devices/Settings views against the Android Network and
  Permissions screens and add whatever of the three opt-ins is missing, with
  the same plain wording and the same "nothing switches on by itself" rule.
- Show the same fallback order and the same IPA level + audit + revoke.
- Never ask for location, contacts, messages or call history on the web
  either — same as Android.

## 5. Voice — what is actually missing

Correction to an earlier note: **the web does have voice.** `public/app.js`
`createVoiceControls()` (~line 1161) has Voice input and Continuous voice
via the browser SpeechRecognition API (`en-KE`, interim results), spoken
replies via `speechSynthesis` during continuous voice, and a "Speak a sample"
avatar button. What the web does NOT have, compared with Android:
- No Voice settings screen (Android: Settings → Voice settings, with voice
  input / continuous voice / spoken replies / mic + IPA-level status / Test
  speaker / wake-word status). Add the same screen on the web.
- No two-lock display: web voice does not show the Android mic permission
  AND IPA-level check together. Show both, in plain words.
- The Settings page copy says "Voice input … PENDING" while voice controls
  exist in chat — reconcile that copy with reality.
- No wake word on either side (Android Phase 4 verdict: not ready; needs an
  on-device spotter, a free personal account, and a battery/false-alarm test
  on the TECNO first). Do not claim a wake word on the web.
- Honest difference to keep: browser speech recognition usually needs the
  internet; Android offline dictation depends on the phone's installed
  speech service. Say which one applies, on the screen where voice is used.

## 6. UI fit — web is ahead here

The web already has responsive CSS (`public/styles.css` media queries at
1120px, 860px and 600px: sidebar becomes a top bar, grids collapse to 1–2
columns, hero avatar shrinks). The Android fit work in this phase
(`screenWidthDp()` / `isNarrowScreen()` < 400dp, nav labels that ellipsize,
buttons with no forced 88dp minimum width, paired buttons that stack on
narrow screens, Ask input that scrolls into view above the keyboard, card
text with high-quality break strategy) has no web equivalent to copy — but
any new web screen from sections 2–5 must follow the existing breakpoints
instead of adding fixed pixel widths.

## 7. What this note does NOT change

- No web code, no API, no provider, no permission model changes.
- No push to GitHub (Android branch is still unpushed; see the parent report).
- No compile/APK on this VM — laptop build is still `npm run android:build`,
  then install on the TECNO (`npm run android:install:spark`) and on the
  A03 Core, and test on both phones (see section 8 of the parent report).
