import * as vscode from 'vscode';
import { HistoryViewProvider } from './views/historyViewProvider';

export function activate(context: vscode.ExtensionContext): void {
    const provider = new HistoryViewProvider(context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('cursorChatsHistoryView', provider, {
            webviewOptions: { retainContextWhenHidden: true },
        }),
    );
}

export function deactivate(): void {
    // Watchers are disposed with the webview view.
}
