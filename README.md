# IPA Level 4

**Ian's Personal Assistant** is a local-first assistant workspace for an 8 GB Windows laptop and Android devices. The current release is a lightweight local Control Centre and deterministic command assistant. It does not claim that unimplemented AI or hardware features are available.

## Start

Requirements: Node.js 24 or newer. No npm packages need to be installed.

```powershell
cd C:\IPA-Level-4
npm start
```

Open `http://127.0.0.1:3114` and sign in with the shared eight-digit IPA access PIN. It is stored at rest only as a salted scrypt verifier under the ignored `var/` folder and is not printed or exposed by diagnostics. The service binds to loopback only. Stop it with `Ctrl+C`.

If startup says the address is already in use, IPA is already running in another terminal. Use the open IPA page, or stop that running IPA process before starting another copy; the project will not terminate it automatically.

Optional local settings (set in the PowerShell window before `npm start`):

```powershell
$env:IPA_PORT = "3114"
$env:IPA_MEMORY_PASSPHRASE = "a-different-private-passphrase"
npm start
```

`IPA_MEMORY_PASSPHRASE` enables encrypted relationship memories and any memory explicitly marked sensitive. Never commit these values. Without the memory passphrase, ordinary memory entries are local JSON; sensitive entries are refused or remain encrypted and locked. Device checks use ADB only after an explicit button press or tunnel command. ADB can be selected with `IPA_ADB_PATH` when it is not installed in the usual Windows SDK location.

Open Intelligence > Models to add Ollama, OpenAI, or Gemini. API keys are entered through the model form and protected on Windows with DPAPI. Environment variables `OPENAI_API_KEY` and `GEMINI_API_KEY` can supply server-side defaults. For cloud chat, check the per-message consent box.

### Open the Control Centre on the Spark 50

With IPA running and the phone connected by USB debugging, run `npm run android:link`. This creates a device-only ADB reverse tunnel to the loopback server; it does not expose IPA on Ethernet, Wi-Fi, or the laptop hotspot. On the phone, open `http://127.0.0.1:3114` in Chrome and sign in with your IPA PIN. Run `npm run android:unlink` when you want to remove the tunnel. The tunnel is temporary and may disappear when the USB/ADB connection disconnects.

### Native Android app and Project Zero USB preview

The native Android companion includes local memory/tasks, device tests, voice controls, camera capture, Bluetooth status, recent action history, theme selection, and optional Ollama/OpenAI/Gemini models. Its **Workspace** screen opens the full laptop web interface through the local ADB relay when the laptop is running. Build it with `npm run android:build`; install to an authorized Spark with `npm run android:install:spark`. For the phone app to reach laptop Ollama through the separate authorized ADB reverse path, run `npm run android:ollama:phone-link:spark`. This relay is not peer networking. The separate `npm run android:ollama:link` command forwards phone-hosted Ollama to the laptop. Older Project Zero release folders remain preserved. The package manifest checks accidental file changes and is not a signed authenticity guarantee.

The preview stores fresh runtime state in its own USB `data` folder and does not copy laptop memory or credentials. Ordinary state is not encrypted at rest in this preview, so do not save sensitive information there. The new release must be launched and its sign-in checked manually. Stop the server with `Ctrl+C` before removing the USB. Hot-switching and state synchronization are not implemented.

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
- Local knowledge sources, a persistent Model Manager with Ollama/OpenAI/Gemini adapters, per-message remote consent, task routing, and capability policy. Windows API keys use DPAPI-backed storage; environment-key configuration remains available.
- Optional Gemini Search grounding, bounded recent context, and visible source links when configured.
- Android APK with local encrypted memory/tasks/history; Termux Ollama and OpenAI/Gemini setup; voice dictation and opt-in continuous foreground conversation; hardware checks; Bluetooth paired-device status; and a Workspace screen for the full laptop interface over the explicit ADB localhost relay.
- Glassmorphism panels, 3D stacked navigation transitions, and mask-reveal scrolling across web and native app screens, with four matching themes and reduced-motion support on the web.

The UI and explanations are in English. Gemini is optional and makes no request until you choose a Gemini chat mode and send a message. The native Android app provides an independent, limited local runtime, but authenticated peer-to-peer transport, pairing, synchronization, cross-device camera/file/OS operations, Bluetooth writes, and general workflow automation are not implemented. The PWA remains a phone-accessible view of the laptop runtime and does not keep that web runtime running when the laptop is off. Model streaming, image input, embeddings, and tool execution are unsupported; model capability fields are metadata only.

## Encrypted state backup

Use `node tools/state-backup.js create <data-directory> <new-backup-file>` or `restore <backup-file> <new-data-directory>`. Provide `IPA_BACKUP_PASSPHRASE` only for the operation; choose a private passphrase with at least 12 characters. Stop the server before backup. Restore refuses to overwrite and stages into a new directory. See [Backup and recovery](docs/operations/BACKUP-RECOVERY.md) for the PowerShell secure-input example and Project Zero launcher setting. Live runtime state is still plaintext at rest.

## Project map

| Path | Purpose |
| --- | --- |
| `src/server.js` | Loopback HTTP app and API routing |
| `src/core/` | Authentication, memory, tasks, reminders, intent, model registry, permissions, audit and resources |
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

The laptop Control Centre, local command MVP, shared Ollama/OpenAI/Gemini model manager, and limited native Android app are implemented. The native app has been installed and opened on the connected TECNO Spark; Galaxy A03 is currently offline. Project Zero remains a portable preview, not the complete distributed IPA: authenticated peer links, encrypted multi-device sync, cross-device operations, workflow execution, model streaming/image input/embeddings/tools, robust state recovery/hot-switching, and a signed release are still pending. See the live status in `docs/project-state.json` and [Android app notes](android-app/README.md).

See [Start Here](docs/START-HERE.md), [Architecture](docs/architecture/ARCHITECTURE.md), [Security](docs/architecture/security-architecture.md), [Milestones](docs/MILESTONES.md), and [Test Plan](tests/plans/TEST-PLAN.md).
