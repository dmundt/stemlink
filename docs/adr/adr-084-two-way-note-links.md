---
status: Accepted
---

# ADR 084: Two-way inbox and permanent links

## Context

References can show Inbox targets and sources, but the editor previously resolved only permanent targets.

## Decision

Resolve existing `[[stem]]` links within the source vault in the editor, Markdown preview, and References. Both folders contribute backlinks. Prefer Permanent for duplicate stems. Completion labels Inbox targets and omits those shadowed by Permanent. References remains anchored to the active permanent note; audit and Copilot keep their permanent-only scope.

Keep a capture's filename on promotion when it is a valid link target and available in Permanent. Otherwise, generate a fresh filename without shadowing another capture. Do not rewrite bare links on a collision: they already resolve to the existing permanent note. Warn before discarding a capture whose removal would break incoming links.

Show the vault label before the sort mode in the Fleeting, Permanent, and References headers. Put Open vault first in the Vaults toolbar because it also works without a workspace folder.

## Consequences

Promotion preserves links to the capture without editing source notes. Deletion can still break draft references after confirmation. No link syntax or migration is required.
