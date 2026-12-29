import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { PlanFileRecord, PlanRegistryEntry } from '../model/types';
import { planMatchKey, planUriFromRegistry } from '../model/project';
import {
    isPlanCompleted,
    parsePlanFrontmatter,
    planIdFromFilename,
    titleFromPlanFilename,
} from './frontmatter';
import { getGlobalPlansDir } from './paths';

export async function collectPlanFiles(
    registry: Record<string, PlanRegistryEntry>,
): Promise<PlanFileRecord[]> {
    const byKey = new Map<string, PlanFileRecord>();

    for (const file of listLocalPlanFiles(getGlobalPlansDir())) {
        addPlanFile(byKey, file);
    }

    for (const folder of vscode.workspace.workspaceFolders ?? []) {
        const plansRoot = vscode.Uri.joinPath(folder.uri, '.cursor', 'plans');
        for (const file of await listWorkspacePlanFiles(plansRoot)) {
            addPlanFile(byKey, file);
        }
    }

    for (const entry of Object.values(registry)) {
        const uri = planUriFromRegistry(entry.uri);
        if (!uri) {
            continue;
        }
        const existing = findPlanFile(byKey, uri, entry.id);
        if (existing) {
            if (entry.name) {
                existing.title = entry.name;
            }
            if (entry.lastUpdatedAt) {
                existing.modifiedAt = entry.lastUpdatedAt;
            }
            continue;
        }

        const loaded = await readPlanFromUri(uri, entry);
        if (loaded) {
            addPlanFile(byKey, loaded);
        }
    }

    return [...byKey.values()];
}

function addPlanFile(byKey: Map<string, PlanFileRecord>, file: PlanFileRecord): void {
    byKey.set(planMatchKey(file.uri), file);
    if (file.fsPath) {
        byKey.set(planMatchKey(file.fsPath), file);
    }
    byKey.set(file.id, file);
}

function findPlanFile(
    byKey: Map<string, PlanFileRecord>,
    uri: string,
    id: string,
): PlanFileRecord | undefined {
    return byKey.get(planMatchKey(uri)) || byKey.get(id);
}

function listLocalPlanFiles(dir: string): PlanFileRecord[] {
    if (!fs.existsSync(dir)) {
        return [];
    }
    const files: PlanFileRecord[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.plan.md')) {
            continue;
        }
        const fsPath = path.join(dir, entry.name);
        const loaded = readLocalPlanFile(fsPath);
        if (loaded) {
            files.push(loaded);
        }
    }
    return files;
}

function readLocalPlanFile(fsPath: string): PlanFileRecord | undefined {
    try {
        const text = fs.readFileSync(fsPath, 'utf8');
        const stat = fs.statSync(fsPath);
        return toPlanFileRecord(fsPath, vscode.Uri.file(fsPath).toString(), text, stat.mtimeMs);
    } catch {
        return undefined;
    }
}

async function listWorkspacePlanFiles(root: vscode.Uri): Promise<PlanFileRecord[]> {
    const files: PlanFileRecord[] = [];
    await walkPlanDir(root, files);
    return files;
}

async function walkPlanDir(dir: vscode.Uri, files: PlanFileRecord[]): Promise<void> {
    let entries: [string, vscode.FileType][];
    try {
        entries = await vscode.workspace.fs.readDirectory(dir);
    } catch {
        return;
    }
    for (const [name, type] of entries) {
        const child = vscode.Uri.joinPath(dir, name);
        if (type === vscode.FileType.Directory) {
            await walkPlanDir(child, files);
            continue;
        }
        if (!name.toLowerCase().endsWith('.plan.md')) {
            continue;
        }
        const loaded = await readPlanUri(child);
        if (loaded) {
            files.push(loaded);
        }
    }
}

async function readPlanFromUri(uri: string, entry: PlanRegistryEntry): Promise<PlanFileRecord | undefined> {
    try {
        const parsed = vscode.Uri.parse(uri);
        const loaded = await readPlanUri(parsed);
        if (loaded) {
            return {
                ...loaded,
                id: entry.id || loaded.id,
                title: entry.name || loaded.title,
                modifiedAt: entry.lastUpdatedAt || loaded.modifiedAt,
            };
        }
    } catch {
        return undefined;
    }
    return undefined;
}

async function readPlanUri(uri: vscode.Uri): Promise<PlanFileRecord | undefined> {
    try {
        const bytes = await vscode.workspace.fs.readFile(uri);
        const stat = await vscode.workspace.fs.stat(uri);
        const text = Buffer.from(bytes).toString('utf8');
        return toPlanFileRecord(uri.fsPath, uri.toString(), text, stat.mtime);
    } catch {
        return undefined;
    }
}

function toPlanFileRecord(fsPath: string, uri: string, text: string, modifiedAt: number): PlanFileRecord {
    const filename = path.basename(fsPath || uri);
    const frontmatter = parsePlanFrontmatter(text);
    return {
        id: planIdFromFilename(filename),
        title: frontmatter.name || titleFromPlanFilename(filename),
        uri,
        fsPath,
        modifiedAt,
        completed: isPlanCompleted(frontmatter.todos),
    };
}
