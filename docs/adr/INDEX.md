# Architecture decision index

Start here to find decisions relevant to a change. Read the linked ADRs for context, decisions, consequences, and current status; proposed decisions are not implemented requirements.

## Extension and vault

- [072: Layered extension architecture](adr-072-layered-architecture.md) — core, application, platform, and workbench boundaries.
- [001: Minimal extension](adr-001-minimal-extension.md) — scope and design constraints.
- [002: Configurable vault creation](adr-002-vault-creation.md) — folder prompts, settings, and manual.
- [003: Plain Markdown notes](adr-003-note-format.md) — filenames, YAML front matter, and links.
- [004: Single tree view](adr-004-tree-view.md) — superseded tree layout.
- [018: Vault marker discovery](adr-018-vault-marker-discovery.md) — marker format; selection superseded.
- [019: Multiple vaults](adr-019-multiple-vaults.md) — vault selection, counts, and background indexing.
- [020: Open an existing vault](adr-020-open-existing-vault.md) — folder picker, confirmed marker creation, and workspace integration.
- [021: Vault-local .stemlink.json](adr-021-vault-configuration-marker.md) — usage, format, rationale, alternatives, and compatibility.
- [022: AI routing indexes](adr-022-ai-routing-indexes.md) — superseded count-only router design.
- [023: Separate native tree views](adr-023-separated-tree-views.md) — native view separators and section-specific commands.
- [024: Opt-in vault agent instructions](adr-024-vault-agent-instructions.md) — scope-specific `AGENTS.md` files, consent, and preservation.
- [025: Configurable feature settings](adr-025-configurable-feature-settings.md) — resource-scoped router and agent-instruction settings with behavior-preserving defaults.
- [026: Vault template folder](adr-026-vault-template-folder.md) — create editable examples in `templates/` and preserve legacy fleeting-template lookup.
- [027: Templates folder mapping](adr-027-templates-folder-mapping.md) — optional portable template location and version 1 compatibility.
- [029: Default vault layout](adr-029-default-vault-layout.md) — `notes/` containing `templates/`, `inbox/`, and `permanent/`; existing vault compatibility and configurable alternatives.
- [030: Configurable folder settings](adr-030-configurable-folder-settings.md) — all four folder settings, configured creation defaults, and template mapping conflict resolution.
- [031: Native vault selection](adr-031-native-vault-selection.md) — persistent row selection without checkmarks or Selected text; active icon superseded in part by ADR 075.
- [032: Vault UI terminology](adr-032-vault-ui-terminology.md) — consistent Vault and Notes labels without changing command identifiers.
- [033: Configurable count display](adr-033-configurable-count-display.md) — optional sidebar counts, shown by default.
- [035: Vault count badge](adr-035-vault-count-badge.md) — native Activity Bar badge; count semantics superseded in part by ADR 075.
- [036: Settings action](adr-036-settings-action.md) — open extension settings; Vaults overflow placement superseded by ADR 076.
- [037: File-description routers](adr-037-file-description-routers.md) — local filename mappings and generated router refreshes.
- [044: Fleeting router titles](adr-044-fleeting-router-titles.md) — body-derived inbox titles with bounded length.
- [038: Vault row icon](adr-038-vault-row-icon.md) — superseded by ADR 075.
- [075: Ordered and closable vault rows](adr-075-vault-order-and-close-actions.md) — session-only close actions, badge, and flat tree layout; fixed sort and icons superseded by ADRs 076 and 077.
- [076: Vault menu sorting](adr-076-vault-menu-sorting.md) — per-workspace sort modes and removal of Settings from the Vaults overflow menu; indicator superseded by ADR 078.
- [077: Vault folder icons](adr-077-vault-folder-icons.md) — superseded by ADR 080.
- [078: Plain Vaults sort menu](adr-078-plain-vault-sort-menu.md) — show direct sort commands without checkmarks.
- [079: View sort modes](adr-079-view-sort-modes.md) — header sort indicators and independent Fleeting and Permanent sort choices.
- [080: Vault and note icons](adr-080-vault-and-note-icons.md) — superseded by ADRs 081 and 082.
- [081: Native note and vault icons](adr-081-native-note-and-vault-icons.md) — built-in VS Code icons; selected-vault overlay superseded by ADR 082.
- [082: Native vault selection icon](adr-082-native-vault-selection-icon.md) — use the same built-in briefcase on every vault row.
- [083: Vault folder labels and reference groups](adr-083-vault-labels-and-reference-groups.md) — short parent labels and a shared sort across References groups; editor link scope superseded by ADR 084.
- [084: Two-way inbox and permanent links](adr-084-two-way-note-links.md) — shared editor lookup and stable capture stems on promotion.
- [085: Permanent note display](adr-085-permanent-note-display.md) — workspace display modes and lazy metadata tooltips.
- [040: Configured view headings](adr-040-configured-view-headings.md) — selected-vault folder names for capture and note views.
- [041: Grouped vault folder settings](adr-041-grouped-vault-folder-settings.md) — root, inbox, notes, and templates settings category.
- [045: AI Context settings](adr-045-ai-context-settings.md) — separate display preferences from local AI context controls.
- [042: Compact Vaults view](adr-042-compact-vaults-view.md) — superseded initial allocation; native overflow scrolling.
- [053: Native Vaults sizing](adr-053-native-vaults-sizing.md) — smaller initial relative allocation, manual resizing, and supported API limits.

## Creating and processing notes

- [005: Add Note](adr-005-add-note.md) — permanent-note creation.
- [006: Promote Capture](adr-006-promote-capture.md) — moving captures into permanent notes.
- [028: Inline YAML tags](adr-028-inline-yaml-tags.md) — single-line tag lists for generated metadata and vault authoring.
- [015: Note templates](adr-015-note-templates.md) — bundled examples and audit exclusion.
- [016: Fleeting note command](adr-016-fleeting-note-command.md) — creating captures from the vault template.
- [047: Capture headlines](adr-047-capture-headlines.md) — default-on headline prompt, short filename slug, and preserved template body.
- [048: Capture context actions](adr-048-capture-context-actions.md) — text-only item actions for metadata, promotion, and confirmed discard.
- [049: Permanent-note context actions](adr-049-permanent-note-context-actions.md) — metadata editing and confirmed deletion with broken-link warning.
- [050: Drag promotion and confirmation](adr-050-drag-promotion-confirmation.md) — sequential source-vault promotion and default-on confirmation.
- [051: Vault context actions](adr-051-vault-context-actions.md) — explicit-vault note creation and reference validation from vault rows.
- [052: Notes tag filter](adr-052-notes-tag-filter.md) — native multi-select filtering, matching counts, and per-vault session state.

## Links and references

- [007: Clickable document links](adr-007-document-links.md) — navigating wiki links.
- [008: Go to Definition](adr-008-definition.md) — resolving references.
- [009: Backlinks](adr-009-backlinks.md) — incoming references.
- [010: Link completion](adr-010-completion.md) — completing filename stems.
- [011: Manual reference audit](adr-011-manual-audit.md) — checking notes and links.
- [012: Rename protection](adr-012-rename-protection.md) — warnings and rename limitations.
- [039: Expanded reference groups](adr-039-expanded-reference-groups.md) — default expansion of Inbound and Outbound.
- [043: Underscore file exclusion](adr-043-underscore-file-exclusion.md) — hide supporting files from note views and indexes; reject wiki-link targets.
- [046: Markdown preview wiki links](adr-046-markdown-preview-links.md) — render existing targets as preview links without changing source.

## Performance and indexing

- [013: Performance at 10,000 notes](adr-013-performance.md) — benchmark and capacity decisions.
- [014: Initial lazy indexing](adr-014-initial-lazy-indexing.md) — superseded background indexing proposal.

## Distribution

- [074: Read-only Copilot link lookup](adr-074-copilot-link-lookup.md) — one native language model tool and VS Code 1.95 minimum.

- [073: Bundle extension entry point](adr-073-extension-bundling.md) — esbuild output for packaging, with TypeScript compilation retained for tests.
- [017: Build and publication](adr-017-build-and-publication.md) — historical delivery policy, superseded by ADR 070.
- [034: Quality and publication alignment](adr-034-quality-and-publication-alignment.md) — historical quality and release ordering, superseded by ADR 070.
- [070: Repository delivery](adr-070-repository-delivery.md) — lean GitHub Flow, manual compatibility checks, and explicit numeric release channels; coverage floors superseded by ADR 071.
- [071: Shared coverage gates](adr-071-shared-coverage-gates.md) — common line, branch, and function floors with runner-specific scopes.

## UI consistency and feedback

- [069: Note action parity](adr-069-note-action-parity.md) — capture-only deletion, both vault creation actions, native menu separators, and serialized cross-view drag transport.
- [062: Deleted open notes](adr-062-deleted-open-notes.md) — exclude deleted cached documents from indexes without discarding editor buffers.
- [063: Capture template recovery](adr-063-capture-template-recovery.md) — explicit one-time bundled fallback without installing files.
- [064: Vault scope feedback](adr-064-vault-scope-feedback.md) — selected-vault descriptions and hidden-note creation feedback.
- [065: Configuration recovery](adr-065-configuration-recovery.md) — typed repair actions, failure welcome, and preference isolation.
- [066: Portable inline creation](adr-066-portable-inline-vault-creation.md) — early folder collision checks and creation-only reserved-name rejection.
- [067: Reference occurrence navigation](adr-067-reference-occurrence-navigation.md) — source line excerpts and actionable missing links.
- [068: Tag feedback locations](adr-068-tag-feedback-locations.md) — precise source ranges and empty picker guidance.

- [054: Restricted workspace onboarding](adr-054-restricted-workspace-onboarding.md) — limited Restricted Mode support, command prerequisites, and native welcome content.
- [055: Tree recovery states](adr-055-tree-recovery-states.md) — reliable refresh, distinct empty/error feedback, and explicit reference scope.
- [056: Metadata editor state](adr-056-metadata-editor-state.md) — preserve dirty documents and identify prompt targets.
- [057: Validation feedback](adr-057-validation-feedback.md) — preserve failed-run results and identify validation scope with native Problems navigation.
- [058: Capture batch feedback](adr-058-capture-batch-feedback.md) — selection parity, native progress, and explicit partial promotion outcomes.
- [059: Tag problem feedback](adr-059-tag-problem-feedback.md) — bounded notifications and independent file-level Problems for invalid metadata.
- [060: Consistent action surfaces](adr-060-consistent-action-surfaces.md) — canonical labels, Settings overflow, and complete Capture defaults.
- [061: Agent offer session Skip](adr-061-agent-offer-session-skip.md) — per-vault session suppression of explicitly skipped optional instructions.

## Maintenance rules

- Add an ADR for each feature decision, using the next available `adr-NNN-short-name.md` filename.
- Start each ADR with YAML front matter containing `status`; include context, decision, and consequences.
- Link each ADR here under the relevant topic. Update this index when adding, renaming, or superseding an ADR.
- Keep each ADR's status authoritative; update it when its decision changes. Link superseding decisions from the older ADR.
