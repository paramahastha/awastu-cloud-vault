# Feature Specification: Awastu Cloud Vault — Desktop Pilot

**Feature Branch**: `main`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "please generate spec based on docs/AWASTU_CLOUD_VAULT_PLAN.md"

Awastu Cloud Vault enables individuals and small businesses to protect sensitive files using
their existing cloud storage subscription. The owner encrypts copies of selected files locally,
stores the encrypted vault in a folder of their choice, and retains the credentials needed to
recover the files on a replacement computer. The initial release supports macOS and Windows.

This specification covers Phase 1 of the [product and engineering plan](../../docs/AWASTU_CLOUD_VAULT_PLAN.md)
and follows the [project constitution](../../.specify/memory/constitution.md). The first milestone
is verified recovery of a test folder on a clean computer in each platform direction. The full
pilot also includes daily file management, integrity checks, locking, cloud-folder compatibility
and release readiness.

## Design alignment

Use the [Awastu design guide](../../DESIGN.md) and [OpenDesign reference](../../opendesign-references/index.html)
for the seven journeys below. Follow [section 8 of the vault plan](../../docs/AWASTU_CLOUD_VAULT_PLAN.md#8-user-experience-and-brand)
for shared experience requirements. The constitution and this specification govern real operations,
privacy and release criteria. Use synthetic data when comparing screens.

| Story | Entry point | Expected interaction and exit |
| --- | --- | --- |
| 1 · Recover | Welcome or Vault locked → Recover vault | Show the device direction, check the folder and key before enrollment, then offer a test restore. Distinguish enrollment from verified recovery. |
| 2 · Create | Welcome → Create vault | Guide the owner through folder selection, passphrase, offline key saving and key confirmation. Offer a sample restore before real import. |
| 3 · Manage files | Dashboard → My Vault | Keep folder breadcrumbs, search, selection and import accessible. Show an empty folder distinctly from no search matches. Return to the current folder after rename or cancellation. |
| 4 · Verify and restore | Dashboard → Verify vault or My Vault → selection | Show scope, destination when restoring, plaintext warnings, progress and cancellation. Distinguish verified outputs from skipped or failed items. |
| 5 · Secure access | Security → Local access or Lock vault | Show the five-minute inactivity policy. Locking replaces the workspace and any open dialog with Vault locked. Offer local unlock and recovery. |
| 6 · Check availability | Dashboard or My Vault → Sync details | Show local availability separately from remote confirmation. Explain paused writes, how to resolve the problem and when writes can resume. |
| 7 · Navigate | Header, workspace navigation and dialogs | Keep Help and theme controls accessible. Preserve context on theme changes and return focus on dismissal while the session remains authorized. |

Folder search matches direct children across the entire current folder before pagination. Empty
search shows all children. Match both the query and names after NFC normalization, full Unicode
case folding and NFC normalization, without changing displayed or stored names. Whole-vault verification and selected-file or folder verification are
separate actions. Selection results identify their scope and do not claim full-vault verification.
Accept nonempty passphrases up to 1024 UTF-8 bytes exactly as entered, without trimming or
normalization, and explain the value of a strong long passphrase.

The pilot omits demo credentials, sample-only controls, simulated progress and selectable idle
timeouts. Use actual verification outcomes and follow FR-016 for conflicts even where the
prototype automatically renames files. Locking takes precedence over returning to a prior view.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recover Files on a Replacement Computer (Priority: P1)

As a vault owner whose original computer is lost or unavailable, I want to recover my encrypted
files on another computer using the recovery key I saved during setup so that I can regain access
to all my documents without depending on the original computer or an Awastu service.

**Why this priority**: Recoverability is essential before users can trust the vault with their
files. This is the first product milestone.

**Independent Test**: Create a vault on a Mac, import a representative test folder and transfer
only the encrypted vault to a clean Windows computer. Use the saved recovery key, set a new
local passphrase, restore the entire folder and compare the relative paths and file contents
against an independent inventory. Repeat from Windows to macOS.

**Acceptance Scenarios**:

1. **Given** a complete encrypted vault and its saved recovery key, **When** the owner selects
   Recover vault on a clean computer of the other supported platform and provides the key,
   **Then** the app validates the recovery credentials and vault metadata before allowing the
   owner to establish a new local passphrase and unlock the recovered vault.
2. **Given** the recovered vault, **When** the owner restores the test folder, **Then** every
   relative path and file's content matches the original inventory, including nested folders
   and empty files.
3. **Given** an incorrect recovery key, incompatible vault format or altered vault metadata,
   **When** recovery is attempted, **Then** the app reports the relevant failure, does not enroll
   the replacement computer and leaves stored vault data intact.
4. **Given** missing encrypted file data or online-only items, **When** the owner attempts to
   verify or restore the recovered vault, **Then** affected files are reported as unavailable
   or incomplete and the app does not claim complete recovery.
   After enrollment the owner may choose available files for a test restore to an approved
   destination, including while writes are paused. The app does not import a sample for this test.
   If no files are available, it explains that the test is unavailable and permits the owner to
   continue or return later. Results distinguish verified, unavailable, failed and cancelled items.
5. **Given** a recovered vault and a new local passphrase, **When** the owner locks and unlocks it
   on the replacement computer, **Then** daily access works with the new passphrase, without
   original device state, an Awastu account or internet access.
6. **Given** the original writing device is unavailable, **When** the owner begins recovery,
   **Then** the app explains that the initial release supports only one active writing device
   per vault and guides the owner to keep the replacement as the sole writer.

### User Story 2 - Create a Vault and Confirm the Recovery Key (Priority: P1)

As a new owner, I want to create a vault in my chosen folder, set a local passphrase and confirm
that I have saved my recovery key separately so that I can protect files and prepare for device loss.

**Why this priority**: Every real import needs a recoverable vault and a verified recovery key.

**Independent Test**: Start from a fresh installation on either platform, create a vault and
confirm the saved recovery key. Test an incorrect confirmation and verify that importing remains
blocked until confirmation succeeds.

**Acceptance Scenarios**:

1. **Given** a fresh installation, **When** the owner opens the app, **Then** it provides Create
   vault and Recover vault entry points without requiring registration.
2. **Given** the owner chooses a writable folder and sets a passphrase, **When** setup creates the
   vault, **Then** it presents a unique recovery key and instructions for storing it outside
   the vault folder, and explains the one-active-writing-device restriction.
3. **Given** the recovery key is not yet confirmed, **When** the owner enters an incorrect
   confirmation or attempts to import files, **Then** the app explains the issue and blocks imports.
4. **Given** the owner correctly confirms the saved key, **When** setup finishes, **Then** the
   vault is usable, and the app offers a sample restore before the first real import.
5. **Given** the owner selects a folder containing an existing vault or an inaccessible location,
   **When** setup is attempted, **Then** the app reports the problem and does not overwrite
   existing vault data.
6. **Given** the owner selects a source or destination that may already synchronize plaintext,
   **When** the location is selected, **Then** the app warns the owner before file operations begin.

### User Story 3 - Import, Browse and Rename Files (Priority: P1)

As an unlocked vault owner, I want to import copies of files and folders, browse them and rename
entries inside the vault so that I can manage sensitive documents through a familiar desktop
file manager.

**Why this priority**: These operations provide the daily value of the vault while preserving
the owner's existing files and storage arrangements.

**Independent Test**: Unlock an initialized vault, import a nested folder by selecting or
dragging it into the app, browse its contents, rename an entry and confirm that original files
remain unchanged and the renamed entry can be restored.

**Acceptance Scenarios**:

1. **Given** an unlocked, healthy vault, **When** the owner selects or drags in files and folders,
   **Then** encrypted copies are added with their folder structure preserved, and originals
   remain in their source locations and unchanged.
2. **Given** files are importing, **When** the owner observes or cancels the operation, **Then**
   the app shows progress and a clear outcome, and cancellation preserves previously committed
   vault entries.
3. **Given** a successfully imported folder, **When** the owner browses the vault, **Then**
   the file and folder names and their relationships appear in the unlocked file manager.
4. **Given** an imported entry, **When** the owner renames it to an available valid name,
   **Then** subsequent listing and restoration use the new vault name while the file contents
   and source files remain intact.
5. **Given** an invalid name, a collision with an existing entry, a crash or insufficient disk
   space during import or rename, **When** the operation fails, **Then** the app preserves the
   last committed vault state and reports or safely recovers from the failure without silently
   replacing data.
6. **Given** a source selection that includes a link or unsafe path, **When** the owner attempts
   to import it, **Then** the app rejects the unsafe entry and explains the affected item.

### User Story 4 - Verify and Restore Selected Files (Priority: P1)

As an unlocked vault owner, I want to verify encrypted files and restore selected files to a
location I approve so that I can detect damaged data and retrieve only the files I need.

**Why this priority**: Integrity and safe plaintext restoration are essential to making encryption
usable and trustworthy.

**Independent Test**: Open a vault containing known files, verify it without creating plaintext
copies, restore a selected subset to a new location and compare the restored contents with the
originals. Repeat with damaged, truncated and swapped encrypted data.

**Acceptance Scenarios**:

1. **Given** a healthy vault, **When** the owner requests verification, **Then** the app reports
   successful integrity verification without exporting plaintext.
2. **Given** several vault entries, **When** the owner selects a subset and approves a destination,
   **Then** the app restores only that subset with verified contents and the selected relative
   folder structure.
3. **Given** encrypted data or metadata that has been modified, swapped, truncated or extended,
   **When** verification or restoration is performed, **Then** the app identifies an integrity
   failure and does not publish an unverified or partial plaintext file.
4. **Given** an existing destination file or a filename collision due to case or Unicode,
   **When** restoration encounters the collision, **Then** the owner can skip the entry or choose
   a safe distinct name or destination, and the app does not silently overwrite either file.
5. **Given** a traversal path, symbolic link, Windows junction, reserved name or otherwise unsafe
   destination entry, **When** restoration is attempted, **Then** the app blocks the unsafe output
   and keeps writes inside the authorized destination.
6. **Given** a crash, cancellation or full disk during restore, **When** the operation terminates
   or the app restarts, **Then** incomplete temporary plaintext is cleaned up safely, previously
   verified outputs and existing destination files are preserved, and the result distinguishes
   completed files from failed or cancelled ones.
7. **Given** empty files, nested folders and a 10 GB file, **When** they are imported and restored,
   **Then** their verified contents and compatible relative paths are preserved without requiring
   the entire file to be held in memory.
8. **Given** verification or restoration is in progress, **When** the owner observes or cancels
   the job, **Then** the app reports progress and the final outcome, with verified completed
   outputs and committed vault data preserved.

### User Story 5 - Lock the Vault and Manage Local Security (Priority: P1)

As a vault owner, I want the vault to lock when I leave my computer and to change my daily
passphrase when necessary so that unattended access and credential exposure are limited.

**Why this priority**: A single unlocked session is the sensitive boundary for file access.

**Independent Test**: Unlock a vault, browse files, start an import or restore, trigger each lock
condition and then attempt file access. Test incorrect credentials, change the passphrase and
verify access with the new passphrase and the separately saved recovery key.

**Acceptance Scenarios**:

1. **Given** a locked vault, **When** the owner attempts to browse, import, rename, verify or
   restore files, **Then** the app requires successful authentication and reveals no filenames,
   previous selections or decrypted file details.
2. **Given** a locked vault, **When** an incorrect local passphrase is supplied, **Then** access
   is denied and the stored vault data remains intact.
3. **Given** an unlocked vault, **When** the owner locks it manually, five minutes pass without
   owner interaction, the screen locks or the computer sleeps, **Then** access is blocked, sensitive
   operations are safely cancelled, decrypted display state is cleared and fresh authentication
   is required.
4. **Given** the owner is authenticated and the current passphrase is verified, **When** the
   owner changes it, **Then** the new passphrase grants daily access, the previous passphrase
   is rejected and the saved recovery key can still recover the existing vault.
5. **Given** the owner opens security settings, **When** recovery and locking guidance is viewed,
   **Then** it explains the five-minute inactivity lock, manual and operating-system lock
   behavior, the importance of saving the recovery key separately and the consequences of
   losing access credentials or encrypted data.
6. **Given** the owner has imported recognizable sample files and exercised normal, failed and
   locked sessions, **When** synchronized vault data, persistent local app state, diagnostics and
   locked screens are inspected, **Then** they contain no sample plaintext, original filenames
   or readable secrets.

### User Story 6 - Use Existing Cloud Sync and Understand Vault Health (Priority: P2)

As an owner who already uses OneDrive, Google Drive or Dropbox, I want encrypted files to travel
through my existing synchronized folder and to understand whether those files are available
locally so that I can use the vault without an additional storage subscription.

**Why this priority**: Existing cloud compatibility differentiates the product and must be proven
without making recovery dependent on a provider or network.

**Independent Test**: Place a vault in each supported provider's synchronized folder, import
test data, wait for its normal synchronization, and recover on another computer. Exercise
disconnection, delayed downloads, online-only items and conflicts independently with each provider.

**Acceptance Scenarios**:

1. **Given** the owner chooses a folder managed by an installed cloud-sync client, **When** a file
   is imported, **Then** the synchronized vault contains only encrypted data and essential
   non-sensitive vault information, while the provider's ordinary sync behavior transfers it.
2. **Given** all encrypted data is available locally, **When** the network is disconnected,
   **Then** local unlock, browse, import, rename, verification and restoration remain available.
3. **Given** local encryption is complete but cloud transfer is pending or remote availability
   cannot be determined, **When** the owner views vault health, **Then** local encryption status
   is shown independently of remote availability, with an unknown state where confirmation is
   unavailable.
4. **Given** a missing object, an online-only placeholder or a conflicting vault state,
   **When** the owner opens the vault or attempts an affected operation, **Then** the app displays
   the incomplete or conflicting state and suspends vault writes until it is resolved.
5. **Given** the owner resolves incomplete downloads or conflicting states, **When** the app
   rechecks the vault, **Then** verified local availability is updated and writes can resume only
   after a consistent vault state is established.
6. **Given** the owner opens the dashboard, **When** the app displays local health, storage use
   and activity, **Then** the information is understandable without exposing sensitive paths.
7. **Given** the owner reviews storage and recovery guidance, **When** the limitations are
   explained, **Then** the app identifies the possibility of access on an unlocked computer,
   cloud-visible object counts, approximate sizes and transfer times, plaintext originals and
   restored copies, and the deletion and rollback risks of ordinary synchronization.

### User Story 7 - Navigate an Accessible Desktop Experience (Priority: P2)

As a desktop user, I want consistent, keyboard-accessible setup, recovery, file browsing and
status displays so that I can use the vault comfortably with my preferred theme and input method.

**Why this priority**: A reliable vault is useful only when owners can confidently complete its
main workflows and understand their outcomes.

**Independent Test**: Complete setup, unlock, browse, rename, restore, verification, locking,
settings and recovery on each platform using keyboard navigation and review both themes.

**Acceptance Scenarios**:

1. **Given** the app is installed, **When** the owner navigates through Welcome and Setup, Locked
   Vault, Dashboard, My Vault, Security and Settings, and Recovery, **Then** each screen exposes
   its relevant actions, with context and status appropriate to the session.
2. **Given** either the light or dark theme, **When** the owner encounters success, warning,
   incomplete, conflicting or failed states, **Then** a readable text label communicates the
   state alongside its visual indicator.
3. **Given** a keyboard-only user, **When** the user completes the main workflows and accesses
   progress, cancellation and error controls, **Then** every available action is reachable and
   operable using the keyboard.

4. **Given** an unlocked owner opens a dialog by keyboard, **When** they tab through it and
   dismiss it with Escape, **Then** focus stays visible inside the dialog until dismissal and
   returns to the invoking control or a safe heading. Dismissal never confirms a pending change.
5. **Given** invalid setup input, **When** the owner continues, **Then** the wizard stays on
   the same step, identifies the invalid field, announces the error and focuses that field.
6. **Given** a long filename and an open selection, **When** the window narrows or the theme
   changes, **Then** navigation, file actions and Lock vault remain reachable without horizontal
   page scrolling. The current folder and selection remain unchanged.
7. **Given** a restore dialog is open, **When** the session locks, **Then** the dialog closes,
   no filename or selection remains visible or reachable by keyboard, and focus moves to the
   locked view. Dismissing a dialog cannot reopen the previous session.

### Edge Cases

- Setup is interrupted before recovery-key confirmation. Imports remain blocked until setup
  resumes successfully or the owner creates a new vault without overwriting existing data.
- The owner loses every usable local credential and the recovery key, or loses encrypted objects.
  Recovery guidance explains which data or credentials are required and reports unrecoverable
  or unavailable content accurately.
- An empty file, empty folder, deeply nested folder or 10 GB file is selected. Supported entries
  retain their contents and relative paths, with progress and cancellation available for
  long-running operations.
- A destination platform cannot represent a filename from the original platform, or multiple
  names collide under its case or Unicode rules. Restore reports each affected entry and
  requires a safe explicit resolution.
- The selected source or destination becomes inaccessible, is removed, or changes into an unsafe
  link during an operation. The app stops affected work without writing outside the approved
  location or deleting committed files.
- A source file changes while it is being imported. The operation reports or safely retries the
  unstable file, and published entries must pass integrity verification.
- A crash, cancellation, lock event or disk exhaustion occurs during file processing. On
  reopening, committed vault contents remain accessible and incomplete outputs are identified
  and cleaned up safely.
- Old encrypted data reappears because a provider rolled back or conflicted with a newer
  state. Detected inconsistency blocks writes; the app explains that synchronized storage alone
  offers no guaranteed rollback protection.
- A previously supported vault-format version is opened, or an unsupported version is selected.
  Supported versions remain recoverable; unsupported versions generate a clear error without
  changing stored data.

## Requirements *(mandatory)*

### Functional Requirements

**Creation, access and recovery**

- **FR-001**: The product MUST provide a desktop app with Create vault and Recover vault
  entry points on macOS and Windows, with no Awastu account or hosted service requirement.
- **FR-002**: Owners MUST be able to initialize a new encrypted vault in an approved writable
  folder with a local passphrase, and existing vault data MUST be protected against accidental
  replacement during setup.
- **FR-003**: Each vault MUST have a unique, independently usable recovery key. The owner MUST
  receive instructions to save it separately and verify the saved key before any import is enabled.
- **FR-004**: Setup MUST offer a sample restore before the first real import.
- **FR-005**: The owner MUST be able to recover an existing vault on a clean computer using the
  encrypted folder and saved recovery key alone, validate the credentials and vault metadata,
  and establish a new local passphrase independently of the original device's local state.
- **FR-006**: Incorrect local passphrases and recovery keys MUST be rejected without unlocking,
  enrolling a device or altering stored vault data.
- **FR-007**: The product MUST preserve recovery for every supported vault-format version and
  reject unsupported or unauthentic metadata without altering stored data.
- **FR-008**: Recovery and verification MUST distinguish complete data from missing or corrupted
  data and MUST report unavailable files rather than claiming successful recovery of them.

**Vault file operations**

- **FR-009**: An unlocked owner MUST be able to import files and folders using native file
  selection or drag-and-drop. Imports MUST create encrypted copies, preserve supported folder
  relationships and preserve source files unchanged.
- **FR-010**: The owner MUST be able to browse imported files and folders and rename entries in
  the vault. Renaming MUST preserve file contents without changing original files or silently
  replacing an existing entry.
- **FR-011**: Imports and vault updates MUST become visible as committed data only after the
  affected encrypted contents and metadata are successfully validated. Failure MUST preserve
  the previous committed state.
- **FR-012**: The owner MUST be able to verify vault integrity, including file content and
  metadata authenticity, without exporting plaintext.
- **FR-013**: The unlocked owner MUST be able to restore selected files or folders to an
  explicitly approved destination, preserving compatible relative paths and file contents.
- **FR-014**: Restored files MUST become available as completed plaintext only after their
  complete contents and integrity have been verified. Altered, swapped, truncated or extended
  encrypted data MUST be rejected, including incomplete data for empty files.
- **FR-015**: File processing MUST remain within owner-authorized paths and MUST reject path
  traversal, unsafe links and junctions, including changes to paths during processing.
- **FR-016**: Invalid or conflicting names during import, rename and restore, including
  platform-specific reserved names, case and Unicode collisions, MUST be identified explicitly.
  Existing entries and output files MUST be protected against silent overwrites. Restore MUST
  offer a safe alternative name or destination, or the ability to skip the affected item.
- **FR-017**: Import, verify and restore jobs MUST communicate progress and outcomes and allow
  cancellation while preserving committed data and completed verified outputs.
- **FR-018**: After a crash, cancellation, lock or full disk interrupts import or restore, the
  app MUST preserve previous committed vault contents and completed verified outputs and MUST
  clean up incomplete temporary plaintext in the approved local destination safely, including on
  restart when necessary. If the destination is unavailable, report cleanup pending until the
  original authorized location is accessible and cleanup succeeds. The app MUST warn that a sync
  provider may retain copies or versions of incomplete temporary plaintext independently.
- **FR-019**: Import and restore MUST support empty files, nested folders and individual files
  of at least 10 GB, with bounded memory use independent of total file size.

**Privacy and session security**

- **FR-020**: File operations MUST require an authenticated, unlocked local session, and locked
  screens MUST hide filenames, previous selections and decrypted file details.
- **FR-021**: The product MUST lock manually, after five minutes without owner interaction, on
  screen lock and on system sleep. Locking MUST revoke access, safely cancel sensitive jobs, clear
  decrypted display state and require fresh authentication before further file operations.
- **FR-022**: An authenticated owner MUST be able to change the local passphrase after confirming
  the current passphrase, preserving all existing files and the saved recovery key's ability
  to recover them.
- **FR-023**: Synchronized vault data MUST encrypt file contents and sensitive metadata,
  including names, directory relationships, timestamps, exact logical file sizes, integrity
  fingerprints and file-protection credentials. Only essential information needed to identify
  and open the vault may remain visible.
- **FR-024**: Secrets, plaintext file contents and original filenames MUST be excluded from
  diagnostics, crash reports and persisted local application settings or job records. Decrypted
  display state and credentials MUST be cleared when the vault locks.
- **FR-025**: The product MUST warn owners when an approved source or restore location may
  already synchronize plaintext, and explain confidentiality limits on an unlocked computer
  and visibility of counts, approximate sizes and transfer timing to the storage provider.
- **FR-026**: Recovery guidance MUST explain that access requires a usable credential, recovery
  requires available encrypted data, and ordinary synchronization carries deletion and rollback
  risks.

**Local-first storage and supported cloud folders**

- **FR-027**: The product MUST support one owner and one active writing device per vault for
  this release and communicate the single-writer restriction during setup or replacement-device
  recovery.
- **FR-028**: With all required encrypted data locally available, vault access, file operations,
  verification and replacement-device recovery MUST work offline.
- **FR-029**: The product MUST work with locally available folders synchronized by OneDrive,
  Google Drive and Dropbox through their existing installed clients.
- **FR-030**: Vault status MUST report local encryption separately from remote availability.
  Remote availability MUST be shown as pending, available, unavailable or unknown according
  to evidence, with unknown used when confirmation is unavailable.
- **FR-031**: The product MUST identify missing required encrypted data, online-only placeholders
  and conflicting vault states, report the affected state and block vault writes until verified
  consistency is restored.
- **FR-032**: The dashboard MUST report local vault health, storage use and recent activity
  without displaying sensitive paths.

**User experience and release support**

- **FR-033**: The app MUST provide dedicated welcome/setup, locked vault, dashboard, file
  browsing, security/settings and recovery experiences, supporting the workflows in this
  specification. Each view MUST follow the design alignment table and the guide's visual
  hierarchy, typography, theme colors, artwork and control patterns. The unlocked workspace
  MUST retain Dashboard, My Vault, Security and Lock vault in that order as navigation reflows.
- **FR-034**: The desktop experience MUST support light and dark themes, readable textual
  status indicators and keyboard-operable actions across the user journeys. Focus MUST remain
  visible and follow the active view. Errors and progress MUST be announced to assistive
  technology. Controls MUST remain usable at narrow widths and respect reduced motion.
- **FR-035**: The product MUST provide published vault-format documentation, a threat model,
  recovery instructions and known limitations before pilot release.
- **FR-036**: The pilot MUST be distributed through signed, tested Windows and macOS native
  installers, with the macOS build also notarized.
- **FR-037**: Before handling real client files, independent security review of the
  cryptographic design and implementation MUST be completed, all critical and high-severity
  findings resolved, and affected acceptance tests repeated.

### Key Entities *(include if feature involves data)*

- **Vault**: A portable collection of encrypted entries, its identifying information, supported
  format version, committed state and recovery capability, owned by one person.
- **Vault owner**: The individual authorized to create, unlock, manage and recover a vault.
- **Local credential**: A device-specific passphrase-based means of unlocking a vault during
  daily use. It can change without replacing the recovery key.
- **Recovery key**: The owner's separately saved credential that allows recovery of a portable
  vault on a replacement computer.
- **Vault entry**: A file or folder represented by a stable opaque identity, its encrypted
  content or folder relationships, protected name and metadata, and integrity information.
- **Vault inventory**: The authenticated record of committed entries and their relationships,
  used for listing, integrity verification and recovery.
- **Local session**: The locked or unlocked access state of the vault on the current computer.
- **File operation**: An import, rename, verification or restore request with status, progress,
  relevant authorized locations and a safe completion or failure outcome.
- **Vault health**: Local encryption and integrity status, local data availability, observed
  remote availability and any outstanding conflict.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Recover a representative test folder on a clean computer in both directions
  (macOS to Windows and Windows to macOS), using only the encrypted folder and recovery key,
  without network access. In both directions, 100% of compatible relative paths and file
  contents match an independent inventory using SHA-256 checksums. This is the first milestone.
- **SC-002**: On both platforms, 100% of tested setups with unconfirmed or incorrectly confirmed
  recovery keys block imports; correct confirmation enables imports and offers a sample restore.
  All tested wrong-passphrase and wrong-recovery-key attempts preserve stored vault data and
  deny access.
- **SC-003**: On both platforms, successful test imports and selected restores preserve 100% of
  source files and match expected restored contents. Every tested modified, swapped, truncated
  or extended encrypted file and altered vault inventory is rejected without releasing an
  unverified plaintext file.
- **SC-004**: Across the tested crash, cancellation, full-disk and path-safety scenarios, preserve
  100% of previously committed vault entries and completed verified outputs, with zero
  unauthorized writes or silent overwrites. After interruption recovery and successful cleanup,
  zero incomplete temporary plaintext files remain in each accessible approved local destination.
  Inaccessible destinations remain cleanup-pending until cleanup succeeds. Provider-held copies
  and versions are outside the local cleanup guarantee and are disclosed to the owner.
- **SC-005**: Complete a round trip for empty files, nested folders and a 10 GB file on both
  supported platforms, with matching contents. In matched 1 GB and 10 GB single-file tests,
  the 10 GB peak working memory above idle minus the 1 GB peak working memory above idle
  for each matched import or restore MUST be no more than 64 MiB, confirming bounded memory as file
  size grows.
- **SC-006**: On both platforms, manual lock, five minutes of inactivity, screen lock and sleep
  block further file access and require fresh authentication in every tested scenario,
  including active import and restore. Inspections find zero sample plaintext, original
  filenames or readable secrets in synchronized vault data, diagnostics, persisted local
  app state and locked screens.
- **SC-007**: For each of OneDrive, Google Drive and Dropbox on macOS and Windows, pass the
  complete-data, offline, incomplete-download, delayed-sync and conflict scenarios. All tested
  incomplete and conflicting states are reported accurately and prevent writes until resolution.
- **SC-008**: All seven main user journeys can be completed via keyboard on both platforms, and
  each tested status state has an understandable textual indicator in both light and dark themes.
  For each journey, compare a representative view in both themes on each platform against
  the design guide and record any approved deviations. Across the guide's viewport matrix,
  no required control is clipped or unreachable, no page scrolls horizontally and no focus
  escapes an open dialog. Narrow widths test layout only and add no mobile release target.
- **SC-009**: In a synthetic-data pilot with at least five participants, every participant
  successfully recovers a test folder on a clean computer and verifies all files. Participants
  can identify where to save their recovery key and explain what is needed to recover their vault.
- **SC-010**: Before pilot release, all advertised operating system and provider combinations
  pass acceptance testing, native installers are signed and tested, the macOS build is notarized,
  and all four required documentation deliverables are published.
- **SC-011**: Before real client data is handled, an independent security review is complete,
  zero critical or high-severity findings remain unresolved, and all affected acceptance tests pass.

## Assumptions

- The scope is the single-owner, single-active-writer desktop pilot (Phase 1). The target users
  are individuals and small businesses protecting selected sensitive documents using their
  existing storage subscriptions. The app is released for macOS and Windows, with exact
  supported operating-system versions determined during planning.
- Owners have access to a supported computer, a safe local folder, sufficient device storage
  and a separate secure location for the recovery key. They are responsible for ensuring that
  only one device actively writes a vault, including after replacement-device recovery.
- Inactivity means five minutes without owner interaction with the app. Background file
  processing does not reset the inactivity timer.
- A supported cloud provider is optional for local use. Cloud compatibility depends on the
  owner's installed sync client and the availability of complete local encrypted files; provider
  accounts, synchronization, transfer timing and remote retention remain managed by the provider.
- Recovery fixtures contain compatible filenames and include empty files and nested folders.
  Cross-platform naming incompatibilities are tested separately and require explicit resolution.
- A vault represents intentional copied imports. Watched folders, automatic import of changed
  source files, trusted-device enrollment, revocation and rotation across devices, biometric
  unlock, multi-writer conflict resolution, version history, recoverable trash and protected
  backups belong to Phase 2.
- Secure sharing, encrypted shared folders, recipient verification, invitation expiry, team
  roles and membership management belong to Phase 3. Optional inheritance is a separate future
  evaluation. Document question answering, OCR, semantic indexing, embeddings and other AI
  features are outside the product roadmap.
- Collision resolution defaults to skipping an affected item or choosing a distinct safe name
  or destination; automatic overwrites are excluded. Empty directory structure is preserved
  where supported.
- The bounded-memory comparison in SC-005 uses matched single-file operations on the same
  computer and settings, measuring peak working memory above idle. The 64 MiB maximum growth
  is an initial acceptance target derived from the plan's bounded-memory requirement and will
  be validated during planning and platform benchmarking.
- The pilot uses synthetic data. Handling real client data depends on independent review and
  remediation as required by the plan and constitution. Engineering design, cryptographic
  mechanisms, implementation structure, dependency choices and detailed build verification
  follow the product plan and constitution during the planning phase.
