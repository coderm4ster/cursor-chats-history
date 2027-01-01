# Plans and Chats

Browse past Grok Build plans and chats from the primary sidebar. Switch between a plan-to-chat tree and a chat-to-plan tree, filter by project, sort the roots, and filter titles in real time.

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
- Filter by title that matches root titles only
- Optional content search that also matches plan text and chat message text, while still matching root titles
- Content search shows title matches immediately, then adds content matches as they are found, with a progress indicator inside the search box
- Changing the search box refilters the list. Later plan and chat changes, including items created in another window, update only the affected rows
- Match Case and Match Whole Word options for title and content search
- Plan icons that show whether a plan is still in progress or completed
- Colored icons: blue for chats, gray for archived chats, orange for open plans, and green for completed plans
- Archived chat names are gray and struck through
- Pin or unpin individual plans and chats or a selection of rows from the More Actions menu
- A Pinned panel above the Plans and Chats list, shown only while at least one item is pinned
- The Pinned panel lists plans and chats together, with the same project groups and its own sort
- The project filter icon in the Plans and Chats view header applies to both the Pinned panel and the main list
- A draggable splitter bar with a center handle between the Pinned panel and the main list
- Automatic Pinned panel height that grows with the pinned items, up to half of the full panel height
- A manually resized Pinned panel height that is remembered globally; double-clicking the splitter restores automatic sizing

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
3. Open the project filter from the folder icon in the Plans and Chats view header. The same filter applies to the Pinned panel and the Plans or Chats list. Open a sort list from the sort icon in the corresponding panel header. These open the editor context menu. The active choice is marked with a check icon. Right-clicking elsewhere in the panel does not open a menu.
4. Type in the **Filter by title** box at the bottom of the panel. Turn on the content icon to also search plan text and chat message text. Title matches appear immediately; content matches are added while the search is running. Changing the search box refilters the list. New or changed plans and chats, including items created in another window, update only the affected rows.
5. Click a plan to open the `.plan.md` file in a new tab. Click a chat to reopen the conversation in a new tab. If that plan or chat is already open, the existing tab is focused. If no chat tab with content is open, the selected chat opens without an extra empty New Agent tab. A chat tab with typed request text stays open. If the chat panel is closed, the selected chat tab is focused when the panel appears, and previously open content tabs and a typed draft stay open.
6. Click a row to open it and select it. **Ctrl-click** toggles individual rows without opening them, **Shift-click** selects a range of visible rows, and **Ctrl+Shift-click** adds a range. Nested rows count too. Selecting in one panel clears the selection in the other. Sorting, opening a sort or item menu, collapsing or expanding a group or row, and resizing keep the selection. Starting a new search clears the selection. The project filter keeps selected items that still belong to the list. Switching between Plans and Chats clears the selection. The panel header shows how many items are selected, such as `2 selected`, with a clear icon that removes the whole selection. Click the empty list background, or press **Escape** while the list is focused, to clear the selection.
7. Click the three dots after a row's date to pin or unpin it. For a group, open the menu on any selected row. Pin and Unpin apply to every selected item in that panel, including items hidden inside a collapsed group or row. If the selection is mixed, **Pin** adds only unpinned items and **Unpin** removes only pinned items. The selection stays after the menu closes, including after Pin or Unpin, as long as those items remain in the same list.
8. The Pinned panel has its own sort and keeps the project group headers. Drag the splitter to resize the Pinned panel. Double-click the splitter to restore automatic height.

By default the list is scoped to the open project or workspace. The filter label is the project or workspace name. The global **All projects** filter is never the default. A single open project appears as its own group. In a multi-root workspace, the workspace group contains its own items and the member projects as indented groups.

## Requirements

- Grok Build / VS Code `^1.105.0`
- Local Grok Build history stored in the editor user-data directory

## Extension Settings

This extension does not contribute settings. View, filter, search, content search, match case, match whole word, each view's sort order, pinned items, and the Pinned panel sort order are remembered per workspace. The Pinned panel height and whether it uses automatic or manual sizing are remembered globally.

## Release Notes

### 1.0.1

Plans and Chats follows the open project or workspace, groups multi-root workspaces, and keeps archived chats in the list. Plans and Chats remember separate sort orders, including completion and archive state. Opening a chat or plan uses a new tab, or focuses the existing tab if that item is already open.

### 1.0.0

Initial release.
