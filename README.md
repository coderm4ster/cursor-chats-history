# Plans and Chats

Browse past Grok Build plans and chats from the primary sidebar. Switch between a plan-to-chat tree and a chat-to-plan tree, filter by project, sort the roots, and search titles in real time.

This extension only reads local Grok Build data. It does not upload chats or plans, and it never writes to Grok Build databases.

## Features

- Activity Bar view with **Plans** and **Chats** trees
- Two-level tree: a plan with its related chats, or a chat with its related plans
- Project filter: the open project or workspace, or all known projects
- The filter follows the open project or workspace in real time
- The open project or workspace is shown as a group; in a multi-root workspace the member projects are indented underneath
- In All projects, a multi-root workspace shows its projects as indented groups; items that do not belong to one project stay in the workspace group
- Sort roots by name or modification date, ascending or descending
- In the Plans view, also sort by completion: Incomplete first or Completed first
- In the Chats view, also sort by archive state: Active first or Archived first
- Plans and Chats each remember their own sort order
- Search that matches root titles only
- Plan icons that show whether a plan is still in progress or completed
- Colored icons: blue for chats, gray for archived chats, orange for open plans, and green for completed plans
- Archived chat names are gray

## Installation

### Grok Build

Grok Build uses the Open VSX registry. Open the Extensions view (`Ctrl+Shift+X`), search for **Plans and Chats**, and install it.

### From a VSIX

```bash
grok-build --install-extension plans-and-chats-1.0.0.vsix
```

## Usage

1. Click the **Plans and Chats** icon in the Activity Bar.
2. The header title shows **Plans** or **Chats**. Use the toggle icon to switch to the other view.
3. Open the project filter and sort lists from their header icons.
4. Type in the search box at the bottom of the panel.
5. Click a plan to open the `.plan.md` file in a new tab. Click a chat to reopen the conversation in a new tab. If that plan or chat is already open, the existing tab is focused.

By default the list is scoped to the open project or workspace. The filter label is the project or workspace name. The global **All projects** filter is never the default. A single open project appears as its own group. In a multi-root workspace, the workspace group contains its own items and the member projects as indented groups.

## Requirements

- Grok Build / VS Code `^1.105.0`
- Local Grok Build history stored in the editor user-data directory

## Extension Settings

This extension does not contribute settings. View, filter, search, and each view's sort order are remembered per workspace.

## Release Notes

### 1.0.1

Plans and Chats follows the open project or workspace, groups multi-root workspaces, and keeps archived chats in the list. Plans and Chats remember separate sort orders, including completion and archive state. Opening a chat or plan uses a new tab, or focuses the existing tab if that item is already open.

### 1.0.0

Initial release.
