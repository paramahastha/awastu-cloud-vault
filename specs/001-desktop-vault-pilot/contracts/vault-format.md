# Contract — Portable Vault Format v1

**Status** Design contract for the first supported format. Freeze v1 and its compatibility
fixtures after the two-direction native recovery milestone and KDF benchmark.

**Consumers** Independent Rust vault/recovery engine, desktop shell, compatibility fixtures and
future supported-version readers. See [data model](../data-model.md) and [research](../research.md).

## 1. Portable layout and encoding

```text
<approved vault root>/
├── vault.json
├── keys/
│   └── recovery.wrapped
├── manifests/
│   └── <manifest-id>.awmanifest
└── objects/
    └── <object-id>.awenc
```

All IDs are 16 random bytes, encoded as exactly 32 lowercase hex characters for JSON and file
names. Hex for SHA-256 is 64 lowercase hex characters. Binary JSON fields use standard padded
RFC 4648 Base64 with canonical encoding. Version number is integer `1`; JSON is UTF-8, strict
schema with required fields and no unknown/duplicate fields. All integers have checked numeric
ranges before conversion/allocation. No names, paths, original timestamps, logical sizes or
content hashes are stored outside encrypted inventory. File object lengths expose size buckets;
provider counts and transfer timing remain observable. Temporary ciphertext artifacts use opaque
random names and a `.tmp` suffix on the same volume and are removed only when attributable to
an interrupted local intent. No plaintext file staging is in the vault folder.

`vault.json` (sole committed-head reference, maximum 4 KiB):

| Field | Type / required value |
| --- | --- |
| `format_version` | u32, 1 |
| `vault_id` | ID |
| `manifest_id` | ID of current authenticated inventory |
| `wrapped_metadata_key` | AEAD envelope `{nonce, ciphertext}`; 24-byte nonce, 48-byte combined ciphertext of 32-byte metadata key |
| `recovery_envelope_hash` | SHA-256 hex of exact bytes of `keys/recovery.wrapped` |
| `head_auth` | AEAD envelope `{nonce, ciphertext}`; 24-byte nonce, 16-byte combined ciphertext of empty message under metadata key |

`keys/recovery.wrapped` is a UTF-8 JSON document at most 4 KiB containing `format_version`,
`vault_id`, and `envelope` (`nonce`, `ciphertext` of 32-byte master key under random recovery
secret, 48 bytes combined). It is immutable across ordinary operations. Matching digest and
vault ID are mandatory during head validation. Do not rewrite portable bootstrap, envelope or
inventory in response to unknown versions, wrong keys or unauthentic data.

## 2. Authenticated bytes and keys

Random master, recovery, metadata and individual file keys are independent 32-byte secrets.
Use libsodium XChaCha20-Poly1305 IETF combined AEAD with an independently generated 24-byte nonce
for each wrapping, manifest or head authentication operation. AAD is unambiguous binary data
with this prefix and exact context lengths, using raw decoded IDs and integer encodings. This
keeps JSON ordering and presentation independent of authentication.

```text
AAD = ASCII("AWASTU") || 0x00 || u32le(1) || purpose:u8 || vault_id:16 || context
```

| Purpose (u8) | Key used | Context bytes in order | Plaintext |
| --- | --- | --- | --- |
| 1 Recovery master envelope | Recovery secret | empty | master key (32) |
| 2 Metadata-key envelope | Master key | empty | metadata key (32) |
| 3 File-key envelope | Master key | entry ID (16), object ID (16) | file key (32) |
| 4 Manifest | Metadata key | manifest ID (16) | inventory JSON UTF-8 |
| 5 Head authentication | Metadata key | manifest ID (16), wrapped metadata nonce (24), wrapped metadata ciphertext (48), recovery envelope digest (32) | empty |
| 6 File stream (per frame) | File key (Secretstream) | entry ID (16), object ID (16) | logical bytes, padding or final empty message |
| 7 Local master envelope | Argon2id-derived local wrapping key | enrollment ID (16), Argon2id algorithm ID (u32le, 2 for Argon2id v1.3), salt (16), ops (u64le), memory bytes (u64le) | master key (32), confirmed flag (u8, 0 or 1) |

Purpose 7 is a separate device-local format, initially version 1, stored outside the portable root.
The prefix version for that record refers to its own envelope version. The local enrollment
record has `format_version`, `vault_id`, `enrollment_id`, explicit `algorithm`, `salt`, `ops`,
`memory_bytes` and `envelope` fields. Derived key length is 32, reader accepts only explicit
Argon2id 1.3, 2–4 ops and 64–256 MiB with valid native size conversions; initial write profile
3 ops/256 MiB benchmarked on target platforms before freeze. New passphrases use independent
salts. Passphrase bytes are exact UTF-8 (nonempty; at most 1024 bytes); no normalization.
Confirmation may update the local flag with the same derived key and a new random nonce;
no recovery secret is retained in the local enrollment. Wrong credentials or allocation failure
leave the previous local envelope intact. Local key material is wrapped even on a lost device.

### Recovery text

`AW1-` followed by 52 unpadded RFC 4648 Base32 characters (13 groups of four separated by `-` in
canonical display). Accept ASCII case-insensitive letters and either ungrouped or correctly
grouped text, optional surrounding ASCII whitespace. Require correct prefix, alphabet, length,
32 decoded bytes and zero unused pad bits. Never log the text, persist it in app state or put it
in the vault. Confirm by reopening the recovery envelope, comparing the master key in constant
time and authenticating the head and manifest before setting the local flag. If interrupted
before the owner ever saves the key, imports remain blocked; the owner may create a fresh vault
at another approved location.

## 3. Manifest envelope and inventory

`manifests/<manifest-id>.awmanifest` bytes have the following exact order.

| Segment | Length |
| --- | --- |
| Magic `AWM1` (ASCII) | 4 |
| Random AEAD nonce | 24 |
| AEAD ciphertext of UTF-8 JSON, including tag | plaintext length + 16 |

Maximum plaintext inventory size 64 MiB, at most 100,000 entries, nesting depth at most 256;
reject over-limit input before allocating based on it. Reject unsupported magic, malformed
length, invalid JSON or authentication failure. Inventory schema:

| Field | Type / rules |
| --- | --- |
| `vault_id`, `manifest_id` | IDs matching authenticated outer context |
| `generation` | u64, zero for the initial empty commit; increments exactly once per publication |
| `parent_manifest_id` | null for genesis, otherwise previous manifest ID |
| `entries` | Array of entry objects, with unique `entry_id` |
| entry `entry_id`, `parent_entry_id` | ID, nullable ID; null parent is implicit root, other parents refer to a directory entry |
| entry `kind` | `file` or `directory` |
| entry `name` | Single Unicode component, exact display spelling; validate path safety and sibling collision rules in [data model](../data-model.md) |
| entry `modified_at` | UTC ISO 8601 timestamp or null; encrypted |
| entry `file` | null for directory, else `{object_id, logical_size, sha256, wrapped_file_key}` |
| `object_id` | Unique ID within snapshot, immutable content; object path formed solely from ID |
| `logical_size` | u64 bytes, checked padded length and ciphertext length arithmetic |
| `sha256` | Digest of logical file bytes (including empty file's hash), encrypted |
| `wrapped_file_key` | AEAD nonce and ciphertext for 32-byte file key, bound to entry and object |

Validate all relationships, bounds, ID/file type uniqueness, generation links and name policy
before using any entry. Never interpret manifest strings as ambient absolute paths. The first
manifest is empty, a directory is represented even with no children, and rename keeps the
entry and file object IDs/key/hash stable. Restore can offer corrected names for target-volume
incompatibility and case/Unicode collisions; an unsafe or malformed inventory is rejected.

## 4. Ciphertext file stream

`objects/<object-id>.awenc` bytes, in order:

| Segment | Length |
| --- | --- |
| Magic `AWO1` (ASCII) | 4 |
| libsodium Secretstream XChaCha20-Poly1305 header | 24 |
| Encrypted `TAG_MESSAGE` frames over padded data | each plaintext frame length + 17 |
| Encrypted `TAG_FINAL` over empty message | 17 |

For authenticated logical size `L`, compute padded length `P = max(4096, round_up(L, 4096))`
with checked arithmetic. Encrypt exactly `L` logical bytes followed by `P−L` zero bytes. Split
into consecutive plaintext chunks of at most 1,048,576 bytes (full chunks first, final chunk gets
remaining bytes). Each data frame uses purpose 6 AAD and `TAG_MESSAGE`. No per-frame length field
is needed because `P` and chunk size determine all expected message lengths. Append one explicit
empty `TAG_FINAL` frame, including for zero-length files and exact chunk multiples. The expected
ciphertext length is `4 + 24 + P + 17 * (ceil(P / 1048576) + 1)`, computed safely. Secretstream
maintains nonce/order state internally. Reject unexpected tag, frame length, failed authentication,
missing final tag, nonzero padding, wrong logical byte count, SHA-256 mismatch or any trailing
byte. Check availability metadata before reading; integrity requires the full stream check even
if nominal lengths match. Verify hashes incrementally over logical bytes only. Decrypt at most
one frame at a time with bounded work queues. Verification sinks logical bytes without exporting;
restore writes logical bytes to private staging and publishes only after all checks pass.

## 5. Publication and recovery protocol

1. Create a new dedicated directory beneath the approved parent, never overwrite existing vault
   data. Generate keys, recoverable genesis manifest and local unconfirmed enrollment. Stage,
   authenticate and finalize envelope/genesis, then publish `vault.json` last. Show the recovery
   key after success and block imports until saved-key confirmation. The sample-restore offer
   comes after confirmation.
2. To import, require a confirmed session, consistent local data and the local writer lease.
   Read approved source handles, validate stable file identity and size, generate fresh object
   keys/IDs and stage encrypted objects. Persist sealed local intent identifying reserved IDs,
   flush and completely verify staged objects, and publish exclusively. Build, validate, seal,
   flush and verify the successor manifest; publish it exclusively, keeping the old manifest.
3. Re-read and authenticate expected current head, validate references and conflict state, and
   serialize with the lock/cancel boundary. Atomically replace `vault.json` using a same-volume
   sibling temp; flush as supported. This is the single local commit point. No existing object
   or manifest is overwritten. Verify the resulting head; only then report success. A rename is
   the same manifest publication protocol without new file objects.
4. On interruption before the head commit, old head remains authoritative; clean known staging
   or provably abandoned unreferenced candidate files using local durable intent. If head already
   points to the new valid manifest, reconcile as committed. Preserve unknown data; a competing
   or ambiguous final manifest, malformed conflict copy or observed head rollback prevents writes
   until consistency is restored. Retain authenticated predecessors for transaction ancestry;
   no automatic garbage collection of immutable evidence in v1.
5. On daily unlock or replacement recovery, acquire approved root, validate version, unwrap
   master with local or recovery envelope, unwrap metadata key, authenticate head and recovery
   envelope digest, authenticate referenced manifest, validate relationships and inspect the
   defined folder layout, required current objects and predecessor consistency. Recovery uses
   only the folder and saved key; establish new local credential only after authentication. A
   missing object can be reported as incomplete and verified available entries can be restored,
   but the app cannot claim complete recovery and mutations stay blocked. A missing or invalid
   required bootstrap/recovery envelope/current manifest cannot be enrolled.
6. Sync relies on the existing client. A new head may arrive before dependencies; incomplete
   data and detectable conflicts block writes. Legitimate ancestors are not conflicting heads;
   a locally proven abandoned candidate can be reconciled, whereas an unknown sibling, descendant
   or branch must be resolved by owner/provider. A local authenticated head watermark detects
   rollback to observed older state. A clean machine cannot prove freshness of an otherwise valid
   complete historic snapshot. User guidance explains retention/deletion and rollback limits.

## 6. Compatibility fixtures and validation

Maintain synthetic v1 fixture directory, known test-only recovery key and independent path/hash
inventory under `tests/fixtures/v1/`, generated on one supported platform and recovered on the
other. Include initial empty vault, empty file plus nested/empty directories, size bucket and
chunk-boundary files, supported Unicode names and a committed rename. Negative cases alter each
header/envelope/head, substitute vault IDs, object IDs and file keys, mutate/truncate/extend frames,
remove empty-file final tag, swap objects, alter manifest schemas/relationships and simulate
missing/online-only data and manifest forks. Validate invalid Base32 pad bits, KDF bounds, wrong
passphrases/recovery keys and unsupported format versions. Validate previously supported fixture
readers whenever a format changes; a subsequent format needs explicit migration, compatibility
and offline recovery tests. Do not downgrade silently. Format docs published for users/developers
must reflect the frozen verified contract.
