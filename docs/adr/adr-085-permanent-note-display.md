---
status: Accepted
---

# ADR 085: Permanent note display

## Context

Stable filename stems are useful link addresses but can obscure editable note titles in the tree.

## Decision

Add a workspace-saved Permanent view display choice: filename, title, title with filename date, or title with tags. Filename remains the default. Sorting and tag filtering remain independent. Missing titles use filenames.

Show filename and available title, description, tags, and filename date in a lazily resolved native tooltip. Treat note text as untrusted and limit displayed values. Filename dates represent validated local clock fields, not authoritative creation times. Read only the hovered note when its tooltip is requested.

## Consequences

Filename browsing continues to use the name index without waiting for content indexing. Title and tag modes use the existing content index. Files and link targets remain unchanged; no migration is needed. Capture, reference, and vault tooltips and backlink lists are outside this decision.
