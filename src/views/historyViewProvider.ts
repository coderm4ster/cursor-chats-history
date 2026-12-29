import * as fs from 'fs';
import * as vscode from 'vscode';
import { HISTORY_VIEW_TEMPLATE } from '../html/historyViewTemplate';
import { readCursorSnapshot } from '../cursor/db';
import { openCursorChat } from '../cursor/open';
import { collectPlanFiles } from '../cursor/plans';
import { getGlobalDbPath, getGlobalPlansDir, getGlobalStorageDir } from '../cursor/paths';
import { buildCatalog, buildTree } from '../model/catalog';
import {
    defaultUiState,
    filterCatalog,
    parseFilterMode,
    resolveFilterContext,
    searchRoots,
} from '../model/filter';
import { groupRootsByProject } from '../model/group';
import { normalizeProjectKey, projectLabelFromUri } from '../model/project';
import { parseSortDirection, parseSortField, sortRoots } from '../model/sort';
import { Catalog, ProjectRef, UiState } from '../model/types';

const STATE_KEY = 'cursorChatsHistory.ui';

export class HistoryViewProvider implements vscode.WebviewViewProvider {
    private view: vscode.WebviewView | undefined;
    private catalog: Catalog = { plans: [], chats: [], projects: [] };
    private ui: UiState;
    private error = '';
    private refreshTimer: NodeJS.Timeout | undefined;
    private watchers: vscode.Disposable[] = [];
    private fsWatchers: fs.FSWatcher[] = [];

    constructor(private readonly context: vscode.ExtensionContext) {
        this.ui = this.readState();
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

    async refresh(): Promise<void> {
        try {
            const snapshot = await readCursorSnapshot();
            const planFiles = await collectPlanFiles(snapshot.planRegistry);
            this.catalog = buildCatalog({ ...snapshot, planFiles, globalPlansDir: getGlobalPlansDir() });
            this.error = '';
        } catch (error) {
            this.catalog = { plans: [], chats: [], projects: [] };
            this.error = error instanceof Error ? error.message : String(error);
        }
        this.postHydrate();
    }

    private async onMessage(message: Record<string, unknown>): Promise<void> {
        switch (message.type) {
            case 'ready':
                await this.refresh();
                break;
            case 'uiChanged':
                this.ui = this.normalizeUi(message);
                await this.context.workspaceState.update(STATE_KEY, this.ui);
                this.postHydrate();
                break;
            case 'open':
                await this.openItem(message);
                break;
        }
    }

    private postHydrate(): void {
        if (!this.view) {
            return;
        }
        const context = this.currentFilterContext();
        if (this.ui.filterMode === 'workspace' && this.ui.selectedProjectIds.length === 0) {
            this.ui.selectedProjectIds = [...context.workspaceProjectIds];
        }
        const filtered = filterCatalog(this.catalog, this.ui, context);
        const roots = searchRoots(
            sortRoots(buildTree(filtered, this.ui.view), this.ui.sortField, this.ui.sortDirection),
            this.ui.search,
        );
        const groupByProject = this.ui.filterMode === 'all'
            || (vscode.workspace.workspaceFolders?.length ?? 0) > 1;
        const groups = groupByProject
            ? groupRootsByProject(roots, this.ui.sortField, this.ui.sortDirection)
            : [];
        void this.view.webview.postMessage({
            type: 'hydrate',
            state: this.ui,
            roots,
            groups,
            groupByProject,
            workspaceProjects: this.workspaceProjects(),
            error: this.error,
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
                await vscode.commands.executeCommand('vscode.open', vscode.Uri.parse(uri));
            } catch (error) {
                const text = error instanceof Error ? error.message : String(error);
                void vscode.window.showErrorMessage(`Could not open plan: ${text}`);
            }
            return;
        }
        if (kind === 'chat' && typeof message.id === 'string') {
            try {
                await openCursorChat(message.id, (command, ...args) =>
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

    private readState(): UiState {
        const stored = this.context.workspaceState.get<Partial<UiState>>(STATE_KEY);
        const defaults = defaultUiState(vscode.workspace.workspaceFolders?.length ?? 0);
        return this.normalizeUi({ ...defaults, ...stored });
    }

    private normalizeUi(value: Record<string, unknown> | Partial<UiState>): UiState {
        const defaults = defaultUiState(vscode.workspace.workspaceFolders?.length ?? 0);
        const selected = Array.isArray(value.selectedProjectIds)
            ? value.selectedProjectIds.filter((item): item is string => typeof item === 'string')
            : defaults.selectedProjectIds;
        return {
            view: value.view === 'chats' ? 'chats' : 'plans',
            filterMode: parseFilterMode(value.filterMode ?? defaults.filterMode),
            selectedProjectIds: selected,
            sortField: parseSortField(value.sortField),
            sortDirection: parseSortDirection(value.sortDirection),
            search: typeof value.search === 'string' ? value.search : '',
        };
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

        this.watchDbFile(getGlobalDbPath());
        this.watchDbFile(`${getGlobalDbPath()}-wal`);
        this.watchDirectory(getGlobalStorageDir());
        this.watchDirectory(getGlobalPlansDir());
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

function getNonce(): string {
    let text = '';
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return text;
}
