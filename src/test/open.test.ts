import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EditorTabLike, openEditorChat, openEditorPlan } from '../editor/open';

describe('openEditorChat', () => {
    it('preloads the composer before opening the first chat tab', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-1', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return [];
                }
            },
            listTabs: () => [],
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-1'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-1'] },
        ]);
    });

    it('still opens the chat when preload fails', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-2', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getComposerHandleById') {
                    throw new Error('handle serialization failed');
                }
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return [];
                }
            },
            listTabs: () => [],
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-2'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-2'] },
        ]);
    });

    it('opens the first chat on the native path even when tabGroups cannot see chat tabs', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-3', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return [];
                }
            },
            listTabs: () => [],
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-3'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-3'] },
        ]);
    });

    it('opens a new tab when a content-bearing chat is already open', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-4', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return ['open-chat'];
                }
            },
            isUnusedEmptyChat: async () => false,
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-4'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-4', { openInNewTab: true }] },
        ]);
    });

    it('opens a new tab from composer ids even when tabGroups cannot see chat tabs', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-4b', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return ['open-chat'];
                }
            },
            listTabs: () => [],
            isUnusedEmptyChat: async () => false,
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-4b'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-4b', { openInNewTab: true }] },
        ]);
    });

    it('opens the already selected target without a second open call', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-target', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return ['other-chat', 'chat-target'];
                }
            },
            isUnusedEmptyChat: async () => false,
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-target'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-target', { openInNewTab: true }] },
        ]);
    });

    it('uses the native open path when only an unused empty chat is open', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-5', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return ['empty-agent'];
                }
            },
            isUnusedEmptyChat: async id => id === 'empty-agent',
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-5'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-5'] },
        ]);
    });

    it('opens a new tab when the open draft already has typed request text', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-6', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return ['typed-draft'];
                }
            },
            isUnusedEmptyChat: async () => false,
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-6'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-6', { openInNewTab: true }] },
        ]);
    });

    it('keeps the new-tab open path when listing open chats fails', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-7', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    throw new Error('composer ids unavailable');
                }
            },
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-7'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-7', { openInNewTab: true, inOwnDesign: true }] },
        ]);
    });

    it('keeps the conservative new-tab path when listing open chats is not an array', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-8', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getOrderedSelectedComposerIds') {
                    return 'not-an-array';
                }
            },
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-8'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-8', { openInNewTab: true, inOwnDesign: true }] },
        ]);
    });

    it('does not open again when the content-bearing open call fails', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await assert.rejects(
            () => openEditorChat('chat-9', {
                executeCommand: async (command, ...args) => {
                    calls.push({ command, args });
                    if (command === 'composer.getOrderedSelectedComposerIds') {
                        return ['open-chat'];
                    }
                    if (command === 'composer.openComposer') {
                        throw new Error('open failed');
                    }
                },
                isUnusedEmptyChat: async () => false,
            }),
            /open failed/,
        );
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-9'] },
            { command: 'composer.getOrderedSelectedComposerIds', args: [] },
            { command: 'composer.openComposer', args: ['chat-9', { openInNewTab: true }] },
        ]);
    });
});

describe('openEditorPlan', () => {
    it('opens the plan without preview', async () => {
        const shown: Array<{ uri: string; preview: boolean }> = [];
        await openEditorPlan('file:///c:/plans/demo.plan.md', {
            showTextDocument: async (uri, options) => {
                shown.push({ uri, preview: options.preview });
            },
        });
        assert.deepEqual(shown, [{ uri: 'file:///c:/plans/demo.plan.md', preview: false }]);
    });

    it('does not fail when the plan editor opens but showTextDocument rejects', async () => {
        await openEditorPlan('file:///c:/plans/demo.plan.md', {
            showTextDocument: async () => {
                throw new Error('TextEditor unavailable');
            },
            listTabs: () => [{
                input: {
                    uri: {
                        scheme: 'file',
                        path: '/c:/plans/demo.plan.md',
                        fsPath: 'c:\\plans\\demo.plan.md',
                        toString: () => 'file:///c:/plans/demo.plan.md',
                    },
                    viewType: 'workbench.editor.markdownPlan',
                },
            }],
        });
    });
});
