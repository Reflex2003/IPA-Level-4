# Security Architecture

## Trust boundary

The service listens only on IPv4 loopback. It rejects non-loopback socket peers and unexpected Host headers, does not enable CORS, uses a restrictive content policy and browser permission policy, and sets `nosniff`, frame protection, and no-referrer headers. Requests are size-limited.

## Local identity

- The configured Project Zero access PIN is the configured Project Zero PIN; it is never printed or returned by diagnostics.
- Only a salted scrypt verifier is stored in `var/state/auth.json`.
- The verifier is refreshed from the configured PIN on server start. Only a salted scrypt verifier is written to `var/state/auth.json`.
- Failed logins are rate-limited. Successful login issues a 12-hour HttpOnly, SameSite=Strict cookie.
- All API routes require a valid session. Writes additionally require exact local Origin and a session CSRF token.
- This is a single-user local-app barrier, not protection from malware or another process running as the same Windows user. Keep the Windows account and terminal private.

## Data handling

- Runtime files live under ignored `var/`; they are not versioned.
- Audit records contain action types and opaque record IDs; they do not record command text, memory values, tokens, or raw ADB output. The active log rotates at 256 KiB.
- `IPA_MEMORY_PASSPHRASE` enables AES-256-GCM protection for relationship entries and any entry explicitly marked sensitive. Without it, sensitive writes fail; plain categories remain local JSON.
- Keep that passphrase stable. Passphrase rotation/re-encryption is not implemented; changing it makes existing protected values unreadable unless restored with the original passphrase.
- Do not save passwords, API keys, recovery codes, or authentication tokens as ordinary memory. The app is not a password manager.
- Memory import replaces the current memory file and requires confirmation in both UI and API.
- Full-state backups use a versioned allowlist, gzip, scrypt-derived AES-256-GCM encryption, and authenticated restore into a new directory. They require a separate passphrase and never overwrite an existing destination; active runtime state remains plaintext at rest.
- Study cards and answers are local session-protected state. They are not sent to a model or added to personal memory; include them in encrypted state backups when needed.
- Full-state backups use a versioned allowlist, gzip, scrypt-derived AES-256-GCM encryption, and authenticated restore into a new directory. They require a separate passphrase and never overwrite an existing destination; active runtime state remains plaintext at rest.
- Model API keys are stored separately from model metadata; on Windows the secret store uses DPAPI user-scope encryption. Environment variables remain supported for OpenAI and Gemini.
- Conversations remain in process memory and clear on restart; they are not added to profile memory.

## Capability rules

Read-only local status, resource, task, memory, and device-view capabilities are exposed through explicit UI requests. Camera preview begins only after a click and browser OS permission. It uses video only, remains in the page, and stops on page exit. No microphone capture runs. Browser speech recognition is not configured because provider processing may be remote.

Cloud model requests require explicit per-message user consent. Arbitrary Windows commands, filesystem changes outside this app, device writes, automatic notification responses, background surveillance, and executing plugin code are disabled. A capability label is not permission to bypass Windows or Android controls. Destructive operations remain confirmation-gated.

## Known limits

- Same-user malware can read or manipulate the app's process and files.
- Ordinary memory and task/reminder JSON is not encrypted unless Windows disk encryption is active; IPA does not verify that state.
- Local HTTP is protected with loopback and session controls but is not TLS. Do not expose this server through port forwarding or bind it to a LAN interface.
- This implementation uses the explicitly configured Project Zero PIN. A server restart updates the local salted verifier.
- No tamper-resistant hardware identity, multi-user roles, voice authentication, or admin elevation is implemented.
