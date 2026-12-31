import { Catalog, FilterMode, SortDirection, SortField, TreeRoot, UiState } from './types';
import { normalizeProjectKey } from './project';
import { parseSortDirection, parseSortField } from './sort';

export interface FilterContext {
    currentProjectIds: string[];
    workspaceProjectIds: string[];
    workspaceFileId?: string;
}

export function defaultUiState(_workspaceFolderCount = 0): UiState {
    return {
        view: 'plans',
        filterMode: 'current',
        sortField: 'modified',
        sortDirection: 'desc',
        plansSortField: 'modified',
        plansSortDirection: 'desc',
        chatsSortField: 'modified',
        chatsSortDirection: 'desc',
        search: '',
        searchContent: false,
        matchCase: false,
        matchWholeWord: false,
    };
}

export function normalizeUiState(
    value: Record<string, unknown> | Partial<UiState> | undefined,
    workspaceFolderCount: number,
): UiState {
    const defaults = defaultUiState(workspaceFolderCount);
    const source = value ?? {};
    const view = source.view === 'chats' ? 'chats' : 'plans';
    const legacyField = parseSortField(source.sortField);
    const legacyDirection = parseSortDirection(source.sortDirection);
    const hasPlansSort = source.plansSortField !== undefined || source.plansSortDirection !== undefined;
    const hasChatsSort = source.chatsSortField !== undefined || source.chatsSortDirection !== undefined;

    let plansSortField: SortField;
    let plansSortDirection: SortDirection;
    if (hasPlansSort) {
        plansSortField = parseSortField(source.plansSortField ?? defaults.plansSortField);
        plansSortDirection = parseSortDirection(source.plansSortDirection ?? defaults.plansSortDirection);
    } else if (view === 'plans') {
        plansSortField = legacyField;
        plansSortDirection = legacyDirection;
    } else {
        plansSortField = defaults.plansSortField;
        plansSortDirection = defaults.plansSortDirection;
    }

    let chatsSortField: SortField;
    let chatsSortDirection: SortDirection;
    if (hasChatsSort) {
        chatsSortField = parseSortField(source.chatsSortField ?? defaults.chatsSortField);
        chatsSortDirection = parseSortDirection(source.chatsSortDirection ?? defaults.chatsSortDirection);
    } else if (view === 'chats') {
        chatsSortField = legacyField;
        chatsSortDirection = legacyDirection;
    } else {
        chatsSortField = defaults.chatsSortField;
        chatsSortDirection = defaults.chatsSortDirection;
    }
    if (plansSortField === 'archived') {
        plansSortField = 'modified';
        plansSortDirection = 'desc';
    }
    if (chatsSortField === 'completed') {
        chatsSortField = 'modified';
        chatsSortDirection = 'desc';
    }

    return {
        view,
        filterMode: parseFilterMode(source.filterMode ?? defaults.filterMode),
        sortField: view === 'chats' ? chatsSortField : plansSortField,
        sortDirection: view === 'chats' ? chatsSortDirection : plansSortDirection,
        plansSortField,
        plansSortDirection,
        chatsSortField,
        chatsSortDirection,
        search: typeof source.search === 'string' ? source.search : '',
        searchContent: source.searchContent === true,
        matchCase: source.matchCase === true,
        matchWholeWord: source.matchWholeWord === true,
    };
}

export interface SearchOptions {
    matchCase?: boolean;
    matchWholeWord?: boolean;
}

export function textMatches(haystack: string, query: string, options: SearchOptions = {}): boolean {
    const needle = query.trim();
    if (!needle) {
        return true;
    }
    const source = options.matchCase ? haystack : haystack.toLowerCase();
    const target = options.matchCase ? needle : needle.toLowerCase();
    if (!options.matchWholeWord) {
        return source.includes(target);
    }
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}(?=$|[^\\p{L}\\p{N}_])`, 'u').test(source);
}

export function resolveFilterContext(
    workspaceFolderUris: string[],
    workspaceFileUri?: string,
    platform: NodeJS.Platform = process.platform,
): FilterContext {
    const ids = workspaceFolderUris.map(uri => normalizeProjectKey(uri, platform)).filter(Boolean);
    return {
        currentProjectIds: ids,
        workspaceProjectIds: ids,
        workspaceFileId: workspaceFileUri ? normalizeProjectKey(workspaceFileUri, platform) : undefined,
    };
}

export function allowedProjectIds(
    state: Pick<UiState, 'filterMode'>,
    context: FilterContext,
): string[] | undefined {
    if (state.filterMode === 'all') {
        return undefined;
    }
    return context.currentProjectIds;
}

export function matchesProjectFilter(
    projectId: string | undefined,
    state: Pick<UiState, 'filterMode'>,
    context: FilterContext,
    workspaceId?: string,
): boolean {
    const allowed = allowedProjectIds(state, context);
    if (!allowed) {
        return true;
    }
    if (projectId && allowed.includes(projectId)) {
        return true;
    }
    if (context.workspaceFileId && projectId === context.workspaceFileId) {
        return true;
    }
    return Boolean(context.workspaceFileId && workspaceId === context.workspaceFileId);
}

export function filterCatalog(
    catalog: Catalog,
    state: Pick<UiState, 'filterMode'>,
    context: FilterContext,
): Catalog {
    return {
        plans: catalog.plans.filter(plan => matchesProjectFilter(plan.projectId, state, context, plan.workspaceId)),
        chats: catalog.chats.filter(chat => matchesProjectFilter(chat.projectId, state, context, chat.workspaceId)),
        projects: catalog.projects,
    };
}

export function contentKey(kind: TreeRoot['kind'], id: string): string {
    return `${kind}:${id}`;
}

export function searchRoots(
    roots: TreeRoot[],
    query: string,
    contentById?: ReadonlyMap<string, string>,
    options: SearchOptions = {},
): TreeRoot[] {
    if (!query.trim()) {
        return roots;
    }
    return roots.filter(root => {
        if (textMatches(root.title, query, options)) {
            return true;
        }
        if (!contentById) {
            return false;
        }
        const content = contentById.get(contentKey(root.kind, root.id));
        return typeof content === 'string' && textMatches(content, query, options);
    });
}

export function parseFilterMode(value: unknown): FilterMode {
    return value === 'all' ? 'all' : 'current';
}
