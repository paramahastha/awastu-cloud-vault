# Phase 0 Research — Desktop Vault Pilot

**Date** 2026-12-18 · **Inputs** [specification](./spec.md), [constitution v1.0.0](../../.specify/memory/constitution.md), [product plan](../../docs/AWASTU_CLOUD_VAULT_PLAN.md)

The repository is a greenfield project. Decisions below resolve the technical context for Phase 1.
Official library and platform documentation was consulted on the planning date. Build, fault,
security and performance evidence must be produced on actual target machines during implementation.

## R1. Supported platforms and reproducible toolchain

- **Decision**: Target macOS 15.8 or later security-supported releases on Apple silicon and Intel
  with case-insensitive APFS, and Windows 11 25H2 x64 with NTFS and Evergreen WebView2. Validate
  each advertised architecture/OS combination; add later Windows releases after matrix testing.
  Use Rust 1.100.1 pinned in `rust-toolchain.toml`, native Apple targets and x86_64 MSVC on Windows,
  Node 24 LTS, pnpm 11, React 19, TypeScript 6, Vite 8, Tailwind 4, current compatible shadcn/ui
  components and Zustand 5. Pin the tested patch releases of Node, pnpm and packages at workspace
  setup and commit both lockfiles. Set explicit webview build targets for the oldest target OS.
- **Rationale**: The intersection includes the current OneDrive Mac requirement and supported
  Windows client releases; Google Drive and Dropbox also support those OS families. The toolchain
  supports Tauri and the required crypto binding. Native supported filesystems provide the
  required large-file, no-clobber publication and directory semantics. Limit the public support
  matrix to verified environments.
- **Alternatives considered**: Windows 10/24H2 Home or Pro, older macOS, wider filesystem support
  and Windows ARM64 would expand compatibility verification beyond the pilot. Node current
  releases have less predictable maintenance; Rust rolling stable weakens reproducibility.
- Sources: [Rust releases](https://blog.rust-lang.org/releases/), [Node release schedule](https://nodejs.org/en/about/previous-releases),
  [pnpm 11](https://pnpm.io/blog/releases/11.0), [Vite 8](https://vite.dev/blog/announcing-vite8.html),
  [Tauri webview versions](https://v2.tauri.app/reference/webview-versions/), [Tailwind compatibility](https://tailwindcss.com/docs/compatibility),
  [OneDrive requirements](https://support.microsoft.com/en-gb/onedrive/onedrive-system-requirements),
  [Windows supported versions](https://learn.microsoft.com/en-us/windows/release-health/supported-versions-windows-client),
  [Drive requirements](https://support.google.com/drive/answer/2375082), [Dropbox requirements](https://help.dropbox.com/installs/system-requirements).

## R2. Crypto library, key hierarchy and native integration

- **Decision**: Pin `libsodium-rs = "=0.3.1"` with its reviewed locked `libsodium-sys-stable`
  dependency. Use the regular build, without `fetch-latest` or optional optimized builds.
  Initialize once with `ensure_init`. Review native source/binary provenance, build scripts and
  signatures/checksums, especially any Windows prebuilt fallback; use an audited fixed native
  distribution if needed. Build/test on all target architectures before format freeze. Use the
  library's secure random generation, XChaCha20-Poly1305, Secretstream and incremental SHA-256,
  with `secrecy` and `zeroize` in owned Rust types. Use no first-party unsafe code.
- **Rationale**: The binding exposes supported sodium primitives and a streaming SHA-256 state.
  One 32-byte master key wraps a separate random metadata key and fresh random per-object file
  keys; a random 32-byte recovery secret wraps the master separately from the passphrase-derived
  local key. Each XChaCha20-Poly1305 envelope uses a fresh 24-byte nonce and fixed domain-specific
  AAD; authenticated head binds the current manifest and bootstrap envelope references. Key
  wrapping and serialization are specified in [vault-format.md](./contracts/vault-format.md).
- **Alternatives considered**: Homemade encryption/framing, using the passphrase directly as an
  encryption key, AES-GCM with an app-managed nonce counter and storing a raw key in an OS vault
  would diverge from the constitution or weaken portability/key custody.
- Sources: [libsodium-rs 0.3.1](https://crates.io/crates/libsodium-rs/0.3.1),
  [binding API](https://docs.rs/libsodium-rs/0.3.1/libsodium_rs/),
  [native build README](https://docs.rs/crate/libsodium-sys-stable/latest/source/README.md),
  [XChaCha20-Poly1305](https://doc.libsodium.org/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction),
  [sodium memory handling](https://doc.libsodium.org/memory_management).

## R3. Passphrase derivation and printable recovery key

- **Decision**: Argon2id 1.3, 32-byte derived key, fresh random 16-byte salt, explicit algorithm,
  ops and memory parameters authenticated in the local envelope. Reader bounds are 2–4 ops and
  64–256 MiB, checked before allocation, one derivation at a time. Initial writer candidate is
  3 ops / 256 MiB; benchmark that profile and 2 ops / 64 MiB on the least capable supported
  devices. Freeze one tested writer profile before distributing v1 fixtures. Derivation failure
  returns a safe error without reducing parameters or altering enrollment. Recovery text is
  `AW1-` plus canonical RFC 4648 Base32 of all 32 random bytes, grouped into four-character
  groups; accept case-insensitive ASCII and optional grouping, with strict length/pad-bit checks.
- **Rationale**: Parameter bounds limit attacker-controlled resource use while recorded parameters
  make existing envelopes portable. Random recovery secrets need no password KDF. Confirmation
  opens the recovery envelope, authenticates the head and manifest and matches the held master
  key. No separate stored recovery verifier or saved key is required. Recovery enrollment keeps
  the recovery envelope unchanged and writes a new local passphrase envelope.
- **Alternatives considered**: Unbounded stored KDF parameters enable denial of service; a fixed
  salt or implicit library default breaks explicit key derivation compatibility. Short memorable
  recovery codes sacrifice entropy. Native hardware keychains are useful for local auxiliary
  state but would make the portable master key dependent on a device if used in its place.
- Sources: [libsodium password hashing](https://doc.libsodium.org/password_hashing/default_phf),
  [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html).

## R4. Streaming authenticated file objects and versioned manifests

- **Decision**: Use 1 MiB maximum Secretstream message chunks with AAD bound to vault and object
  IDs and format. Derive all frame lengths from the authenticated logical size after rounding
  up to a 4 KiB bucket (minimum 4 KiB); encrypt zero padding as part of the data stream and finish
  with an encrypted zero-length `TAG_FINAL`. Verify tags, padding, byte counts, SHA-256 of logical
  bytes and exact EOF; reject extras, truncation, wrong keys and swaps. Read one bounded frame at
  a time, using bounded worker queues. Keep one manifest in memory per snapshot, with explicit
  parser byte/count/depth limits independent of individual file size. Format v1 is documented
  and frozen only after fixtures pass both native builds.
- **Rationale**: Secretstream authenticates each chunk and order, but the application enforces
  final tag and EOF and validates the manifest hash. Padding avoids revealing exact logical file
  size from ciphertext arithmetic; approximate sizes, counts and provider timings remain visible.
  Authenticated manifest inventory avoids relying on plaintext filenames or a device database.
- **Alternatives considered**: Whole-file AEAD would require large memory; independently encrypted
  chunks require an additional sequencing protocol; unpadded fixed frames expose exact logical
  length. Mutable plaintext directory trees or a cloud-synced database expose metadata or depend
  on multi-file synchronization transactionality.
- Sources: [Secretstream](https://doc.libsodium.org/secret-key_cryptography/secretstream),
  [binding Secretstream](https://docs.rs/libsodium-rs/latest/libsodium_rs/crypto_secretstream/),
  [incremental SHA-256 API](https://docs.rs/libsodium-rs/0.3.1/libsodium_rs/crypto_hash/sha256/struct.State.html).

## R5. Authorized local paths and publication

- **Decision**: Use reviewed `cap-std` and `cap-fs-ext` 4.0.3 or later patched 4.x versions, keeping
  `cap-primitives >= 4.0.3` locked; use `rustix` on macOS for descriptor metadata/flags and a reviewed safe
  native Windows metadata adapter (initial candidate `windows-file-enumeration-sys`) for tag/identity
  inspection. Reject unrecognized name-surrogate reparse points; permit known nonredirecting cloud
  tags only after native verification. Open an approved root once, descend one normal name at a
  time with no-follow directory/file methods, reject links, junctions and unrecognized reparse
  points, inspect opened handles and compare identities; recheck roots/parents before publication.
  Exclude delete sharing on Windows held traversal directories. Restrict to proven filesystem
  semantics. Create randomized exclusive staging files on the same filesystem, sync contents,
  publish immutable names using handle-relative exclusive rename on APFS (`rustix`
  `renameat_with(NOREPLACE)`) or verified hard-link creation on NTFS (atomic absent-target test),
  remove any remaining staging link, and replace only `vault.json` atomically within its
  directory after all objects and the manifest authenticate. Also flush directory metadata where the platform
  supports it and validate crash behavior on APFS and NTFS. Treat names as Unicode scalar
  components, apply conservative portable restrictions/collision comparison and native filesystem
  collision detection, with explicit user resolution for unrepresentable names.
- **Rationale**: Canonical pathname checks followed by ambient writes are susceptible to path
  substitution. Directory capabilities and no-clobber operations enforce the authorization and
  collision boundaries. The engine owns handles and does not follow renderer-supplied paths.
  Local atomic replacement is the commit point; remote multi-file arrival is asynchronous.
- **Alternatives considered**: `std::fs` alone with check-then-open, `rename` for restored output,
  deleting/recreating the head, generic cross-volume moves and sandboxing only in JavaScript do
  not meet race, overwrite or crash guarantees. Unsupported filesystem semantics fail before
  a write and are reported with an alternative folder selection.
- Sources: [cap-std directory API](https://docs.rs/cap-std/latest/cap_std/fs/struct.Dir.html),
  [cap-fs-ext no-follow API](https://docs.rs/cap-fs-ext/latest/cap_fs_ext/trait.DirExt.html),
  [traversal advisory and fix](https://rustsec.org/advisories/RUSTSEC-2026-0482.html),
  [Rust filesystem race guidance](https://doc.rust-lang.org/std/fs/),
  [macOS no-replace rename usage](https://docs.rs/tempfile/latest/src/tempfile/file/imp/unix.rs.html),
  [Windows reparse tags](https://learn.microsoft.com/en-us/windows/desktop/FileIO/reparse-point-tags),
  [Windows safe enumeration API](https://docs.rs/windows-file-enumeration-sys/latest/windows_file_enumeration_sys/),
  [Windows filename rules](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file).

## R6. Crash recovery and local persistence

- **Decision**: Retain the current committed head and its dependencies while staging. Final objects
  and manifests are immutable. Write a local authenticated commit intent before publication and
  compare it with the authenticated head on restart; reconcile a completed commit or abandon
  known uncommitted artifacts. Never delete unknown objects as part of automatic recovery.
  Snapshot ancestry and a local last-seen authenticated head detect observed divergent or older
  states. Keep predecessor manifests as transaction/conflict evidence. The restore pipeline writes
  only inside an approved destination, with a private per-job staging area and a durable,
  authenticated local cleanup entry recorded before any plaintext is written. Publish each
  fully verified file with exclusive publication, then remove any remaining staging link. On
  crash, remove only identified staging links/files after root/identity/no-follow checks. Keep pending cleanup if
  the root is temporarily inaccessible and retry when available, report the outstanding issue.
- **Rationale**: The portable format is independently recoverable. The local SQLite database
  (`rusqlite` with bundled SQLite) stores settings/job counters and sealed job/health evidence;
  no plaintext paths, names or vault secrets. Separate local authenticated enrollment file uses
  passphrase derivation. A separate random local journal key held by the macOS Keychain or
  Windows Credential Manager via `keyring-core` and explicit native stores seals only local cleanup
  and commit records. Request Windows `Local` persistence (avoid Enterprise roaming) and the
  non-synchronizing macOS login keychain. The journal key cannot unlock any vault. This permits crash cleanup before daily authentication without
  storing a readable destination path or vault key. Protect the local state directory and
  credential store from synchronization. Create mode 0700 staging directories and 0600 files
  on macOS, verify effective ACLs; on Windows establish and verify a protected owner/System DACL
  on the empty staging directory by handle (`windows-permissions`) before writing plaintext.
  If a destination may sync plaintext, warn that incomplete staging plaintext and completed exports
  may sync and provider copies or versions may remain after local cleanup. Allow the owner to
  continue after acknowledgment with restricted staging and normal local cleanup. Report an
  inaccessible local root as cleanup pending and direct the owner to inspect provider retention
  and other synced devices for remote copies. The app does not assert remote deletion. Local state is
  dispensable on replacement recovery.
- **Alternatives considered**: Relying on destructors alone fails on a crash; glob-deleting all
  temporary-looking files risks user data. Storing raw destination paths in SQLite leaks names;
  storing cleanup plaintext in the synced folder or relying on the original machine's database
  for recovery violates invariants. DB-only commit cannot atomically update the cloud folder.
- Sources: [SQLite transactions and durability](https://www.sqlite.org/atomiccommit.html),
  [rusqlite bundled build](https://docs.rs/crate/rusqlite/latest),
  [keyring-core API](https://docs.rs/keyring-core/latest/keyring_core/),
  [Windows ACL set](https://docs.rs/windows-permissions/latest/windows_permissions/wrappers/fn.SetSecurityInfo.html),
  [Windows ACL read](https://docs.rs/windows-permissions/latest/windows_permissions/wrappers/fn.GetSecurityInfo.html),
  [Apple credential store](https://docs.rs/apple-native-keyring-store/latest/apple_native_keyring_store/),
  [Windows credential store](https://docs.rs/windows-native-keyring-store/latest/windows_native_keyring_store/).

## R7. Cloud availability and conflict detection

- **Decision**: Work on local APFS/NTFS folders with the installed client's ordinary sync. Require
  full local availability for writes, including the consistency checks of the current head,
  referenced objects and transaction ancestry. Treat placeholder flags (macOS dataless;
  Windows offline/recall attributes and recognized cloud tags) and failed or bounded local reads
  as evidence, never conflate the apparent size of a placeholder with actual local bytes. Test
  Google Drive mirrored mode on a supported native filesystem, plus the incomplete/delayed
  download path with the installed client. Allow reads of authenticated available entries while
  a missing/conflict state blocks mutations. Remote status is `unknown` unless explicit reliable
  provider evidence exists for the current head and its objects; `pending`, `available` and
  `unavailable` require evidence. Recheck after the owner pins/downloads data or resolves the sync
  client's conflicts. Detect competing bootstrap copies, authenticated divergent manifest heads,
  unknown published manifests and observed rollback; avoid automatic conflict merge or blind
  selection of a newer timestamp. Full historical rollback on clean machines is inherently
  undetectable using only the rolled-back authenticated snapshot and recovery secret.
- **Rationale**: Sync clients can transfer the head before data, and provider metadata may lag.
  Local encryption/integrity, availability and remote evidence are distinct. No account/token,
  provider SDK, network integration or additional backend is required.
- **Alternatives considered**: Using a single provider's proprietary API or making local success
  imply remote completion would violate independence or mislead users. A distributed lock in a
  synced folder cannot guarantee a single writer; an engine-level writer lease only coordinates
  local processes and the owner must designate one active writing device.
- Sources: [macOS dataless files](https://developer.apple.com/documentation/technotes/tn3150-getting-ready-for-data-less-files),
  [Windows file attributes](https://learn.microsoft.com/en-us/windows/win32/fileio/file-attribute-constants),
  [Cloud Files placeholder state](https://learn.microsoft.com/en-us/windows/win32/api/cfapi/nf-cfapi-cfgetplaceholderstatefromattributetag),
  [Drive requirements and limitations](https://support.google.com/drive/answer/2375082),
  [OneDrive offline files](https://support.microsoft.com/en-us/onedrive/save-disk-space-with-onedrive-files-on-demand-for-windows),
  [Drive mirror and stream](https://support.google.com/drive/answer/2375012),
  [Dropbox offline files](https://help.dropbox.com/sync/make-files-online-only).

## R8. Desktop boundary and session lifetime

- **Decision**: Tauri v2 bundled main webview, restricted CSP, one capability with explicitly
  permitted application commands declared in `tauri_build::AppManifest` and allowlisted in the
  main capability. Permit frontend event listening/unlistening as needed, and reject frontend
  event emission as an authorization source; disable remote navigation, asset protocol and
  production devtools. Native Rust dialog plugin and native drag-drop events create
  path grants; validate operation/purpose/session/window and revalidate paths in Rust. No general
  renderer filesystem, shell or remote capability. Use request/reply for bounded display DTOs and
  session-tagged channels/events for job progress. React/shadcn/ui and non-persisted Zustand hold
  only authorized display data, with transient form credentials and recovery-key display/input
  cleared on submission, leaving the secret view, cancellation or lock. Master, metadata and
  file keys never cross IPC. Rust uses a monotonic inactivity deadline based on focused-app
  user interaction, independent of background jobs. Manual lock, system lock, sleep, user-session
  suspension and resume revoke the session epoch first, cancel jobs at frame boundaries and
  serialize against the final publication step, drop secrets when workers stop, and clear UI
  data. Use reviewed `rightkit-power = "=0.2.0"` as the initial native safe API for power/session
  events; its Windows WTS/power callbacks and macOS workspace notifications require native
  reliability tests, including screen lock, wake and fast user switching. Validate startup
  registration and monitor liveness; loss of required event monitoring leaves the vault locked. Should the dependency fail the native probe, replace it
  with a reviewed safe-API platform dependency with equivalent signals before proceeding.
- **Rationale**: Core operations enforce permissions independently of the renderer. Epochs stop
  late responses from revealing state after lock. Native signals are required for OS-triggered
  locking; focus events or system-wide idle alone cannot meet the specification. No first-party
  unsafe FFI. The native dependency is a candidate requiring source review, given its maturity
  and the macOS screen-lock notification implementation.
- **Alternatives considered**: JS-only lock timers, generic filesystem command permissions,
  renderer-provided absolute paths, persistent Zustand stores, or a system-wide idle monitor
  alone do not enforce the required boundary. Rust-owned timer and lifecycle monitor are used.
- Sources: [Tauri capabilities](https://v2.tauri.app/security/capabilities/), [CSP](https://v2.tauri.app/security/csp/),
  [dialog API](https://v2.tauri.app/plugin/dialog/), [power monitor crate](https://docs.rs/rightkit-power/0.2.0/rightkit_power/),
  [Windows session change](https://learn.microsoft.com/en-us/windows/desktop/TermServ/wm-wtssession-change),
  [Windows suspend/resume notifications](https://learn.microsoft.com/en-us/windows/desktop/api/powerbase/nf-powerbase-powerregistersuspendresumenotification),
  [Apple sleep notification](https://developer.apple.com/documentation/appkit/nsworkspace/willsleepnotification),
  [Apple session deactivation](https://developer.apple.com/documentation/AppKit/NSWorkspace/sessionDidResignActiveNotification).

## R9. Verification, packaging and threat model

- **Decision**: Implement native CI on macOS arm64/x86_64 and Windows x64 with Cargo fmt, Clippy
  `-D warnings`, workspace tests, `cargo audit`, `cargo deny check`, frontend typecheck and Vitest,
  and native debug/release build checks. Review and pin transitive Rust/JavaScript/native builds,
  including explicitly allowed pnpm build scripts. Use physical-device or native VM exercises
  for screen lock, sleep, provider clients, crash/disk faults and memory measurement. Sign the
  Windows installer with Authenticode and verify its signature; sign macOS with Developer ID,
  notarize and staple the package, then test installed offline operation on clean machines.
  Document threat model, format, recovery and limitations before pilot. Use synthetic data and
  independent review before real client files.
- **Rationale**: Cross-compilation alone misses native dependency and OS lifecycle defects.
  Evidence must cover all acceptance criteria. Threats in scope include ciphertext disclosure,
  corruption, malicious manifest/path input, incomplete sync, wrong credentials, accidental
  overwrite, interruption and detected divergence. A compromised unlocked OS/account, malware,
  keyboard capture, provider observation of counts/size buckets/timing, loss of all credentials,
  deletion or full rollback of available ciphertext and plaintext originals/exports are explicit
  limitations. Native staging cleanup removes unfinished output; ordinary file deletion does not
  guarantee forensic erasure on SSDs or synced locations. Do not enable application crash dumps
  or upload/report capture containing process memory; sanitize panic/error messages, tracing
  fields and local diagnostic files. Review native OS dump settings and document the trusted-OS
  boundary. Handle authorization anchors directory identity, with path/ancestry rechecks before
  and after publication; a fully compromised local account capable of moving authorized objects
  or inspecting private memory is outside the confidentiality boundary.
- **Alternatives considered**: Single-platform CI, unsigned pilot builds, webview-only tests and
  self-review alone leave constitution release requirements unproven.
- Sources: [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/),
  [GitHub builds](https://v2.tauri.app/distribute/pipelines/github/), [Windows signing](https://v2.tauri.app/distribute/sign/windows/),
  [macOS signing and notarization](https://v2.tauri.app/distribute/sign/macos/),
  [Tauri WebDriver](https://v2.tauri.app/develop/tests/webdriver/).

## Planning resolution

Platform targets, language/build-tool choices, native dependencies, key/envelope and object format,
filesystem safety, local cleanup, synchronization policy, session handling and validation strategy
are defined. Native probes, dependency-version lockfile creation and Argon2id profile measurement
are early implementation acceptance work. The published compatibility matrix and frozen format
require demonstrated evidence; this research makes no claim that those tests have already passed.
