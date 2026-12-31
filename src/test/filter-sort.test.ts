import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCatalog, buildTree } from '../model/catalog';
import {
    defaultUiState,
    filterCatalog,
    normalizeUiState,
    parseFilterMode,
    resolveFilterContext,
    searchRoots,
} from '../model/filter';
import { parseSortField, sortRoots } from '../model/sort';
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
        assert.equal(multi.filterMode, 'current');
        assert.notEqual(single.filterMode, 'all');
        assert.notEqual(multi.filterMode, 'all');
        assert.equal(single.sortField, 'modified');
        assert.equal(single.sortDirection, 'desc');
        assert.equal(single.plansSortField, 'modified');
        assert.equal(single.plansSortDirection, 'desc');
        assert.equal(single.chatsSortField, 'modified');
        assert.equal(single.chatsSortDirection, 'desc');
        assert.equal(single.view, 'plans');
        assert.equal(single.searchContent, false);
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

    it('migrates a stored workspace filter onto the current scope', () => {
        const state = normalizeUiState({ filterMode: 'workspace', selectedProjectIds: ['alpha'] }, 2);
        assert.equal(state.filterMode, 'current');
        assert.equal(parseFilterMode('workspace'), 'current');
        assert.equal(parseFilterMode('all'), 'all');
        assert.equal('selectedProjectIds' in state, false);
    });

    it('keeps workspace-file items in the current multi-folder scope', () => {
        const catalog = buildCatalog({
            headers: [
                {
                    composerId: 'workspace-chat',
                    workspaceId: 'ws',
                    createdAt: 1,
                    lastUpdatedAt: 20,
                    isArchived: 0,
                    isSubagent: 0,
                    name: 'Workspace chat',
                    isDraft: false,
                    workspaceIdentifier: {
                        configPath: { external: 'file:///c:/Projects/Defold/CreativeBuildingBlocks.code-workspace' },
                    },
                },
                {
                    composerId: 'folder-chat',
                    workspaceId: 'folder',
                    createdAt: 1,
                    lastUpdatedAt: 10,
                    isArchived: 0,
                    isSubagent: 0,
                    name: 'Folder chat',
                    isDraft: false,
                    workspaceIdentifier: {
                        uri: { external: 'file:///c:/Projects/Defold/CreativeBuildingBlocks' },
                    },
                },
            ],
            planRegistry: {},
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });
        const context = resolveFilterContext(
            [
                'file:///c:/Projects/Defold/CreativeBuildingBlocks',
                'file:///c:/Projects/Defold/Blocks Editor',
            ],
            'file:///c:/Projects/Defold/CreativeBuildingBlocks.code-workspace',
            'win32',
        );
        const current = filterCatalog(catalog, { ...defaultUiState(2), filterMode: 'current' }, context);
        assert.deepEqual(current.chats.map(chat => chat.id).sort(), ['folder-chat', 'workspace-chat']);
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

    it('matches plan body text only when content search is enabled', () => {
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
            planFiles: [{ ...planFiles[0], content: '# Alpha plan\n\nUnique body phrase xyzzy' }],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });
        const roots = buildTree(catalog, 'plans');
        const contentById = new Map([['plan:plan-a', catalog.plans[0]?.content || '']]);
        assert.equal(searchRoots(roots, 'xyzzy').length, 0);
        const matched = searchRoots(roots, 'xyzzy', contentById);
        assert.equal(matched.length, 1);
        assert.equal(matched[0].id, 'plan-a');
        assert.equal(matched[0].children[0]?.title, 'Alpha chat');
        assert.equal(searchRoots(roots, 'Alpha chat', contentById).length, 0);
    });

    it('keeps searchContent only when the stored value is true', () => {
        assert.equal(normalizeUiState({ searchContent: true }, 1).searchContent, true);
        assert.equal(normalizeUiState({ searchContent: false }, 1).searchContent, false);
        assert.equal(normalizeUiState({ searchContent: 'yes' }, 1).searchContent, false);
        assert.equal(normalizeUiState({}, 1).searchContent, false);
        assert.equal(normalizeUiState({ matchCase: true, matchWholeWord: true }, 1).matchCase, true);
        assert.equal(normalizeUiState({ matchCase: true, matchWholeWord: true }, 1).matchWholeWord, true);
        assert.equal(normalizeUiState({}, 1).matchCase, false);
        assert.equal(normalizeUiState({}, 1).matchWholeWord, false);
    });

    it('honors match case and whole word for root titles', () => {
        const roots = [
            { kind: 'plan' as const, id: '1', title: 'Alpha plan', modifiedAt: 1, children: [] },
            { kind: 'plan' as const, id: '2', title: 'Alphabet', modifiedAt: 2, children: [] },
        ];
        assert.equal(searchRoots(roots, 'alpha').length, 2);
        assert.deepEqual(searchRoots(roots, 'Alpha', undefined, { matchCase: true }).map(root => root.id), ['1', '2']);
        assert.deepEqual(searchRoots(roots, 'alpha', undefined, { matchCase: true }).map(root => root.id), []);
        assert.deepEqual(searchRoots(roots, 'Alpha', undefined, { matchWholeWord: true }).map(root => root.id), ['1']);
        assert.deepEqual(searchRoots(roots, 'alpha', undefined, { matchCase: true, matchWholeWord: true }).map(root => root.id), []);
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

    it('sorts roots by completion and keeps later modified dates first within the same status', () => {
        const roots = [
            { kind: 'plan' as const, id: 'done-old', title: 'Done old', modifiedAt: 10, completed: true, children: [] },
            { kind: 'plan' as const, id: 'open-new', title: 'Open new', modifiedAt: 40, completed: false, children: [] },
            { kind: 'plan' as const, id: 'done-new', title: 'Done new', modifiedAt: 30, completed: true, children: [] },
            { kind: 'plan' as const, id: 'open-old', title: 'Open old', modifiedAt: 20, completed: false, children: [] },
        ];
        assert.deepEqual(
            sortRoots(roots, 'completed', 'asc').map(item => item.id),
            ['open-new', 'open-old', 'done-new', 'done-old'],
        );
        assert.deepEqual(
            sortRoots(roots, 'completed', 'desc').map(item => item.id),
            ['done-new', 'done-old', 'open-new', 'open-old'],
        );
        assert.equal(parseSortField('completed'), 'completed');
        assert.equal(parseSortField('unknown'), 'modified');
    });

    it('sorts roots by archived state and keeps later modified dates first within the same status', () => {
        const roots = [
            { kind: 'chat' as const, id: 'archived-old', title: 'Archived old', modifiedAt: 10, archived: true, children: [] },
            { kind: 'chat' as const, id: 'active-new', title: 'Active new', modifiedAt: 40, archived: false, children: [] },
            { kind: 'chat' as const, id: 'archived-new', title: 'Archived new', modifiedAt: 30, archived: true, children: [] },
            { kind: 'chat' as const, id: 'active-old', title: 'Active old', modifiedAt: 20, archived: false, children: [] },
        ];
        assert.deepEqual(
            sortRoots(roots, 'archived', 'asc').map(item => item.id),
            ['active-new', 'active-old', 'archived-new', 'archived-old'],
        );
        assert.deepEqual(
            sortRoots(roots, 'archived', 'desc').map(item => item.id),
            ['archived-new', 'archived-old', 'active-new', 'active-old'],
        );
        assert.equal(parseSortField('archived'), 'archived');
    });
});

describe('per-view remembered sorting', () => {
    it('migrates a legacy plans state onto plans sort and keeps chats on modified newest', () => {
        const state = normalizeUiState({
            view: 'plans',
            sortField: 'name',
            sortDirection: 'asc',
        }, 1);
        assert.equal(state.plansSortField, 'name');
        assert.equal(state.plansSortDirection, 'asc');
        assert.equal(state.chatsSortField, 'modified');
        assert.equal(state.chatsSortDirection, 'desc');
        assert.equal(state.sortField, 'name');
        assert.equal(state.sortDirection, 'asc');
    });

    it('migrates a legacy chats state onto chats sort and keeps plans on modified newest', () => {
        const state = normalizeUiState({
            view: 'chats',
            sortField: 'name',
            sortDirection: 'desc',
        }, 1);
        assert.equal(state.chatsSortField, 'name');
        assert.equal(state.chatsSortDirection, 'desc');
        assert.equal(state.plansSortField, 'modified');
        assert.equal(state.plansSortDirection, 'desc');
        assert.equal(state.sortField, 'name');
        assert.equal(state.sortDirection, 'desc');
    });

    it('rejects completed sorting for chats and restores the active sort from the current view', () => {
        const chats = normalizeUiState({
            view: 'chats',
            sortField: 'completed',
            sortDirection: 'asc',
            plansSortField: 'completed',
            plansSortDirection: 'asc',
            chatsSortField: 'completed',
            chatsSortDirection: 'asc',
        }, 1);
        assert.equal(chats.chatsSortField, 'modified');
        assert.equal(chats.chatsSortDirection, 'desc');
        assert.equal(chats.plansSortField, 'completed');
        assert.equal(chats.plansSortDirection, 'asc');
        assert.equal(chats.sortField, 'modified');
        assert.equal(chats.sortDirection, 'desc');

        const plans = normalizeUiState({
            view: 'plans',
            sortField: 'name',
            sortDirection: 'desc',
            plansSortField: 'completed',
            plansSortDirection: 'desc',
            chatsSortField: 'name',
            chatsSortDirection: 'asc',
        }, 1);
        assert.equal(plans.sortField, 'completed');
        assert.equal(plans.sortDirection, 'desc');
        assert.equal(plans.chatsSortField, 'name');
        assert.equal(plans.chatsSortDirection, 'asc');
    });

    it('keeps archived sorting for chats and rejects archived sorting for plans', () => {
        const chats = normalizeUiState({
            view: 'chats',
            sortField: 'archived',
            sortDirection: 'asc',
            plansSortField: 'archived',
            plansSortDirection: 'desc',
            chatsSortField: 'archived',
            chatsSortDirection: 'asc',
        }, 1);
        assert.equal(chats.chatsSortField, 'archived');
        assert.equal(chats.chatsSortDirection, 'asc');
        assert.equal(chats.plansSortField, 'modified');
        assert.equal(chats.plansSortDirection, 'desc');
        assert.equal(chats.sortField, 'archived');
        assert.equal(chats.sortDirection, 'asc');

        const plans = normalizeUiState({
            view: 'plans',
            sortField: 'archived',
            sortDirection: 'asc',
            plansSortField: 'archived',
            plansSortDirection: 'asc',
            chatsSortField: 'archived',
            chatsSortDirection: 'desc',
        }, 1);
        assert.equal(plans.plansSortField, 'modified');
        assert.equal(plans.plansSortDirection, 'desc');
        assert.equal(plans.chatsSortField, 'archived');
        assert.equal(plans.chatsSortDirection, 'desc');
        assert.equal(plans.sortField, 'modified');
        assert.equal(plans.sortDirection, 'desc');
    });
});
