import * as os from 'os';
import * as path from 'path';

export function getEditorUserDataDir(
    env: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    home: string = os.homedir(),
): string {
    if (platform === 'win32') {
        return path.join(env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Cursor');
    }
    if (platform === 'darwin') {
        return path.join(home, 'Library', 'Application Support', 'Cursor');
    }
    return path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'Cursor');
}

export function getGlobalDbPath(
    env: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    home: string = os.homedir(),
): string {
    return path.join(getEditorUserDataDir(env, platform, home), 'User', 'globalStorage', 'state.vscdb');
}

export function getGlobalStorageDir(
    env: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    home: string = os.homedir(),
): string {
    return path.join(getEditorUserDataDir(env, platform, home), 'User', 'globalStorage');
}

export function getWorkspaceStorageDir(
    env: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    home: string = os.homedir(),
): string {
    return path.join(getEditorUserDataDir(env, platform, home), 'User', 'workspaceStorage');
}

export function getGlobalPlansDir(home: string = os.homedir()): string {
    return path.join(home, '.cursor', 'plans');
}
