# Quickstart and Acceptance Guide — Desktop Vault Pilot

**Status** Planned validation entry points. The repository is currently a specification and
planning workspace. Run the commands after the corresponding implementation milestones create
the Cargo/pnpm workspace, harness, tests and installer scripts. No acceptance test has been run
at planning time.

Use synthetic fixtures only. The first milestone is bidirectional offline recovery without
original device state. This guide covers that milestone, all seven stories and pilot release
criteria in [spec.md](./spec.md). See [data model](./data-model.md), [vault format](./contracts/vault-format.md)
and [desktop contract](./contracts/desktop-ipc.md) for exact expected behavior.

## 1. Prerequisites and local build

- macOS 15.8+ on Apple silicon and Intel (case-insensitive APFS); Windows 11 25H2 x64, NTFS and
  Evergreen WebView2. Test all advertised releases/architectures on native machines/VMs. Use
  Xcode command-line tools on Mac, Microsoft C++ Build Tools MSVC + Windows SDK on Windows,
  platform prerequisites for Tauri and reviewed pinned native libsodium distribution.
- Rustup-installed Rust 1.100.1 using `rust-toolchain.toml`; Node 24 LTS and exact pnpm 11 patch
  pinned during setup. Install Python 3 for the independent inventory tool. Install `cargo-audit`
  and `cargo-deny` at workspace setup, with tested versions pinned in native CI.
- Fresh local app state and safe writable same-volume directories for vault, sources and restore.
  At least 30 GB free for ordinary 10 GB validation, plus sufficient data for interruption and
  provider tests. Provider runs require installed, configured OneDrive, Google Drive (mirrored
  folder) or Dropbox client and synthetic test account. Install/build dependencies before going
  offline. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

From the repository root, once workspace initialization is complete:

```sh
rustup show active-toolchain
node --version
pnpm --version
pnpm install --frozen-lockfile
cargo build --workspace --locked
cargo fmt --all --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
cargo audit
cargo deny check
pnpm --filter @awastu/desktop typecheck
pnpm --filter @awastu/desktop test
pnpm --filter @awastu/desktop tauri build
```

Use `pnpm --filter @awastu/desktop tauri dev` for desktop workflow exercises, and use the
release installer for final tests. Verify the native shell launches, initializes libsodium,
creates safe handles, publishes without overwrites, restricts plaintext staging, persists and
recovers the sealed local journal and receives native screen-lock/sleep notifications before
proceeding to format freeze. Record native dependency/build provenance and Argon2id benchmark
results (2 ops/64 MiB and 3 ops/256 MiB), freeze the chosen bounded writer profile and ensure
reader rejects excessive parameters before allocation. A failed native integration probe must
be fixed on both platforms before declaring the relevant gate passed.

## 2. First milestone — offline headless recovery (SC-001)

Implementation provides `pilot_harness`, a synthetic-only example in `awastu-recovery` using
core operations without Tauri; all credentials are prompted interactively with masked input
(except one-time recovery-key display). CLI paths explicitly authorize test fixtures; never pass
credentials on the command line or record them in logs. It offers `create`, `import`, `recover`,
`verify`, `restore` subcommands with `--vault`, `--local-state`, and applicable source/destination
arguments. `create` includes saved-key confirmation; recovery verifies metadata before enrollment.
The independent Python standard-library tool `tests/acceptance/inventory.py` has `write ROOT
INVENTORY` and `compare ROOT INVENTORY` subcommands, walks real directories, includes empty
folders and files, and hashes every file with SHA-256 independently of vault code. It returns
nonzero on any missing, extra or mismatched entry. Use `py -3` instead of `python3` on Windows.

### On the originating computer

1. Make a folder `pilot-input` with nested folders, an empty directory, an empty file, several
   known binary/text fixtures, and compatible Unicode names. Use independent inventory output
   outside both the fixture and vault. Run the following in a fresh scratch directory or use
   equivalent absolute scratch paths from the repository root.

   ```sh
   python3 tests/acceptance/inventory.py write pilot-input expected-inventory.json
   cargo run --locked -p awastu-recovery --example pilot_harness -- create --vault pilot-vault --local-state origin-state
   cargo run --locked -p awastu-recovery --example pilot_harness -- import --vault pilot-vault --local-state origin-state --source pilot-input
   cargo run --locked -p awastu-recovery --example pilot_harness -- verify --vault pilot-vault --local-state origin-state
   python3 tests/acceptance/inventory.py compare pilot-input expected-inventory.json
   ```

2. Save the generated recovery key independently, confirm it using the prompted key, and keep the
   origin credential/state, passphrase, plaintext fixture and independent inventory outside the
   portable folder. The harness must verify every committed object and the inventory; the
   independent comparison must show source paths/contents unchanged. Stop the origin writer.
3. Transfer only the complete encrypted `pilot-vault` folder and separately saved recovery key
   to a clean machine on the other platform. Transfer the independent `expected-inventory.json`
   only as the test oracle, separate from the vault and unavailable to the engine. Do not transfer
   app settings, local credential, app keystore records or the original fixture. Use an offline
   destination with the built harness already available.

### On the replacement computer (network disconnected)

```sh
cargo run --locked -p awastu-recovery --example pilot_harness -- recover --vault pilot-vault --local-state replacement-state
cargo run --locked -p awastu-recovery --example pilot_harness -- verify --vault pilot-vault --local-state replacement-state
cargo run --locked -p awastu-recovery --example pilot_harness -- restore --vault pilot-vault --local-state replacement-state --all --destination restored
python3 tests/acceptance/inventory.py compare restored/pilot-input expected-inventory.json
```

Expected outcomes:

- Wrong recovery key fails without enrollment or changed portable bytes. Correct key authenticates
  the recovery envelope/head/manifest; set a new local passphrase, verify all files, then restore.
- The fresh local enrollment works with the new passphrase offline. The original local password,
  original SQLite and original computer are unnecessary. Compare 100% of relative paths,
  SHA-256 hashes and directories. No expected extras. The copied portable folder before and
  after recovery is byte-identical.
- Repeat starting on Windows and recovering on macOS independently. Capture both comparison
  results, OS/build versions, fixture format, no-network evidence and clean local state evidence.
  Freeze the verified v1 fixture and document the format. The end-to-end milestone passes only
  when both directions succeed.

## 3. Desktop journey exercises (native dev build and signed installer)

For both platforms, use a fresh disposable synthetic vault and separate restored-output folder.

| Story / criteria | Exercise | Expected evidence |
| --- | --- | --- |
| US1 / SC-001–003 | In Welcome select Recover, wrong key, then correct key from milestone transfer; acknowledge sole writer, create new passphrase, restore full selection and compare independently. Include missing object, altered manifest and unsupported version. | Correct recovery succeeds offline; wrong/invalid metadata leaves state unchanged. Incomplete files are reported without complete-recovery claim. Lock/unlock uses new passphrase. |
| US2 / SC-002 | Create in approved folder, try existing vault/inaccessible location, interrupt setup before confirmation, attempt import, enter wrong then right key, accept or skip offered sample restore. | No overwrite, key displayed and separate-save guidance, imports blocked until confirmed. Resume or new empty vault safely. Sample restore validates normal encrypted path when accepted. |
| US3 / SC-003–004 | Native selection and native drop of nested fixtures, empty file/folder, browse, rename, repeat names/case/Unicode collision, cancel import, restore renamed item. | Original source inventory unchanged; committed manifest matches expected structure; rename preserves bytes; invalid duplicate or unstable source fails without corrupting committed state. |
| US4 / SC-003–005 | Verify whole vault, select subset, restore into empty approved directory, compare expected paths and hashes. Collide with preexisting file and choose skip or distinct name/destination. Verify damaged streams. | No plaintext during verify; only verified selected files published; existing outputs unchanged, no unauthorized writes, clear item outcomes and progress. |
| US5 / SC-002, SC-006 | Wrong passphrase, manual lock, five-minute idle including background operation, screen lock, sleep/resume during import and restore, passphrase change with wrong/correct current passphrase. | Immediate access revocation, visible state cleared, fresh auth required and no late display replies. Jobs cancel safely, new passphrase works, old fails, saved recovery key still recovers. |
| US6 / SC-007 | Run provider matrix in section 6, disconnect network with all data local; inspect dashboard. | Local encryption, integrity, availability and remote evidence distinct; writes blocked on incomplete/conflict; complete offline operations work. |
| US7 / SC-008 | Complete all user journeys with keyboard only; switch light/dark, inspect all success, warning, failed, incomplete and conflict states; verify focus order, dialog labels and announcements. | Reach every control, status text accompanies color, readable focus and labels. Record all journeys on each platform. |
| US7 / SC-008 visual checks | Follow the [story map](./spec.md#design-alignment) with synthetic data. Compare one view per story in both themes on each OS against [DESIGN.md](../../DESIGN.md) and the export. Exercise the viewport matrix and both sides of 800, 550 and 500px with long names, an open dialog and reduced motion. | Check branding, type, spacing, active navigation, wrapped rows and actions. No clipped controls, horizontal page scrolling or focus escape. Confirm reduced motion disables transitions. Record view, OS, size, theme, result and any approved deviations in `tests/acceptance/accessibility-results.md`. |

For visual comparisons, capture reference and implementation at matching viewport, theme and
representative state. Record screenshots or their paths, reviewer, date, result and a reason for
each deviation in the acceptance record. The project maintainer reviews and approves intentional
deviations before release. Test narrow CSS viewports in the desktop test harness when a native
window cannot reach the requested dimensions, and record the actual native minimum on each OS.

Exercise folder search with more than one page of entries, including a match beyond the first
page, no matches and a changed query with an old cursor. Include composed and decomposed accented
names and full case-fold equivalents such as Straße and STRASSE, and confirm original names stay
unchanged. Verify a selected file and a folder,
including a missing item and a stale selection, then confirm that the result does not declare the
whole vault verified. Separately run whole-vault verification.

After recovery, accept and skip the test-restore offer on both platforms. Select existing files
and an authorized destination, acknowledge any plaintext sync risk, and verify the result against
an independent inventory. Repeat with one missing object and another available file. Confirm
writes remain paused, the available file can be restored, and unavailable files are reported.
Repeat with no available files, cancellation, lock and restore failure. Confirm no sample is
imported, no unverified output is published, and neither enrollment nor a partial test claims full
recovery. Where no files are available, confirm the owner can continue or return later.

For setup and passphrase changes test empty, nonempty, 1024-byte and over-limit UTF-8 inputs,
including spaces and multibyte characters. Accepted values retain their exact bytes. Guide owners
toward a strong long passphrase. Test that accepting sample restore imports and restores the
bundled sample only with authorized destination and any required risk acknowledgment, and that
skipping, cancellation, lock and errors report their actual outcomes.

Exercise the privacy warning for imports whose original source may already sync and for restored
plaintext destinations. Confirm an acknowledged synced destination can be used with restricted
staging and verified publication, and that the warning explains temporary plaintext may sync
and provider copies or versions may persist after local cleanup.
Review UI guidance for unlocked machine risk, size buckets, object counts/timing, plaintext
originals/exports, sole writer, credential loss, data availability and ordinary sync rollback/deletion.

## 4. Failure, integrity, privacy and safety matrix

Use a disposable copy of a healthy vault and independent inventories of committed data and
existing destination files. The workspace integration tests and native acceptance scripts must
provide deterministic fault injection around stream and publication checkpoints. Restore with
fresh destinations per case. For physical process termination, restart and let local cleanup run
before resuming. Never test with irreplaceable user data.

| Scenario | Procedure and assertions | Criteria |
| --- | --- | --- |
| Crypto and format | Test v1 fixtures; wrong bootstrap/version/key, mutate envelope, head/manifest and object fields, swapped objects, truncated/extended streams, corrupted padding and missing/altered empty-file final tag. Invalid KDF params must be rejected before allocation. | SC-001–003; no valid enrollment for invalid metadata, no unverified plaintext output; no portable byte changes on failed auth. |
| Atomic import/rename | Inject cancellation, process kill and full disk before object publication, after object publication, before manifest publication, after manifest publication, before/after head replacement and before local job bookkeeping. Reopen and compare authenticated inventory. | SC-003–004; previous complete head or complete new head, never a mixture; previously committed objects preserved and unknown data not removed. |
| Atomic restore/cleanup | Inject cancellation, failure, process kill and disk full before/during stage write, after verification, before/after exclusive publication. Reopen and check exact recorded staging artifacts, completed outputs and preexisting files. Inspect temporary permissions on both platforms. | SC-004; no incomplete plaintext staging left after cleanup on accessible authorized root; completed verified outputs and existing files preserved. Missing/replaced root leaves accurately reported pending cleanup until the genuine root is available and cleanup succeeds. |
| Names and filesystem races | Try traversal, absolute paths, symlinks, junctions/reparse redirects, reserved/ADS names, trailing dot/space, Unicode normalization and case collisions; replace source/destination tree or inject competing file between validation and publication; attempt renderer-supplied path/grant replay. | SC-003–004; no writes outside approved handle roots or silent overwrites, unsafe entries rejected, collision choice validated; no forged/replayed grant access. |
| Session race | Trigger every lock condition while decrypting, while staging an import, at final commit barrier and with delayed IPC reply. Attempt new commands and grant/cursor/job ID reuse; change passphrase and recover with saved key. | SC-006; access immediately revoked, no stale item data, safe cancellation/commit linearization, fresh auth mandatory, unchanged recovery envelope. |
| Privacy | Import known sentinel content and distinctive filenames. Inspect raw vault files and folder names, SQLite including WAL/journal, local credential/journal files, logs, crash diagnostic policy and locked UI, following successful, failed and locked sessions. Inspect actual secret buffers/code paths through review (do not archive real credentials). | SC-006; no readable sample plaintext, original names or secrets in synced/persisted app data/diagnostics; no decrypted data on locked screen. Only documented ciphertext-visible metadata. |

For each provider, repeat an interrupted restore into a synced synthetic destination with the
client active. Verify the warning and acknowledgment occur before writing, restart the app,
confirm exact local staging cleanup and preserved completed files, and record whether the provider
exposes temporary copies or retained versions. Verify the app warns that provider copies or
versions may persist after local cleanup, avoids claiming they were removed, and directs the owner
to inspect provider retention and other synced devices. Repeat with the local
destination unavailable and confirm cleanup remains pending until the same authorized root is
available and the staging file is removed. A provider retaining copies does not count as proof of
remote deletion.

Each fault case must record expected vs actual committed inventory and output hashes, terminal
job status, cleanup results and the platform. Where recovery fails due to missing data, provide
an unavailable file result and repeat after resolving the missing state. When supported-format
compatibility changes, repeat v1 fixture tests and both clean recovery directions.

## 5. Bounded-memory test (SC-005)

On each advertised native architecture create separate deterministic 1 GB (1,000,000,000 bytes) and 10 GB (10,000,000,000 bytes) synthetic
files and expected hashes using streaming fixture generation. Run matched single-file imports
and restores in fresh, equivalent isolated vaults under the same release build/platform/settings;
use at least one clean independent hash comparison per operation. Also round trip empty and
nested structures and exercise 4096-byte and 1 MiB framing boundaries in the core tests.

Measure working memory above a stable unlocked idle baseline using the same platform tool and
sampling/peak method for both file sizes. On macOS record RSS for the application process and
its associated webview processes (native profiler or process metrics); on Windows use process
working-set metrics including the associated webview. Record tool, sampling interval, peak,
idle, file size, operation elapsed time, platform, build, and memory difference for import and
restore separately. Harness measurements may aid diagnosis; the acceptance run exercises the
native app. The 10 GB minus 1 GB incremental peak above idle must be ≤64 MiB for each operation,
with matching SHA-256 and no unbounded allocation. Report measurement results rather than an
estimated throughput promise.

## 6. Cloud compatibility (SC-007)

Run the following sequence independently for each of OneDrive, Google Drive mirrored mode and
Dropbox on macOS and Windows, including each advertised architecture/OS version. Record provider
client version, configuration, native filesystem and OS. Confirm native no-clobber publication
and folder-local durability behavior in the actual managed folder.

| Case | Action | Pass condition |
| --- | --- | --- |
| Full sync | Create/import in the provider's native local folder, let installed client complete transfer, pin/download encrypted data onto a second clean machine, stop original writer, recover and compare hashes. | Only ciphertext and allowed bootstrap are stored; all expected data recovered. Remote state reported only with evidence. |
| Offline | Pin all vault data, disconnect network and unlock, browse, import, rename, verify, restore and repeat recovery against a complete portable folder. | All local operations work; remote availability distinct and may be unknown. |
| Incomplete | Use actual client online-only/eviction behavior where available; simulate missing referenced objects and interrupted downloads using a disposable provider vault copy. | Placeholder/incomplete explicitly shown, affected entries unavailable, no complete recovery claim, writes blocked. Pin/download then recheck. |
| Delayed sync | Pause client transfers, commit locally then inspect client and app health; exercise arrival of head before object(s). | Local encryption completion reported independently; remote state pending/unknown as evidence supports. Incomplete receiver blocks writes. Recheck after complete sync. |
| Conflict / rollback | In isolated synthetic copy generate competing valid manifests, conflict copies, previously observed older head or missing ancestor; avoid accidental production multi-writer access. Resolve with provider/owner and recheck. | Detect inconsistent state and suspend mutations; no automatic overwrite/merge, verified consistent snapshot required to resume. Explain undetectable full historical rollback on fresh device. |

For provider client modes that do not expose equivalent placeholder behavior, exercise their
actual incomplete transfer state plus the controlled missing-object case and document the mode.
For Google Drive also exercise a streamed online-only copy in the location picker/open flow;
report unavailable data or unsupported filesystem semantics accurately and prevent writes if
the required native publication semantics are unavailable. The full-operation acceptance cases
use the supported mirrored folder.
Validate provider pin/offline instructions for each target; local flags or vendor UI indications
are not assurance of independent remote backup/retention. The full advertised matrix must pass
before release. No Awastu account or service is required.

## 7. Release verification (SC-009–SC-011)

- Collect passing CI and native acceptance matrix evidence, including both offline recovery
  directions, memory measurements, provider scenarios, path tests and lock/privacy inspections.
- Build native installers on target CI runners. Sign the Windows installer with a valid code
  signing certificate and timestamp; verify with `signtool verify /pa /all /v <installer.exe>`.
  Sign the macOS app using Developer ID, notarize and staple the package; verify `codesign
  --verify --deep --strict <app>`, `spctl -a -vv -t exec <app>` and `xcrun stapler validate
  <app-or-dmg>`. Test fresh installation, first launch, offline unlock/recovery and upgrade
  compatibility on advertised platforms. Record package hashes and signature verification.
- Publish `docs/vault-format.md`, `docs/threat-model.md`, `docs/recovery.md`, and
  `docs/known-limitations.md`, aligned to frozen implementation and actual compatibility evidence.
- Run a synthetic-data pilot with ≥5 people. Give each a clean replacement computer, complete
  encrypted test folder and their separately saved key. Each must recover and independently
  verify 100% of expected relative paths and file hashes. Confirm each can identify separate key
  storage and explain the credentials/data needed for recovery. Record outcomes and remediation.
- Commission independent review of cryptographic design and implementation. Before handling
  real client files, resolve every critical/high finding and repeat impacted acceptance tests.
  The preceding acceptance evidence and published limitations must remain current.

## Requirement-to-validation map

| Requirements | Validation section / criteria |
| --- | --- |
| FR-001–FR-008 | Sections 2–4; SC-001–SC-003 |
| FR-009–FR-011 | Sections 3–4; SC-003–SC-004 |
| FR-012–FR-019 | Sections 3–5; SC-003–SC-005 |
| FR-020–FR-024 | Sections 3–4; SC-002, SC-006 |
| FR-025–FR-026 | Sections 3, 6–7; SC-006–SC-010 |
| FR-027–FR-032 | Sections 2, 3, 6; SC-001, SC-007 |
| FR-033–FR-034 | Section 3; SC-008 |
| FR-035–FR-037 | Section 7; SC-009–SC-011 |
