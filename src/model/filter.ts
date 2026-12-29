import { Catalog, FilterMode, SortDirection, SortField, TreeRoot, UiState } from './types';
import { normalizeProjectKey } from './project';
import { parseSortDirection, parseSortField } from './sort';

export interface FilterContext {
    currentProjectIds: string[];
    workspaceProjectIds: string[];
    workspaceFileId?: string;
}

export function defaultUiState(workspaceFolderCount: number): UiState {
    return {
        view: 'plans',
        filterMode: workspaceFolderCount > 1 ? 'workspace' : 'current',
        selectedProjectIds: [],
        sortField: 'modified',
        sortDirection: 'desc',
        plansSortField: 'modified',
        plansSortDirection: 'desc',
        chatsSortField: 'modified',
        chatsSortDirection: 'desc',
        search: '',
    };
}

export function normalizeUiState(
    value: Record<string, unknown> | Partial<UiState> | undefined,
    workspaceFolderCount: number,
): UiState {
    const defaults = defaultUiState(workspaceFolderCount);
    const source = value ?? {};
    const view = source.view === 'chats' ? 'chats' : 'plans';
    const selected = Array.isArray(source.selectedProjectIds)
        ? source.selectedProjectIds.filter((item): item is string => typeof item === 'string')
        : defaults.selectedProjectIds;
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
        selectedProjectIds: selected,
        sortField: view === 'chats' ? chatsSortField : plansSortField,
        sortDirection: view === 'chats' ? chatsSortDirection : plansSortDirection,
        plansSortField,
        plansSortDirection,
        chatsSortField,
        chatsSortDirection,
        search: typeof source.search === 'string' ? source.search : '',
    };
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

export function allowedProjectIds(state: UiState, context: FilterContext): string[] | undefined {
    if (state.filterMode === 'all') {
        return undefined;
    }
    if (state.filterMode === 'workspace') {
        return state.selectedProjectIds.length > 0 ? state.selectedProjectIds : context.workspaceProjectIds;
    }
    return context.currentProjectIds;
}

export function matchesProjectFilter(
    projectId: string | undefined,
    state: UiState,
    context: FilterContext,
): boolean {
    const allowed = allowedProjectIds(state, context);
    if (!allowed) {
        return true;
    }
    if (!projectId) {
        return false;
    }
    if (allowed.includes(projectId)) {
        return true;
    }
    return Boolean(context.workspaceFileId && projectId === context.workspaceFileId);
}

export function filterCatalog(catalog: Catalog, state: UiState, context: FilterContext): Catalog {
    return {
        plans: catalog.plans.filter(plan => matchesProjectFilter(plan.projectId, state, context)),
        chats: catalog.chats.filter(chat => matchesProjectFilter(chat.projectId, state, context)),
        projects: catalog.projects,
    };
}

export function searchRoots(roots: TreeRoot[], query: string): TreeRoot[] {
    const needle = query.trim().toLowerCase();
    if (!needle) {
        return roots;
    }
    return roots.filter(root => root.title.toLowerCase().includes(needle));
}

export function parseFilterMode(value: unknown): FilterMode {
    return value === 'workspace' || value === 'all' || value === 'current' ? value : 'current';
}
