import { isUnusedEmptyChat } from './db';
import { planMatchKey } from '../model/project';

export type CommandExecutor = (command: string, ...args: unknown[]) => Thenable<unknown>;

export interface TabUriLike {
    scheme?: string;
    path?: string;
    fsPath?: string;
    toString?: () => string;
}

export interface EditorTabLike {
    isActive?: boolean;
    input?: unknown;
}

export interface ChatOpenHost {
    executeCommand?: CommandExecutor;
    listTabs?: () => readonly EditorTabLike[];
    isUnusedEmptyChat?: (composerId: string) => Promise<boolean>;
}

export interface PlanOpenHost {
    showTextDocument?: (uri: string, options: { preview: boolean }) => Thenable<unknown>;
    openUri?: (uri: string) => Thenable<unknown>;
    listTabs?: () => readonly EditorTabLike[];
}

const COMPOSER_SCHEME = 'cursor.composer';
const CHAT_SCHEME = 'molten-chat';
const PLAN_EDITOR_VIEW_TYPE = 'workbench.editor.markdownPlan';

export async function openEditorChat(
    composerId: string,
    executeCommandOrHost: CommandExecutor | ChatOpenHost = defaultExecuteCommand,
): Promise<void> {
    const host = normalizeChatHost(executeCommandOrHost);
    const executeCommand = host.executeCommand ?? defaultExecuteCommand;
    try {
        await executeCommand('composer.getComposerHandleById', composerId);
    } catch {
        // Handle serialization can fail across the extension host; opening still proceeds.
    }

    // Chat tabs live in a chat-only editor part that vscode.window.tabGroups omits.
    // The decision uses Composer ids, not tabGroups. When the list is known and no
    // content-bearing chat is open, a parameterless open lets the native path open the
    // selected chat before the panel appears and avoids a recovery New Agent tab.
    // A draft with typed request text counts as content, so that tab stays open.
    // When a content-bearing chat is open, openInNewTab keeps the existing tab and
    // opens this chat beside it. Omitting inOwnDesign lets chats.open activate the
    // target before the panel is shown. If the chat is already open, the same call
    // focuses that tab. If listing open chats fails, keep the conservative inOwnDesign
    // path so an existing chat tab is not replaced.
    const openIds = await readOpenComposerIds(executeCommand);
    if (openIds && !(await hasContentChatTab(openIds, host.isUnusedEmptyChat ?? isUnusedEmptyChat))) {
        await executeCommand('composer.openComposer', composerId);
        return;
    }

    if (openIds) {
        await executeCommand('composer.openComposer', composerId, {
            openInNewTab: true,
        });
        return;
    }

    await executeCommand('composer.openComposer', composerId, {
        openInNewTab: true,
        inOwnDesign: true,
    });
}

async function readOpenComposerIds(executeCommand: CommandExecutor): Promise<string[] | undefined> {
    try {
        const openIds = await executeCommand('composer.getOrderedSelectedComposerIds');
        if (!Array.isArray(openIds)) {
            return undefined;
        }
        return openIds.filter((id): id is string => typeof id === 'string' && id.length > 0);
    } catch {
        return undefined;
    }
}

async function hasContentChatTab(
    openIds: readonly string[],
    unusedEmptyChat: (composerId: string) => Promise<boolean>,
): Promise<boolean> {
    for (const openId of openIds) {
        if (!(await unusedEmptyChat(openId))) {
            return true;
        }
    }
    return false;
}

export async function openEditorPlan(
    uri: string,
    host: PlanOpenHost = {},
): Promise<void> {
    const showTextDocument = host.showTextDocument ?? defaultShowTextDocument;
    const openUri = host.openUri ?? defaultOpenUri;
    const listTabs = host.listTabs ?? defaultListTabs;

    try {
        await showTextDocument(uri, { preview: false });
    } catch (error) {
        if (isPlanTabOpen(uri, listTabs())) {
            return;
        }
        try {
            await openUri(uri);
        } catch {
            throw error;
        }
    }
}

export function hasOpenChatTab(tabs: readonly EditorTabLike[]): boolean {
    return tabs.some(tab => isChatTab(tab));
}

export function isPlanTabOpen(uri: string, tabs: readonly EditorTabLike[]): boolean {
    const expected = planMatchKey(uri);
    return tabs.some(tab => {
        const tabUri = uriFromTabInput(tab.input);
        if (!tabUri) {
            return false;
        }
        const href = uriHref(tabUri);
        if (planMatchKey(href) === expected) {
            return true;
        }
        if (tabUri.fsPath && planMatchKey(tabUri.fsPath) === expected) {
            return true;
        }
        const viewType = tabViewType(tab.input);
        return viewType === PLAN_EDITOR_VIEW_TYPE && planMatchKey(href) === expected;
    });
}

function normalizeChatHost(executeCommandOrHost: CommandExecutor | ChatOpenHost): ChatOpenHost {
    if (typeof executeCommandOrHost === 'function') {
        return { executeCommand: executeCommandOrHost };
    }
    return executeCommandOrHost;
}

function isChatTab(tab: EditorTabLike): boolean {
    // Chat editor inputs are serialized as kind 0, so the extension API exposes them with input === undefined.
    if (tab.input === undefined) {
        return true;
    }
    const uri = uriFromTabInput(tab.input);
    return !!uri && isChatTabUri(uri);
}

function isChatTabUri(uri: TabUriLike): boolean {
    const scheme = (uri.scheme ?? '').toLowerCase();
    const path = uri.path ?? '';
    if (scheme === COMPOSER_SCHEME) {
        return path.length > 0;
    }
    if (scheme === CHAT_SCHEME) {
        return path.startsWith('/chat/') || path.startsWith('chat/');
    }
    return false;
}

function uriFromTabInput(input: unknown): TabUriLike | undefined {
    if (!input || typeof input !== 'object') {
        return undefined;
    }
    const candidate = input as { uri?: unknown; resource?: unknown; scheme?: unknown };
    if (typeof candidate.scheme === 'string') {
        return candidate as TabUriLike;
    }
    for (const value of [candidate.uri, candidate.resource]) {
        if (value && typeof value === 'object') {
            return value as TabUriLike;
        }
    }
    return undefined;
}

function tabViewType(input: unknown): string | undefined {
    if (!input || typeof input !== 'object' || !('viewType' in input)) {
        return undefined;
    }
    const viewType = (input as { viewType?: unknown }).viewType;
    return typeof viewType === 'string' ? viewType : undefined;
}

function uriHref(uri: TabUriLike): string {
    if (typeof uri.toString === 'function') {
        const text = uri.toString();
        if (text && text !== '[object Object]') {
            return text;
        }
    }
    const scheme = uri.scheme ?? '';
    const path = uri.path ?? '';
    return `${scheme}:${path.startsWith('/') ? path : `/${path}`}`;
}

function defaultExecuteCommand(command: string, ...args: unknown[]): Thenable<unknown> {
    const vscode = require('vscode') as typeof import('vscode');
    return vscode.commands.executeCommand(command, ...args);
}

function defaultListTabs(): readonly EditorTabLike[] {
    try {
        const vscode = require('vscode') as typeof import('vscode');
        return vscode.window.tabGroups.all.flatMap(group => group.tabs);
    } catch {
        return [];
    }
}

function defaultOpenUri(uri: string): Thenable<unknown> {
    const vscode = require('vscode') as typeof import('vscode');
    return vscode.commands.executeCommand('vscode.open', vscode.Uri.parse(uri));
}

function defaultShowTextDocument(uri: string, options: { preview: boolean }): Thenable<unknown> {
    const vscode = require('vscode') as typeof import('vscode');
    return vscode.window.showTextDocument(vscode.Uri.parse(uri), { preview: options.preview });
}
