import { Catalog, FilterMode, TreeRoot, UiState } from './types';
import { normalizeProjectKey } from './project';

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
        search: '',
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
