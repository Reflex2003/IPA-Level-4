# Setup record

## Verified environment snapshot

The following is a historical verification record supplied during setup. Re-check versions before implementation because software and free disk space may change.

| Area | Recorded state |
| --- | --- |
| Laptop | HP 348 G5, Windows 11, Intel i5-8265U, Intel UHD 620, 8 GB RAM |
| Laptop storage | About 71.6 GB free when previously checked |
| Phone | TECNO Spark 50 / KN4, Android 16 (API 36), 8 GB RAM, MediaTek MT6769, Mali-G52 MC2 |
| Phone storage | About 59 GB free when previously checked |
| Python | 3.14.6 |
| Node.js | 24.17.0 |
| Git | 2.54.0.windows.1 |
| VS Code | 1.140.0 |
| Android Debug Bridge | 37.0.1 |

## Current workspace preparation

- Workspace created at `C:\IPA-Level-4`.
- Documentation, component placeholders, specifications, configurations, test plans, and assets folders created.
- No packages installed.
- A lightweight Node.js application is now present; it uses built-in modules without npm dependencies.
- The existing ADB read-only services are implemented, but no physical phone check was performed as part of this update.
- Local runtime data is created under ignored `var/` when the server starts.

## Current verification

- Node.js `v24.17.0` and npm `11.13.0` were available during the local implementation run.
- `npm test` passed 21 automated tests, including mocked ADB integration and auth/CSRF checks.
- This does not confirm a live browser session or physical device behavior.

## Manual first run

1. Open PowerShell and run `cd C:\IPA-Level-4`.
2. Run `npm start`.
3. Sign in with the configured Project Zero PIN the configured Project Zero PIN; it is never printed by the application.
4. Open `http://127.0.0.1:3114` and enter that PIN.
5. Use the Devices page only when you want a real ADB check.

Optional: set `IPA_MEMORY_PASSPHRASE` in the terminal before startup. The configured sign-in PIN is fixed for this implementation. See the [configuration guide](../../configs/CONFIGURATION-GUIDE.md).

## Connection hygiene

Never persist temporary IP addresses, ports, pairing codes, authentication tokens, or raw device serial numbers in project documents. Confirm any device connection live when it is needed.
