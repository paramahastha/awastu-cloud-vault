# Data Model — Desktop Vault Pilot

**Source** [specification](./spec.md) · **Format** [v1 portable vault contract](./contracts/vault-format.md) · **Interface** [desktop IPC contract](./contracts/desktop-ipc.md)

The model separates portable encrypted data, device-local state and volatile authenticated state.
Names, relationships, timestamps, logical sizes, hashes and wrapped file keys belong inside
manifest ciphertext. Rust owns all domain and secret types. IDs are generated with a cryptographic
random generator, 128 bits and serialized as lowercase 32-hex-character strings. No owner identity,
account or server record is needed.

## Portable entities

| Entity | Fields | Relationships / validation |
| --- | --- | --- |
| Vault bootstrap (`vault.json`) | `format_version`, `vault_id`, `manifest_id`, `wrapped_metadata_key`, `recovery_envelope_hash`, `head_auth` | One current head; a single authenticated metadata-key envelope and recovery envelope; version and IDs constrained by the format. Authenticate bootstrap before trusting any references. |
| Recovery envelope (`keys/recovery.wrapped`) | `format_version`, `vault_id`, `nonce`, `ciphertext` | One per vault. AEAD under separately saved 32-byte random recovery secret, contains only master key. Immutable across passphrase changes and replacement recovery. |
| Vault inventory / manifest | `vault_id`, `manifest_id`, `generation`, `parent_manifest_id`, `entries[]` | Immutable encrypted snapshot. Generation zero has no parent and no entries; each committed successor increments generation and identifies its predecessor. All entries belong to this vault. |
| Vault entry | `entry_id`, `parent_entry_id`, `kind`, `name`, `modified_at` (optional timestamp), `file` (file-only metadata) | ID remains stable across rename. Null parent denotes implicit root; any other parent must be an existing folder. Sibling names unique under portable collision rules; no cycles or orphan entries. Empty folders are explicit entries. |
| File metadata | `object_id`, `logical_size` (u64 bytes), `sha256` (32 bytes), `wrapped_file_key` | Exactly one object and fresh 32-byte key per imported file; no object reuse/deduplication. Independently authenticated wrapping binds file entry and object. Renaming changes manifest metadata only. |
| Ciphertext file object | Opaque ID in path, Secretstream header, padded authenticated frames, final tag | One immutable object per file; expected length and frame sizes calculated from authenticated metadata. Complete tag, hash, length, padding and EOF checks required for verified status. |

The owner's recovery key is a separate credential held outside the vault. The bootstrap and
filenames disclose only identifiers, version, encrypted envelope information and ciphertext size
buckets. No original path or source location is included. The current head is the authoritative
committed state. Predecessors are transaction/conflict evidence, with no UI for restoring previous
snapshots in this pilot.

## Device-local entities

Store under the app's private local data directory, outside all sync roots. Atomic replacement
and explicit format versions are used for credential files; SQLite remains auxiliary.

| Entity | Storage and fields | Rules |
| --- | --- | --- |
| Local credential | Separate `credentials/<vault-id>.awlocal` file with format version, vault ID, random local enrollment ID, Argon2id algorithm, salt, ops, memory, nonce, ciphertext | Local passphrase-derived key opens master key plus recovery-confirmed boolean. Bind local enrollment identity and KDF parameters into AAD. Unique salt for each new enrollment/passphrase. Authenticated recovery confirmation flag controls import. No readable passphrase/master/recovery secret. |
| App settings | SQLite `settings` (`schema_version`, `theme`, optional last vault ID, non-sensitive preferences) | Fixed five-minute auto-lock; settings cannot disable required locks. Vault folder selected natively on launch/recovery; no readable persisted root locator required. |
| Job record | SQLite `jobs` (`job_id`, `vault_id`, `kind`, `state`, aggregate counts and bytes, coarse timing, stable `error_code`) | No names, root paths, entry names, keys, arbitrary exception strings or plaintext. Detailed item-level results are ephemeral and cleared on lock. Persist interrupted jobs as interrupted; counters alone establish no commit. |
| Local journal key | Machine-local OS credential store (private app service identifier, per-install random 32-byte secret) | Separate from all vault keys; purpose-restricted to local authenticated job/commit/cleanup records. Explicit local/non-roaming store. It grants no vault access and is dispensable for portable recovery. |
| Commit intent / observed head | Sealed SQLite `commit_intents` (`job_id`, `vault_id`, encrypted/authenticated `expected_head`, `candidate_head`, reserved object IDs, phase) and `observed_heads` (`vault_id`, sealed last accepted head/generation) | Commit journal is flushed before final object/manifest publish. Resume only after comparing authenticated disk state. Watermark reports observed rollback; missing journal on new host is allowed, with ambiguous published descendants reported as conflict. |
| Restore cleanup | Sealed SQLite `cleanup_records` (`job_id`, random staging identifier, encrypted/authenticated root locator and identity, staging directory identity, staging file IDs and identity, phase) | Durable intent before stage creation; record exclusive file identity before writing plaintext. No final plaintext name, source path or content persisted. Cleanup after restart requires re-opening and matching exact directory/file identities. Unavailable roots stay pending; cleanup never deletes completed output paths. |

Local journals use AEAD with random nonces, a journal-specific version and AAD bound to install,
vault, job and record purpose as applicable. Transactions persist intents before filesystem effects.
Settings DB loss cannot prevent portable recovery. Restore requires a successfully created durable
cleanup record before any plaintext write. If local state is missing on the original machine,
untracked staging cannot be blindly removed; user guidance identifies the need for safe cleanup.
The headless harness injects local state behind the same interface and tests portable recovery
with no previous installation files.

## Volatile entities

| Entity | Fields | Lifecycle |
| --- | --- | --- |
| Vault owner | Inferred owner of current successful credentials and native approved paths | Single owner; no account identifier. Owner acknowledges sole active writer on setup/recovery. |
| Session | `vault_id`, `epoch`, state, monotonic deadline, key handles, authenticated snapshot, health, local enrollment ID | Rust-only keys and handles; display DTOs allowed only in matching active epoch. One selected unlocked vault per app instance; local writer lease prevents overlapping local mutations. |
| Path grant | Random `grant_id`, approved root/file handles and identities, purpose (create/open/recover/import/restore), originating window, session/wizard epoch, consumption state | Issued by native selection or native drop as applicable; purpose-bound and limited lifetime. Revalidate on use, invalidate at lock/cancel, reject arbitrary renderer strings and symlink/junction paths. |
| Pending recovery | `attempt_id`, selected approved vault, authenticated master/metadata key handles, authenticated manifest/head, health, epoch | Created only after recovery key and manifest authentication. No local enrollment until new local passphrase successfully written. Timeout/lock/cancel destroys it. |
| Operation | `job_id`, session epoch, kind, snapshot/head ID, selected entry IDs/grants, cancellation token, totals, committed or verified item results | Exactly one long-running data job at a time in the pilot. Rust checks readiness before each sensitive step and at publish. List results use opaque IDs; cancellation never rolls back completed verified exports. |
| Vault health | `local_encryption`, `local_availability`, `integrity`, `conflict`, `remote_availability`, `checked_at`, ephemeral affected entry IDs/errors | No sensitive paths in overview. Local availability and authenticated metadata are insufficient to claim all file bytes verified; full verify scans every required current object. |

## Validation rules

- Validate format version and strict JSON schemas, ID encodings, envelope/nonce/tag lengths,
  checked numeric ranges and manifest limits before using any untrusted data. Reject duplicate
  keys/IDs, duplicate sibling names, dangling parents, cycles and inconsistent generations.
- For v1 new entries, preserve exact UTF-8 spelling if valid, use NFC → full Unicode case fold →
  NFC for conservative sibling equality, and reject empty/dot/dot-dot names, invalid Unicode,
  NUL/control characters, slash/backslash, Windows illegal characters and alternate stream colon,
  reserved Windows device names (including extensions and superscript-digit forms), trailing dots
  or spaces and platform-overlong components/paths. Actual target-volume collision checks remain
  authoritative. A portable reader preserves valid legacy names and reports unrepresentable
  restoration names for skip or explicit safe replacement; traversal components are invalid
  metadata. An import batch with invalid names, unreadable/unstable source or unsafe links fails
  before commit; the user can retry a corrected selection. Folder restores preserve empty dirs.
- Only regular source files and real directories are imported; reject unsafe links, junctions,
  redirection points, device files and nonregular objects. Detect source mutation via opened-file
  identity/metadata, byte count, post-read state and verification; never modify sources. Read
  authorized handles and reject a vault root as an import source or a destination within a vault.
- Accept nonempty passphrases within a bounded 1024-byte UTF-8 input, using exact bytes without
  trimming/normalization; explain use of a strong long passphrase. Enforce reader KDF parameter
  bounds before derivation.
- Verify the recovery envelope and authenticated head/inventory before enrollment. Missing file
  objects may leave an authenticated inventory usable for partial reads; affected items are
  unavailable, no complete-recovery claim and no vault mutations until consistency re-established.
- Use independently randomized envelope nonces; never reuse an object ID/key for a changed file.
  Check sizes and counts before allocation. No plaintext filesystem outputs before a complete
  authenticated stream and expected hash, except restricted temporary staging that is never
  exposed as a final filename. Protect staging from other local users. When the approved
  destination may synchronize plaintext, warn before restoration and allow the owner to continue
  after acknowledgment, including the possibility that incomplete staging plaintext synchronizes
  and the provider retains copies or versions even after local cleanup. The app does not claim
  those provider copies were removed. If the original authorized local root is inaccessible,
  report cleanup pending until it is accessible and exact-identity cleanup succeeds.
- Check local writer lease, recovery confirmation, session epoch, readiness and unchanged expected
  head before each mutation. Lock cancels sensitive jobs and races with atomic publication only
  across one serialized boundary (a publication already committed remains valid).

## State transitions

### Enrollment and session

```mermaid
stateDiagram-v2
    [*] --> Welcome
    Welcome --> SetupPending: create empty vault + local envelope
    Welcome --> Locked: select enrolled vault
    Welcome --> RecoveryPending: authenticate recovery key + head
    Locked --> SetupPending: daily auth, unconfirmed enrollment
    SetupPending --> Unlocked: confirm saved recovery key
    RecoveryPending --> Unlocked: save new local envelope
    RecoveryPending --> Locked: cancel / lock / failure
    Locked --> Unlocked: daily auth + metadata authentication
    Unlocked --> Locking: manual / idle / OS lock / sleep
    SetupPending --> Locking: lock / timeout
    Locking --> Locked: revoke epoch, cancel, clear state and release keys
    Unlocked --> Unlocked: change local passphrase atomically
```

Wrong credentials, malformed/unsupported format and a cancelled wizard do not enroll or change
portable data. If interrupted before setup completes, an authenticated unconfirmed enrollment
resumes confirmation. Recovery supports a missing original enrollment; a successfully entered
recovery key confirms custody, subject to the sole-writer acknowledgment. Health is orthogonal
to `Unlocked`: browse and verified reads may be possible with an incomplete or conflicting vault,
but writes remain blocked. Recovery from an invalid/unauthentic head never reaches `Unlocked`.

### Import and rename commit

`planned → staged → objects_verified → manifest_verified → head_published → completed`

- Stage ciphertext and a candidate encrypted manifest with a durable intent. Publish only
  authenticated immutable objects referenced by the candidate; finalize manifest next. Head
  replacement is the single linearization point; only after it is durable may UI show committed
  new entries. Rename follows the same manifest flow and reuses existing immutable objects.
- Before head publication, failure/cancellation leaves the old committed head. Remove only
  artifacts proven to belong to the unpublished local intent and safe to remove; unknown data
  is preserved. After publication, finalize bookkeeping on restart if needed; retain the new
  committed state. Forks, inconsistent head and uncertain external changes block further writes.

### Verify and restore jobs

`queued → running → completed | partially_completed | cancelled | failed | interrupted`

Restore processes each file using `authorized → cleanup_intent → private_stage → verified →
exclusive_publish → cleanup_done`. On collision retain verified staging only for the explicit
resolution within the still-active job, or discard it; cancellation removes staging. Already
published verified files persist even if a later item fails. Verify consumes ciphertext streams
and outputs aggregate/item-level integrity outcomes without staging plaintext. Restart does not
resume an old unlocked job automatically; clean up and request fresh authentication.

### Health and write gate

| Dimension | Values / transitions |
| --- | --- |
| Local encryption | `ready` for the recorded authenticated commit after bootstrap/inventory validation (object availability and full integrity are separate); `unconfirmed` for incomplete setup; `invalid` for failed authentication; `unknown` when locked/uninspected. |
| Local availability | `checking` → `complete` (required local files and sizes consistent), `incomplete` (missing or placeholder), or `unknown` (cannot inspect). |
| Integrity | `unknown` / `checking` → `verified` only after full stream/metadata verification; `failed` for corruption; incomplete verification does not reset a known failure. Invalidate verification when snapshot/objects change. |
| Conflict | `none`, `detected` or `unknown`. Detect duplicate heads, authenticated forks or ambiguous unreferenced manifests and rollback relative to observed head. |
| Remote availability | `unknown` by default, `pending` / `available` / `unavailable` only with trustworthy provider evidence for the current snapshot; evidence invalidated on change or staleness. |

`can_write = authenticated confirmed session AND local writer lease AND complete local
availability AND consistent authenticated snapshot AND conflict == none AND no known integrity
failure AND no competing data job`. Full verification of affected data is required to clear a
previous incomplete/corrupt/conflicting state. Provider remote status alone does not gate offline
writes when the locally complete consistent state is established. Health, progress and error
summaries are textual and path-free on the dashboard.
