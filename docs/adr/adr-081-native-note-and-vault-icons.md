---
status: Superseded in part by ADR 082
---

# ADR 081: Native note and vault icons

[ADR 082](adr-082-native-vault-selection-icon.md) removes the selected-vault icon overlay.

## Context

VS Code provides built-in `note` and `briefcase` icons.

## Decision

Use the built-in icons for notes and unselected vaults. Keep the bundled checked briefcase for the selected vault because tree items cannot layer built-in icons. Supersede ADR 080 only for unbadged icons.

## Consequences

Unbadged icons follow the active product icon theme. The selected vault keeps its badge and native row highlighting.
