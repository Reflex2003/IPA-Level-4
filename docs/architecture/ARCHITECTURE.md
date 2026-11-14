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
| `src/core/study-service.js` | Local user-authored flashcards, spaced review, and weak-topic summary | Partial; no model-generated explanations |
| `src/core/automation-service.js` | Persistent one-shot reminders; no command execution | Implemented; UI must remain open to surface due items |
| `src/core/permission-policy.js` | Capability catalog with high-risk capabilities disabled by default | Implemented |
| `src/core/device-capability-manager.js` | Device profiles, reported capability states, trust/connection separation, provider selection | Foundation implemented; Android capabilities remain unknown until a trusted adapter reports them |
| `src/core/vision-session-service.js` | Explicitly authorized, expiring vision-session boundary over injected providers | Session contract implemented; no provider is connected; existing browser preview is separate |
| `src/core/game-agent.js` | Mode/skill preflight, device/resource gates, adapter readiness | Foundation implemented; no game skill, screen observer, decision engine, or input adapter is connected |
| `public/vision-engine.js` | Local pixel metrics for brightness, contrast, dark/clipped regions, and edge change | Implemented for user-requested browser frames; no recognition model |
| `src/core/model-router.js` | Local/cloud abstraction and privacy-first route decision | Interface only; no actual model adapter |
| `src/core/resource-governor.js` | CPU, memory, storage, process usage snapshot and conservative policy label | Basic local sampling; GPU telemetry unavailable |
| `src/core/knowledge-base.js` | Source-labelled local knowledge and explicit unknown responses | Minimal built-in source set |
| `src/core/plugin-registry.js` | Declarative listing of bundled capabilities | No dynamic plugin execution/install |
| `src/core/event-bus.js`, `audit-log.js` | Bounded in-process events and rotated, redacted local audit records | Implemented |
| `src/services/` | Existing status service and read-only ADB device overview | Implemented; physical hardware status pending |
| `src/services/adb-target-service.js` | User-triggered ADB discovery and in-memory selected target; serials stay server-side | Implemented; physical UI recheck pending |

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

## Device senses, vision, photography, and games

`GET /api/device-capabilities` exposes a small, authenticated profile registry. Each capability uses one of `supported`, `unsupported`, `restricted`, `unavailable`, or `unknown`, with authorization recorded separately. Selection requires a trusted online device and an explicitly reported capability. The current Android node is an unverified placeholder, so its camera, screen, microphone, sensors, location, and controls remain unknown. ADB connectivity alone does not establish trust or prove those capabilities.

`src/core/vision-session-service.js` defines provider-backed sessions with a purpose, requesting device, vision device, explicit authorization, expiration, and no image retention by default. The API reports session/provider status; it cannot start a session until a trusted device profile and provider are supplied. The browser camera preview remains explicitly user-started and is not yet routed through this server-side session boundary. Its new local photo helper reports only browser-exposed track settings and simple pixel metrics; still capture and download each require a separate click, and stopping the camera clears the in-page still.

The same vision provider boundary is intended to serve scene understanding, photography, screen observation, and game observation. The browser photo helper measures average brightness, contrast, very dark pixels, clipped highlights, and edge change locally. These are basic indicators, not subject detection or a reliable focus/composition score. Expert photography remains partial: hardware capability discovery → authorized scene/composition analysis → supported camera strategy → user-approved capture/review is not yet connected across devices.

`src/core/game-agent.js` currently performs a read-only preflight for Assist, Co-Pilot, and Autonomous modes. It checks user authorization, trusted device state, reported screen capability, registered game skill, available adapters, and the resource governor. No game detection, vision, strategy, touch input, anti-cheat interaction, or gameplay automation is connected; all modes report unavailable until those dependencies exist. Game-specific skills are trusted bundled adapters only; external plugin execution remains disabled.

The new state APIs (`/api/device-capabilities`, `/api/vision`, `/api/game-agent`) are authenticated read-only routes and do not contact Android. `GET /api/adb/devices` contacts ADB only after the user presses **Find connected devices**; it returns opaque, short-lived choices and model/version/transport labels, never serials or network endpoints. Duplicate models on USB and wireless are distinguished with safe transport labels and temporary list numbering. Selecting a phone is a CSRF-protected local state change held in server memory only. Status and device-info checks require an explicit selection and use the selected target for every command. Capability discovery and physical hardware checks remain separate evidence gates.

The web Control Centre is installable as a mobile web app. Its service worker caches only static public assets and an offline notice; it explicitly bypasses every `/api/` request, so sessions and personal records are not stored in the offline cache. The laptop server remains necessary for live controls, and no native Android companion is present.
