# Changelog

## Unreleased

- Workspace and remote labels use a transparent background, an outline in the same color as the group name, and the same text size as the date.
- Changing the search box, content search, Match Case, or Match Whole Word still refilters the list. Background updates, including plans and chats created in another window, refresh only the rows that changed.
- Expanding a root row insets child rows, including their selection and hover background, to the same depth as nested project groups.
- Pin or unpin multiple plans and chats, including nested rows, from the More Actions menu. Clicking a row opens it and selects it. Ctrl-click toggles rows, Shift-click selects a visible range, and Ctrl+Shift-click adds a range within one panel.
- Mixed selections offer both Pin and Unpin. Each action changes only the applicable items. The selection stays after the menu closes, including after Pin or Unpin, while those items remain in the same list.
- Sorting, opening a menu, collapsing or expanding a group or row, and resizing keep the selection. Starting a new search clears the selection. The project filter drops only items that leave the list. Switching between Plans and Chats clears the selection. Clicking empty list space or pressing Escape in the list clears it.
- The active panel header shows the selection count, such as `2 selected`, and a clear icon that removes the whole selection, including items hidden in a collapsed group or row.
- Pin and Unpin from a selected row apply to every selected item in that panel, including items hidden inside a collapsed group or row.
- Pinned items appear in a Pinned panel above the Plans and Chats list. The panel is hidden until at least one item is pinned.
- The Pinned panel lists plans and chats together, with project group headers and its own sort. It has no search box.
- The project filter icon is in the Plans and Chats view header and applies to both the Pinned panel and the main list. The filter and sort lists open as the editor context menu. The active choice shows a check icon, and the other choices keep the same label alignment.
- A splitter bar with a center handle between the Pinned panel and the main list can be dragged. Automatic height grows with the pinned items, up to half of the full panel height. A manual height is remembered globally. Double-clicking the splitter restores automatic sizing.
- The search box placeholder is Filter by title. A gray clear icon appears while the box has text.
- A content toggle beside the search box also searches plan text and chat message text. Title matches appear immediately, and content matches are added while a progress indicator is shown inside the search box.
- Match Case and Match Whole Word toggles sit beside the content search toggle. An active toggle is green.
- Project filter and sort lists open as the editor context menu at the clicked icon. The active choice is marked with a check in the menu label.
- The sidebar header shows Loading… with a progress indicator until plans and chats are detected.
- Right-clicking the history panel no longer opens the default Cut, Copy, and Paste menu.
- Text in the history panel can no longer be selected, except in the search box.
- Archived chat names are struck through.
- Opening a chat when no content-bearing chat tab is open no longer also opens an empty New Agent tab. A chat tab with typed request text stays open, including after the window is reopened.
- Opening a chat while the chat panel is closed shows the selected chat tab focused when the panel appears. Previously open content tabs and a typed draft stay open.

## 1.0.1

- Clicking a chat or plan opens it in a new tab. If that chat or plan is already open, the existing tab is focused, including when it is pinned.
- Opening another chat uses a new tab instead of replacing the current chat tab. Opening a plan no longer shows an error after the plan tab appears.
- The project filter follows the open project or workspace. The dropdown shows that name and All projects.
- The current view shows the open project or workspace as a group. In a multi-root workspace the member projects are indented under the workspace group.
- All projects shows a multi-root workspace as its own group, with member projects indented underneath.
- Nested project groups line up with the chat icon and chat name above them, and their header background and hover start inset with the arrow.
- The extension is now named Plans and Chats. The previous name was Cursor Chats History.
- The native panel header is now Plans and Chats. The previous header was History.
- History header shows Plans or Chats on the left, with icon buttons on the right for view switch, project filter, and sort.
- Archived chats stay in the list with a gray icon and gray name.
- Chats view can sort roots by archive state: Active first or Archived first.
- Plan, chat, and project group names that do not fit show the full name as a tooltip on hover.
- Plan lists show the H1 title from the plan view.
- Plans view can sort roots by completion: Incomplete first or Completed first.
- Plans and Chats each remember their own sort order.
- Switching between Plans and Chats scrolls the list back to the top.

## 1.0.0

- Sidebar history of Cursor plans and chats, with Plans and Chats views and plan-to-chat or chat-to-plan trees.
- Project filter, sorting, and search for root titles.
- Project grouping when the All projects filter is selected or a multi-root workspace is open.
- Plan icons show in-progress or completed state. Chat icons are blue, open plan icons are orange, and completed plan icons are green.
- Opening a chat from history shows the conversation title on the first open.
