---
status: Superseded in part by ADR 060 and ADR 076
---

# ADR 036: Settings action

[ADR 076](adr-076-vault-menu-sorting.md) removes Settings from the Vaults view menu while retaining its Command Palette action.

## Context

Users need a direct way to find Stemlink settings from its sidebar.

## Decision

Add a gear action to the Vaults view title and a corresponding command palette action. Open the native VS Code Settings editor filtered to the Stemlink extension.

## Consequences

Settings remain managed by VS Code, including their existing scopes and Settings Sync behavior. The action does not require a selected vault or workspace trust.
