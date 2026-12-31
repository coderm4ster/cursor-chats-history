import { ProjectGroup, SortDirection, SortField, TreeRoot, WorkspaceMembership } from './types';

const NO_PROJECT_ID = 'no-project';
const NO_PROJECT_LABEL = 'No project';

export function groupRootsByProject(
    roots: TreeRoot[],
    field: SortField,
    direction: SortDirection,
    workspaceIds: Iterable<string> = [],
): ProjectGroup[] {
    if (!roots.length) {
        return [];
    }

    const workspaceIdSet = new Set(workspaceIds);
    const groups = new Map<string, ProjectGroup>();
    const labeled = new Set<string>();

    for (const root of roots) {
        const id = root.projectId?.trim() ? root.projectId : NO_PROJECT_ID;
        let group = groups.get(id);
        if (!group) {
            const workspace = workspaceIdSet.has(id) || Boolean(root.workspaceId && root.workspaceId === id);
            group = {
                id,
                label: workspace ? (root.workspaceLabel?.trim() || groupLabel(id, root)) : groupLabel(id, root),
                remote: isRemoteProjectId(id),
                workspace,
                modifiedAt: 0,
                roots: [],
            };
            groups.set(id, group);
            if (id !== NO_PROJECT_ID && (root.projectLabel?.trim() || root.workspaceLabel?.trim())) {
                labeled.add(id);
            }
        } else if (id !== NO_PROJECT_ID && !labeled.has(id) && root.projectLabel?.trim()) {
            group.label = root.projectLabel;
            labeled.add(id);
        }

        group.roots.push(root);
        group.modifiedAt = Math.max(group.modifiedAt, latestModifiedAt(root));
    }

    return sortGroups([...groups.values()], field, direction);
}

export function groupRootsForOpenWorkspace(
    roots: TreeRoot[],
    field: SortField,
    direction: SortDirection,
    membership: WorkspaceMembership,
): ProjectGroup[] {
    if (!roots.length) {
        return [];
    }
    if (membership.folders.length <= 1) {
        const folder = membership.folders[0];
        return [{
            id: folder?.id || membership.workspaceId,
            label: folder?.label || membership.label,
            remote: isRemoteProjectId(folder?.id || membership.workspaceId),
            modifiedAt: Math.max(0, ...roots.map(latestModifiedAt)),
            roots,
        }];
    }

    const memberIds = new Set(membership.folders.map(folder => folder.id));
    const workspaceLevel: TreeRoot[] = [];
    const nestedRoots: TreeRoot[] = [];
    for (const root of roots) {
        if (root.projectId && memberIds.has(root.projectId)) {
            nestedRoots.push(root);
        } else {
            workspaceLevel.push(root);
        }
    }
    const nestedGroups = groupRootsByProject(nestedRoots, field, direction).map(group => ({
        ...group,
        id: `${membership.workspaceId}::${group.id}`,
    }));
    return [{
        id: membership.workspaceId,
        label: membership.label,
        remote: isRemoteProjectId(membership.workspaceId),
        workspace: true,
        modifiedAt: Math.max(0, ...roots.map(latestModifiedAt)),
        roots: workspaceLevel,
        groups: nestedGroups,
    }];
}

export function groupRootsForAllProjects(
    roots: TreeRoot[],
    field: SortField,
    direction: SortDirection,
    memberships: WorkspaceMembership[],
): ProjectGroup[] {
    if (!roots.length) {
        return [];
    }

    const membershipById = new Map(memberships.map(item => [item.workspaceId, item]));
    const nestedWorkspaceIds = new Set(
        memberships.filter(item => item.folders.length > 1).map(item => item.workspaceId),
    );
    const topLevel: TreeRoot[] = [];
    const workspaceRoots = new Map<string, TreeRoot[]>();

    for (const root of roots) {
        if (root.workspaceId && nestedWorkspaceIds.has(root.workspaceId)) {
            const list = workspaceRoots.get(root.workspaceId) ?? [];
            list.push(root);
            workspaceRoots.set(root.workspaceId, list);
            continue;
        }
        if (root.workspaceId) {
            topLevel.push({
                ...root,
                projectId: root.workspaceId,
                projectLabel: root.workspaceLabel || root.projectLabel,
            });
            continue;
        }
        topLevel.push(root);
    }

    const groups = groupRootsByProject(
        topLevel,
        field,
        direction,
        [...membershipById.keys()],
    );

    for (const [workspaceId, items] of workspaceRoots) {
        const membership = membershipById.get(workspaceId);
        const memberIds = new Set((membership?.folders ?? []).map(folder => folder.id));
        const workspaceLevel: TreeRoot[] = [];
        const nestedRoots: TreeRoot[] = [];
        for (const root of items) {
            if (root.projectId && memberIds.has(root.projectId) && root.projectId !== workspaceId) {
                nestedRoots.push(root);
            } else {
                workspaceLevel.push(root);
            }
        }
        const nestedGroups = groupRootsByProject(nestedRoots, field, direction).map(group => ({
            ...group,
            id: `${workspaceId}::${group.id}`,
        }));
        const label = membership?.label
            || items.find(item => item.workspaceLabel?.trim())?.workspaceLabel
            || workspaceId;
        const modifiedAt = Math.max(
            0,
            ...items.map(latestModifiedAt),
        );
        groups.push({
            id: workspaceId,
            label,
            remote: isRemoteProjectId(workspaceId),
            workspace: true,
            modifiedAt,
            roots: workspaceLevel,
            groups: nestedGroups,
        });
    }

    return sortGroups(groups, field, direction);
}

function isRemoteProjectId(id: string): boolean {
    return id.toLowerCase().startsWith('vscode-remote:');
}

function groupLabel(id: string, root: TreeRoot): string {
    if (id === NO_PROJECT_ID) {
        return NO_PROJECT_LABEL;
    }
    const label = root.projectLabel?.trim();
    return label || root.projectId || id;
}

function latestModifiedAt(root: TreeRoot): number {
    let latest = Number.isFinite(root.modifiedAt) ? root.modifiedAt : 0;
    for (const child of root.children) {
        if (Number.isFinite(child.modifiedAt)) {
            latest = Math.max(latest, child.modifiedAt);
        }
    }
    return latest;
}

function sortGroups(groups: ProjectGroup[], field: SortField, direction: SortDirection): ProjectGroup[] {
    const factor = direction === 'asc' ? 1 : -1;
    return groups.sort((a, b) => {
        if (field === 'name') {
            const byName = a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
            if (byName !== 0) {
                return byName * factor;
            }
            return b.modifiedAt - a.modifiedAt;
        }
        if (field === 'completed' || field === 'archived') {
            if (a.modifiedAt !== b.modifiedAt) {
                return b.modifiedAt - a.modifiedAt;
            }
            return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
        }
        const byDate = (a.modifiedAt - b.modifiedAt) * factor;
        if (byDate !== 0) {
            return byDate;
        }
        return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
    });
}
