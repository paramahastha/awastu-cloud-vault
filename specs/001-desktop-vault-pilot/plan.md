# Implementation Plan: Awastu Cloud Vault — Desktop Pilot

**Branch**: `001-desktop-vault-pilot` (Spec Kit feature identifier; current Git branch `main`) | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

## Summary

Build the single-owner, single-active-writer desktop pilot in the product and engineering plan. The
first engineering milestone is standalone Rust recovery on clean macOS and Windows installations
in both directions, offline, using only the encrypted vault folder and recovery key. Compare every
compatible relative path and SHA-256 hash independently. Then deliver the desktop creation,
recovery, import, browse, rename, restore, verification, locking and cloud-folder health journeys.

Apply [DESIGN.md](../../DESIGN.md) from the first desktop view onward. Use the
[story map](./spec.md#design-alignment) to match each view to the OpenDesign export.
Bundle the approved artwork, Inter and Lucide with their applicable licenses. Share theme
tokens, navigation, wizard panels, dialogs and status feedback across stories. Verify
FR-033 and FR-034 through SC-008 in the [acceptance matrix](./quickstart.md#3-desktop-journey-exercises-native-dev-build-and-signed-installer).
Deliver the shared design foundation in T061 before the locked view and story interfaces.
Test content down to 360 CSS pixels using a resizable test viewport even if native window
management imposes a larger minimum. Determine and document native minimum dimensions on both
platforms during implementation, without treating narrow test sizes as supported mobile targets.

Use a Cargo workspace with independently testable crypto, storage, vault and recovery crates and
one Tauri v2 desktop app. Store immutable encrypted objects and authenticated inventory manifests
in the owner-selected folder, publishing the authenticated head last. Store the separate local
passphrase envelope and non-sensitive settings/job state on the current computer. Keep native path
authorization, key handling and session enforcement in Rust. Existing cloud sync clients transfer
ciphertext. The pilot is distributed only after cross-platform evidence, packaging and pilot gates
are satisfied; real client data requires independent security review and remediation.

## Technical Context

**Language/Version**: Rust 1.100.1; Node 24 LTS, pnpm 11, React 19, TypeScript 6, Vite 8,
Tailwind 4. Pin tested patch versions and lockfiles during setup.

**Primary Dependencies**: Tauri v2, React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Zustand,
libsodium-rs 0.3.1, secrecy, zeroize, Tokio, Serde, rusqlite (bundled), tracing; cap-std/cap-fs-ext
4.0.3+ patched 4.x, rustix (macOS), windows-permissions and a reviewed safe Windows file
attribute/tag/identity adapter, keyring-core with local native stores; rightkit-power 0.2.0 subject to early native lifecycle
probe and dependency review.

**Storage**: Versioned encrypted file objects, manifests, bootstrap and recovery envelope in the
portable vault; local SQLite for settings/job state only; separate authenticated local credential
file. Handle-relative staging, atomic no-clobber publication and authenticated encrypted local
job/cleanup journal protected by a separate machine-local OS credential-store key. A synced
restore destination may retain provider copies or versions of interrupted staging plaintext.
Warn before writing, track local cleanup until it succeeds, and guide the owner to inspect
provider retention and other synced devices.

**Testing**: Cargo unit/integration/format fixture tests, Vitest, native installed-app acceptance,
recoverability exercises, failure injection and signed-package smoke tests.

**Target Platform**: macOS 15.8+ security-supported releases on arm64 and x86_64,
case-insensitive APFS; Windows 11 25H2 x64, NTFS and Evergreen WebView2. Test supported
OS/architecture/provider combinations. Google Drive mirrored native-folder mode; publish tested
configurations and limitations.

**Project Type**: Native desktop application with a Rust library workspace and headless recovery
validation harness. No network service.

**Performance Goals**: Support files of at least 10 GB and nested folders on each platform using
bounded streaming. SC-005 requires the 10 GB peak working memory above idle minus the 1 GB peak working memory
above idle for each matched single-file import or restore to be at most 64 MiB. Use 1 MiB maximum stream frames and 4 KiB
file-size padding buckets. Argon2id 1.3 candidate 3 ops / 256 MiB with bounded reader parameters;
freeze the native-benchmarked writer profile before v1 fixture release.

**Constraints**: Offline first, one active writer per vault, authenticated file and metadata
streams, no unsafe Rust in Awastu-owned crates, bundled renderer with narrowly scoped commands,
no persisted cleartext filenames/secrets, five-minute inactivity lock plus manual/OS locks,
no automatic overwrite. Keep the owner's cloud client independent.

**Scale/Scope**: All seven user stories, FR-001–FR-037 and SC-001–SC-011. One owner and one
active writing device per vault; pilot with at least five synthetic-data participants. Phase 2/3
features and AI are outside scope.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Pre-research assessment against [.specify/memory/constitution.md](../../.specify/memory/constitution.md)
(v1.0.0). All five principles and technology constraints are applicable. No exception to the
constitution is proposed. The decisions and sources in [research.md](./research.md) resolve the
technical context. Native dependency probes and benchmarks are implementation acceptance gates.

| Principle / gate | Design commitments | Pre-research |
| --- | --- | --- |
| I. Recovery First | Independent, versioned recovery path and cross-platform fixtures; authenticate metadata before local enrollment; confirm saved recovery key before import. | Pass |
| II. Privacy and Secure Key Custody | Rust-held keys, dual envelopes, encrypted file/metadata, session-scoped display data, safe cancellation and automatic locking, privacy guidance. | Pass |
| III. Integrity and Safe File Operations | Authenticated final tags and hash checks, bounded streams, atomic manifest-head publication, authorized filesystem handles, verified restoration, conflict write gate. | Pass |
| IV. Local-First, Independent Vault Engine | Rust core runs without desktop shell, no account/service, provider-independent ciphertext storage and independent health indicators; SQLite dispensable for recovery. | Pass |
| V. Verifiable Cross-Platform Quality | Native builds early, no unsafe in first-party crates; failure-focused tests, keyboard and status checks, CI and installer/pilot evidence. | Pass |
| Product/technology and release gates | Required stack, documented format/threat model/recovery/limitations, signed packages and review before real client data; roadmap boundaries respected. | Pass |

### Post-design assessment

| Principle / gate | Phase 1 evidence | Status |
| --- | --- | --- |
| I. Recovery First | [Format contract](./contracts/vault-format.md) defines portable v1 and key confirmation; [quickstart §2](./quickstart.md#2-first-milestone--offline-headless-recovery-sc-001) exercises independent offline recovery and fixture compatibility. | Pass (design) |
| II. Privacy and Secure Key Custody | [Data model](./data-model.md) separates encrypted portable/local and volatile state; [IPC contract](./contracts/desktop-ipc.md) validates epochs, grants and lock; research R2–R4/R6/R8 covers envelope, streaming and privacy. | Pass (design) |
| III. Integrity and Safe File Operations | Format contract defines strict authentication/final tags and commit protocol; research R5–R7 defines safe path/publication, crash recovery and cloud consistency; quickstart §§4–6 exercise failure, scale and sync. | Pass (design) |
| IV. Local-First, Independent Vault Engine | Workspace boundaries, recovery harness, portable format and independent sync health preserve recoverability without device DB, desktop or hosted services. | Pass (design) |
| V. Verifiable Cross-Platform Quality | Research R1/R9 and quickstart define native builds, dependency review, acceptance matrix, diagnostics inspections, keyboard checks and installer verification. | Pass (design) |
| Product/technology and release gates | Required stack/roadmap scope retained; quickstart §7 covers documentation, signed/notarized packages, five-participant pilot and independent review/remediation. | Pass (design) |

All constitution gates pass at the design level with no violations or amendments required.
The implementation/release gates remain unverified until native probes, fixture recovery,
benchmarks, provider exercises, packaging, pilot and independent review produce evidence.
The principal planning risks are native lifecycle callback reliability, safe publication and
placeholder semantics within each supported cloud folder, and private staging/cleanup on NTFS.
Resolve these in the early native implementation probes before dependent workflows. The writer
profile and libraries are frozen through measured builds and lockfiles, as documented in research.

## Project Structure

### Documentation (this feature)

```text
specs/001-desktop-vault-pilot/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── vault-format.md
│   └── desktop-ipc.md
└── tasks.md                    # Subsequent speckit-tasks output
```

### Source Code (repository root)

```text
Cargo.toml
Cargo.lock
rust-toolchain.toml
deny.toml                       # Dependency license/advisory policy
pnpm-workspace.yaml
pnpm-lock.yaml
crates/
├── awastu-core/                 # Shared ID, error, policy, and model types
├── awastu-crypto/               # Sodium initialization, random keys, envelopes, streams
├── awastu-storage/              # Native handle grants, durable staging, publication, availability
├── awastu-vault/                # Manifest validation, session, jobs, health, service coordination
└── awastu-recovery/             # Recovery key codec, enrollment, core recovery test harness
    └── examples/pilot_harness.rs
apps/desktop/
├── package.json
├── src/                        # Views, components, IPC adapter, transient Zustand state
├── src-tauri/                   # Rust commands, native dialogs, local state and OS lifecycle
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── capabilities/
│   └── src/
└── tests/                      # Vitest and UI contract tests
tests/
├── fixtures/                    # Synthetic supported-format, tamper and cross-platform fixtures
└── acceptance/                  # Independent inventory, fault-injection, native exercises
    └── inventory.py
docs/
├── AWASTU_CLOUD_VAULT_PLAN.md
├── vault-format.md
├── threat-model.md
├── recovery.md
└── known-limitations.md
.github/workflows/               # Native CI, checks, package and release evidence
```

**Structure Decision**: Follow the existing product plan's five-crate workspace and desktop
shell. Core/recovery crates have no Tauri dependency. The dependency graph flows from desktop to
recovery/vault, from recovery to vault and crypto, from vault to storage/crypto, and from
storage/crypto to core shared types. Local persistence and lifecycle events are adapters of the
core services. Reuse the recovery engine in a synthetic headless harness so the
first milestone can be verified before building the full UI. All paths above are proposed; the
repository currently contains planning documents and Spec Kit scaffolding.

## Implementation Sequence

1. Establish pinned toolchains, workspace, native builds, reviewed native libraries and threat
   model; prove no-follow path access, private staging, atomic publication, locking notifications
   and local journal protection on both platforms.
2. Implement v1 crypto/format, storage/recovery core and fixture harness. Benchmark the KDF on both platforms and demonstrate offline
   recovery in both platform directions before freezing the v1 fixtures and KDF profile.
   This stage needs minimal core creation, confirmation, import, verify and restore operations;
   the complete desktop workflows follow the recovery milestone.
3. Deliver welcome/setup, recovery and locked-session UI, local enrollment and sample restore.
4. Deliver explorer, import, browse, rename, selected restore and verification with progress,
   cancellation, failure recovery, explicit path collision resolution and complete session gates.
5. Complete manual/idle/screen/sleep locking, diagnostics privacy inspection, dashboard health,
   provider-specific compatibility checks, both themes and keyboard access.
6. Run the platform and provider acceptance matrix, sign/test native installers, notarize macOS,
   publish four guides, conduct the synthetic-data pilot and resolve review findings.

## Complexity Tracking

No constitution violations or exceptions proposed.
