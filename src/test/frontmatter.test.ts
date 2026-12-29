import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    isPlanCompleted,
    parsePlanFrontmatter,
    titleFromPlanFilename,
    titleFromPlanHeading,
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

    it('reads the first body H1 as the plan title', () => {
        const title = titleFromPlanHeading(`---
name: Plans készültségi rendezés
overview: ignored
todos:
  - id: one
    content: First
    status: completed
isProject: false
---

# Plans nézet készültségi rendezése

## Cél
`);
        assert.equal(title, 'Plans nézet készültségi rendezése');
    });

    it('ignores H1 lines inside fenced code blocks', () => {
        const title = titleFromPlanHeading(`---
name: Fence plan
---

\`\`\`
# BEGIN Example
\`\`\`

# Real plan title
`);
        assert.equal(title, 'Real plan title');
    });

    it('returns undefined when the body has no H1', () => {
        assert.equal(titleFromPlanHeading(`---
name: Headingless plan
---

## Cél

Do the work.
`), undefined);
    });
});
