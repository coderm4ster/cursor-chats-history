import { FilterContext } from './filter';
import { Catalog, ChatRecord, PlanRecord, UiState, WorkspaceMembership } from './types';

export interface PublishedSnapshot {
    catalog: Catalog;
    memberships: WorkspaceMembership[];
    filterContext: FilterContext;
    error: string;
}

export interface SearchCriteria {
    view: UiState['view'];
    filterMode: UiState['filterMode'];
    search: string;
    searchContent: boolean;
    matchCase: boolean;
    matchWholeWord: boolean;
}

export function searchCriteria(ui: Pick<UiState, 'view' | 'filterMode' | 'search' | 'searchContent' | 'matchCase' | 'matchWholeWord'>): SearchCriteria {
    return {
        view: ui.view,
        filterMode: ui.filterMode,
        search: ui.search.trim(),
        searchContent: ui.searchContent === true,
        matchCase: ui.matchCase === true,
        matchWholeWord: ui.matchWholeWord === true,
    };
}

export function sameSearchCriteria(
    left: Pick<UiState, 'view' | 'filterMode' | 'search' | 'searchContent' | 'matchCase' | 'matchWholeWord'>,
    right: Pick<UiState, 'view' | 'filterMode' | 'search' | 'searchContent' | 'matchCase' | 'matchWholeWord'>,
): boolean {
    const a = searchCriteria(left);
    const b = searchCriteria(right);
    return a.view === b.view
        && a.filterMode === b.filterMode
        && a.search === b.search
        && a.searchContent === b.searchContent
        && a.matchCase === b.matchCase
        && a.matchWholeWord === b.matchWholeWord;
}

export function snapshotsEqual(left: PublishedSnapshot, right: PublishedSnapshot): boolean {
    return left.error === right.error
        && catalogsEqual(left.catalog, right.catalog)
        && membershipsEqual(left.memberships, right.memberships)
        && filterContextsEqual(left.filterContext, right.filterContext);
}

export function catalogsEqual(left: Catalog, right: Catalog): boolean {
    return plansEqual(left.plans, right.plans) && chatsEqual(left.chats, right.chats);
}

export function membershipsEqual(left: WorkspaceMembership[], right: WorkspaceMembership[]): boolean {
    if (left.length !== right.length) {
        return false;
    }
    return left.every((membership, index) => {
        const other = right[index];
        return membership.workspaceId === other.workspaceId
            && membership.uri === other.uri
            && stringListsEqual(membership.folders.map(folder => folder.id), other.folders.map(folder => folder.id));
    });
}

export function filterContextsEqual(left: FilterContext, right: FilterContext): boolean {
    return stringListsEqual(left.currentProjectIds, right.currentProjectIds)
        && stringListsEqual(left.workspaceProjectIds, right.workspaceProjectIds)
        && left.workspaceFileId === right.workspaceFileId;
}

function plansEqual(left: PlanRecord[], right: PlanRecord[]): boolean {
    if (left.length !== right.length) {
        return false;
    }
    return left.every((plan, index) => planEqual(plan, right[index]));
}

function chatsEqual(left: ChatRecord[], right: ChatRecord[]): boolean {
    if (left.length !== right.length) {
        return false;
    }
    return left.every((chat, index) => chatEqual(chat, right[index]));
}

function planEqual(left: PlanRecord, right: PlanRecord): boolean {
    return left.id === right.id
        && left.title === right.title
        && left.modifiedAt === right.modifiedAt
        && left.completed === right.completed
        && left.uri === right.uri
        && left.projectId === right.projectId
        && left.workspaceId === right.workspaceId
        && stringListsEqual(left.chatIds, right.chatIds)
        && left.content === right.content;
}

function chatEqual(left: ChatRecord, right: ChatRecord): boolean {
    return left.id === right.id
        && left.title === right.title
        && left.modifiedAt === right.modifiedAt
        && left.archived === right.archived
        && left.projectId === right.projectId
        && left.workspaceId === right.workspaceId;
}

function stringListsEqual(left: string[], right: string[]): boolean {
    return left.length === right.length && left.every((value, index) => value === right[index]);
}
