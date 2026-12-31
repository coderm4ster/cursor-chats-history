# Changelog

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
