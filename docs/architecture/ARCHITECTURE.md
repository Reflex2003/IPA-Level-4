# Architecture

## Runtime shape

```text
Browser (local Control Centre)
       | loopback HTTP + PIN session + CSRF
       v
src/server.js ─── IPA Core / intent parser ─── local services
       |                 |                    ├─ memory + tasks + reminders
       |                 |                    ├─ policy + model routing
       |                 |                    ├─ knowledge + plugin registry
       |                 |                    └─ events + audit + diagnostics
       └── user-triggered, read-only ADB ───── Android device
```

Node's built-in HTTP server serves static files and JSON APIs. The server binds to `127.0.0.1`; it does not listen on the LAN. The web app never receives raw ADB endpoint details. No dependency installation or large local model is required.

## Implemented modules

| Module | Responsibility | State |
| --- | --- | --- |
| `src/server.js` | Loopback API, static serving, request bounds, Host/Origin checks, CSP, route assembly | Implemented |
| `src/core/local-auth.js` | First-run random PIN, salted scrypt verifier, short-lived cookie sessions, CSRF, rate limit | Implemented; local same-user threat model |
| `src/core/ipa-core.js` | Deterministic command handling and bounded in-process conversation context | Implemented; not generative AI |
| `src/core/intent-parser.js` | Small allowlisted intents, confidence, multi-step safe sequence, refusal | Implemented; English command patterns |
| `src/core/memory-store.js` | CRUD/search/import/export; protected relationship/sensitive values | Implemented; optional passphrase |
| `src/core/task-service.js` | Persistent task records and status | Implemented; subtasks/dependencies not exposed in UI |
| `src/core/automation-service.js` | Persistent one-shot reminders; no command execution | Implemented; UI must remain open to surface due items |
| `src/core/permission-policy.js` | Capability catalog with high-risk capabilities disabled by default | Implemented |
| `src/core/model-router.js` | Local/cloud abstraction and privacy-first route decision | Interface only; no actual model adapter |
| `src/core/resource-governor.js` | CPU, memory, storage, process usage snapshot and conservative policy label | Basic local sampling; GPU telemetry unavailable |
| `src/core/knowledge-base.js` | Source-labelled local knowledge and explicit unknown responses | Minimal built-in source set |
| `src/core/plugin-registry.js` | Declarative listing of bundled capabilities | No dynamic plugin execution/install |
| `src/core/event-bus.js`, `audit-log.js` | Bounded in-process events and rotated, redacted local audit records | Implemented |
| `src/services/` | Existing status service and read-only ADB device overview | Implemented; physical hardware status pending |

## Request flow

1. Browser loads static assets and checks whether its local PIN session is active.
2. Login sets an HttpOnly, SameSite=Strict cookie and returns a per-session CSRF token.
3. API requests require loopback source, accepted local Host, authenticated session; writes also require same Origin and the CSRF token.
4. Command parsing maps only the documented local intents. Unknown and external/destructive requests are declined without execution.
5. ADB calls occur only from explicit status/device buttons or matching commands.

## Data flow

Runtime JSON data and logs are written under ignored `var/`. State mutations for a given JSON file are serialized within the server process and committed with temp-file + rename, preventing overlapping requests from overwriting each other. This is not a cross-process file lock; run one IPA server against a given `var/` directory. The PIN verifier is salted and does not contain the PIN. Relationship memories and user-flagged sensitive memories use AES-256-GCM when `IPA_MEMORY_PASSPHRASE` is set; without it, sensitive writes are refused. Other categories are plain local JSON and should not contain secrets. User data is never automatically sent to a model or web service.

## Deferred design

Web access/provider allowlists, secure Windows actions, Android companion and authenticated handoff, voice identification, speech recognition, face/object recognition, phoneme/viseme lip-sync, independently sandboxed plugins, and removable-media identity/encryption require separate adapters and threat review. Project Zero USB remains the final phase.
