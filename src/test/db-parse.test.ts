import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { parseOfsContentKey, parseOfsPlanKey, readChatSearchTexts } from '../editor/db';
import { getEditorUserDataDir, getGlobalPlansDir } from '../editor/paths';

describe('sqlite helpers', () => {
    it('parses ofsContent plan keys', () => {
        const parsed = parseOfsPlanKey(
            'ofsContent:f1041e6f-7613-4664-b408-ca50bf816c81:file:///c%3A/Users/me/.cursor/plans/demo_abcd1234.plan.md',
        );
        assert.deepEqual(parsed, {
            composerId: 'f1041e6f-7613-4664-b408-ca50bf816c81',
            planUri: 'file:///c%3A/Users/me/.cursor/plans/demo_abcd1234.plan.md',
        });
        assert.equal(parseOfsPlanKey('ofsContent:abc:file:///tmp/readme.md'), undefined);
    });

    it('parses ofsContent file keys that are not plans', () => {
        const parsed = parseOfsContentKey(
            'ofsContent:bf059c8d-9c4f-48ef-ba88-1bbe1124b5be:file:///c%3A/Projects/Defold/Blocks%20Editor/main/scripts/gui.script',
        );
        assert.deepEqual(parsed, {
            composerId: 'bf059c8d-9c4f-48ef-ba88-1bbe1124b5be',
            fileUri: 'file:///c%3A/Projects/Defold/Blocks%20Editor/main/scripts/gui.script',
        });
        assert.equal(parseOfsContentKey('composerData:abc'), undefined);
    });

    it('resolves Cursor user data paths', () => {
        assert.equal(
            getEditorUserDataDir({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, 'win32', 'C:\\Users\\me'),
            path.join('C:\\Users\\me\\AppData\\Roaming', 'Cursor'),
        );
        assert.equal(getGlobalPlansDir('/home/me'), path.join('/home/me', '.cursor', 'plans'));
    });

    it('joins chat bubble text in header order and skips thinking', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-and-chats-'));
        const dbPath = path.join(dir, 'state.vscdb');
        const db = new DatabaseSync(dbPath);
        try {
            db.exec('CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB)');
            const insert = db.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)');
            insert.run('composerData:chat-1', JSON.stringify({
                fullConversationHeadersOnly: [
                    { bubbleId: 'b2', type: 2 },
                    { bubbleId: 'b1', type: 1 },
                ],
            }));
            insert.run('bubbleId:chat-1:b1', JSON.stringify({
                type: 1,
                text: 'first user line',
                thinking: 'secret thinking',
            }));
            insert.run('bubbleId:chat-1:b2', JSON.stringify({
                type: 2,
                text: 'second assistant line',
                thinking: 'hidden reasoning',
            }));
            insert.run('bubbleId:chat-1:orphan', JSON.stringify({
                type: 2,
                text: 'not in headers',
            }));
        } finally {
            db.close();
        }

        try {
            const texts = await readChatSearchTexts('chat-1', dbPath);
            assert.equal(texts.get('chat-1'), 'second assistant line\nfirst user line');
            assert.equal(texts.get('chat-1')?.includes('secret thinking'), false);
            assert.equal(texts.get('chat-1')?.includes('hidden reasoning'), false);
            assert.equal(texts.get('chat-1')?.includes('not in headers'), false);

            const missing = await readChatSearchTexts('missing-chat', dbPath);
            assert.equal(missing.get('missing-chat'), '');
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });
});
