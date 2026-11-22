# Project Zero Architecture Revision Record

This revision consolidates model configuration into one Model Manager and one provider adapter interface. The older stand-alone model router and duplicate model/agent manager were removed; compatibility API paths now delegate to the single registry and persistent agent registry. The obsolete model registration panel and its handlers were removed.

The model path is now:

```text
Chat -> IPA Core session context -> Model Manager privacy/task route -> adapter -> provider
```

Provider support is Ollama's native chat API, OpenAI's Responses API, and Gemini generateContent with optional Google Search grounding. Local Ollama is preferred by default. Sending content to a cloud provider requires a per-message user choice. OpenAI/Gemini credentials are stored separately from model metadata and are protected with Windows DPAPI when running on Windows; the UI only reports whether a key is present.

The device mesh now persists metadata reported by adapters, including OS version, battery state, health, runtime status, and available tools. The prior `mediaAccess` registration reference error is fixed. Registry search supports ordered character matching and explicit short aliases, with only implemented capabilities listed. Bluetooth is honestly described as inspection/listing on the current Windows adapter, not remote control.

Project Zero and the Android Workspace use the same eight-digit access PIN. Only a salted scrypt verifier is written to `var/state/auth.json`; the PIN is not returned by APIs or written to diagnostics. A previously saved verifier is replaced on next server start by the configured PIN. Authentication throttling and per-session CSRF remain enabled.

The mobile navigation popover no longer sits inside a horizontally scrolling container, which clipped its contents on phone screens. Theme choices are reduced to Forest, Arctic, Graphite, and AMOLED. The existing avatar is a web-interface presentation state and does not synchronize across devices.

## Explicitly incomplete

The laptop runtime remains loopback-only. The native Android app now provides local memory/tasks and action history, phone status, selectable system-camera launches, voice controls, Bluetooth status, on-demand hardware tests, four themes, and Ollama/OpenAI/Gemini chat with Android Keystore-protected API keys and per-message cloud consent. A localhost-only WebView can open the full laptop web workspace through the explicit ADB reverse tunnel. That provides the laptop feature set inside the APK while the laptop is online, but does not create an offline native copy or peer network. ADB relay is still not a device mesh transport. There is no authenticated peer-to-peer link, encrypted synchronization, remote write protocol, or live cross-device capability execution. Generic registry entries are not proof that hardware functions work. Native in-app camera controls and broad Bluetooth actions remain unfinished. Automation remains reminders/tasks; it does not run arbitrary workflows. Model image input, streaming, embeddings, and tool execution are unsupported; capability fields are metadata only.
