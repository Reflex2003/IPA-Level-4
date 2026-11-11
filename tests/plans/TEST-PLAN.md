# Test plan

## Automated suite

Run from `C:\IPA-Level-4`:

```powershell
npm test
```

Tests use Node's built-in test runner and temporary directories. They do not require a phone, internet connection, model download, microphone, camera, or third-party package.

| Area | Automated coverage | Evidence label |
| --- | --- | --- |
| ADB status/device overview | Success, unavailable/error, safe response fields | MOCKED |
| ADB target picker | Opaque choices, safe USB/wireless labels, in-memory selection, stale-target rejection, server-side serial use, and no chat ADB call before selection | PASS (mock ADB) |
| PIN authentication | Hash-at-rest, session expiry, sign-in rate limit | PASS |
| API boundary | Auth, CSRF, loopback Host checks, bounded server routes | PASS; ADB mock |
| Memory | Persistence, search, update/delete, encryption and locked behavior | PASS |
| Concurrent local state writes | Concurrent memory/task/reminder creation and one-time due reminder claiming | PASS |
| Server restart recovery | Tasks, memory, and reminders persist; previous in-memory sessions expire | PASS (isolated temporary state) |
| Tasks/reminders | Validation, persistence, status update, one-shot due behavior | PASS |
| Intent/permissions | Allowlisted parsing, multi-step refusal, disabled capabilities | PASS |
| Model/privacy routing | Local/private choices; cloud not selected implicitly | PASS |
| Knowledge/plugins | Source trust labels; external code execution disabled | PASS |
| Device capability profiles | Unknown defaults, trust/authorization separation, and trusted provider selection | PASS (unit tests) |
| Vision sessions | Explicit authorization, verified capability, expiry, and provider shutdown | PASS (mock provider) |
| Vision image metrics | Brightness, contrast, dark/clipped pixel and edge-change measures | PASS (synthetic frames) |
| Game Agent | Read-only mode preflight reports missing hardware/adapters | PASS (unit test) |
| Capability/vision/game status APIs | Authenticated read-only routes do not contact Android | PASS (server test) |
| Offline app shell | Installable manifest, static shell cache, offline fallback, and explicit API cache bypass | PASS (automated source/manifest tests) |
| Android reverse tunnel | Unique USB selection, fixed-port ADB reverse, verification, removal, and ambiguity refusal | PASS (mock tests); live tunnel restored after USB reconnect; owner confirmed phone dashboard sign-in |

## Manual checks still required

| Check | State | Notes |
| --- | --- | --- |
| Open the dashboard in the user's browser | PASS | Checked 2026-11-11; local sign-in and help response worked |
| Real TECNO Spark 50 ADB check | PASS (direct service); UI PENDING | The new picker discovered three TECNO KN4 / Android 16 entries (one USB, two wireless). Selecting USB and running read-only status and device-info both succeeded; restart IPA to verify the same flow in Devices. Do not record temporary endpoints or pairing codes. |
| Real Samsung A03 Core ADB check | PENDING | A real ADB connection and explicit user button press are required |
| Camera preview | PASS | Started and stopped in Chrome on 2026-11-11; no recording/upload |
| Photo helper with physical camera | PENDING | Browser capability report, grid, frame check, still review/save and stop-time cleanup need live UI verification after IPA restart |
| Mobile app install/sign-in | PENDING | After restart, use Android Chrome at `http://127.0.0.1:3114`; tunnel is prepared; sign in manually and confirm no private API data is cached |
| Vision session provider | PENDING | Contract tests use a mock provider; no physical camera provider is connected to IPA's shared session service |
| Photography analysis/capture | PARTIAL | Browser still capture and basic pixel metrics are implemented; no scene recognition, Android camera profile, or reliable subject/focus/composition review |
| Game Agent | PARTIAL | Preflight and unavailable-mode reporting are tested; no game skill, screen observer, input, or verification adapter exists |
| Browser speech / boundary timing | PARTIAL | Speech synthesis start/stop worked; boundary timing remains unverified |
| Offline and restart recovery | PARTIAL | Isolated restart test passed; actual laptop offline/restart recovery remains pending |
| USB portability | PARTIAL PASS | Preview.3 integrity and isolated login/health/shell/feature/Mission API checks passed; launcher and second host remain manual |
| Mission Mode | PASS (plan-only scope) | Persistent steps/checkpoints, validation and completion lock tested; no external/system actions are available |

## Evidence rules

- **PASS** means the named test actually ran and passed.
- **MOCKED** means hardware or provider calls were simulated.
- **PARTIAL** means the named check has evidence, with a stated part still unverified.
- **BLOCKED** means the attempted manual check could not proceed and needs a specific user-side fix.
- **NOT STARTED** means no implementation exists yet.
- **PENDING** means no test result exists yet or a manual/hardware action is required.
- Never describe a mocked ADB response as a physical device test.
- Do not record PINs, passphrases, API keys, dynamic endpoints, or private identifiers in test output or docs.


## Spark 50 physical connection — 2026-11-11

- PAIRING: user reports Wireless Debugging pairing completed.
- TARGETED ADB: the current connection responded to read-only model/version commands.
- HISTORICAL ISSUE: the older IPA process issued ADB commands without selecting a target, which failed with multiple connected entries.
- NEW SERVICE CHECK: the picker classified one USB and two wireless entries without exposing their identifiers. USB selection, read-only connection status, and device-info (TECNO KN4 / Android 16) all passed directly against the phone.
- NEXT: restart IPA and verify the browser picker/check flow. Do not record temporary endpoints or pairing codes.
