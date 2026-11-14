# IPA state backup and recovery

This procedure protects the local runtime state files. It does not back up source code, installed runtimes, models, or a live Windows session.

## Included state

The tool allowlists `state/auth.json`, `state/memory.json`, `state/tasks.json`, `state/study.json`, `state/missions.json`, `state/reminders.json`, and the two audit log generations. It rejects symlinks, malformed JSON, unknown paths, files above 4 MiB, and a total plaintext state above 16 MiB. An empty state directory is not packaged as a misleading backup.

## Create an encrypted backup

1. Stop the IPA server with `Ctrl+C` so all state files represent one stable checkpoint.
2. Choose a private passphrase of at least 12 characters. Do not save it in the project or in the backup file.
3. In PowerShell, enter the passphrase without echo and run the command:

```powershell
$secure = Read-Host 'Backup passphrase' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:IPA_BACKUP_PASSPHRASE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  New-Item -ItemType Directory -Force -Path C:\IPA-Backups | Out-Null
  node tools/state-backup.js create .\var C:\IPA-Backups\ipa-state.ipa
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Item Env:IPA_BACKUP_PASSPHRASE -ErrorAction SilentlyContinue
  $secure.Dispose()
}
```

Use the actual IPA data directory in place of `.ar` when running Project Zero. Store USB backups outside the release folder (for example `E:\IPA-Project-Zero\backups`) so they do not change the verified package tree. The destination parent must already exist, and an existing backup file is never overwritten. The backup is compressed, then encrypted with AES-256-GCM using a key derived by scrypt. The passphrase is not stored in the archive.

## Restore without replacing live data

Restore always targets a **new path outside the Project Zero release folder**. It authenticates and validates the archive, writes to a temporary sibling folder, then renames that folder into place. It refuses an existing destination, wrong passphrase, modified archive, unsupported paths, and invalid state files. Keeping restored state outside the release prevents the manifest verifier from treating it as an unexpected package file.

```powershell
$secure = Read-Host 'Backup passphrase' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:IPA_BACKUP_PASSPHRASE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  node tools/state-backup.js restore C:\IPA-Backups\ipa-state.ipa C:\IPA-State-Restored
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Item Env:IPA_BACKUP_PASSPHRASE -ErrorAction SilentlyContinue
  $secure.Dispose()
}
```

Review the new directory before using it. On the laptop, set `IPA_DATA_DIR` to the restored directory before `npm start`. On Project Zero, set `IPA_RESTORED_DATA_DIR` to it before launching `Start-IPA.cmd`; the launcher's default remains that release's own `data` folder. This mechanism does not synchronize two live copies, encrypt active state at rest, or switch automatically when a USB drive disconnects. Keep separate verified backups before testing recovery on a real device.

## Verification scope

Automated fixture tests cover encryption, authenticated restore, wrong-passphrase refusal, tamper rejection, selected paths, and refusal to overwrite an existing destination. No real user state was backed up in the development checkpoint. Keep the USB launcher and physical restore flow marked manual until checked on the target host.
