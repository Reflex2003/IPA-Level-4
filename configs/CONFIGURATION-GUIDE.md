# Configuration guide

## Policy

Configuration is read from process environment variables. Secrets and device-specific connection values must not be committed.

## Planned categories

| Category | Examples | Storage expectation |
| --- | --- | --- |
| Runtime | `IPA_PORT` | Defaults to loopback port 3114 |
| Device | `IPA_ADB_PATH` | Optional local path to ADB; never logs its output raw |
| Security | Project Zero PIN | Fixed configured PIN; salted verifier stored locally |
| Storage | `IPA_DATA_DIR` | Optional directory for local authentication, user state, and logs |
| Security | `IPA_MEMORY_PASSPHRASE` | Optional key material for protected memory; never log or commit |
| Models | `OPENAI_API_KEY`, `GEMINI_API_KEY` | Optional server-side fallback credentials; prefer the secure Model Manager form |

## Project Zero runtime setting

The local dashboard listens only on `127.0.0.1` by default. It uses port `3114`; a local user may change it for one run with the `IPA_PORT` environment variable. This setting must never be used to expose the dashboard to a network without a later design review.

For the Android read-only status check, the dashboard uses the standard Android SDK location inside the current Windows user's local application-data folder. If Android SDK tools are installed somewhere else in the future, set `IPA_ADB_PATH` for that one run to the full location of `adb.exe`. Do not record a personal user path in versioned project files.

## PowerShell example

Set a value in the current terminal before starting IPA:

```powershell
$env:IPA_MEMORY_PASSPHRASE = "a-different-private-passphrase"
npm start
```

The values disappear when that terminal closes. For durable environment variables, use Windows Environment Variables settings. Do not paste a passphrase into chat or commit a `.env` file. The configured Project Zero PIN is the configured Project Zero PIN; it is not printed, and only a salted verifier is stored. Provider credentials can instead be entered under Intelligence > Models; on Windows they are protected with DPAPI.

## Rules

- Do not put real credentials in templates.
- Use placeholders in documentation.
- A private-LAN Ollama endpoint requires an explicit trust confirmation and uses unencrypted HTTP; use only a trusted private network.
- Never bind IPA to `0.0.0.0` or forward its port.
- Record configuration changes in the architecture and changelog.
