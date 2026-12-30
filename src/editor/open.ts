export type CommandExecutor = (command: string, ...args: unknown[]) => Thenable<unknown>;

export async function openEditorChat(
    composerId: string,
    executeCommand: CommandExecutor = defaultExecuteCommand,
): Promise<void> {
    try {
        await executeCommand('composer.getComposerHandleById', composerId);
    } catch {
        // Handle serialization can fail across the extension host; opening still proceeds.
    }
    await executeCommand('composer.openComposer', composerId);
}

function defaultExecuteCommand(command: string, ...args: unknown[]): Thenable<unknown> {
    const vscode = require('vscode') as typeof import('vscode');
    return vscode.commands.executeCommand(command, ...args);
}
