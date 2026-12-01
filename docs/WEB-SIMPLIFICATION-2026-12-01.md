# Web simplification + new features — 2026-12-01

Ian approved all of this on 2026-12-01. Simple English throughout.
Permission-based access only, nothing silent. Mirrors the Android half in
`ANDROID-SIMPLIFICATION-2026-12-01.md`; this file covers the web (laptop)
half only: `public/index.html`, `public/app.js`, `public/styles.css`,
`public/model-manager.js`, plus `test/web-simplification.test.js`.

No live browser test was run on this VM; see "Not verified" below.

## Simplify

- **One Settings area.** The scattered navigation is gone from daily use:
  Simple mode (the default) shows only Home, Ask, Memory, Tasks and
  Settings in the sidebar. Every other view (Devices, Models, Tests,
  Diagnostics, …) is Advanced — hidden with `data-advanced`, never
  deleted. Reaching an advanced view in Simple mode (link, shortcut or
  saved `#hash`) shows Settings with a note instead of a dead end.
  The phone-style bottom bar already was Home / Ask / Memory / Tasks /
  Settings and is unchanged.
- **History in the Workspace view.** The dashboard "Recent events" panel
  now says "See recent actions" and opens the audit trail (Diagnostics).
  There is no separate History page.
- **Device tests at the bottom of Settings.** Microphone, speaker and
  camera tests moved out of the Devices view into a "Check this device"
  section at the bottom of Settings. Each test runs only when Ian presses
  its button; nothing is recorded or uploaded. The old camera-preset
  control went with the move (it only worked inside the Devices camera
  preview); the camera facing/device pickers in the Devices view are
  unchanged.
- **Simple-English pass.** "API key" → "Secret key" (model form and all
  its messages; the `apiKey` field name sent to the server is unchanged),
  "endpoint" → "address" (model address, wireless address, "No local
  model address is set up yet"), "deterministic command engine" →
  "built-in local commands". No "Tailscale exit node" text existed in the
  web UI, so there was nothing to change there.

## New

- **Quick actions on Home** (`#quick-remember`, `#quick-remind`,
  `#quick-call-text`): "Remember this" asks what to remember and saves it
  as a memory; "Remind me" asks what, then opens the Tasks form with the
  title filled in and the time field focused; "Call / Text" opens a small
  panel where Ian types a number — IPA never reads contacts — and the
  Call/Text buttons open the phone's own app through a plain `tel:` /
  `sms:` link.
- **Reminders** (tasks can have a time): the Tasks form has a "Remind me
  at" field. The time is saved with the task on the server
  (`POST /api/tasks` with `dueAt`, which the server already supported),
  so it survives reload. Every 30 seconds the page checks due tasks and
  due standalone reminders; when one is due it shows a banner at the top
  of the page that stays until dismissed, and a browser pop-up
  (`Notification`) if pop-ups were allowed. A task is only reminded about
  once, even after a reload (remembered ids in `localStorage`,
  `ipa-reminded-tasks`). Settings has a "Pop-up reminders" section: a
  button asks the browser for permission, and the status line says
  plainly whether pop-ups are on, not asked yet, or blocked — with the
  note that reminders still show in IPA either way. Nothing fails
  silently. The check now also runs while the tab is in the background,
  so a pop-up can fire when the page is not in front.
- **Big "Talk to IPA" button on Home** (`#talk-to-ipa`): large, obvious,
  opens Ask and starts listening — the same voice input button as in Ask.
  If voice input is not available in the browser, it says so instead of
  failing silently.
- **Offline model status on Home** (`#ollama-status`): a line under the
  quick actions that reads the configured models and, when the offline
  model's stored check is older than 10 minutes (or was never checked),
  probes it live through the model test call — "Ollama: on — using
  qwen3:4b" / "Ollama: off — … start Ollama, or check the model address
  in Settings" / "Ollama: off — no offline model is set up" (or "using X
  (online)" when the picked model is a cloud one). A failed check says
  "status unknown" rather than guessing.
- **Backup** (Settings → "Save a copy"): Export downloads one JSON file
  with memories, tasks and reminders (`ipa-backup-YYYY-MM-DD.json`).
  Import restores it: memories in the file replace the ones saved here
  now (after a confirmation that says so), tasks and reminders are added
  — nothing is deleted — and reminder times that already passed are
  skipped, because the server only accepts future times. The file is
  plain text; the screen says to keep it somewhere safe.
- **Simple / Advanced mode** (Settings top, saved as `ipa-simple-mode`,
  default Simple): Simple shows Home, Ask, Memory, Tasks and Settings.
  Advanced shows everything: Connect devices, model picker details,
  tests, permission levels. Advanced screens reached in Simple mode show
  Settings with a note. Nothing is deleted — only hidden.

## Kept, unchanged

Ask with offline commands + Ollama/online models, Memory + Tasks (phone
workspace standalone — web is the laptop workspace), model picker, voice
input, Nyumbani theme + flag toggle (alpha 0.25, top quarter, waves
forever), Connect devices + permission levels.

## Bug fixed along the way

`loadOverview()` crashed on every Home visit: it wrote to
`#cpu-note`, `#ram-note`, `#storage-note` and `#android-note`, which do
not exist in `index.html`, so the dashboard never finished loading
(tasks, events and suggestions never rendered, and an error notice
showed). Those four writes are now guarded — the dashboard loads, and
the Home features above are reachable.

## Not verified

- No live browser test: the page was not opened in a browser on this VM,
  so the Home quick actions, Talk button, Ollama probe, reminder banner /
  pop-up, backup download/upload and mode toggle were verified by
  `node --check` and static tests only, not by clicking through them.
  Ian's step: open the Control Centre, check Home shows the quick
  actions and the Ollama line, and try one reminder with pop-ups allowed.
- The Ollama probe calls the existing model test call, which needs the
  `model.manage` permission; it is enabled by default in the permission
  policy, but a failed probe is reported as "status unknown" rather than
  breaking the page.
