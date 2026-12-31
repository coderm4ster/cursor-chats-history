import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { projectLabelFromUri } from '../model/project';
import { WorkspaceFolderMember } from '../model/types';

export type WorkspaceFileReader = (uri: string) => Promise<string | undefined>;

export async function readWorkspaceFolders(
    workspaceUri: string,
    readRemote?: WorkspaceFileReader,
): Promise<WorkspaceFolderMember[]> {
    try {
        const text = await readWorkspaceText(workspaceUri, readRemote);
        if (!text) {
            return [];
        }
        const parsed = JSON.parse(text) as { folders?: unknown };
        if (!parsed || !Array.isArray(parsed.folders)) {
            return [];
        }
        const folders: WorkspaceFolderMember[] = [];
        for (const entry of parsed.folders) {
            const folder = resolveFolderEntry(entry, workspaceUri);
            if (folder) {
                folders.push(folder);
            }
        }
        return folders;
    } catch {
        return [];
    }
}

async function readWorkspaceText(
    workspaceUri: string,
    readRemote?: WorkspaceFileReader,
): Promise<string | undefined> {
    if (isFileUri(workspaceUri)) {
        const fsPath = fileUriToFsPath(workspaceUri);
        if (!fsPath || !fs.existsSync(fsPath)) {
            return undefined;
        }
        return fs.readFileSync(fsPath, 'utf8');
    }
    if (!readRemote) {
        return undefined;
    }
    return readRemote(workspaceUri);
}

function resolveFolderEntry(entry: unknown, workspaceUri: string): WorkspaceFolderMember | undefined {
    if (!entry || typeof entry !== 'object') {
        return undefined;
    }
    const raw = entry as { path?: unknown; uri?: unknown; name?: unknown };
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : undefined;
    if (typeof raw.uri === 'string' && raw.uri.trim()) {
        const uri = raw.uri.trim();
        return { uri, label: name || projectLabelFromUri(uri) };
    }
    if (typeof raw.path !== 'string' || !raw.path.trim()) {
        return undefined;
    }
    const folderPath = raw.path.trim();
    const uri = isAbsoluteFolderPath(folderPath)
        ? absolutePathToUri(folderPath, workspaceUri)
        : joinWorkspacePath(workspaceUri, folderPath);
    if (!uri) {
        return undefined;
    }
    return { uri, label: name || projectLabelFromUri(uri) };
}

function joinWorkspacePath(workspaceUri: string, relativePath: string): string | undefined {
    const normalizedRelative = relativePath.replace(/\\/g, '/');
    if (isFileUri(workspaceUri)) {
        const workspacePath = fileUriToFsPath(workspaceUri);
        if (!workspacePath) {
            return undefined;
        }
        return pathToFileURL(path.resolve(path.dirname(workspacePath), normalizedRelative)).toString();
    }
    try {
        const base = new URL(workspaceUri);
        const basePath = decodeURIComponent(base.pathname).replace(/\/+$/, '');
        const parent = basePath.slice(0, basePath.lastIndexOf('/')) || '/';
        const joined = path.posix.normalize(`${parent}/${normalizedRelative}`);
        base.pathname = joined.startsWith('/') ? joined : `/${joined}`;
        return base.toString();
    } catch {
        return undefined;
    }
}

function absolutePathToUri(folderPath: string, workspaceUri: string): string {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(folderPath)) {
        return folderPath;
    }
    if (isFileUri(workspaceUri) || !workspaceUri.includes('://')) {
        return pathToFileURL(folderPath).toString();
    }
    try {
        const base = new URL(workspaceUri);
        const pathname = folderPath.replace(/\\/g, '/');
        base.pathname = pathname.startsWith('/') ? pathname : `/${pathname}`;
        return base.toString();
    } catch {
        return pathToFileURL(folderPath).toString();
    }
}

function isAbsoluteFolderPath(folderPath: string): boolean {
    return path.isAbsolute(folderPath) || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(folderPath);
}

function isFileUri(uri: string): boolean {
    return uri.startsWith('file:') || (!uri.includes('://') && (path.isAbsolute(uri) || /^[A-Za-z]:[\\/]/.test(uri)));
}

function fileUriToFsPath(uri: string): string | undefined {
    try {
        if (uri.startsWith('file:')) {
            return fileURLToPath(uri);
        }
        return uri;
    } catch {
        return undefined;
    }
}
