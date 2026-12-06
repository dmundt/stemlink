---
status: Superseded in part by ADR 084
---

# ADR 083: Vault folder labels and reference groups

## Context

Vaults often share the same root name, and full workspace paths crowd view headers. References need a common sort across folders.

## Decision

Use the vault root's parent name in the row description and section headers. Extend the label with ancestors only when needed to distinguish matching vault names. Preserve full paths in vault row tooltips.

Group Inbound and Outbound by the configured inbox and permanent folders. Scope the References view to the active permanent note in the selected vault. Permanent targets take precedence when both folders contain a matching stem. Preserve missing-link navigation and occurrence counts. Save one sort per workspace for the entire References tree.

## Consequences

The References view includes inbox links. [ADR 084](adr-084-two-way-note-links.md) extends editor navigation to match, without changing audit or Copilot lookup scope. Empty editor context shows “Select a permanent note”.
