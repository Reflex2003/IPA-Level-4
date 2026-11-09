# Project Zero

Project Zero is IPA's compact local-first build intended for the removable drive, with the host providing CPU/RAM and optional runtime services.

## Current state

- The local dashboard and core modules are in the laptop workspace.
- No USB files have been generated, copied, formatted, or tested.
- The currently available Project Zero capability is a local status/Control Centre MVP. It is not portable yet.

## USB readiness gates

1. Run the full automated test suite.
2. Manually verify laptop resource checks and server recovery.
3. With explicit user action, verify the read-only ADB flow against both Android models.
4. Verify that all data stays local and no device endpoints or credentials are stored in Git.
5. Decide the supported host runtime and device-loss behavior.
6. Review encryption, authentication, portable device identity, and recovery.
7. Only then prepare a reversible USB package and verify it without formatting the user's drive.

The USB edition remains the final phase. Removing or formatting removable media is a separate destructive action and requires direct user authorization.
