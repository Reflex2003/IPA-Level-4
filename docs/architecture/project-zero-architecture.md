# IPA Level 4 — Project Zero Architecture

> IPA in your pocket. Because apparently one computer was not enough.

## 1. Purpose

Project Zero is the portable edition of IPA Level 4.

Its purpose is to determine how much of the IPA ecosystem can be
stored, configured, transported, and operated from a USB flash drive
without requiring a complete traditional installation on every
compatible computer.

Project Zero is not simply a backup of the main project.

It is a deliberately designed portable environment.

---

# 2. Core Objective

The long-term objective is to create a portable IPA package that can:

- Travel on a USB flash drive.
- Detect the environment it is running on.
- Use compatible local resources.
- Start with minimal setup.
- Preserve portable configuration.
- Run selected IPA capabilities.
- Communicate with authorized devices.
- Operate offline where possible.
- Connect to the internet when available.
- Avoid exposing sensitive credentials.

---

# 3. Current Portable Hardware

Current Project Zero storage:

**16 GB USB flash drive**

The storage limit must be treated as a design constraint.

Project Zero should prioritize functionality over unnecessary file
duplication.

---

# 4. Portable Architecture

Conceptually:

```text
                 USB FLASH DRIVE
                       |
              +--------+--------+
              |                 |
              v                 v
        PORTABLE IPA        PORTABLE DATA
              |
       +------+------+
       |             |
       v             v
   IPA SERVICES   DEVICE BRIDGE
       |             |
       +------+------+
              |
              v
        HOST COMPUTER
              |
       +------+------+
       |             |
       v             v
    LOCAL OS     LOCAL NETWORK
```

The USB provides the portable IPA environment.

The host computer provides hardware resources such as:

- CPU
- RAM
- Network interface
- Display
- Audio
- Storage
- USB interfaces

---

# 5. Portable vs Host Resources

Project Zero should distinguish between resources stored on the USB
and resources provided by the host computer.

## Stored on USB

Potentially:

- IPA components.
- Configuration.
- Scripts.
- Documentation.
- Portable runtime components.
- Selected dependencies.
- Logs.
- Assets.
- Startup tools.

## Provided by Host

Potentially:

- CPU.
- RAM.
- Network.
- Audio devices.
- Display.
- Operating-system services.
- Hardware interfaces.

The portable system must not assume that every host provides the same
capabilities.

---

# 6. Portable Directory Structure

The target structure may eventually resemble:

```text
IPA-Level-4-Portable/
│
├── core/
├── device-bridge/
├── interface/
├── automation/
├── config/
├── assets/
├── scripts/
├── docs/
├── logs/
├── runtime/
├── cache/
└── start/
```

The final structure may change during implementation.

---

# 7. Portable Startup

Project Zero should eventually provide a simple startup mechanism.

Conceptually:

```text
USB Connected
      |
      v
Start IPA
      |
      v
Environment Check
      |
      +---- Compatible ----> Start Services
      |
      +---- Missing Requirement
                       |
                       v
                 Explain Problem
```

The startup system should check requirements before attempting to
launch components.

---

# 8. Environment Detection

Project Zero should eventually detect:

- Operating system.
- CPU architecture.
- Available RAM.
- Available storage.
- Required runtime.
- Network availability.
- Required permissions.
- Compatible interfaces.

The system should not assume that the host computer is identical to
the development laptop.

---

# 9. Portability Levels

Project Zero will use capability levels.

## Level 0 — Storage

The USB contains IPA files and documentation only.

## Level 1 — Portable Tools

Selected utilities can run from the USB.

## Level 2 — Portable IPA

Core IPA services can run on a compatible host.

## Level 3 — Portable Device Bridge

IPA can communicate with compatible devices from the portable host.

## Level 4 — Portable Full Environment

Most practical IPA functionality can operate from the USB with minimal
host-side setup.

The exact capabilities of each level will be defined during testing.

---

# 10. Offline Operation

Project Zero should support selected offline capabilities.

Possible offline features:

- Local commands.
- Local automation.
- Local interface.
- Local documentation.
- Local device communication.
- Diagnostic tools.

Features requiring external services or internet access must clearly
identify their dependency.

---

# 11. Online Operation

When internet access is available, Project Zero may enable:

- Online AI services.
- APIs.
- Internet information retrieval.
- Remote services.
- Software updates where supported.

Online features must not silently fail when the internet disappears.

---

# 12. Configuration

Portable configuration must be separated from machine-specific
configuration.

The portable system should avoid permanently storing:

- Fixed IP addresses.
- Machine-specific paths.
- Personal credentials.
- API keys.
- Passwords.
- Temporary device information.

Machine-specific settings should be generated or configured when
Project Zero starts on a new host.

---

# 13. Secrets and Security

The USB may be physically lost or accessed by another person.

Therefore Project Zero must be designed with the assumption that:

**The USB itself is not a trusted security boundary.**

Sensitive credentials should not be stored on the USB in plain text.

Potential future security mechanisms may include:

- Environment variables.
- Encrypted configuration.
- User authentication.
- Device authentication.
- Optional encrypted storage.
- Permission-controlled secrets.

Security implementation will be documented separately.

---

# 14. USB Removal

The system should eventually handle unexpected USB removal safely.

Possible behaviour:

1. Detect storage loss.
2. Stop or suspend portable services where possible.
3. Protect active data.
4. Report the problem.
5. Avoid corrupting configuration.

The portable system should not assume that users will always use
"Safely Remove Hardware."

We know ourselves. 😂

---

# 15. Upgrade Strategy

Project Zero should eventually support controlled upgrades.

An upgrade may include:

- New IPA version.
- Updated dependencies.
- New scripts.
- New documentation.
- New device integrations.

Updates should not automatically overwrite important user
configuration.

A backup or rollback mechanism should be considered before major
updates.

---

# 16. Compatibility

Project Zero will not automatically support every computer.

Compatibility will depend on:

- Operating system.
- CPU architecture.
- Available runtime.
- Permissions.
- Hardware.
- Storage.
- Network availability.

The portable system should clearly report compatibility failures.

---

# 17. Storage Management

The 16 GB drive must be managed carefully.

Priority should be given to:

1. IPA core components.
2. Required runtime components.
3. Device bridge.
4. Startup utilities.
5. Configuration.
6. Documentation.
7. Essential assets.

Large temporary files and unnecessary caches should not consume the
portable drive.

---

# 18. Development Strategy

Project Zero will be developed after the main architecture has been
validated.

Development stages:

### Stage 1
Define portable architecture.

### Stage 2
Identify required dependencies.

### Stage 3
Determine what can be made portable.

### Stage 4
Build a minimal portable environment.

### Stage 5
Test on the main laptop.

### Stage 6
Test on another compatible computer.

### Stage 7
Test device communication.

### Stage 8
Test offline operation.

### Stage 9
Test failure and recovery scenarios.

### Stage 10
Document the final portable release process.

---

# 19. Success Criteria

Project Zero will be considered successful when it can:

- Be copied to or carried on the USB.
- Start on a supported host.
- Detect its environment.
- Run its supported IPA components.
- Communicate with supported devices.
- Operate without unnecessary installation.
- Clearly report missing requirements.
- Protect sensitive configuration.
- Recover gracefully from common failures.

---

# 20. Important Limitation

Portable does not mean universally compatible.

Some components may still require:

- Host operating-system support.
- Drivers.
- Permissions.
- Internet access.
- Hardware capabilities.
- Additional setup.

Project Zero will document these requirements instead of pretending
that the USB has magical powers.

---

# 21. Current Status

**Status:** Project Zero architecture defined.

The portable system has been incorporated into the main IPA architecture
from the beginning rather than being treated as a final add-on.

Implementation will begin after the foundational architecture,
security requirements, and dependency strategy have been established.

## 22. Current preview release — 2026-11-11

The owner has authorized work on the existing SanDisk Cruzer Blade. The selected `E:` volume was inspected as a healthy, removable FAT32 volume with 14.59 GB free; no format was performed. A versioned portable Control Centre preview is being prepared from an allowlist, with no laptop runtime data copied. It requires host Node.js 24+, uses a release-local data directory, and verifies packaged file hashes at startup. Hash checking detects accidental changes only; authenticity signing is not implemented.

The preview does not yet provide full-state encryption, USB removal detection, hot-switch to the laptop core, cross-device sync, a bundled runtime, or verified compatibility on a second host. Stop the server before removing the USB.

---

# Final Principle

> **Project Zero should make IPA portable without making IPA fragile.**

The goal is not simply to carry files on a flash drive.

The goal is to carry a functional environment.
