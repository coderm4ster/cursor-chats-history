import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { defaultUiState, resolveFilterContext } from '../model/filter';
import {
    catalogsEqual,
    filterContextsEqual,
    membershipsEqual,
    sameSearchCriteria,
    snapshotsEqual,
} from '../model/snapshot';
import { Catalog, ChatRecord, PlanRecord, WorkspaceMembership } from '../model/types';

const plan = (partial: Partial<PlanRecord> = {}): PlanRecord => ({
    id: 'plan-a',
    title: 'Alpha plan',
    modifiedAt: 10,
    completed: false,
    uri: 'file:///plans/alpha.plan.md',
    projectId: 'proj',
    workspaceId: 'ws',
    chatIds: ['chat-a'],
    content: 'body',
    ...partial,
});

const chat = (partial: Partial<ChatRecord> = {}): ChatRecord => ({
    id: 'chat-a',
    title: 'Alpha chat',
    modifiedAt: 20,
    archived: false,
    projectId: 'proj',
    workspaceId: 'ws',
    ...partial,
});

const catalog = (partial: Partial<Catalog> = {}): Catalog => ({
    plans: [plan()],
    chats: [chat()],
    projects: [],
    ...partial,
});

const membership = (partial: Partial<WorkspaceMembership> = {}): WorkspaceMembership => ({
    workspaceId: 'ws',
    label: 'Workspace',
    uri: 'file:///ws',
    folders: [{ id: 'proj', label: 'Proj', uri: 'file:///proj' }],
    ...partial,
});

describe('snapshot equality', () => {
    it('treats identical catalogs, memberships, filter context and error as equal', () => {
        const snapshot = {
            catalog: catalog(),
            memberships: [membership()],
            filterContext: resolveFilterContext(['file:///proj'], 'file:///ws'),
            error: '',
        };
        assert.equal(snapshotsEqual(snapshot, {
            catalog: catalog(),
            memberships: [membership()],
            filterContext: resolveFilterContext(['file:///proj'], 'file:///ws'),
            error: '',
        }), true);
    });

    it('detects plan field, chat field, membership, filter and error differences', () => {
        assert.equal(catalogsEqual(catalog(), catalog({ plans: [plan({ title: 'Beta' })] })), false);
        assert.equal(catalogsEqual(catalog(), catalog({ plans: [plan({ content: 'other' })] })), false);
        assert.equal(catalogsEqual(catalog(), catalog({ plans: [plan({ chatIds: ['chat-a', 'chat-b'] })] })), false);
        assert.equal(catalogsEqual(catalog(), catalog({ chats: [chat({ archived: true })] })), false);
        assert.equal(catalogsEqual(catalog(), catalog({ chats: [chat(), chat({ id: 'chat-b' })] })), false);
        assert.equal(membershipsEqual([membership()], [membership({ folders: [{ id: 'other', label: 'Other', uri: 'file:///other' }] })]), false);
        assert.equal(filterContextsEqual(
            resolveFilterContext(['file:///proj']),
            resolveFilterContext(['file:///other']),
        ), false);
        assert.equal(snapshotsEqual(
            {
                catalog: catalog(),
                memberships: [membership()],
                filterContext: resolveFilterContext(['file:///proj']),
                error: '',
            },
            {
                catalog: catalog(),
                memberships: [membership()],
                filterContext: resolveFilterContext(['file:///proj']),
                error: 'failed',
            },
        ), false);
    });

    it('ignores catalog project list differences that the list does not show from this snapshot', () => {
        assert.equal(catalogsEqual(
            catalog({ projects: [{ id: 'a', label: 'A', uri: 'file:///a' }] }),
            catalog({ projects: [{ id: 'b', label: 'B', uri: 'file:///b' }] }),
        ), true);
    });
});

describe('search criteria', () => {
    it('treats trimmed search text and the search toggles as the criteria', () => {
        const base = defaultUiState();
        assert.equal(sameSearchCriteria(base, { ...base, search: '  ' }), true);
        assert.equal(sameSearchCriteria({ ...base, search: 'alpha' }, { ...base, search: ' alpha ' }), true);
        assert.equal(sameSearchCriteria(base, { ...base, search: 'alpha' }), false);
        assert.equal(sameSearchCriteria(base, { ...base, searchContent: true }), false);
        assert.equal(sameSearchCriteria(base, { ...base, matchCase: true }), false);
        assert.equal(sameSearchCriteria(base, { ...base, matchWholeWord: true }), false);
        assert.equal(sameSearchCriteria(base, { ...base, view: 'chats' }), false);
        assert.equal(sameSearchCriteria(base, { ...base, filterMode: 'all' }), false);
        assert.equal(sameSearchCriteria(base, { ...base, sortField: 'name', sortDirection: 'asc' } as typeof base), true);
    });
});
