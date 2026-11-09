
# ADR-005: Capability-Based Device Control

## Status

Accepted

## Date

2026-10-05

## Decision

IPA Level 4 will use capability-based device control.

IPA must determine what a device is capable of before attempting to
perform an action.

The system must not assume that every connected device supports the
same commands or interfaces.

---

## Why This Decision Was Made

The IPA ecosystem contains different types of devices with different
hardware, operating systems, permissions, and communication methods.

For example:

- The HP laptop provides desktop computing resources.
- The TECNO Spark 50 provides Android capabilities.
- The Samsung Galaxy A03 Core provides a different Android environment.
- Project Zero provides portable storage and execution resources.

Future devices may introduce completely different capabilities.

Assuming that every device can perform the same actions would make
the system unreliable.

---

## Capability Model

Each device should have a capability profile describing what it can
currently provide to IPA.

Examples include:

- Voice input.
- Audio output.
- Camera access.
- Screen interaction.
- Notifications.
- File transfer.
- Network communication.
- ADB communication.
- Bluetooth.
- USB communication.
- IR communication.
- System information.
- Automation.
- Local processing.

A capability may be:

- Supported.
- Unsupported.
- Restricted.
- Temporarily unavailable.
- Unknown.

---

## Device States

Devices should also have a connection state.

The initial state model is:

```text
UNKNOWN
OFFLINE
CONNECTING
UNAUTHORIZED
ONLINE
ERROR
UNAVAILABLE
```

A device being physically connected does not automatically mean that
IPA can control it.

---

## Capability Discovery

When practical, IPA should discover or verify capabilities rather
than relying entirely on manually entered assumptions.

Conceptually:

```text
Device Detected
      |
      v
Device Identified
      |
      v
Capabilities Checked
      |
      v
Capability Profile Created
      |
      v
Authorized Actions Available
```

---

## Capability-Based Commands

Commands should be matched against available capabilities.

For example:

```text
User:
"Send a notification to my phone."

IPA:
1. Identify target device.
2. Check notification capability.
3. Check authorization.
4. Execute command.
5. Report result.
```

If the device does not support the required capability, IPA should
report the limitation instead of attempting an unsupported action.

---

## Security Relationship

Capability detection does not grant permission.

A device may support a capability while still being unauthorized to
use it.

Therefore:

```text
Capability != Authorization
```

Both must be evaluated before sensitive actions.

---

## Device Bridge

The Device Bridge will act as the primary abstraction layer between
IPA and external devices.

IPA Core should request a capability or action from the Device Bridge
instead of directly depending on the implementation details of a
specific device.

For example:

```text
IPA Core
   |
   v
Device Bridge
   |
   +----> Android
   |
   +----> Windows
   |
   +----> USB
   |
   +----> Local Network
   |
   +----> Future Devices
```

---

## Benefits

### Reliability

IPA is less likely to attempt unsupported operations.

### Scalability

New device types can be added through the Device Bridge.

### Portability

Project Zero can identify what capabilities are available on the host.

### Security

Capability access can be separated from authorization.

### Debugging

Failures can be associated with a missing capability, unavailable
device, or authorization problem.

### User Experience

IPA can provide meaningful responses such as:

> "That device is connected, but it does not expose the capability
> required for this action."

Instead of:

> "Something went wrong."

---

## Trade-offs

Capability discovery introduces additional complexity.

The system may need to:

- Query devices.
- Maintain capability profiles.
- Handle changing device states.
- Re-check capabilities after reconnecting.
- Handle device-specific limitations.

This complexity is accepted because device diversity is expected to
increase as IPA grows.

---

## Consequences

Positive consequences include:

- More reliable device control.
- Better scalability.
- Better security.
- Easier integration of new devices.
- Clearer failure handling.
- Better Project Zero compatibility.

Negative consequences include:

- More device metadata.
- Additional discovery logic.
- More testing.
- More configuration.

---

## Principle

> IPA should never say "I can control it" before checking what
> "it" can actually do.
