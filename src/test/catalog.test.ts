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
            platform: 'win32',
        });

        const byId = Object.fromEntries(catalog.chats.map(chat => [chat.id, chat]));
        assert.equal(byId['folder-chat']?.projectId, 'file:c:/projects/folderapp');
        assert.equal(
            byId['workspace-chat']?.projectId,
            'vscode-remote://ssh-remote+host/home/stb/stb.code-workspace',
        );
        assert.equal(byId['manifest-chat']?.projectId, 'file:c:/projects/manifestapp');
    });
});
