import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createHistoryListDiff } from '../html/historyListDiff';
import { HISTORY_VIEW_TEMPLATE } from '../html/historyViewTemplate';

const diff = createHistoryListDiff();

const child = (id: string, title = id, modifiedAt = 1) => ({
    kind: 'chat' as const,
    id,
    title,
    modifiedAt,
});

const root = (id: string, children = [child(id + '-child')], title = id, modifiedAt = 1) => ({
    kind: 'plan' as const,
    id,
    title,
    modifiedAt,
    children,
});

interface TestGroup {
    id: string;
    label: string;
    remote: boolean;
    modifiedAt: number;
    roots: ReturnType<typeof root>[];
    groups: TestGroup[];
}

const group = (id: string, roots = [root(id + '-root')], groups: TestGroup[] = []): TestGroup => ({
    id,
    label: id,
    remote: false,
    modifiedAt: 1,
    roots,
    groups,
});

it('embeds the same self-contained list diff factory in a valid script', () => {
    const source = createHistoryListDiff.toString();
    const script = HISTORY_VIEW_TEMPLATE.split('<script nonce="{{NONCE}}">')[1].split('</script>')[0];
    assert.ok(script.includes(source));
    assert.doesNotThrow(() => new Function(script));
    const embedded = new Function(`return (${source})()`)();
    assert.equal(embedded.diffPanel(
        { groupMode: 'flat', roots: [root('a')], groups: [], error: '' },
        { groupMode: 'flat', roots: [root('a')], groups: [], error: '' },
    ).unchanged, true);
});

it('reports an unchanged flat tree', () => {
    const panel = { groupMode: 'flat', roots: [root('a'), root('b')], groups: [], error: '' };
    const result = diff.diffPanel(panel, panel);
    assert.equal(result.replace, false);
    assert.equal(result.unchanged, true);
});

it('detects a new root, a deleted root, a title change and a reorder', () => {
    const prev = { groupMode: 'flat', roots: [root('a'), root('b')], groups: [], error: '' };
    const added = diff.diffPanel(prev, { ...prev, roots: [root('a'), root('b'), root('c')] });
    assert.deepEqual(added.roots?.added, [diff.rootOccurrence(root('c'), [])]);
    const removed = diff.diffPanel(prev, { ...prev, roots: [root('a')] });
    assert.deepEqual(removed.roots?.removed, [diff.rootOccurrence(root('b'), [])]);
    const updated = diff.diffPanel(prev, { ...prev, roots: [root('a', undefined, 'Alpha', 2), root('b')] });
    assert.deepEqual(updated.roots?.updated, [diff.rootOccurrence(root('a'), [])]);
    const reordered = diff.diffPanel(prev, { ...prev, roots: [root('b'), root('a')] });
    assert.equal(reordered.roots?.reordered, true);
});

it('detects child addition and removal under a root', () => {
    const prevRoot = root('a', [child('one')]);
    const nextRoot = root('a', [child('one'), child('two')]);
    const added = diff.diffPanel(
        { groupMode: 'flat', roots: [prevRoot], groups: [], error: '' },
        { groupMode: 'flat', roots: [nextRoot], groups: [], error: '' },
    );
    const key = diff.rootOccurrence(nextRoot, []);
    assert.deepEqual(added.roots?.children[key].added, [diff.childOccurrence(child('two'), [[], 'plan', 'a'])]);
    const removed = diff.diffPanel(
        { groupMode: 'flat', roots: [nextRoot], groups: [], error: '' },
        { groupMode: 'flat', roots: [prevRoot], groups: [], error: '' },
    );
    assert.deepEqual(removed.roots?.children[key].removed, [diff.childOccurrence(child('two'), [[], 'plan', 'a'])]);
});

it('detects a group appearing or disappearing and nested child changes', () => {
    const prev = { groupMode: 'projects', roots: [], groups: [group('alpha')], error: '' };
    const appeared = diff.diffPanel(prev, { ...prev, groups: [group('alpha'), group('beta')] });
    assert.deepEqual(appeared.groups?.added, [diff.groupPathKey(['beta'])]);
    const disappeared = diff.diffPanel(
        { groupMode: 'projects', roots: [], groups: [group('alpha'), group('beta')], error: '' },
        prev,
    );
    assert.deepEqual(disappeared.groups?.removed, [diff.groupPathKey(['beta'])]);
    const nestedPrev = group('alpha', [root('plan', [child('one')])]);
    const nestedNext = group('alpha', [root('plan', [child('one'), child('two')])]);
    const nested = diff.diffPanel(
        { groupMode: 'projects', roots: [], groups: [nestedPrev], error: '' },
        { groupMode: 'projects', roots: [], groups: [nestedNext], error: '' },
    );
    assert.equal(nested.unchanged, false);
    assert.equal(nested.groups?.updated.includes(diff.groupPathKey(['alpha'])), true);
});

it('requires replace when the panel becomes empty, errors, or changes grouping', () => {
    const filled = { groupMode: 'flat', roots: [root('a')], groups: [], error: '' };
    assert.equal(diff.panelNeedsReplace(filled, { ...filled, roots: [] }), true);
    assert.equal(diff.panelNeedsReplace(filled, { ...filled, error: 'failed' }), true);
    assert.equal(diff.panelNeedsReplace(filled, { groupMode: 'projects', roots: [], groups: [group('alpha')], error: '' }), true);
});
