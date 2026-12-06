# Commands and internal interfaces

The [manifest](../package.json) contributes these user-facing commands:

| Command ID                 | Action                                                                  |
| -------------------------- | ----------------------------------------------------------------------- |
| `stemlink.openVault`       | Select an existing vault; offer marker creation for an unmarked folder. |
| `stemlink.createVault`     | Create or reuse configured vault folders and files.                     |
| `stemlink.addFleetingNote` | Create a capture from the fleeting template.                            |
| `stemlink.addNote`         | Create a permanent note from entered title and tags.                    |
| `stemlink.promote`         | Create a note from a selected inbox capture.                            |
| `stemlink.checkReferences` | Refresh the selected vault and report findings in Problems.             |
| `stemlink.refresh`         | Refresh the selected vault index, tree, and enabled generated routers.  |

`stemlink.selectVault`, `stemlink.closeVault`, `stemlink.closeOtherVaults`, and `stemlink.openAt` are internal tree commands. The Vaults view menu also offers **Sort by Discovery Time** (default), **Sort by Name**, and **Sort by Path**; selection persists per workspace. Close actions hide targeted vaults for the current extension session without changing workspace folders or files; **Open vault** can reopen them. Command failures are reported through native error notifications. Cancellation of a prompt stops its operation.

## Language providers

- Document links and definitions resolve valid wiki-link stems to indexed note filenames.
- References return incoming occurrences from the in-memory index. Completion suggests note stems while avoiding duplicate closing brackets.
- The manual audit reports invalid filenames, metadata, malformed or missing links, and notes without incoming or outgoing references. Underscore-prefixed files are excluded.

## Language Model Tool

`stemlink_getNoteLinks` (`#stemlinkNoteLinks`) accepts an exact timestamped `stem` and an optional `vault` ID. Requires Workspace Trust and uses VS Code's tool confirmation. With multiple discovered vaults, omission returns `choose_vault` with session-local IDs, one-based workspace folder numbers, and workspace-relative vault roots. Retry with a returned ID; stale IDs never fall back to another vault.

`match` returns up to 20 inbound and 20 outbound occurrences, with separate truncation flags, vault-relative file paths, and one-based lines and columns. Outbound entries include the target stem and whether it resolves in the same vault. Links come from the live index and may include unsaved edits. Results exclude note prose and absolute paths. Missing or changed scope and missing notes return `vault_not_found`, `vault_changed`, or `note_not_found`. The tool makes no edits, direct model calls, or MCP requests.

## Internal contracts

- `Vault.ensureNames()` loads filename targets; `Vault.ensure()` and `Vault.refresh()` load note content and backlinks. `Vault.references()` reads the in-memory index.
- `linksIn`, `makeNote`, `promoteNote`, and `auditNotes` in [documents.ts](../src/core/documents.ts) do not depend on VS Code.
- `VaultTree` supplies a shared tree model; `VaultTreeSection` adapts it to separate native views. `stemlink.showCounts` changes labels, not index or reference results.
- See the [README settings table](../README.md#extension-settings) for the public setting names, defaults, and resource scope.
- VS Code Settings Sync handles eligible user-level configuration. Do not copy settings into extension global state: `setKeysForSync` is for extension state, not contributed settings. Workspace overrides and vault files are outside native settings sync.
