# Windows local Firebase persistence

Project: `amira-db680`. These commands are for local emulators only. They do not deploy,
seed accounts, approve Hosts, grant Credits or modify application/business logic.

## Start

Use a fresh PowerShell terminal in `C:\Users\NiBS-GA\Amira-1`:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\firebase-local.ps1 -Action Check
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\firebase-local.ps1 -Action Start
```

`Check` validates configuration and snapshots without starting services or changing `.env`.
It may create the dedicated directory and append a new verification sidecar for a completed
export. `Start` refreshes only `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` in `.env` using the
single active physical Wi-Fi IPv4 with a default route. Other variables are preserved;
environment contents and secrets are never printed by this script.

The launcher uses the installed Node 20 executable directly, prepending its directory only
for its child processes. It does not run `nvm use` or change the global Node 22 Expo runtime.
On another machine, supply `-Node20Path 'C:\path\to\node.exe'` if automatic NVM discovery
does not find Node 20. Node 20 must remain compatible with the installed Firebase CLI;
no packages are downloaded or upgraded by this tooling. Functions dependencies and
the `nodejs20` runtime are unchanged.

Wait for Auth 9099, Firestore 8080, Functions 5001 and Storage 9199 to report ready.
The UI uses `http://127.0.0.1:4001`; LocalWP on 4000 is left alone. Hub 4400 and logging
4500 stay on loopback. A busy required port is an error; the launcher never kills its owner.

In a separate fresh terminal, start Expo only after all emulators are ready:

```powershell
Set-Location C:\Users\NiBS-GA\Amira-1
node --version
npx.cmd expo start --go --lan --clear
```

Node should still be 22. Both phones must be on the same trusted Wi-Fi, have SDK 58-compatible
Expo Go, and reach the laptop's current IP on 8081, 9099, 8080, 5001 and 9199. Check Private
network firewall permissions and access-point isolation if they cannot connect. Do not use
localhost as the phone host. Restart Metro after any IP refresh. This tooling does not
change firewall rules, phone settings or Expo Go installations.

Refresh the host without starting anything:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\firebase-local.ps1 -Action RefreshHost
```

## Backup and stop safely

Pause activity on both phones and stop Metro so no requests change data during export.
While emulators still run, use a second fresh PowerShell terminal:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\firebase-local.ps1 -Action Snapshot
```

This checks the project hub locator, process command and all four service endpoints, then
requests export **only from localhost**. It uses a new timestamp/GUID directory and verifies
the actual files and sizes. It never passes `--force` or selects an existing export target.
Wait for `Backup verified` before proceeding.

On Windows, `Snapshot` also handles the Firebase CLI's final `EPERM ... rename` failure.
Only an explicit error naming this request's exact destination qualifies; timeouts and
other failures still stop. The source must be a newly written Firebase temporary export
under `.local/firebase-runs/`, and the destination must not exist. The fallback validates
the source, copies it with exclusive file creation, compares every file's size and SHA-256,
rechecks the original, and validates the destination. The original is never moved or deleted.
An immutable `.copy-intent.json` and matching `.copy.json` completion record accompany the
snapshot; incomplete copies fail validation and cannot be automatically imported.

This fallback applies to the explicit `Snapshot` command, not Firebase's own shutdown
export. Always take a verified explicit checkpoint before stopping. It does not require
restarting the running emulators and does not update the hotspot IP.

In the emulator terminal, press **Ctrl+C once**. Wait for `Export complete` and all emulators
to stop. Do not close the terminal, force-kill Java/Node or restart Windows during export.
PowerShell may cancel the wrapper after Ctrl+C, so run `Verify` explicitly on the printed
exit-export path (or `Check` after shutdown to validate all snapshots):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\firebase-local.ps1 -Action Verify -SnapshotPath 'C:\Users\NiBS-GA\Amira-1\.local\firebase\amira-db680\<printed-directory>'
```

## Snapshot layout and recovery rules

Snapshots: `.local/firebase/amira-db680/<UTC timestamp>-exit-<unique suffix>/` or
`<UTC timestamp>-backup-<unique suffix>/`. Each contains `firebase-export-metadata.json`,
`auth_export`, `firestore_export` and `storage_export`. Verification writes a sibling
`<directory>.verified.json` with project identity and SHA-256 hashes, using exclusive creation.
Run logs are isolated under `.local/firebase-runs/`; CLI settings are isolated under
`.local/firebase-cli-config/`. All are ignored by Git. Snapshots can contain account credentials
and personal test data: keep them local and do not commit/share their contents.

With no snapshot, first startup omits `--import`. Otherwise, every candidate must pass
validation and the most recently written export manifest is imported. Startup exports to a **different new path**
on exit, preserving its input and all prior snapshots. No automatic pruning occurs.

Validation checks required services, confined paths/no links, JSON structure, Firestore
metadata and data shards, and Storage blob/metadata pairs. The exact empty Firestore 1.22.0
metadata encoding is supported; other empty encodings fail closed until reviewed. A completed
export's file inventory and hashes are checked on subsequent use. This detects changes and
partial exports; it is not a full semantic database or financial-ledger audit.

An incomplete/changed candidate stops automatic selection. Nothing is deleted and startup
does not silently fall back to an older snapshot. After reviewing the failure, explicitly
choose an intact earlier snapshot, leaving the suspect directory untouched:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\firebase-local.ps1 -Action Start -SnapshotPath 'C:\Users\NiBS-GA\Amira-1\.local\firebase\amira-db680\<verified-directory>'
```

A crash/power loss can lose changes since the last completed snapshot. Take checkpoints
before important testing and before sleep/restarts. The first validation exports in this
setup are empty baselines, not recovered prior users, balances or chats.

## Production isolation and limitations

The launcher checks the app project, emulator flag, fixed endpoints, rules/index paths,
Functions runtime and conflicting Expo environment overrides. It requires local Functions
parameter/secret files. The Firebase CLI and inherited Node Functions workers preload a
guard that rejects non-loopback TCP connections, including normal HTTPS/fetch traffic.
Real Firebase credentials, APIs, metadata services, secret fallback and external integrations
cannot be reached through those guarded connections. CLI cloud-lookup warnings may appear;
do not log in or disable the guard to resolve them. Missing emulator binaries must be
provisioned separately; the guard intentionally blocks downloads.

The guard is developer tooling, not an OS firewall sandbox. It does not govern phones,
Metro, Java or unrelated processes, and must not be bypassed by custom native networking.
The app's existing development emulator routing is unchanged: use the checked local `.env`
and never disable its emulator flag. For OS-enforced isolation or a demo-project migration,
plan a separate change. Do not test external Agora/billing services through this launcher.

No old UID is presumed valid. Account recreation, Host approval and bonus/pricing setup
remain separate, explicitly approved work.

## Validation performed (2026-11-03)

- PowerShell preflight and JavaScript syntax checks passed; Git whitespace checks passed.
- Firebase CLI 15.34.1 started all four services with Functions using Node 20.20.2.
- First startup omitted import and exported an empty baseline on Ctrl+C.
- Second startup imported that baseline; a separate backup and exit export each wrote five
  files (585 bytes) and passed inventory/hash verification. Auth had zero users.
- A concurrent startup check rejected occupied ports without stopping any process.
- Socket and fetch attempts to a non-local test hostname were blocked by the guard.
- Read-only simulated changed Auth data, malformed manifest, missing Storage directory and
  incomplete Firestore data were all rejected. Real snapshots were not damaged for testing.
- All emulators were stopped after validation; Node 22.13.1 and LocalWP remained available.
- Phone connectivity, populated-data restoration and business/account workflows were not tested.
