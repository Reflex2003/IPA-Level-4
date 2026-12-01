# IPA rebuild — Batch 2 (items 9–17)

Implemented 2026-12-01, on top of `d0c8dc2` (batch 1: Settings merge,
Quick actions, Reminders, Backup, Simple/Advanced mode). Branch
`phase1-standalone`, **not pushed**. No Java/Android SDK on this VM, so the
Android side is code-reviewed only — `npm run android:build` on Ian's HP
laptop is the real compile check.

## What was added

| # | Feature | Android | Web |
|---|---------|---------|-----|
| 9 | Smart Home: greeting + the one most important thing today at the top of Home | `MainActivity.showHome()` + `IpaBatch2.greeting()` / `todaysFocus()` | Dashboard greeting is part of the briefing panel |
| 10 | Search everything: one box searching Memory + Tasks + History | Search field on Memory/Tasks/History → `showSearchResults()` + `IpaBatch2.searchRecords()` | `GET /api/search` now also returns memories, tasks and reminders (server.js) |
| 11 | Voice replies: IPA reads answers out loud after Ask | `voiceRepliesOn` pref (default on), toggle in Voice settings, `speakReplyIfOn()` | `ipa-chat-reply` listener + `speechSynthesis`, toggle in Settings; skipped while continuous voice is running |
| 12 | Daily briefing: short morning summary (tasks, reminders, last thing) | "Today's briefing" card on Home (`IpaBatch2.briefingText()`) | `#briefing-panel` on the dashboard, fed by `/api/overview` + `/api/reminders`, refreshes when the dashboard opens |
| 13 | Model status dot: green = online model, orange = offline model, grey = no model | "Model in use" card on Home; `testOllama()` now records the last check (`model_last_ok` / `model_last_check`) so the dot is honest | `#model-dot` in the top bar, fed by `/api/model-manager/models` |
| 14 | Pinned memories: pin an important memory to the top | Pin/Unpin button per memory, ids in SharedPreferences (`IpaBatch2.sortPinnedFirst()`) | Pin/Unpin button per memory, ids in `localStorage` (`ipa-pinned-memories`), pinned cards get a gold left border |
| 15 | Automatic theme: dark AMOLED at night (19:00–06:00) or when battery saver is on; manual pick wins | `themeMode` pref + spinner in Settings, `resolveTheme()` used at startup | `ipa-theme-mode` in localStorage + Theme mode row in Settings; `navigator.getBattery()` also watched |
| 16 | Share to IPA: text/photo shared from another app saves as a memory | `ACTION_SEND` intent filter in `AndroidManifest.xml` + `handleSharedIntent()` (text saved as-is; photos copied to IPA's private `shared/` folder first) | Web Share Target in `manifest.webmanifest` (`?sharedText=` etc.) + confirm-then-save handler in `app.js` |
| 17 | Second device (A03) sync via the laptop as hub | "Sync now" in Settings → `POST /api/device-sync` then `GET`, merges only missing records; only runs when the workspace link is on | `GET/POST /api/device-sync` (server.js, stored in `var/state/device-sync.json`) + Send/Pull buttons in Settings; pull asks for confirmation first |

Shared logic lives in the new `android-app/.../IpaBatch2.java` (pure
helpers: greeting, focus, briefing, search, model dot, auto theme, pins,
sync payload). Nyumbani flag behaviour is untouched (alpha 0.25, top
quarter, waves forever, toggle works on all themes). Workspace stays
standalone-first. Everything is permission-based: sync and sharing only run
when Ian taps; nothing is deleted by a sync.

## Not verified

- No Android compile/APK on this VM (no Java/Android SDK). Laptop build is
  Ian's step.
- No live browser test of the web UI. `node --check` passes on
  `public/app.js` and `src/server.js`; `test/batch2.test.js` covers the
  device-sync round-trip, search including memories/tasks, and the new
  web/Android markers.

## How Ian tests it (laptop, `C:\IPA-Level-4`)

1. Get this work (fresh bundle from the parent agent), fetch into a temp
   branch, merge, then `npm run android:build` + `npm run android:install:spark`.
2. Home: greeting + "Today first" + briefing + "Model in use" cards.
3. Memory/Tasks/History: type in the search box, press Search/Done — combined
   results. Memory: Pin a memory, it jumps to the top.
4. Ask: send a message — IPA reads the answer out loud (toggle in Voice
   settings turns it off).
5. Settings → Theme mode → Automatic: after 19:00 (or with battery saver on)
   the theme goes dark AMOLED; pick a theme by hand to go back to manual.
6. Share a link/photo from another app to IPA → it saves as a memory.
7. Settings → Second device (A03) → Sync now (workspace link must be on);
   on the laptop web app, Settings → Send to laptop / Pull from other phone.
8. Web: `npm start`, hard refresh (Ctrl+Shift+R) — dashboard briefing panel,
   model dot in the top bar, global search now finds memories/tasks/reminders.
