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
| PIN authentication | Hash-at-rest, session expiry, sign-in rate limit | PASS |
| API boundary | Auth, CSRF, loopback Host checks, bounded server routes | PASS; ADB mock |
| Memory | Persistence, search, update/delete, encryption and locked behavior | PASS |
| Concurrent local state writes | Concurrent memory/task/reminder creation and one-time due reminder claiming | PASS |
| Tasks/reminders | Validation, persistence, status update, one-shot due behavior | PASS |
| Intent/permissions | Allowlisted parsing, multi-step refusal, disabled capabilities | PASS |
| Model/privacy routing | Local/private choices; cloud not selected implicitly | PASS |
| Knowledge/plugins | Source trust labels; external code execution disabled | PASS |

## Manual checks still required

| Check | State | Notes |
| --- | --- | --- |
| Open the dashboard in the user's browser | PENDING | Requires user to start `npm start` and enter the first-run PIN |
| Real TECNO Spark 50 ADB check | PENDING | A real ADB connection and explicit user button press are required |
| Real Samsung A03 Core ADB check | PENDING | A real ADB connection and explicit user button press are required |
| Camera preview | PENDING | User click, browser permission and physical camera required |
| Browser speech / boundary timing | PENDING | Behavior varies by installed browser voice and OS |
| Offline and restart recovery | PENDING | Verify the app's behavior on the actual HP laptop |
| USB portability | NOT STARTED | Final phase only, after laptop and Android stability is demonstrated |

## Evidence rules

- **PASS** means the named test actually ran and passed.
- **MOCKED** means hardware or provider calls were simulated.
- **PENDING** means no test result exists yet or a manual/hardware action is required.
- Never describe a mocked ADB response as a physical device test.
- Do not record PINs, passphrases, API keys, dynamic endpoints, or private identifiers in test output or docs.
