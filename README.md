# IPA Level 4

**Ian's Personal Assistant** is a local-first assistant workspace for an 8 GB Windows laptop and Android devices. The current release is a lightweight local Control Centre and deterministic command assistant. It does not claim that unimplemented AI or hardware features are available.

## Start

Requirements: Node.js 24 or newer. No npm packages need to be installed.

```powershell
cd C:\IPA-Level-4
npm start
```

Open `http://127.0.0.1:3114`. At first start, the terminal prints an eight-digit access PIN once. Keep it private; the stored credential is a salted verifier under the ignored `var/` folder. The service binds to loopback only. Stop it with `Ctrl+C`.

If startup says the address is already in use, IPA is already running in another terminal. Use the open IPA page, or stop that running IPA process before starting another copy; the project will not terminate it automatically.

Optional local settings (set in the PowerShell window before `npm start`):

```powershell
$env:IPA_PORT = "3114"
$env:IPA_PIN = "choose-a-private-passphrase-at-least-8-characters"
$env:IPA_MEMORY_PASSPHRASE = "a-different-private-passphrase"
npm start
```

`IPA_PIN` replaces the local sign-in PIN on the next start. `IPA_MEMORY_PASSPHRASE` enables encrypted relationship memories and any memory explicitly marked sensitive. Never commit these values. Without the memory passphrase, ordinary memory entries are local JSON; sensitive entries are refused or remain encrypted and locked. Device checks use ADB only after an explicit button press or tunnel command. ADB can be selected with `IPA_ADB_PATH` when it is not installed in the usual Windows SDK location.

### Open the Control Centre on the Spark 50

With IPA running and the phone connected by USB debugging, run `npm run android:link`. This creates a device-only ADB reverse tunnel to the loopback server; it does not expose IPA on Ethernet, Wi-Fi, or the laptop hotspot. On the phone, open `http://127.0.0.1:3114` in Chrome and sign in with your IPA PIN. Run `npm run android:unlink` when you want to remove the tunnel. The tunnel is temporary and may disappear when the USB/ADB connection disconnects.

### Project Zero USB preview

The current preview is staged at `E:\IPA-Project-Zero\releases\0.1.0-preview.14`. Its 49-file, 510,984-byte SHA-256 manifest and exact release-tree check passed; it includes the persistent Android connection recovery message and retry action. Preview.11's isolated login, health, app shell, feature registry, Resource Manager, and System Doctor checks passed with temporary runtime data kept on the laptop. Preview.13 was separately smoke-checked from its USB source: shell, login, health, features, and Resource Manager returned HTTP 200 using temporary laptop data. Earlier release folders remain preserved. Build a later preview with a new release name, for example `node tools/project-zero/package.js --target E:\IPA-Project-Zero --release 0.1.0-preview.15`; the builder does not overwrite an existing versioned release or format the drive. On the USB, run `Start-IPA.cmd`; the host must provide Node.js 24 or newer. The manifest detects accidental changes but is not a signed authenticity guarantee.

The preview stores fresh runtime state in its own USB `data` folder and does not copy laptop memory or credentials. Ordinary state is not encrypted at rest in this preview, so do not save sensitive information there. The launcher and first-run PIN flow still need a manual check. Stop the server with `Ctrl+C` before removing the USB. Hot-switching and state synchronization are not implemented.

## What works now

- Local dashboard, health, CPU/RAM/storage snapshot and bounded event/audit views.
- PIN sign-in, loopback-only binding, Host and Origin checks, CSRF tokens, request size limits, security headers, and rate-limited sign-in attempts.
- Deterministic command parsing for help, user-triggered status/device info, resources, explicit memory saves, and tasks. It refuses unsupported OS, web, and device actions.
- Persistent tasks and one-shot reminders. Reminders surface while the Control Centre is open; they do not execute commands or use OS notifications.
- Local Study Mode stores user-authored flashcards, schedules spaced review, and highlights weak topics from quiz results; it does not claim model-generated explanations.
- Local memory CRUD, search, export/import, and encryption for relationship entries and user-flagged sensitive entries when a passphrase is configured.
- Encrypted, offline full-state backup and verify-before-restore to a new data directory; the passphrase is supplied only for the backup operation.
- Read-only ADB status/device overview with a user-triggered phone picker. The picker hides raw serials/endpoints, distinguishes USB from wireless entries, and keeps the selection in memory; no hardware check runs when the app opens. Direct read-only status and info checks passed on the Spark 50, and the owner confirmed phone dashboard sign-in through the USB tunnel.
- Plan-only Mission Mode saves goals, steps, status and checkpoints locally. It does not execute system or device actions.
- Device capability profiles, a shared vision-session contract, and Game Agent readiness checks. Android capabilities remain unknown until reported; no physical vision provider or game control adapter is connected.
- User-activated camera preview with local light/contrast/edge checks, a composition grid, and an explicit still-save action; browser speech synthesis with word-boundary mouth cues where supported.
- Installable mobile web app shell. It caches only public UI assets and an offline notice; private API responses and sign-in data are never cached, and live controls still need the laptop IPA server.
- Local knowledge sources, model registry/routing interfaces, capability policy, and a declarative bundled-module registry.

The UI is English. IPA's sample response uses concise Nairobi/Campus Sheng. No external AI provider, search service, Android companion app, or plugin code is enabled.

## Encrypted state backup

Use `node tools/state-backup.js create <data-directory> <new-backup-file>` or `restore <backup-file> <new-data-directory>`. Provide `IPA_BACKUP_PASSPHRASE` only for the operation; choose a private passphrase with at least 12 characters. Stop the server before backup. Restore refuses to overwrite and stages into a new directory. See [Backup and recovery](docs/operations/BACKUP-RECOVERY.md) for the PowerShell secure-input example and Project Zero launcher setting. Live runtime state is still plaintext at rest.

## Project map

| Path | Purpose |
| --- | --- |
| `src/server.js` | Loopback HTTP app and API routing |
| `src/core/` | Authentication, memory, tasks, reminders, intent, permissions, routing, audit and resources |
| `src/services/` | Read-only status/device-info adapters and the in-memory ADB target picker |
| `public/` | Local web Control Centre |
| `test/` | Automated tests and safe hardware mocks |
| `var/` | Runtime auth, state, and audit files; ignored by Git |
| `docs/` | Architecture, setup, security and operation notes |
| `docs/project-state.json` | Machine-readable current checkpoint, test evidence and manual gates |
| `specs/` | Project Zero and Project One specifications |

## Verify

```powershell
npm test
```

Hardware-dependent behavior is marked **PENDING** until checked with the real device. Tests that use a simulated ADB adapter are **MOCKED**, not proof of a physical connection.

## Roadmap status

The laptop Control Centre and safe local MVP are implemented. The latest phone picker needs the current server process restarted before its browser-based Spark 50 check. Project Zero now has a portable preview on the prepared SanDisk drive, but it is not a full portable IPA: encrypted full-state data, removal recovery, hot-switching, multi-host compatibility, and a signed release are still pending. Full production readiness also needs offline speech recognition, a practical model runtime, semantic vision, Android companion/sync, Windows action permissions, and a safe plugin sandbox.

See [Start Here](docs/START-HERE.md), [Architecture](docs/architecture/ARCHITECTURE.md), [Security](docs/architecture/security-architecture.md), [Milestones](docs/MILESTONES.md), and [Test Plan](tests/plans/TEST-PLAN.md).
