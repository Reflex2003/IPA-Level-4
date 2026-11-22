# IPA Runtime Architecture

## Purpose and current boundary

IPA is a local-first Windows control centre with a browser interface and a Node.js runtime. The laptop runtime currently binds to loopback only. A phone can reach it through the explicit USB ADB reverse tunnel; this is a relay to the laptop, not an independent or peer-to-peer runtime. Static pages can be cached for display, but live APIs require the laptop runtime.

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
```

The model manager is the only model registry/router. `src/core/model-manager.js` owns model records, task preferences, local-first selection, and optional same-provider-class fallback. `src/adapters/model-adapters.js` holds provider-specific HTTP shapes behind one interface. `src/core/model-secret-store.js` keeps Windows API keys in DPAPI-protected files, with environment-variable fallback for OpenAI and Gemini. The UI never reads a secret value back.

## Security and privacy

- The server listens on `127.0.0.1`; it does not expose an unauthenticated LAN service.
- Sign-in uses the configured Project Zero PIN the configured Project Zero PIN, stored at rest only as a salted scrypt verifier. Failed attempts are rate limited. Test applications may inject a separate PIN.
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
| Capabilities | Registry-backed fuzzy search; device capability manager only reports evidence supplied by an adapter | Search does not create an integration. Bluetooth adapter is currently read-only on Windows |
| Permissions | Central capability permission policy and local session/CSRF gates | OS-level approvals still need native adapters and user approval |
| Automation | Persistent one-shot reminders and task records | No general triggers, workflows, background jobs, or remote-device actions |
| UI | Category navigation, model manager, search, avatar states, four theme choices, static offline shell | Visual checks on every physical display are still needed; avatar is currently in the web shell |

## Model setup

1. Open **Intelligence → Models** and add an Ollama, OpenAI, or Gemini model.
2. For local Ollama on the laptop, the default endpoint is `http://127.0.0.1:11434`.
3. For a phone-hosted Ollama over authorized USB debugging, run `npm run android:ollama:link`, keep Ollama running on the phone's local port 11434, then use `http://127.0.0.1:11435` as its endpoint in the Model Manager. The helper forwards a host-local TCP port to the selected phone and requires an unambiguous USB device. Remove it with `npm run android:ollama:unlink`. For Wi-Fi instead, configure a trusted private-LAN endpoint and explicitly allow unencrypted HTTP.
4. For OpenAI or Gemini, provide an API key in the password field. On Windows it is encrypted for the current Windows account using DPAPI; environment variables remain supported. Test the connection before using the model.
5. Choose a configured model in Chat. Cloud requests require the per-message consent checkbox. Search grounding is available only for Gemini.

## Device and distributed operation

The device mesh persists reported metadata such as OS version, health, battery, runtime status, tools, capabilities, trust, and permissions. Missing reports remain unknown; the registry does not invent phone identity or hardware state. Existing ADB discovery intentionally avoids returning serials or network endpoints to the browser. The current phone path is laptop-hosted and USB-relayed. Android companion installation, cryptographic device identity, authenticated peer-to-peer transport, sync/conflict handling, and phone-hosted IPA Core are not implemented. Therefore laptop-off operation is limited to browser-cached static pages and capabilities hosted independently by the phone OS; it is not a second IPA runtime.

## UI and presence

The main navigation groups existing views under Intelligence, Devices, Media, Automation, System, and Security. On small screens, categories use a three-column row and open links in a viewport-level panel. Search reads the capability registry and ranks exact prefixes, word prefixes, substrings, and ordered-character matches. The supported short aliases include `bl` (Bluetooth), `me` (Media), `se` (Permissions/Security), and `qw` (models/Qwen); unsupported integrations such as YouTube are intentionally not registered. Four themes are offered: Forest, Arctic, Graphite, and AMOLED. The avatar state is set through shared runtime helpers for chat activity, but it is not synchronized to other devices.

## Tests and operation

Run `npm test` from the project directory. `npm start` launches the loopback server; keep a single process per data directory. State and audit files live under ignored `var/`. The phone web view is available only while the laptop server and authorized USB reverse tunnel are active. The system does not make destructive filesystem changes, unrestricted shell calls, silent Bluetooth pairing, or hidden Android access.

## Remaining Project Zero gates

1. Native Android companion and device-approved permissions.
2. Signed, encrypted multi-device pairing and peer transport, including revocation and reconnect behavior.
3. Per-device capability adapters for camera, microphone, files, notifications, Bluetooth writes, and OS operations.
4. Workflow automation with explicit sensitive-action approval, durable history, retries, and monitoring.
5. Functional model streaming, embeddings, tool-calling policy, and consent-controlled memory context.
6. Physical verification on Spark 50 and Galaxy A03, plus visual audit across desktop and phone sizes.
7. Updated and rendered Project Book after architecture status is confirmed.

Until these gates are completed, IPA is a useful local-first foundation and control centre, not a finished distributed personal operating layer.
