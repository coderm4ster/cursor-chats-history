import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { pathToFileURL } from 'url';
import { describe, it } from 'node:test';
import { readWorkspaceFolders } from '../editor/workspaces';

describe('readWorkspaceFolders', () => {
    it('resolves relative workspace folders and uses the name field as the label', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-and-chats-ws-'));
        const workspacePath = path.join(dir, 'CreativeBuildingBlocks.code-workspace');
        fs.writeFileSync(workspacePath, JSON.stringify({
            folders: [
                { path: 'CreativeBuildingBlocks' },
                { path: 'Blocks Editor', name: 'Blocks Editor' },
            ],
        }));

        try {
            const folders = await readWorkspaceFolders(pathToFileURL(workspacePath).toString());
            assert.equal(folders.length, 2);
            assert.equal(folders[0]?.label, 'CreativeBuildingBlocks');
            assert.equal(folders[1]?.label, 'Blocks Editor');
            assert.equal(
                folders[0]?.uri,
                pathToFileURL(path.join(dir, 'CreativeBuildingBlocks')).toString(),
            );
            assert.equal(
                folders[1]?.uri,
                pathToFileURL(path.join(dir, 'Blocks Editor')).toString(),
            );
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('returns an empty list for a missing or invalid workspace file', async () => {
        assert.deepEqual(await readWorkspaceFolders(pathToFileURL(path.join(os.tmpdir(), 'missing.code-workspace')).toString()), []);

        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-and-chats-ws-'));
        const workspacePath = path.join(dir, 'broken.code-workspace');
        fs.writeFileSync(workspacePath, '{not json');
        try {
            assert.deepEqual(await readWorkspaceFolders(pathToFileURL(workspacePath).toString()), []);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('reads a remote workspace through the provided reader', async () => {
        const folders = await readWorkspaceFolders(
            'vscode-remote://ssh-remote+host/home/stb/stb.code-workspace',
            async () => JSON.stringify({
                folders: [{ path: 'gui', name: 'gui' }],
            }),
        );
        assert.equal(folders.length, 1);
        assert.equal(folders[0]?.label, 'gui');
        assert.equal(folders[0]?.uri, 'vscode-remote://ssh-remote+host/home/stb/gui');
    });
});
