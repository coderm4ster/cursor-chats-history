import * as path from 'path';
import { pathToFileURL } from 'url';
import { ProjectRef, UriLike, WorkspaceIdentifier, WorkspaceManifest } from './types';

export interface ResolvedProject {
    id: string;
    label: string;
    uri: string;
}

export function uriLikeToExternal(uri: UriLike | undefined): string | undefined {
    if (!uri) {
        return undefined;
    }
    if (uri.external) {
        return uri.external;
    }
    if (uri.scheme && uri.path) {
        const authority = uri.authority ? `//${uri.authority}` : uri.scheme === 'file' ? '//' : '';
        return `${uri.scheme}:${authority}${uri.path.startsWith('/') ? uri.path : `/${uri.path}`}`;
    }
    if (uri.fsPath) {
        return pathToFileURL(uri.fsPath).toString();
    }
    return undefined;
}

export function normalizeProjectKey(input: string, platform: NodeJS.Platform = process.platform): string {
    const trimmed = input.trim();
    if (!trimmed) {
        return '';
    }

    const external = looksLikeUri(trimmed) ? trimmed : pathToFileURL(trimmed).toString();
    try {
        const url = new URL(external);
        const scheme = url.protocol.replace(/:$/, '').toLowerCase();
        if (scheme === 'file') {
            let pathname = decodeURIComponent(url.pathname).replace(/\\/g, '/');
            if (/^\/[A-Za-z]:/.test(pathname)) {
                pathname = pathname.slice(1);
            }
            pathname = pathname.replace(/\/+$/, '');
            if (platform === 'win32') {
                pathname = pathname.toLowerCase();
            }
            return `file:${pathname}`;
        }
        const authority = decodeURIComponent(url.host);
        const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '');
        return `${scheme}://${authority}${pathname}`;
    } catch {
        let fallback = trimmed.replace(/\\/g, '/').replace(/\/+$/, '');
        if (platform === 'win32') {
            fallback = fallback.toLowerCase();
        }
        return fallback;
    }
}

export function projectLabelFromUri(uri: string): string {
    try {
        const url = new URL(looksLikeUri(uri) ? uri : pathToFileURL(uri).toString());
        const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '');
        const base = stripCodeWorkspaceExtension(path.posix.basename(pathname.replace(/\\/g, '/')));
        return base || pathname || uri;
    } catch {
        const base = path.basename(uri) || uri;
        return stripCodeWorkspaceExtension(base);
    }
}

function stripCodeWorkspaceExtension(base: string): string {
    const suffix = '.code-workspace';
    if (base.length > suffix.length && base.toLowerCase().endsWith(suffix)) {
        return base.slice(0, -suffix.length) || base;
    }
    return base;
}

export function resolveChatProject(
    identifier: WorkspaceIdentifier | undefined,
    workspaceId: string,
    manifests: WorkspaceManifest[],
    platform: NodeJS.Platform = process.platform,
): ResolvedProject | undefined {
    const fromIdentifier =
        uriLikeToExternal(identifier?.uri) ||
        uriLikeToExternal(identifier?.configPath);
    if (fromIdentifier) {
        return toResolved(fromIdentifier, platform);
    }

    const manifestId = identifier?.id || workspaceId;
    const manifest = manifests.find(item => item.id === manifestId);
    if (manifest) {
        return toResolved(manifest.uri, platform);
    }
    return undefined;
}

export function toResolved(uri: string, platform: NodeJS.Platform = process.platform): ResolvedProject {
    return {
        id: normalizeProjectKey(uri, platform),
        label: projectLabelFromUri(uri),
        uri,
    };
}

export function isWorkspaceFileUri(uri: string): boolean {
    const normalized = uri.replace(/\\/g, '/').toLowerCase();
    return normalized.endsWith('.code-workspace') || normalized.endsWith('/workspace.json');
}

export function matchMemberFolder(
    pathOrUri: string,
    folders: ProjectRef[],
    platform: NodeJS.Platform = process.platform,
): ProjectRef | undefined {
    const key = normalizeProjectKey(memberMatchInput(pathOrUri), platform);
    if (!key) {
        return undefined;
    }
    let best: ProjectRef | undefined;
    for (const folder of folders) {
        if (key === folder.id || key.startsWith(`${folder.id}/`)) {
            if (!best || folder.id.length > best.id.length) {
                best = folder;
            }
        }
    }
    return best;
}

export function collectProjects(projects: Array<ResolvedProject | undefined>): ProjectRef[] {
    const byId = new Map<string, ProjectRef>();
    for (const project of projects) {
        if (!project?.id) {
            continue;
        }
        if (!byId.has(project.id)) {
            byId.set(project.id, { id: project.id, label: project.label, uri: project.uri });
        }
    }
    return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

export function planUriFromRegistry(uri: UriLike | undefined): string | undefined {
    return uriLikeToExternal(uri);
}

export function isWorkspacePlansUri(uri: string): boolean {
    const normalized = uri.replace(/\\/g, '/').toLowerCase();
    return normalized.includes('/.cursor/plans/');
}

export function isInsideGlobalPlansDir(
    uri: string,
    globalPlansDir: string,
    platform: NodeJS.Platform = process.platform,
): boolean {
    const planKey = pathOrUriMatchKey(uri, platform);
    const dirKey = pathOrUriMatchKey(globalPlansDir, platform);
    if (!planKey || !dirKey) {
        return false;
    }
    return planKey.startsWith(`${dirKey}/`);
}

function pathOrUriMatchKey(value: string, platform: NodeJS.Platform): string {
    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }
    const asUri = isFileSystemPath(trimmed) || !looksLikeUri(trimmed)
        ? pathToFileURL(trimmed).toString()
        : trimmed;
    return planMatchKey(asUri, platform).replace(/\/+$/, '');
}

function isFileSystemPath(value: string): boolean {
    return /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\') || (value.startsWith('/') && !value.startsWith('//'));
}

export function workspaceRootFromPlanUri(uri: string): string | undefined {
    const normalized = uri.replace(/\\/g, '/');
    const marker = '/.cursor/plans/';
    const index = normalized.toLowerCase().lastIndexOf(marker);
    if (index <= 0) {
        return undefined;
    }
    const root = normalized.slice(0, index);
    if (looksLikeUri(uri)) {
        try {
            const url = new URL(uri);
            url.pathname = root.includes('://') ? new URL(root).pathname : root.replace(/^[A-Za-z]:/, match => `/${match}`);
            if (!looksLikeUri(root) && /^[A-Za-z]:/.test(root)) {
                return pathToFileURL(root).toString();
            }
            if (looksLikeUri(root)) {
                return root;
            }
        } catch {
            // Fall through to the sliced root.
        }
    }
    if (/^[A-Za-z]:/.test(root) || root.startsWith('/')) {
        return looksLikeUri(uri) ? uri.slice(0, uri.toLowerCase().lastIndexOf('/.cursor/plans/')) : root;
    }
    return root;
}

function memberMatchInput(pathOrUri: string): string {
    const trimmed = pathOrUri.trim();
    if (/^[A-Za-z]:[\\/]/.test(trimmed) || trimmed.startsWith('\\\\') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
        return pathToFileURL(trimmed).toString();
    }
    return trimmed;
}

function looksLikeUri(value: string): boolean {
    return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value);
}

export function planMatchKey(uriOrPath: string, platform: NodeJS.Platform = process.platform): string {
    try {
        if (looksLikeUri(uriOrPath)) {
            const url = new URL(uriOrPath);
            const pathname = decodeURIComponent(url.pathname).replace(/\\/g, '/');
            const keyPath = platform === 'win32' && url.protocol === 'file:' ? pathname.toLowerCase() : pathname;
            return `${url.protocol}//${url.host}${keyPath}`;
        }
    } catch {
        // Fall through to filesystem normalization.
    }
    let normalized = uriOrPath.replace(/\\/g, '/');
    if (platform === 'win32') {
        normalized = normalized.toLowerCase();
    }
    return normalized;
}
