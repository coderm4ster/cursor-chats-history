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
        const byDate = (a.modifiedAt - b.modifiedAt) * factor;
        if (byDate !== 0) {
            return byDate;
        }
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    });
}

export function parseSortField(value: unknown): SortField {
    return value === 'name' ? 'name' : 'modified';
}

export function parseSortDirection(value: unknown): SortDirection {
    return value === 'asc' ? 'asc' : 'desc';
}
