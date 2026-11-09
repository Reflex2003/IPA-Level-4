# Problems and fixes register

## Current status

The local MVP's automated suite passes. Physical hardware and browser-dependent features remain pending. Record new reproducible faults here with their test evidence.

## Known operational considerations

| Area | Consideration | Safe response |
| --- | --- | --- |
| Wireless ADB | Connection endpoint may change or disappear | Reconnect and verify live; do not record the endpoint permanently |
| Limited laptop memory | 8 GB RAM may constrain heavy simultaneous tooling | Start only services required for the active test |
| Software drift | Tool versions may change after this snapshot | Re-verify before dependency or framework decisions |
| Android permissions | Mobile actions may need user confirmation | Define consent and recovery behavior before implementation |
| Local auth reset | PIN is not recoverable from its salted verifier | Set a new `IPA_PIN` before startup; preserve `var/state/` backups |
| Sensitive memory | Encryption depends on a user-provided passphrase | Configure `IPA_MEMORY_PASSPHRASE`; without it sensitive writes are blocked |
| Reminder delivery | No background service or OS notification adapter | Keep Control Centre open; due items appear in the page |
| Browser speech | Boundary events vary by browser voice | Treat mouth animation as word-boundary approximation, not phoneme-accurate lip-sync |

## Issue template

`Date | Component | Symptom | Reproduction | Impact | Fix | Verification | Follow-up`
