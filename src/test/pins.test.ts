import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCatalog } from '../model/catalog';
import { filterCatalog, resolveFilterContext } from '../model/filter';
import {
    buildPinnedTree,
    defaultPinnedLayout,
    defaultPinnedUiState,
    normalizePinnedLayout,
    normalizePinnedUiState,
    normalizePins,
    prunePins,
} from '../model/pins';
import { ComposerHeaderRow, PlanFileRecord } from '../model/types';

const headers: ComposerHeaderRow[] = [
    {
        composerId: 'chat-a',
        workspaceId: 'a',
        createdAt: 1,
        lastUpdatedAt: 100,
        isArchived: 0,
        isSubagent: 0,
        name: 'Alpha chat',
        isDraft: false,
        workspaceIdentifier: { uri: { external: 'file:///c:/Projects/Alpha' } },
    },
    {
        composerId: 'chat-b',
        workspaceId: 'b',
        createdAt: 1,
        lastUpdatedAt: 200,
        isArchived: 0,
        isSubagent: 0,
        name: 'Beta chat',
        isDraft: false,
        workspaceIdentifier: { uri: { external: 'file:///c:/Projects/Beta' } },
    },
];

const planFiles: PlanFileRecord[] = [
    {
        id: 'plan-a',
        title: 'Alpha plan',
        uri: 'file:///c:/Projects/Alpha/.cursor/plans/plan-a.plan.md',
        modifiedAt: 80,
        completed: false,
    },
    {
        id: 'plan-b',
        title: 'Beta plan',
        uri: 'file:///c:/Projects/Beta/.cursor/plans/plan-b.plan.md',
        modifiedAt: 90,
        completed: true,
    },
];

function sampleCatalog() {
    return buildCatalog({
        headers,
        planRegistry: {
            'plan-a': {
                id: 'plan-a',
                name: 'Alpha plan',
                uri: { external: planFiles[0].uri },
                createdBy: 'chat-a',
                lastUpdatedAt: 80,
            },
            'plan-b': {
                id: 'plan-b',
                name: 'Beta plan',
                uri: { external: planFiles[1].uri },
                createdBy: 'chat-b',
                lastUpdatedAt: 90,
            },
        },
        ofsPlanLinks: [],
        manifests: [],
        planFiles,
        globalPlansDir: 'c:/Users/me/.cursor/plans',
        platform: 'win32',
    });
}

describe('pin normalization', () => {
    it('drops invalid pins and keeps the first copy of a repeated kind and id', () => {
        assert.deepEqual(normalizePins(undefined), []);
        assert.deepEqual(
            normalizePins([
                { kind: 'plan', id: 'plan-a' },
                { kind: 'chat', id: '' },
                { kind: 'note', id: 'x' },
                { kind: 'plan', id: 'plan-a' },
                { kind: 'chat', id: 'chat-a' },
                null,
            ]),
            [
                { kind: 'plan', id: 'plan-a' },
                { kind: 'chat', id: 'chat-a' },
            ],
        );
    });
});

describe('prunePins', () => {
    it('removes pins whose plan or chat is missing from the catalog', () => {
        const catalog = sampleCatalog();
        assert.deepEqual(
            prunePins(
                [
                    { kind: 'plan', id: 'plan-a' },
                    { kind: 'chat', id: 'missing-chat' },
                    { kind: 'plan', id: 'missing-plan' },
                    { kind: 'chat', id: 'chat-b' },
                ],
                catalog,
            ),
            [
                { kind: 'plan', id: 'plan-a' },
                { kind: 'chat', id: 'chat-b' },
            ],
        );
    });
});

describe('buildPinnedTree', () => {
    it('builds mixed plan and chat roots with related children and keeps project ids', () => {
        const catalog = sampleCatalog();
        const roots = buildPinnedTree(catalog, [
            { kind: 'plan', id: 'plan-a' },
            { kind: 'chat', id: 'chat-b' },
        ]);
        assert.deepEqual(roots.map(root => root.kind + ':' + root.id), ['plan:plan-a', 'chat:chat-b']);
        assert.deepEqual(roots[0]?.children.map(child => child.id), ['chat-a']);
        assert.deepEqual(roots[1]?.children.map(child => child.id), ['plan-b']);
        assert.equal(roots[0]?.projectId, 'file:c:/projects/alpha');
        assert.equal(roots[1]?.projectId, 'file:c:/projects/beta');
    });

    it('omits a pin that is missing from the already filtered catalog', () => {
        const catalog = sampleCatalog();
        const context = resolveFilterContext(['file:///c:/Projects/Alpha'], undefined, 'win32');
        const filtered = filterCatalog(catalog, { filterMode: 'current' }, context);
        const roots = buildPinnedTree(filtered, [
            { kind: 'plan', id: 'plan-a' },
            { kind: 'plan', id: 'plan-b' },
            { kind: 'chat', id: 'chat-b' },
        ]);
        assert.deepEqual(roots.map(root => root.id), ['plan-a']);
    });
});

describe('pinned ui and layout defaults', () => {
    it('accepts completed and archived sorting and falls back from unknown values', () => {
        const defaults = defaultPinnedUiState();
        assert.equal(defaults.filterMode, 'current');
        assert.equal(defaults.sortField, 'modified');
        assert.equal(defaults.sortDirection, 'desc');
        assert.equal(normalizePinnedUiState({ sortField: 'completed', sortDirection: 'asc' }).sortField, 'completed');
        assert.equal(normalizePinnedUiState({ sortField: 'archived', sortDirection: 'asc' }).sortField, 'archived');
        assert.equal(normalizePinnedUiState({ sortField: 'unknown', sortDirection: 'asc' }).sortField, 'modified');
        assert.equal(normalizePinnedUiState({ sortField: 'unknown', sortDirection: 'asc' }).sortDirection, 'desc');
        assert.equal(normalizePinnedUiState({ filterMode: 'workspace' }).filterMode, 'current');
    });

    it('normalizes pinned layout mode and height', () => {
        assert.deepEqual(defaultPinnedLayout(), { mode: 'auto', height: 0 });
        assert.deepEqual(normalizePinnedLayout({ mode: 'wide', height: -4 }), { mode: 'auto', height: 0 });
        assert.deepEqual(normalizePinnedLayout({ mode: 'manual', height: 180 }), { mode: 'manual', height: 180 });
        assert.deepEqual(normalizePinnedLayout({ mode: 'manual', height: Number.NaN }), { mode: 'manual', height: 0 });
    });
});
