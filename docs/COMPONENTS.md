# Component register

## Component register

| Folder | Planned purpose | Implementation state |
| --- | --- | --- |
| `src/core/` | Request coordination, auth, memory, intent, tasks, reminders, policy, events, audit, routing | Implemented local MVP; same-process JSON mutations are serialized |
| `src/services/` | Read-only ADB status and device overview | Implemented; hardware verification pending |
| `public/` | Web Control Centre | Implemented; local browser verification pending |
| `components/ipa-core/` | Future independently packaged core | Reserved; logic currently lives in `src/core/` |
| `components/device-bridge/` | Future authenticated companion-device adapter | Reserved; only read-only ADB adapter exists |
| `components/automation/` | Future approved OS action adapters | Reserved; reminders only are implemented |

## Deferred shared contracts

- Request and response schema
- Authentication and permission model
- Device capability declaration
- Error and health status vocabulary
- Audit event format

The existing local API uses JSON and small module contracts. Cross-device, plugin, and externally callable contracts remain undefined until their authentication and threat models are reviewed.
