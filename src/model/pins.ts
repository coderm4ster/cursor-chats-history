import { buildTree } from './catalog';
import { parseFilterMode } from './filter';
import { parseSortDirection, parseSortField } from './sort';
import {
    Catalog,
    PinnedItem,
    PinnedLayout,
    PinnedUiState,
    TreeRoot,
} from './types';

export function defaultPinnedUiState(): PinnedUiState {
    return {
        filterMode: 'current',
        sortField: 'modified',
        sortDirection: 'desc',
        search: '',
        searchContent: false,
        matchCase: false,
        matchWholeWord: false,
    };
}

export function normalizePinnedUiState(
    value: Record<string, unknown> | Partial<PinnedUiState> | undefined,
): PinnedUiState {
    const defaults = defaultPinnedUiState();
    const source = value ?? {};
    const rawField = source.sortField;
    const knownField = rawField === 'name' || rawField === 'modified' || rawField === 'completed' || rawField === 'archived';
    return {
        filterMode: parseFilterMode(source.filterMode ?? defaults.filterMode),
        sortField: knownField ? parseSortField(rawField) : (rawField === undefined ? defaults.sortField : 'modified'),
        sortDirection: knownField || rawField === undefined
            ? parseSortDirection(source.sortDirection ?? defaults.sortDirection)
            : 'desc',
        search: typeof source.search === 'string' ? source.search : '',
        searchContent: source.searchContent === true,
        matchCase: source.matchCase === true,
        matchWholeWord: source.matchWholeWord === true,
    };
}

export function defaultPinnedLayout(): PinnedLayout {
    return {
        mode: 'auto',
        height: 0,
    };
}

export function normalizePinnedLayout(
    value: Record<string, unknown> | Partial<PinnedLayout> | undefined,
): PinnedLayout {
    const source = value ?? {};
    const height = typeof source.height === 'number' && Number.isFinite(source.height) && source.height > 0
        ? source.height
        : 0;
    return {
        mode: source.mode === 'manual' ? 'manual' : 'auto',
        height,
    };
}

export function pinKey(kind: PinnedItem['kind'], id: string): string {
    return `${kind}:${id}`;
}

export function normalizePins(value: unknown): PinnedItem[] {
    if (!Array.isArray(value)) {
        return [];
    }
    const pins: PinnedItem[] = [];
    const seen = new Set<string>();
    for (const item of value) {
        if (!item || typeof item !== 'object') {
            continue;
        }
        const kind = (item as { kind?: unknown }).kind;
        const id = (item as { id?: unknown }).id;
        if ((kind !== 'plan' && kind !== 'chat') || typeof id !== 'string' || !id.trim()) {
            continue;
        }
        const key = pinKey(kind, id);
        if (seen.has(key)) {
            continue;
        }
        seen.add(key);
        pins.push({ kind, id });
    }
    return pins;
}

export function prunePins(pins: PinnedItem[], catalog: Catalog): PinnedItem[] {
    const planIds = new Set(catalog.plans.map(plan => plan.id));
    const chatIds = new Set(catalog.chats.map(chat => chat.id));
    return pins.filter(pin => pin.kind === 'plan' ? planIds.has(pin.id) : chatIds.has(pin.id));
}

export function isPinned(pins: readonly PinnedItem[], kind: PinnedItem['kind'], id: string): boolean {
    return pins.some(pin => pin.kind === kind && pin.id === id);
}

export function pinActionTargets(context: unknown, catalog: Catalog): PinnedItem[] {
    if (!context || typeof context !== 'object') {
        return [];
    }
    const { webview, webviewSection, plansAndChatsItemTargets } = context as Record<string, unknown>;
    if (webview !== 'plansAndChatsView' || webviewSection !== 'plansAndChatsItem'
        || typeof plansAndChatsItemTargets !== 'string') {
        return [];
    }
    let targets: unknown;
    try {
        targets = JSON.parse(plansAndChatsItemTargets);
    } catch {
        return [];
    }
    return prunePins(normalizePins(targets), catalog);
}

export function addPins(pins: readonly PinnedItem[], items: readonly PinnedItem[]): PinnedItem[] {
    return normalizePins([...pins, ...items]);
}

export function removePins(pins: readonly PinnedItem[], items: readonly PinnedItem[]): PinnedItem[] {
    const removed = new Set(items.map(item => pinKey(item.kind, item.id)));
    return pins.filter(pin => !removed.has(pinKey(pin.kind, pin.id)));
}

export function buildPinnedTree(catalog: Catalog, pins: PinnedItem[]): TreeRoot[] {
    const planRoots = new Map(buildTree(catalog, 'plans').map(root => [root.id, root]));
    const chatRoots = new Map(buildTree(catalog, 'chats').map(root => [root.id, root]));
    const roots: TreeRoot[] = [];
    for (const pin of pins) {
        const root = pin.kind === 'plan' ? planRoots.get(pin.id) : chatRoots.get(pin.id);
        if (root) {
            roots.push(root);
        }
    }
    return roots;
}
