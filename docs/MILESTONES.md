# IPA takeover checkpoint — 2026-11-11

This file is the current project state record. Status is based on source inspection and the automated suite run on 2026-11-11; mocked checks do not count as hardware verification.

## COMPLETED

- Local-first Node.js Control Centre bound to loopback, with PIN sign-in, session/CSRF checks, request bounds, local Host/Origin checks, security headers, and sign-in rate limiting.
- Deterministic allowlisted chat/command flow, bounded conversation context, tasks, one-shot reminders, local memory CRUD/search/import/export, diagnostics, resource snapshots, knowledge registry, capability policy, model registry, declarative plugin list, events, and redacted audit log.
- User-started read-only ADB status and device overview adapters. Opening the app does not contact Android.
- Automated tests: **24 passed, 0 failed** on Node.js v24.17.0. ADB responses in the suite are mocked.
- JSON state writes for memory, tasks, and reminders are serialized within the server process to prevent lost updates from overlapping requests. Regression tests cover concurrent creates and one-time reminder claiming.

## PARTIALLY COMPLETED

- Intent/context is a small deterministic parser; command patterns are English and selected Sheng/Swahili phrases, not general language understanding.
- Model routing is an interface and privacy policy only; no model is installed or connected.
- Automation is one-shot reminders surfaced by an open Control Centre. No OS notification, recurrence, or background service exists.
- Voice is browser speech synthesis with browser boundary-event mouth cues. Those cues are not phoneme/viseme lip-sync.
- Vision is a user-started in-page camera preview; no recognition is implemented.
- Windows integration is read-only resource inspection; no shell or OS control actions are enabled.

## IMPLEMENTED BUT UNVERIFIED

- Android status/device-info behavior passed mocked ADB tests, but neither the TECNO Spark 50 4G nor Samsung Galaxy A03 Core was physically checked during this takeover.
- Camera and browser speech depend on browser/device behavior and were not manually exercised in this run.
- App-level integration/security routes are covered by automated tests; manual browser navigation and restart/offline recovery remain pending.

## BROKEN

- No confirmed runtime failure was found in source review or the 24-test suite.
- The repository contains a tracked Office temporary lock file and a Baraka Nest document under `docs/`; they appear unrelated to IPA. They were preserved during takeover.

## NOT STARTED

- Generative/local/cloud model adapters, specialized multi-agent execution, natural-language voice input, voice identity, phoneme/viseme lip-sync, face/object recognition, Windows actions, Android companion and authenticated handoff, web access, executable plugin sandbox/lifecycle, and Project Zero USB packaging.
- Project Zero remains the final phase by design.

## BLOCKED

- Real-phone checks require a connected, authorized Android device and the user's deliberate approval to query it. USB handling/packaging is not part of this checkpoint.

## CURRENT CHECKPOINT

- The previous project commit is `f058cb8` (`feat: add device info and status services with ADB integration`). It is the repository's only commit, so commit history does not identify a later unfinished task.
- Before this takeover, the Git working tree was clean. The latest project changes were dated 2026-11-09 and the changelog describes completion of the local IPA Control Centre MVP plus documentation refresh.
- Takeover development on 2026-11-11 fixed a concurrency issue in the local JSON state stores; the changes are currently uncommitted.

## NEXT TASK

1. Manually inspect the Control Centre in a browser and verify camera/speech behavior on the target laptop.
2. With the user's approval and devices connected, check each Android phone using the existing read-only ADB path.
3. Use those results to select the next feature gate. Keep Project Zero last.

## Roadmap gates

| Area | Current evidence | Remaining gate |
| --- | --- | --- |
| Local auth and capability policy | Automated tests pass | Review the local same-user threat boundary |
| Memory/tasks/reminders | CRUD tests pass; concurrent updates regression-tested | Backup/restore and restart checks on the laptop |
| Device bridge | ADB adapter and mocked tests pass | Physical TECNO and Samsung checks |
| Voice/avatar | User-started browser synthesis exists | Provider choice and real phoneme/viseme timing |
| Vision | Explicit camera preview exists | Manual browser permission/stop check; separate recognition/privacy design |
| Android handoff | Read-only ADB only | Companion, authentication, synchronization and recovery design |
| Project Zero USB | Not started | Complete laptop, phone, security, recovery, and storage gates first |

Do not call IPA production-complete until physical integrations, browser-dependent behavior, offline/recovery, security review, and packaging have evidence. No USB content is generated by the current app.
