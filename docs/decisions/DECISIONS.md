# Project decisions

| ID | Decision | Status | Rationale |
| --- | --- | --- | --- |
| ADR-001 | Use `C:\IPA-Level-4` as the workspace root | Accepted | Clear, short Windows path dedicated to the project |
| ADR-002 | Start documentation before application code | Accepted | Keeps early architecture and scope deliberate |
| ADR-003 | Follow a zero-cost baseline | Accepted | The user requested no paid software |
| ADR-004 | Treat Wireless ADB as development/debug support only | Accepted | It is a dynamic, temporary local connection and not a stable product protocol |
| ADR-005 | Keep dynamic network endpoints and credentials out of persistent docs | Accepted | Reduces privacy and security exposure |
| ADR-006 | Choose app languages, frameworks, and protocols later | Pending | Requires explicit implementation authorization and a scoped Project Zero design |
| ADR-007 | Project Zero will be a local, read-only laptop and Android-node status dashboard | Accepted | It is useful, transparent, and has a narrow safety boundary |
| ADR-008 | Implement Project Zero with built-in Node.js facilities and a browser interface | Accepted | Node.js is already installed; the first version needs no packages, accounts, or cloud service |
| ADR-009 | Bind the Project Zero dashboard to loopback only | Accepted | The status interface should remain private to this laptop |
| ADR-010 | Project One checks device details only after a user button press | Accepted | Keeps phone access visible, deliberate, and read-only |
| ADR-011 | Expand the local dashboard into a modular Control Centre with safe defaults | Accepted | The user authorized completing the broader IPA project; high-risk integrations remain disabled until their provider, device, or permission boundary is configured |
| ADR-012 | Protect local APIs with first-run PIN sessions, loopback/Host checks, and CSRF | Accepted | Browser UI can manage personal data, so localhost alone is not an adequate request boundary |
| ADR-013 | Keep runtime state under ignored `var/` and do not commit it | Accepted | Authentication verifier, memory, tasks and audit records are machine/user-specific |
| ADR-014 | Separate reported capabilities, trust and permission; share explicit vision provider boundaries with photography and game observation | Accepted | Prevents hardware assumptions and keeps camera/game actions unavailable until authorized adapters exist |

## Decision template

When recording a new decision, add: context, alternatives considered, decision, consequences, and date.
