# Contract — Desktop Commands and User Workflows

**Consumers** Bundled React main webview, Tauri Rust command handlers, Rust vault/recovery services.
**Version** Initial application IPC contract. This is a local interface, with no HTTP service.

The frontend invokes only the commands listed here. Use Tauri's typed Serde request/result
DTOs with snake_case command names and fields and a stable tagged result/error shape. UI and
core operation semantics follow [data-model.md](../data-model.md) and [vault-format.md](./vault-format.md).

## 1. Security and authorization boundary

- Explicitly register allowed app commands in the Tauri app manifest/build script and allowlist
  them in a capability for the bundled main webview only. Enable strict bundled-asset CSP and
  only required local IPC/event permissions. Disable remote navigation, external asset protocol,
  broad filesystem/shell commands and release devtools. Bundle fonts and icons locally.
- Work in Rust with native picker/drop grants. No command accepts an arbitrary frontend path,
  raw filesystem handle or raw ciphertext key. Rust issues an opaque `grant_id` after native
  selection or native file-drop event. A grant binds approved handles/identities, purpose,
  window, wizard/session epoch and consumption state. Recheck on invocation and before I/O.
  DnD imports originate in the native event handler, not a JS event carrying paths. A keyboard
  user uses the same native selection flow.
- IPC requests that touch unlocked metadata or files must include the current `epoch`, and all
  replies with sensitive data plus job events include that epoch. Rust checks session and job
  validity before use/publication; UI discards late replies/events after invalidation. `epoch`
  is an opaque generation marker, not a credential. Rust owns master, metadata and file keys,
  sessions, grant handles, job locks, credential files and all filesystem writes.
- Passphrase and recovery-key form values are transient IPC inputs to create, unlock, recovery,
  confirmation and passphrase change only. Creation returns the recovery text once for the
  setup view. Clear these UI fields after use/close/lock, never persist or trace them. Do not
  capture secrets in diagnostics, crash upload, frontend devtools or clipboard automation.
  Passphrase inputs are nonempty exact UTF-8, at most 1024 bytes; recommend a long strong phrase.
- One active long-running job and one active local mutation pipeline per selected vault; use a
  local writer lease across app instances. Confirmed session plus healthy local state is required
  for portable mutation. Authenticated reads of available entries remain possible when writes
  are suspended; wrong/unauthentic credentials cannot view the inventory.
- Manual, five-minute focused-app inactivity, OS screen lock, sleep and session deactivation revoke
  access immediately, invalidate grants/epoch, hide sensitive window content, request safe job
  cancellation, clear DOM/selection/display caches and drop keys/buffers as workers stop.
  Complete an already-linearized verified commit or output, otherwise abort publication. Resume
  shows locked UI and requires fresh passphrase; monitor failure fails closed. No background
  operation renews the timer. Trusted bundled input listeners report actual user interaction;
  Rust checks focused main window/session and owns the monotonic expiry timer.

## 2. Shared data types

| Type | Fields and rules |
| --- | --- |
| `AppState` | `view` = `welcome`, `locked`, `setup_pending`, `recovery_pending`, `unlocked`, `locking`; `epoch`; safe `status_code`; `can_write` when authenticated; optional safe vault ID. Locked/welcome omit entry details. |
| `GrantSummary` | `grant_id`, `purpose`, `risk` = `local`, `may_sync`, `unknown`, `requires_acknowledgment`; optional current-selection display string only in active permitted view. No path echo accepted as authority. |
| `EntryDisplay` | `entry_id`, `parent_entry_id`, `kind`, `name`, optional logical size/timestamp, availability/integrity status; only while authenticated. IDs are opaque. |
| `Page` | `epoch`, opaque `snapshot_id`, `entries`, optional opaque `next_cursor` bound to snapshot, folder and epoch. Default 100 items; max 500 per request. A manifest change invalidates cursor. |
| `HealthDisplay` | Local encryption, local availability, integrity, conflict, remote state, `can_write`, `checked_at`; optional aggregate bytes/counts/recent activity. No paths or remote success inferred from local state. |
| `JobUpdate` | `epoch`, `job_id`, `kind`, `state`, `phase`, item count completed/total, byte progress (known total or indeterminate), safe error code(s), authorized affected entry IDs or transient item display names when unlocked. Terminal state distinguishes committed/verified, failed, cancelled and interrupted items. |
| `Collision` | `epoch`, `job_id`, opaque `collision_id`, affected display name and reason; actions `skip`, `rename`, `choose_destination`. No implicit overwrite. |
| `Error` | `code`, safe message, `retryable`, optionally opaque entry/job ID and item display string in valid epoch. No raw OS exception string, secret, ambient absolute path or crypto oracle detail in diagnostics. |

Every command returns `{ ok: true, value: ... }` or `{ ok: false, error: Error }`. The backend
may use the Tauri error branch to convey the same typed error; the frontend adapter normalizes
both. Malformed inputs or missing fields fail before I/O. Numeric progress encoded as precise
bounded DTO values (decimal strings for u64 beyond JS safe integers). Local settings/job
persistence uses sanitized codes/counters, not display strings.

## 3. Commands

`epoch` is required for wizard/unlocked operations; `get_app_state`, `choose_location` in welcome,
`select_vault`, `lock_vault` and app-level settings may operate in a locked/welcome context.
All requests are associated with the originating window and current wizard/session epoch in Rust.

| Command | Inputs (in addition to epoch where applicable) | Successful result and semantics | Requirements |
| --- | --- | --- | --- |
| `get_app_state` | none | `AppState`; no decrypted details in welcome/locked/locking | FR-001, FR-020, FR-033 |
| `choose_location` | purpose `create_parent`, `open_vault`, `recover_vault`, `import_files`, `import_folder`, `restore_destination` | Native dialog returns `GrantSummary` or cancellation. Enforce purpose and session eligibility; estimate plaintext sync risk for source/destination. | FR-002, FR-009, FR-013, FR-015, FR-025 |
| `select_vault` | approved open grant | `AppState` locked; select local enrollment by vault ID; if absent offer recovery. No authentication implied by selection. | FR-001, FR-005, FR-020 |
| `create_vault` | create parent grant, passphrase, `acknowledge_single_writer`, explicit risk acknowledgment where required | `AppState` setup_pending + one-time `recovery_key` display. Create dedicated empty vault with local unconfirmed envelope; existing data untouched. | FR-002, FR-003, FR-025, FR-027 |
| `confirm_recovery_key` | recovery text, saved-separately confirmation | Authenticate saved key + inventory, atomically set confirmed local flag; `AppState` unlocked with sample restore offer. Incorrect key stays pending. | FR-003, FR-004, FR-006 |
| `unlock_vault` | passphrase | `AppState` unlocked or setup_pending based on authenticated local flag. Verify head and health, failed auth leaves state/data intact. | FR-006–FR-008, FR-020, FR-031 |
| `begin_recovery` | recovery grant, recovery text, `acknowledge_single_writer` | `attempt_id`, safe authenticated health summary; invalid version/key/head no enrollment. An incomplete file set reports incomplete and offers available-file recovery. | FR-005–FR-008, FR-026–FR-028 |
| `recover_vault` | `attempt_id`, new local passphrase | Validate current authenticated head again, atomically create fresh local credential, return unlocked `AppState` and offer a test restore of owner-selected existing vault files. Recovery envelope unchanged. | FR-005–FR-008, FR-027–FR-028 |
| `cancel_recovery` | `attempt_id` | Invalidate attempt and discard volatile keys; no changes to vault. | FR-005–FR-006, FR-020 |
| `offer_sample_restore` | decision `accept` or `skip`; approved destination grant/risk acknowledgment if accepted | Skip returns state; accept starts a job importing bundled synthetic sample through normal confirmed-vault path and restoring it via normal verified restore. Offer before first real import; user can skip; sample remains a visible vault entry if imported. | FR-004, FR-013–FR-018 |
| `list_files` | optional parent entry ID, optional search text, cursor, limit | `Page` of direct children whose normalized name contains the normalized query across the entire selected folder, before pagination; null parent is root. Normalize query and names as NFC → full Unicode case fold → NFC, matching the model's sibling comparison, without changing stored or displayed names. Empty search lists all children. Bind the cursor to the original search text, snapshot, folder and epoch. Changing any invalidates it. No file keys, hashes, paths or encrypted inventory returned. | FR-010, FR-020, FR-023 |
| `import_files` | source grant IDs including native dropped selections, optional destination folder entry ID, risk acknowledgment | `job_id`, progress via job channel. All-or-nothing batch commit with original sources untouched. Unsafe/unstable source or conflicting name fails batch with affected item; user may retry corrected subset. | FR-009, FR-011, FR-015–FR-019, FR-025 |
| `rename_entry` | entry ID, new component name, expected `snapshot_id` | `job_id`; validated manifest transaction preserves IDs, file objects, and original files; collision fails with explicit safe retry. | FR-010–FR-011, FR-016 |
| `verify_vault` | none | `job_id`; authenticates current inventory and complete required object streams, reports incomplete/corrupt items. No plaintext files emitted. | FR-008, FR-012, FR-014, FR-017 |
| `verify_selection` | selected entry IDs, expected snapshot ID | `job_id`; verify selected files and descendants of selected folders against the authenticated snapshot, report per-item outcomes and scope without exporting plaintext. Reject stale selections. A successful selection check never marks the entire vault verified. | FR-008, FR-012, FR-017, FR-020 |
| `restore_files` | entry ID selection, restore grant, risk acknowledgment | `job_id`; restore selection with vault-relative paths and required ancestors, deduplicate descendants under selected folders; no other entries exported. Each verified file publishes exclusively. The recovery test offer invokes this same command for owner-selected existing files. Reads and verified restores of available files remain possible while incomplete vault health blocks writes. Report unavailable and failed items. | FR-013–FR-019, FR-025 |
| `resolve_collision` | job ID, collision ID, action `skip` / `rename` + safe component / `choose_destination` + new approved grant and risk acknowledgment | Continue, skip item/subtree or choose distinct destination; validate again. Applies to pending restore collision; previously completed outputs retained. Existing dirs are not silently merged; job-created confirmed directory handles may be reused. | FR-015–FR-018 |
| `get_job_status` | job ID | `JobUpdate`; only authorized current epoch. | FR-017, FR-020, FR-024 |
| `cancel_job` | job ID | Acknowledge cancellation; terminal result after cleanup. No rollback of completed verified outputs/commits. | FR-017–FR-018 |
| `get_vault_health` | none | `HealthDisplay`; aggregate dashboard info; status in locked state generic. | FR-030–FR-032 |
| `recheck_vault_health` | none | `job_id`; authenticate snapshot and recheck availability, conflict and affected integrity; issue new write readiness only on verified consistency. | FR-008, FR-029–FR-031 |
| `owner_interaction` | trusted app-input notification, no arbitrary deadline | Rust checks focused authorized window and epoch, renews monotonic five-minute idle deadline; background jobs do not call this. | FR-021 |
| `lock_vault` | none | Immediately invalidate epoch; `AppState` locking then locked after safe cleanup. Idempotent when already locked. | FR-020–FR-021, FR-024 |
| `change_passphrase` | current passphrase, new passphrase | Verify current envelope, create new salt and authenticated wrap with same master, atomic replacement; recovery unchanged. | FR-022 |
| `get_settings`, `set_theme` | none or `light` / `dark` / `system` | Safe preferences; fixed auto-lock guidance, separately saved recovery key guidance, credential/data loss and privacy limitations. | FR-024–FR-026, FR-033–FR-034 |

The sample offer is available in the confirmed-session setup flow. A restored sample uses the
same normal operation path and destination checks. The app does not force an import or restore
without the owner's consent. When a destination may synchronize plaintext, warn that incomplete temporary plaintext and
completed exports may be synchronized and that the provider may retain copies or versions after
local cleanup. After explicit acknowledgment, permit restoration to the approved destination
using restricted staging and the normal verified publication and cleanup protocol. Report local
cleanup as pending if the authorized root is unavailable and retry when it returns. Never claim
provider-held copies were removed. Guide the owner to inspect their provider account, retention
settings and other synced devices for any copies. Path warnings appear before the operation.

### Event/channel contract

`session_changed` carries a new `epoch`, sanitized `AppState`, and reason `manual`, `idle`,
`screen_lock`, `sleep`, `session_inactive`, `resume`, `monitor_unavailable`, `auth` or `closed`.
`job_update`, `collision_required`, `health_changed` and `native_import_grant` carry their
matching epoch and typed payload. Listen only in main bundled view, using scoped subscriptions
or Tauri channels; renderer cannot synthesize native authorization or state changes by emitting
events. Rust checks job IDs, collision IDs and grants, and frontend unregisters/rejects stale
subscriptions on lock. On lock and startup present only path-free cleanup-pending summaries.

### Error/status codes

| Code | Behavior |
| --- | --- |
| `AUTH_FAILED`, `RECOVERY_KEY_INVALID` | Stay locked/pending; original vault/local envelope unchanged. |
| `RECOVERY_UNCONFIRMED`, `WRITER_ACK_REQUIRED` | Block affected import/write or setup/recovery until user completes required step. |
| `LOCKED`, `EPOCH_EXPIRED`, `GRANT_INVALID`, `MONITOR_UNAVAILABLE` | Revoke/deny unauthorized work; reauthenticate or select again when appropriate. |
| `FORMAT_UNSUPPORTED`, `METADATA_INVALID`, `INTEGRITY_FAILED` | Distinguish unsupported/malformed/auth failed metadata or corrupted stream; never publish unverified file. |
| `DATA_MISSING`, `PLACEHOLDER`, `CONFLICT`, `WRITE_SUSPENDED` | Show incomplete/conflict, suspend writes; guide client download/pin/conflict resolution and recheck. |
| `PATH_UNSAFE`, `NAME_INVALID`, `NAME_COLLISION`, `STAGING_UNSAFE` | Reject unsafe output/input; offer explicit retry/skip/distinct choice where applicable. |
| `LOCATION_UNAVAILABLE`, `EXISTS`, `DISK_FULL`, `SOURCE_CHANGED`, `IO_FAILED` | Preserve committed data/verified outputs; correct owner action when possible. |
| `BUSY`, `CANCELLED`, `INTERRUPTED`, `CLEANUP_PENDING` | Accurate job terminal/progress state; clean identified staging, retry inaccessible cleanup. |
| `RESOURCE_LIMIT`, `KDF_FAILED` | Bound parsing/derivation resources; safe failure without alternative weaker derivation or overwrite. |

## 4. Screen and user journey contract

| Screen | Required controls and status | Session behavior |
| --- | --- | --- |
| Welcome and Setup | Create / Recover, approved folder picker, passphrase + recovery-key display and confirmation, save-separately and sole-writer guidance, offer sample restore | Confirm required before imports; use native picker keyboard alternatives to drop. |
| Locked Vault | Password field, unlock, choose/recover vault, generic cleanup or lock status | No filenames, prior selection, path details or decrypted display state. |
| Dashboard | Text labels for local encryption, local availability, integrity, separate remote availability, conflict, storage use and activity; recheck and lock | Summary excludes sensitive paths; incomplete/conflict stops writes, with guidance. |
| My Vault | Folder navigation, selected item list, native import/drop, rename, verify, restore, progress, cancel, failure/collision resolution | Current epoch only; transient item results; actions honor health and job gate. |
| Security and Settings | Change passphrase, theme, manual lock, five-minute timeout and OS-lock explanation, credentials/availability/privacy guidance | Verify current passphrase; locked access to public guidance/theme only. |
| Recovery | Native selection, recovery secret input, sole-writer acknowledgment, validation/health outcome, new local passphrase, verified test restore | Invalid metadata/key never enrolls; incomplete files identified and no all-files success claim. |

Use product brand (Inter, deep teal, mint, warm gold, ivory), readable contrast in both themes,
logical focus order and visible keyboard focus, accessible labels, keyboard-operable dialogs,
status text accompanying colors, and progress/error announcements. Test all seven stories via
keyboard on both platforms. Do not restore unlocked filenames/selection from persisted frontend
state. A lock hides the sensitive UI and requires fresh authentication before exposing it again.
