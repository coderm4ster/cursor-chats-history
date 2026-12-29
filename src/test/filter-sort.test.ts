import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCatalog, buildTree } from '../model/catalog';
import {
    defaultUiState,
    filterCatalog,
    resolveFilterContext,
    searchRoots,
} from '../model/filter';
import { sortRoots } from '../model/sort';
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
    {
        composerId: 'chat-unknown',
        workspaceId: 'missing',
        createdAt: 1,
        lastUpdatedAt: 50,
        isArchived: 0,
        isSubagent: 0,
        name: 'Unknown chat',
        isDraft: false,
        workspaceIdentifier: {},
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

describe('filter defaults and project scope', () => {
    it('defaults to the current project in a single-folder window and never to all projects', () => {
        const single = defaultUiState(1);
        const multi = defaultUiState(2);
        assert.equal(single.filterMode, 'current');
        assert.equal(multi.filterMode, 'workspace');
        assert.notEqual(single.filterMode, 'all');
        assert.notEqual(multi.filterMode, 'all');
        assert.equal(single.sortField, 'modified');
        assert.equal(single.sortDirection, 'desc');
        assert.equal(single.view, 'plans');
    });

    it('hides unknown-project items unless the filter is all projects', () => {
        const catalog = buildCatalog({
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
        const context = resolveFilterContext(['file:///c:/Projects/Alpha'], undefined, 'win32');
        const current = filterCatalog(catalog, { ...defaultUiState(1), filterMode: 'current' }, context);
        assert.deepEqual(current.chats.map(chat => chat.id), ['chat-a']);
        assert.deepEqual(current.plans.map(plan => plan.id), ['plan-a']);

        const all = filterCatalog(catalog, { ...defaultUiState(1), filterMode: 'all' }, context);
        assert.equal(all.chats.length, 3);
        assert.ok(all.chats.some(chat => chat.id === 'chat-unknown'));
    });

    it('searches only root titles and keeps children of matching roots', () => {
        const catalog = buildCatalog({
            headers,
            planRegistry: {
                'plan-a': {
                    id: 'plan-a',
                    name: 'Alpha plan',
                    uri: { external: planFiles[0].uri },
                    createdBy: 'chat-a',
                    editedBy: ['chat-a'],
                    referencedBy: ['chat-a'],
                    builtBy: {},
                    lastUpdatedAt: 80,
                },
            },
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [planFiles[0]],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });
        const roots = buildTree(catalog, 'plans');
        const matched = searchRoots(roots, 'alpha p');
        assert.equal(matched.length, 1);
        assert.equal(matched[0].id, 'plan-a');
        assert.equal(matched[0].children[0]?.title, 'Alpha chat');
        assert.equal(searchRoots(roots, 'Alpha chat').length, 0);
    });
});

describe('root sorting', () => {
    it('sorts roots by name and modified date in both directions', () => {
        const roots = [
            { kind: 'plan' as const, id: '1', title: 'Beta', modifiedAt: 10, children: [] },
            { kind: 'plan' as const, id: '2', title: 'Alpha', modifiedAt: 30, children: [] },
            { kind: 'plan' as const, id: '3', title: 'Gamma', modifiedAt: 20, children: [] },
        ];
        assert.deepEqual(sortRoots(roots, 'name', 'asc').map(item => item.title), ['Alpha', 'Beta', 'Gamma']);
        assert.deepEqual(sortRoots(roots, 'name', 'desc').map(item => item.title), ['Gamma', 'Beta', 'Alpha']);
        assert.deepEqual(sortRoots(roots, 'modified', 'desc').map(item => item.id), ['2', '3', '1']);
        assert.deepEqual(sortRoots(roots, 'modified', 'asc').map(item => item.id), ['1', '3', '2']);
    });
});
