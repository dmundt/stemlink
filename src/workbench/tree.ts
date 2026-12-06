import * as vscode from 'vscode';
import {
  filenameDate,
  filenamePattern,
  fleetingTitle,
  frontMatter,
  isExcludedNoteFile,
  linksIn,
  normalizeTags,
  noteDescription,
  noteTags,
  noteTitle,
} from '../core/documents';
import {
  NoteTarget,
  Vault,
  VaultNote,
  directChild,
  reportError,
  textPosition,
} from '../platform/vault';

export type VaultSection = 'Vaults' | 'Fleeting' | 'Notes' | 'References';
export type VaultSortMode = 'discovery' | 'name' | 'path';
export type NoteSection = 'Fleeting' | 'Notes' | 'References';
export const noteSortLabels = {
  filename: 'Filename',
  title: 'Title',
  newest: 'Newest First',
  oldest: 'Oldest First',
} as const;
export type NoteSortMode = keyof typeof noteSortLabels;
export const noteDisplayLabels = {
  filename: 'Filename',
  title: 'Title',
  date: 'Title + date',
  tags: 'Title + tags',
} as const;
export type NoteDisplayMode = keyof typeof noteDisplayLabels;
type ReferenceDirection = 'Inbound' | 'Outbound';
type ReferenceFolder = 'inbox' | 'notes';
type Section = VaultSection | ReferenceDirection;
interface TagSummary {
  notes: { note: VaultNote; tags: readonly string[] }[];
  counts: Map<string, number>;
}
interface TagState {
  selected: readonly string[];
  path: string;
  summary?: TagSummary;
  problems?: ReadonlySet<string>;
  diagnosticUris?: readonly vscode.Uri[];
}
export class Item extends vscode.TreeItem {
  constructor(
    label: string,
    readonly kind: Section | 'vault' | 'note' | 'capture' | 'reference',
    readonly uri?: vscode.Uri,
    readonly offset?: number,
    readonly vault?: Vault,
    readonly referenceFolder?: ReferenceFolder,
  ) {
    super(
      label,
      kind === 'Inbound' || kind === 'Outbound'
        ? vscode.TreeItemCollapsibleState.Expanded
        : kind === 'Vaults' || kind === 'Fleeting' || kind === 'Notes' || kind === 'References'
          ? vscode.TreeItemCollapsibleState.Collapsed
          : vscode.TreeItemCollapsibleState.None,
    );
    if (
      kind === 'Vaults' ||
      kind === 'Fleeting' ||
      kind === 'Notes' ||
      kind === 'References' ||
      kind === 'Inbound' ||
      kind === 'Outbound'
    )
      this.id = `stemlink.${kind}`;
    if (referenceFolder) {
      this.id = `stemlink.${kind}.${referenceFolder}`;
      this.iconPath = new vscode.ThemeIcon('folder');
    }
    if (kind === 'Fleeting') {
      this.tooltip = 'Unprocessed captures.';
      this.contextValue = 'stemlink.inbox';
    }
    if (kind === 'Notes') this.tooltip = 'Permanent notes.';
    if (kind === 'Inbound') this.tooltip = 'References to the active note.';
    if (kind === 'Outbound') this.tooltip = 'References from the active note.';
    if (kind === 'capture') this.contextValue = 'stemlink.capture';
    if (kind === 'note') {
      this.contextValue = 'stemlink.note';
      if (uri) this.id = `stemlink.note:${uri.toString()}`;
    }
    if (kind === 'vault' && vault) {
      this.contextValue = 'stemlink.vault';
      this.id = `stemlink.vault:${vault.paths.root.toString()}`;
      this.command = {
        command: 'stemlink.selectVault',
        title: 'Select vault',
        arguments: [vault.paths.root],
      };
    } else if (uri) {
      this.resourceUri = uri;
      this.command = { command: 'stemlink.openAt', title: 'Open', arguments: [uri, offset] };
    }
  }
}

export class VaultTree implements vscode.TreeDataProvider<Item>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<Item | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;
  private readonly vaultsEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeVaults = this.vaultsEmitter.event;
  private readonly inboxTargetsEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeInboxTargets = this.inboxTargetsEmitter.event;
  private readonly subscriptions: vscode.Disposable[];
  private readonly vaultSubscriptions = new Map<Vault, vscode.Disposable>();
  private readonly vaultItems = new Map<Vault, Item>();
  private readonly captureCounts = new Map<
    Vault,
    { path: string; count?: number; failed?: boolean }
  >();
  private readonly pendingNames = new Set<Vault>();
  private readonly failedNames = new Set<Vault>();
  private readonly failures = new Map<Vault, Partial<Record<VaultSection, string>>>();
  private readonly namePaths = new Map<Vault, string>();
  private readonly tagStates = new Map<Vault, TagState>();
  private readonly creationTimes = new WeakMap<Vault, { root: string; value: Promise<number> }>();
  private sortMode: VaultSortMode = 'discovery';
  private displayMode: NoteDisplayMode = 'filename';
  private readonly noteSortModes: Record<NoteSection, NoteSortMode> = {
    Fleeting: 'filename',
    Notes: 'filename',
    References: 'filename',
  };
  private readonly inboxReferenceCache = new WeakMap<
    Vault,
    { path: string; notes: Promise<Map<string, VaultNote>> }
  >();
  private readonly inboxTargetCache = new WeakMap<
    Vault,
    { path: string; pending?: Promise<Map<string, NoteTarget>>; targets?: Map<string, NoteTarget> }
  >();
  private readonly captureTitles = new Map<string, Promise<string>>();
  private readonly noteTitles = new WeakMap<VaultNote, string>();
  private readonly parsedTags = new WeakMap<VaultNote, ReturnType<typeof noteTags>>();
  private readonly pendingTagCounts = new Set<Vault>();
  private disposed = false;
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private previousVaults: readonly Vault[] = [];
  private previousActiveVault: Vault | undefined;
  private readonly vaultIcon = new vscode.ThemeIcon('briefcase');
  private readonly noteIcon = new vscode.ThemeIcon('note');
  private readonly noteDateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });

  constructor(
    private readonly activeVault: () => Vault | undefined,
    private readonly vaults: () => readonly Vault[],
    private readonly tagDiagnostics?: vscode.DiagnosticCollection,
  ) {
    const watcher = vscode.workspace.createFileSystemWatcher('**/*.md');
    this.subscriptions = [
      watcher,
      watcher.onDidCreate((uri) => this.filesChanged(uri)),
      watcher.onDidDelete((uri) => this.filesChanged(uri)),
      vscode.workspace.onDidCreateFiles(({ files }) =>
        files.forEach((uri) => this.filesChanged(uri)),
      ),
      vscode.workspace.onDidDeleteFiles(({ files }) =>
        files.forEach((uri) => this.filesChanged(uri)),
      ),
      vscode.workspace.onDidRenameFiles(({ files }) =>
        files.forEach(({ oldUri, newUri }) => {
          this.filesChanged(oldUri);
          this.filesChanged(newUri);
        }),
      ),
      watcher.onDidChange((uri) => {
        if (this.captureTitles.delete(uri.toString())) this.refresh();
        if (this.invalidateInboxReferences(uri)) this.refresh();
      }),
      vscode.window.onDidChangeActiveTextEditor(() => this.refresh()),
      vscode.workspace.onDidChangeTextDocument(({ document }) => {
        this.invalidateInboxReferences(document.uri);
        this.refresh();
      }),
      vscode.workspace.onDidCloseTextDocument((document) => {
        if (this.invalidateInboxReferences(document.uri)) this.refresh();
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('stemlink.showCounts')) this.refresh();
      }),
    ];
    this.syncVaults();
  }

  syncVaults(): void {
    const vaults = this.vaults();
    const active = this.activeVault();
    const changed =
      active !== this.previousActiveVault ||
      vaults.length !== this.previousVaults.length ||
      vaults.some((vault, index) => vault !== this.previousVaults[index]);
    this.previousVaults = [...vaults];
    this.previousActiveVault = active;
    const current = new Set(vaults);
    for (const [vault, subscription] of this.vaultSubscriptions) {
      if (!current.has(vault)) {
        subscription.dispose();
        this.vaultSubscriptions.delete(vault);
        this.vaultItems.delete(vault);
        this.captureCounts.delete(vault);
        this.failedNames.delete(vault);
        this.failures.delete(vault);
        this.namePaths.delete(vault);
        const state = this.tagStates.get(vault);
        if (state) this.clearTagDiagnostics(state);
        this.tagStates.delete(vault);
      }
    }

    for (const vault of current) {
      if (!this.vaultSubscriptions.has(vault))
        this.vaultSubscriptions.set(
          vault,
          vault.changed.event(() => {
            this.failures.delete(vault);
            const state = this.tagStates.get(vault);
            if (state) {
              state.summary = undefined;
              if (state.path !== vault.paths.notes.toString()) this.clearTagDiagnostics(state);
            }
            this.refresh();
          }),
        );
    }
    if (changed) this.vaultsEmitter.fire();
    this.refresh();
  }

  private filesChanged(uri: vscode.Uri): void {
    this.captureTitles.delete(uri.toString());
    this.invalidateInboxReferences(uri);
    for (const vault of this.vaults()) {
      if (directChild(uri, vault.paths.inbox)) {
        this.captureCounts.delete(vault);
        if (this.inboxTargetCache.delete(vault)) this.inboxTargetsEmitter.fire();
      }
    }

    this.refresh();
  }

  private invalidateInboxReferences(uri: vscode.Uri): boolean {
    let invalidated = false;
    for (const vault of this.vaults()) {
      if (directChild(uri, vault.paths.inbox) && this.inboxReferenceCache.delete(vault))
        invalidated = true;
    }
    return invalidated;
  }

  private countCaptures(vault: Vault): number | string {
    let state = this.captureCounts.get(vault);
    const path = vault.paths.inbox.toString();
    if (state && state.path !== path) {
      this.captureCounts.delete(vault);
      state = undefined;
    }
    if (!state) {
      state = { path };
      this.captureCounts.set(vault, state);
      const current = state;
      void this.captures(vault.paths.inbox).then(
        (entries) => {
          if (this.captureCounts.get(vault) !== current) return;
          current.count = entries.length;
          this.refresh();
        },
        (error) => {
          if (this.captureCounts.get(vault) !== current) return;
          current.failed = true;
          reportError(error);
          this.refresh();
        },
      );
    }
    return state.count ?? (state.failed ? 'error' : '...');
  }

  private countNotes(vault: Vault): number | string {
    if (this.tagFilter(vault).length) {
      if (vault.indexState === 'ready') return this.filteredNotes(vault).length;
      if (vault.indexState === 'failed') return 'error';
      if (!this.pendingTagCounts.has(vault)) {
        this.pendingTagCounts.add(vault);
        void this.tagChoices(vault).then(
          () => {
            this.pendingTagCounts.delete(vault);
            this.refresh();
          },
          (error: unknown) => {
            this.pendingTagCounts.delete(vault);
            reportError(error);
            this.refresh();
          },
        );
      }
      return '...';
    }
    const path = vault.paths.notes.toString();
    if (this.namePaths.get(vault) !== path) {
      this.namePaths.set(vault, path);
      this.failedNames.delete(vault);
    }
    if (vault.namesReady) {
      this.failedNames.delete(vault);
      return vault.allTargets.length;
    }
    if (!this.pendingNames.has(vault) && !this.failedNames.has(vault)) {
      this.pendingNames.add(vault);
      void vault.ensureNames().then(
        () => {
          this.pendingNames.delete(vault);
          this.refresh();
        },
        (error) => {
          this.pendingNames.delete(vault);
          if (vault.paths.notes.toString() === path) {
            this.failedNames.add(vault);
            reportError(error);
          }
          this.refresh();
        },
      );
    }
    return this.failedNames.has(vault) ? 'error' : '...';
  }

  tagFilter(vault: Vault): readonly string[] {
    return this.tagStates.get(vault)?.selected ?? [];
  }

  setSortMode(mode: VaultSortMode): void {
    if (this.sortMode === mode) return;
    this.sortMode = mode;
    this.vaultsEmitter.fire();
  }

  setNoteSortMode(section: NoteSection, mode: NoteSortMode): void {
    if (this.noteSortModes[section] === mode) return;
    this.noteSortModes[section] = mode;
    this.refresh();
  }

  setNoteDisplayMode(mode: NoteDisplayMode): void {
    if (this.displayMode === mode) return;
    this.displayMode = mode;
    this.refresh();
  }

  noteDisplayMode(): NoteDisplayMode {
    return this.displayMode;
  }

  noteSortMode(section: NoteSection): NoteSortMode {
    return this.noteSortModes[section];
  }

  private sortNotes<T extends { name: string; uri: vscode.Uri }>(
    entries: T[],
    mode: NoteSortMode,
    title?: (entry: T) => string,
  ): T[] {
    return entries.sort((a, b) => {
      if (mode === 'title' && title) {
        const order = title(a).localeCompare(title(b), undefined, { sensitivity: 'base' });
        if (order) return order;
      } else if (mode === 'newest' || mode === 'oldest') {
        const aDate = filenamePattern.test(a.name) ? a.name.slice(0, 12) : '';
        const bDate = filenamePattern.test(b.name) ? b.name.slice(0, 12) : '';
        if (!aDate || !bDate) {
          if (aDate !== bDate) return aDate ? -1 : 1;
        } else if (aDate !== bDate) {
          return mode === 'oldest' ? aDate.localeCompare(bDate) : bDate.localeCompare(aDate);
        }
      }
      return a.name.localeCompare(b.name) || a.uri.toString().localeCompare(b.uri.toString());
    });
  }

  private async captureTitle(name: string, uri: vscode.Uri): Promise<string> {
    const key = uri.toString();
    const title = (text: string) =>
      noteTitle(text) ??
      (frontMatter(text) || !/^(?:\uFEFF)?---[ \t]*\r?\n/.test(text) ? fleetingTitle(text) : name);
    const open = vscode.workspace.textDocuments.find((doc) => doc.uri.toString() === key);
    if (open) return title(open.getText());
    let cached = this.captureTitles.get(key);
    if (!cached) {
      cached = Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
        (bytes) => title(Buffer.from(bytes).toString('utf8')),
        (error: unknown) => {
          if (this.captureTitles.get(key) === cached) this.captureTitles.delete(key);
          if (error instanceof vscode.FileSystemError && error.code === 'FileNotFound') return name;
          throw error;
        },
      );
      this.captureTitles.set(key, cached);
    }
    return cached;
  }

  private indexedTitle(note: VaultNote): string {
    let title = this.noteTitles.get(note);
    if (title === undefined) {
      title = noteTitle(note.text) ?? note.name;
      this.noteTitles.set(note, title);
    }
    return title;
  }

  private formattedFilenameDate(name: string): string | undefined {
    const date = filenameDate(name);
    return date ? this.noteDateFormat.format(date) : undefined;
  }

  private noteItem(note: VaultNote, mode: NoteDisplayMode, vault: Vault): Item {
    const title = mode === 'filename' ? note.name : this.indexedTitle(note).replace(/\s+/g, ' ');
    const item = new Item(title, 'note', note.uri, undefined, vault);
    if (mode === 'date') {
      const date = this.formattedFilenameDate(note.name);
      if (date) item.description = `· ${date}`;
    }
    if (mode === 'tags') {
      let metadata = this.parsedTags.get(note);
      if (!metadata) {
        metadata = noteTags(note.text);
        this.parsedTags.set(note, metadata);
      }
      item.description =
        metadata.tags.map((tag) => (tag.startsWith('#') ? tag : `#${tag}`)).join(' · ') ||
        undefined;
    }
    return item;
  }

  async resolveTreeItem(
    _treeItem: vscode.TreeItem,
    item: Item,
    token: vscode.CancellationToken,
  ): Promise<Item> {
    if (item.kind !== 'note' || !item.uri || token.isCancellationRequested) return item;
    const uri = item.uri;
    const name = uri.path.slice(uri.path.lastIndexOf('/') + 1);
    const open = vscode.workspace.textDocuments.find(
      (document) => document.uri.toString() === uri.toString(),
    );
    let text: string;
    try {
      text = open
        ? open.getText()
        : Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
    } catch (error) {
      if (token.isCancellationRequested) return item;
      reportError(error);
      const tooltip = new vscode.MarkdownString();
      tooltip.appendText(`Filename: ${name}\nUnable to read note metadata.`);
      item.tooltip = tooltip;
      return item;
    }
    if (token.isCancellationRequested) return item;
    const tooltip = new vscode.MarkdownString();
    const field = (label: string, value: string | undefined) => {
      if (!value) return;
      tooltip.appendMarkdown(`**${label}:** `);
      tooltip.appendText(value.replace(/\s+/g, ' ').slice(0, 500));
      tooltip.appendMarkdown('  \n');
    };
    field('Title', noteTitle(text));
    field('Description', noteDescription(text));
    field('Tags', noteTags(text).tags.join(', '));
    field('Date', this.formattedFilenameDate(name));
    field('Filename', name);
    item.tooltip = tooltip;
    return item;
  }
  private vaultName(vault: Vault): string {
    return vault.paths.root.path.split('/').pop() || vault.folder.name;
  }

  private vaultCreationTime(vault: Vault): Promise<number> {
    const root = vault.paths.root;
    const rootKey = root.toString();
    const cached = this.creationTimes.get(vault);
    if (cached?.root === rootKey) return cached.value;
    const value = Promise.resolve(vscode.workspace.fs.stat(root)).then(
      ({ ctime }) => ctime,
      (error: unknown) => {
        reportError(error);
        return Number.MAX_SAFE_INTEGER;
      },
    );
    this.creationTimes.set(vault, { root: rootKey, value });
    return value;
  }

  async orderedVaults(): Promise<Vault[]> {
    const vaults = this.vaults();
    if (this.sortMode === 'discovery') return [...vaults];
    if (this.sortMode === 'path') {
      return [...vaults].sort((a, b) => {
        const byPath = a.paths.root.path.localeCompare(b.paths.root.path);
        return byPath || a.paths.root.toString().localeCompare(b.paths.root.toString());
      });
    }
    const entries = await Promise.all(
      vaults.map(async (vault) => ({
        vault,
        creationTime: await this.vaultCreationTime(vault),
      })),
    );
    const available = new Set(this.vaults());
    return entries
      .sort((a, b) => {
        const byName = this.vaultName(a.vault).localeCompare(this.vaultName(b.vault));
        if (byName) return byName;
        const byWorkspace = a.vault.folder.name.localeCompare(b.vault.folder.name);
        if (byWorkspace) return byWorkspace;
        if (a.creationTime !== b.creationTime) return a.creationTime < b.creationTime ? -1 : 1;
        return a.vault.paths.root.toString().localeCompare(b.vault.paths.root.toString());
      })
      .map(({ vault }) => vault)
      .filter((vault) => available.has(vault));
  }

  vaultFolderLabel(vault: Vault): string {
    const parentParts = (candidate: Vault) =>
      candidate.paths.root.path.split('/').filter(Boolean).slice(0, -1);
    const parent = parentParts(vault);
    if (!parent.length) return vault.folder.name;
    const peers = this.vaults()
      .filter(
        (candidate) => candidate !== vault && this.vaultName(candidate) === this.vaultName(vault),
      )
      .map(parentParts);
    for (let depth = 1; depth <= parent.length; depth++) {
      const suffix = parent.slice(-depth).join('/');
      if (peers.every((parts) => parts.slice(-depth).join('/') !== suffix)) return suffix;
    }
    const root = vault.paths.root;
    return root.authority ? `${root.authority}/${parent.join('/')}` : parent.join('/');
  }

  vaultLabel(vault: Vault): string {
    const name = this.vaultName(vault);
    const folder = this.vaultFolderLabel(vault);
    return name === folder ? name : `${name} (${folder})`;
  }

  isVisibleNote(vault: Vault, uri: vscode.Uri): boolean {
    return (
      !this.tagFilter(vault).length ||
      this.filteredNotes(vault).some((note) => note.uri.toString() === uri.toString())
    );
  }

  setTagFilter(vault: Vault, tags: readonly string[]): void {
    const state = this.tagState(vault);
    state.selected = normalizeTags(tags);
    this.refresh();
  }

  private tagState(vault: Vault): TagState {
    let state = this.tagStates.get(vault);
    if (!state) {
      state = { selected: [], path: vault.paths.notes.toString() };
      this.tagStates.set(vault, state);
    } else if (state.path !== vault.paths.notes.toString()) {
      this.clearTagDiagnostics(state);
      state.path = vault.paths.notes.toString();
      state.summary = undefined;
      state.problems = undefined;
    }
    return state;
  }

  private clearTagDiagnostics(state: TagState): void {
    for (const uri of state.diagnosticUris ?? []) this.tagDiagnostics?.delete(uri);
    state.diagnosticUris = [];
  }

  private tagSummary(vault: Vault): TagSummary {
    const state = this.tagState(vault);
    if (state.summary) return state.summary;
    const notes: TagSummary['notes'] = [];
    const counts = new Map<string, number>();
    const problems = new Set<string>();
    const diagnostics: [vscode.Uri, vscode.Diagnostic[]][] = [];
    for (const note of vault.all) {
      let metadata = this.parsedTags.get(note);
      if (!metadata) {
        metadata = noteTags(note.text);
        this.parsedTags.set(note, metadata);
      }
      notes.push({ note, tags: metadata.tags });
      for (const tag of metadata.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      if (metadata.problem) {
        problems.add(note.uri.toString());
        const diagnostic = new vscode.Diagnostic(
          new vscode.Range(
            textPosition(note.text, metadata.start ?? 0),
            textPosition(note.text, metadata.end ?? metadata.start ?? 0),
          ),
          metadata.problem,
          vscode.DiagnosticSeverity.Warning,
        );
        diagnostic.source = 'Stemlink tags';
        diagnostics.push([note.uri, [diagnostic]]);
      }
    }
    for (const uri of state.diagnosticUris ?? []) {
      if (!problems.has(uri.toString())) this.tagDiagnostics?.delete(uri);
    }
    this.tagDiagnostics?.set(diagnostics);
    state.diagnosticUris = diagnostics.map(([uri]) => uri);
    if ([...problems].some((uri) => !state.problems?.has(uri))) {
      void vscode.window
        .showWarningMessage(
          `Stemlink: ${problems.size} ${problems.size === 1 ? 'note has' : 'notes have'} invalid tag metadata in ${vault.paths.root.fsPath}.`,
          'Show Problems',
        )
        .then((answer) =>
          answer === 'Show Problems'
            ? vscode.commands.executeCommand('workbench.actions.view.problems')
            : undefined,
        )
        .then(undefined, reportError);
    }
    state.problems = problems;
    state.summary = { notes, counts };
    return state.summary;
  }

  async tagChoices(vault: Vault): Promise<{ tag: string; count: number }[]> {
    await vault.ensure();
    if (!this.vaults().includes(vault))
      throw new Error('The selected vault is no longer available.');
    const counts = this.tagSummary(vault).counts;
    return normalizeTags([...counts.keys(), ...this.tagFilter(vault)]).map((tag) => ({
      tag,
      count: counts.get(tag) ?? 0,
    }));
  }

  private filteredNotes(vault: Vault): VaultNote[] {
    const selected = new Set(this.tagFilter(vault));
    return this.tagSummary(vault)
      .notes.filter(({ tags }) => tags.some((tag) => selected.has(tag)))
      .map(({ note }) => note);
  }

  refresh(): void {
    if (this.disposed) return;
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      for (const [vault, state] of this.tagStates) {
        if (!state.summary && vault.indexState === 'ready') this.tagSummary(vault);
      }
      this.emitter.fire(undefined);
    }, 100);
  }
  reset(vault: Vault): void {
    this.inboxReferenceCache.delete(vault);
    if (this.inboxTargetCache.delete(vault)) this.inboxTargetsEmitter.fire();
    this.captureTitles.clear();
    this.captureCounts.delete(vault);
    this.failedNames.delete(vault);
    this.failures.delete(vault);
    this.refresh();
  }

  message(section: VaultSection): string | undefined {
    const vault = this.activeVault();
    if (section === 'Vaults') return undefined;
    if (!vault) return 'Open or create a vault in Vaults.';
    if (this.failures.get(vault)?.[section])
      return 'Unable to load this view. Use Refresh in Vaults to retry.';
    if (section === 'Fleeting') {
      const state = this.captureCounts.get(vault);
      if (state?.failed) return 'Unable to load captures. Use Refresh in Vaults to retry.';
      if (state?.count === 0) return 'No captures. Use New fleeting note to capture a thought.';
    }
    if (section === 'Notes') {
      if (this.failedNames.has(vault) || vault.indexState === 'failed')
        return 'Unable to load notes. Use Refresh in Vaults to retry.';
      if (this.tagFilter(vault).length) {
        if (vault.indexState === 'ready' && !this.filteredNotes(vault).length)
          return 'No notes match selected tags. Use Clear tag filter in the view menu.';
      } else if (vault.namesReady && !vault.allTargets.length) {
        return 'No permanent notes. Use New permanent note to create one.';
      }
    }
    if (section === 'References' && !this.activeNote(vault)) {
      const owner = this.vaults().find((candidate) => this.activeNote(candidate));
      if (owner)
        return `Active note belongs to ${this.vaultLabel(owner)}. Select that vault in Vaults to see references.`;
      return 'Select a permanent note';
    }
    return undefined;
  }
  getTreeItem(element: Item): vscode.TreeItem {
    if (
      !element.iconPath &&
      (element.kind === 'note' || element.kind === 'capture' || element.kind === 'reference')
    )
      element.iconPath = this.noteIcon;
    return element;
  }

  private async captures(inbox: vscode.Uri): Promise<[string, vscode.FileType][]> {
    try {
      return (await vscode.workspace.fs.readDirectory(inbox))
        .filter(
          ([name, type]) =>
            name.endsWith('.md') &&
            !isExcludedNoteFile(name) &&
            Boolean(type & vscode.FileType.File),
        )
        .sort(([a], [b]) => a.localeCompare(b));
    } catch (error) {
      if (error instanceof vscode.FileSystemError && error.code === 'FileNotFound') return [];
      throw error;
    }
  }

  inboxTargets(vault: Vault): Promise<Map<string, NoteTarget>> {
    const inbox = vault.paths.inbox;
    const path = inbox.toString();
    const cached = this.inboxTargetCache.get(vault);
    if (cached?.path === path) {
      if (cached.targets) return Promise.resolve(cached.targets);
      if (cached.pending) return cached.pending;
    }
    const state: NonNullable<typeof cached> = { path };
    state.pending = this.captures(inbox)
      .then((files) => {
        state.targets = new Map(
          files.map(([name]) => {
            const stem = name.slice(0, -3);
            return [stem, { stem, name, uri: vscode.Uri.joinPath(inbox, name) }];
          }),
        );
        return state.targets;
      })
      .finally(() => {
        state.pending = undefined;
      });
    this.inboxTargetCache.set(vault, state);
    return state.pending;
  }

  cachedInboxTargets(vault: Vault): ReadonlyMap<string, NoteTarget> | undefined {
    const cached = this.inboxTargetCache.get(vault);
    return cached?.path === vault.paths.inbox.toString() ? cached.targets : undefined;
  }

  linkTarget(vault: Vault, stem: string, inbox = this.cachedInboxTargets(vault)) {
    const permanent = vault.target(stem);
    if (permanent) return { target: permanent, folder: 'notes' as const };
    const capture = inbox?.get(stem);
    return capture ? { target: capture, folder: 'inbox' as const } : undefined;
  }

  private activeNote(vault: Vault): vscode.TextDocument | undefined {
    const document = vscode.window.activeTextEditor?.document;
    const name = document?.uri.path.slice(document.uri.path.lastIndexOf('/') + 1) ?? '';
    return document &&
      directChild(document.uri, vault.paths.notes) &&
      document.uri.path.endsWith('.md') &&
      !isExcludedNoteFile(name)
      ? document
      : undefined;
  }

  private inboxReferenceNotes(vault: Vault): Promise<Map<string, VaultNote>> {
    const inbox = vault.paths.inbox;
    const path = inbox.toString();
    const cached = this.inboxReferenceCache.get(vault);
    if (cached?.path === path) return cached.notes;
    const notes = (async () => {
      const files = [...(await this.inboxTargets(vault)).values()];
      const documents = new Map(
        vscode.workspace.textDocuments.map((doc) => [doc.uri.toString(), doc]),
      );
      const result = new Map<string, VaultNote>();
      for (let i = 0; i < files.length; i += 64) {
        await Promise.all(
          files.slice(i, i + 64).map(async ({ name, uri, stem }) => {
            let text: string;
            try {
              text =
                documents.get(uri.toString())?.getText() ??
                Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
            } catch (error) {
              if (error instanceof vscode.FileSystemError && error.code === 'FileNotFound') return;
              throw error;
            }
            result.set(stem, { stem, name, uri, text, links: linksIn(text) });
          }),
        );
      }
      return result;
    })();
    const state = { path, notes };
    state.notes = notes.catch((error: unknown) => {
      if (this.inboxReferenceCache.get(vault) === state) this.inboxReferenceCache.delete(vault);
      throw error;
    });
    this.inboxReferenceCache.set(vault, state);
    return state.notes;
  }

  private inboxBacklinks(inbox: Map<string, VaultNote>, stem: string) {
    return [...inbox.values()].flatMap((note) =>
      note.links.filter((link) => link.valid && link.stem === stem).map((link) => ({ note, link })),
    );
  }

  async linkReferences(vault: Vault, stem: string) {
    await vault.ensure();
    return {
      notes: vault.references(stem),
      inbox: this.inboxBacklinks(await this.inboxReferenceNotes(vault), stem),
    };
  }

  private recordFailure(vault: Vault, section: VaultSection, error: unknown): void {
    const failures = this.failures.get(vault) ?? {};
    const message = error instanceof Error ? error.message : String(error);
    if (failures[section] === message) return;
    failures[section] = message;
    this.failures.set(vault, failures);
    reportError(error);
    this.refresh();
  }

  private referenceGroup(
    direction: ReferenceDirection,
    folder: ReferenceFolder,
    uri: vscode.Uri,
    count: number,
    showCounts: boolean,
  ): Item {
    const name = uri.path.split('/').pop() || folder;
    return new Item(
      showCounts ? `${name} (${count})` : name,
      direction,
      undefined,
      undefined,
      undefined,
      folder,
    );
  }

  private async referenceCounts(
    vault: Vault,
    document: vscode.TextDocument | undefined,
  ): Promise<{ inbound: number | undefined; outbound: number }> {
    if (!document) return { inbound: 0, outbound: 0 };
    const name = document.uri.path.slice(document.uri.path.lastIndexOf('/') + 1, -3);
    return {
      inbound:
        vault.indexState === 'ready'
          ? vault.references(name).length +
            this.inboxBacklinks(await this.inboxReferenceNotes(vault), name).length
          : undefined,
      outbound: linksIn(document.getText()).filter((link) => link.valid).length,
    };
  }

  async getChildren(element?: Item): Promise<Item[]> {
    try {
      const vault = this.activeVault();
      const showCounts = vscode.workspace
        .getConfiguration('stemlink', vault?.paths.root)
        .get<boolean>('showCounts', true);
      const label = (name: string, count: number | string) =>
        showCounts || count === 'error' ? `${name} (${count})` : name;
      if (!element) {
        let fleeting: number | string = 0;
        let notes: number | string = 0;
        let references: number | string = 0;
        if (vault) {
          fleeting = this.countCaptures(vault);
          notes = this.countNotes(vault);
          const document = this.activeNote(vault);
          try {
            const counts = await this.referenceCounts(vault, document);
            references =
              counts.inbound === undefined
                ? vault.indexState === 'failed'
                  ? 'error'
                  : '...'
                : counts.inbound + counts.outbound;
          } catch (error) {
            this.recordFailure(vault, 'References', error);
            references = 'error';
          }
          if (this.activeVault() !== vault || this.activeNote(vault) !== document)
            return this.getChildren();
        }
        return [
          new Item(label('Vaults', this.vaults().length), 'Vaults'),
          new Item(
            label(
              vault
                ? vault.paths.inbox.path.slice(vault.paths.inbox.path.lastIndexOf('/') + 1)
                : 'Fleeting',
              fleeting,
            ),
            'Fleeting',
          ),
          new Item(
            label(
              vault
                ? vault.paths.notes.path.slice(vault.paths.notes.path.lastIndexOf('/') + 1)
                : 'Notes',
              notes,
            ),
            'Notes',
          ),
          new Item(
            vault && this.activeNote(vault) ? label('References', references) : 'References',
            'References',
          ),
        ];
      }
      if (element.kind === 'Vaults')
        return (await this.orderedVaults()).map((candidate) => {
          const root = candidate.paths.root;
          const label = this.vaultName(candidate);
          let item = this.vaultItems.get(candidate);
          if (!item) {
            item = new Item(label, 'vault', undefined, undefined, candidate);
            this.vaultItems.set(candidate, item);
          }
          item.label = label;
          item.description = this.vaultFolderLabel(candidate);
          item.tooltip = root.path;
          item.iconPath = this.vaultIcon;
          return item;
        });
      if (!vault) return [];
      if (element.kind === 'Fleeting') {
        const inbox = vault.paths.inbox;
        const entries = (await this.captures(inbox)).map(([name]) => ({
          name,
          uri: vscode.Uri.joinPath(inbox, name),
          title: name,
        }));
        const mode = this.noteSortMode('Fleeting');
        if (mode === 'title') {
          for (let i = 0; i < entries.length; i += 64) {
            await Promise.all(
              entries.slice(i, i + 64).map(async (entry) => {
                entry.title = await this.captureTitle(entry.name, entry.uri);
              }),
            );
          }
        }
        if (
          this.activeVault() !== vault ||
          vault.paths.inbox.toString() !== inbox.toString() ||
          this.noteSortMode('Fleeting') !== mode
        )
          return this.getChildren(element);
        return this.sortNotes(entries, mode, (entry) => entry.title).map(
          ({ name, uri }) => new Item(name, 'capture', uri),
        );
      }
      if (element.kind === 'Notes') {
        const filter = this.tagFilter(vault);
        const mode = this.noteSortMode('Notes');
        const display = this.noteDisplayMode();
        if (filter.length || mode === 'title' || display !== 'filename') {
          await vault.ensure();
          if (
            this.activeVault() !== vault ||
            (filter.length ? this.tagFilter(vault) !== filter : this.tagFilter(vault).length > 0) ||
            this.noteSortMode('Notes') !== mode ||
            this.noteDisplayMode() !== display
          )
            return this.getChildren(element);
          return this.sortNotes(
            filter.length ? this.filteredNotes(vault) : vault.all,
            mode,
            (note) => this.indexedTitle(note),
          ).map((note) => this.noteItem(note, display, vault));
        }
        await vault.ensureNames();
        if (
          this.activeVault() !== vault ||
          this.tagFilter(vault).length ||
          this.noteSortMode('Notes') !== mode ||
          this.noteDisplayMode() !== display
        )
          return this.getChildren(element);
        return this.sortNotes(vault.allTargets, mode).map(
          (note) => new Item(note.name, 'note', note.uri, undefined, vault),
        );
      }
      const document = this.activeNote(vault);
      const currentReference = () =>
        this.activeVault() === vault && this.activeNote(vault) === document;
      if (element.kind === 'References') {
        if (!document) return [];
        const counts = await this.referenceCounts(vault, document);
        if (!currentReference()) return this.getChildren(element);
        return [
          new Item(
            label('Inbound', counts.inbound ?? (vault.indexState === 'failed' ? 'error' : '...')),
            'Inbound',
          ),
          new Item(label('Outbound', counts.outbound), 'Outbound'),
        ];
      }
      if (!document) return [];
      const mode = this.noteSortMode('References');
      const folder = element.referenceFolder;
      if (element.kind === 'Outbound') {
        await vault.ensureNames();
        const inbox = await this.inboxTargets(vault);
        const inboxNotes =
          folder === 'inbox' && mode === 'title'
            ? await this.inboxReferenceNotes(vault)
            : undefined;
        if (folder === 'notes' && mode === 'title') await vault.ensure();
        if (!currentReference() || this.noteSortMode('References') !== mode)
          return this.getChildren(element);
        const entries = linksIn(document.getText())
          .filter((link) => link.valid)
          .map((link) => {
            const resolved = this.linkTarget(vault, link.stem, inbox);
            const target = resolved?.target;
            return {
              link,
              target,
              name: target?.name ?? `${link.stem}.md`,
              uri: target?.uri ?? document.uri,
              folder: resolved?.folder,
            };
          });
        const rows = this.sortNotes(
          entries.filter((entry) => entry.folder === folder),
          mode,
          ({ link, name }) => {
            const note = folder === 'inbox' ? inboxNotes?.get(link.stem) : vault.get(link.stem);
            return note ? this.indexedTitle(note) : name;
          },
        ).map(({ link, target, uri }) => {
          const item = new Item(link.stem, 'reference', uri, target ? undefined : link.start);
          if (!target) {
            item.description = 'Missing';
            item.iconPath = new vscode.ThemeIcon('warning');
            item.tooltip = `No note found for ${link.stem}.`;
          }
          return item;
        });
        if (folder) return rows;
        const groups = (['inbox', 'notes'] as const).flatMap((key) => {
          const count = entries.filter((entry) => entry.folder === key).length;
          return count
            ? [this.referenceGroup('Outbound', key, vault.paths[key], count, showCounts)]
            : [];
        });
        return [...groups, ...rows];
      }
      if (element.kind === 'Inbound') {
        await vault.ensure();
        const name = document.uri.path.slice(document.uri.path.lastIndexOf('/') + 1, -3);
        const inbox =
          folder === 'notes'
            ? []
            : this.inboxBacklinks(await this.inboxReferenceNotes(vault), name);
        if (!currentReference() || this.noteSortMode('References') !== mode)
          return this.getChildren(element);
        const permanent = vault.references(name);
        if (!folder)
          return (
            [
              ['inbox', inbox.length],
              ['notes', permanent.length],
            ] as const
          ).flatMap(([key, count]) =>
            count ? [this.referenceGroup('Inbound', key, vault.paths[key], count, showCounts)] : [],
          );
        const entries = (folder === 'inbox' ? inbox : permanent).map((ref) => ({
          ...ref,
          name: ref.note.name,
          uri: ref.note.uri,
        }));
        return this.sortNotes(entries, mode, ({ note }) => this.indexedTitle(note)).map((ref) => {
          const item = new Item(ref.note.name, 'reference', ref.note.uri, ref.link.start);
          const before = ref.note.text.slice(0, ref.link.start);
          const line = before.split('\n').length;
          const end = ref.note.text.indexOf('\n', ref.link.start);
          const excerpt = ref.note.text
            .slice(before.lastIndexOf('\n') + 1, end === -1 ? undefined : end)
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80);
          item.description = `${line}: ${excerpt}`;
          item.tooltip = `${ref.note.uri.fsPath}:${line}\n${excerpt}`;
          return item;
        });
      }
      return [];
    } catch (error) {
      const vault = this.activeVault();
      const section =
        element?.kind === 'Inbound' || element?.kind === 'Outbound' ? 'References' : element?.kind;
      if (
        vault &&
        (section === 'Vaults' ||
          section === 'Fleeting' ||
          section === 'Notes' ||
          section === 'References')
      ) {
        this.recordFailure(vault, section, error);
      } else reportError(error);
      return [];
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.vaultSubscriptions.forEach((item) => item.dispose());
    this.vaultItems.clear();
    for (const state of this.tagStates.values()) this.clearTagDiagnostics(state);
    this.tagStates.clear();
    this.tagDiagnostics?.dispose();
    this.subscriptions.forEach((item) => item.dispose());
    this.emitter.dispose();
    this.vaultsEmitter.dispose();
    this.inboxTargetsEmitter.dispose();
  }
}

export class VaultTreeSection implements vscode.TreeDataProvider<Item>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<Item | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;
  private readonly subscription: vscode.Disposable;
  readonly getParent?: (element: Item) => undefined;

  constructor(
    private readonly tree: VaultTree,
    private readonly section: VaultSection,
  ) {
    if (section === 'Vaults') this.getParent = () => undefined;
    this.subscription =
      section === 'Vaults'
        ? tree.onDidChangeVaults(() => this.emitter.fire(undefined))
        : tree.onDidChangeTreeData(() => this.emitter.fire(undefined));
  }

  getTreeItem(element: Item): vscode.TreeItem {
    return this.tree.getTreeItem(element);
  }

  resolveTreeItem(
    treeItem: vscode.TreeItem,
    element: Item,
    token: vscode.CancellationToken,
  ): Promise<Item> {
    return this.tree.resolveTreeItem(treeItem, element, token);
  }

  async getChildren(element?: Item): Promise<Item[]> {
    return this.tree.getChildren(element ?? new Item(this.section, this.section));
  }

  dispose(): void {
    this.subscription.dispose();
    this.emitter.dispose();
  }
}
