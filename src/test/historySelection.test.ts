import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createHistorySelection } from '../html/historySelection';
import { HISTORY_VIEW_TEMPLATE } from '../html/historyViewTemplate';

const rows = ['a', 'b', 'c', 'd', 'e'].map(id => ({ kind: 'chat' as const, id, occurrence: id }));
const plain = { ctrlKey: false, shiftKey: false };
const ctrl = { ctrlKey: true, shiftKey: false };
const shift = { ctrlKey: false, shiftKey: true };
const both = { ctrlKey: true, shiftKey: true };

function fixture() {
    const selection = createHistorySelection();
    const click = (index: number, modifiers = ctrl) => selection.select('main', rows, rows[index], modifiers);
    const ids = () => rows.filter(row => selection.selected('main', row)).map(row => row.id).join('');
    return { selection, click, ids };
}

it('embeds the same self-contained factory in a valid script', () => {
    const source = createHistorySelection.toString();
    const script = HISTORY_VIEW_TEMPLATE.split('<script nonce="{{NONCE}}">')[1].split('</script>')[0];
    assert.ok(script.includes(source));
    assert.doesNotThrow(() => new Function(script));
    const selection = new Function(`return (${source})()`)();
    selection.select('main', rows, rows[0], ctrl);
    assert.equal(selection.selected('main', rows[0]), true);
});

it('toggles individual items and extends or replaces ranges around a fixed anchor', () => {
    const { click, ids } = fixture();
    click(0);
    click(0);
    assert.equal(ids(), '');
    click(0);
    click(2);
    click(4, both);
    assert.equal(ids(), 'acde');
    click(4, shift);
    assert.equal(ids(), 'cde');
    click(3, shift);
    assert.equal(ids(), 'cd');
    click(0, shift);
    assert.equal(ids(), 'abc');
});

it('replaces the selection with the clicked item', () => {
    const { click, ids } = fixture();
    click(0);
    click(2);
    click(4, plain);
    assert.equal(ids(), 'e');
    click(4, plain);
    assert.equal(ids(), 'e');
    click(1, shift);
    assert.equal(ids(), 'bcde');
});

it('anchors on the clicked occurrence, then deduplicates targets', () => {
    const { selection } = fixture();
    const duplicate = { ...rows[0], occurrence: 'other-parent/a' };
    const visible = [...rows, duplicate];
    selection.select('main', visible, duplicate, ctrl);
    selection.select('main', visible, rows[4], shift);
    assert.equal(selection.selected('main', rows[0]), true);
    assert.deepEqual(selection.openMenu('main', visible, duplicate, visible).map(item => item.id), ['e', 'a']);
});

it('discards a missing anchor and clears the other panel even for the same item', () => {
    const { click, selection, ids } = fixture();
    click(0);
    click(2);
    selection.reconcile('main', rows, rows);
    assert.equal(ids(), 'ac');
    selection.reconcile('main', rows.slice(0, 2), rows.slice(0, 2));
    assert.equal(ids(), 'a');
    click(4, both);
    assert.equal(ids(), 'ae');
    selection.select('pinned', rows, rows[0], shift);
    assert.equal(ids(), '');
    assert.equal(selection.selected('pinned', rows[0]), true);
    assert.equal(selection.selected('pinned', rows[1]), false);
    selection.reconcile('pinned', [], []);
    assert.equal(selection.selected('pinned', rows[0]), false);
});

it('keeps the selected group and anchor when the menu opens on a selected row', () => {
    const { click, selection, ids } = fixture();
    click(2);
    click(0);
    const targets = selection.openMenu('main', rows, rows[0], rows);
    selection.reconcile('main', rows, rows);
    assert.equal(ids(), 'ac');
    assert.deepEqual(targets.map(item => item.id), ['c', 'a']);
    click(1, shift);
    assert.equal(ids(), 'ab');
});

it('selects only the unselected row when its menu opens', () => {
    const { click, selection, ids } = fixture();
    click(0);
    click(2);
    const targets = selection.openMenu('main', rows, rows[4], rows);
    assert.equal(ids(), 'e');
    assert.deepEqual(targets.map(item => item.id), ['e']);
    click(3, shift);
    assert.equal(ids(), 'de');
});

it('snapshots menu targets so a later selection change does not rewrite them', () => {
    const { click, selection, ids } = fixture();
    click(2);
    click(0);
    const targets = selection.openMenu('main', rows, rows[0], rows);
    click(1, plain);
    assert.equal(ids(), 'b');
    assert.deepEqual(targets.map(item => item.id), ['c', 'a']);
    targets.push({ kind: 'chat', id: 'z' });
    assert.deepEqual(selection.openMenu('main', rows, rows[1], rows).map(item => item.id), ['b']);
});

it('keeps duplicate occurrences as one menu target and one selected key', () => {
    const { selection } = fixture();
    const duplicate = { ...rows[0], occurrence: 'other-parent/a' };
    const visible = [...rows, duplicate];
    selection.select('main', visible, rows[0], ctrl);
    assert.equal(selection.selected('main', duplicate), true);
    assert.equal(selection.count('main'), 1);
    assert.deepEqual(selection.openMenu('main', visible, duplicate, visible).map(item => item.id), ['a']);
    assert.equal(selection.selected('main', rows[0]), true);
});

it('uses the new order for a Shift range after the list is reordered', () => {
    const { click, selection, ids } = fixture();
    click(0);
    const reordered = [rows[4], rows[2], rows[0], rows[1], rows[3]];
    selection.reconcile('main', reordered, reordered);
    assert.equal(ids(), 'a');
    selection.select('main', reordered, reordered[0], shift);
    assert.equal(reordered.filter(row => selection.selected('main', row)).map(row => row.id).join(''), 'eca');
});

it('keeps temporarily missing keys during partial results and drops them on the complete result', () => {
    const { click, selection, ids } = fixture();
    click(0);
    click(2);
    click(4);
    selection.reconcile('main', [rows[0], rows[1]], [rows[0], rows[1]], true);
    assert.equal(ids(), 'ace');
    assert.deepEqual(selection.openMenu('main', [rows[0], rows[1]], rows[0], [rows[0], rows[1]]).map(item => item.id), ['a']);
    selection.reconcile('main', [rows[0], rows[2], rows[4]], [rows[0], rows[2], rows[4]]);
    assert.equal(ids(), 'ace');
    selection.reconcile('main', [rows[0], rows[1]], [rows[0], rows[1]]);
    assert.equal(ids(), 'a');
    selection.reconcile('main', rows, rows);
    assert.equal(ids(), 'a');
});

it('does not restore a permanently dropped item when it becomes visible again', () => {
    const { click, selection, ids } = fixture();
    click(0);
    click(2);
    selection.reconcile('main', rows.slice(0, 2), rows.slice(0, 2));
    assert.equal(ids(), 'a');
    selection.reconcile('main', rows, rows);
    assert.equal(ids(), 'a');
});

it('keeps a collapsed root and child selected, including after they are shown again', () => {
    const { selection } = fixture();
    const child = { kind: 'plan' as const, id: 'child', occurrence: 'a/child' };
    const items = [...rows, child];
    const collapsed = rows;
    selection.select('main', items, rows[0], ctrl);
    selection.select('main', items, child, ctrl);
    selection.select('main', items, rows[2], ctrl);
    selection.reconcile('main', collapsed, items);
    assert.equal(selection.selected('main', rows[0]), true);
    assert.equal(selection.selected('main', child), true);
    assert.equal(selection.selected('main', rows[2]), true);
    assert.equal(selection.count('main'), 3);
    selection.reconcile('main', items, items);
    assert.equal(selection.selected('main', child), true);
    assert.equal(selection.count('main'), 3);
});

it('does not move a hidden Shift anchor onto another occurrence of the same item', () => {
    const { selection } = fixture();
    const duplicate = { ...rows[0], occurrence: 'other-parent/a' };
    const visible = [...rows, duplicate];
    selection.select('main', visible, duplicate, plain);
    selection.reconcile('main', rows, visible);
    assert.equal(selection.selected('main', rows[0]), true);
    selection.select('main', rows, rows[2], shift);
    assert.equal(rows.filter(row => selection.selected('main', row)).map(row => row.id).join(''), 'c');
});

it('drops a selected item only when it leaves the panel, not when it is merely hidden', () => {
    const { selection } = fixture();
    const child = { kind: 'plan' as const, id: 'child', occurrence: 'a/child' };
    const items = [...rows, child];
    selection.select('main', items, child, plain);
    selection.select('main', items, rows[2], ctrl);
    selection.reconcile('main', rows.slice(1), items);
    assert.equal(selection.selected('main', child), true);
    assert.equal(selection.selected('main', rows[2]), true);
    selection.reconcile('main', rows.slice(1), rows.slice(1));
    assert.equal(selection.selected('main', child), false);
    assert.equal(selection.selected('main', rows[2]), true);
});

it('counts unique selected keys per panel and clears them together', () => {
    const { click, selection } = fixture();
    assert.equal(selection.count('main'), 0);
    assert.equal(selection.count('pinned'), 0);
    click(0);
    click(2);
    assert.equal(selection.count('main'), 2);
    assert.equal(selection.count('pinned'), 0);
    selection.select('pinned', rows, rows[1], plain);
    assert.equal(selection.count('main'), 0);
    assert.equal(selection.count('pinned'), 1);
    assert.equal(selection.clear(), true);
    assert.equal(selection.count('pinned'), 0);
    assert.equal(selection.clear(), false);
});

it('keeps hidden keys when Ctrl-clicking another row and replaces them on a plain click', () => {
    const { selection } = fixture();
    const child = { kind: 'plan' as const, id: 'child', occurrence: 'a/child' };
    const items = [...rows, child];
    selection.select('main', items, child, plain);
    selection.reconcile('main', rows, items);
    selection.select('main', rows, rows[2], ctrl);
    assert.equal(selection.selected('main', child), true);
    assert.equal(selection.selected('main', rows[2]), true);
    assert.equal(selection.count('main'), 2);
    selection.select('main', rows, rows[4], plain);
    assert.equal(selection.selected('main', child), false);
    assert.equal(selection.selected('main', rows[2]), false);
    assert.equal(selection.selected('main', rows[4]), true);
    assert.equal(selection.count('main'), 1);
});

it('includes hidden panel items in menu targets and skips items missing from a partial result', () => {
    const { selection } = fixture();
    const child = { kind: 'plan' as const, id: 'child', occurrence: 'a/child' };
    const items = [...rows, child];
    selection.select('main', items, rows[0], ctrl);
    selection.select('main', items, child, ctrl);
    selection.reconcile('main', rows, items);
    assert.deepEqual(selection.openMenu('main', rows, rows[0], items).map(item => item.id), ['a', 'child']);
    selection.reconcile('main', [rows[0]], [rows[0]], true);
    assert.equal(selection.selected('main', child), true);
    assert.deepEqual(selection.openMenu('main', [rows[0]], rows[0], [rows[0]]).map(item => item.id), ['a']);
});

it('clears transitional keys when the selection is cleared during a partial search', () => {
    const { click, selection, ids } = fixture();
    click(0);
    click(4);
    selection.reconcile('main', [rows[0]], [rows[0]], true);
    assert.equal(ids(), 'ae');
    assert.equal(selection.clear(), true);
    selection.reconcile('main', rows, rows);
    assert.equal(ids(), '');
});

it('clears the pinned selection when that panel becomes empty', () => {
    const { selection } = fixture();
    selection.select('pinned', rows, rows[1], plain);
    selection.select('pinned', rows, rows[3], ctrl);
    assert.equal(selection.selected('pinned', rows[1]), true);
    selection.reconcile('pinned', [], []);
    assert.equal(selection.selected('pinned', rows[1]), false);
    assert.equal(selection.selected('pinned', rows[3]), false);
});
