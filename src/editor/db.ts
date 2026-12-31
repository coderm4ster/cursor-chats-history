import * as fs from 'fs';
import * as path from 'path';
import { DatabaseSync } from 'node:sqlite';
import {
    ComposerHeaderRow,
    EditorSnapshot,
    OfsFileLink,
    OfsPlanLink,
    PlanRegistryEntry,
    UriLike,
    WorkspaceIdentifier,
    WorkspaceManifest,
} from '../model/types';
import { getGlobalDbPath, getWorkspaceStorageDir } from './paths';

const BUSY_RETRY_MS = [150, 300, 500];

export class EditorDbError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'EditorDbError';
    }
}

export async function readEditorSnapshot(dbPath: string = getGlobalDbPath()): Promise<EditorSnapshot> {
    const headersAndRegistry = await withBusyRetry(() => readDatabase(dbPath));
    const manifests = readWorkspaceManifests(getWorkspaceStorageDir());
    return { ...headersAndRegistry, manifests };
}

export async function readChatSearchTexts(
    composerIds: string | readonly string[],
    dbPath: string = getGlobalDbPath(),
): Promise<Map<string, string>> {
    const ids = (Array.isArray(composerIds) ? composerIds : [composerIds])
        .filter((id): id is string => typeof id === 'string' && id.length > 0);
    return withBusyRetry(() => readChatSearchTextsFromDb(dbPath, ids));
}

export async function isUnusedEmptyChat(
    composerId: string,
    dbPath: string = getGlobalDbPath(),
): Promise<boolean> {
    if (!composerId) {
        return false;
    }
    try {
        return await withBusyRetry(() => readUnusedEmptyChat(dbPath, composerId));
    } catch {
        return false;
    }
}

function readChatSearchTextsFromDb(dbPath: string, composerIds: string[]): Map<string, string> {
    const texts = new Map<string, string>();
    if (!composerIds.length) {
        return texts;
    }
    if (!fs.existsSync(dbPath)) {
        throw new EditorDbError(`Grok Build database not found: ${dbPath}`);
    }

    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
        for (const composerId of composerIds) {
            texts.set(composerId, readOneChatSearchText(db, composerId));
        }
        return texts;
    } finally {
        db.close();
    }
}

function readOneChatSearchText(db: DatabaseSync, composerId: string): string {
    try {
        const headerIds = readConversationBubbleIds(db, composerId);
        const parts: string[] = [];
        if (headerIds) {
            for (const bubbleId of headerIds) {
                const text = readBubbleText(db, composerId, bubbleId);
                if (text) {
                    parts.push(text);
                }
            }
            return parts.join('\n');
        }

        const rows = db.prepare(
            'SELECT key, value FROM cursorDiskKV WHERE key >= ? AND key < ?',
        ).all(`bubbleId:${composerId}:`, `bubbleId:${composerId};`) as Array<Record<string, unknown>>;
        for (const row of rows) {
            const text = bubbleSearchText(parseJsonObject(asText(row.value)));
            if (text) {
                parts.push(text);
            }
        }
        return parts.join('\n');
    } catch (error) {
        if (isBusyError(error)) {
            throw error;
        }
        return '';
    }
}

function readUnusedEmptyChat(dbPath: string, composerId: string): boolean {
    if (!fs.existsSync(dbPath)) {
        return false;
    }

    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
        const header = db.prepare(
            'SELECT isSubagent, value FROM composerHeaders WHERE composerId = ?',
        ).get(composerId) as { isSubagent?: unknown; value?: unknown } | undefined;
        if (!header) {
            return false;
        }
        const headerValue = parseJsonObject(asText(header.value));
        if (asCount(header.isSubagent) > 0 || headerValue?.isSubagent === true) {
            return false;
        }
        if (hasTrimmedText(headerValue?.name)) {
            return false;
        }
        if (headerValue?.isProject === true || headerValue?.isSpec === true) {
            return false;
        }

        const row = db.prepare('SELECT value FROM cursorDiskKV WHERE key = ?').get(`composerData:${composerId}`) as
            | { value?: unknown }
            | undefined;
        if (!row) {
            if (composerDraftHasUserText(db, composerId)) {
                return false;
            }
            return headerValue?.isDraft === true || !hasTrimmedText(headerValue?.name);
        }

        const data = parseJsonObject(asText(row.value));
        if (!data) {
            return false;
        }
        if (hasTrimmedText(data.name)) {
            return false;
        }
        if (data.isProject === true || data.isSpec === true || data.isBestOfNSubcomposer === true) {
            return false;
        }
        if (hasTrimmedText(data.text) || richTextHasUserText(data.richText)) {
            return false;
        }
        if (composerDraftHasUserText(db, composerId)) {
            return false;
        }
        if (Array.isArray(data.fullConversationHeadersOnly) && data.fullConversationHeadersOnly.length > 0) {
            return false;
        }
        if (data.conversationMap && typeof data.conversationMap === 'object' && Object.keys(data.conversationMap).length > 0) {
            return false;
        }
        if (Array.isArray(data.queueItems) && data.queueItems.length > 0) {
            return false;
        }
        return asCount(data.addedFiles) === 0;
    } finally {
        db.close();
    }
}

function composerDraftHasUserText(db: DatabaseSync, composerId: string): boolean {
    const row = db.prepare('SELECT value FROM cursorDiskKV WHERE key = ?').get(`composerDraft:${composerId}`) as
        | { value?: unknown }
        | undefined;
    if (!row) {
        return false;
    }
    const raw = asText(row.value);
    const draft = parseJsonObject(raw);
    if (!draft) {
        return hasTrimmedText(raw);
    }
    return hasTrimmedText(draft.text) || richTextHasUserText(draft.richText);
}

function hasTrimmedText(value: unknown): boolean {
    return typeof value === 'string' && value.trim().length > 0;
}

function richTextHasUserText(value: unknown): boolean {
    if (typeof value !== 'string') {
        return false;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return false;
    }
    try {
        return jsonHasNonEmptyText(JSON.parse(trimmed) as unknown);
    } catch {
        return true;
    }
}

function jsonHasNonEmptyText(value: unknown): boolean {
    if (!value || typeof value !== 'object') {
        return false;
    }
    if (Array.isArray(value)) {
        return value.some(item => jsonHasNonEmptyText(item));
    }
    const record = value as Record<string, unknown>;
    if (hasTrimmedText(record.text)) {
        return true;
    }
    return Object.values(record).some(item => jsonHasNonEmptyText(item));
}

function asCount(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'bigint') {
        return Number(value);
    }
    if (typeof value === 'string' && value.trim()) {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
}

function readConversationBubbleIds(db: DatabaseSync, composerId: string): string[] | undefined {
    const row = db.prepare('SELECT value FROM cursorDiskKV WHERE key = ?').get(`composerData:${composerId}`) as
        | { value?: unknown }
        | undefined;
    if (!row) {
        return undefined;
    }
    const parsed = parseJsonObject(asText(row.value));
    const headers = parsed?.fullConversationHeadersOnly;
    if (!Array.isArray(headers) || !headers.length) {
        return undefined;
    }
    const ids: string[] = [];
    for (const item of headers) {
        if (!item || typeof item !== 'object') {
            continue;
        }
        const bubbleId = (item as { bubbleId?: unknown }).bubbleId;
        if (typeof bubbleId === 'string' && bubbleId) {
            ids.push(bubbleId);
        }
    }
    return ids.length ? ids : undefined;
}

function readBubbleText(db: DatabaseSync, composerId: string, bubbleId: string): string {
    const row = db.prepare('SELECT value FROM cursorDiskKV WHERE key = ?').get(`bubbleId:${composerId}:${bubbleId}`) as
        | { value?: unknown }
        | undefined;
    if (!row) {
        return '';
    }
    return bubbleSearchText(parseJsonObject(asText(row.value)));
}

function bubbleSearchText(parsed: Record<string, unknown> | undefined): string {
    return typeof parsed?.text === 'string' ? parsed.text.trim() : '';
}

function readDatabase(dbPath: string): Omit<EditorSnapshot, 'manifests'> {
    if (!fs.existsSync(dbPath)) {
        throw new EditorDbError(`Grok Build database not found: ${dbPath}`);
    }

    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
        return {
            headers: readComposerHeaders(db),
            planRegistry: readPlanRegistry(db),
            ...readOfsLinks(db),
        };
    } finally {
        db.close();
    }
}

function readComposerHeaders(db: DatabaseSync): ComposerHeaderRow[] {
    const rows = db.prepare(
        'SELECT composerId, workspaceId, createdAt, lastUpdatedAt, isArchived, isSubagent, value FROM composerHeaders',
    ).all() as Array<Record<string, unknown>>;

    const headers: ComposerHeaderRow[] = [];
    for (const row of rows) {
        const value = parseJsonObject(asText(row.value));
        headers.push({
            composerId: String(row.composerId ?? ''),
            workspaceId: String(row.workspaceId ?? ''),
            createdAt: asNumber(row.createdAt),
            lastUpdatedAt: asNumber(row.lastUpdatedAt),
            isArchived: asNumber(row.isArchived),
            isSubagent: asNumber(row.isSubagent),
            name: typeof value?.name === 'string' ? value.name : '',
            isDraft: value?.isDraft === true,
            workspaceIdentifier: parseWorkspaceIdentifier(value?.workspaceIdentifier),
            trackedRepoPaths: parseTrackedRepoPaths(value?.trackedGitRepos),
        });
    }
    return headers;
}

function readPlanRegistry(db: DatabaseSync): Record<string, PlanRegistryEntry> {
    const row = db.prepare('SELECT value FROM ItemTable WHERE key = ?').get('composer.planRegistry') as
        | { value?: unknown }
        | undefined;
    if (!row) {
        return {};
    }
    const parsed = parseJsonObject(asText(row.value));
    if (!parsed) {
        return {};
    }

    const registry: Record<string, PlanRegistryEntry> = {};
    for (const [key, raw] of Object.entries(parsed)) {
        if (!raw || typeof raw !== 'object') {
            continue;
        }
        const entry = raw as Record<string, unknown>;
        registry[key] = {
            id: typeof entry.id === 'string' ? entry.id : key,
            name: typeof entry.name === 'string' ? entry.name : key,
            uri: parseUriLike(entry.uri),
            createdBy: typeof entry.createdBy === 'string' ? entry.createdBy : undefined,
            editedBy: asStringArray(entry.editedBy),
            referencedBy: asStringArray(entry.referencedBy),
            builtBy: asBuiltBy(entry.builtBy),
            lastUpdatedAt: typeof entry.lastUpdatedAt === 'number' ? entry.lastUpdatedAt : undefined,
            createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : undefined,
        };
    }
    return registry;
}

function readOfsLinks(db: DatabaseSync): { ofsPlanLinks: OfsPlanLink[]; ofsFileLinks: OfsFileLink[] } {
    const rows = db.prepare(
        "SELECT key FROM cursorDiskKV WHERE key LIKE 'ofsContent:%'",
    ).all() as Array<{ key?: unknown }>;

    const ofsPlanLinks: OfsPlanLink[] = [];
    const ofsFileLinks: OfsFileLink[] = [];
    for (const row of rows) {
        const key = asText(row.key);
        const file = parseOfsContentKey(key);
        if (file) {
            ofsFileLinks.push(file);
        }
        const plan = parseOfsPlanKey(key);
        if (plan) {
            ofsPlanLinks.push(plan);
        }
    }
    return { ofsPlanLinks, ofsFileLinks };
}

export function parseOfsContentKey(key: string): OfsFileLink | undefined {
    if (!key.startsWith('ofsContent:')) {
        return undefined;
    }
    const rest = key.slice('ofsContent:'.length);
    const splitAt = rest.indexOf(':');
    if (splitAt <= 0) {
        return undefined;
    }
    const composerId = rest.slice(0, splitAt);
    const fileUri = rest.slice(splitAt + 1);
    if (!composerId || !fileUri) {
        return undefined;
    }
    return { composerId, fileUri };
}

export function parseOfsPlanKey(key: string): OfsPlanLink | undefined {
    const parsed = parseOfsContentKey(key);
    if (!parsed || !parsed.fileUri.toLowerCase().endsWith('.plan.md')) {
        return undefined;
    }
    return { composerId: parsed.composerId, planUri: parsed.fileUri };
}

export function readWorkspaceManifests(storageDir: string): WorkspaceManifest[] {
    if (!fs.existsSync(storageDir)) {
        return [];
    }

    const manifests: WorkspaceManifest[] = [];
    for (const entry of fs.readdirSync(storageDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) {
            continue;
        }
        const manifestPath = path.join(storageDir, entry.name, 'workspace.json');
        if (!fs.existsSync(manifestPath)) {
            continue;
        }
        try {
            const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
                folder?: unknown;
                workspace?: unknown;
            };
            if (typeof parsed.folder === 'string' && parsed.folder) {
                manifests.push({ id: entry.name, uri: parsed.folder, kind: 'folder' });
            } else if (typeof parsed.workspace === 'string' && parsed.workspace) {
                manifests.push({ id: entry.name, uri: parsed.workspace, kind: 'workspace' });
            }
        } catch {
            // Skip unreadable manifests; catalog building can still use header URIs.
        }
    }
    return manifests;
}

async function withBusyRetry<T>(fn: () => T): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            return fn();
        } catch (error) {
            lastError = error;
            if (!isBusyError(error) || attempt === 2) {
                break;
            }
            await delay(BUSY_RETRY_MS[attempt] ?? 500);
        }
    }
    const message = lastError instanceof Error ? lastError.message : String(lastError);
    throw new EditorDbError(`Failed to read Grok Build database: ${message}`);
}

function isBusyError(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return message.includes('busy') || message.includes('locked') || message.includes('sqlite_busy');
}

function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function asText(value: unknown): string {
    if (typeof value === 'string') {
        return value;
    }
    if (value instanceof Uint8Array) {
        return Buffer.from(value).toString('utf8');
    }
    if (value == null) {
        return '';
    }
    return String(value);
}

function asNumber(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function parseJsonObject(text: string): Record<string, unknown> | undefined {
    if (!text) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(text) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
        }
    } catch {
        return undefined;
    }
    return undefined;
}

function parseWorkspaceIdentifier(value: unknown): WorkspaceIdentifier | undefined {
    if (!value || typeof value !== 'object') {
        return undefined;
    }
    const raw = value as Record<string, unknown>;
    return {
        id: typeof raw.id === 'string' ? raw.id : undefined,
        uri: parseUriLike(raw.uri),
        configPath: parseUriLike(raw.configPath),
    };
}

function parseUriLike(value: unknown): UriLike | undefined {
    if (!value || typeof value !== 'object') {
        return undefined;
    }
    const raw = value as Record<string, unknown>;
    return {
        scheme: typeof raw.scheme === 'string' ? raw.scheme : undefined,
        authority: typeof raw.authority === 'string' ? raw.authority : undefined,
        path: typeof raw.path === 'string' ? raw.path : undefined,
        fsPath: typeof raw.fsPath === 'string' ? raw.fsPath : undefined,
        external: typeof raw.external === 'string' ? raw.external : undefined,
    };
}

function parseTrackedRepoPaths(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }
    const paths: string[] = [];
    for (const item of value) {
        if (!item || typeof item !== 'object') {
            continue;
        }
        const repoPath = (item as { repoPath?: unknown }).repoPath;
        if (typeof repoPath === 'string' && repoPath.trim()) {
            paths.push(repoPath);
        }
    }
    return paths;
}

function asStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
}

function asBuiltBy(value: unknown): Record<string, string[]> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return {};
    }
    const result: Record<string, string[]> = {};
    for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
        result[key] = asStringArray(raw);
    }
    return result;
}
