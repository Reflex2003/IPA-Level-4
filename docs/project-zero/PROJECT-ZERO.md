# Project Zero

Project Zero is IPA's compact local-first build intended for the removable drive, with the host providing CPU/RAM and optional runtime services.

## Current state

- The selected removable drive is the 16 GB SanDisk Cruzer Blade at `E:`. It is FAT32, healthy, and had 14.59 GB free during the 2026-11-11 inspection. Its label is `LINUX MINT`; the root contained only the Windows-managed `System Volume Information` directory.
- The drive was not formatted. Project Zero is deployed into a new versioned folder, preserving the existing root and its label.
- Release `0.1.0-preview.1` is a portable local Control Centre preview. It carries the server, web UI, Android link helper, feature registry, and selected documentation. It uses Node.js 24+ supplied by the host.
- Release `0.1.0-preview.3` refreshes the portable preview with checkpointed Mission Mode and current project documentation. It passed its 45-file integrity check and isolated login, health, shell, feature-registry, mission-list and mission-create checks; temporary runtime data stayed on the laptop and was removed.
- Release `0.1.0-preview.4` adds the mobile navigation fix. Its 45-file manifest passed verification, and the launcher ran on this host; isolated login, health, shell, feature-registry, mission-list and mission-create checks passed on port 3115. The launcher forced its test state into the release's `data` folder, so this release must be cleaned before it is used for personal data. The dummy PIN verifier and test mission contain no personal project data.
- Release `0.1.0-preview.5` keeps the complete mobile navigation labels and bumps the service-worker shell cache to v2 so installed clients evict stale cached assets. Its 45-file manifest passed verification; the mobile CSS matches the laptop source. It has a fresh empty runtime data folder; launcher and physical phone refresh remain unverified.
- Release `0.1.0-preview.6` adds the first Resource Manager and System Doctor views and v3 mobile shell cache. Its 47-file, 475,816-byte package passed SHA-256 verification. Login, shell, Android-not-contacted response, and System Doctor package-integrity checks passed from the USB source; all temporary app state stayed on the laptop and the USB `data` folder remains empty. The USB launcher and fresh PIN flow still need a manual check.
- Release `0.1.0-preview.7` preserves preview.6 and packages the final System Doctor warning threshold and synchronized project documentation. Its 47-file, 476,089-byte manifest passed; isolated login, shell, Android-no-contact, and System Doctor package-integrity checks passed from the USB source. Temporary app state stayed on the laptop, and the USB `data` folder remains empty. The USB launcher and first-run PIN flow still need manual verification.
- The portable launcher writes new app state under the release's `data` folder. No laptop `var/` folder, auth verifier, memories, tasks, API keys, or model weights are copied.
- A SHA-256 manifest checks accidental file changes before launch. It is not a signed authenticity guarantee.
- The initial USB release passed its 44-entry SHA-256 integrity check and an isolated smoke test. Preview.4 passed its 45-entry integrity check and exercised Mission Mode APIs from the USB source. Its launcher was started from the USB on this host. A test-only auth verifier, audit log and mission remain in `preview.4\data`; no real PIN or personal records were used. Preview.5's fresh data folder is empty.
- USB removal hot-switching, cross-device state sync, whole-state encryption, and testing on another host remain incomplete.

## USB readiness gates

1. Full automated suite passed: 51 tests. Preview.7 integrity and isolated login/shell/Android-no-contact/System Doctor API smoke passed; preview.4 launcher and Mission Mode smoke evidence remains recorded separately.
2. Use preview.7 for a fresh first-run PIN check once its integrity check passes. Preview.4 still contains test-only smoke state and must not be used for personal data unless that state is cleared.
3. Refresh the mobile browser connection over the restored USB reverse tunnel; the v3 service worker should replace the stale shell. Visually confirm the complete workspace labels and new modules.
5. Test on a second compatible host if available; Node.js 24+ is currently required.
6. Add full-state encryption and robust removal recovery before using the portable release for personal data.
7. Design safe laptop fallback and cross-device sync before enabling hot-switching.

Never unplug the drive while the portable server is running; stop it with `Ctrl+C` first. The app has no automatic USB removal detector yet. The PZ builder refuses to overwrite an existing versioned release and does not format the drive.
