export type ViewMode = 'plans' | 'chats';
export type SortField = 'name' | 'modified' | 'completed' | 'archived';
export type SortDirection = 'asc' | 'desc';
export type FilterMode = 'current' | 'workspace' | 'all';

export interface ProjectRef {
    id: string;
    label: string;
    uri: string;
}

export interface ChatRecord {
    id: string;
    title: string;
    modifiedAt: number;
    archived: boolean;
    projectId?: string;
    projectLabel?: string;
    projectUri?: string;
}

export interface PlanRecord {
    id: string;
    title: string;
    modifiedAt: number;
    completed: boolean;
    uri: string;
    projectId?: string;
    projectLabel?: string;
    projectUri?: string;
    chatIds: string[];
}

export interface Catalog {
    plans: PlanRecord[];
    chats: ChatRecord[];
    projects: ProjectRef[];
}

export interface TreeChild {
    kind: 'plan' | 'chat';
    id: string;
    title: string;
    modifiedAt: number;
    completed?: boolean;
    archived?: boolean;
    uri?: string;
}

export interface TreeRoot {
    kind: 'plan' | 'chat';
    id: string;
    title: string;
    modifiedAt: number;
    completed?: boolean;
    archived?: boolean;
    uri?: string;
    projectId?: string;
    projectLabel?: string;
    children: TreeChild[];
}

export interface ProjectGroup {
    id: string;
    label: string;
    remote: boolean;
    modifiedAt: number;
    roots: TreeRoot[];
}

export interface UiState {
    view: ViewMode;
    filterMode: FilterMode;
    selectedProjectIds: string[];
    sortField: SortField;
    sortDirection: SortDirection;
    plansSortField: SortField;
    plansSortDirection: SortDirection;
    chatsSortField: SortField;
    chatsSortDirection: SortDirection;
    search: string;
}

export interface UriLike {
    scheme?: string;
    authority?: string;
    path?: string;
    fsPath?: string;
    external?: string;
}

export interface WorkspaceIdentifier {
    id?: string;
    uri?: UriLike;
    configPath?: UriLike;
}

export interface ComposerHeaderRow {
    composerId: string;
    workspaceId: string;
    createdAt: number;
    lastUpdatedAt: number;
    isArchived: number;
    isSubagent: number;
    name: string;
    isDraft: boolean;
    workspaceIdentifier?: WorkspaceIdentifier;
}

export interface PlanRegistryEntry {
    id: string;
    name: string;
    uri?: UriLike;
    createdBy?: string;
    editedBy?: string[];
    referencedBy?: string[];
    builtBy?: Record<string, string[]>;
    lastUpdatedAt?: number;
    createdAt?: number;
}

export interface OfsPlanLink {
    composerId: string;
    planUri: string;
}

export interface WorkspaceManifest {
    id: string;
    uri: string;
    kind: 'folder' | 'workspace';
}

export interface PlanFileRecord {
    id: string;
    title: string;
    uri: string;
    fsPath?: string;
    modifiedAt: number;
    completed: boolean;
}

export interface EditorSnapshot {
    headers: ComposerHeaderRow[];
    planRegistry: Record<string, PlanRegistryEntry>;
    ofsPlanLinks: OfsPlanLink[];
    manifests: WorkspaceManifest[];
}
