import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { HISTORY_VIEW_TEMPLATE } from '../html/historyViewTemplate';
import { readChatSearchTexts, readEditorSnapshot } from '../editor/db';
import { openEditorChat, openEditorPlan } from '../editor/open';
import { collectPlanFiles } from '../editor/plans';
import { getGlobalDbPath, getGlobalPlansDir, getGlobalStorageDir } from '../editor/paths';
import { readWorkspaceFolders } from '../editor/workspaces';
import { buildCatalog, buildTree } from '../model/catalog';
import {
    contentKey,
    filterCatalog,
    normalizeUiState,
    resolveFilterContext,
    searchRoots,
    textMatches,
} from '../model/filter';
import {
    addPins,
    buildPinnedTree,
    normalizePinnedLayout,
    normalizePinnedUiState,
    normalizePins,
    pinActionTargets,
    pinKey,
    prunePins,
    removePins,
} from '../model/pins';
import { groupRootsForAllProjects, groupRootsForOpenWorkspace } from '../model/group';
import {
    isWorkspaceFileUri,
    normalizeProjectKey,
    projectLabelFromUri,
    resolveChatProject,
    toResolved,
} from '../model/project';
import { sortRoots } from '../model/sort';
import {
    PublishedSnapshot,
    sameSearchCriteria,
    searchCriteria,
    snapshotsEqual,
} from '../model/snapshot';
import {
    Catalog,
    EditorSnapshot,
    GroupMode,
    FilterMode,
    PinnedItem,
    PinnedLayout,
    PinnedUiState,
    ProjectRef,
    SortDirection,
    SortField,
    TreeRoot,
    UiState,
    WorkspaceMembership,
} from '../model/types';

const STATE_KEY = 'plansAndChats.ui';
const PINS_KEY = 'plansAndChats.pins';
const PINNED_UI_KEY = 'plansAndChats.pinnedUi';
const PINNED_LAYOUT_KEY = 'plansAndChats.pinnedLayout';

type ListUpdate = 'replace' | 'patch';

interface PanelHydrate {
    roots: TreeRoot[];
    groups: ReturnType<typeof groupRootsForAllProjects>;
    groupMode: GroupMode;
    contentSearchPending: boolean;
}

interface RefreshOptions {
    forcePublish?: boolean;
    replace?: boolean;
}

export class HistoryViewProvider implements vscode.WebviewViewProvider {
    private view: vscode.WebviewView | undefined;
    private catalog: Catalog = { plans: [], chats: [], projects: [] };
    private memberships: WorkspaceMembership[] = [];
    private ui: UiState;
    private pinnedUi: PinnedUiState;
    private pins: PinnedItem[];
    private pinnedLayout: PinnedLayout;
    private error = '';
    private refreshTimer: NodeJS.Timeout | undefined;
    private watchers: vscode.Disposable[] = [];
    private fsWatchers: fs.FSWatcher[] = [];
    private contentSearchGeneration = 0;
    private pinnedContentSearchGeneration = 0;
    private chatContentCache = new Map<string, { modifiedAt: number; text: string }>();
    private saveQueue: Promise<void> = Promise.resolve();
    private lastMain: PanelHydrate = { roots: [], groups: [], groupMode: 'flat', contentSearchPending: false };
    private lastPinned: PanelHydrate = { roots: [], groups: [], groupMode: 'flat', contentSearchPending: false };
    private mainReady = false;
    private pinnedReady = false;
    private lastPublished: PublishedSnapshot | undefined;
    private lastPublishedPins: PinnedItem[] = [];
    private listUpdate: ListUpdate = 'replace';
    private nextRefreshReplace = false;
    private lastMainSearch = searchCriteria({
        view: 'plans',
        filterMode: 'current',
        search: '',
        searchContent: false,
        matchCase: false,
        matchWholeWord: false,
    });
    private lastMainMatchKeys = new Set<string>();
    private lastMainRejectedKeys = new Set<string>();
    private lastMainSearchComplete = false;
    private lastMainRootMeta = new Map<string, { modifiedAt: number; content: string }>();
    private lastMainSearchKnown = false;

    constructor(private readonly context: vscode.ExtensionContext) {
        this.ui = this.readState();
        this.pinnedUi = this.readPinnedUi();
        this.pins = this.readPins();
        this.pinnedLayout = this.readPinnedLayout();
        this.lastMainSearch = searchCriteria(this.ui);
        this.syncMenuContext();
        this.context.subscriptions.push(
            vscode.workspace.onDidChangeWorkspaceFolders(() => {
                this.nextRefreshReplace = true;
                if (!this.view?.visible) {
                    return;
                }
                this.stopWatching();
                this.startWatching();
                this.scheduleRefresh();
            }),
        );
    }

    resolveWebviewView(
        view: vscode.WebviewView,
        _context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ): void {
        this.view = view;
        view.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')],
        };
        view.webview.html = this.buildHtml(view.webview);
        view.webview.onDidReceiveMessage(message => {
            void this.onMessage(message);
        });
        view.onDidChangeVisibility(() => {
            if (view.visible) {
                this.startWatching();
                void this.refresh();
            } else {
                this.stopWatching();
            }
        });
        view.onDidDispose(() => {
            this.stopWatching();
            this.view = undefined;
        });
        if (view.visible) {
            this.startWatching();
        }
    }

    async refresh(options: RefreshOptions = {}): Promise<void> {
        const previousError = this.error;
        const previousPins = this.pins;
        try {
            const snapshot = await readEditorSnapshot();
            const planFiles = await collectPlanFiles(snapshot.planRegistry);
            this.memberships = await this.loadMemberships(snapshot);
            this.catalog = buildCatalog({
                ...snapshot,
                planFiles,
                globalPlansDir: getGlobalPlansDir(),
                workspaceMemberships: this.memberships,
            });
            this.error = '';
        } catch (error) {
            this.catalog = { plans: [], chats: [], projects: [] };
            this.memberships = [];
            this.error = error instanceof Error ? error.message : String(error);
        }
        this.pruneStoredPins();
        const published: PublishedSnapshot = {
            catalog: this.catalog,
            memberships: this.memberships,
            filterContext: this.currentFilterContext(),
            error: this.error,
        };
        const pinsChanged = !samePins(previousPins, this.pins) || !samePins(this.lastPublishedPins, this.pins);
        const unchanged = Boolean(
            this.lastPublished
            && snapshotsEqual(this.lastPublished, published)
            && !pinsChanged,
        );
        if (!options.forcePublish && this.mainReady && this.pinnedReady && unchanged) {
            return;
        }
        const errorChanged = previousError !== this.error;
        this.lastPublished = published;
        this.lastPublishedPins = this.pins;
        const replace = options.replace === true
            || options.forcePublish === true
            || this.nextRefreshReplace
            || !this.mainReady
            || errorChanged;
        this.nextRefreshReplace = false;
        this.listUpdate = replace ? 'replace' : 'patch';
        this.beginHydrate();
    }

    async setFilterMode(filterMode: FilterMode): Promise<void> {
        await this.applyUi({ ...this.ui, filterMode });
    }

    async setSort(sortField: SortField, sortDirection: SortDirection): Promise<void> {
        const next = { ...this.ui, sortField, sortDirection };
        if (this.ui.view === 'chats') {
            next.chatsSortField = sortField;
            next.chatsSortDirection = sortDirection;
        } else {
            next.plansSortField = sortField;
            next.plansSortDirection = sortDirection;
        }
        await this.applyUi(next);
    }

    async setPinnedSort(sortField: SortField, sortDirection: SortDirection): Promise<void> {
        await this.applyPinnedUi({ ...this.pinnedUi, sortField, sortDirection });
    }

    applyPinAction(action: 'pin' | 'unpin', context: unknown): void {
        const targets = pinActionTargets(context, this.catalog);
        if (!targets.length) {
            return;
        }
        const next = action === 'pin' ? addPins(this.pins, targets) : removePins(this.pins, targets);
        if (next.length === this.pins.length) {
            return;
        }
        this.pins = next;
        this.lastPublishedPins = this.pins;
        this.savePins();
        this.listUpdate = 'patch';
        this.beginPinnedHydrate();
    }

    private syncMenuContext(): void {
        void vscode.commands.executeCommand('setContext', 'plansAndChatsFilter', this.ui.filterMode);
        void vscode.commands.executeCommand('setContext', 'plansAndChatsSort', `${this.ui.sortField}-${this.ui.sortDirection}`);
        void vscode.commands.executeCommand('setContext', 'plansAndChatsSortView', this.ui.view);
        void vscode.commands.executeCommand('setContext', 'plansAndChatsPinnedSort', `${this.pinnedUi.sortField}-${this.pinnedUi.sortDirection}`);
    }

    private async applyUi(next: UiState): Promise<void> {
        const previous = this.ui;
        this.ui = this.normalizeUi(next);
        this.syncMenuContext();
        const snapshot = this.ui;
        this.saveQueue = this.saveQueue
            .then(() => this.context.workspaceState.update(STATE_KEY, snapshot))
            .then(() => undefined, () => undefined);
        this.listUpdate = this.replaceForUi(previous, this.ui);
        this.beginMainHydrate();
        if (previous.filterMode !== this.ui.filterMode) {
            this.beginPinnedHydrate();
        }
        void this.saveQueue;
    }

    private async applyPinnedUi(next: PinnedUiState): Promise<void> {
        this.pinnedUi = normalizePinnedUiState(next);
        this.syncMenuContext();
        const snapshot = this.pinnedUi;
        this.saveQueue = this.saveQueue
            .then(() => this.context.workspaceState.update(PINNED_UI_KEY, snapshot))
            .then(() => undefined, () => undefined);
        this.listUpdate = 'patch';
        this.beginPinnedHydrate();
        void this.saveQueue;
    }

    private async onMessage(message: Record<string, unknown>): Promise<void> {
        switch (message.type) {
            case 'ready':
                await this.refresh({ forcePublish: true, replace: true });
                break;
            case 'uiChanged': {
                const previous = this.ui;
                this.ui = this.normalizeUi(message);
                this.syncMenuContext();
                const snapshot = this.ui;
                this.saveQueue = this.saveQueue
                    .then(() => this.context.workspaceState.update(STATE_KEY, snapshot))
                    .then(() => undefined, () => undefined);
                this.listUpdate = this.replaceForUi(previous, this.ui);
                this.beginMainHydrate();
                if (previous.filterMode !== this.ui.filterMode) {
                    this.beginPinnedHydrate();
                }
                void this.saveQueue;
                break;
            }
            case 'pinnedUiChanged': {
                this.pinnedUi = normalizePinnedUiState(message);
                this.syncMenuContext();
                const snapshot = this.pinnedUi;
                this.saveQueue = this.saveQueue
                    .then(() => this.context.workspaceState.update(PINNED_UI_KEY, snapshot))
                    .then(() => undefined, () => undefined);
                this.listUpdate = 'patch';
                this.beginPinnedHydrate();
                void this.saveQueue;
                break;
            }
            case 'pinnedLayoutChanged':
                this.pinnedLayout = normalizePinnedLayout(message);
                this.saveQueue = this.saveQueue
                    .then(() => this.context.globalState.update(PINNED_LAYOUT_KEY, this.pinnedLayout))
                    .then(() => undefined, () => undefined);
                void this.saveQueue;
                break;
            case 'open':
                await this.openItem(message);
                break;
        }
    }

    private replaceForUi(previous: UiState, next: UiState): ListUpdate {
        if (previous.view !== next.view || previous.filterMode !== next.filterMode) {
            return 'replace';
        }
        return sameSearchCriteria(previous, next) ? 'patch' : 'replace';
    }

    private beginHydrate(): void {
        this.beginMainHydrate();
        this.beginPinnedHydrate();
    }

    private beginMainHydrate(): void {
        const generation = ++this.contentSearchGeneration;
        void this.publishMainHydrate(generation);
    }

    private beginPinnedHydrate(): void {
        const generation = ++this.pinnedContentSearchGeneration;
        void this.publishPinnedHydrate(generation);
    }

    private async publishMainHydrate(generation: number): Promise<void> {
        if (!this.view || generation !== this.contentSearchGeneration) {
            return;
        }

        const sorted = this.sortedRoots();
        const query = this.ui.search.trim();
        const options = { matchCase: this.ui.matchCase, matchWholeWord: this.ui.matchWholeWord };
        const sameCriteria = this.lastMainSearchKnown && sameSearchCriteria(this.lastMainSearch, this.ui);
        if (this.error || !this.ui.searchContent || !query) {
            const roots = searchRoots(sorted, this.ui.search, undefined, options);
            this.rememberMainSearch(sorted, roots, true);
            this.sendMainHydrate(roots, false);
            return;
        }

        if (!sameCriteria || this.listUpdate === 'replace') {
            await this.publishReplaceSearch(generation, sorted, query, options);
            return;
        }

        await this.publishPatchSearch(generation, sorted, query, options);
    }

    private async publishReplaceSearch(
        generation: number,
        sorted: TreeRoot[],
        query: string,
        options: { matchCase: boolean; matchWholeWord: boolean },
    ): Promise<void> {
        const matched = new Map<string, TreeRoot>();
        for (const root of searchRoots(sorted, this.ui.search, undefined, options)) {
            matched.set(contentKey(root.kind, root.id), root);
        }
        this.rememberMainSearch(sorted, this.matchedRoots(sorted, matched), false);
        this.sendMainHydrate(this.matchedRoots(sorted, matched), true);

        for (const root of sorted) {
            if (generation !== this.contentSearchGeneration) {
                return;
            }
            const key = contentKey(root.kind, root.id);
            if (matched.has(key)) {
                continue;
            }
            const content = await this.contentForRoot(root);
            if (generation !== this.contentSearchGeneration) {
                return;
            }
            if (textMatches(content, query, options)) {
                matched.set(key, root);
                this.rememberMainSearch(sorted, this.matchedRoots(sorted, matched), false);
                this.sendMainHydrate(this.matchedRoots(sorted, matched), true);
            }
        }

        if (generation !== this.contentSearchGeneration) {
            return;
        }
        this.rememberMainSearch(sorted, this.matchedRoots(sorted, matched), true);
        this.sendMainHydrate(this.matchedRoots(sorted, matched), false);
    }

    private async publishPatchSearch(
        generation: number,
        sorted: TreeRoot[],
        query: string,
        options: { matchCase: boolean; matchWholeWord: boolean },
    ): Promise<void> {
        const previousVisible = new Set(this.lastMain.roots.map(root => contentKey(root.kind, root.id)));
        const matched = new Map<string, TreeRoot>();
        const toScan: TreeRoot[] = [];

        for (const root of sorted) {
            const key = contentKey(root.kind, root.id);
            const titleMatch = textMatches(root.title, query, options);
            const needsRescan = this.rootNeedsRescan(root);
            if (!needsRescan && this.lastMainMatchKeys.has(key)) {
                matched.set(key, root);
                continue;
            }
            if (!needsRescan && this.lastMainRejectedKeys.has(key) && this.lastMainSearchComplete) {
                continue;
            }
            if (titleMatch) {
                matched.set(key, root);
                continue;
            }
            if (previousVisible.has(key)) {
                matched.set(key, root);
            }
            toScan.push(root);
        }

        this.rememberMainSearch(sorted, this.matchedRoots(sorted, matched), toScan.length === 0);
        this.sendMainHydrate(this.matchedRoots(sorted, matched), toScan.length > 0);

        for (const root of toScan) {
            if (generation !== this.contentSearchGeneration) {
                return;
            }
            const key = contentKey(root.kind, root.id);
            const content = await this.contentForRoot(root);
            if (generation !== this.contentSearchGeneration) {
                return;
            }
            if (textMatches(content, query, options)) {
                matched.set(key, root);
            } else {
                matched.delete(key);
            }
            this.rememberMainSearch(sorted, this.matchedRoots(sorted, matched), false);
            this.sendMainHydrate(this.matchedRoots(sorted, matched), true);
        }

        if (generation !== this.contentSearchGeneration) {
            return;
        }
        this.rememberMainSearch(sorted, this.matchedRoots(sorted, matched), true);
        this.sendMainHydrate(this.matchedRoots(sorted, matched), false);
    }

    private rememberMainSearch(sorted: TreeRoot[], matched: TreeRoot[], complete: boolean): void {
        this.lastMainSearch = searchCriteria(this.ui);
        this.lastMainSearchKnown = true;
        this.lastMainSearchComplete = complete;
        this.lastMainMatchKeys = new Set(matched.map(root => contentKey(root.kind, root.id)));
        this.lastMainRejectedKeys = complete
            ? new Set(sorted.map(root => contentKey(root.kind, root.id)).filter(key => !this.lastMainMatchKeys.has(key)))
            : this.lastMainRejectedKeys;
        this.lastMainRootMeta = new Map(sorted.map(root => [contentKey(root.kind, root.id), this.rootScanStamp(root)]));
    }

    private rootScanStamp(root: TreeRoot): { modifiedAt: number; content: string } {
        if (root.kind === 'plan') {
            const plan = this.catalog.plans.find(item => item.id === root.id);
            return {
                modifiedAt: plan?.modifiedAt ?? root.modifiedAt,
                content: plan?.content || '',
            };
        }
        const chat = this.catalog.chats.find(item => item.id === root.id);
        return {
            modifiedAt: chat?.modifiedAt ?? root.modifiedAt,
            content: '',
        };
    }

    private rootNeedsRescan(root: TreeRoot): boolean {
        const previous = this.lastMainRootMeta.get(contentKey(root.kind, root.id));
        if (!previous) {
            return true;
        }
        const next = this.rootScanStamp(root);
        return previous.modifiedAt !== next.modifiedAt || previous.content !== next.content;
    }

    private async publishPinnedHydrate(generation: number): Promise<void> {
        if (!this.view || generation !== this.pinnedContentSearchGeneration) {
            return;
        }

        this.sendPinnedHydrate(this.sortedPinnedRoots(), false);
    }

    private sortedRoots(): TreeRoot[] {
        const context = this.currentFilterContext();
        const filtered = filterCatalog(this.catalog, this.ui, context);
        return sortRoots(buildTree(filtered, this.ui.view), this.ui.sortField, this.ui.sortDirection);
    }

    private sortedPinnedRoots(): TreeRoot[] {
        const context = this.currentFilterContext();
        const filtered = filterCatalog(this.catalog, this.ui, context);
        return sortRoots(buildPinnedTree(filtered, this.pins), this.pinnedUi.sortField, this.pinnedUi.sortDirection);
    }

    private matchedRoots(sorted: TreeRoot[], matched: Map<string, TreeRoot>): TreeRoot[] {
        return sorted.filter(root => matched.has(contentKey(root.kind, root.id)));
    }

    private async contentForRoot(root: TreeRoot): Promise<string> {
        if (root.kind === 'plan') {
            return this.catalog.plans.find(plan => plan.id === root.id)?.content || '';
        }
        const chat = this.catalog.chats.find(item => item.id === root.id);
        const modifiedAt = chat?.modifiedAt ?? root.modifiedAt;
        const cached = this.chatContentCache.get(root.id);
        if (cached && cached.modifiedAt === modifiedAt) {
            return cached.text;
        }
        try {
            const texts = await readChatSearchTexts(root.id);
            const text = texts.get(root.id) || '';
            this.chatContentCache.set(root.id, { modifiedAt, text });
            return text;
        } catch {
            return '';
        }
    }

    private sendMainHydrate(roots: TreeRoot[], contentSearchPending: boolean): void {
        this.lastMain = this.panelHydrate(roots, this.ui.filterMode, this.ui.sortField, this.ui.sortDirection, contentSearchPending);
        this.mainReady = true;
        this.sendHydrate();
    }

    private sendPinnedHydrate(roots: TreeRoot[], contentSearchPending: boolean): void {
        this.lastPinned = this.panelHydrate(
            roots,
            this.ui.filterMode,
            this.pinnedUi.sortField,
            this.pinnedUi.sortDirection,
            contentSearchPending,
        );
        this.pinnedReady = true;
        this.sendHydrate();
    }

    private panelHydrate(
        roots: TreeRoot[],
        filterMode: FilterMode,
        sortField: SortField,
        sortDirection: SortDirection,
        contentSearchPending: boolean,
    ): PanelHydrate {
        const groupMode = this.groupModeFor(filterMode);
        const groups = groupMode === 'all'
            ? groupRootsForAllProjects(roots, sortField, sortDirection, this.memberships)
            : groupMode === 'projects'
                ? groupRootsForOpenWorkspace(
                    roots,
                    sortField,
                    sortDirection,
                    this.currentMembership(),
                )
                : [];
        return { roots, groups, groupMode, contentSearchPending };
    }

    private sendHydrate(): void {
        if (!this.view || !this.mainReady || !this.pinnedReady) {
            return;
        }
        void this.view.webview.postMessage({
            type: 'hydrate',
            listUpdate: this.listUpdate,
            state: this.ui,
            roots: this.lastMain.roots,
            groups: this.lastMain.groups,
            groupMode: this.lastMain.groupMode,
            scopeLabel: this.scopeLabel(),
            error: this.error,
            contentSearchPending: this.lastMain.contentSearchPending,
            pins: this.pins,
            pinnedState: this.pinnedUi,
            pinnedRoots: this.lastPinned.roots,
            pinnedGroups: this.lastPinned.groups,
            pinnedGroupMode: this.lastPinned.groupMode,
            pinnedScopeLabel: this.scopeLabel(),
            pinnedContentSearchPending: this.lastPinned.contentSearchPending,
            pinnedLayout: this.pinnedLayout,
        });
    }

    private async openItem(message: Record<string, unknown>): Promise<void> {
        const kind = message.kind;
        if (kind === 'plan') {
            const uri = typeof message.uri === 'string' ? message.uri : this.catalog.plans.find(plan => plan.id === message.id)?.uri;
            if (!uri) {
                void vscode.window.showErrorMessage('Plan file URI is missing.');
                return;
            }
            try {
                await openEditorPlan(uri);
            } catch (error) {
                const text = error instanceof Error ? error.message : String(error);
                void vscode.window.showErrorMessage(`Could not open plan: ${text}`);
            }
            return;
        }
        if (kind === 'chat' && typeof message.id === 'string') {
            try {
                await openEditorChat(message.id, (command, ...args) =>
                    vscode.commands.executeCommand(command, ...args),
                );
            } catch (error) {
                const text = error instanceof Error ? error.message : String(error);
                void vscode.window.showErrorMessage(`Could not open chat: ${text}`);
            }
        }
    }

    private currentFilterContext() {
        const folders = (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.toString());
        const workspaceFile = vscode.workspace.workspaceFile?.toString();
        return resolveFilterContext(folders, workspaceFile);
    }

    private groupModeFor(filterMode: FilterMode): GroupMode {
        if (filterMode === 'all') {
            return 'all';
        }
        return (vscode.workspace.workspaceFolders?.length ?? 0) > 0 ? 'projects' : 'flat';
    }

    private currentMembership(): WorkspaceMembership {
        const folders = this.workspaceProjects();
        const workspaceFile = vscode.workspace.workspaceFile?.toString();
        const workspaceId = workspaceFile
            ? normalizeProjectKey(workspaceFile)
            : folders[0]?.id || '';
        return {
            workspaceId,
            label: this.scopeLabel(),
            uri: workspaceFile || folders[0]?.uri || '',
            folders,
        };
    }

    private scopeLabel(): string {
        const folders = vscode.workspace.workspaceFolders ?? [];
        const workspaceFile = vscode.workspace.workspaceFile?.toString();
        if (!folders.length) {
            return 'Current project';
        }
        if (workspaceFile && (folders.length > 1 || isWorkspaceFileUri(workspaceFile))) {
            return projectLabelFromUri(workspaceFile);
        }
        const folder = folders[0];
        return folder?.name || (folder ? projectLabelFromUri(folder.uri.toString()) : 'Current project');
    }

    private workspaceProjects(): ProjectRef[] {
        return (vscode.workspace.workspaceFolders ?? []).map(folder => {
            const uri = folder.uri.toString();
            return {
                id: normalizeProjectKey(uri),
                label: folder.name || projectLabelFromUri(uri),
                uri,
            };
        });
    }

    private async loadMemberships(snapshot: EditorSnapshot): Promise<WorkspaceMembership[]> {
        const uris = new Map<string, string>();
        for (const manifest of snapshot.manifests) {
            if (manifest.kind === 'workspace') {
                const resolved = toResolved(manifest.uri);
                uris.set(resolved.id, manifest.uri);
            }
        }
        for (const header of snapshot.headers) {
            const project = resolveChatProject(header.workspaceIdentifier, header.workspaceId, snapshot.manifests);
            if (!project) {
                continue;
            }
            const manifest = snapshot.manifests.find(item => item.id === (header.workspaceIdentifier?.id || header.workspaceId));
            if (manifest?.kind === 'workspace' || isWorkspaceFileUri(project.uri)) {
                uris.set(project.id, project.uri);
            }
        }

        const openFile = vscode.workspace.workspaceFile?.toString();
        const openId = openFile ? normalizeProjectKey(openFile) : undefined;
        if (openFile && openId) {
            uris.set(openId, openFile);
        }

        const memberships: WorkspaceMembership[] = [];
        for (const [workspaceId, uri] of uris) {
            const folders = openId && workspaceId === openId
                ? this.workspaceProjects()
                : (await readWorkspaceFolders(uri, remoteUri => this.readRemoteWorkspace(remoteUri))).map(folder => ({
                    id: normalizeProjectKey(folder.uri),
                    label: folder.label,
                    uri: folder.uri,
                }));
            memberships.push({
                workspaceId,
                label: projectLabelFromUri(uri),
                uri,
                folders,
            });
        }
        return memberships;
    }

    private async readRemoteWorkspace(uri: string): Promise<string | undefined> {
        try {
            const bytes = await vscode.workspace.fs.readFile(vscode.Uri.parse(uri));
            return Buffer.from(bytes).toString('utf8');
        } catch {
            return undefined;
        }
    }

    private readState(): UiState {
        const stored = this.context.workspaceState.get<Partial<UiState>>(STATE_KEY);
        return this.normalizeUi(stored);
    }

    private readPinnedUi(): PinnedUiState {
        return normalizePinnedUiState(this.context.workspaceState.get<Partial<PinnedUiState>>(PINNED_UI_KEY));
    }

    private readPins(): PinnedItem[] {
        return normalizePins(this.context.workspaceState.get(PINS_KEY));
    }

    private readPinnedLayout(): PinnedLayout {
        return normalizePinnedLayout(this.context.globalState.get<Partial<PinnedLayout>>(PINNED_LAYOUT_KEY));
    }

    private normalizeUi(value: Record<string, unknown> | Partial<UiState> | undefined): UiState {
        return normalizeUiState(value, vscode.workspace.workspaceFolders?.length ?? 0);
    }

    private pruneStoredPins(): void {
        const next = prunePins(this.pins, this.catalog);
        if (next.length === this.pins.length && next.every((pin, index) => pinKey(pin.kind, pin.id) === pinKey(this.pins[index].kind, this.pins[index].id))) {
            return;
        }
        this.pins = next;
        this.savePins();
    }

    private savePins(): void {
        const snapshot = this.pins;
        this.saveQueue = this.saveQueue
            .then(() => this.context.workspaceState.update(PINS_KEY, snapshot))
            .then(() => undefined, () => undefined);
        void this.saveQueue;
    }

    private startWatching(): void {
        if (this.watchers.length > 0 || this.fsWatchers.length > 0) {
            return;
        }

        const planGlob = new vscode.RelativePattern(getGlobalPlansDir(), '*.plan.md');
        const planWatcher = vscode.workspace.createFileSystemWatcher(planGlob);
        planWatcher.onDidChange(() => this.scheduleRefresh());
        planWatcher.onDidCreate(() => this.scheduleRefresh());
        planWatcher.onDidDelete(() => this.scheduleRefresh());
        this.watchers.push(planWatcher);

        for (const folder of vscode.workspace.workspaceFolders ?? []) {
            const workspaceWatcher = vscode.workspace.createFileSystemWatcher(
                new vscode.RelativePattern(folder, '.cursor/plans/**/*.plan.md'),
            );
            workspaceWatcher.onDidChange(() => this.scheduleRefresh());
            workspaceWatcher.onDidCreate(() => this.scheduleRefresh());
            workspaceWatcher.onDidDelete(() => this.scheduleRefresh());
            this.watchers.push(workspaceWatcher);
        }

        this.watchOpenWorkspaceFile();
        this.watchDbFile(getGlobalDbPath());
        this.watchDbFile(`${getGlobalDbPath()}-wal`);
        this.watchDirectory(getGlobalStorageDir());
        this.watchDirectory(getGlobalPlansDir());
    }

    private watchOpenWorkspaceFile(): void {
        const workspaceFile = vscode.workspace.workspaceFile;
        if (!workspaceFile) {
            return;
        }
        if (workspaceFile.scheme === 'file') {
            this.watchDbFile(workspaceFile.fsPath);
            return;
        }
        const watcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(
                vscode.Uri.joinPath(workspaceFile, '..'),
                path.posix.basename(workspaceFile.path),
            ),
        );
        watcher.onDidChange(() => this.scheduleRefresh());
        watcher.onDidCreate(() => this.scheduleRefresh());
        watcher.onDidDelete(() => this.scheduleRefresh());
        this.watchers.push(watcher);
    }

    private watchDbFile(filePath: string): void {
        try {
            const watcher = fs.watch(filePath, () => this.scheduleRefresh());
            this.fsWatchers.push(watcher);
        } catch {
            // File may not exist yet; directory watcher still covers replacements.
        }
    }

    private watchDirectory(dir: string): void {
        try {
            if (!fs.existsSync(dir)) {
                return;
            }
            const watcher = fs.watch(dir, () => this.scheduleRefresh());
            this.fsWatchers.push(watcher);
        } catch {
            // Ignore watcher failures; the next panel reveal still refreshes.
        }
    }

    private scheduleRefresh(): void {
        if (!this.view?.visible) {
            return;
        }
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
        }
        this.refreshTimer = setTimeout(() => {
            this.refreshTimer = undefined;
            void this.refresh();
        }, 500);
    }

    private stopWatching(): void {
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
            this.refreshTimer = undefined;
        }
        for (const watcher of this.watchers) {
            watcher.dispose();
        }
        this.watchers = [];
        for (const watcher of this.fsWatchers) {
            watcher.close();
        }
        this.fsWatchers = [];
    }

    private buildHtml(webview: vscode.Webview): string {
        const nonce = getNonce();
        const csp = [
            `default-src 'none'`,
            `style-src 'unsafe-inline'`,
            `script-src 'nonce-${nonce}'`,
        ].join('; ');
        return HISTORY_VIEW_TEMPLATE
            .replace('{{CSP}}', csp)
            .replace('{{NONCE}}', nonce);
    }
}

function samePins(left: PinnedItem[], right: PinnedItem[]): boolean {
    return left.length === right.length
        && left.every((pin, index) => pinKey(pin.kind, pin.id) === pinKey(right[index].kind, right[index].id));
}

function getNonce(): string {
    let text = '';
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return text;
}
