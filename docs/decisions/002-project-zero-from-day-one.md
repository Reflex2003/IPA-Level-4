# ADR-002: Project Zero From Day One

## Status

Accepted

## Date

2026-10-05

## Decision

Project Zero will be treated as a core architectural requirement of
IPA Level 4 from the beginning of development.

It will not be designed as a backup, emergency feature, or future
upgrade after the main system is complete.

The architecture must therefore consider portability, limited storage,
host detection, offline operation, and environment independence from
the earliest development stages.

---

## Why This Decision Was Made

Project Zero is intended to allow IPA to operate from a USB flash drive
with minimal dependency on the host environment.

Designing portability from the beginning is significantly easier than
trying to convert a host-dependent system into a portable system later.

If portability is postponed, the system may accumulate:

- Fixed paths.
- Device-specific configurations.
- Hard-coded network addresses.
- Host-dependent services.
- Unnecessary dependencies.
- Large files that do not belong on portable storage.
- Credentials tied to a single machine.

Project Zero must therefore influence architectural decisions from
Day One.

---

## Initial Portable Hardware

The current Project Zero storage device is:

- 16 GB USB flash drive.

The limited capacity is considered an architectural constraint.

The system must distinguish between:

### USB-Stored Resources

Resources that should travel with Project Zero.

Examples include:

- Portable IPA components.
- Configuration templates.
- Scripts.
- Documentation.
- Portable interfaces.
- Diagnostic tools.
- Logs where appropriate.

### Host-Provided Resources

Resources that may be supplied by the computer or device running
Project Zero.

Examples include:

- CPU processing power.
- RAM.
- Network connection.
- Operating-system services.
- Installed drivers.
- Temporary runtime resources.

This separation prevents the USB drive from becoming unnecessarily
large.

---

## Project Zero Requirements

The architecture should support:

1. Portable storage.
2. Host environment detection.
3. Portable configuration.
4. Runtime path detection.
5. Minimal host modification.
6. Offline operation where possible.
7. Online operation when available.
8. Local-network communication.
9. Authorized device communication.
10. Diagnostics and error reporting.
11. Safe handling of unexpected USB removal.

---

## Portability Principle

Project Zero should not assume that every computer has the same:

- Drive letter.
- Folder structure.
- Operating system.
- Installed software.
- Network configuration.
- Hardware capabilities.
- Available resources.

Portable components must discover their environment rather than
assuming it.

---

## Network Considerations

Project Zero must not depend on permanent IP addresses.

Devices may receive different addresses depending on the network.

The portable system should therefore support:

- Device discovery.
- Configurable endpoints.
- Runtime network detection.
- Connection validation.
- Reconnection handling.

---

## Offline Capability

Project Zero should provide useful functionality without requiring
internet access whenever reasonably possible.

Internet access may be used when available for features that genuinely
require it.

The absence of internet connectivity must not automatically make the
entire system unusable.

---

## Security Considerations

Project Zero will be treated as a physical security boundary.

The USB drive must not contain plaintext:

- Passwords.
- API keys.
- Authentication tokens.
- Private credentials.
- Sensitive personal data.

Portable configuration should separate public configuration from
sensitive runtime credentials.

---

## Development Impact

Because Project Zero is part of the architecture from Day One:

- File paths must remain portable.
- Configuration must remain portable.
- Components should remain modular.
- Host-specific assumptions must be documented.
- Dependencies must be tracked.
- Storage usage must be monitored.
- Portable startup must be considered during development.
- Features should be classified according to portability.

---

## Trade-offs

Designing for portability from the beginning introduces additional
complexity.

Development may take longer because the system must account for
different environments.

Some features may not be fully portable.

Some functionality may require host-specific capabilities.

These limitations are acceptable because portability is a deliberate
architectural goal.

---

## Consequences

Positive consequences include:

- Easier future portability.
- Better modularity.
- Better resource management.
- Reduced dependence on one computer.
- Easier testing across environments.
- Stronger offline capabilities.
- Clearer separation between core IPA and host resources.

Negative consequences include:

- Additional configuration complexity.
- More compatibility testing.
- Storage limitations.
- More environment detection requirements.

---

## Principle

> Project Zero is not the backup plan for IPA.
> Project Zero is IPA learning how to travel.