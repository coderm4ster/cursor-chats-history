import assert from 'node:assert/strict';
import * as path from 'path';
import { describe, it } from 'node:test';
import { parseOfsContentKey, parseOfsPlanKey } from '../editor/db';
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
});
