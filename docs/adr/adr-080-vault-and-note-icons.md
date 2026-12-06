---
status: Superseded by ADRs 081 and 082
---

# ADR 080: Vault and note icons

[ADR 081](adr-081-native-note-and-vault-icons.md) switches the unbadged icons to VS Code's built-in icons.
[ADR 082](adr-082-native-vault-selection-icon.md) removes the selected-vault badge.

## Context

Vaults represent collections, and note rows need a consistent icon independent of the file icon theme.

## Decision

Use the Octicons `briefcase` for vaults and `note` for note rows. Overlay a checkmark badge on the selected vault's icon and retain native selection highlighting. Keep warnings for missing references. Supersede ADR 077.

## Consequences

Stemlink rows use bundled light and dark icons. Explorer icons and row labels do not change.
