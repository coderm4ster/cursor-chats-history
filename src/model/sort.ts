import { SortDirection, SortField, TreeRoot } from './types';

export function sortRoots(roots: TreeRoot[], field: SortField, direction: SortDirection): TreeRoot[] {
    const factor = direction === 'asc' ? 1 : -1;
    return [...roots].sort((a, b) => {
        if (field === 'name') {
            const byName = a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
            if (byName !== 0) {
                return byName * factor;
            }
            return (b.modifiedAt - a.modifiedAt);
        }
        if (field === 'completed') {
            const aRank = completedRank(a, direction);
            const bRank = completedRank(b, direction);
            if (aRank !== bRank) {
                return aRank - bRank;
            }
            if (a.modifiedAt !== b.modifiedAt) {
                return b.modifiedAt - a.modifiedAt;
            }
            return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
        }
        if (field === 'archived') {
            const aRank = archivedRank(a, direction);
            const bRank = archivedRank(b, direction);
            if (aRank !== bRank) {
                return aRank - bRank;
            }
            if (a.modifiedAt !== b.modifiedAt) {
                return b.modifiedAt - a.modifiedAt;
            }
            return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
        }
        const byDate = (a.modifiedAt - b.modifiedAt) * factor;
        if (byDate !== 0) {
            return byDate;
        }
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    });
}

export function parseSortField(value: unknown): SortField {
    return value === 'name' || value === 'completed' || value === 'archived' ? value : 'modified';
}

export function parseSortDirection(value: unknown): SortDirection {
    return value === 'asc' ? 'asc' : 'desc';
}

function completedRank(root: TreeRoot, direction: SortDirection): number {
    const completed = root.completed === true;
    if (direction === 'asc') {
        return completed ? 1 : 0;
    }
    return completed ? 0 : 1;
}

function archivedRank(root: TreeRoot, direction: SortDirection): number {
    const archived = root.archived === true;
    if (direction === 'asc') {
        return archived ? 1 : 0;
    }
    return archived ? 0 : 1;
}
