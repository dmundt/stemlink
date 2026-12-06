---
status: Accepted
---

# ADR 079: View sort modes

## Context

Plain overflow commands do not show which sort is active.

## Decision

Show the active sort in the native Vaults, Fleeting, and Permanent view descriptions without replacing the vault name or tag filter. Leave menu labels plain. Fleeting and Permanent each persist their own workspace choice: filename (default), title, newest filename timestamp, or oldest filename timestamp.

Title sort uses YAML titles, falling back to the capture headline or filename. Date sorts put untimestamped filenames last. Equal sort keys use filename order.

## Consequences

Existing order remains the default. Date sorting requires no content reads. Title sorting reads capture content on demand and uses the existing Permanent note index.
