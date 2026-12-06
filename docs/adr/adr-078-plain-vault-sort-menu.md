---
status: Accepted
---

# ADR 078: Plain Vaults sort menu

## Context

VS Code does not expose a native checked state for extension-contributed overflow commands.

## Decision

Keep all three sort commands in the Vaults overflow menu with plain labels, following the GitHub Pull Requests notification sort menu. Supersede ADR 076 only for the current-mode indicator.

## Consequences

The menu does not indicate the active sort. Discovery Time remains the default, and the workspace retains its chosen mode.
