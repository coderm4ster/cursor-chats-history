import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { isUnusedEmptyChat, parseOfsContentKey, parseOfsPlanKey, readChatSearchTexts } from '../editor/db';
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

    it('treats only a fully unused empty draft as an unused empty chat', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-and-chats-'));
        const dbPath = path.join(dir, 'state.vscdb');
        const emptyRichText = JSON.stringify({
            root: {
                children: [{ children: [], type: 'paragraph' }],
                type: 'root',
            },
        });
        const typedRichText = JSON.stringify({
            root: {
                children: [{ children: [{ text: 'typed request', type: 'text' }], type: 'paragraph' }],
                type: 'root',
            },
        });
        const db = new DatabaseSync(dbPath);
        try {
            db.exec('CREATE TABLE composerHeaders (composerId TEXT UNIQUE, isSubagent INTEGER, value BLOB)');
            db.exec('CREATE TABLE cursorDiskKV (key TEXT UNIQUE, value BLOB)');
            const insertHeader = db.prepare(
                'INSERT INTO composerHeaders (composerId, isSubagent, value) VALUES (?, ?, ?)',
            );
            const insertData = db.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)');

            insertHeader.run('empty-agent', 0, JSON.stringify({ isDraft: true }));
            insertData.run('composerData:empty-agent', JSON.stringify({
                isDraft: true,
                text: '',
                richText: '',
                fullConversationHeadersOnly: [],
                conversationMap: {},
                queueItems: [],
                addedFiles: 0,
            }));

            insertHeader.run('empty-rich', 0, JSON.stringify({ isDraft: true }));
            insertData.run('composerData:empty-rich', JSON.stringify({
                isDraft: true,
                text: '',
                richText: emptyRichText,
                fullConversationHeadersOnly: [],
                conversationMap: {},
                queueItems: [],
                addedFiles: 0,
            }));

            insertHeader.run('named-chat', 0, JSON.stringify({ name: 'Named chat' }));
            insertData.run('composerData:named-chat', JSON.stringify({
                name: 'Named chat',
                text: '',
                fullConversationHeadersOnly: [],
            }));

            insertHeader.run('typed-draft', 0, JSON.stringify({ isDraft: true }));
            insertData.run('composerData:typed-draft', JSON.stringify({
                isDraft: true,
                text: 'hello',
                fullConversationHeadersOnly: [],
            }));

            insertHeader.run('typed-rich', 0, JSON.stringify({ isDraft: true }));
            insertData.run('composerData:typed-rich', JSON.stringify({
                isDraft: true,
                text: '',
                richText: typedRichText,
                fullConversationHeadersOnly: [],
            }));

            insertHeader.run('persisted-draft', 0, JSON.stringify({ isDraft: true }));
            insertData.run('composerData:persisted-draft', JSON.stringify({
                isDraft: true,
                text: '',
                richText: '',
                fullConversationHeadersOnly: [],
                conversationMap: {},
                queueItems: [],
                addedFiles: 0,
            }));
            insertData.run('composerDraft:persisted-draft', JSON.stringify({
                text: 'keep this typed draft',
                richText: typedRichText,
            }));
        } finally {
            db.close();
        }

        try {
            assert.equal(await isUnusedEmptyChat('empty-agent', dbPath), true);
            assert.equal(await isUnusedEmptyChat('empty-rich', dbPath), true);
            assert.equal(await isUnusedEmptyChat('named-chat', dbPath), false);
            assert.equal(await isUnusedEmptyChat('typed-draft', dbPath), false);
            assert.equal(await isUnusedEmptyChat('typed-rich', dbPath), false);
            assert.equal(await isUnusedEmptyChat('persisted-draft', dbPath), false);
            assert.equal(await isUnusedEmptyChat('missing-chat', dbPath), false);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });
});
