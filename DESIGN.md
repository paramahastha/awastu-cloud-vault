# Awastu Cloud Vault design guide

Use this guide for every user-facing specification, implementation plan and review on macOS and Windows. Keep the file manager familiar, make the local state visible and explain what happens to the owner's files before they act.

## Sources and boundaries

- The [constitution](.specify/memory/constitution.md), [current vault plan](docs/AWASTU_CLOUD_VAULT_PLAN.md) and approved feature requirements govern safety, scope and outcomes. The plan inside the export is a snapshot.
- The [OpenDesign prototype](opendesign-references/index.html) defines appearance and interaction. Open it locally with synthetic data. The [manifest](opendesign-references/DESIGN-MANIFEST.json) lists one entry point. Follow the scripts below to reach each view. Use the [handoff](opendesign-references/DESIGN-HANDOFF.md) for comparison guidance.
- Preserve the layout, labels and feedback. Remove prototype notices, simulated controls, example credentials and hardcoded results. Real operations, session lifetime and secret handling belong to the approved application architecture. Never copy the demo key generator, in-memory credential storage, timer-based progress or example passphrase rules.
- For a new surface, reuse the nearest pattern below and record the extension in its spec. Document intentional visual deviations and their reason. Update this guide when a shared pattern changes.

## Visual system

Read the final product overrides in [index.html](opendesign-references/index.html) together with [vault.css](opendesign-references/vault.css). The initial blue and SF Pro defaults are superseded. Use semantic roles so themes change together.

| Role | Light | Dark |
| --- | --- | --- |
| Canvas and field fill `--surface` | #F8F9F5 | #0D2325 |
| Panel, box and outlined action `--bg` | #FFFFFF | #173335 |
| Main text `--fg` | #103B3D | #EDF9F6 |
| Supporting text `--muted` | #596D6B | #ADBFBA |
| Dividers and outlines `--border` | #DCE4DF | #375354 |
| Primary action and active navigation `--accent` | #103B3D | #83DEC0 |
| Text on accent `--accent-on` | #FFFFFF | #103B3D |
| Guidance and mint icon tile `--soft` | #DEF6ED | #235549 |
| Caution and recovery key background `--warm` | #FFF2D8 | #53432B |
| Inline error `--danger` | #DC2626 | #FF968E |

Keep the shield A and mint folder with gold padlock SVGs from the entry point. Reserve the illustration for Welcome. Mint #83DEC0 and gold #F2C477 are brand colors. Use text and icons to distinguish states. Bundle [Inter](opendesign-references/inter.woff2) and [Lucide](opendesign-references/icons.js) locally with their [font](opendesign-references/Inter-LICENSE.txt) and [icon](opendesign-references/Lucide-LICENSE.txt) licenses. Default icons are 20px, welcome tile icons 26px.

| Inter style | Size / weight | Line height and tracking |
| --- | --- | --- |
| Welcome title | clamp(30px, 4vw, 46px) / 670 | 1.12, −0.055em |
| Brand | 22px / 700 | 1.5, −0.055em |
| Screen title / section heading | 28px / 20px, both 650 | 1.2, −0.04em |
| Dashboard value | 32px / 620 | 1.5, −0.05em |
| Body and fields | 16px / regular | 1.5, −0.02em |
| Buttons / labels / small text | 14px / 550, 560, 420 respectively | Small text uses −0.01em |

### Layout and controls

- Header spans the window with 24px by 3.2vw padding. Keep the 35×39px shield and Awastu wordmark left, theme toggle and Help right.
- Center Welcome at min(92%, 510px). Size the illustration to min(100%, 49vh, 436px). Place the title and “Your files. Your keys. Your privacy.” above two full-width, left-aligned choices with 54px icon tiles, 18px corners, supporting text and trailing arrows.
- Center wizard panels and dialogs at min(92%, 520px) with clamp(20px, 3vw, 36px) padding, 18px stack gaps, 1px borders, 20px corners and shadow `0 12px 32px rgba(0,0,0,.08)`. Limit dialogs to 92dvh with scrolling and backdrop #041F2177. Put Back opposite the step count in wizards, Close opposite the title in dialogs.
- Unlocked workspace uses min(1200px, 94%) width, 24px top and 64px bottom margins, 210px left navigation and a flexible main column separated by 4vw. Keep Dashboard, My Vault, Security and Lock vault in order. Align the main action with the page title. Use flat bordered boxes with 20px corners and 22px padding. Paired boxes have equal widths and a 16px gap. Separate 14px rows with fine rules and 14px vertical padding.
- Buttons use 10px by 14px padding, 10px icon gap and 12px corners. Fill the main action, outline secondary actions and keep breadcrumbs quiet. Hover uses soft fill or a translucent accent ring on primary actions. Disabled buttons use 52% opacity and cannot activate. Transition backgrounds over 150ms and shadows over 220ms. Disable transitions for reduced motion.
- Put visible labels 6px above full-width fields with 12px padding and 10px corners. Notes use 16px padding and 12px corners. Use wrapping, selectable monospace 18px/1.6 at weight 600 for the recovery key during authorized display.

## Screen and interaction reference

### Setup and lock · [app.js](opendesign-references/app.js)

Offer **Create vault** and **Recover vault** on Welcome. For an existing local vault, offer unlock. Creation has four steps — name and folder, local passphrase and confirmation, save the recovery key offline, then re-enter it. Explain the consequence of losing access. Require confirmation before imports and offer a sample restore.

On lock, dismiss dialogs, clear sensitive content and selections, and show only safe navigation, passphrase unlock and recovery. Require fresh authentication. Apply the constitution's lock triggers even during active work.

### Workspace · [files.js](opendesign-references/files.js)

- **Dashboard** shows local folder availability above Local protection and Vault storage, then recovery practice and recent activity. Label storage as content size before encryption. Keep paths out of activity summaries.
- **My Vault** retains the same availability banner above breadcrumbs, folder search, selectable file rows and drop area. Support keyboard import alongside drag and drop. Review copies before import. Show verification, rename and restore actions in context. Warn before writing plaintext to a synced destination and resolve collisions without silent overwrites.
- **Sync details** distinguishes available locally, offline, online-only files and conflicting manifests. Keep usable local files accessible offline. For incomplete or conflicting data, show “Writes paused”, disable affected writes and explain how to resume. Local success alone cannot confirm remote upload.
- **Security & settings** groups local access, recovery and appearance. Keep the header theme switch and Appearance synchronized. Show the required five-minute inactivity lock. Omit the demo timeout choices while that rule applies.

### Recovery · [recovery.js](opendesign-references/recovery.js)

Show the original and replacement platforms with a directional arrow. Guide the owner through locating the encrypted folder, authenticating the recovery key and metadata, then setting a new local passphrase. Invalid credentials or metadata block enrollment. If authenticated metadata identifies missing files, allow recovery of available files, report the incomplete state and pause writes until consistency is restored. After enrollment, offer a test restore of files the owner chooses from the recovered vault, without importing anything. If no files are available, explain why the test is unavailable and allow the owner to continue or return later. Report verified outputs and failures separately from enrollment, without claiming all files recovered.

## Interaction and review checklist

- Use semantic headings, labeled controls and accessible names for icon buttons. Move focus to the new screen heading or first dialog field. Keep Tab within open dialogs, Enter for the intended form action and Escape for safe dismissal. Restore focus to the trigger when still available. Use a 3px #429C84 focus outline with 3px offset.
- Announce inline errors, focus the invalid field and explain the next action. For long operations show labeled progress, cancellation when safe and a clear final outcome. Test interruption by locking. Never display simulated percentages.
- At widths up to 800px stack the workspace and paired boxes, wrap navigation horizontally, hide secondary navigation captions and row symbols, use 16px box padding and 44px minimum button height. At 550px and below compact the header and choices, use 44px choice tiles and 85% artwork width. At 500px and below use two navigation columns and compact the recovery diagram.
- Compare matching states in both themes with synthetic data on both desktop platforms. Check long filenames, keyboard order, focus, error visibility and scrolling around each threshold. The handoff matrix is 360×800, 390×844, 430×932, 600×960, 820×1180, 1024×768, 1366×768, 1440×900 and 1920×1080. Use narrow sizes as layout tests without adding mobile product scope.

## Writing the next spec

Name the entry point, closest reference view, visible change and safe exit. Describe the relevant empty, busy, success, failure, blocked, cancelled and locked states. Write observable acceptance scenarios for keyboard use, both themes and narrow windows. Keep CSS values in this guide. Carry the comparisons into implementation and test tasks.

For example, a sync conflict extends **My Vault → Sync details**. Given conflicting manifests, when the owner opens My Vault, then “Writes paused” and a reason appear in both themes, Import files is unavailable, and the owner can reach Sync details by keyboard. After locking, no filename or dialog remains visible.
