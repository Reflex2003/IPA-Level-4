
# ADR-004: Local-First and Privacy Architecture

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will follow a local-first architecture.

Core functionality should operate locally whenever reasonably
possible.

Internet-based services may be used when they provide capabilities
that cannot reasonably be performed locally, but internet access
should not automatically be required for the entire system.

---

## Why This Decision Was Made

IPA is intended to function as a personal assistant operating around
the user's own devices and environment.

This means the system may eventually handle:

- Voice commands.
- Device information.
- Automation commands.
- Local network information.
- User preferences.
- System activity.
- Logs.
- Potentially sensitive data.

Sending all of this information to external services by default would
create unnecessary privacy and dependency risks.

A local-first design gives the user greater control over the system.

---

## Local-First Principle

When a capability can reasonably be implemented locally, local
execution should be considered first.

Examples include:

- Local command processing.
- Device discovery.
- Local network communication.
- System monitoring.
- Local automation.
- Local logging.
- Configuration management.
- Project Zero execution.

Cloud services may still be used where they provide significant
advantages or capabilities that are impractical to reproduce locally.

---

## Internet Dependency

IPA should distinguish between:

### Internet Required

Features that fundamentally depend on an online service.

### Internet Preferred

Features that work better online but may have a local fallback.

### Internet Optional

Features that can operate normally without internet access.

### Offline

Features that are completely local.

This classification should be documented as new capabilities are added.

---

## Privacy Principles

IPA should follow these principles:

1. Collect only information required for a function.
2. Avoid unnecessary transmission of user data.
3. Do not store sensitive information without a reason.
4. Keep local data under user control.
5. Do not hard-code credentials.
6. Log security-relevant actions.
7. Clearly separate sensitive data from normal configuration.
8. Give the user control over connected devices and services.

---

## Voice Privacy

Voice functionality may eventually involve both speech recognition
and speaker verification.

These are separate capabilities.

### Speech Recognition

Determines what was said.

### Speaker Verification

Determines whether the speaker is an authorized person.

Speaker verification should therefore be treated as a security
capability rather than simply another voice feature.

---

## Device Privacy

Connected devices should not automatically receive unrestricted
access to IPA.

A device should move through appropriate trust states before
receiving sensitive commands.

Conceptually:

```text
UNKNOWN
   |
   v
DISCOVERED
   |
   v
IDENTIFIED
   |
   v
AUTHENTICATED
   |
   v
AUTHORIZED
```

Discovery does not automatically mean authorization.

---

## Logging

IPA should maintain appropriate logs for:

- System events.
- Device connections.
- Automation events.
- Errors.
- Security-relevant actions.
- Important configuration changes.

Logs should avoid unnecessarily exposing sensitive information.

---

## Offline Resilience

Loss of internet connectivity should not automatically disable
local functionality.

For example:

```text
Internet available
        |
        v
Online-capable services
        |
        v
Local IPA functionality
```

If internet connectivity disappears:

```text
Internet unavailable
        |
        v
Local IPA functionality continues
        |
        v
Online-only features become unavailable
```

The system should report the limitation instead of pretending that
the unavailable feature worked.

---

## Project Zero

Project Zero must follow the same privacy principles.

The USB drive should not become a portable container for passwords,
API keys, authentication tokens, or unnecessary personal data.

Portable operation should rely on safe configuration and runtime
authentication where required.

---

## Trade-offs

Local-first operation may reduce the capabilities available on
low-powered hardware.

Some advanced AI or external services may perform better online.

Local processing may also require additional optimization.

These trade-offs are acceptable because privacy, control, and
resilience are important architectural goals.

---

## Consequences

Positive consequences include:

- Better privacy.
- Reduced cloud dependency.
- Better offline operation.
- Greater user control.
- Improved portability.
- Reduced external-service dependency.

Negative consequences include:

- More local resource requirements.
- More development complexity.
- Potentially lower performance for heavy workloads.
- Additional security responsibilities.

---

## Principle

> IPA should use the internet because it needs it, not because it
> forgot how to work without it.
