import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { groupRootsByProject, groupRootsForAllProjects, groupRootsForOpenWorkspace } from '../model/group';
import { TreeRoot, WorkspaceMembership } from '../model/types';

const root = (
    partial: Partial<TreeRoot> & { id: string; title: string; modifiedAt: number },
): TreeRoot => ({
    kind: 'plan',
    children: [],
    ...partial,
});

describe('groupRootsByProject', () => {
    it('splits roots by project and keeps the incoming root order inside each group', () => {
        const roots = [
            root({ id: 'b1', title: 'Beta later', modifiedAt: 30, projectId: 'beta', projectLabel: 'Beta' }),
            root({ id: 'a1', title: 'Alpha', modifiedAt: 20, projectId: 'alpha', projectLabel: 'Alpha' }),
            root({ id: 'b2', title: 'Beta earlier', modifiedAt: 10, projectId: 'beta', projectLabel: 'Beta' }),
        ];

        const groups = groupRootsByProject(roots, 'modified', 'desc');
        assert.deepEqual(groups.map(group => group.id), ['beta', 'alpha']);
        assert.deepEqual(groups[0]?.roots.map(item => item.id), ['b1', 'b2']);
        assert.deepEqual(groups[1]?.roots.map(item => item.id), ['a1']);
    });

    it('uses the latest root or child date as the group date', () => {
        const groups = groupRootsByProject([
            root({
                id: 'plan-a',
                title: 'Plan A',
                modifiedAt: 10,
                projectId: 'alpha',
                projectLabel: 'Alpha',
                children: [{ kind: 'chat', id: 'chat-a', title: 'Chat A', modifiedAt: 40 }],
            }),
        ], 'modified', 'desc');

        assert.equal(groups[0]?.modifiedAt, 40);
    });

    it('sorts groups by name and modified date in both directions', () => {
        const roots = [
            root({ id: '1', title: 'One', modifiedAt: 10, projectId: 'beta', projectLabel: 'Beta' }),
            root({ id: '2', title: 'Two', modifiedAt: 30, projectId: 'alpha', projectLabel: 'Alpha' }),
            root({ id: '3', title: 'Three', modifiedAt: 20, projectId: 'gamma', projectLabel: 'Gamma' }),
        ];

        assert.deepEqual(
            groupRootsByProject(roots, 'name', 'asc').map(group => group.label),
            ['Alpha', 'Beta', 'Gamma'],
        );
        assert.deepEqual(
            groupRootsByProject(roots, 'name', 'desc').map(group => group.label),
            ['Gamma', 'Beta', 'Alpha'],
        );
        assert.deepEqual(
            groupRootsByProject(roots, 'modified', 'desc').map(group => group.id),
            ['alpha', 'gamma', 'beta'],
        );
        assert.deepEqual(
            groupRootsByProject(roots, 'modified', 'asc').map(group => group.id),
            ['beta', 'gamma', 'alpha'],
        );
    });

    it('breaks name ties by the later group date and date ties by label', () => {
        const sameName = [
            root({ id: '1', title: 'One', modifiedAt: 10, projectId: 'older', projectLabel: 'Same' }),
            root({ id: '2', title: 'Two', modifiedAt: 40, projectId: 'newer', projectLabel: 'Same' }),
        ];
        assert.deepEqual(
            groupRootsByProject(sameName, 'name', 'asc').map(group => group.id),
            ['newer', 'older'],
        );

        const sameDate = [
            root({ id: '1', title: 'One', modifiedAt: 20, projectId: 'beta', projectLabel: 'Beta' }),
            root({ id: '2', title: 'Two', modifiedAt: 20, projectId: 'alpha', projectLabel: 'Alpha' }),
        ];
        assert.deepEqual(
            groupRootsByProject(sameDate, 'modified', 'desc').map(group => group.label),
            ['Alpha', 'Beta'],
        );
    });

    it('puts roots without a project into the No project group', () => {
        const groups = groupRootsByProject([
            root({ id: 'orphan', title: 'Orphan', modifiedAt: 5 }),
            root({ id: 'blank', title: 'Blank', modifiedAt: 8, projectId: '' }),
        ], 'name', 'asc');

        assert.equal(groups.length, 1);
        assert.equal(groups[0]?.id, 'no-project');
        assert.equal(groups[0]?.label, 'No project');
        assert.deepEqual(groups[0]?.roots.map(item => item.id), ['orphan', 'blank']);
    });

    it('marks vscode-remote groups as remote and leaves local groups unmarked', () => {
        const groups = groupRootsByProject([
            root({
                id: 'remote-plan',
                title: 'Remote plan',
                modifiedAt: 20,
                projectId: 'vscode-remote://ssh-remote+host/home/stb/stb.code-workspace',
                projectLabel: 'stb',
            }),
            root({
                id: 'local-plan',
                title: 'Local plan',
                modifiedAt: 10,
                projectId: 'file:c:/projects/app',
                projectLabel: 'App',
            }),
        ], 'modified', 'desc');

        assert.equal(groups[0]?.label, 'stb');
        assert.equal(groups[0]?.remote, true);
        assert.equal(groups[1]?.label, 'App');
        assert.equal(groups[1]?.remote, false);
    });

    it('returns an empty list for empty input', () => {
        assert.deepEqual(groupRootsByProject([], 'modified', 'desc'), []);
    });

    it('sorts groups by latest modified date when roots are ordered by completion', () => {
        const roots = [
            root({ id: 'b1', title: 'Beta later', modifiedAt: 30, completed: false, projectId: 'beta', projectLabel: 'Beta' }),
            root({ id: 'a1', title: 'Alpha', modifiedAt: 20, completed: true, projectId: 'alpha', projectLabel: 'Alpha' }),
            root({ id: 'b2', title: 'Beta earlier', modifiedAt: 10, completed: true, projectId: 'beta', projectLabel: 'Beta' }),
        ];

        const incompleteFirst = groupRootsByProject(roots, 'completed', 'asc');
        const completedFirst = groupRootsByProject(roots, 'completed', 'desc');
        assert.deepEqual(incompleteFirst.map(group => group.id), ['beta', 'alpha']);
        assert.deepEqual(completedFirst.map(group => group.id), ['beta', 'alpha']);
        assert.deepEqual(incompleteFirst[0]?.roots.map(item => item.id), ['b1', 'b2']);
        assert.deepEqual(completedFirst[0]?.roots.map(item => item.id), ['b1', 'b2']);
    });

    it('sorts groups by latest modified date when roots are ordered by archived state', () => {
        const roots = [
            root({ kind: 'chat', id: 'b1', title: 'Beta later', modifiedAt: 30, archived: false, projectId: 'beta', projectLabel: 'Beta' }),
            root({ kind: 'chat', id: 'a1', title: 'Alpha', modifiedAt: 20, archived: true, projectId: 'alpha', projectLabel: 'Alpha' }),
            root({ kind: 'chat', id: 'b2', title: 'Beta earlier', modifiedAt: 10, archived: true, projectId: 'beta', projectLabel: 'Beta' }),
        ];

        const activeFirst = groupRootsByProject(roots, 'archived', 'asc');
        const archivedFirst = groupRootsByProject(roots, 'archived', 'desc');
        assert.deepEqual(activeFirst.map(group => group.id), ['beta', 'alpha']);
        assert.deepEqual(archivedFirst.map(group => group.id), ['beta', 'alpha']);
        assert.deepEqual(activeFirst[0]?.roots.map(item => item.id), ['b1', 'b2']);
        assert.deepEqual(archivedFirst[0]?.roots.map(item => item.id), ['b1', 'b2']);
    });
});

describe('groupRootsForAllProjects', () => {
    const membership: WorkspaceMembership = {
        workspaceId: 'file:c:/projects/defold/creativebuildingblocks.code-workspace',
        label: 'CreativeBuildingBlocks',
        uri: 'file:///c:/Projects/Defold/CreativeBuildingBlocks.code-workspace',
        folders: [
            {
                id: 'file:c:/projects/defold/creativebuildingblocks',
                label: 'CreativeBuildingBlocks',
                uri: 'file:///c:/Projects/Defold/CreativeBuildingBlocks',
            },
            {
                id: 'file:c:/projects/defold/blocks editor',
                label: 'Blocks Editor',
                uri: 'file:///c:/Projects/Defold/Blocks Editor',
            },
        ],
    };

    it('nests assigned workspace projects and keeps unassigned roots on the workspace', () => {
        const groups = groupRootsForAllProjects([
            root({
                id: 'folder-chat',
                title: 'Folder chat',
                modifiedAt: 40,
                projectId: 'file:c:/projects/defold/creativebuildingblocks',
                projectLabel: 'CreativeBuildingBlocks',
            }),
            root({
                id: 'game-chat',
                title: 'Game chat',
                modifiedAt: 30,
                projectId: 'file:c:/projects/defold/creativebuildingblocks',
                projectLabel: 'CreativeBuildingBlocks',
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
            root({
                id: 'editor-chat',
                title: 'Editor chat',
                modifiedAt: 20,
                projectId: 'file:c:/projects/defold/blocks editor',
                projectLabel: 'Blocks Editor',
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
            root({
                id: 'workspace-chat',
                title: 'Workspace chat',
                modifiedAt: 10,
                projectId: membership.workspaceId,
                projectLabel: membership.label,
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
        ], 'modified', 'desc', [membership]);

        const folderGroup = groups.find(group => group.id === 'file:c:/projects/defold/creativebuildingblocks');
        const workspaceGroup = groups.find(group => group.id === membership.workspaceId);
        assert.equal(folderGroup?.roots.map(item => item.id).join(','), 'folder-chat');
        assert.equal(workspaceGroup?.workspace, true);
        assert.deepEqual(workspaceGroup?.roots.map(item => item.id), ['workspace-chat']);
        assert.deepEqual(workspaceGroup?.groups?.map(group => group.label), ['CreativeBuildingBlocks', 'Blocks Editor']);
        assert.equal(workspaceGroup?.groups?.[0]?.id, `${membership.workspaceId}::file:c:/projects/defold/creativebuildingblocks`);
        assert.deepEqual(workspaceGroup?.groups?.[1]?.roots.map(item => item.id), ['editor-chat']);
    });

    it('omits nested project groups that have no visible roots', () => {
        const groups = groupRootsForAllProjects([
            root({
                id: 'workspace-chat',
                title: 'Workspace chat',
                modifiedAt: 10,
                projectId: membership.workspaceId,
                projectLabel: membership.label,
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
        ], 'modified', 'desc', [membership]);

        assert.equal(groups.length, 1);
        assert.deepEqual(groups[0]?.groups, []);
        assert.deepEqual(groups[0]?.roots.map(item => item.id), ['workspace-chat']);
    });

    it('keeps an unreadable workspace as a single group', () => {
        const groups = groupRootsForAllProjects([
            root({
                id: 'workspace-chat',
                title: 'Workspace chat',
                modifiedAt: 10,
                projectId: 'file:c:/projects/missing.code-workspace',
                projectLabel: 'missing',
                workspaceId: 'file:c:/projects/missing.code-workspace',
                workspaceLabel: 'missing',
            }),
        ], 'modified', 'desc', []);

        assert.equal(groups.length, 1);
        assert.equal(groups[0]?.id, 'file:c:/projects/missing.code-workspace');
        assert.equal(groups[0]?.workspace, true);
        assert.equal(groups[0]?.groups, undefined);
    });
});

describe('groupRootsForOpenWorkspace', () => {
    it('shows the open workspace group with indented member projects', () => {
        const membership: WorkspaceMembership = {
            workspaceId: 'file:c:/projects/defold/creativebuildingblocks.code-workspace',
            label: 'CreativeBuildingBlocks',
            uri: 'file:///c:/Projects/Defold/CreativeBuildingBlocks.code-workspace',
            folders: [
                {
                    id: 'file:c:/projects/defold/creativebuildingblocks',
                    label: 'CreativeBuildingBlocks',
                    uri: 'file:///c:/Projects/Defold/CreativeBuildingBlocks',
                },
                {
                    id: 'file:c:/projects/defold/blocks editor',
                    label: 'Blocks Editor',
                    uri: 'file:///c:/Projects/Defold/Blocks Editor',
                },
            ],
        };
        const groups = groupRootsForOpenWorkspace([
            root({
                id: 'workspace-chat',
                title: 'Workspace chat',
                modifiedAt: 30,
                projectId: membership.workspaceId,
                projectLabel: membership.label,
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
            root({
                id: 'game-chat',
                title: 'Game chat',
                modifiedAt: 20,
                projectId: 'file:c:/projects/defold/creativebuildingblocks',
                projectLabel: 'CreativeBuildingBlocks',
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
            root({
                id: 'editor-chat',
                title: 'Editor chat',
                modifiedAt: 10,
                projectId: 'file:c:/projects/defold/blocks editor',
                projectLabel: 'Blocks Editor',
                workspaceId: membership.workspaceId,
                workspaceLabel: membership.label,
            }),
        ], 'modified', 'desc', membership);

        assert.equal(groups.length, 1);
        assert.equal(groups[0]?.workspace, true);
        assert.deepEqual(groups[0]?.roots.map(item => item.id), ['workspace-chat']);
        assert.deepEqual(groups[0]?.groups?.map(group => group.label), ['CreativeBuildingBlocks', 'Blocks Editor']);
        assert.equal(groups[0]?.groups?.[0]?.id, `${membership.workspaceId}::file:c:/projects/defold/creativebuildingblocks`);
    });

    it('shows a project group when only one project is open', () => {
        const groups = groupRootsForOpenWorkspace([
            root({
                id: 'plan-a',
                title: 'Plan A',
                modifiedAt: 10,
                projectId: 'file:c:/projects/app',
                projectLabel: 'App',
            }),
        ], 'modified', 'desc', {
            workspaceId: 'file:c:/projects/app',
            label: 'App',
            uri: 'file:///c:/Projects/App',
            folders: [{
                id: 'file:c:/projects/app',
                label: 'App',
                uri: 'file:///c:/Projects/App',
            }],
        });

        assert.equal(groups.length, 1);
        assert.equal(groups[0]?.label, 'App');
        assert.equal(groups[0]?.workspace, undefined);
        assert.deepEqual(groups[0]?.roots.map(item => item.id), ['plan-a']);
    });
});
