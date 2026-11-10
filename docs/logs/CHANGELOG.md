# Change log

## 2026-11-11 — Takeover audit and safe concurrent state writes

- Audited the existing project, Git state, roadmap, runtime modules, and tests; confirmed this is an existing local Control Centre, not a new project.
- Found that concurrent JSON read-modify-write operations could overwrite each other's updates. Serialized memory, task, and reminder mutations by file path within the running server process.
- Added regression coverage for concurrent writes and due reminder claiming. `npm test`: 24 passed, 0 failed on Node.js v24.17.0.
- Updated the milestone checkpoint and test plan. Physical phone, camera, browser speech, and USB behavior remain unverified or deferred as stated.

## 2026-10-04 — M0 foundation created

- Created the `C:\IPA-Level-4` workspace.
- Added documentation and placeholder folders for IPA Core, Device Bridge, Interface, Automation, configuration, specifications, tests, assets, and Project Zero.
- Recorded architecture, decisions, setup snapshot, configuration policy, test plan, issue register, and milestone plan.
- Intentionally generated no application source code and installed no software.

## 2026-10-04 — M1 Project Zero design approved

- Defined Project Zero as a local, read-only status dashboard for the laptop and Android mobile node.
- Added scope, privacy boundaries, interaction flow, acceptance criteria, and open implementation choices.
- No application source code, phone command, package, or paid service was added.

## 2026-10-04 — M2 Project Zero implementation started

- Added a local Node.js dashboard with no third-party packages.
- Added a user-triggered, read-only Android bridge status check.
- Bound the dashboard to the laptop loopback address only.
- Added automated tests for the status service.

## 2026-10-04 — ADB discovery corrected

- Updated the read-only Android status check to find the standard Android SDK executable through the current Windows user profile.
- Added an optional local-only override for a non-standard SDK location.
- Kept personal paths out of versioned configuration.

## 2026-10-04 — Check history added

- Added a five-item, memory-only history of user-requested Android status checks.
- History stores only time and friendly status; it is not written to disk and clears on dashboard restart.

## 2026-10-04 — Project One plan added

- Planned a separate, read-only Device Overview phase.
- Defined privacy rules: no personal data, identifiers, endpoints, device control, cloud, or paid services.
- No Project One source code was added.

## 2026-10-04 — Project One implementation started

- Added a separate Device Overview page with a user-triggered, read-only check.
- Added safe laptop and Android device details: operating system, Node.js, ADB state, model, Android version, and Android-reported storage.
- Added no phone control, personal-data access, cloud service, or dependency package.

## 2026-10-04 — Dashboard language set to English

- Updated the visible Project Zero and Project One dashboard text to English.

## 2026-11-09 — Local IPA Control Centre MVP

- Preserved the existing ADB status and device overview services and expanded the local UI into a multi-module Control Centre.
- Added first-run PIN authentication, salted scrypt verifier, short-lived HttpOnly session, CSRF checks, loopback/Host validation, security headers, request bounds, and login rate limiting.
- Added modular core services for intent parsing, bounded conversation context, encrypted sensitive memory, tasks, reminders, capability policy, model routing, resources, local knowledge, module registry, events, and a rotated audit log.
- Added local dashboard views for chat, memory, devices, tasks, reminders, models, plugins, security, diagnostics, settings, and Project Zero gates.
- Added explicit camera preview and browser speech synthesis controls; no recognition, recording, upload, web fetch, shell execution, plugin code, or device write is enabled.
- Added automated tests with mocked ADB. Physical Android, camera, browser voice, and USB checks remain pending.
- Replaced stale starter documentation with the current implementation state and manual setup boundaries.
