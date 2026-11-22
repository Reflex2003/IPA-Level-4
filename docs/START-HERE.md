# IPA Level 4: Start Here

## Current release

IPA now has a loopback-only Node.js Control Centre, a deterministic command layer, local PIN authentication, task/reminder storage, manually managed memory, diagnostics, capability policy, and user-triggered read-only ADB views. Runtime state belongs in ignored `var/`; no runtime data or secrets belong in Git.

The UI remains in English, while assistant conversation examples use Nairobi/Campus Sheng. The code has no third-party npm dependencies. The Devices page now scans ADB only after the user presses **Find connected devices** and then requires a phone selection before status checks.

If `npm start` reports that `127.0.0.1:3114` is already in use, IPA is already running. Keep using the open page, or stop the existing server in its terminal before starting another copy.

## Reading order

1. [README](../README.md) — run and verify the local app.
2. [Project Zero](project-zero/PROJECT-ZERO.md) — current scope and USB gate.
3. [Architecture](architecture/ARCHITECTURE.md) — implemented services and boundaries.
4. [Security architecture](architecture/security-architecture.md) — authentication, data, and disabled actions.
5. [Configuration guide](../configs/CONFIGURATION-GUIDE.md) — optional local settings.
6. [Milestones](MILESTONES.md) — honest status and remaining gates.
7. [Test plan](../tests/plans/TEST-PLAN.md) — PASS/MOCKED/PENDING distinctions.
8. [Machine-readable project state](project-state.json) — evidence matrix and manual gates.

## Runtime state

- `var/state/auth.json`: salted PIN verifier; never copy into Git.
- `var/state/memory.json`, `tasks.json`, `reminders.json`: local user data.
- `var/logs/audit.jsonl`: bounded local audit log.
- `IPA_MEMORY_PASSPHRASE`: enables encryption of relationship and explicitly sensitive memory entries.
- `IPA_PORT`: optional loopback port override.
- `IPA_DATA_DIR`: optional local directory for authentication, memory, tasks, reminders, and audit state; Project Zero sets this to its USB `data` folder.
- `IPA_ADB_PATH`: optional path to ADB.

For Android Chrome access over the USB debugging cable, use `npm run android:link`; remove the tunnel with `npm run android:unlink`. Both require an active ADB connection.

For the portable USB preview, follow [Project Zero](project-zero/PROJECT-ZERO.md). The preview uses the host's Node.js 24+ and requires `Ctrl+C` before unplugging the drive.

The web Control Centre and Android Workspace use the same eight-digit IPA access PIN. The app does not print or return it; `var/state/auth.json` stores only its salted scrypt verifier. Do not put API credentials into chat, screenshots, documentation, or version control.
Keep the memory passphrase stable: changing it does not re-encrypt existing protected entries.

## Boundaries

- ADB discovery is contacted only after the user presses **Find connected devices**; status and device-info checks require selecting a listed phone first. Raw target identifiers stay on the server and selection is cleared when IPA restarts. USB and wireless entries are labeled separately without showing their addresses.
- The Control Centre is installable as a mobile web app. Its service worker caches the public app shell only; phone actions still require an authenticated connection to the laptop server. This is not a native Android companion.
- Camera preview starts only after a button click and browser permission. Local frame checks run only on request; photo download requires its own button. Temporary stills are cleared when the preview stops.
- Cloud model calls require per-message confirmation; no automatic cloud escalation occurs. No general shell execution, filesystem mutation, arbitrary plugin execution, or phone data/control writes are enabled. The explicit ADB tunnel command only adds or removes the fixed local debug-port mapping.
- Browser speech synthesis is user-initiated. Browser speech recognition is not configured because its provider may process audio remotely.
- A local command response is not a generated model response. The Model Manager can connect to separately installed/configured Ollama, OpenAI, or Gemini models. No provider key or phone endpoint is preconfigured.
