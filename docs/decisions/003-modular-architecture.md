
# ADR-003: Modular Architecture

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will use a modular architecture in which major
capabilities are separated into independent components and services.

The system should not depend on one large application containing every
feature.

Each major component should have a clearly defined responsibility,
interface, and capability boundary.

---

## Why This Decision Was Made

IPA is expected to grow significantly over time.

Potential capabilities include:

- Voice interaction.
- Speaker verification.
- Device control.
- Automation.
- Notifications.
- Local network communication.
- Android integration.
- User interfaces.
- Project Zero portability.
- Smart-device integration.
- Online and offline operation.

Building all of these capabilities as one tightly connected system
would make development, testing, debugging, and future expansion
difficult.

A modular architecture allows individual parts to evolve without
breaking the entire system.

---

## Core Modules

The initial architecture will organize IPA around the following
major components:

### IPA Core

Responsible for:

- Core logic.
- Command processing.
- Decision flow.
- Service coordination.
- System state.

### Device Bridge

Responsible for communication with external devices.

Examples include:

- Android devices.
- Computers.
- Local-network devices.
- USB-connected devices.
- Future smart devices.

### Automation Engine

Responsible for:

- Scheduled actions.
- Event-based actions.
- Multi-step workflows.
- Device automation.

### Interface

Responsible for user interaction.

Possible interfaces include:

- Command line.
- Web interface.
- Desktop interface.
- Mobile interface.
- Voice interface.

### Project Zero

Responsible for portable deployment and execution.

Project Zero should reuse compatible IPA components instead of
becoming a completely separate implementation.

---

## Module Boundaries

Modules should communicate through defined interfaces rather than
directly depending on internal implementation details.

For example:

```text
Interface
    |
    v
IPA Core
    |
    +----> Device Bridge
    |
    +----> Automation Engine
    |
    +----> Services
```

A module should request a capability rather than manipulate another
module's internal implementation directly.

---

## Benefits

### Easier Development

Individual components can be developed independently.

### Easier Testing

Each module can be tested before integration.

### Easier Debugging

A failure can be isolated to a smaller part of the system.

### Better Portability

Project Zero can include only the modules required for portable
operation.

### Easier Expansion

New capabilities can be added without redesigning the entire system.

### Better Resource Management

Heavy components can be separated from lightweight components.

This is especially important because the primary development laptop
has limited RAM.

---

## Trade-offs

Modular systems introduce additional complexity.

They may require:

- More configuration.
- More interfaces.
- More communication between components.
- More documentation.
- More integration testing.

This complexity is accepted because IPA is intended to become a
long-term expandable system.

---

## Dependency Principle

Modules should depend on stable interfaces rather than specific
implementations whenever practical.

Replacing one implementation should not require rewriting unrelated
components.

For example, changing the voice engine should not require rebuilding
the device-control system.

---

## Failure Isolation

A failure in one module should not automatically bring down the
entire IPA system.

Where practical:

- Voice failures should not disable device communication.
- Device failures should not disable the interface.
- Automation failures should be logged and isolated.
- Optional services should be able to remain unavailable without
  destroying the core system.

---

## Development Principle

New functionality should be evaluated as a potential module or
service rather than automatically being added to the core.

This prevents IPA Core from becoming a giant collection of unrelated
features.

---

## Consequences

Positive consequences include:

- Easier maintenance.
- Better testing.
- Easier upgrades.
- Better portability.
- Clearer architecture.
- Easier troubleshooting.
- Reduced coupling.

Negative consequences include:

- More files and components.
- More interfaces to maintain.
- Additional integration work.
- More architectural planning.

---

## Principle

> IPA should be built like LEGO, not like a block of cement.
> If one piece breaks, we replace the piece — not demolish the house.
```
