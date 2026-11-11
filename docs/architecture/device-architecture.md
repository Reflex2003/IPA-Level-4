
# IPA Level 4 — Device Architecture

> Four devices. Four jobs. Nobody is unemployed.

## 1. Purpose

This document defines the role, responsibilities, capabilities, and
expected integration boundaries of each physical device participating
in the IPA Level 4 ecosystem.

The goal is to prevent the system from becoming a collection of
random devices connected together without a clear purpose.

Each device should have a defined role while remaining replaceable
where practical.

---

# 2. Device Ecosystem

The current IPA ecosystem consists of:

| Device | Role | Priority |
|---|---|---|
| HP 348 G5 | Primary Host / Development Machine | Core |
| TECNO Spark 50 | Primary Mobile Node | Core |
| Samsung Galaxy A03 Core | Secondary Mobile Node | Secondary |
| USB Flash Drive | Project Zero Portable Platform | Core |

---

# 3. HP 348 G5

## Role

The HP 348 G5 is the primary host and development machine for IPA.

It provides the main computing environment in which IPA components
are developed, tested, documented, and eventually hosted.

## Hardware

- CPU: Intel Core i5-8265U
- RAM: 8 GB
- GPU: Intel UHD Graphics 620
- OS: Windows 11
- Storage: SSD

## Primary Responsibilities

The laptop is responsible for:

- Hosting the main IPA environment.
- Running development tools.
- Running local IPA services.
- Managing project files.
- Running automation services.
- Managing device communication.
- Running tests.
- Maintaining project documentation.
- Building Project Zero releases.

## Resource Considerations

The laptop has limited RAM and integrated graphics.

IPA should therefore avoid unnecessary background processes and
resource-heavy services.

The architecture should favor lightweight and modular components.

## Failure Scenario

If the laptop is offline or unavailable:

- Mobile devices should remain independently usable.
- Portable IPA should remain available where supported.
- Device-specific functionality should not permanently depend on
  the laptop.

---

# 4. TECNO Spark 50

## Role

The TECNO Spark 50 is the primary mobile node in the IPA ecosystem.

It provides mobile interaction and acts as a potential bridge between
IPA and Android-specific capabilities.

## Potential Responsibilities

The Spark 50 may eventually provide:

- Mobile IPA interface.
- Remote control.
- Notifications.
- Voice input.
- Speaker verification.
- Device status.
- Camera-based functionality.
- Sensor access where technically possible.
- Android automation.
- Local network communication.
- Portable interaction with IPA.

## Development Connection

During development, the device may communicate with the laptop through:

- USB.
- Android Debug Bridge.
- Wireless ADB.
- Local network services.

ADB should primarily be considered a development and diagnostic
interface rather than the permanent foundation of the entire system.

## Independence

The Spark 50 must remain usable as a normal Android phone even when
IPA is unavailable.

IPA should enhance the device rather than make the device dependent
on IPA.

---

# 5. Samsung Galaxy A03 Core

## Role

The Samsung Galaxy A03 Core is the secondary Android node.

Its purpose is to provide an additional physical device for testing,
experimentation, interfaces, and future automation.

## Potential Responsibilities

- Secondary IPA interface.
- Status display.
- Testing endpoint.
- Experimental Android node.
- Dedicated display/control device.
- Future automation endpoint.

## Limitations

The A03 Core may have significantly different hardware and software
capabilities from the Spark 50.

Therefore:

**Capabilities available on the Spark 50 must not automatically be
assumed to exist on the A03 Core.**

Each Android device should be capability-tested independently.

---

# 6. USB Flash Drive — Project Zero

## Role

The USB flash drive is the physical carrier for Project Zero.

Project Zero is the portable edition of IPA.

The current available storage is:

**16 GB**

## Primary Responsibilities

The USB may contain:

- Portable IPA components.
- Portable configuration.
- Startup scripts.
- Documentation.
- Required runtime components.
- Selected dependencies.
- Diagnostic utilities.
- Project Zero test environment.

## Storage Strategy

The portable edition must avoid filling the entire drive with:

- unnecessary dependencies,
- duplicate files,
- temporary files,
- development caches,
- large logs,
- unnecessary assets.

The available storage must be treated as a limited resource.

---

# 7. Project Zero Device Independence

Project Zero should not assume that the computer it is connected to
has the same configuration as the main HP laptop.

Therefore the portable system must eventually be able to determine:

- Operating system.
- CPU architecture.
- Available storage.
- Required runtime availability.
- Network availability.
- Permission limitations.
- Compatible device interfaces.

The portable system should fail gracefully when requirements are
missing.

It should explain what is missing instead of simply crashing and
leaving everyone staring at the screen.

---

# 8. Device Communication Model

The preferred long-term architecture is:

```text
                  IPA CORE
                     │
              DEVICE BRIDGE
                     │
        ┌────────────┼────────────┐
        │            │            │
        ▼            ▼            ▼
      Laptop       Spark 50     A03 Core
        │
        │
        ▼
   Project Zero
```

The Device Bridge acts as the communication boundary.

This prevents the IPA Core from becoming tightly coupled to individual
devices.

---

# 9. Device Capability Model

Every connected device should eventually expose a capability profile.

Example:

```text
Device
│
├── Identity
├── Connection
├── Operating System
├── Hardware
├── Available Capabilities
├── Permissions
└── Status
```

Example capabilities could include:

- microphone
- camera
- speaker
- display
- storage
- network
- Bluetooth
- USB
- sensors
- IR
- automation

The actual available capabilities must be detected or configured
rather than assumed.

---

# 10. Device States

Each device should eventually have a defined state.

Possible states:

- `ONLINE`
- `OFFLINE`
- `CONNECTING`
- `UNAUTHORIZED`
- `UNAVAILABLE`
- `ERROR`
- `UNKNOWN`

This allows IPA to react intelligently when a device disappears.

For example:

If the Spark 50 disconnects, IPA should not behave as if the entire
system has died.

It should simply report:

**Spark 50: OFFLINE**

and continue operating with available components.

---

# 11. USB and ADB Policy

USB and ADB are important during development.

However, the architecture should avoid making them permanent single
points of failure.

### Development

USB/ADB may be used for:

- Debugging.
- Device inspection.
- Installing test components.
- Collecting diagnostics.
- Running development commands.

### Long-Term

Where possible, normal IPA communication should use defined network
or service interfaces.

This allows the assistant to operate without a physical cable.

---

# 12. Device Security

Connected devices represent potential security boundaries.

The system should eventually implement:

- Device identification.
- Authentication.
- Permission control.
- Connection validation.
- Action authorization.
- Logging of sensitive actions.

A device should never automatically receive unrestricted control merely
because it is connected to the network.

---

# 13. Future Device Expansion

The architecture is intentionally open to additional devices.

Possible future integrations may include:

- Smart TVs.
- Speakers.
- Home theatre systems.
- IoT devices.
- Computers.
- Wearables.
- Network services.
- Compatible IR-controlled devices.

Each new device should be added through the Device Bridge rather than
creating direct dependencies throughout IPA Core.

---

# 14. Design Principle

The most important device architecture rule is:

> **IPA should know what a device can do, not blindly assume what it can do.**

This keeps the system flexible, testable, and expandable.

---

# 15. Current Status

**Status:** Device roles defined.

The physical devices have been assigned initial responsibilities.

Detailed communication protocols, authentication mechanisms, and
implementation-specific integrations will be documented separately.

## Device senses implementation checkpoint — 2026-11-11

The code now has an in-memory capability profile manager. Capability support, connection state, device trust, and permission state are represented separately. A capability is selectable only after a trusted online profile reports support and the relevant permission is granted (or not required). The laptop resource capability is based on the local runtime. The Android node remains unverified with unknown capabilities; ADB visibility is not treated as device trust or camera/screen discovery.

Vision sessions are defined behind injected providers, require an explicit user authorization flag, have a purpose and expiry, stop the provider on end/expiry, and retain no images by default. No provider is connected to that server-side session service yet. The browser preview now has a separate local photo helper that reads only browser-reported settings and frame metrics after user clicks; temporary stills are cleared when the camera stops.

The Game Agent foundation performs preflight only. It will not claim a game mode is usable without the required trusted device, screen observation, game skill, resource availability, strategy, input, and verification adapters. No Android input or game control is implemented. Advanced photography analysis and multi-device capability selection remain planned.

The Devices page now has a user-triggered ADB scan and phone selector. It displays model/version and an opaque temporary choice, never the raw ADB serial or wireless endpoint. The selected target is held in memory until IPA restarts; it is not saved to files or logs. Selecting a target records the Android node as connected but still unverified, and does not infer camera, microphone, screen, or input support.
```
