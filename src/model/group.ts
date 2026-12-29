import { ProjectGroup, SortDirection, SortField, TreeRoot } from './types';

const NO_PROJECT_ID = 'no-project';
const NO_PROJECT_LABEL = 'No project';

export function groupRootsByProject(
    roots: TreeRoot[],
    field: SortField,
    direction: SortDirection,
): ProjectGroup[] {
    if (!roots.length) {
        return [];
    }

    const groups = new Map<string, ProjectGroup>();
    const labeled = new Set<string>();

    for (const root of roots) {
        const id = root.projectId?.trim() ? root.projectId : NO_PROJECT_ID;
        let group = groups.get(id);
        if (!group) {
            group = {
                id,
                label: groupLabel(id, root),
                remote: isRemoteProjectId(id),
                modifiedAt: 0,
                roots: [],
            };
            groups.set(id, group);
            if (id !== NO_PROJECT_ID && root.projectLabel?.trim()) {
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
