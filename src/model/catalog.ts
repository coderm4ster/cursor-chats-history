import {
    ChatRecord,
    Catalog,
    ComposerHeaderRow,
    OfsPlanLink,
    PlanFileRecord,
    PlanRecord,
    PlanRegistryEntry,
    TreeChild,
    TreeRoot,
    ViewMode,
    WorkspaceManifest,
} from './types';
import {
    collectProjects,
    isInsideGlobalPlansDir,
    isWorkspacePlansUri,
    planMatchKey,
    planUriFromRegistry,
    resolveChatProject,
    toResolved,
    workspaceRootFromPlanUri,
} from './project';

export interface CatalogInput {
    headers: ComposerHeaderRow[];
    planRegistry: Record<string, PlanRegistryEntry>;
    ofsPlanLinks: OfsPlanLink[];
    manifests: WorkspaceManifest[];
    planFiles: PlanFileRecord[];
    globalPlansDir: string;
    platform?: NodeJS.Platform;
}

export function relatedChatIds(entry: PlanRegistryEntry | undefined, extra: string[] = []): string[] {
    const ids = new Set<string>();
    if (entry?.createdBy) {
        ids.add(entry.createdBy);
    }
    for (const id of entry?.editedBy ?? []) {
        ids.add(id);
    }
    for (const id of entry?.referencedBy ?? []) {
        ids.add(id);
    }
    for (const id of Object.keys(entry?.builtBy ?? {})) {
        ids.add(id);
    }
    for (const id of extra) {
        ids.add(id);
    }
    return [...ids];
}

export function buildCatalog(input: CatalogInput): Catalog {
    const platform = input.platform ?? process.platform;
    const chats = buildChats(input.headers, input.manifests, platform);
    const chatById = new Map(chats.map(chat => [chat.id, chat]));
    const filesByKey = indexPlanFiles(input.planFiles, platform);
    const ofsByPlan = indexOfsLinks(input.ofsPlanLinks, platform);
    const plans: PlanRecord[] = [];
    const seen = new Set<string>();

    for (const entry of Object.values(input.planRegistry)) {
        const uri = planUriFromRegistry(entry.uri) || '';
        const file = findPlanFile(filesByKey, uri, entry.id, platform);
        if (!file) {
            continue;
        }
        const plan = toPlanRecord(entry, file, uri, chatById, ofsByPlan, platform, input.globalPlansDir);
        plans.push(plan);
        seen.add(plan.id);
        if (file) {
            seen.add(file.id);
        }
    }

    for (const file of input.planFiles) {
        if (seen.has(file.id) || plans.some(plan => planMatchKey(plan.uri, platform) === planMatchKey(file.uri, platform))) {
            continue;
        }
        const extraChats = ofsByPlan.get(planMatchKey(file.uri, platform)) ?? [];
        plans.push(toPlanRecord(undefined, file, file.uri, chatById, ofsByPlan, platform, input.globalPlansDir, extraChats));
        seen.add(file.id);
    }

    const visibleChatIds = new Set(chats.map(chat => chat.id));
    for (const plan of plans) {
        plan.chatIds = plan.chatIds.filter(id => visibleChatIds.has(id));
    }

    const projects = collectProjects([
        ...chats.map(chat => chat.projectId && chat.projectUri
            ? { id: chat.projectId, label: chat.projectLabel || chat.projectId, uri: chat.projectUri }
            : undefined),
        ...plans.map(plan => plan.projectId && plan.projectUri
            ? { id: plan.projectId, label: plan.projectLabel || plan.projectId, uri: plan.projectUri }
            : undefined),
        ...input.manifests.map(manifest => toResolved(manifest.uri, platform)),
    ]);

    return { plans, chats, projects };
}

export function buildTree(catalog: Catalog, view: ViewMode): TreeRoot[] {
    const chatById = new Map(catalog.chats.map(chat => [chat.id, chat]));

    if (view === 'plans') {
        return catalog.plans.map(plan => ({
            kind: 'plan' as const,
            id: plan.id,
            title: plan.title,
            modifiedAt: plan.modifiedAt,
            completed: plan.completed,
            uri: plan.uri,
            projectId: plan.projectId,
            projectLabel: plan.projectLabel,
            children: sortChildren(
                plan.chatIds
                    .map(id => chatById.get(id))
                    .filter((chat): chat is ChatRecord => Boolean(chat))
                    .map(chat => chatToChild(chat)),
            ),
        }));
    }

    return catalog.chats.map(chat => ({
        kind: 'chat' as const,
        id: chat.id,
        title: chat.title,
        modifiedAt: chat.modifiedAt,
        archived: chat.archived,
        projectId: chat.projectId,
        projectLabel: chat.projectLabel,
        children: sortChildren(
            catalog.plans
                .filter(plan => plan.chatIds.includes(chat.id))
                .map(plan => planToChild(plan)),
        ),
    }));
}

function buildChats(
    headers: ComposerHeaderRow[],
    manifests: WorkspaceManifest[],
    platform: NodeJS.Platform,
): ChatRecord[] {
    const chats: ChatRecord[] = [];
    for (const header of headers) {
        if (header.isSubagent || header.isDraft || !header.name.trim()) {
            continue;
        }
        const project = resolveChatProject(header.workspaceIdentifier, header.workspaceId, manifests, platform);
        chats.push({
            id: header.composerId,
            title: header.name.trim(),
            modifiedAt: header.lastUpdatedAt || header.createdAt,
            archived: Boolean(header.isArchived),
            projectId: project?.id,
            projectLabel: project?.label,
            projectUri: project?.uri,
        });
    }
    return chats;
}

function toPlanRecord(
    entry: PlanRegistryEntry | undefined,
    file: PlanFileRecord | undefined,
    uri: string,
    chatById: Map<string, ChatRecord>,
    ofsByPlan: Map<string, string[]>,
    platform: NodeJS.Platform,
    globalPlansDir: string,
    extraChats: string[] = [],
): PlanRecord {
    const planUri = file?.uri || uri;
    const ofs = ofsByPlan.get(planMatchKey(planUri, platform)) ?? extraChats;
    const chatIds = relatedChatIds(entry, ofs);
    const createdBy = entry?.createdBy ? chatById.get(entry.createdBy) : undefined;
    const relatedChats = chatIds
        .map(id => chatById.get(id))
        .filter((chat): chat is ChatRecord => Boolean(chat));
    const project = resolvePlanProject(createdBy, relatedChats, planUri, platform, globalPlansDir);

    return {
        id: entry?.id || file?.id || planUri,
        title: file?.title || entry?.name || planUri,
        modifiedAt: entry?.lastUpdatedAt || file?.modifiedAt || 0,
        completed: file?.completed ?? false,
        uri: planUri,
        projectId: project?.id,
        projectLabel: project?.label,
        projectUri: project?.uri,
        chatIds,
    };
}

function resolvePlanProject(
    createdBy: ChatRecord | undefined,
    relatedChats: ChatRecord[],
    planUri: string,
    platform: NodeJS.Platform,
    globalPlansDir: string,
): { id: string; label: string; uri: string } | undefined {
    const fromCreatedBy = projectFromChat(createdBy);
    if (fromCreatedBy) {
        return fromCreatedBy;
    }
    for (const chat of relatedChats) {
        const fromRelated = projectFromChat(chat);
        if (fromRelated) {
            return fromRelated;
        }
    }
    if (planUri && isWorkspacePlansUri(planUri) && !isInsideGlobalPlansDir(planUri, globalPlansDir, platform)) {
        const root = workspaceRootFromPlanUri(planUri);
        if (root) {
            return toResolved(root, platform);
        }
    }
    return undefined;
}

function projectFromChat(
    chat: ChatRecord | undefined,
): { id: string; label: string; uri: string } | undefined {
    if (!chat?.projectId || !chat.projectUri) {
        return undefined;
    }
    return {
        id: chat.projectId,
        label: chat.projectLabel || chat.projectId,
        uri: chat.projectUri,
    };
}

function indexPlanFiles(files: PlanFileRecord[], platform: NodeJS.Platform): Map<string, PlanFileRecord> {
    const map = new Map<string, PlanFileRecord>();
    for (const file of files) {
        map.set(file.id, file);
        map.set(planMatchKey(file.uri, platform), file);
        if (file.fsPath) {
            map.set(planMatchKey(file.fsPath, platform), file);
        }
    }
    return map;
}

function findPlanFile(
    filesByKey: Map<string, PlanFileRecord>,
    uri: string,
    id: string,
    platform: NodeJS.Platform,
): PlanFileRecord | undefined {
    return filesByKey.get(id) || (uri ? filesByKey.get(planMatchKey(uri, platform)) : undefined);
}

function indexOfsLinks(links: OfsPlanLink[], platform: NodeJS.Platform): Map<string, string[]> {
    const map = new Map<string, string[]>();
    for (const link of links) {
        const key = planMatchKey(link.planUri, platform);
        const list = map.get(key) ?? [];
        if (!list.includes(link.composerId)) {
            list.push(link.composerId);
        }
        map.set(key, list);
    }
    return map;
}

function sortChildren(children: TreeChild[]): TreeChild[] {
    return [...children].sort((a, b) => b.modifiedAt - a.modifiedAt || a.title.localeCompare(b.title));
}

function chatToChild(chat: ChatRecord): TreeChild {
    return {
        kind: 'chat',
        id: chat.id,
        title: chat.title,
        modifiedAt: chat.modifiedAt,
        archived: chat.archived,
    };
}

function planToChild(plan: PlanRecord): TreeChild {
    return {
        kind: 'plan',
        id: plan.id,
        title: plan.title,
        modifiedAt: plan.modifiedAt,
        completed: plan.completed,
        uri: plan.uri,
    };
}

