# Project Zero specification: Local Status Dashboard

**Status:** Original read-only dashboard baseline approved. The owner explicitly authorized Project Zero packaging and implementation in the 2026-11-11 master prompt.

This specification remains the acceptance baseline for the original status dashboard. The later portable release and Control Centre scope are additive; the read-only device and privacy restrictions below still apply.

## User story

As the IPA owner, I want a small local dashboard that clearly shows whether the laptop environment and the phone connection are available, so I can understand the current state before using any future IPA capability.

## Purpose

Project Zero proves that IPA can communicate a simple, trustworthy local status. It does not control the phone, automate tasks, collect personal data, or require an internet service.

## Scope

The future dashboard will display these read-only states:

| Area | Values | Meaning |
| --- | --- | --- |
| IPA Core | Preparing, Available, Error | The local IPA service state |
| Laptop | Available, Unavailable, Unknown | Whether the local host check succeeds |
| Device Bridge | Not checked, Checking, Available, Unavailable, Error | The current connection check state for the phone bridge |
| Last check | Local date and time, or `Not checked yet` | When the user last initiated a status check |
| Check history | Up to five status results from the current dashboard session | A short, memory-only record of checks the user requested |

The dashboard will include one user-initiated action: **Check status**. It refreshes the displayed status only. It must not open Android settings, send shell commands, install software, modify files, transmit user content, or act in the background.

## Explicitly out of scope

- Phone control, automation, or background commands
- Sending messages, reading notifications, contacts, photos, files, location, or other personal data
- Cloud services, paid services, accounts, or remote access
- Persisting dynamic network endpoints, pairing information, tokens, or device serial numbers
- Autonomous periodic polling
- Writing status history to disk

## Privacy and safety requirements

1. The interface must show only the friendly label `Android mobile node`, not a raw serial number or network endpoint.
2. A check begins only after the user selects **Check status**.
3. The result must state what happened in plain language; an error must not be presented as a successful connection.
4. A connection error must offer a safe next step such as `Reconnect phone and try again`; it must not attempt a repair action automatically.
5. If status is unknown, the interface must say `Not checked yet` rather than guessing.
6. Check history must contain only its time and friendly result, keep at most five entries, and disappear when the dashboard restarts.

## Intended interaction

```text
Open local dashboard
  -> See initial state: Not checked yet
  -> Select Check status
  -> See Checking
  -> See Available, Unavailable, or Error with a plain-language note
```

## Acceptance criteria

| ID | Requirement |
| --- | --- |
| PZ-01 | Opening the dashboard does not initiate a phone connection check. |
| PZ-02 | Before a check, the dashboard displays `Not checked yet`. |
| PZ-03 | Selecting **Check status** visibly changes the bridge state to `Checking`. |
| PZ-04 | A successful check reports `Available` without displaying endpoints, secrets, or raw device identifiers. |
| PZ-05 | An unsuccessful check reports `Unavailable` or `Error` with a safe, plain-language next step. |
| PZ-06 | A status check performs no device-control action and makes no persistent change to the phone. |
| PZ-07 | The status display includes the local time of the completed check. |
| PZ-08 | The capability works without paid software or cloud accounts. |
| PZ-09 | The dashboard retains at most five memory-only check results and does not write a history file. |

## Decisions made for the current implementation

- Built-in Node.js HTTP service and browser interface; no third-party dependency.
- Loopback-only HTTP server, local PIN session, Origin/CSRF checks, and read-only ADB adapters.
- Status history remains in process memory; audit events are separately redacted and bounded.
- Node's built-in test runner with injected mock ADB functions.

Real phone behavior remains to be manually verified for both supported Android devices.
