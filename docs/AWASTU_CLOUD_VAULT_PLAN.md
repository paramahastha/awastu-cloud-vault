# Awastu Cloud Vault

**Product and engineering plan · Rust and Tauri v2 · macOS and Windows**

*Your files. Your keys. Your privacy.*

## 1. Product and objectives

Awastu Cloud Vault lets people encrypt a folder on their computer before their existing cloud service uploads it. Individuals and small businesses can start with a few sensitive documents and keep their current storage subscription.

**The first milestone is a successful recovery on a second computer.** Import a test folder on a Mac, transfer only the encrypted vault, recover it on a clean Windows computer using the recovery key, and verify every file against the original. Repeat in the other direction.

The first release supports one owner and one active writing device per vault. It works offline when the encrypted files are available locally. It requires no Awastu account or hosted service. All AI features, including document question answering, OCR, semantic indexing and embeddings, are excluded from the roadmap.

## 2. Technology stack

| Area | Decision |
| --- | --- |
| Desktop | Tauri v2 with a Rust backend |
| Interface | React, TypeScript, Vite, Tailwind CSS, shadcn/ui and Zustand |
| Cryptography | libsodium through `libsodium-rs`, Argon2id, `secrecy` and `zeroize` |
| Runtime and serialization | Tokio and Serde |
| Local state | SQLite through `rusqlite` |
| Diagnostics | `tracing` with sensitive fields excluded |
| Build and delivery | Cargo, pnpm, GitHub Actions and signed native installers |
| Testing | Rust unit and integration tests, Vitest and desktop recovery exercises |

Pin Rust in `rust-toolchain.toml` and commit the Cargo and pnpm lockfiles. Set up macOS and Windows builds early to validate native library packaging. Follow the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for Xcode tools on macOS and Microsoft C++ Build Tools and WebView2 on Windows.

## 3. System architecture

```mermaid
flowchart TD
    UI["React desktop interface"] --> IPC["Tauri commands"]
    subgraph Rust["Rust backend"]
        IPC --> Vault["Vault manager"]
        Vault --> Session["Session and key management"]
        Vault --> Crypto["Encryption and verification"]
        Vault --> Recovery["Recovery"]
        Vault --> Storage["Storage adapter"]
        Vault --> DB[("Local settings and job state")]
    end
    Storage --> Folder["Encrypted vault folder"]
    Folder --> Sync["Existing cloud sync client"]
    Sync --> Provider["OneDrive, Google Drive or Dropbox"]
```

The Rust backend owns the keys, file handles and unlocked session. The frontend receives display data, progress and errors. Restrict the webview through [Tauri capabilities](https://v2.tauri.app/security/capabilities/), serve bundled UI assets and validate every command in Rust. Never return the master key to JavaScript.

| Desktop command | Behavior |
| --- | --- |
| `create_vault`, `confirm_recovery_key` | Initialize an empty vault and require verification of the saved recovery key before import. |
| `unlock_vault`, `lock_vault` | Open or end the local session. Reject file commands while locked. |
| `import_files`, `list_files`, `rename_entry` | Import copies, browse the decrypted manifest and rename entries within the vault. |
| `restore_files`, `verify_vault` | Restore selected files to an approved destination or check integrity without exporting plaintext. |
| `recover_vault`, `change_passphrase` | Enroll a replacement computer or rewrap the local master key. |

Use opaque entry IDs for vault items. Authorize local source and destination paths through native selection or explicit drag-and-drop. Restrict all writes to the approved locations.

## 4. Cargo workspace

Keep the vault engine independent of the desktop shell so recovery can be tested without a webview.

```text
awastu-cloud/
├── Cargo.toml
├── rust-toolchain.toml
├── crates/
│   ├── awastu-core/       Shared identifiers, configuration and errors
│   ├── awastu-crypto/     Encryption, key derivation and key wrapping
│   ├── awastu-storage/    Filesystem access, staging and safe publication
│   ├── awastu-vault/      Sessions, manifests and file operations
│   └── awastu-recovery/   Recovery credentials and device enrollment
├── apps/desktop/
│   ├── src/               React views, components and state
│   ├── src-tauri/         Desktop commands, capabilities and OS events
│   └── package.json
├── docs/
└── tests/                 Cross-platform fixtures and recovery scenarios
```

## 5. Cryptography and key management

Generate a random 256-bit vault master key and a separate random 256-bit recovery secret with the operating system's cryptographic random generator. Protect two copies of the same master key.

```mermaid
flowchart TD
    Pass["Local passphrase"] --> KDF["Argon2id with unique salt"]
    KDF --> Local["Open local master key envelope"]
    Secret["Offline recovery key"] --> Remote["Open recovery envelope in vault"]
    Local --> Master["Vault master key in Rust memory"]
    Remote --> Master
    Master --> Metadata["Unwrap metadata key"]
    Metadata --> Manifest["Decrypt manifest"]
    Master --> Files["Unwrap individual file keys"]
    Files --> Contents["Decrypt selected file streams"]
```

- **Daily unlock.** Derive a wrapping key with [Argon2id](https://doc.libsodium.org/password_hashing/default_phf). Store the salt, bounded derivation parameters and authenticated envelope locally. Benchmark on both platforms before freezing the format.
- **Recovery.** Store a second envelope in the vault, protected by the recovery secret. Ask the owner to save the secret separately and verify it during setup. On a replacement device, authenticate the envelope and manifest before creating a new local passphrase envelope. Recovery must work without the original SQLite database.
- **Files and metadata.** Generate a fresh file key per encrypted file and a separate metadata key. Use [XChaCha20-Poly1305 AEAD](https://doc.libsodium.org/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction) with fresh nonces for key wrapping and manifests. Authenticate the format version, vault ID, object ID and purpose as applicable. Keep wrapped file keys inside the encrypted manifest.
- **Streaming.** Use [libsodium Secretstream](https://doc.libsodium.org/secret-key_cryptography/secretstream) for bounded-memory file processing. Require an authenticated final tag, including for empty files. Reject truncated streams and unexpected trailing bytes.
- **Session lifetime.** Lock manually, after five minutes of inactivity, on sleep or on screen lock. Cancel sensitive jobs, clear decrypted UI state and release keys. Zero sensitive buffers where possible and keep secrets out of logs, crash reports and persisted frontend state.

Anyone controlling an unlocked computer can potentially read its files. If every usable device and the recovery key are lost, Awastu cannot restore access. A recovery key also cannot reconstruct missing encrypted data.

## 6. Encrypted storage and synchronization

```text
Awastu Vault/
├── vault.json
├── keys/
│   └── recovery.wrapped
├── manifests/
│   └── <random-id>.awmanifest
└── objects/
    └── <random-id>.awenc
```

Keep only bootstrap information in `vault.json`, including the format version, random vault ID, current manifest reference and wrapped metadata key. Encrypt names, directory relationships, timestamps, file sizes, SHA-256 hashes and wrapped file keys in the manifest. Document the format and maintain test fixtures for each supported version.

1. **Import.** Copy selected source files without modifying them. Stream ciphertext to staging files, finalize and verify the objects, then publish the new encrypted manifest and update its reference last. Retain the previous committed state through interruption.
2. **Sync.** Let the installed cloud client handle upload. Show local encryption status separately from remote availability. Treat missing objects, online-only placeholders and conflicting manifests as incomplete or conflicting states. Pause writes until resolved.
3. **Restore.** Decrypt into restricted temporary files under the chosen destination. Verify the complete stream and hash before publishing each file. Reject unsafe paths and links, handle filename collisions explicitly and clean up failed exports.

Cloud providers can still observe object counts, approximate sizes and transfer times. Existing plaintext originals and restored copies remain outside vault protection. Warn users when they select a location that may already sync plaintext. A synchronized folder alone cannot guarantee protection against deletion or rollback.

## 7. Development roadmap

### Phase 1 — Single-owner desktop pilot

The estimated engineering schedule assumes one experienced full-time developer. Independent review availability and remediation can extend the pilot.

| Weeks | Deliverable | Exit condition |
| --- | --- | --- |
| 1 | Workspace, threat model, wireframes and native builds | Both platforms can build and run the shell and crypto dependency. |
| 2–3 | Standalone Rust encryption and recovery engine | A test folder survives a cross-platform recovery without the original device state. |
| 4 | Creation, passphrase unlock and recovery wizard | Setup verifies the saved recovery secret before accepting imports. |
| 5–6 | Explorer, drag-and-drop, rename and export | Users can import and restore nested folders without altering originals. |
| 7 | Automatic locking and session cleanup | Locking blocks access and safely interrupts active operations. |
| 8 | Cloud folder compatibility | Test OneDrive, Google Drive and Dropbox individually, including offline and partial sync. |
| 9–10 | Cross-platform acceptance, packaging and pilot preparation | Signed builds pass recovery, interruption and integrity tests. |
| 11–12 | Synthetic-data pilot and review fixes | Pilot results and security findings meet the release criteria below. |

### Phase 2 — Trusted devices and data protection

Add trusted-device enrollment, revocation with key rotation, Touch ID and Windows Hello. Introduce watched folders, conflict handling, encrypted version history and recoverable trash. Use independently enforced retention or immutable storage for protected backups.

### Phase 3 — Secure sharing and teams

Add verified recipient public keys, encrypted shared folders, expiring invitations, owner/editor/viewer permissions and membership records. Explain that revocation cannot erase copies a recipient already saved. Evaluate optional inheritance for selected files separately.

### Spec Kit implementation roadmap

The full roadmap is divided into eight feature specifications, with a ninth if optional inheritance is included. Spec 001 covers the entire Phase 1 pilot.

| Spec | Feature | Phase | Status |
| --- | --- | --- | --- |
| [001](../specs/001-desktop-vault-pilot/spec.md) | Desktop vault, encryption and recovery | 1 | Specified |
| 002 | Trusted devices, revocation and key rotation | 2 | Planned |
| 003 | Biometric authentication | 2 | Planned |
| 004 | Watched folders and sync conflict resolution | 2 | Planned |
| 005 | Encrypted version history and recoverable trash | 2 | Planned |
| 006 | Protected backups and immutable storage | 2 | Planned |
| 007 | Secure sharing and encrypted invitations | 3 | Planned |
| 008 | Team workspaces, roles and permissions | 3 | Planned |
| 009 | Optional inheritance for selected files | Future evaluation | Optional |

Each feature follows its own Spec Kit lifecycle. Read [DESIGN.md](../DESIGN.md) and section 8 before drafting a feature. Apply the same guidance when implementing spec 001.

For user-facing work, include the entry point, reference view, new behavior and relevant state transitions in the spec. Clarify any departures from the reference. Carry the affected views and acceptance scenarios into the implementation plan, tasks and review. For backend-only work, record whether any user-visible behavior changes.

| Spec | Suggested starting point in the existing design |
| --- | --- |
| 002 | Security → Local access and the replacement-device recovery flow |
| 003 | Vault locked and Security → Local access, with passphrase fallback |
| 004 | My Vault → Sync details and the Dashboard availability banner |
| 005 | My Vault selection, restore review and collision dialogs |
| 006 | Dashboard protection summary and Security recovery guidance |
| 007 | My Vault selection and review dialogs for recipients and access |
| 008 | Workspace navigation and Security for membership and roles |
| 009 | If approved, extend My Vault selection and review for selected files |

These are proposed extensions. The export illustrates the pilot and does not define later feature behavior.

`$speckit-specify` → `$speckit-clarify` → `$speckit-plan` → `$speckit-tasks` → `$speckit-implement`

Complete the Phase 1 pilot and its release criteria before beginning Phase 2. Subsequent specifications follow the roadmap in order.

## 8. User experience and brand

Start at **Create vault** or **Recover vault**. Guide new owners through choosing a synced folder, setting a passphrase, saving the recovery key and confirming it. Offer a sample restore before the first real import.

| Screen | Main task |
| --- | --- |
| Welcome and setup | Create a vault or locate an existing one. |
| Locked vault | Unlock locally or start recovery. Hide filenames and previous selections. |
| Dashboard | Review local vault health, storage use and activity without sensitive paths. |
| My Vault | Browse, import, rename, verify and restore files. Show progress and cancellation. |
| Security and settings | Change passphrase, manage automatic locking and review recovery guidance. |
| Recovery wizard | Verify the encrypted vault, enroll the replacement computer and restore a test folder. |

Use [DESIGN.md](../DESIGN.md) for shared visual and interaction rules. Compare against the [OpenDesign export](../opendesign-references/index.html) for layout, artwork, labels and transitions. Preserve the Awastu shield, Inter typography, teal and mint themes, gold recovery highlights and desktop file manager layout. Keep Lock vault available throughout the unlocked workspace.

The [constitution](../.specify/memory/constitution.md) and approved product requirements govern security and data handling. Replace demo credentials, simulated jobs and example provider states with real behavior. Enforce locking after five minutes of inactivity, manual lock, screen lock and sleep. The exported plan is a historical snapshot.

## 9. Engineering and acceptance tests

Forbid unsafe Rust in Awastu-owned crates. Review native dependencies and their build processes separately. Run the following checks in CI alongside frontend type checking, Vitest and native build tests.

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo audit
cargo deny check
```

| Scenario | Required result |
| --- | --- |
| Design and accessibility | Compare affected views against [DESIGN.md](../DESIGN.md) in both themes on macOS and Windows. Complete each changed journey by keyboard, verify focus and textual status, and check narrow layouts for clipped controls or horizontal overflow. |
| Clean-device recovery | Recover in both platform directions using only the encrypted folder and recovery key. Compare all relative paths and SHA-256 hashes with an independent inventory. |
| Wrong credentials | Reject incorrect passphrases and recovery keys without changing stored data. |
| Tampering | Reject modified, swapped, truncated or extended objects and altered manifests. Never publish a partial restored file. |
| Interruption | Simulate a crash, cancellation and full disk during import and restore. Preserve previously committed files. |
| Path safety | Test traversal, symbolic links, Windows junctions, reserved names, Unicode and case collisions. Prevent writes outside the destination and silent overwrites. |
| Privacy | Inspect synced objects, logs, SQLite and locked UI for sample plaintext, original filenames and secrets. |
| Locking | Exercise idle timeout, manual lock, screen lock and sleep during import and restore. Require fresh authentication. |
| Scale | Round-trip empty files, nested folders and a 10 GB file. Measure peak memory to confirm processing remains bounded. |
| Cloud behavior | Exercise offline use, incomplete downloads, delayed sync and conflicting updates on each supported provider. |

## 10. Release criteria

- [ ] Publish the vault format, threat model, recovery instructions and known limitations.
- [ ] Run a synthetic-data pilot with at least five people. Each participant must recover a folder on a clean computer and verify every file.
- [ ] Confirm compatibility separately for each advertised cloud provider and operating system.
- [ ] Sign and test the Windows installer and sign and notarize the macOS build.
- [ ] Complete an independent review of the cryptographic design and implementation before handling real client files. Resolve all critical and high-severity findings and repeat affected tests.
