# Plans and Chats

Browse past Grok Build plans and chats from the primary sidebar. Switch between a plan-to-chat tree and a chat-to-plan tree, filter by project, sort the roots, and search titles in real time.

This extension only reads local Grok Build data. It does not upload chats or plans, and it never writes to Grok Build databases.

## Features

- Activity Bar view with **Plans** and **Chats** trees
- Two-level tree: a plan with its related chats, or a chat with its related plans
- Project filter: current project, workspace projects, or all known projects
- Project grouping when the All projects filter is selected or a multi-root workspace is open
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
5. Click a plan to open the `.plan.md` file. Click a chat to reopen the conversation.

By default the list is scoped to the open project, or to every folder in a multi-root workspace. The global **All projects** filter is never the default.

## Requirements

- Grok Build / VS Code `^1.105.0`
- Local Grok Build history stored in the editor user-data directory

## Extension Settings

This extension does not contribute settings. View, filter, search, and each view's sort order are remembered per workspace.

## Release Notes

### 1.0.0

Initial release.
