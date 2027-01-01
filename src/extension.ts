import * as vscode from 'vscode';
import { HistoryViewProvider } from './views/historyViewProvider';

export function activate(context: vscode.ExtensionContext): void {
    const provider = new HistoryViewProvider(context);
    const commands: Array<[string, () => unknown]> = [
        ['plansAndChats.filterCurrent', () => provider.setFilterMode('current')],
        ['plansAndChats.filterAll', () => provider.setFilterMode('all')],
        ['plansAndChats.sortModifiedDesc', () => provider.setSort('modified', 'desc')],
        ['plansAndChats.sortModifiedAsc', () => provider.setSort('modified', 'asc')],
        ['plansAndChats.sortNameAsc', () => provider.setSort('name', 'asc')],
        ['plansAndChats.sortNameDesc', () => provider.setSort('name', 'desc')],
        ['plansAndChats.sortCompletedAsc', () => provider.setSort('completed', 'asc')],
        ['plansAndChats.sortCompletedDesc', () => provider.setSort('completed', 'desc')],
        ['plansAndChats.sortArchivedAsc', () => provider.setSort('archived', 'asc')],
        ['plansAndChats.sortArchivedDesc', () => provider.setSort('archived', 'desc')],
        ['plansAndChats.pinnedSortModifiedDesc', () => provider.setPinnedSort('modified', 'desc')],
        ['plansAndChats.pinnedSortModifiedAsc', () => provider.setPinnedSort('modified', 'asc')],
        ['plansAndChats.pinnedSortNameAsc', () => provider.setPinnedSort('name', 'asc')],
        ['plansAndChats.pinnedSortNameDesc', () => provider.setPinnedSort('name', 'desc')],
        ['plansAndChats.pinnedSortCompletedAsc', () => provider.setPinnedSort('completed', 'asc')],
        ['plansAndChats.pinnedSortCompletedDesc', () => provider.setPinnedSort('completed', 'desc')],
        ['plansAndChats.pinnedSortArchivedAsc', () => provider.setPinnedSort('archived', 'asc')],
        ['plansAndChats.pinnedSortArchivedDesc', () => provider.setPinnedSort('archived', 'desc')],
    ];
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('plansAndChatsView', provider, {
            webviewOptions: { retainContextWhenHidden: true },
        }),
        vscode.commands.registerCommand('plansAndChats.pin', arg => provider.applyPinAction('pin', arg)),
        vscode.commands.registerCommand('plansAndChats.unpin', arg => provider.applyPinAction('unpin', arg)),
        ...commands.flatMap(([command, handler]) => [
            vscode.commands.registerCommand(command, handler),
            vscode.commands.registerCommand(`${command}.checked`, handler),
        ]),
    );
}

export function deactivate(): void {
    // Watchers are disposed with the webview view.
}
