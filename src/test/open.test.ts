import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openCursorChat } from '../cursor/open';

describe('openCursorChat', () => {
    it('preloads the composer before opening it', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openCursorChat('chat-1', async (command, ...args) => {
            calls.push({ command, args });
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-1'] },
            { command: 'composer.openComposer', args: ['chat-1'] },
        ]);
    });

    it('still opens the chat when preload fails', async () => {
        const calls: Array<{ command: string; args: unknown[] }> = [];
        await openCursorChat('chat-2', async (command, ...args) => {
            calls.push({ command, args });
            if (command === 'composer.getComposerHandleById') {
                throw new Error('handle serialization failed');
            }
        });
        assert.deepEqual(calls, [
            { command: 'composer.getComposerHandleById', args: ['chat-2'] },
            { command: 'composer.openComposer', args: ['chat-2'] },
        ]);
    });
});
