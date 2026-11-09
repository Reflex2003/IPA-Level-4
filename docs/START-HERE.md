# IPA Level 4: Start Here

## Current release

IPA now has a loopback-only Node.js Control Centre, a deterministic command layer, local PIN authentication, task/reminder storage, manually managed memory, diagnostics, capability policy, and user-triggered read-only ADB views. Runtime state belongs in ignored `var/`; no runtime data or secrets belong in Git.

The UI remains in English, while assistant conversation examples use Nairobi/Campus Sheng. The code has no third-party npm dependencies.

## Reading order

1. [README](../README.md) — run and verify the local app.
2. [Project Zero](project-zero/PROJECT-ZERO.md) — current scope and USB gate.
3. [Architecture](architecture/ARCHITECTURE.md) — implemented services and boundaries.
4. [Security architecture](architecture/security-architecture.md) — authentication, data, and disabled actions.
5. [Configuration guide](../configs/CONFIGURATION-GUIDE.md) — optional local settings.
6. [Milestones](MILESTONES.md) — honest status and remaining gates.
7. [Test plan](../tests/plans/TEST-PLAN.md) — PASS/MOCKED/PENDING distinctions.

## Runtime state

- `var/state/auth.json`: salted PIN verifier; never copy into Git.
- `var/state/memory.json`, `tasks.json`, `reminders.json`: local user data.
- `var/logs/audit.jsonl`: bounded local audit log.
- `IPA_PIN`: optional 8–64 character sign-in override, set before startup.
- `IPA_MEMORY_PASSPHRASE`: enables encryption of relationship and explicitly sensitive memory entries.
- `IPA_PORT`: optional loopback port override.
- `IPA_ADB_PATH`: optional path to ADB.

The first-run PIN is printed once to the terminal. If lost, start with `IPA_PIN` set to a new value. Do not put credentials into chat, screenshots, documentation, or version control.
Keep the memory passphrase stable: changing it does not re-encrypt existing protected entries.

## Boundaries

- ADB is contacted only after the user requests a status/device check.
- Camera preview starts only after a button click and browser permission; it is not recorded or uploaded by IPA.
- No automatic relationship inference, cloud escalation, external web fetch, shell execution, filesystem mutation, arbitrary plugin execution, or device write operation is enabled.
- Browser speech synthesis is user-initiated. Browser speech recognition is not configured because its provider may process audio remotely.
- A local command response is not a generated model response. No model is installed or configured by this project.
