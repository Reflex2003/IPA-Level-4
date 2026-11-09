# Development Environment — IPA Level 4

> One laptop, two Android devices, one 16GB USB drive, zero budget, and an ambition that refuses to sit down.

## 1. Purpose

This document records the development environment used to build, test, and maintain IPA Level 4.

Only verified information should be treated as confirmed. Unverified details remain pending until tested.

## 2. Primary Development Machine

**Device:** HP 348 G5 laptop

| Component | Specification |
|---|---|
| Operating system | Windows 11 Pro |
| OS build | 10.0.26200 |
| Architecture | 64-bit |
| Processor | Intel Core i5-8265U @ 1.60GHz |
| CPU cores | 4 |
| Logical processors | 8 |
| Installed RAM | Approximately 8GB |
| Reported physical memory | Approximately 7.88 GiB |
| Graphics | Intel UHD Graphics 620 |
| Storage model | NV33525GBY3G1-S |
| Storage type | SSD |
| Reported disk capacity | 238.47 GiB |
| C: drive free space | Approximately 68.8 GiB |
| C: drive used space | Approximately 144.3 GiB |

Storage values reflect the time of verification and may change.

## 3. Installed Development Tools

| Tool | Verified version | Status |
|---|---|---|
| Python | 3.14.6 | Verified |
| Node.js | v24.17.0 | Verified |
| npm | 11.13.0 | Verified |
| Git | 2.54.0.windows.1 | Verified |
| PowerShell | 7.6.4 | Verified |
| Android Debug Bridge | 37.0.0 | Verified |
| Visual Studio Code | 1.141.0 x64 | Verified |

### Android SDK Platform Tools

ADB executable:

`%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`

Resolved path:

`C:\Users\REFLEX 2\AppData\Local\Android\Sdk\platform-tools\adb.exe`

Verified version output:

- Android Debug Bridge: 1.0.41
- Platform Tools: 37.0.0-14910828

### ADB PATH Status

ADB is available from a newly opened VS Code terminal using the standard `adb` command.

Verified version: 37.0.0-14910828.

The earlier PATH recognition issue is resolved. No reinstall was required.

## 4. Connected Android Devices

### Primary Device

| Property | Information |
|---|---|
| Device | Tecno Spark 50 |
| Model identifier | TECNO KN4 |
| Connection | USB |
| ADB status | Authorized and connected during testing |

Latest observed device output:

`16416705AN000154    device`

This confirms ADB communication worked at the time of the test.

### Secondary Device

**Device:** Samsung Galaxy A03 Core

ADB connectivity remains unverified.

## 5. Project Zero Hardware

**Portable storage:** 16GB USB flash drive.

Project Zero is the portable edition of IPA. Because storage is limited, prioritize essential runtime files, configuration, documentation, scripts, and diagnostics.

Avoid unnecessary dependencies, large caches, and temporary files.

## 6. Development Workspace

**Workspace root:** `C:\IPA-Level-4`

The workspace includes directories for:
- Core assistant functionality
- Device communication
- Interfaces
- Automation
- Configuration
- Architecture and decision records
- Setup and operations documentation
- Project Zero
- Scripts, assets, tests, and logs

Review existing folders before removing or consolidating anything. Similar folder names do not automatically mean their contents are redundant.

## 7. Environment Principles

1. Zero-budget development using existing hardware and free tools.
2. Verify before installing or downloading additional software.
3. Document actual results and distinguish facts from assumptions.
4. Prefer local operation when practical and secure.
5. Device connectivity does not automatically authorize every action.
6. Never store passwords, tokens, or private keys in public documentation.
7. Avoid hard-coded machine-specific paths, usernames, IP addresses, and drive letters in portable components.
8. Test changes in a fresh terminal or clean environment before declaring them fixed.

## 8. Known Issues and Pending Verification

| Item | Status | Next action |
|---|---|---|
| ADB executable | Working | Continue using full path |
| ADB command recognition | Unresolved | Inspect Windows and VS Code PATH |
| Tecno USB connection | Working during latest test | Recheck if connection fails |
| Samsung ADB connection | Unverified | Test when needed |
| Exact storage model and capacity | Pending | Verify through Windows |
| VS Code version | Previously recorded | Recheck installed version |
| Project Zero runtime requirements | In planning | Define during implementation |

## 9. Environment Change Log

| Date | Change | Result |
|---|---|---|
| 2026-10-11 | Verified hardware and development tool versions | Baseline recorded |
| 2026-10-11 | Located and tested Android SDK Platform Tools | ADB executable confirmed working |
| 2026-10-11 | Added Platform Tools directory to user PATH | Fresh-terminal recognition remains unresolved |

## 10. Environment Readiness Criteria

The environment will be considered ready for the next implementation stage when:
- Required tools can be invoked reliably.
- The primary Android device can be connected and diagnosed.
- Storage and resource constraints are understood.
- Known issues are documented.
- The workspace structure is understood and preserved.
- Project Zero can be developed without compromising the main IPA workspace.

## Final Note

The budget is zero. The ambition remains suspiciously expensive.

**Build it. Test it. Document it. Then brag about it.**