
# ADR-010: Technology Selection and Replaceability

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will avoid unnecessary dependence on a single technology,
framework, service provider, or implementation.

Technology choices should be made according to project requirements,
resource constraints, portability, security, maintainability, and
long-term flexibility.

Where practical, major technology dependencies should be replaceable
without requiring a complete redesign of IPA.

---

## Why This Decision Was Made

IPA is expected to evolve over time.

Technologies that are useful during early development may later become:

- Too resource intensive.
- Unsupported.
- Incompatible with Project Zero.
- Too expensive.
- Difficult to maintain.
- Replaced by better alternatives.
- Unsuitable for future hardware.

The architecture should therefore avoid unnecessary vendor or
technology lock-in.

---

## Technology Selection Principles

Technology choices should consider:

1. Functionality.
2. Performance.
3. Resource usage.
4. Security.
5. Portability.
6. Maintainability.
7. Community or ecosystem support.
8. Compatibility with existing hardware.
9. Offline capability.
10. Cost.
11. Long-term viability.

No technology should be selected simply because it is popular.

---

## Replaceability

Where practical, external or replaceable technologies should interact
with IPA through defined interfaces.

Conceptually:

```text
IPA Interface
      |
      v
Technology Adapter
      |
      +----> Implementation A
      |
      +----> Implementation B
      |
      +----> Future Implementation
```

This allows an implementation to be replaced without changing the
entire IPA architecture.

---

## Examples

### Voice Recognition

IPA should not make its entire architecture dependent on one speech
recognition engine.

The voice subsystem should provide a stable interface so that another
engine can be introduced later.

### Text-to-Speech

The same principle applies to speech synthesis.

Changing the voice engine should not require rewriting unrelated IPA
components.

### AI Models

AI models may change over time.

The system should allow different models to be evaluated according to:

- Speed.
- Accuracy.
- RAM usage.
- Storage requirements.
- Offline capability.
- Hardware compatibility.

### Database

The initial data-storage solution should not unnecessarily prevent
future migration to another storage system.

### Interface

The core should not depend directly on one user-interface technology.

Different interfaces may communicate with the same underlying IPA
services.

---

## External Services

External services may be used when appropriate.

However, IPA should avoid unnecessary dependency on services that:

- Require payment.
- Require constant internet access.
- Store unnecessary user information.
- Can disappear without warning.
- Introduce unacceptable vendor lock-in.

If an external service becomes essential, the dependency should be
documented.

---

## Open Standards

Where practical, IPA should prefer established and interoperable
formats and protocols.

Examples may include:

- HTTP.
- WebSockets.
- JSON.
- Standard file formats.
- Standard network protocols.

Specific technologies will be selected during implementation based on
actual requirements.

---

## Dependency Management

Dependencies must be documented.

For each important dependency, the project should eventually record:

- Purpose.
- Version.
- Required resources.
- License or usage constraints.
- Installation requirements.
- Whether internet access is required.
- Whether it is portable.
- Replacement options.

---

## Versioning

Technology versions should be tracked where practical.

Unexpected upgrades can introduce:

- Breaking changes.
- Compatibility problems.
- Performance regressions.
- Security issues.

IPA should therefore avoid uncontrolled dependency upgrades.

---

## Experimental Technologies

New or experimental technologies may be tested without immediately
making them permanent architectural dependencies.

Experimental components should be isolated where possible.

A technology should become a core dependency only after it has been
evaluated against project requirements.

---

## Technology Evaluation

Before adopting a significant technology, the project should
consider:

```text
Requirement
    |
    v
Candidate Technologies
    |
    v
Resource Evaluation
    |
    v
Compatibility Evaluation
    |
    v
Security Evaluation
    |
    v
Portability Evaluation
    |
    v
Decision
```

The reasoning behind important technology decisions should be
documented.

---

## Trade-offs

Avoiding lock-in can introduce:

- Additional abstraction.
- More interfaces.
- More documentation.
- Additional testing.
- Slightly greater development complexity.

These costs are accepted because IPA is intended to be expandable
and long-lived.

---

## Consequences

The project should remain flexible enough to replace major
technologies without rebuilding the entire system.

At the same time, abstraction should not be added everywhere without
a real reason.

Simple components may remain simple when there is no meaningful
benefit from additional abstraction.

---

## Principle

> Choose technology because it serves IPA — not because IPA has become
> trapped serving the technology.
