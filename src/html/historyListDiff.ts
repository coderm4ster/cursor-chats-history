// Embedded directly in the webview. Keep all runtime dependencies inside the factory.
export function createHistoryListDiff() {
    function groupPathKey(path: string[]) {
        return 'group:' + path.join('/');
    }

    function rootOccurrence(root: { kind: string; id: string }, groups: string[]) {
        return JSON.stringify([groups, root.kind, root.id]);
    }

    function childOccurrence(child: { kind: string; id: string }, path: unknown[]) {
        return JSON.stringify([...path, child.kind, child.id]);
    }

    function isGrouped(groupMode: string) {
        return groupMode === 'projects' || groupMode === 'all';
    }

    function isEmpty(panel: { groupMode: string; roots?: unknown[]; groups?: unknown[]; error?: string }) {
        if (panel.error) {
            return true;
        }
        return isGrouped(panel.groupMode) ? !(panel.groups && panel.groups.length) : !(panel.roots && panel.roots.length);
    }

    function panelNeedsReplace(
        prev: { groupMode: string; roots?: unknown[]; groups?: unknown[]; error?: string } | undefined,
        next: { groupMode: string; roots?: unknown[]; groups?: unknown[]; error?: string },
    ) {
        if (!prev) {
            return true;
        }
        if ((prev.error || '') !== (next.error || '')) {
            return true;
        }
        if (prev.groupMode !== next.groupMode) {
            return true;
        }
        return isEmpty(prev) !== isEmpty(next) || isEmpty(next);
    }

    function childFields(child: {
        kind: string;
        id: string;
        title: string;
        modifiedAt: number;
        completed?: boolean;
        archived?: boolean;
        uri?: string;
    }) {
        return {
            kind: child.kind,
            id: child.id,
            title: child.title,
            modifiedAt: child.modifiedAt,
            completed: child.completed === true,
            archived: child.archived === true,
            uri: child.uri || '',
        };
    }

    function rootFields(root: {
        kind: string;
        id: string;
        title: string;
        modifiedAt: number;
        completed?: boolean;
        archived?: boolean;
        uri?: string;
        children?: unknown[];
    }) {
        return {
            ...childFields(root),
            childCount: (root.children || []).length,
        };
    }

    function groupFields(group: {
        id: string;
        label: string;
        modifiedAt: number;
        remote?: boolean;
        workspace?: boolean;
    }) {
        return {
            id: group.id,
            label: group.label,
            modifiedAt: group.modifiedAt,
            remote: group.remote === true,
            workspace: group.workspace === true,
        };
    }

    function sameFields(left: Record<string, unknown>, right: Record<string, unknown>) {
        const keys = Object.keys(left);
        return keys.length === Object.keys(right).length && keys.every(key => left[key] === right[key]);
    }

    function diffChildren(
        prev: Array<{ kind: string; id: string; title: string; modifiedAt: number; completed?: boolean; archived?: boolean; uri?: string }>,
        next: Array<{ kind: string; id: string; title: string; modifiedAt: number; completed?: boolean; archived?: boolean; uri?: string }>,
        path: unknown[],
    ) {
        return diffSequence(
            prev.map(child => childOccurrence(child, path)),
            next.map(child => childOccurrence(child, path)),
            prev.map(childFields),
            next.map(childFields),
        );
    }

    function diffRoots(
        prev: Array<{ kind: string; id: string; title: string; modifiedAt: number; completed?: boolean; archived?: boolean; uri?: string; children?: Array<{ kind: string; id: string; title: string; modifiedAt: number; completed?: boolean; archived?: boolean; uri?: string }> }>,
        next: Array<{ kind: string; id: string; title: string; modifiedAt: number; completed?: boolean; archived?: boolean; uri?: string; children?: Array<{ kind: string; id: string; title: string; modifiedAt: number; completed?: boolean; archived?: boolean; uri?: string }> }>,
        groups: string[],
    ) {
        const summary = diffSequence(
            prev.map(root => rootOccurrence(root, groups)),
            next.map(root => rootOccurrence(root, groups)),
            prev.map(rootFields),
            next.map(rootFields),
        );
        const children: Record<string, ReturnType<typeof diffChildren>> = {};
        const prevByKey = new Map(prev.map(root => [rootOccurrence(root, groups), root]));
        for (const root of next) {
            const key = rootOccurrence(root, groups);
            const before = prevByKey.get(key);
            const path = [groups, root.kind, root.id];
            children[key] = diffChildren(before?.children || [], root.children || [], path);
            if (!children[key].unchanged) {
                summary.unchanged = false;
                if (!summary.updated.includes(key) && before) {
                    summary.updated.push(key);
                }
            }
        }
        return { ...summary, children };
    }

    function diffGroups(
        prev: Array<{ id: string; label: string; modifiedAt: number; remote?: boolean; workspace?: boolean; roots?: any[]; groups?: any[] }>,
        next: Array<{ id: string; label: string; modifiedAt: number; remote?: boolean; workspace?: boolean; roots?: any[]; groups?: any[] }>,
        parents: string[] = [],
    ): {
        unchanged: boolean;
        added: string[];
        removed: string[];
        updated: string[];
        reordered: boolean;
        nested: Record<string, ReturnType<typeof diffGroups>>;
        roots: Record<string, ReturnType<typeof diffRoots>>;
    } {
        const summary = diffSequence(
            prev.map(group => groupPathKey([...parents, group.id])),
            next.map(group => groupPathKey([...parents, group.id])),
            prev.map(groupFields),
            next.map(groupFields),
        );
        const nested: Record<string, ReturnType<typeof diffGroups>> = {};
        const roots: Record<string, ReturnType<typeof diffRoots>> = {};
        const prevByKey = new Map(prev.map(group => [groupPathKey([...parents, group.id]), group]));
        for (const group of next) {
            const path = [...parents, group.id];
            const key = groupPathKey(path);
            const before = prevByKey.get(key);
            roots[key] = diffRoots(before?.roots || [], group.roots || [], path);
            nested[key] = diffGroups(before?.groups || [], group.groups || [], path);
            if (!roots[key].unchanged || !nested[key].unchanged) {
                summary.unchanged = false;
                if (!summary.updated.includes(key) && before) {
                    summary.updated.push(key);
                }
            }
        }
        return { ...summary, nested, roots };
    }

    function diffSequence(
        prevKeys: string[],
        nextKeys: string[],
        prevFields: Array<Record<string, unknown>>,
        nextFields: Array<Record<string, unknown>>,
    ) {
        const prevSet = new Set(prevKeys);
        const nextSet = new Set(nextKeys);
        const added = nextKeys.filter(key => !prevSet.has(key));
        const removed = prevKeys.filter(key => !nextSet.has(key));
        const updated: string[] = [];
        const prevFieldsByKey = new Map(prevKeys.map((key, index) => [key, prevFields[index]]));
        nextKeys.forEach((key, index) => {
            const before = prevFieldsByKey.get(key);
            if (before && !sameFields(before, nextFields[index])) {
                updated.push(key);
            }
        });
        const sharedPrev = prevKeys.filter(key => nextSet.has(key));
        const sharedNext = nextKeys.filter(key => prevSet.has(key));
        const reordered = sharedPrev.length === sharedNext.length
            && sharedPrev.some((key, index) => key !== sharedNext[index]);
        return {
            unchanged: added.length === 0 && removed.length === 0 && updated.length === 0 && !reordered,
            added,
            removed,
            updated,
            reordered,
        };
    }

    function diffPanel(
        prev: { groupMode: string; roots?: any[]; groups?: any[]; error?: string } | undefined,
        next: { groupMode: string; roots?: any[]; groups?: any[]; error?: string },
    ) {
        if (panelNeedsReplace(prev, next) || !prev) {
            return { replace: true, unchanged: false };
        }
        if (isGrouped(next.groupMode)) {
            const groups = diffGroups(prev.groups || [], next.groups || []);
            return { replace: false, unchanged: groups.unchanged, groups };
        }
        const roots = diffRoots(prev.roots || [], next.roots || [], []);
        return { replace: false, unchanged: roots.unchanged, roots };
    }

    return {
        groupPathKey,
        rootOccurrence,
        childOccurrence,
        panelNeedsReplace,
        diffPanel,
        diffRoots,
        diffGroups,
        diffChildren,
        rootFields,
        childFields,
        groupFields,
    };
}
