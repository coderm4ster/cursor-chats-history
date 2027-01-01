import type { PinnedItem } from '../model/types';

type Panel = 'main' | 'pinned';
type Row = PinnedItem & { occurrence: string };

// Embedded directly in the webview. Keep all runtime dependencies inside the factory.
export function createHistorySelection() {
    let panel: Panel | undefined;
    let anchor: string | undefined;
    let anchorKey: string | undefined;
    const keys = new Set<string>();
    const key = (item: PinnedItem) => `${item.kind}:${item.id}`;

    function clear() {
        const changed = keys.size > 0;
        keys.clear();
        panel = undefined;
        anchor = undefined;
        anchorKey = undefined;
        return changed;
    }

    function setAnchor(row: Row) {
        anchor = row.occurrence;
        anchorKey = key(row);
    }

    function select(source: Panel, rows: Row[], row: Row, { ctrlKey, shiftKey }: Pick<MouseEvent, 'ctrlKey' | 'shiftKey'>) {
        if (source !== panel) {
            clear();
            panel = source;
        }
        if (!ctrlKey && !shiftKey) {
            keys.clear();
            keys.add(key(row));
            setAnchor(row);
            return;
        }
        if (!shiftKey) {
            const id = key(row);
            if (!keys.delete(id)) {
                keys.add(id);
            }
            setAnchor(row);
            return;
        }
        const from = rows.findIndex(item => item.occurrence === anchor);
        const to = rows.findIndex(item => item.occurrence === row.occurrence);
        if (!ctrlKey) {
            keys.clear();
        }
        if (from < 0 || to < 0) {
            setAnchor(row);
            keys.add(key(row));
            return;
        }
        for (const item of rows.slice(Math.min(from, to), Math.max(from, to) + 1)) {
            keys.add(key(item));
        }
    }

    function reconcile(source: Panel, rows: Row[], items: PinnedItem[], keepMissing = false) {
        if (panel !== source) {
            return;
        }
        if (keepMissing) {
            return;
        }
        const present = new Set(items.map(key));
        for (const id of keys) {
            if (!present.has(id)) {
                keys.delete(id);
            }
        }
        if (anchor !== undefined && !rows.some(row => row.occurrence === anchor)) {
            if (anchorKey === undefined || !present.has(anchorKey)) {
                anchor = undefined;
                anchorKey = undefined;
            }
        }
    }

    function selected(source: Panel, item: PinnedItem) {
        return source === panel && keys.has(key(item));
    }

    function count(source: Panel) {
        return source === panel ? keys.size : 0;
    }

    function openMenu(source: Panel, rows: Row[], row: Row, items: PinnedItem[]): PinnedItem[] {
        if (!selected(source, row)) {
            select(source, rows, row, { ctrlKey: false, shiftKey: false });
        }
        const present = new Set(items.map(key));
        const targets: PinnedItem[] = [];
        for (const value of keys) {
            if (!present.has(value)) {
                continue;
            }
            const split = value.indexOf(':');
            targets.push({ kind: value.slice(0, split) as PinnedItem['kind'], id: value.slice(split + 1) });
        }
        return targets;
    }

    return {
        select, selected, reconcile, openMenu, clear, count,
    };
}
