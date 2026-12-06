---
status: Superseded in part by ADRs 076 and 077
---

# ADR 075: Ordered and closable vault rows

[ADR 076](adr-076-vault-menu-sorting.md) replaces the fixed vault ordering with selectable sort modes.
[ADR 077](adr-077-vault-folder-icons.md) replaces the vault-row icons.

## Context

Workspaces can contain several vaults with duplicate names. Users need predictable ordering and a way to narrow the active list without changing workspace folders or vault data. The Vaults view also needs a selected-state icon.

## Decision

- Sort vault rows by vault-root name, workspace-folder name, vault-root creation time (oldest first), then root URI for deterministic ties.
- Use the native `folder` icon for unselected vaults and `folder-active` for the selected vault. Keep native row selection.
- **Close Vault** hides the clicked vault for the current extension session. **Close Other Vaults** keeps the clicked vault and hides the rest. Refresh preserves the closed set; **Open vault** reopens a selected vault. Neither action modifies workspace folders or vault files.
- The Vaults badge counts open vaults, not session-closed vaults.
- Keep each view flat. VS Code's supported TreeView API has no top-level padding control; adding indentation requires a visible parent row.
- Supersede ADR 038's single archive icon and supersede ADR 031 only for active-vault iconography. Supersede ADR 035 only for badge count semantics. Add close actions to the context menu described by ADR 051.

## Consequences

The selected vault remains first-class in native selection while its icon also reflects state. Close actions are reversible within the session and reset on extension restart. Vault order remains deterministic when filesystem creation times are equal or unavailable.
