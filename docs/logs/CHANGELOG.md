# Change log

## 2026-11-11 — Mobile workspace navigation and live Mission Mode check

- Replaced the mobile first-letter navigation treatment with a full-width, horizontally scrollable workspace row that keeps complete labels readable.
- Added a regression check for full-label mobile navigation; automated suite passes 47 tests.
- Reloaded the signed-in Control Centre and confirmed the Mission Mode page is served by the live process, so a server restart is not required for this change.
- Re-established the Android USB reverse tunnel on port 3114. Physical phone confirmation of the refreshed labels remains pending.
- The Project Zero drive was not available through the current shell session; no USB release was modified.

## 2026-11-11 — Verified Android web Control Centre link

- Added `npm run android:link` / `npm run android:unlink` to create and remove a fixed-port ADB reverse tunnel for Android Chrome.
- The helper prefers one unique USB device, refuses to guess among multiple USB phones, verifies tunnel state, and keeps serials/endpoints out of output.
- Established the tunnel to the connected Spark 50. The route remains loopback-only and the IPA PIN is still required; Chrome sign-in and mobile PWA installation remain manual checks.
- Added mock coverage for tunnel creation, removal, redaction and ambiguous-device refusal.

## 2026-11-11 — Installable offline web shell and project checkpoint

- Added a mobile web app manifest, IPA icon, and app-shell service worker for installation in supported browsers.
- The worker caches only static public files and an offline notice. It bypasses `/api/` entirely, so sessions and private records do not enter Cache Storage.
- Added regression tests for the manifest, offline fallback, static asset list and API cache exclusion.
- Added `docs/project-state.json` as a machine-readable checkpoint with verified results, unimplemented scope, and manual gates.

## 2026-11-11 — Safe transport labels, selected-target checks and startup guidance

- ADB choices now identify USB, wireless, and emulator transports without exposing raw serials or endpoints. Duplicate same-model entries receive temporary list numbers.
- Verified the new discovery/selection service against the connected Spark 50: one USB and two wireless entries were found; selecting USB passed read-only status and device-info checks.
- Chat commands for status and device info now require a selected phone, closing the path that could issue unqualified ADB commands.
- `npm start` now reports a short explanation when port 3114 is already occupied. The first-run access PIN prints only after the server binds successfully.
- Added regression coverage for safe duplicate labels, unselected chat commands, and port-conflict guidance. Browser UI verification still needs a one-time restart of the existing process.

## 2026-11-11 — Local photography helper

- Added a reusable local pixel-metrics engine for brightness, contrast, very dark pixels, clipped highlights, and edge change. It does not recognize faces, objects, scenes, focus, or composition.
- Added browser-reported camera settings, a rule-of-thirds guide, user-requested frame checks, temporary still capture, explicit save, and cleanup when the camera stops.
- No camera was activated during implementation; live helper behavior remains a manual UI check.

## 2026-11-11 — Device senses, vision sessions, Game Agent and ADB selection

- Added a reported-capability manager that keeps trust, connection, support, and permission separate; unknown hardware stays unknown.
- Added an expiring, explicitly authorized shared vision-session boundary. No physical provider or image retention is enabled.
- Added Game Agent mode/skill preflight with resource checks; all modes remain unavailable until real adapters are connected.
- Added user-triggered ADB discovery and phone selection. Opaque choices are shown in the browser; raw serials/endpoints stay in server memory and are not persisted. Device status/info checks now require an explicit target.
- Added regression coverage for capability selection, vision authorization/expiry, game preflight, and ADB target selection. Physical verification of the new UI is pending an IPA restart.

## 2026-11-11 — Pairing reported; device connection still unavailable

- The user reports that wireless pairing completed. A fresh IPA read-only connection check still reports Android Debug Bridge unavailable; device info returned no model or storage data.
- The laptop is on Ethernet and Spark 50 is using the laptop hotspot. Next manual gate is to use the current connection endpoint shown on the main Wireless Debugging screen if automatic discovery did not connect.
- Temporary IP/port values and pairing codes are not retained.

## 2026-11-11 — Spark 50 wireless pairing investigation

- Recorded the user's network setup (laptop Ethernet, Spark on laptop hotspot), enabled Wireless Debugging, and disabled authorization timeout.
- The prior IPA ADB check failed. The phone has no USB authorization prompt; its Wireless Debugging pairing screen is open.
- Did not attempt pairing because the endpoint supplied was not a valid dotted IPv4 address. Temporary addresses and pairing codes are not stored. Pairing and the read-only device check remain pending.

## 2026-11-11 — Restart regression and manual verification

- Added an isolated server-restart integration test: tasks, memory, and reminders survive restart, and the previous session expires. Full suite: 25 passed, 0 failed on Node.js v24.17.0.
- Manually confirmed dashboard sign-in/help, browser speech start/stop, and camera preview start/stop. Camera was left off.
- Attempted the user-authorized read-only IPA check for the USB-connected TECNO Spark 50. The connection failed safely; device info advised reconnecting and returned no model/storage data. A phone-side USB-debugging trust prompt may need manual approval.
- Updated milestones and test plan to reflect evidence and remaining Samsung, Spark connection, and laptop recovery checks.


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

## 2026-11-11
- Confirmed Spark 50 pairing and targeted read-only ADB access. IPA physical checks remain pending because three ADB targets are connected and the service currently issues unqualified commands; a manual IPA restart with the current connection selected is needed. No endpoint or pairing code retained.

## 2026-11-11 — Project Zero portable preview

- Staged release 0.1.0-preview.1 on the verified SanDisk removable drive without formatting or replacing existing files.
- Verified all 44 SHA-256 manifest entries and ran an isolated smoke test from the USB source for login, health, app shell, and feature registry; temporary test data was kept on the laptop and removed.
- Confirmed that the launcher itself, second-host operation, encryption, removal recovery, and hot-switch remain outstanding.
- Full automated test suite: 45 passed, 0 failed on Node.js v24.17.0.

## 2026-11-11 — Checkpointed Mission Mode and phone login

- Added a plan-only Mission Mode with bounded step lists, persistent statuses, and up to 100 progress checkpoints per mission. It has no Windows, filesystem, phone, or other action adapter.
- Exposed authenticated mission APIs and a responsive dashboard page; mission changes are audited.
- Owner confirmed the Spark 50 loaded and signed into the live dashboard after the laptop server restart and USB tunnel recovery.
- Staged Project Zero preview.3 on the verified SanDisk. Its 45-file manifest and isolated login, health, shell, feature-registry, and Mission Mode API smoke checks passed; temporary test state was removed.
- Automated suite: 46 passed, 0 failed.
