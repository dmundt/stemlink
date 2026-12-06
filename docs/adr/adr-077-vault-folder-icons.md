---
status: Superseded by ADR 080
---

# ADR 077: Vault folder icons

[ADR 080](adr-080-vault-and-note-icons.md) replaces the folder icons.

## Context

Vault rows need a distinct open-folder silhouette for the selected vault.

## Decision

Use the Octicons `file-directory-open-fill` and `file-directory` for selected and unselected vault rows, respectively. Bundle light and dark SVG variants with their license. Keep native row highlighting and supersede ADR 075 only for vault-row icons.

## Consequences

Vault icons distinguish selection without changing row text, ordering, or sort controls.
