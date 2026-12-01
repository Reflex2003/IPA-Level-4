# Android simplification + new features — 2026-12-01

Ian approved all of this on 2026-12-01. Simple English throughout.
Permission-based access only, nothing silent. No compile/APK was run on the
build VM (no Java/Android SDK there) — the laptop build is Ian's step.

## Simplify

- **One Settings screen.** The scattered More menu (Devices, Test, History,
  Settings) is gone. The bottom bar is now Home, Workspace, Ask, Memory,
  Tasks, Settings. History lives in Workspace ("See recent actions").
  Device tests are the last section of Settings. The old Devices page is
  removed; its content (phone summary) is a card in Settings.
- **Simple-English pass.** "API key" → "Secret key", "endpoint" → "where the
  model lives", "Tailscale exit node" → "make the laptop share its
  internet", "Settings > Models" paths → "Settings". IPA permission levels
  now show plain names ("See only", "See + voice and camera", …) instead of
  keys like `view-only`. The saved level keys are unchanged.

## New

- **Quick actions on Home** (`MainActivity.quickRemember/quickRemind/
  quickCallOrText`): "Remember this" saves a memory from a prompt;
  "Remind me" saves a task and asks when; "Call or text someone" opens the
  phone's dialer (no permission needed) or the contacts picker to text —
  IPA never reads contacts itself.
- **Reminders** (`LocalStore.remind_at`, new `ReminderReceiver`): a task can
  have a time (15 min / 1 hr / 3 hrs / tomorrow 8:00 / any date+time).
  `AlarmManager` fires `ReminderReceiver`, which pops a notification.
  Android 13+ needs the notification permission — if it is off, the
  reminder still shows in Tasks and on Home, with a plain note and a button
  to allow pop-ups. Nothing fails silently. Alarms are set again after a
  reboot (`BOOT_COMPLETED`) and after a backup import. Database is v2;
  existing phones keep everything (`ALTER TABLE … ADD COLUMN remind_at`).
- **Big "Talk to IPA" button on Home**: large, obvious, starts listening —
  same target as the launcher shortcut.
- **Offline model status on Home**: a line under the quick actions that
  probes the configured Ollama address (`GET /api/tags`) — "Ollama: on —
  using qwen3:4b" / "Ollama: off — start Ollama, or check the model address
  in Settings". Online providers just show the picked model.
- **Backup** (Settings → "Save a copy (backup)"): Export saves Memory +
  Tasks (+ history) as one JSON file via Android's file picker
  (`ACTION_CREATE_DOCUMENT`); Import loads one back (`ACTION_OPEN_DOCUMENT`)
  and re-sets any future reminder alarms. The file is plain text, not
  locked — the screen says to keep it somewhere safe.
- **Simple / Advanced mode** (Settings top, saved as `simpleMode`, default
  Simple): Simple shows Home, Ask, Memory, Tasks (+ Settings, so the mode
  can always be changed back). Advanced shows everything: Workspace tab,
  Model section, Connect devices, Device abilities, This phone, Device
  tests. Advanced screens reached in Simple mode show Settings with a note
  instead of a dead end. Nothing is deleted — only hidden.

## Kept, unchanged

Ask with offline commands + Ollama/online models, Memory + Tasks (phone
workspace standalone), model picker, voice input + "Talk to IPA" shortcut,
Nyumbani theme + flag toggle (alpha 0.25, top quarter, waves forever),
Connect devices + permission levels, beaver avatar, Workspace
standalone-first.

## Note on this commit

This commit also contains the Batch 2 "Smart Home" work
(`IpaBatch2.java`, greeting/briefing/search/pins, automatic theme,
second-device sync section) that landed in the same working copy at the
same time. The two sets of changes share `MainActivity.java` and could not
be committed separately.
