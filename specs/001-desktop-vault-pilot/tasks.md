---
description: "Implementation tasks for the desktop vault pilot"
---

# Tasks: Awastu Cloud Vault — Desktop Pilot

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [vault format](./contracts/vault-format.md), [desktop IPC](./contracts/desktop-ipc.md), [quickstart](./quickstart.md), and the [constitution](../../.specify/memory/constitution.md).

For every desktop view, follow [DESIGN.md](../../DESIGN.md) and the [story map](./spec.md#design-alignment) from the first implementation. Use the export for appearance and interactions only. US7 verifies consistency across the completed journeys.

Tasks use repository-relative paths. `[P]` means the task can run alongside other marked tasks in the same phase after its prerequisites are available. Tests are required by the specification and constitution. Each story test can use synthetic fixtures and the shared engine without requiring completion of later story UI. Constrained-field references below point to [data-model.md](./data-model.md); field names match that document.

## Phase 1: Setup

- [ ] T001 Initialize the Rust workspace and pinned toolchain in `Cargo.toml` and `rust-toolchain.toml`, with the five crates and desktop backend from `plan.md`; enforce `#![forbid(unsafe_code)]` in every first-party crate and verify enforcement in CI.
- [ ] T002 Create the pnpm workspace and Tauri React application skeleton in `pnpm-workspace.yaml`, `apps/desktop/package.json`, and `apps/desktop/src-tauri/tauri.conf.json` with pinned tested dependencies.
- [ ] T003 [P] Configure dependency policy in `deny.toml` and native macOS/Windows checks in `.github/workflows/ci.yml`, including formatting, Clippy, tests, audit, deny, typecheck and Vitest.
- [ ] T004 [P] Document the initial threat model and native dependency provenance in `docs/threat-model.md` according to research R2 and R9.
- [ ] T005 Generate and commit reproducible `Cargo.lock` and `pnpm-lock.yaml`; build the desktop shell and sodium dependency on both target platforms and record results in `tests/acceptance/native-builds.md`.
- [ ] T006 Build and install an unsigned native development package on each supported platform after T005, exercise the shell and native dependency integration, and record results in `tests/acceptance/early-packaging.md`.

## Phase 2: Foundational

- [ ] T007 Implement typed IDs, validated errors and serialization in `crates/awastu-core/src/lib.rs`; apply [data-model.md](./data-model.md) Vault bootstrap.format_version, Vault bootstrap.vault_id, Vault bootstrap.manifest_id, Vault bootstrap.recovery_envelope_hash and Vault entry.entry_id constraints.
- [ ] T008 Implement approved handle-relative paths, no-follow traversal and safe filesystem publication in `crates/awastu-storage/src/lib.rs`; apply [data-model.md](./data-model.md) Path grant.approved root/file handles and identities constraints.
- [ ] T009 Implement sodium initialization, authenticated envelopes, Argon2id, Secretstream and incremental hashes in `crates/awastu-crypto/src/lib.rs` according to `contracts/vault-format.md` and research R2–R4.
- [ ] T010 Implement bounded parsing and inventory validation in `crates/awastu-vault/src/manifest.rs`; apply [data-model.md](./data-model.md) Vault inventory / manifest.vault_id, Vault inventory / manifest.manifest_id, Vault inventory / manifest.generation, Vault inventory / manifest.parent_manifest_id and Vault inventory / manifest.entries[] constraints.
- [ ] T011 Implement local settings, sanitized job records and authenticated journal storage in `apps/desktop/src-tauri/src/local_state.rs`; apply [data-model.md](./data-model.md) App settings.schema_version, App settings.theme, App settings.optional last vault ID, App settings.non-sensitive preferences, Local journal key.private app service identifier, Local journal key.per-install random 32-byte secret, Job record.aggregate counts and bytes, Job record.coarse timing, Job record.job_id, Job record.vault_id, Job record.kind, Job record.state and Job record.error_code constraints.
- [ ] T012 Implement session epochs, grants, cancellation and writer lease in `crates/awastu-vault/src/session.rs`; apply [data-model.md](./data-model.md) Session.vault_id, Session.epoch, Session.state, Session.monotonic deadline and Session.local enrollment ID, Session.key handles, Session.authenticated snapshot and Session.health constraints.
- [ ] T013 [P] Create native lifecycle and filesystem probes in `tests/acceptance/native-probes.md` for screen lock, sleep, path races, ACLs, no-clobber publication and cloud placeholders on both platforms; document failures as blockers to dependent work.
- [ ] T014 Configure restricted Tauri command permissions, bundled CSP and native picker/drop integration in `apps/desktop/src-tauri/build.rs`, `apps/desktop/src-tauri/capabilities/main.json` and `apps/desktop/src-tauri/src/grants.rs`; apply [data-model.md](./data-model.md) Path grant.grant_id, Path grant.purpose, Path grant.originating window, Path grant.session/wizard epoch and Path grant.consumption state constraints.
- [ ] T015 Implement bounded job progress, cancellation and sanitized events in `crates/awastu-vault/src/jobs.rs`; apply [data-model.md](./data-model.md) Operation.job_id, Operation.session epoch, Operation.kind, Operation.snapshot/head ID and Operation.cancellation token, Operation.selected entry IDs/grants, Operation.totals and Operation.committed or verified item results constraints.
- [ ] T016 Establish native lifecycle monitoring and fail-closed registration in `apps/desktop/src-tauri/src/lifecycle.rs`, validating the selected dependency against T013 before use.

- [ ] T017 Benchmark the candidate Argon2id profiles on macOS and Windows, record resource usage and select the bounded writer profile in `tests/acceptance/kdf-benchmarks.md` before T029 freezes v1, following `quickstart.md` §1.
- [ ] T018 Implement session revocation, job cancellation, publication barriers and the local consistency/write gate in `crates/awastu-vault/src/session.rs` and `crates/awastu-vault/src/health.rs`; enforce these before any T028 vault operation and before desktop file commands. Connect manual lock, five-minute idle, screen lock and sleep to revocation and UI clearing in `apps/desktop/src-tauri/src/lock.rs` and `apps/desktop/src/LockedVault.tsx` after T016 and before T030 or any desktop file operation. Apply [data-model.md](./data-model.md) Vault health.local_availability, Vault health.integrity and Vault health.conflict constraints; T045 and T048 extend this foundation.
- [ ] T019 Implement durable commit intent reconciliation and exact-identity restart cleanup for interrupted plaintext staging in `crates/awastu-storage/src/recovery.rs` and `apps/desktop/src-tauri/src/local_state.rs`, including inaccessible-root pending state, before T028 and T040; apply [data-model.md](./data-model.md) Commit intent / observed head.job_id, Commit intent / observed head.vault_id, Commit intent / observed head.expected_head, Commit intent / observed head.candidate_head, Commit intent / observed head.reserved object IDs, Commit intent / observed head.phase, Commit intent / observed head.sealed last accepted head/generation, Restore cleanup.job_id, Restore cleanup.random staging identifier, Restore cleanup.root locator and identity, Restore cleanup.staging directory identity, Restore cleanup.staging file IDs and identity and Restore cleanup.phase constraints.
- [ ] T020 [P] Add IPC authorization, path-grant replay and stale-session rejection tests in `apps/desktop/src-tauri/tests/ipc_security.rs` based on `contracts/desktop-ipc.md` before story-specific command integration.
- [ ] T061 Establish the shared design foundation in `apps/desktop/src/components/` and `apps/desktop/src/styles.css` after T002 and before T018 or any story UI. Bundle the licensed Inter and Lucide assets and exported artwork, and implement theme tokens, typography, buttons, fields, wizard panels, dialogs, navigation and focus styles from DESIGN.md. T052 completes cross-view integration.

## Phase 3: User Story 1 — Recover files on a replacement computer (P1)

**Goal**: Recover an encrypted folder offline on a clean computer in both platform directions. **Independent test**: Create synthetic fixtures, transfer only the vault and saved key, recover and compare every relative path and hash as described in quickstart §2.

- [ ] T021 [P] [US1] Create recovery and unsupported-format contract tests in `crates/awastu-recovery/tests/recovery.rs`, including wrong keys, altered metadata and missing objects.
- [ ] T022 [P] [US1] Create an independent file and empty-directory inventory tool in `tests/acceptance/inventory.py` with write and compare commands from quickstart §2.
- [ ] T023 [US1] Implement recovery credential parsing and authenticated enrollment in `crates/awastu-recovery/src/lib.rs`; apply [data-model.md](./data-model.md) Recovery envelope.format_version, Recovery envelope.vault_id, Recovery envelope.nonce and Recovery envelope.ciphertext constraints.
- [ ] T024 [US1] Implement portable bootstrap, metadata and snapshot opening in `crates/awastu-vault/src/open.rs`; apply [data-model.md](./data-model.md) Vault bootstrap.wrapped_metadata_key, Vault bootstrap.head_auth constraints.
- [ ] T025 [US1] Implement reusable confirmed vault creation and credential enrollment in `crates/awastu-vault/src/create.rs` and `crates/awastu-vault/src/credentials.rs` for the recovery fixture; apply [data-model.md](./data-model.md) Local credential.format version, Local credential.vault ID, Local credential.local enrollment ID, Local credential.Argon2id algorithm, Local credential.salt, Local credential.ops, Local credential.memory, Local credential.nonce and Local credential.ciphertext constraints; T032 and T044 extend these services.
- [ ] T026 [US1] Implement reusable source import, validated immutable object publication and authenticated manifest commit in `crates/awastu-vault/src/import.rs` and `crates/awastu-vault/src/commit.rs`; apply [data-model.md](./data-model.md) File metadata.object_id, File metadata.logical_size, File metadata.sha256, File metadata.wrapped_file_key, Ciphertext file object.Opaque ID in path, Ciphertext file object.Secretstream header, Ciphertext file object.padded authenticated frames, Ciphertext file object.final tag, Commit intent / observed head.expected_head, Commit intent / observed head.candidate_head and Commit intent / observed head.reserved object IDs constraints; T035–T036 extend them for daily workflows.
- [ ] T027 [US1] Implement reusable full-stream verification and restricted per-file verified restoration in `crates/awastu-vault/src/restore.rs`; use T019 cleanup and T018 session/write gates. Apply [data-model.md](./data-model.md) Ciphertext file object.Secretstream header, Ciphertext file object.padded authenticated frames and Ciphertext file object.final tag constraints; T040 extends these services for selected restores.
- [ ] T028 [US1] Implement the synthetic CLI in `crates/awastu-recovery/examples/pilot_harness.rs` using T025–T027 shared services, interactive secrets and the commands in `quickstart.md` §2.
- [ ] T029 [US1] After T017 and T025–T027, run the offline cross-platform recovery exercise, freeze format fixtures and record independent inventories in `tests/fixtures/v1/README.md` and `tests/acceptance/recovery-results.md`.
- [ ] T030 [US1] After T029, implement the recovery wizard and Rust commands in `apps/desktop/src/Recovery.tsx` and `apps/desktop/src-tauri/src/recovery_commands.rs`. Offer a test restore of owner-selected existing vault files after enrollment using T027 and the authorized destination flow, including when incomplete health pauses writes. Do not import a sample. Explain when no files are available and allow continue or return later. Test complete, partially available, empty, failed, cancelled and locked cases, destination authorization and plaintext-risk acknowledgment. Apply [data-model.md](./data-model.md) Pending recovery.attempt_id, Pending recovery.epoch and Pending recovery.health, Pending recovery.selected approved vault, Pending recovery.authenticated master/metadata key handles and Pending recovery.authenticated manifest/head constraints.

## Phase 4: User Story 2 — Create and confirm a vault (P1)

**Goal**: Create a vault and verify the saved recovery key before imports. **Independent test**: Create on each platform, test incorrect confirmation and interruption, then confirm and offer sample restore.

- [ ] T031 [P] [US2] Add setup, confirmation and no-overwrite tests in `crates/awastu-vault/tests/setup.rs`, including exact-byte nonempty passphrases up to 1024 UTF-8 bytes, rejection above that limit, spaces and multibyte characters. Verify sample restore accept, skip, destination authorization, interruption and failure behavior.
- [ ] T032 [US2] Extend T025 creation services with resumable setup and recovery-key confirmation for the desktop workflow in `crates/awastu-vault/src/create.rs`; apply [data-model.md](./data-model.md) Local credential.format version, Local credential.vault ID, Local credential.local enrollment ID, Local credential.Argon2id algorithm, Local credential.salt, Local credential.ops, Local credential.memory and Local credential.nonce and Local credential.ciphertext constraints.
- [ ] T033 [US2] Implement welcome, folder selection, setup and sample-restore offer in `apps/desktop/src/Setup.tsx` and `apps/desktop/src-tauri/src/setup_commands.rs` with single-writer and plaintext-sync guidance. Implement accepted sample import and verified restore through shared services, destination authorization and risk acknowledgment. Test acceptance, skip, errors and lock interruption.

## Phase 5: User Story 3 — Import, browse and rename (P1)

**Goal**: Manage encrypted copies without changing sources. **Independent test**: Import and browse a nested fixture, rename an entry, restore it and compare original and restored contents.

- [ ] T034 [P] [US3] Add import, rename, unsafe-path, interruption and collision tests in `crates/awastu-vault/tests/import_rename.rs`.
- [ ] T035 [US3] Implement stable source scanning and encrypted object staging in `crates/awastu-vault/src/import.rs`; apply [data-model.md](./data-model.md) File metadata.object_id, File metadata.logical_size, File metadata.sha256 and File metadata.wrapped_file_key constraints.
- [ ] T036 [US3] Implement snapshot publication, durable intent and rename in `crates/awastu-vault/src/commit.rs`; apply [data-model.md](./data-model.md) Commit intent / observed head.expected_head, Commit intent / observed head.candidate_head and Commit intent / observed head.phase, Commit intent / observed head.job_id, Commit intent / observed head.vault_id, Commit intent / observed head.reserved object IDs and Commit intent / observed head.sealed last accepted head/generation constraints.
- [ ] T037 [US3] Implement entry tree and name validation in `crates/awastu-vault/src/entries.rs`; apply [data-model.md](./data-model.md) Vault entry.parent_entry_id, Vault entry.kind, Vault entry.name, Vault entry.modified_at and Vault entry.file constraints.
- [ ] T038 [US3] Implement the file browser, selection/drop and rename commands in `apps/desktop/src/MyVault.tsx` and `apps/desktop/src-tauri/src/file_commands.rs`. Implement folder search before pagination as defined in the IPC contract and test composed and decomposed Unicode, full case folds, matches beyond the first page, empty results, cursor invalidation and lock.

## Phase 6: User Story 4 — Verify and restore (P1)

**Goal**: Verify ciphertext and safely publish selected verified files. **Independent test**: Verify and restore a subset, then repeat with tampered, truncated, swapped and extended objects and unsafe destinations.

- [ ] T039 [P] [US4] Add integrity, restore, fault-injection and memory regression tests in `crates/awastu-vault/tests/verify_restore.rs` and `tests/acceptance/fault-matrix.md`, including synced staging interruption, accessible and inaccessible local roots, and provider-copy retention guidance per `quickstart.md` §4.
- [ ] T040 [US4] Implement whole-vault and selected-entry verification and safe per-file restore in `crates/awastu-vault/src/restore.rs`, with IPC commands and scoped results per the desktop contract. Test selected folders, incomplete items, stale selections and that selection success does not mark the vault verified. Apply [data-model.md](./data-model.md) Restore cleanup.job_id, Restore cleanup.random staging identifier, Restore cleanup.root locator and identity, Restore cleanup.staging directory identity, Restore cleanup.staging file IDs and identity and Restore cleanup.phase constraints.
- [ ] T041 [US4] Implement progress, cancellation, destination selection and collision resolution in `apps/desktop/src/RestoreDialog.tsx` and `apps/desktop/src-tauri/src/restore_commands.rs`, including the synced-destination warning, explicit acknowledgment, cleanup status and provider retention guidance in `contracts/desktop-ipc.md`.
- [ ] T042 [US4] Run matched 1 GB and 10 GB import/restore memory and hash checks on both platforms and record results in `tests/acceptance/memory-results.md`.

## Phase 7: User Story 5 — Lock and local security (P1)

**Goal**: Revoke access on manual, idle and OS lock, and support passphrase changes. **Independent test**: Trigger each lock during active work, verify fresh authentication and change passphrase while retaining recovery access.

- [ ] T043 [P] [US5] Add lock, race, passphrase and diagnostics privacy tests in `crates/awastu-vault/tests/session_security.rs` and `apps/desktop/tests/locked-state.test.tsx`.
- [ ] T044 [US5] Implement local unlock and atomic passphrase change in `crates/awastu-vault/src/credentials.rs`; apply [data-model.md](./data-model.md) Local credential.vault ID and Local credential.Argon2id algorithm, Local credential.salt, Local credential.ops, Local credential.memory constraints.
- [ ] T045 [US5] Validate and extend T018 idle, screen lock, sleep and manual lock integration and job cancellation in `apps/desktop/src-tauri/src/lock.rs` and `apps/desktop/src/LockedVault.tsx`.
- [ ] T046 [US5] Implement security settings and sensitive-state clearing in `apps/desktop/src/SecuritySettings.tsx` and `apps/desktop/src/state/session.ts`.

## Phase 8: User Story 6 — Cloud sync and vault health (P2)

**Goal**: Distinguish local completeness, integrity, conflict and remote evidence with existing providers. **Independent test**: Exercise complete, offline, incomplete, delayed and conflict cases for each provider on each OS.

- [ ] T047 [P] [US6] Add missing-object, placeholder, conflict and observed rollback tests in `crates/awastu-vault/tests/health.rs`.
- [ ] T048 [US6] Implement health checking and write suspension in `crates/awastu-vault/src/health.rs`; apply [data-model.md](./data-model.md) Vault health.local_encryption, Vault health.local_availability, Vault health.integrity, Vault health.conflict, Vault health.remote_availability and Vault health.checked_at and Vault health.ephemeral affected entry IDs/errors constraints.
- [ ] T049 [US6] Implement path-free dashboard and recheck commands in `apps/desktop/src/Dashboard.tsx` and `apps/desktop/src-tauri/src/health_commands.rs`.
- [ ] T050 [US6] Run OneDrive, Google Drive and Dropbox compatibility scenarios on both OSes and record client versions, results and limitations in `tests/acceptance/provider-matrix.md`.

## Phase 9: User Story 7 — Accessible desktop experience (P2)

**Goal**: Make the seven journeys usable with keyboard and readable status in both themes. **Independent test**: Complete each journey using only the keyboard on both platforms and inspect all status states in light and dark themes.

- [ ] T051 [P] [US7] Add keyboard, dialog focus, validation, status announcement, theme, reduced-motion and narrow-window tests in `apps/desktop/tests/accessibility.test.tsx`.
- [ ] T052 [US7] Integrate and review shared accessible controls, bundled artwork, Inter, Lucide, responsive navigation and both themes from DESIGN.md in `apps/desktop/src/components/` and `apps/desktop/src/styles.css` across completed views.
- [ ] T053 [US7] Integrate navigation, focus restoration, live progress announcements and keyboard workflows across `apps/desktop/src/App.tsx` and story views.
- [ ] T054 [US7] Record SC-008 keyboard results, synthetic-data visual comparisons, viewport checks and any approved deviations for both platforms in `tests/acceptance/accessibility-results.md`. Measure and record actual native minimum window dimensions on macOS and Windows and use the desktop test harness for narrower CSS viewports.

## Phase 10: Polish and release gates

- [ ] T055 [P] Publish verified format and threat-model documentation in `docs/vault-format.md` and `docs/threat-model.md`.
- [ ] T056 [P] Publish owner recovery guidance and known limitations in `docs/recovery.md` and `docs/known-limitations.md`.
- [ ] T057 Configure and validate signed Windows and signed/notarized macOS installers in `.github/workflows/release.yml` and record clean-install verification in `tests/acceptance/package-results.md`.
- [ ] T058 Run the synthetic-data pilot with at least five participants and record recovery outcomes and remediation in `tests/acceptance/pilot-results.md`.
- [ ] T059 Obtain independent security review, resolve critical/high findings before real data use, repeat affected acceptance tests, and record evidence in `tests/acceptance/security-review.md`.
- [ ] T060 Run all checks and acceptance criteria in `specs/001-desktop-vault-pilot/quickstart.md` and record final release evidence in `tests/acceptance/release-results.md`.

## Dependencies and execution order

Setup → T007 shared types → T008–T012 foundation → T013–T016 and T017–T020 gates → US1 recovery milestone. T061 follows T002 and precedes T018 and all story UI. T006 follows T005 and the shell and native dependency setup. T018 must connect every lock trigger before T030 and all desktop file operations. T020 precedes story-specific command integration. T017 and T025–T027 precede T029; T030 follows T029. US1's headless fixture requires shared creation, import, verification and restore primitives, delivered in T025–T027 and exercised in T028, before the corresponding full desktop stories. US2 builds on recovery and local credentials. US3 builds on confirmed setup and engine primitives. US4 builds on imported entries and provides full restore UI. US5 builds on sessions and active jobs. US6 builds on the committed storage and health model. US7 integrates all story views. Release gates follow every story and its acceptance checks.

US1 may be tested using synthetic fixtures without later desktop journeys. US2–US6 may use the headless harness and stubs for unrelated views, but their integration acceptance follows the dependencies above. US7 depends on the available screens. Do not advertise a platform/provider until its matrix passes.

## Parallel opportunities

- US1: T021 and T022 may run independently after foundation; T023–T028 follow their prerequisites; T017 precedes T029, and T030 follows T029.
- US2: T031 test authoring can proceed while US1's native recovery validation runs; T032–T033 follow engine availability.
- US3: T034 test authoring can proceed independently of the US2 UI; T035–T038 follow shared engine and setup.
- US4: T039 test authoring can proceed alongside US3 UI; T040–T042 require staged storage and import fixtures.
- US5: T043 test authoring can proceed alongside US3/US4 UI; T044–T046 require session and lifecycle infrastructure.
- US6: T047 test authoring can proceed alongside US4/US5 UI; T048–T050 require committed storage and provider environments.
- US7: T051 test authoring can proceed alongside earlier story work; T052–T054 integrate completed views.
- T055 and T056 can proceed in parallel once implementation facts are verified. Tasks sharing files or depending on unfinished contracts remain sequential.

## Implementation strategy

Deliver the MVP as setup and foundation plus US1's bidirectional clean-device offline recovery, including the minimal core operations required to produce and restore the fixture. Verify the milestone before freezing v1. Then complete US2–US5 for safe daily operation, US6–US7 for provider compatibility and accessibility, and finally the pilot and release gates. The initial MVP is a recovery milestone rather than a complete public pilot release.
