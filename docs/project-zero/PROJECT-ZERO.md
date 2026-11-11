# Project Zero

Project Zero is IPA's compact local-first build intended for the removable drive, with the host providing CPU/RAM and optional runtime services.

## Current state

- The selected removable drive is the 16 GB SanDisk Cruzer Blade at `E:`. It is FAT32, healthy, and had 14.59 GB free during the 2026-11-11 inspection. Its label is `LINUX MINT`; the root contained only the Windows-managed `System Volume Information` directory.
- The drive was not formatted. Project Zero is deployed into a new versioned folder, preserving the existing root and its label.
- Release `0.1.0-preview.1` is a portable local Control Centre preview. It carries the server, web UI, Android link helper, feature registry, and selected documentation. It uses Node.js 24+ supplied by the host.
- Release `0.1.0-preview.3` refreshes the portable preview with checkpointed Mission Mode and current project documentation. It passed its 45-file integrity check and isolated login, health, shell, feature-registry, mission-list and mission-create checks; temporary runtime data stayed on the laptop and was removed.
- The portable launcher writes new app state under the release's `data` folder. No laptop `var/` folder, auth verifier, memories, tasks, API keys, or model weights are copied.
- A SHA-256 manifest checks accidental file changes before launch. It is not a signed authenticity guarantee.
- The initial USB release passed its 44-entry SHA-256 integrity check and an isolated smoke test. The latest preview.3 passed its 45-entry integrity check and exercised Mission Mode APIs from the USB source. Smoke-test data was stored temporarily on the laptop and removed afterward. This did not launch `Start-IPA.cmd` or test a second host.
- USB removal hot-switching, cross-device state sync, whole-state encryption, and testing on another host remain incomplete.

## USB readiness gates

1. Full automated suite passed: 46 tests. Preview.3 integrity and isolated login/health/shell/feature/Mission Mode checks passed.
2. Manually start `Start-IPA.cmd` from the release folder and confirm its printed local URL and first-run PIN behavior.
3. Verify the mobile browser connection over the existing USB reverse tunnel; phone dashboard sign-in has already passed.
4. Test on a second compatible host if available; Node.js 24+ is currently required.
5. Add full-state encryption and robust removal recovery before using the portable release for personal data.
6. Design safe laptop fallback and cross-device sync before enabling hot-switching.

Never unplug the drive while the portable server is running; stop it with `Ctrl+C` first. The app has no automatic USB removal detector yet. The PZ builder refuses to overwrite an existing versioned release and does not format the drive.
