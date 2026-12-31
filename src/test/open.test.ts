import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EditorTabLike, openEditorChat, openEditorPlan } from '../editor/open';

describe('openEditorChat', () => {
    it('preloads the composer before opening the first chat tab', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-1', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
            },
            listTabs: () => [],
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-1'] },
            { command: 'composer.openComposer', args: ['chat-1', { openInNewTab: true, inOwnDesign: true }] },
        ]);
    });

    it('still opens the chat in a new tab when preload fails', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-2', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
                if (command === 'composer.getComposerHandleById') {
                    throw new Error('handle serialization failed');
                }
            },
            listTabs: () => [],
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-2'] },
            { command: 'composer.openComposer', args: ['chat-2', { openInNewTab: true, inOwnDesign: true }] },
        ]);
    });

    it('asks Cursor to open the chat in a new tab even when tabGroups cannot see chat tabs', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openEditorChat('chat-3', {
            executeCommand: async (command, ...args) => {
                calls.push({ command, args });
            },
            listTabs: () => [],
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-3'] },
            { command: 'composer.openComposer', args: ['chat-3', { openInNewTab: true, inOwnDesign: true }] },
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
