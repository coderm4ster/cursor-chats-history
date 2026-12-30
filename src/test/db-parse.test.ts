import assert from 'node:assert/strict';
import * as path from 'path';
import { describe, it } from 'node:test';
import { parseOfsPlanKey } from '../editor/db';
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

    it('resolves Cursor user data paths', () => {
        assert.equal(
            getEditorUserDataDir({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, 'win32', 'C:\\Users\\me'),
            path.join('C:\\Users\\me\\AppData\\Roaming', 'Cursor'),
        );
        assert.equal(getGlobalPlansDir('/home/me'), path.join('/home/me', '.cursor', 'plans'));
    });
});
