# IPA Level 4

**Ian's Personal Assistant** is a local-first assistant workspace for an 8 GB Windows laptop and Android devices. The current release is a lightweight local Control Centre and deterministic command assistant. It does not claim that unimplemented AI or hardware features are available.

## Start

Requirements: Node.js 24 or newer. No npm packages need to be installed.

```powershell
cd C:\IPA-Level-4
npm start
```

Open `http://127.0.0.1:3114`. At first start, the terminal prints an eight-digit access PIN once. Keep it private; the stored credential is a salted verifier under the ignored `var/` folder. The service binds to loopback only. Stop it with `Ctrl+C`.

Optional local settings (set in the PowerShell window before `npm start`):

```powershell
$env:IPA_PORT = "3114"
$env:IPA_PIN = "choose-a-private-passphrase-at-least-8-characters"
$env:IPA_MEMORY_PASSPHRASE = "a-different-private-passphrase"
npm start
```

`IPA_PIN` replaces the local sign-in PIN on the next start. `IPA_MEMORY_PASSPHRASE` enables encrypted relationship memories and any memory explicitly marked sensitive. Never commit these values. Without the memory passphrase, ordinary memory entries are local JSON; sensitive entries are refused or remain encrypted and locked. Device checks use ADB only after you press a check button. ADB can be selected with `IPA_ADB_PATH` when it is not installed in the usual Windows SDK location.

## What works now

- Local dashboard, health, CPU/RAM/storage snapshot and bounded event/audit views.
- PIN sign-in, loopback-only binding, Host and Origin checks, CSRF tokens, request size limits, security headers, and rate-limited sign-in attempts.
- Deterministic command parsing for help, user-triggered status/device info, resources, explicit memory saves, and tasks. It refuses unsupported OS, web, and device actions.
- Persistent tasks and one-shot reminders. Reminders surface while the Control Centre is open; they do not execute commands or use OS notifications.
- Local memory CRUD, search, export/import, and encryption for relationship entries and user-flagged sensitive entries when a passphrase is configured.
- Read-only ADB status/device overview, with mock-based automated tests. No hardware check runs when the app opens.
- User-activated camera preview that stays in the browser, and browser speech synthesis with word-boundary mouth cues where supported.
- Local knowledge sources, model registry/routing interfaces, capability policy, and a declarative bundled-module registry.

The UI is English. IPA's sample response uses concise Nairobi/Campus Sheng. No external AI provider, search service, Android companion app, or plugin code is enabled.

## Project map

| Path | Purpose |
| --- | --- |
| `src/server.js` | Loopback HTTP app and API routing |
| `src/core/` | Authentication, memory, tasks, reminders, intent, permissions, routing, audit and resources |
| `src/services/` | Existing read-only status and ADB overview adapters |
| `public/` | Local web Control Centre |
| `test/` | Automated tests and safe hardware mocks |
| `var/` | Runtime auth, state, and audit files; ignored by Git |
| `docs/` | Architecture, setup, security and operation notes |
| `specs/` | Project Zero and Project One specifications |

## Verify

```powershell
npm test
```

Hardware-dependent behavior is marked **PENDING** until checked with the real device. Tests that use a simulated ADB adapter are **MOCKED**, not proof of a physical connection.

## Roadmap status

The Control Centre and safe local MVP are implemented. Full production readiness is still pending real-device verification, microphone/STT provider selection, phoneme-level lip-sync, web-provider approval, Android companion/handoff, Windows action permissions, plugin sandboxing, and final Project Zero USB packaging. USB work remains deferred until laptop and Android checks are stable.

See [Start Here](docs/START-HERE.md), [Architecture](docs/architecture/ARCHITECTURE.md), [Security](docs/architecture/security-architecture.md), [Milestones](docs/MILESTONES.md), and [Test Plan](tests/plans/TEST-PLAN.md).
