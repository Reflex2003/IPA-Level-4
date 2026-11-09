
# ADR-008: Graceful Degradation and Failure Isolation

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will be designed to continue providing available
functionality when individual components, devices, services, or
connections fail.

A failure in one part of the system should not automatically cause the
entire IPA system to become unavailable.

The system should degrade gracefully rather than fail completely.

---

## Why This Decision Was Made

IPA will depend on multiple components and devices.

Any of the following may become unavailable:

- Internet connection.
- Local network.
- Android device.
- USB connection.
- Device Bridge.
- Automation service.
- Voice service.
- External API.
- Individual IPA component.

Because these failures are expected in a real-world environment, the
architecture must handle them deliberately.

---

## Failure Isolation

Components should be separated so that failures can be contained.

Conceptually:

```text
                IPA Core
                   |
        +----------+----------+
        |          |          |
        v          v          v
     Voice     Device      Automation
     Service    Bridge       Engine
        |          |           |
        X          X           |
                   |           |
                Other       Available
                Device      Services
```

If the Voice Service fails, Device Bridge functionality should remain
available where possible.

If one device disconnects, other devices should remain usable.

---

## Graceful Degradation

When a capability becomes unavailable, IPA should reduce functionality
instead of shutting down completely.

Example:

```text
Internet Available
       |
       v
Full Online Functionality
```

If internet connectivity is lost:

```text
Internet Lost
       |
       v
Online Services Unavailable
       |
       v
Local Functionality Continues
```

The system should clearly communicate which capability has become
unavailable.

---

## Examples

### Device Disconnect

If the TECNO Spark 50 disconnects:

- Spark-specific commands become unavailable.
- HP functionality remains available.
- Other authorized devices remain available.

### Voice Service Failure

If voice processing becomes unavailable:

- Text-based interaction should remain available where possible.
- The system should report that voice functionality is unavailable.

### Automation Failure

If one automation workflow fails:

- The failure should be logged.
- Other independent automations should continue where possible.

### USB Removal

If Project Zero is unexpectedly disconnected:

- The system should stop relying on resources stored on the USB.
- Active operations should fail safely.
- Data corruption should be minimized.
- The system should not assume the USB is still available.

---

## Dependency Classification

Dependencies should eventually be classified as:

### Required

IPA cannot provide a particular function without the dependency.

### Optional

IPA can continue operating without it, but some functionality is
lost.

### External

The dependency is outside IPA's direct control.

### Temporary

The dependency may become available again after a reconnect or retry.

This classification should be documented as components are added.

---

## Recovery

Where practical, IPA should attempt safe recovery.

Possible recovery mechanisms include:

- Retry.
- Reconnect.
- Service restart.
- Device rediscovery.
- Reinitialization.
- Fallback to another available interface.

Recovery must not create repeated actions or dangerous loops.

---

## Retry Behaviour

Retries should be controlled.

The system should avoid infinite retry loops.

A retry strategy should consider:

- Maximum attempts.
- Delay between attempts.
- Error type.
- Whether the action is safe to repeat.
- Whether the device is still available.

---

## User Communication

When a failure affects a requested action, IPA should provide a useful
result.

Bad:

> "Error."

Better:

> "The Spark 50 is currently offline, so I couldn't send the
> notification."

The response should identify the affected capability when practical.

---

## Security Considerations

Failure recovery must not bypass authorization.

A reconnect, retry, or fallback mechanism must operate under the same
security rules as the original action.

IPA must not weaken security simply because a normal path failed.

---

## Project Zero

Graceful degradation is especially important for Project Zero.

A portable environment cannot assume that every host provides the same
resources.

Project Zero should detect unavailable dependencies and enable only
the functionality that can safely operate in the current environment.

Conceptually:

```text
Host Detected
      |
      v
Capabilities Checked
      |
      +---- Available ----> Enable
      |
      +---- Unavailable --> Disable Safely
```

---

## Benefits

- Higher reliability.
- Better user experience.
- Easier troubleshooting.
- Better portability.
- Reduced system-wide failures.
- Safer recovery.
- Better operation in unstable networks.

---

## Trade-offs

Graceful degradation requires additional:

- Error handling.
- State management.
- Recovery logic.
- Testing.
- Documentation.

Some failures may also leave IPA operating with reduced
functionality rather than full functionality.

This is considered preferable to complete system failure.

---

## Consequences

New components should define:

1. What happens when they become unavailable.
2. Which other components depend on them.
3. Whether their failure is recoverable.
4. What fallback behaviour exists.
5. What the user should be told.
6. What should be logged.

---

## Principle

> One broken component should be a problem for that component —
> not a funeral for the whole IPA system.
