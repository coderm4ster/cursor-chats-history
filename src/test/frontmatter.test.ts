import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    isPlanCompleted,
    parsePlanFrontmatter,
    titleFromPlanFilename,
} from '../cursor/frontmatter';

describe('plan frontmatter', () => {
    it('reads name and todo statuses', () => {
        const parsed = parsePlanFrontmatter(`---
name: Aborted VM start
overview: ignored
todos:
  - id: one
    content: First
    status: completed
  - id: two
    content: Second
    status: in-progress
isProject: false
---

# Body
`);
        assert.equal(parsed.name, 'Aborted VM start');
        assert.deepEqual(parsed.todos.map(todo => todo.status), ['completed', 'in-progress']);
        assert.equal(isPlanCompleted(parsed.todos), false);
    });

    it('marks a plan completed only when every todo is completed', () => {
        assert.equal(isPlanCompleted([]), false);
        assert.equal(isPlanCompleted([{ status: 'completed' }, { status: 'completed' }]), true);
        assert.equal(isPlanCompleted([{ status: 'completed' }, { status: 'pending' }]), false);
        assert.equal(isPlanCompleted([{ status: 'error' }]), false);
    });

    it('builds a readable title from the filename when name is missing', () => {
        assert.equal(titleFromPlanFilename('aborted_vm_indítás_4af33b8b.plan.md'), 'aborted vm indítás');
    });
});
