---
status: Superseded in part by ADR 078
---

# ADR 076: Vault menu sorting

[ADR 078](adr-078-plain-vault-sort-menu.md) removes the current-mode indicator.

## Context

Vaults need an in-view sorting choice. The prior fixed name sort should remain available without replacing discovery order as the default. The Vaults overflow menu should focus on vault actions and sorting.

## Decision

- Add **Sort by Discovery Time**, **Sort by Name**, and **Sort by Path** to the Vaults view menu.
- Default to discovery order, preserving vault discovery/insertion order. Name sort uses vault name, workspace-folder name, oldest creation time, then root URI. Path sort orders by full root path.
- Mark the current mode in the menu and persist it per workspace. Use Discovery Time when no valid workspace choice exists.
- Remove **Settings** from the Vaults view menu. Keep **Stemlink: Settings** in the Command Palette and retain the Settings recovery link.
- Supersede ADR 075 only for its fixed vault-ordering rule. Supersede ADRs 036 and 060 only for Settings placement in the Vaults view menu.

## Consequences

Users can change order without editing settings. Each workspace retains its choice; existing workspaces without a saved choice use discovery order. Settings remain accessible outside the Vaults overflow menu.
