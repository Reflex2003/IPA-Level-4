# IPA Runtime Architecture

## Purpose and current boundary

IPA has a loopback-only Windows control centre and an Android APK with local functions plus a Workspace screen that opens the web control centre over an explicit ADB reverse tunnel. The native screens keep their own local memory/tasks and use approved Android features. The Workspace still needs the laptop server; the ADB tunnel is a local relay, not peer networking or offline synchronization.

## Runtime flow

```text
Browser / installed web app
  -> local session + CSRF + same-origin checks
  -> Node HTTP API (127.0.0.1)
  -> IPA Core
      -> local command parser and session context
      -> Model Manager -> provider adapter -> Ollama / OpenAI / Gemini
      -> Memory, tasks, reminders, agents, capabilities
      -> permission policy, device registry, ADB read-only adapter
      -> event and audit records

Native Android app (separate application process)
  -> local SQLite + Android Keystore
  -> Android status/sensors and user-started speech/camera intents
  -> optional Ollama HTTP endpoint (for example laptop loopback through ADB reverse)
```

The model manager is the only model registry/router. `src/core/model-manager.js` owns model records, task preferences, local-first selection, and optional same-provider-class fallback. `src/adapters/model-adapters.js` holds provider-specific HTTP shapes behind one interface. `src/core/model-secret-store.js` keeps Windows API keys in DPAPI-protected files, with environment-variable fallback for OpenAI and Gemini. The UI never reads a secret value back.

## Security and privacy

- The server listens on `127.0.0.1`; it does not expose an unauthenticated LAN service.
- Sign-in uses the shared eight-digit IPA access PIN, stored at rest only as a salted scrypt verifier. Failed attempts are rate limited. Test applications may inject a separate PIN.
- API writes require a valid session, same-origin request, and CSRF token. High-risk actions remain disabled unless their permission is separately granted.
- Cloud model messages are only sent after the user selects a cloud provider and checks per-message remote consent. Local commands stay local. Personal memory is excluded by default; the chat interface can include relevant non-sensitive entries for one message after an explicit opt-in.
- Ollama plain HTTP is limited to loopback by default. A private-LAN endpoint requires the user to explicitly trust it; traffic on that network is not encrypted.
- Logs contain model identifiers and outcomes, not prompts or API keys. Do not put secrets into ordinary memory or project files.
- A trusted device record does not itself grant every capability. Reported capability, trust, connection, and permission are distinct fields.

## Implemented components

| Area | Current implementation | Limit |
|---|---|---|
| Core | Allowlisted local commands, bounded in-process conversation context, safe refusal | No general OS command execution or autonomous model tool execution |
| Models | Ollama chat/discovery, OpenAI Responses, Gemini chat and optional Search grounding; registry, edit/test/default/task routes | Vision, streaming, embeddings, and model-triggered tool execution are unsupported; checkboxes record provider metadata only |
| Memory | Local CRUD/search; sensitive values encrypted when a passphrase is configured | Not automatically fused into model prompts; state backup is separate |
| Agents | Persistent in-process registry and selection/delegation records | No separate agent processes or autonomous permissioned tools |
| Devices | Persistent generic device mesh; ADB discovery uses opaque temporary selections; Android status/info remains read-only | No signed remote companion protocol, peer links, automatic identity attestation, or cross-device writes |
| Android app | Local memory/tasks/history and device tests; model setup; plus a **Workspace** WebView for the full laptop web UI over the explicit ADB localhost relay | Native local screens still do not mirror every web feature offline. No trusted pairing/sync, arbitrary app control, background capture/listening, or cross-device operations |
| Capabilities | Registry-backed fuzzy search; device capability manager only reports evidence supplied by an adapter | Search does not create an integration. Bluetooth adapter is currently read-only on Windows |
| Permissions | Central capability permission policy and local session/CSRF gates | OS-level approvals still need native adapters and user approval |
| Automation | Persistent one-shot reminders and task records | No general triggers, workflows, background jobs, or remote-device actions |
| UI | Category navigation, model manager, search, avatar states, four theme choices, static offline shell | Visual checks on every physical display are still needed; avatar is currently in the web shell |

## Model setup

1. Open **Intelligence → Models** and add an Ollama, OpenAI, or Gemini model.
2. For local Ollama on the laptop, the default endpoint is `http://127.0.0.1:11434`.
3. To use laptop-hosted Ollama from the native phone app over authorized ADB, run `npm run android:ollama:phone-link:spark`; configure the app endpoint as `http://127.0.0.1:11434`. Remove the relay with `npm run android:ollama:phone-unlink:spark`.
4. For phone-hosted Ollama in the laptop web app over authorized USB debugging, run `npm run android:ollama:link`, keep Ollama running on the phone's local port 11434, then use `http://127.0.0.1:11435` in the Model Manager. Remove it with `npm run android:ollama:unlink`. For Wi-Fi instead, configure a trusted private-LAN endpoint and explicitly allow unencrypted HTTP.
5. For OpenAI or Gemini, provide an API key in the password field. On Windows it is encrypted for the current Windows account using DPAPI; environment variables remain supported. Test the connection before using the model.
6. Choose a configured model in Chat. Cloud requests require the per-message consent checkbox. Search grounding is available only for Gemini.

## Device and distributed operation

The device mesh persists reported metadata such as OS version, health, battery, runtime status, tools, capabilities, trust, and permissions. A read-only network manager reports local interface and Tailscale state; it does not log in, change routes, or authorize devices. Missing reports remain unknown; the registry does not invent phone identity or hardware state. The Android app has a hardware test screen and a localhost-only WebView workspace; camera capture is delegated to the system camera in native screens, Bluetooth controls are limited to status/pair-list/Android settings, and only installed Android APIs are used. Web camera/microphone access inside the WebView is restricted to the local IPA origin and still requires Android permission. There is no cryptographic shared identity, pairing, authenticated peer transport, sync/conflict handling, or remote write protocol. Existing ADB discovery intentionally avoids returning serials or network endpoints to the browser. Tailscale detection is not itself a trusted IPA peer network.

## UI and presence

The main navigation groups existing views under Intelligence, Devices, Media, Automation, System, and Security. On small screens, categories use a three-column row and open links in a viewport-level panel. Search reads the capability registry and ranks exact prefixes, word prefixes, substrings, and ordered-character matches. The supported short aliases include `bl` (Bluetooth), `me` (Media), `se` (Permissions/Security), and `qw` (models/Qwen); unsupported integrations such as YouTube are intentionally not registered. Four themes are offered: Forest, Arctic, Graphite, and AMOLED. The avatar state is set through shared runtime helpers for chat activity, but it is not synchronized to other devices.

## Tests and operation

Run `npm test` from the project directory. `npm start` launches the loopback server; keep a single process per data directory. State and audit files live under ignored `var/`. The phone web view is available only while the laptop server and authorized USB reverse tunnel are active. The system does not make destructive filesystem changes, unrestricted shell calls, silent Bluetooth pairing, or hidden Android access.

## Remaining Project Zero gates

1. Expand native Android feature parity, including native camera preview/control, and verify it physically on each supported phone.
2. Signed, encrypted multi-device pairing and peer transport, including revocation and reconnect behavior.
3. Per-device capability adapters for camera, microphone, files, notifications, Bluetooth writes, and OS operations.
4. Workflow automation with explicit sensitive-action approval, durable history, retries, and monitoring.
5. Functional model streaming, embeddings, tool-calling policy, and consent-controlled memory context.
6. Physical verification on Spark 50 and Galaxy A03, plus visual audit across desktop and phone sizes.
7. Updated and rendered Project Book after architecture status is confirmed.

Until these gates are completed, IPA is a useful local-first foundation and control centre, not a finished distributed personal operating layer.
