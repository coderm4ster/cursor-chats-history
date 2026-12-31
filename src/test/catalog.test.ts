import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCatalog, buildTree, relatedChatIds } from '../model/catalog';
import { ComposerHeaderRow, PlanFileRecord, PlanRegistryEntry, WorkspaceManifest } from '../model/types';

const header = (partial: Partial<ComposerHeaderRow> & { composerId: string; name: string }): ComposerHeaderRow => ({
    workspaceId: 'ws1',
    createdAt: 1,
    lastUpdatedAt: 10,
    isArchived: 0,
    isSubagent: 0,
    isDraft: false,
    workspaceIdentifier: {
        uri: { external: 'file:///c:/Projects/App', scheme: 'file', fsPath: 'c:\\Projects\\App' },
    },
    ...partial,
});

describe('catalog relations', () => {
    it('unions createdBy, editedBy, referencedBy and builtBy chat ids', () => {
        const entry: PlanRegistryEntry = {
            id: 'plan-a',
            name: 'Plan A',
            createdBy: 'chat-1',
            editedBy: ['chat-1', 'chat-2'],
            referencedBy: ['chat-3'],
            builtBy: { 'chat-2': ['todo'], 'chat-4': ['todo'] },
        };
        assert.deepEqual(relatedChatIds(entry).sort(), ['chat-1', 'chat-2', 'chat-3', 'chat-4']);
    });

    it('builds plan-to-chat and chat-to-plan trees and keeps unrelated roots', () => {
        const registry: Record<string, PlanRegistryEntry> = {
            'plan-a': {
                id: 'plan-a',
                name: 'Plan A',
                uri: { external: 'file:///c:/Users/me/.cursor/plans/plan-a.plan.md' },
                createdBy: 'chat-1',
                editedBy: ['chat-1', 'chat-2'],
                referencedBy: ['chat-1'],
                builtBy: { 'chat-2': ['x'] },
                lastUpdatedAt: 50,
            },
        };
        const planFiles: PlanFileRecord[] = [
            {
                id: 'plan-a',
                title: 'Plan A',
                uri: 'file:///c:/Users/me/.cursor/plans/plan-a.plan.md',
                modifiedAt: 40,
                completed: true,
            },
            {
                id: 'orphan-plan',
                title: 'Orphan',
                uri: 'file:///c:/Users/me/.cursor/plans/orphan-plan.plan.md',
                modifiedAt: 20,
                completed: false,
            },
        ];
        const headers = [
            header({ composerId: 'chat-1', name: 'Chat One', lastUpdatedAt: 30 }),
            header({ composerId: 'chat-2', name: 'Chat Two', lastUpdatedAt: 35 }),
            header({ composerId: 'chat-3', name: 'Lonely Chat', lastUpdatedAt: 15 }),
            header({ composerId: 'draft', name: 'Draft', isDraft: true }),
            header({ composerId: 'sub', name: 'Sub', isSubagent: 1 }),
            header({ composerId: 'empty', name: '   ' }),
        ];

        const catalog = buildCatalog({
            headers,
            planRegistry: registry,
            ofsPlanLinks: [{ composerId: 'chat-3', planUri: 'file:///c:/Users/me/.cursor/plans/orphan-plan.plan.md' }],
            manifests: [],
            planFiles,
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        assert.equal(catalog.chats.length, 3);
        assert.equal(catalog.plans.length, 2);

        const planTree = buildTree(catalog, 'plans');
        const planA = planTree.find(root => root.id === 'plan-a');
        assert.ok(planA);
        assert.equal(planA?.projectId, 'file:c:/projects/app');
        assert.equal(planA?.projectLabel, 'App');
        assert.deepEqual(planA?.children.map(child => child.id).sort(), ['chat-1', 'chat-2']);
        const orphan = planTree.find(root => root.id === 'orphan-plan');
        assert.deepEqual(orphan?.children.map(child => child.id), ['chat-3']);

        const chatTree = buildTree(catalog, 'chats');
        const lonely = chatTree.find(root => root.id === 'chat-3');
        assert.deepEqual(lonely?.children.map(child => child.id), ['orphan-plan']);
        const chatOne = chatTree.find(root => root.id === 'chat-1');
        assert.equal(chatOne?.projectId, 'file:c:/projects/app');
        assert.equal(chatOne?.projectLabel, 'App');
        assert.deepEqual(chatOne?.children.map(child => child.id), ['plan-a']);
    });
});

describe('project resolution', () => {
    it('resolves folder uri, configPath and workspace.json fallback', () => {
        const manifests: WorkspaceManifest[] = [
            { id: 'from-manifest', uri: 'file:///c:/Projects/ManifestApp', kind: 'folder' },
        ];
        const catalog = buildCatalog({
            headers: [
                header({
                    composerId: 'folder-chat',
                    name: 'Folder chat',
                    workspaceIdentifier: {
                        uri: { external: 'file:///c:/Projects/FolderApp' },
                    },
                }),
                header({
                    composerId: 'workspace-chat',
                    name: 'Workspace chat',
                    workspaceId: 'remote-ws',
                    workspaceIdentifier: {
                        configPath: {
                            external: 'vscode-remote://ssh-remote%2Bhost/home/stb/stb.code-workspace',
                            scheme: 'vscode-remote',
                        },
                    },
                }),
                header({
                    composerId: 'manifest-chat',
                    name: 'Manifest chat',
                    workspaceId: 'from-manifest',
                    workspaceIdentifier: {},
                }),
            ],
            planRegistry: {},
            ofsPlanLinks: [],
            manifests,
            planFiles: [],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.chats.map(chat => [chat.id, chat]));
        assert.equal(byId['folder-chat']?.projectId, 'file:c:/projects/folderapp');
        assert.equal(
            byId['workspace-chat']?.projectId,
            'vscode-remote://ssh-remote+host/home/stb/stb.code-workspace',
        );
        assert.equal(byId['workspace-chat']?.projectLabel, 'stb');
        assert.equal(byId['manifest-chat']?.projectId, 'file:c:/projects/manifestapp');
    });

    it('does not treat the global plans directory as a project', () => {
        const catalog = buildCatalog({
            headers: [
                header({
                    composerId: 'empty-window-chat',
                    name: 'Empty window chat',
                    workspaceId: '1794304375626',
                    workspaceIdentifier: { id: '1794304375626' },
                }),
            ],
            planRegistry: {
                'global-plan': {
                    id: 'global-plan',
                    name: 'Global plan',
                    uri: { external: 'file:///c:/Users/me/.cursor/plans/global-plan.plan.md' },
                    createdBy: 'empty-window-chat',
                    lastUpdatedAt: 20,
                },
            },
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [
                {
                    id: 'global-plan',
                    title: 'Global plan',
                    uri: 'file:///c:/Users/me/.cursor/plans/global-plan.plan.md',
                    modifiedAt: 20,
                    completed: false,
                },
                {
                    id: 'disk-only-plan',
                    title: 'Disk only plan',
                    uri: 'file:///c:/Users/me/.cursor/plans/disk-only-plan.plan.md',
                    modifiedAt: 10,
                    completed: false,
                },
            ],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.plans.map(plan => [plan.id, plan]));
        assert.equal(byId['global-plan']?.projectId, undefined);
        assert.equal(byId['global-plan']?.projectLabel, undefined);
        assert.equal(byId['disk-only-plan']?.projectId, undefined);
        assert.equal(byId['disk-only-plan']?.projectLabel, undefined);
        assert.notEqual(byId['global-plan']?.projectLabel, 'me');
        assert.notEqual(byId['disk-only-plan']?.projectLabel, 'me');
    });

    it('takes the project from a related chat when the plan has no createdBy project', () => {
        const catalog = buildCatalog({
            headers: [
                header({
                    composerId: 'shell-chat',
                    name: 'Shell chat',
                    workspaceIdentifier: {
                        uri: { external: 'file:///c:/Projects/ShellFuse' },
                    },
                }),
            ],
            planRegistry: {},
            ofsPlanLinks: [{
                composerId: 'shell-chat',
                planUri: 'file:///c:/Users/me/.cursor/plans/shellfuse-plan.plan.md',
            }],
            manifests: [],
            planFiles: [{
                id: 'shellfuse-plan',
                title: 'ShellFuse plan',
                uri: 'file:///c:/Users/me/.cursor/plans/shellfuse-plan.plan.md',
                modifiedAt: 15,
                completed: false,
            }],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const plan = catalog.plans.find(item => item.id === 'shellfuse-plan');
        assert.equal(plan?.projectId, 'file:c:/projects/shellfuse');
        assert.equal(plan?.projectLabel, 'ShellFuse');
    });

    it('still resolves a workspace plan path when the creating chat has no project', () => {
        const catalog = buildCatalog({
            headers: [
                header({
                    composerId: 'unknown-chat',
                    name: 'Unknown chat',
                    workspaceId: 'missing',
                    workspaceIdentifier: {},
                }),
            ],
            planRegistry: {
                'workspace-plan': {
                    id: 'workspace-plan',
                    name: 'Workspace plan',
                    uri: { external: 'file:///c:/Projects/Alpha/.cursor/plans/workspace-plan.plan.md' },
                    createdBy: 'unknown-chat',
                    lastUpdatedAt: 12,
                },
            },
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [{
                id: 'workspace-plan',
                title: 'Workspace plan',
                uri: 'file:///c:/Projects/Alpha/.cursor/plans/workspace-plan.plan.md',
                modifiedAt: 12,
                completed: false,
            }],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const plan = catalog.plans.find(item => item.id === 'workspace-plan');
        assert.equal(plan?.projectId, 'file:c:/projects/alpha');
        assert.equal(plan?.projectLabel, 'Alpha');
    });

    it('strips the code-workspace suffix from the label and keeps folder and workspace ids distinct', () => {
        const catalog = buildCatalog({
            headers: [
                header({
                    composerId: 'workspace-file-chat',
                    name: 'Workspace file chat',
                    workspaceIdentifier: {
                        configPath: {
                            external: 'file:///c:/Projects/Defold/CreativeBuildingBlocks.code-workspace',
                        },
                    },
                }),
                header({
                    composerId: 'folder-chat',
                    name: 'Folder chat',
                    workspaceIdentifier: {
                        uri: { external: 'file:///c:/Projects/Defold/CreativeBuildingBlocks' },
                    },
                }),
            ],
            planRegistry: {},
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.chats.map(chat => [chat.id, chat]));
        assert.equal(byId['workspace-file-chat']?.projectLabel, 'CreativeBuildingBlocks');
        assert.equal(
            byId['workspace-file-chat']?.projectId,
            'file:c:/projects/defold/creativebuildingblocks.code-workspace',
        );
        assert.equal(byId['folder-chat']?.projectLabel, 'CreativeBuildingBlocks');
        assert.equal(byId['folder-chat']?.projectId, 'file:c:/projects/defold/creativebuildingblocks');
        assert.notEqual(byId['workspace-file-chat']?.projectId, byId['folder-chat']?.projectId);
    });
});

describe('plan titles', () => {
    it('prefers the plan file title over the registry name in both trees', () => {
        const catalog = buildCatalog({
            headers: [
                header({ composerId: 'chat-plan', name: 'Plan chat', lastUpdatedAt: 30 }),
            ],
            planRegistry: {
                'plan-h1': {
                    id: 'plan-h1',
                    name: 'Plans készültségi rendezés',
                    uri: { external: 'file:///c:/Users/me/.cursor/plans/plan-h1.plan.md' },
                    createdBy: 'chat-plan',
                    lastUpdatedAt: 40,
                },
            },
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [{
                id: 'plan-h1',
                title: 'Plans nézet készültségi rendezése',
                uri: 'file:///c:/Users/me/.cursor/plans/plan-h1.plan.md',
                modifiedAt: 40,
                completed: true,
            }],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const planRoot = buildTree(catalog, 'plans').find(root => root.id === 'plan-h1');
        assert.equal(planRoot?.title, 'Plans nézet készültségi rendezése');

        const chatRoot = buildTree(catalog, 'chats').find(root => root.id === 'chat-plan');
        assert.equal(chatRoot?.children[0]?.title, 'Plans nézet készültségi rendezése');
    });
});

describe('archived chats', () => {
    it('keeps archived chats in the catalog and copies archived onto chat roots and plan children', () => {
        const catalog = buildCatalog({
            headers: [
                header({ composerId: 'chat-active', name: 'Active chat', lastUpdatedAt: 30 }),
                header({ composerId: 'chat-archived', name: 'Archived chat', lastUpdatedAt: 20, isArchived: 1 }),
            ],
            planRegistry: {
                'plan-archived': {
                    id: 'plan-archived',
                    name: 'Plan with archived chat',
                    uri: { external: 'file:///c:/Users/me/.cursor/plans/plan-archived.plan.md' },
                    createdBy: 'chat-archived',
                    lastUpdatedAt: 40,
                },
            },
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [{
                id: 'plan-archived',
                title: 'Plan with archived chat',
                uri: 'file:///c:/Users/me/.cursor/plans/plan-archived.plan.md',
                modifiedAt: 40,
                completed: false,
            }],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            platform: 'win32',
        });

        const archivedChat = catalog.chats.find(chat => chat.id === 'chat-archived');
        assert.equal(catalog.chats.length, 2);
        assert.equal(archivedChat?.archived, true);
        assert.equal(catalog.chats.find(chat => chat.id === 'chat-active')?.archived, false);

        const chatRoot = buildTree(catalog, 'chats').find(root => root.id === 'chat-archived');
        assert.equal(chatRoot?.archived, true);
        assert.equal(buildTree(catalog, 'chats').find(root => root.id === 'chat-active')?.archived, false);

        const planChild = buildTree(catalog, 'plans')
            .find(root => root.id === 'plan-archived')
            ?.children.find(child => child.id === 'chat-archived');
        assert.equal(planChild?.archived, true);
        assert.equal(buildTree(catalog, 'plans').find(root => root.id === 'plan-archived')?.archived, undefined);
    });
});

describe('workspace member assignment', () => {
    const membership = {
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

    const workspaceHeader = (
        partial: Partial<ComposerHeaderRow> & { composerId: string; name: string },
    ): ComposerHeaderRow => header({
        workspaceIdentifier: {
            configPath: { external: membership.uri },
        },
        ...partial,
    });

    it('assigns a workspace chat to the single matching member folder', () => {
        const catalog = buildCatalog({
            headers: [
                workspaceHeader({
                    composerId: 'game-chat',
                    name: 'Game chat',
                    trackedRepoPaths: ['c:\\Projects\\Defold\\CreativeBuildingBlocks'],
                }),
                workspaceHeader({
                    composerId: 'editor-chat',
                    name: 'Editor chat',
                }),
            ],
            planRegistry: {},
            ofsPlanLinks: [],
            ofsFileLinks: [{
                composerId: 'editor-chat',
                fileUri: 'file:///c:/Projects/Defold/Blocks%20Editor/modules/editor.lua',
            }],
            manifests: [],
            planFiles: [],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            workspaceMemberships: [membership],
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.chats.map(chat => [chat.id, chat]));
        assert.equal(byId['game-chat']?.projectId, 'file:c:/projects/defold/creativebuildingblocks');
        assert.equal(byId['game-chat']?.workspaceId, membership.workspaceId);
        assert.equal(byId['editor-chat']?.projectId, 'file:c:/projects/defold/blocks editor');
        assert.equal(byId['editor-chat']?.projectLabel, 'Blocks Editor');
    });

    it('keeps a workspace chat on the workspace when it matches zero or several folders', () => {
        const catalog = buildCatalog({
            headers: [
                workspaceHeader({
                    composerId: 'unknown-chat',
                    name: 'Unknown chat',
                }),
                workspaceHeader({
                    composerId: 'both-chat',
                    name: 'Both chat',
                    trackedRepoPaths: [
                        'c:\\Projects\\Defold\\CreativeBuildingBlocks',
                        'c:\\Projects\\Defold\\Blocks Editor',
                    ],
                }),
            ],
            planRegistry: {},
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            workspaceMemberships: [membership],
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.chats.map(chat => [chat.id, chat]));
        assert.equal(byId['unknown-chat']?.projectId, membership.workspaceId);
        assert.equal(byId['unknown-chat']?.workspaceId, membership.workspaceId);
        assert.equal(byId['both-chat']?.projectId, membership.workspaceId);
        assert.equal(byId['both-chat']?.workspaceLabel, 'CreativeBuildingBlocks');
    });

    it('assigns a workspace plan from its path or from the creating chat', () => {
        const catalog = buildCatalog({
            headers: [
                workspaceHeader({
                    composerId: 'game-chat',
                    name: 'Game chat',
                    trackedRepoPaths: ['c:\\Projects\\Defold\\CreativeBuildingBlocks'],
                }),
            ],
            planRegistry: {
                'path-plan': {
                    id: 'path-plan',
                    name: 'Path plan',
                    uri: { external: 'file:///c:/Projects/Defold/Blocks Editor/.cursor/plans/path-plan.plan.md' },
                    createdBy: 'game-chat',
                    lastUpdatedAt: 20,
                },
                'chat-plan': {
                    id: 'chat-plan',
                    name: 'Chat plan',
                    uri: { external: 'file:///c:/Users/me/.cursor/plans/chat-plan.plan.md' },
                    createdBy: 'game-chat',
                    lastUpdatedAt: 10,
                },
            },
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [
                {
                    id: 'path-plan',
                    title: 'Path plan',
                    uri: 'file:///c:/Projects/Defold/Blocks Editor/.cursor/plans/path-plan.plan.md',
                    modifiedAt: 20,
                    completed: false,
                },
                {
                    id: 'chat-plan',
                    title: 'Chat plan',
                    uri: 'file:///c:/Users/me/.cursor/plans/chat-plan.plan.md',
                    modifiedAt: 10,
                    completed: false,
                },
            ],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            workspaceMemberships: [membership],
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.plans.map(plan => [plan.id, plan]));
        assert.equal(byId['path-plan']?.projectId, 'file:c:/projects/defold/blocks editor');
        assert.equal(byId['path-plan']?.workspaceId, membership.workspaceId);
        assert.equal(byId['chat-plan']?.projectId, 'file:c:/projects/defold/creativebuildingblocks');
        assert.equal(byId['chat-plan']?.workspaceId, membership.workspaceId);
    });

    it('does not mark a standalone folder chat as a workspace item', () => {
        const catalog = buildCatalog({
            headers: [
                header({
                    composerId: 'folder-chat',
                    name: 'Folder chat',
                    workspaceIdentifier: {
                        uri: { external: 'file:///c:/Projects/Defold/CreativeBuildingBlocks' },
                    },
                }),
            ],
            planRegistry: {},
            ofsPlanLinks: [],
            manifests: [],
            planFiles: [],
            globalPlansDir: 'c:/Users/me/.cursor/plans',
            workspaceMemberships: [membership],
            platform: 'win32',
        });

        assert.equal(catalog.chats[0]?.projectId, 'file:c:/projects/defold/creativebuildingblocks');
        assert.equal(catalog.chats[0]?.workspaceId, undefined);
    });
});
