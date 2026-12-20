<!--
Sync Impact Report
Version change: unversioned scaffold → 1.0.0 (initial ratification)
Modified principles:
  - Principle 1 placeholder → I. Recovery First
  - Principle 2 placeholder → II. Privacy and Secure Key Custody
  - Principle 3 placeholder → III. Integrity and Safe File Operations
  - Principle 4 placeholder → IV. Local-First, Independent Vault Engine
  - Principle 5 placeholder → V. Verifiable Cross-Platform Quality
Added sections:
  - Product and Technology Constraints
  - Development and Release Gates
  - Project-specific Governance
Removed sections: none
Follow-up TODOs: none
Source: docs/AWASTU_CLOUD_VAULT_PLAN.md
Remove this report after amendment review and before committing the constitution.
-->

# Awastu Cloud Vault Constitution

## Core Principles

### I. Recovery First

- The first engineering milestone MUST demonstrate lossless recovery on a clean computer in both
  directions between macOS and Windows using only the encrypted vault folder and recovery key.
  Every recovered relative path and SHA-256 hash MUST match an independent inventory.
- Vault creation MUST generate a separate recovery secret and verify that the owner has saved it
  separately from the vault before enabling imports. Recovery MUST authenticate the recovery
  envelope and encrypted manifest before enrolling a replacement computer with a new local
  passphrase envelope.
- Recovery MUST work independently of the original device, local SQLite database, Awastu account
  and hosted services. Recovery guidance MUST explain the consequences of lost credentials and
  missing encrypted data.
- The vault format MUST be documented, explicitly versioned and covered by fixtures for every
  supported version. Format changes MUST specify compatibility and migration requirements and
  demonstrate that existing supported vaults remain recoverable.

Recovery is the foundation of confidence in storing encrypted files.

### II. Privacy and Secure Key Custody

- The Rust backend MUST own keys, file handles and unlocked sessions. The frontend MUST receive
  only authorized display data, progress and errors. Tauri MUST serve bundled UI assets, restrict
  capabilities and validate every command in Rust.
- The vault MUST encrypt file contents and sensitive metadata, including names, directory
  relationships, timestamps, exact file sizes, hashes and wrapped file keys. The synchronized
  vault folder MUST contain only ciphertext and the bootstrap information required to open it.
- Keys and recovery secrets MUST be generated with cryptographically secure randomness. The
  master key MUST be protected in two authenticated envelopes, one stored locally and protected
  by the local passphrase-derived key, the other stored in the vault and protected by the
  recovery secret. Master keys MUST never enter JavaScript. Secrets MUST be excluded from logs,
  crash reports and persisted frontend state, and sensitive buffers MUST be zeroed where possible.
- Vault file operations MUST require an unlocked session. Manual locking, five minutes of
  inactivity, screen lock and system sleep MUST cancel sensitive jobs safely, clear decrypted
  UI state and release keys. Subsequent file operations MUST require fresh authentication.
- Awastu MUST communicate privacy limits accurately, including exposure on an unlocked computer,
  cloud-visible counts, approximate sizes and transfer times, plaintext originals or exports,
  and deletion or rollback risks of ordinary synchronization. Awastu MUST warn users when a
  selected location may already synchronize plaintext.

Vault confidentiality depends on encryption and meaningful enforcement of the session boundary.

### III. Integrity and Safe File Operations

- Imports MUST copy files without modifying their originals. The engine MUST stage ciphertext,
  finalize and verify objects, publish the new encrypted manifest and update its reference last.
  Interruptions MUST preserve the previous committed state.
- File processing MUST authenticate complete streams, including empty files and their final tags,
  and reject altered, swapped, truncated or extended data. Import and restore MUST use bounded
  memory regardless of file size.
- Restore MUST write to restricted temporary files under an approved destination, verify the
  complete stream and expected hash before publishing each file, and clean up failed exports.
  Verification MUST support checking integrity without publishing plaintext.
- Every filesystem operation MUST validate its authorized paths in Rust. Users MUST authorize
  sources and destinations through native selection or explicit drag-and-drop. Vault entries MUST
  use opaque identifiers. Traversal, unsafe links, junctions and platform-specific naming
  collisions MUST be handled safely, with explicit collision resolution and no silent overwrites.
- Missing objects, online-only placeholders and conflicting manifests MUST be reported as
  incomplete or conflicting states. Writes MUST pause until the affected state is resolved.

An interrupted operation, malicious object or unsafe path must not destroy committed data
or expose plaintext outside the approved destination.

### IV. Local-First, Independent Vault Engine

- Core vault operations MUST work offline whenever the encrypted data is available locally.
  The existing cloud sync client MUST handle uploads and downloads independently of Awastu.
  Local encryption status and remote availability MUST be represented separately.
- The encryption, storage, session and recovery engine MUST be implemented in independently
  testable Rust crates. Core recovery MUST be executable without the desktop shell or webview.
- Local SQLite state MUST be limited to settings and job state and MUST NOT be required for
  recovering encrypted data. Sensitive data and credentials MUST follow the key custody and
  encrypted storage rules in Principle II.
- The initial release MUST support one owner and one active writing device per vault, without
  an Awastu account or hosted service. Product expansion MUST respect the documented roadmap,
  with AI features excluded from its scope.

Local ownership and engine independence preserve portability and keep recovery under the
owner's control.

### V. Verifiable Cross-Platform Quality

- macOS and Windows MUST be treated as supported platforms throughout development. Native builds,
  packaging and cryptographic dependency integration MUST be validated early on both platforms.
- Each change MUST have applicable acceptance criteria and automated or reproducible manual
  verification. Changes affecting recovery, cryptography, storage, file safety, locking or
  compatibility MUST exercise the relevant failure and cross-platform scenarios.
- Awastu-owned Rust crates MUST forbid unsafe Rust. Native dependencies and their build processes
  MUST receive separate review. CI MUST enforce formatting, linting, tests, dependency checks,
  frontend validation and native builds.
- User-facing operations MUST provide accurate status, errors and progress, support applicable
  cancellation, pair status colors with text and support keyboard navigation.
- Release decisions MUST be supported by passing acceptance evidence, documented limitations,
  platform and provider compatibility checks, and independent security review as defined below.

Reliability and privacy claims require reproducible evidence from the supported environments.

## Product and Technology Constraints

- The desktop architecture MUST use Tauri v2 with a Rust backend and a React, TypeScript, Vite,
  Tailwind CSS, shadcn/ui and Zustand frontend. Tokio and Serde support the Rust runtime and
  serialization, rusqlite provides local SQLite state, and tracing provides sanitized diagnostics.
- Cryptography MUST use libsodium through libsodium-rs, with secrecy and zeroize for secret
  handling. The vault MUST use a random 256-bit master key and a separate random 256-bit recovery
  secret. Daily unlock MUST use Argon2id with a unique salt and bounded derivation parameters,
  benchmarked on both platforms before freezing the format.
- Each encrypted file MUST have a fresh file key, and metadata MUST have a separate key.
  Key wrapping and manifests MUST use XChaCha20-Poly1305 AEAD with fresh nonces and authenticate
  the format version, vault ID, object ID and purpose as applicable. File contents MUST use
  libsodium Secretstream with an authenticated final tag.
- The encrypted folder MUST remain portable through existing cloud clients and contain only
  essential bootstrap information, the authenticated recovery envelope, encrypted manifests and
  encrypted file objects. Supported-format fixtures MUST accompany format changes.
- The repository MUST pin Rust in rust-toolchain.toml, commit Cargo and pnpm lockfiles and use
  Cargo, pnpm and GitHub Actions for reproducible builds and verification.
- Trusted-device enrollment, multi-device conflict handling, encrypted history, protected backups,
  sharing and team permissions MUST be introduced in their planned later phases. Protection
  against deletion and rollback MUST rely on independently enforced retention or immutable
  storage when protected backups are introduced. AI features, including document question
  answering, OCR, semantic indexing and embeddings, are excluded from the roadmap.

## Development and Release Gates

Every feature specification MUST provide measurable acceptance scenarios. Implementation plans
MUST identify applicable constitution principles, threat-model implications, recovery and
compatibility effects, and verification on the supported platforms. Reviews MUST evaluate the
corresponding evidence before release.

CI MUST run the following checks alongside frontend type checking, Vitest and native build tests.

- `cargo fmt --all --check`
- `cargo clippy --workspace --all-targets -- -D warnings`
- `cargo test --workspace`
- `cargo audit`
- `cargo deny check`

Acceptance MUST cover the following scenarios where applicable.

- Clean-device recovery in both platform directions, with relative paths and hashes verified.
- Incorrect passphrases and recovery keys, with stored data preserved.
- Modified, swapped, truncated or extended encrypted objects and altered manifests, with
  authentication failures and no partially published restored files.
- Crash, cancellation and disk exhaustion during import and restore, with committed data preserved.
- Traversal, symlinks, Windows junctions, reserved names, Unicode and case collisions, with writes
  contained to approved locations and collisions resolved explicitly.
- Synced objects, logs, SQLite and locked UI inspected for leaked sample plaintext, filenames
  and secrets.
- Idle timeout, manual lock, screen lock and sleep during active operations, with fresh
  authentication required afterward.
- Empty files, nested folders and a 10 GB file, with peak memory measured to verify bounded
  processing.
- Offline use, incomplete downloads, delayed synchronization and conflicting updates for each
  advertised provider.

The initial release MUST meet all of these gates.

- Publish the vault format, threat model, recovery instructions and known limitations.
- Run a synthetic-data pilot with at least five people. Each participant MUST recover a folder
  on a clean computer and verify every file.
- Confirm compatibility separately for each advertised cloud provider and operating system,
  including individual testing of OneDrive, Google Drive and Dropbox for the pilot.
- Sign and test the Windows installer and sign and notarize the macOS build.
- Complete independent review of the cryptographic design and implementation before handling
  real client files. Resolve all critical and high-severity findings and repeat affected tests.

## Governance

This constitution governs specifications, implementation plans, tasks, reviews and releases for
Awastu Cloud Vault. The product and engineering plan in docs/AWASTU_CLOUD_VAULT_PLAN.md supplies
detailed product direction and sequencing. Project decisions MUST comply with this constitution.

Amendments MUST document the proposed change, rationale, affected principles, compatibility and
migration implications where relevant, and required verification. The project maintainer MUST
approve amendments and record the effective date and version in this document. Changes to
principles MUST be reflected in affected specifications and plans.

Constitution versions follow semantic versioning.

- MAJOR versions remove or redefine existing governance requirements in a backward-incompatible
  way.
- MINOR versions add principles or sections or materially expand existing guidance.
- PATCH versions clarify wording or make other changes without altering governing requirements.

Every specification, plan and implementation review MUST check compliance with the applicable
principles and release gates. Violations MUST be resolved before acceptance or addressed by an
approved constitution amendment. The initial ratification date MUST be preserved, and the last
amended date MUST reflect the most recent substantive or editorial update.

**Version**: 1.0.0 | **Ratified**: 2026-12-18 | **Last Amended**: 2026-12-18
