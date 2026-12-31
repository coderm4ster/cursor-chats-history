export type ViewMode = 'plans' | 'chats';
export type SortField = 'name' | 'modified' | 'completed' | 'archived';
export type SortDirection = 'asc' | 'desc';
export type FilterMode = 'current' | 'all';
export type GroupMode = 'flat' | 'projects' | 'all';
export type PinKind = 'plan' | 'chat';
export type PinnedLayoutMode = 'auto' | 'manual';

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
    workspaceId?: string;
    workspaceLabel?: string;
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
    workspaceId?: string;
    workspaceLabel?: string;
    chatIds: string[];
    content: string;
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
    workspaceId?: string;
    workspaceLabel?: string;
    children: TreeChild[];
}

export interface ProjectGroup {
    id: string;
    label: string;
    remote: boolean;
    workspace?: boolean;
    modifiedAt: number;
    roots: TreeRoot[];
    groups?: ProjectGroup[];
}

export interface UiState {
    view: ViewMode;
    filterMode: FilterMode;
    sortField: SortField;
    sortDirection: SortDirection;
    plansSortField: SortField;
    plansSortDirection: SortDirection;
    chatsSortField: SortField;
    chatsSortDirection: SortDirection;
    search: string;
    searchContent: boolean;
    matchCase: boolean;
    matchWholeWord: boolean;
}

export interface PinnedItem {
    kind: PinKind;
    id: string;
}

export interface PinnedUiState {
    filterMode: FilterMode;
    sortField: SortField;
    sortDirection: SortDirection;
    search: string;
    searchContent: boolean;
    matchCase: boolean;
    matchWholeWord: boolean;
}

export interface PinnedLayout {
    mode: PinnedLayoutMode;
    height: number;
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
    trackedRepoPaths?: string[];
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

export interface OfsFileLink {
    composerId: string;
    fileUri: string;
}

export interface WorkspaceManifest {
    id: string;
    uri: string;
    kind: 'folder' | 'workspace';
}

export interface WorkspaceFolderMember {
    uri: string;
    label: string;
}

export interface WorkspaceMembership {
    workspaceId: string;
    label: string;
    uri: string;
    folders: ProjectRef[];
}

export interface PlanFileRecord {
    id: string;
    title: string;
    uri: string;
    fsPath?: string;
    modifiedAt: number;
    completed: boolean;
    content?: string;
}

export interface EditorSnapshot {
    headers: ComposerHeaderRow[];
    planRegistry: Record<string, PlanRegistryEntry>;
    ofsPlanLinks: OfsPlanLink[];
    ofsFileLinks: OfsFileLink[];
    manifests: WorkspaceManifest[];
}
