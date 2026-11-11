# IPA takeover checkpoint — 2026-11-11

This file is the current project state record. Status is based on source inspection and the automated suite run on 2026-11-11; mocked checks do not count as hardware verification.

## COMPLETED

- Local-first Node.js Control Centre bound to loopback, with PIN sign-in, session/CSRF checks, request bounds, local Host/Origin checks, security headers, and sign-in rate limiting.
- Deterministic allowlisted chat/command flow, bounded conversation context, tasks, one-shot reminders, local memory CRUD/search/import/export, diagnostics, resource snapshots, knowledge registry, capability policy, model registry, declarative plugin list, events, and redacted audit log.
- User-started read-only ADB status and device overview adapters. Opening the app does not contact Android.
- Automated tests: **45 passed, 0 failed** on Node.js v24.17.0, including safe USB/wireless labeling, selected-target tunnel actions, unselected-chat guards, port-conflict guidance, offline-shell behavior, device capability, vision-session, Game Agent, Project Zero packaging, and synthetic-frame image-metric coverage. ADB/provider unit cases use mocks; no Android camera or game-control adapter is present.
- JSON state writes for memory, tasks, and reminders are serialized within the server process to prevent lost updates from overlapping requests. Regression tests cover concurrent creates and one-time reminder claiming.
- A browser check confirmed local sign-in, a supported `help` response, browser speech start/stop, and camera preview start/stop. The preview was stopped after confirmation.

## PARTIALLY COMPLETED

- Intent/context is a small deterministic parser; command patterns are English and selected Sheng/Swahili phrases, not general language understanding.
- Model routing is an interface and privacy policy only; no model is installed or connected.
- Automation is one-shot reminders surfaced by an open Control Centre. No OS notification, recurrence, or background service exists.
- Voice is browser speech synthesis with browser boundary-event mouth cues. Browser speech start/stop was checked; boundary timing is not phoneme/viseme lip-sync and remains unverified.
- Vision has a user-started in-page camera preview, browser-reported camera settings, a thirds overlay, local pixel metrics, and explicit still capture/save. No subject/face/object recognition is implemented.
- The local photo helper measures brightness, contrast, dark/clipped pixel ratios, and edge change from a user-requested frame. Those basic measurements do not establish focus, scene content, or composition quality. Still capture and save require separate user actions; the live camera path needs verification after restarting the current server.
- Device capability profiles, a shared vision-session provider boundary, and Game Agent preflight are implemented. Android capabilities remain unknown; the shared session has no provider and all game modes remain unavailable. Advanced photo analysis and game control are not implemented.
- A user-triggered ADB device picker keeps target identifiers in server memory and out of the browser, files, and logs. It labels the detected Spark entries as one USB connection and two wireless connections without exposing identifiers. Selecting the USB target through the new service and running read-only status/device-info checks both succeeded on the physical phone; the browser UI still needs a server restart to load this code.
- A project book DOCX with six architecture figures and an internally linked contents list was generated and structurally inspected. Visual rendering could not run because Microsoft Word and LibreOffice are not installed on this laptop environment.
- The web Control Centre is now installable as a mobile web app. Its offline worker caches only static public files and a safe offline page; all API requests bypass the cache. Actual Android install/browser behavior remains a manual check.
- An explicit `android:link` / `android:unlink` helper creates and removes a verified ADB reverse tunnel for the mobile web app. The live tunnel is currently established to the connected Spark 50 USB target; the phone still needs a manual browser open and PIN sign-in.
- Server restart recovery passed in an isolated temporary test: tasks, memory, and reminders persisted, while old sessions expired.
- Windows integration is read-only resource inspection; no shell or OS control actions are enabled.

## IMPLEMENTED BUT UNVERIFIED

- The browser UI has not yet loaded the new device picker because the existing server process is still running. The picker/service path itself was exercised directly against the Spark 50: it found three entries for TECNO KN4 / Android 16, labeled one USB and two wireless, then selected USB and passed read-only status plus device-info checks. Samsung Galaxy A03 Core remains unchecked.
- Browser speech boundary-event timing and real microphone/voice input remain unverified.
- An isolated integration test now restarts the server, confirms tasks/memory/reminders persist, and confirms in-memory sessions expire. Recovery of the user's existing runtime state after an actual laptop restart/offline event remains unverified.

## BROKEN

- The repository contains a tracked Office temporary lock file and a Baraka Nest document under `docs/`; they appear unrelated to IPA. They were preserved during takeover.

## NOT STARTED

- Generative/local/cloud model adapters, specialized multi-agent execution, natural-language voice input, voice identity, phoneme/viseme lip-sync, face/object recognition, Windows actions, Android companion and authenticated handoff, web access, executable plugin sandbox/lifecycle, and Project Zero full portability/recovery.
- Project Zero remains the final phase by design.

## BLOCKED

- Spark 50 browser UI gate: the current process (PID 16028) still serves older code. A manual IPA restart is required once; afterward, scan and choose **TECNO KN4 · USB** or one of the wireless entries from Devices. The new service's physical read-only checks already pass. Samsung check remains pending.

## CURRENT CHECKPOINT

- The current project commit is `0e7d827` (`feat: implement safe concurrent state writes and update documentation`), following `f058cb8` for ADB/device-info services. New work is uncommitted.
- This continuation started with uncommitted documentation and an isolated server-restart test from the previous work. Device-senses, vision-session, and Game Agent foundations, their tests, and documentation are additional uncommitted work.
- The latest continuation adds safe USB/wireless labels, selected-target chat safeguards, clearer port-conflict startup output, an installable offline static shell, a reversible Android tunnel helper, an automated project-state record, and direct selected-target Spark 50 checks. All changes remain uncommitted.
- The local Control Centre MVP and serialized state writes are already committed; no history reset or project rewrite was performed.

## NEXT TASK

1. Restart IPA once so it loads the device picker. In Devices, click **Find connected devices**, choose **TECNO KN4 · USB** (or a wireless entry), then click **Check connection** and **Read device info**. The selected-target service was already tested directly against the physical Spark 50. Never retain temporary endpoints or pairing codes.
2. On the phone, open Android Chrome at `http://127.0.0.1:3114` and sign in; the verified USB tunnel is already prepared, and the app still requires the laptop server.
3. Complete the Samsung Galaxy A03 Core read-only check when its connection is available.
4. Connect a real authorized vision provider and trusted-device discovery before photography analysis; keep camera/game actions unavailable until those adapters are tested. Keep Project Zero last.

## Roadmap gates

| Area | Current evidence | Remaining gate |
| --- | --- | --- |
| Local auth and capability policy | Automated tests pass | Review the local same-user threat boundary |
| Memory/tasks/reminders | CRUD, concurrent updates, and isolated server restart tests pass | Backup/restore and restart checks on the laptop's actual runtime |
| Device bridge | ADB adapter and in-memory selector pass tests; direct new-service scan, USB selection, status, and device-info checks passed on Spark 50 | Restart IPA and verify the same flow in Devices; then check Samsung |
| Voice/avatar | User-started browser synthesis exists | Provider choice and real phoneme/viseme timing |
| Vision | Browser preview, local frame metrics, and explicit still save implemented; no server session provider | Integrate browser/device providers and verified discovery; preserve explicit consent and end/expiry behavior |
| Photography | Basic browser photo helper is partial; synthetic-frame metrics pass | Hardware capability discovery across devices, semantic scene/composition analysis, supported camera controls, and meaningful quality review |
| Game Agent | Preflight foundation only; all modes unavailable | Trusted screen-observation provider, bundled game skill, safe input/verification adapter, then incremental physical checks |
| Android handoff | Read-only ADB only | Companion, authentication, synchronization and recovery design |
| Mobile web shell | Static PWA assets, offline notice, no private API caching | Physical install/update and laptop-server tunnel behavior on Android |
| Project Zero USB | Partial preview | Release 0.1.0-preview.1 on verified SanDisk; 44-entry integrity and isolated login/health/shell/registry smoke passed; manual launcher, encrypted state, recovery/hot-switch, phone and second host remain |

Do not call IPA production-complete until physical integrations, browser-dependent behavior, offline/recovery, security review, and packaging have evidence. The USB contains a preview only; it is not yet a secure, recoverable hot-switch deployment.
