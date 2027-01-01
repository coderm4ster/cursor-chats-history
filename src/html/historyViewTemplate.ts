import { createHistoryListDiff } from './historyListDiff';
import { createHistorySelection } from './historySelection';

export const HISTORY_VIEW_TEMPLATE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="{{CSP}}">
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: transparent;
    }
    body {
      display: flex;
      flex-direction: column;
      min-height: 100%;
      user-select: none;
      -webkit-user-select: none;
    }
    .search input {
      user-select: text;
      -webkit-user-select: text;
    }
    .panel {
      display: flex;
      flex-direction: column;
      min-height: 0;
      min-width: 0;
    }
    #mainPanel {
      flex: 1 1 auto;
    }
    #pinnedPanel {
      flex: 0 0 auto;
      overflow: hidden;
    }
    #pinnedPanel[hidden],
    #splitter[hidden] {
      display: none;
    }
    .splitter {
      flex: 0 0 10px;
      height: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: row-resize;
      background: var(--vscode-sideBarSectionHeader-background, var(--vscode-editor-background, transparent));
      border-top: 1px solid var(--vscode-sideBarSectionHeader-border, var(--vscode-panel-border));
      border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, var(--vscode-panel-border));
    }
    .splitter-handle {
      width: 28px;
      height: 3px;
      border-radius: 2px;
      background: var(--vscode-icon-foreground);
      opacity: 0.75;
      pointer-events: none;
    }
    .splitter:hover .splitter-handle,
    .splitter:focus-visible .splitter-handle {
      opacity: 1;
    }
    .toolbar {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px 8px;
      border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, transparent);
    }
    .toolbar-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-width: 0;
      flex-wrap: nowrap;
    }
    .viewTitle {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      overflow: hidden;
      font-weight: 600;
      text-align: left;
    }
    .viewTitleText {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .toolbar-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex: 0 1 auto;
      min-width: 0;
      margin-left: auto;
    }
    .toolbar-actions button,
    .toolbar-actions .icon-select {
      flex: 0 0 auto;
    }
    .toolbar-actions button,
    .search input,
    .search button {
      font: inherit;
      color: var(--vscode-foreground);
    }
    .toolbar-actions button,
    .search button,
    .search-clear,
    .selection-clear,
    .more {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      padding: 2px;
      border: none;
      border-radius: 3px;
      background: transparent;
      color: var(--vscode-icon-foreground);
      cursor: pointer;
    }
    .toolbar-actions button:hover,
    .search button:hover,
    .search-clear:hover,
    .selection-clear:hover,
    .more:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }
    .toolbar-actions button svg,
    .search button svg,
    .search-clear svg,
    .selection-clear svg,
    .more svg {
      width: 16px;
      height: 16px;
      display: block;
    }
    .search button[aria-pressed="true"] {
      color: var(--vscode-charts-green, #89d185);
      background: transparent;
    }
    .search button[aria-pressed="true"]:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }
    .icon-select {
      position: relative;
      display: inline-flex;
    }
    .spinner {
      width: 12px;
      height: 12px;
      flex: 0 0 auto;
      border: 1.5px solid var(--vscode-icon-foreground);
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    .spinner[hidden] { display: none; }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner { animation: none; }
    }
    .list {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 4px 0 8px;
    }
    .list:focus,
    .list:focus-visible {
      outline: none;
    }
    .empty, .error {
      padding: 12px;
      color: var(--vscode-descriptionForeground);
      line-height: 1.4;
    }
    .error { color: var(--vscode-errorForeground); }
    .row {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      padding: 4px 8px;
      cursor: pointer;
    }
    .row:hover { background: var(--vscode-list-hoverBackground); }
    .row.selected {
      background: var(--vscode-list-activeSelectionBackground, var(--vscode-list-inactiveSelectionBackground));
      color: var(--vscode-list-activeSelectionForeground, var(--vscode-foreground));
      box-shadow: inset 3px 0 currentColor;
    }
    .row.selected:hover {
      background: var(--vscode-list-hoverBackground);
      color: var(--vscode-list-hoverForeground, var(--vscode-foreground));
      outline: 1px solid var(--vscode-contrastActiveBorder, currentColor);
      outline-offset: -1px;
    }
    .row.selected :is(.title.archived, .date, .more, .twist) { color: inherit; }
    .row.child {
      margin-left: 24px;
      padding-left: 8px;
    }
    .row.nested,
    .project-header.nested {
      margin-left: 24px;
      padding-left: 8px;
    }
    .row.child.nested {
      margin-left: 48px;
      padding-left: 8px;
    }
    .project-header {
      background: var(--vscode-sideBarSectionHeader-border, var(--vscode-panel-border));
    }
    .project-header.nested .twist { width: 16px; }
    .project-header .title {
      color: var(--vscode-descriptionForeground);
    }
    .project-header:hover { background: var(--vscode-list-hoverBackground); }
    .remote-tag,
    .workspace-tag {
      flex-shrink: 0;
      padding: 0 5px;
      border-radius: 8px;
      font-size: 10px;
      line-height: 16px;
      color: var(--vscode-badge-foreground, var(--vscode-descriptionForeground));
      background: var(--vscode-badge-background, transparent);
    }
    .twist {
      width: 18px;
      flex-shrink: 0;
      text-align: center;
      color: var(--vscode-icon-foreground);
      font-size: 16px;
      line-height: 16px;
      user-select: none;
    }
    .icon {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
      display: inline-flex;
    }
    .icon svg { width: 16px; height: 16px; display: block; }
    .icon.chat { color: var(--vscode-charts-blue, #3794ff); }
    .icon.chat-archived { color: var(--vscode-descriptionForeground); }
    .icon.plan-open { color: var(--vscode-charts-orange, #d18616); }
    .icon.plan-done { color: var(--vscode-charts-green, #89d185); }
    .title {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .title.archived {
      color: var(--vscode-descriptionForeground);
      text-decoration: line-through;
    }
    .date {
      flex-shrink: 0;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
      margin-left: 8px;
    }
    .more {
      display: none;
      flex-shrink: 0;
      width: 20px;
      height: 16px;
      padding: 0;
    }
    .row:hover .more,
    .row.selected .more,
    .row:focus-within .more {
      display: inline-flex;
    }
    .search {
      display: flex;
      align-items: center;
      gap: 8px;
      border-top: 1px solid var(--vscode-sideBarSectionHeader-border, transparent);
      padding: 8px;
    }
    .search-field {
      position: relative;
      flex: 1;
      min-width: 0;
    }
    .search-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex: 0 0 auto;
    }
    .search input {
      width: 100%;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border, transparent);
      padding: 4px 6px;
    }
    .search input:focus,
    .search input:focus-visible {
      outline: none;
    }
    .search-field.has-spinner input { padding-right: 22px; }
    .search-field.has-clear input { padding-right: 24px; }
    .search-field.has-spinner.has-clear input { padding-right: 42px; }
    .search-clear {
      position: absolute;
      right: 2px;
      top: 50%;
      transform: translateY(-50%);
      width: 20px;
      height: 20px;
    }
    .search-clear[hidden] { display: none; }
    .selection-status {
      display: flex;
      align-items: center;
      gap: 2px;
      min-width: 0;
      margin-right: 6px;
      color: var(--vscode-descriptionForeground);
      font-weight: 400;
    }
    .selection-status[hidden] { display: none; }
    .selection-count {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .toolbar-actions .selection-clear {
      flex: 0 0 auto;
      width: 20px;
      height: 20px;
    }
    .search-spinner-slot {
      position: absolute;
      right: 4px;
      top: 50%;
      width: 12px;
      height: 12px;
      margin-top: -6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .search-field.has-clear .search-spinner-slot { right: 24px; }
    .search-spinner-slot[hidden] { display: none; }
  </style>
</head>
<body data-vscode-context='{"preventDefaultContextMenuItems":true}'>
  <div id="pinnedPanel" class="panel" hidden>
    <div class="toolbar">
      <div class="toolbar-row">
        <div class="viewTitle">
          <span id="pinnedLoadSpinner" class="spinner" aria-hidden="true"></span>
          <span id="pinnedViewTitleText" class="viewTitleText">Loading…</span>
        </div>
        <div class="toolbar-actions">
          <span id="pinnedSelectionStatus" class="selection-status" hidden>
            <span id="pinnedSelectionCount" class="selection-count"></span>
            <button id="pinnedClearSelection" class="selection-clear" type="button" title="Clear selection" aria-label="Clear selection">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 4l8 8M12 4l-8 8"/></svg>
            </button>
          </span>
          <span class="icon-select">
            <button id="pinnedSortButton" type="button" title="Modified (newest)" aria-label="Modified (newest)" data-vscode-context='{"webviewSection":"plansAndChatsPinnedSort","plansAndChatsPinnedSort":"modified-desc","preventDefaultContextMenuItems":true}'>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 3v10M2.5 11.5 4 13l1.5-1.5M8 4.5h6M8 8h4.5M8 11.5h3"/></svg>
            </button>
          </span>
        </div>
      </div>
    </div>
    <div id="pinnedList" class="list" tabindex="-1"></div>
  </div>
  <div id="splitter" class="splitter" role="separator" aria-orientation="horizontal" hidden>
    <span class="splitter-handle" aria-hidden="true"></span>
  </div>
  <div id="mainPanel" class="panel">
    <div class="toolbar">
      <div class="toolbar-row">
        <div class="viewTitle">
          <span id="loadSpinner" class="spinner" aria-hidden="true"></span>
          <span id="viewTitleText" class="viewTitleText">Loading…</span>
        </div>
        <div class="toolbar-actions">
          <span id="selectionStatus" class="selection-status" hidden>
            <span id="selectionCount" class="selection-count"></span>
            <button id="clearSelection" class="selection-clear" type="button" title="Clear selection" aria-label="Clear selection">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 4l8 8M12 4l-8 8"/></svg>
            </button>
          </span>
          <button id="viewToggle" type="button" title="Switch to Chats" aria-label="Switch to Chats"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg></button>
          <span class="icon-select">
            <button id="sortButton" type="button" title="Modified (newest)" aria-label="Modified (newest)" data-vscode-context='{"webviewSection":"plansAndChatsSort","plansAndChatsSortView":"plans","plansAndChatsSort":"modified-desc","preventDefaultContextMenuItems":true}'>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 3v10M2.5 11.5 4 13l1.5-1.5M8 4.5h6M8 8h4.5M8 11.5h3"/></svg>
            </button>
          </span>
        </div>
      </div>
    </div>
    <div id="list" class="list" tabindex="-1"></div>
    <div class="search">
      <div class="search-field" id="searchField">
        <input id="search" type="text" placeholder="Filter by title" />
        <span id="searchSpinnerSlot" class="search-spinner-slot" hidden>
          <span id="searchSpinner" class="spinner" aria-hidden="true"></span>
        </span>
        <button id="clearSearch" class="search-clear" type="button" title="Clear search" aria-label="Clear search" hidden>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 4l8 8M12 4l-8 8"/></svg>
        </button>
      </div>
      <div class="search-actions">
        <button id="contentToggle" type="button" title="Search titles and content" aria-label="Search titles and content" aria-pressed="false">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3.5" y="2" width="9" height="12" rx="1"/><path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h3.5"/></svg>
        </button>
        <button id="matchCaseToggle" type="button" title="Match Case" aria-label="Match Case" aria-pressed="false">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 12.5 5.2 4h1.4l2.7 8.5M3.4 9.6h4.2"/><path d="M10.2 12.5V8.2c0-1.3.8-2.1 2-2.1s2 .8 2 2.1v4.3M10.2 10.2h4"/></svg>
        </button>
        <button id="matchWordToggle" type="button" title="Match Whole Word" aria-label="Match Whole Word" aria-pressed="false">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.2 11.2V6.4c0-1 .6-1.6 1.5-1.6s1.5.6 1.5 1.6v4.8M2.2 8.8h3"/><path d="M7.4 4.6v6.6h1.1c1.5 0 2.4-.9 2.4-2.3V6.9c0-1.4-.9-2.3-2.4-2.3H7.4z"/><path d="M2 13.2h12"/></svg>
        </button>
      </div>
    </div>
  </div>
  <script nonce="{{NONCE}}">
    const vscode = acquireVsCodeApi();
    const selection = (${createHistorySelection.toString()})();
    const listDiff = (${createHistoryListDiff.toString()})();
    const saved = vscode.getState() || {};
    const state = {
      view: 'plans',
      filterMode: 'current',
      sortField: 'modified',
      sortDirection: 'desc',
      plansSortField: 'modified',
      plansSortDirection: 'desc',
      chatsSortField: 'modified',
      chatsSortDirection: 'desc',
      search: '',
      searchContent: false,
      matchCase: false,
      matchWholeWord: false,
      roots: [],
      groups: [],
      groupMode: 'flat',
      scopeLabel: 'Current project',
      expanded: saved.expanded || {},
      projectExpanded: saved.projectExpanded || {},
      error: '',
      contentSearchPending: false,
    };
    const pinned = {
      filterMode: 'current',
      sortField: 'modified',
      sortDirection: 'desc',
      search: '',
      searchContent: false,
      matchCase: false,
      matchWholeWord: false,
      roots: [],
      groups: [],
      groupMode: 'flat',
      scopeLabel: 'Current project',
      expanded: (saved.pinned && saved.pinned.expanded) || {},
      projectExpanded: (saved.pinned && saved.pinned.projectExpanded) || {},
      error: '',
      contentSearchPending: false,
    };
    let pins = [];
    let layout = { mode: 'auto', height: 0 };
    let draggingSplitter = false;

    const pinnedPanelEl = document.getElementById('pinnedPanel');
    const splitterEl = document.getElementById('splitter');
    const mainPanelEl = document.getElementById('mainPanel');
    const listEl = document.getElementById('list');
    const pinnedListEl = document.getElementById('pinnedList');
    const searchEl = document.getElementById('search');
    const clearSearchBtn = document.getElementById('clearSearch');
    const contentToggleBtn = document.getElementById('contentToggle');
    const matchCaseBtn = document.getElementById('matchCaseToggle');
    const matchWordBtn = document.getElementById('matchWordToggle');
    const searchFieldEl = document.getElementById('searchField');
    const searchSpinnerSlotEl = document.getElementById('searchSpinnerSlot');
    const viewTitleTextEl = document.getElementById('viewTitleText');
    const pinnedViewTitleTextEl = document.getElementById('pinnedViewTitleText');
    const loadSpinnerEl = document.getElementById('loadSpinner');
    const pinnedLoadSpinnerEl = document.getElementById('pinnedLoadSpinner');
    const viewToggleBtn = document.getElementById('viewToggle');
    const sortButton = document.getElementById('sortButton');
    const pinnedSortButton = document.getElementById('pinnedSortButton');
    const selectionStatusEl = document.getElementById('selectionStatus');
    const selectionCountEl = document.getElementById('selectionCount');
    const clearSelectionBtn = document.getElementById('clearSelection');
    const pinnedSelectionStatusEl = document.getElementById('pinnedSelectionStatus');
    const pinnedSelectionCountEl = document.getElementById('pinnedSelectionCount');
    const pinnedClearSelectionBtn = document.getElementById('pinnedClearSelection');
    let searchTimer;
    let searchTouched = false;
    let lastHydratedView;
    let lastPostedSearch;
    let hydrated = false;

    const main = {
      id: 'main',
      state,
      listEl,
      searchEl,
      clearSearchBtn,
      contentToggleBtn,
      matchCaseBtn,
      matchWordBtn,
      searchFieldEl,
      searchSpinnerSlotEl,
      viewTitleTextEl,
      loadSpinnerEl,
      sortButton,
      selectionStatusEl,
      selectionCountEl,
    };
    const pinnedPanel = {
      id: 'pinned',
      state: pinned,
      listEl: pinnedListEl,
      viewTitleTextEl: pinnedViewTitleTextEl,
      loadSpinnerEl: pinnedLoadSpinnerEl,
      sortButton: pinnedSortButton,
      selectionStatusEl: pinnedSelectionStatusEl,
      selectionCountEl: pinnedSelectionCountEl,
    };

    new ResizeObserver(() => {
      syncTitleTooltips(listEl);
      syncTitleTooltips(pinnedListEl);
    }).observe(listEl);
    new ResizeObserver(() => {
      syncTitleTooltips(pinnedListEl);
    }).observe(pinnedListEl);
    new ResizeObserver(() => {
      applyPinnedLayout();
    }).observe(document.body);

    function persistAndRender() {
      vscode.setState({
        view: state.view,
        filterMode: state.filterMode,
        sortField: state.sortField,
        sortDirection: state.sortDirection,
        plansSortField: state.plansSortField,
        plansSortDirection: state.plansSortDirection,
        chatsSortField: state.chatsSortField,
        chatsSortDirection: state.chatsSortDirection,
        search: state.search,
        searchContent: state.searchContent,
        matchCase: state.matchCase,
        matchWholeWord: state.matchWholeWord,
        expanded: state.expanded,
        projectExpanded: state.projectExpanded,
        pinned: {
          expanded: pinned.expanded,
          projectExpanded: pinned.projectExpanded,
        },
      });
      render();
    }

    function postedSearch() {
      return String(state.search || '').trim();
    }

    function postUi() {
      const nextSearch = postedSearch();
      if (lastPostedSearch !== undefined && nextSearch && nextSearch !== lastPostedSearch) {
        clearSelection();
      }
      lastPostedSearch = nextSearch;
      vscode.postMessage({
        type: 'uiChanged',
        view: state.view,
        filterMode: state.filterMode,
        sortField: state.sortField,
        sortDirection: state.sortDirection,
        plansSortField: state.plansSortField,
        plansSortDirection: state.plansSortDirection,
        chatsSortField: state.chatsSortField,
        chatsSortDirection: state.chatsSortDirection,
        search: state.search,
        searchContent: state.searchContent,
        matchCase: state.matchCase,
        matchWholeWord: state.matchWholeWord,
      });
    }

    function postPinnedUi() {
      vscode.postMessage({
        type: 'pinnedUiChanged',
        sortField: pinned.sortField,
        sortDirection: pinned.sortDirection,
      });
    }

    function postLayout() {
      vscode.postMessage({
        type: 'pinnedLayoutChanged',
        mode: layout.mode,
        height: layout.height,
      });
    }

    function rememberCurrentSort() {
      if (state.view === 'chats') {
        state.chatsSortField = state.sortField;
        state.chatsSortDirection = state.sortDirection;
        return;
      }
      state.plansSortField = state.sortField;
      state.plansSortDirection = state.sortDirection;
    }

    function applyRememberedSort() {
      if (state.view === 'chats') {
        state.sortField = state.chatsSortField === 'completed' ? 'modified' : (state.chatsSortField || 'modified');
        state.sortDirection = state.chatsSortField === 'completed' ? 'desc' : (state.chatsSortDirection || 'desc');
        return;
      }
      if (state.plansSortField === 'archived') {
        state.sortField = 'modified';
        state.sortDirection = 'desc';
        return;
      }
      state.sortField = state.plansSortField || 'modified';
      state.sortDirection = state.plansSortDirection || 'desc';
    }

    function switchView(view) {
      const viewChanged = view !== state.view;
      if (viewChanged) {
        selection.clear();
      }
      rememberCurrentSort();
      state.view = view;
      applyRememberedSort();
      persistAndRender();
      if (viewChanged) {
        listEl.scrollTop = 0;
      }
      postUi();
    }

    function applySearch(value, immediate) {
      searchTouched = true;
      state.search = value;
      if (searchEl.value !== value) {
        searchEl.value = value;
      }
      persistAndRender();
      clearTimeout(searchTimer);
      if (immediate) {
        postUi();
        return;
      }
      searchTimer = setTimeout(() => {
        postUi();
      }, 150);
    }

    viewToggleBtn.addEventListener('click', () => {
      switchView(state.view === 'plans' ? 'chats' : 'plans');
    });
    sortButton.addEventListener('click', event => {
      syncSortMenuContext(main);
      openNativeMenu(sortButton, event);
    });
    pinnedSortButton.addEventListener('click', event => {
      syncSortMenuContext(pinnedPanel);
      openNativeMenu(pinnedSortButton, event);
    });
    clearSelectionBtn.addEventListener('click', () => {
      clearSelection();
    });
    pinnedClearSelectionBtn.addEventListener('click', () => {
      clearSelection();
    });
    searchEl.addEventListener('input', () => {
      applySearch(searchEl.value, false);
    });
    clearSearchBtn.addEventListener('click', () => {
      applySearch('', true);
      searchEl.focus();
    });
    contentToggleBtn.addEventListener('click', () => {
      state.searchContent = !state.searchContent;
      persistAndRender();
      postUi();
    });
    matchCaseBtn.addEventListener('click', () => {
      state.matchCase = !state.matchCase;
      persistAndRender();
      postUi();
    });
    matchWordBtn.addEventListener('click', () => {
      state.matchWholeWord = !state.matchWholeWord;
      persistAndRender();
      postUi();
    });

    window.addEventListener('message', event => {
      const message = event.data;
      if (message.type === 'hydrate') {
        const incomingSearch = message.state && typeof message.state.search === 'string' ? message.state.search : '';
        const prevMain = panelSnapshot(state);
        const prevPinned = panelSnapshot(pinned);
        const wasHydrated = hydrated;
        if (!(searchTouched && incomingSearch !== searchEl.value)) {
          const incomingView = (message.state && message.state.view) || state.view;
          if (incomingView !== state.view) {
            selection.clear();
          }
          const projectExpanded = state.projectExpanded;
          Object.assign(state, message.state || {});
          state.roots = message.roots || [];
          state.groups = message.groups || [];
          state.groupMode = message.groupMode || 'flat';
          state.scopeLabel = message.scopeLabel || 'Current project';
          state.error = message.error || '';
          state.contentSearchPending = message.contentSearchPending === true;
          state.searchContent = state.searchContent === true;
          state.matchCase = state.matchCase === true;
          state.matchWholeWord = state.matchWholeWord === true;
          if (!message.state || message.state.projectExpanded === undefined) {
            state.projectExpanded = projectExpanded || {};
          }
          if (!state.projectExpanded) {
            state.projectExpanded = {};
          }
          if (!state.expanded) {
            state.expanded = {};
          }
          if (searchEl.value !== (state.search || '')) {
            searchEl.value = state.search || '';
          }
        }
        const pinnedProjectExpanded = pinned.projectExpanded;
        const pinnedExpanded = pinned.expanded;
        Object.assign(pinned, message.pinnedState || {});
        pinned.roots = message.pinnedRoots || [];
        pinned.groups = message.pinnedGroups || [];
        pinned.groupMode = message.pinnedGroupMode || 'flat';
        pinned.scopeLabel = message.pinnedScopeLabel || 'Current project';
        pinned.error = message.error || '';
        pinned.contentSearchPending = false;
        pinned.projectExpanded = pinnedProjectExpanded || {};
        pinned.expanded = pinnedExpanded || {};
        pins = Array.isArray(message.pins) ? message.pins : [];
        if (!draggingSplitter && message.pinnedLayout) {
          layout = {
            mode: message.pinnedLayout.mode === 'manual' ? 'manual' : 'auto',
            height: typeof message.pinnedLayout.height === 'number' ? message.pinnedLayout.height : 0,
          };
        }
        if (!hydrated) {
          lastPostedSearch = postedSearch();
        }
        hydrated = true;
        const listUpdate = message.listUpdate === 'patch' ? 'patch' : 'replace';
        if (listUpdate === 'patch' && wasHydrated) {
          patchRender(prevMain, prevPinned);
        } else {
          render();
        }
        const hydratedView = (message.state && message.state.view) || state.view;
        if (lastHydratedView !== undefined && hydratedView !== lastHydratedView) {
          listEl.scrollTop = 0;
        }
        lastHydratedView = hydratedView;
      }
    });

    function setButtonHint(button, text) {
      button.title = text;
      button.setAttribute('aria-label', text);
    }

    function sortOptions(panel) {
      const options = [
        { value: 'modified-desc', label: 'Modified (newest)' },
        { value: 'modified-asc', label: 'Modified (oldest)' },
        { value: 'name-asc', label: 'Name (A-Z)' },
        { value: 'name-desc', label: 'Name (Z-A)' },
      ];
      if (panel.id === 'pinned') {
        options.push({ value: 'completed-asc', label: 'Incomplete first' });
        options.push({ value: 'completed-desc', label: 'Completed first' });
        options.push({ value: 'archived-asc', label: 'Active first' });
        options.push({ value: 'archived-desc', label: 'Archived first' });
        return options;
      }
      if (panel.state.view === 'plans') {
        options.push({ value: 'completed-asc', label: 'Incomplete first' });
        options.push({ value: 'completed-desc', label: 'Completed first' });
        return options;
      }
      options.push({ value: 'archived-asc', label: 'Active first' });
      options.push({ value: 'archived-desc', label: 'Archived first' });
      return options;
    }

    function sortLabel(panel) {
      const value = panel.state.sortField + '-' + panel.state.sortDirection;
      const match = sortOptions(panel).find(item => item.value === value);
      return match ? match.label : 'Modified (newest)';
    }

    function renderHeader(panel) {
      if (!hydrated) {
        panel.loadSpinnerEl.hidden = false;
        panel.viewTitleTextEl.textContent = 'Loading…';
      } else {
        panel.loadSpinnerEl.hidden = true;
        panel.viewTitleTextEl.textContent = panel.id === 'pinned' ? 'Pinned' : (panel.state.view === 'plans' ? 'Plans' : 'Chats');
      }
      if (panel.id === 'main') {
        const plansView = panel.state.view === 'plans';
        viewToggleBtn.innerHTML = plansView ? chatIcon() : planOpenIcon();
        setButtonHint(viewToggleBtn, plansView ? 'Switch to Chats' : 'Switch to Plans');
      }
      setButtonHint(panel.sortButton, sortLabel(panel));
      syncSortMenuContext(panel);
    }

    function syncSortMenuContext(panel) {
      if (panel.id === 'pinned') {
        panel.sortButton.dataset.vscodeContext = JSON.stringify({
          webviewSection: 'plansAndChatsPinnedSort',
          plansAndChatsPinnedSort: panel.state.sortField + '-' + panel.state.sortDirection,
          preventDefaultContextMenuItems: true,
        });
        return;
      }
      panel.sortButton.dataset.vscodeContext = JSON.stringify({
        webviewSection: 'plansAndChatsSort',
        plansAndChatsSortView: panel.state.view === 'chats' ? 'chats' : 'plans',
        plansAndChatsSort: panel.state.sortField + '-' + panel.state.sortDirection,
        preventDefaultContextMenuItems: true,
      });
    }

    function openNativeMenu(button, event) {
      event.preventDefault();
      event.stopPropagation();
      button.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: event.clientX,
        clientY: event.clientY,
        button: 2,
      }));
    }

    function syncSearchControls() {
      const hasText = Boolean(searchEl.value);
      clearSearchBtn.hidden = !hasText;
      searchEl.placeholder = state.searchContent ? 'Filter by title and content' : 'Filter by title';
      contentToggleBtn.setAttribute('aria-pressed', state.searchContent ? 'true' : 'false');
      setButtonHint(contentToggleBtn, state.searchContent ? 'Search titles only' : 'Search titles and content');
      matchCaseBtn.setAttribute('aria-pressed', state.matchCase ? 'true' : 'false');
      matchWordBtn.setAttribute('aria-pressed', state.matchWholeWord ? 'true' : 'false');
      searchSpinnerSlotEl.hidden = !state.contentSearchPending;
      searchFieldEl.classList.toggle('has-clear', hasText);
      searchFieldEl.classList.toggle('has-spinner', state.contentSearchPending);
    }

    function panelSnapshot(panelState) {
      return {
        groupMode: panelState.groupMode,
        roots: panelState.roots || [],
        groups: panelState.groups || [],
        error: panelState.error || '',
      };
    }

    function render() {
      renderPanel(main);
      const showPinned = pins.length > 0;
      pinnedPanelEl.hidden = !showPinned;
      splitterEl.hidden = !showPinned;
      if (showPinned) {
        renderPanel(pinnedPanel);
      }
      selection.reconcile(main.id, visibleRows(main), panelItems(main), state.contentSearchPending);
      selection.reconcile(pinnedPanel.id, showPinned ? visibleRows(pinnedPanel) : [], showPinned ? panelItems(pinnedPanel) : []);
      paintSelection();
      applyPinnedLayout();
    }

    function patchRender(prevMain, prevPinned) {
      patchPanel(main, prevMain);
      const showPinned = pins.length > 0;
      const pinnedWasHidden = pinnedPanelEl.hidden;
      pinnedPanelEl.hidden = !showPinned;
      splitterEl.hidden = !showPinned;
      if (showPinned) {
        if (pinnedWasHidden) {
          renderPanel(pinnedPanel);
        } else {
          patchPanel(pinnedPanel, prevPinned);
        }
      }
      selection.reconcile(main.id, visibleRows(main), panelItems(main), state.contentSearchPending);
      selection.reconcile(pinnedPanel.id, showPinned ? visibleRows(pinnedPanel) : [], showPinned ? panelItems(pinnedPanel) : []);
      paintSelection();
      applyPinnedLayout();
    }

    function patchPanel(panel, previous) {
      renderHeader(panel);
      if (panel.id === 'main') {
        syncSearchControls();
      }
      const next = panelSnapshot(panel.state);
      if (listDiff.panelNeedsReplace(previous, next)) {
        renderPanel(panel);
        return;
      }
      const grouped = panel.state.groupMode === 'projects' || panel.state.groupMode === 'all';
      if (grouped) {
        patchGroups(panel, panel.listEl, panel.state.groups || [], [], false);
      } else {
        patchRoots(panel, panel.listEl, panel.state.roots || [], [], false);
      }
      syncTitleTooltips(panel.listEl);
    }

    function renderPanel(panel) {
      renderHeader(panel);
      if (panel.id === 'main') {
        syncSearchControls();
      }

      if (panel.state.error) {
        panel.listEl.innerHTML = '<div class="error"></div>';
        panel.listEl.firstChild.textContent = panel.state.error;
        return;
      }
      const grouped = panel.state.groupMode === 'projects' || panel.state.groupMode === 'all';
      const empty = grouped ? !panel.state.groups.length : !panel.state.roots.length;
      if (empty) {
        panel.listEl.innerHTML = '<div class="empty"></div>';
        panel.listEl.firstChild.textContent = panel.state.contentSearchPending ? 'Searching…' : 'No matching history items.';
        return;
      }

      panel.listEl.innerHTML = '';
      if (grouped) {
        for (const group of panel.state.groups) {
          panel.listEl.appendChild(renderGroup(panel, group, false));
        }
        syncTitleTooltips(panel.listEl);
        return;
      }
      for (const root of panel.state.roots) {
        panel.listEl.appendChild(renderRoot(panel, root, false));
      }
      syncTitleTooltips(panel.listEl);
    }

    function keyedChildren(container) {
      return Array.from(container.children).filter(child => child.dataset && child.dataset.key);
    }

    function reconcileKeyed(container, desired, insertBeforeNode) {
      const existing = new Map();
      for (const child of keyedChildren(container)) {
        existing.set(child.dataset.key, child);
      }
      const keep = new Set(desired.map(item => item.key));
      for (const [key, child] of existing) {
        if (!keep.has(key)) {
          child.remove();
        }
      }
      desired.forEach((item, index) => {
        let node = existing.get(item.key);
        if (!node) {
          node = item.create();
        } else {
          item.update(node);
        }
        const current = keyedChildren(container)[index];
        if (current !== node) {
          container.insertBefore(node, current || insertBeforeNode || null);
        }
      });
    }

    function patchGroups(panel, container, groups, parents, nested) {
      reconcileKeyed(container, groups.map(group => ({
        key: listDiff.groupPathKey([...parents, group.id]),
        create: () => renderGroup(panel, group, nested, parents),
        update: node => updateGroup(panel, node, group, nested, parents),
      })));
    }

    function patchRoots(panel, container, roots, groups, nested) {
      reconcileKeyed(container, roots.map(root => ({
        key: listDiff.rootOccurrence(root, groups),
        create: () => renderRoot(panel, root, nested, groups),
        update: node => updateRoot(panel, node, root, nested, groups),
      })));
    }

    function updateGroup(panel, wrap, group, nested, parents) {
      const path = [...parents, group.id];
      const header = wrap.firstElementChild;
      const expanded = panel.state.projectExpanded[group.id] !== false;
      if (header) {
        header.className = nested ? 'row project-header nested' : 'row project-header';
        const twistEl = header.querySelector('.twist');
        if (twistEl) {
          twistEl.textContent = expanded ? '▾' : '▸';
        }
        const title = header.querySelector('.title');
        if (title) {
          title.textContent = group.label;
        }
        syncGroupTags(header, group);
        const date = header.querySelector('.date');
        if (date) {
          date.textContent = formatDate(group.modifiedAt);
        }
      }
      if (!expanded) {
        for (const child of keyedChildren(wrap)) {
          child.remove();
        }
        return;
      }
      const rootKeys = new Set((group.roots || []).map(root => listDiff.rootOccurrence(root, path)));
      const groupKeys = new Set((group.groups || []).map(child => listDiff.groupPathKey([...path, child.id])));
      for (const child of keyedChildren(wrap)) {
        if (child.dataset.node === 'root' && !rootKeys.has(child.dataset.key)) {
          child.remove();
        }
        if (child.dataset.node === 'group' && !groupKeys.has(child.dataset.key)) {
          child.remove();
        }
      }
      const existing = new Map(keyedChildren(wrap).map(child => [child.dataset.key, child]));
      const ordered = [];
      for (const root of group.roots || []) {
        const key = listDiff.rootOccurrence(root, path);
        let node = existing.get(key);
        if (!node) {
          node = renderRoot(panel, root, nested, path);
        } else {
          updateRoot(panel, node, root, nested, path);
        }
        ordered.push(node);
      }
      for (const childGroup of group.groups || []) {
        const key = listDiff.groupPathKey([...path, childGroup.id]);
        let node = existing.get(key);
        if (!node) {
          node = renderGroup(panel, childGroup, true, path);
        } else {
          updateGroup(panel, node, childGroup, true, path);
        }
        ordered.push(node);
      }
      for (const node of ordered) {
        wrap.appendChild(node);
      }
    }

    function syncGroupTags(header, group) {
      const workspace = header.querySelector('.workspace-tag');
      if (group.workspace && !workspace) {
        const tag = document.createElement('span');
        tag.className = 'workspace-tag';
        tag.textContent = 'workspace';
        header.insertBefore(tag, header.querySelector('.date'));
      } else if (!group.workspace && workspace) {
        workspace.remove();
      }
      const remote = header.querySelector('.remote-tag');
      if (group.remote && !remote) {
        const tag = document.createElement('span');
        tag.className = 'remote-tag';
        tag.textContent = 'remote';
        header.insertBefore(tag, header.querySelector('.date'));
      } else if (!group.remote && remote) {
        remote.remove();
      }
    }

    function updateRoot(panel, wrap, root, nested, groups) {
      const path = [groups, root.kind, root.id];
      const row = wrap.firstElementChild;
      const expanded = !!panel.state.expanded[root.kind + ':' + root.id];
      if (row) {
        row.className = nested ? 'row nested' : 'row';
        updateRowContent(row, root, root.children.length ? (expanded ? '▾' : '▸') : '');
      }
      const childRows = Array.from(wrap.children).slice(1);
      if (!expanded) {
        for (const child of childRows) {
          child.remove();
        }
        return;
      }
      const existing = new Map(childRows.map(child => [child.dataset.occurrence, child]));
      const keep = new Set((root.children || []).map(child => listDiff.childOccurrence(child, path)));
      for (const child of childRows) {
        if (!keep.has(child.dataset.occurrence)) {
          child.remove();
        }
      }
      (root.children || []).forEach((child, index) => {
        const key = listDiff.childOccurrence(child, path);
        let node = existing.get(key);
        if (!node) {
          node = renderChild(panel, child, nested, path);
        } else {
          node.className = nested ? 'row child nested' : 'row child';
          updateRowContent(node, child, '');
        }
        const current = wrap.children[index + 1];
        if (current !== node) {
          wrap.insertBefore(node, current || null);
        }
      });
    }

    function updateRowContent(row, item, twistText) {
      const twistEl = row.querySelector('.twist');
      if (twistEl) {
        twistEl.textContent = twistText;
      }
      const icon = row.querySelector('.icon');
      if (icon) {
        const next = iconFor(item);
        icon.className = next.className;
        icon.innerHTML = next.innerHTML;
      }
      const title = row.querySelector('.title');
      if (title) {
        title.className = item.kind === 'chat' && item.archived ? 'title archived' : 'title';
        title.textContent = item.title;
      }
      const date = row.querySelector('.date');
      if (date) {
        date.textContent = formatDate(item.modifiedAt);
      }
      row.dataset.kind = item.kind;
      row.dataset.id = item.id;
    }

    function itemFromPath(panel, path) {
      const groups = Array.isArray(path[0]) ? path[0] : [];
      const roots = rootsForGroups(panel, groups);
      const root = roots.find(item => item.kind === path[1] && item.id === path[2]);
      if (!root) {
        return undefined;
      }
      if (path.length < 5) {
        return root;
      }
      return (root.children || []).find(item => item.kind === path[3] && item.id === path[4]);
    }

    function rootsForGroups(panel, groups) {
      if (!groups.length) {
        return panel.state.roots || [];
      }
      let list = panel.state.groups || [];
      let group;
      for (const id of groups) {
        group = list.find(item => item.id === id);
        list = group && group.groups ? group.groups : [];
      }
      return group && group.roots ? group.roots : [];
    }

    function renderGroup(panel, group, nested, parents = []) {
      const path = [...parents, group.id];
      const wrap = document.createElement('div');
      wrap.dataset.node = 'group';
      wrap.dataset.key = listDiff.groupPathKey(path);
      const expanded = panel.state.projectExpanded[group.id] !== false;
      const header = document.createElement('div');
      header.className = nested ? 'row project-header nested' : 'row project-header';
      header.dataset.groupId = group.id;
      header.appendChild(twist(expanded ? '▾' : '▸'));
      header.appendChild(titleEl(group.label));
      if (group.workspace) {
        const tag = document.createElement('span');
        tag.className = 'workspace-tag';
        tag.textContent = 'workspace';
        header.appendChild(tag);
      }
      if (group.remote) {
        const tag = document.createElement('span');
        tag.className = 'remote-tag';
        tag.textContent = 'remote';
        header.appendChild(tag);
      }
      header.appendChild(dateEl(group.modifiedAt));
      header.addEventListener('click', event => {
        if (event.ctrlKey || event.shiftKey) return;
        const groupId = header.dataset.groupId;
        const open = panel.state.projectExpanded[groupId] !== false;
        panel.state.projectExpanded[groupId] = !open;
        persistAndRender();
      });
      wrap.appendChild(header);
      if (expanded) {
        for (const root of group.roots || []) {
          wrap.appendChild(renderRoot(panel, root, nested, path));
        }
        for (const childGroup of group.groups || []) {
          wrap.appendChild(renderGroup(panel, childGroup, true, path));
        }
      }
      return wrap;
    }

    function renderRoot(panel, root, nested, groups = []) {
      const path = [groups, root.kind, root.id];
      const wrap = document.createElement('div');
      wrap.dataset.node = 'root';
      wrap.dataset.key = listDiff.rootOccurrence(root, groups);
      const row = document.createElement('div');
      row.className = nested ? 'row nested' : 'row';
      const expanded = !!panel.state.expanded[root.kind + ':' + root.id];
      row.appendChild(twist(root.children.length ? (expanded ? '▾' : '▸') : ''));
      row.appendChild(iconFor(root));
      row.appendChild(titleEl(root.title, root.kind === 'chat' && root.archived));
      row.appendChild(dateEl(root.modifiedAt));
      bindRow(panel, row, root, path);
      wrap.appendChild(row);
      if (expanded) {
        for (const child of root.children) {
          wrap.appendChild(renderChild(panel, child, nested, path));
        }
      }
      return wrap;
    }

    function renderChild(panel, child, nested, path) {
      const row = document.createElement('div');
      row.className = nested ? 'row child nested' : 'row child';
      row.appendChild(twist(''));
      row.appendChild(iconFor(child));
      row.appendChild(titleEl(child.title, child.kind === 'chat' && child.archived));
      row.appendChild(dateEl(child.modifiedAt));
      bindRow(panel, row, child, [...path, child.kind, child.id]);
      return row;
    }

    function visibleRows(panel) {
      return Array.from(panel.listEl.querySelectorAll('.row[data-kind]'), row => row.dataset);
    }

    function panelItems(panel) {
      const items = [];
      for (const root of panel.state.roots || []) {
        items.push(root);
        for (const child of root.children || []) {
          items.push(child);
        }
      }
      return items;
    }

    function paintSelection() {
      const changed = [];
      for (const panel of [main, pinnedPanel]) {
        for (const row of panel.listEl.querySelectorAll('.row[data-kind]')) {
          const active = selection.selected(panel.id, row.dataset);
          if (row.classList.contains('selected') !== active) {
            row.classList.toggle('selected', active);
            changed.push(row);
          }
        }
        const count = selection.count(panel.id);
        panel.selectionStatusEl.hidden = count === 0;
        if (count > 0) {
          panel.selectionCountEl.textContent = count + ' selected';
        }
      }
      changed.forEach(syncTitleTooltips);
    }

    function clearSelection() {
      if (selection.clear()) paintSelection();
    }

    function activateRow(panel, row, event) {
      const path = JSON.parse(row.dataset.occurrence);
      const live = itemFromPath(panel, path);
      if (!live) {
        return;
      }
      if (path.length === 3 && event.target.closest('.twist') && (live.children || []).length) {
        const key = live.kind + ':' + live.id;
        panel.state.expanded[key] = !panel.state.expanded[key];
        persistAndRender();
        return;
      }
      vscode.postMessage({ type: 'open', kind: live.kind, id: live.id, uri: live.uri });
    }

    function bindRow(panel, row, item, path) {
      row.dataset.kind = item.kind;
      row.dataset.id = item.id;
      row.dataset.occurrence = JSON.stringify(path);
      row.appendChild(moreButton());
      row.addEventListener('click', event => {
        const expandOnly = !event.ctrlKey && !event.shiftKey
          && Boolean(event.target.closest('.twist') && row.querySelector('.twist')?.textContent);
        if (event.ctrlKey || event.shiftKey) {
          event.preventDefault();
        }
        panel.listEl.focus({ preventScroll: true });
        if (!expandOnly) {
          const rows = visibleRows(panel);
          if (panel.id === 'main' && state.contentSearchPending) {
            selection.reconcile(panel.id, rows, panelItems(panel));
          }
          selection.select(panel.id, rows, row.dataset, event);
          paintSelection();
        }
        if (!event.ctrlKey && !event.shiftKey) {
          activateRow(panel, row, event);
        }
      });
      row.addEventListener('contextmenu', () => {
        const rows = visibleRows(panel);
        const items = panelItems(panel);
        if (panel.id === 'main' && state.contentSearchPending && !selection.selected(panel.id, row.dataset)) {
          selection.reconcile(panel.id, rows, items);
        }
        const targets = selection.openMenu(panel.id, rows, row.dataset, items);
        row.dataset.vscodeContext = JSON.stringify({
          webviewSection: 'plansAndChatsItem',
          plansAndChatsItemTargets: JSON.stringify(targets),
          plansAndChatsCanPin: targets.some(target => !isPinnedItem(target.kind, target.id)),
          plansAndChatsCanUnpin: targets.some(target => isPinnedItem(target.kind, target.id)),
          preventDefaultContextMenuItems: true,
        });
        paintSelection();
      });
    }

    function moreButton() {
      const button = document.createElement('button');
      button.className = 'more';
      button.type = 'button';
      button.title = 'More Actions';
      button.setAttribute('aria-label', 'More Actions');
      button.innerHTML = moreIcon();
      button.addEventListener('click', event => openNativeMenu(button, event));
      return button;
    }

    function isPinnedItem(kind, id) {
      return pins.some(pin => pin.kind === kind && pin.id === id);
    }

    function twist(text) {
      const el = document.createElement('span');
      el.className = 'twist';
      el.textContent = text;
      return el;
    }

    function titleEl(text, archived) {
      const el = document.createElement('span');
      el.className = archived ? 'title archived' : 'title';
      el.textContent = text;
      return el;
    }

    function syncTitleTooltips(list) {
      for (const el of list.querySelectorAll('.title')) {
        const text = el.textContent || '';
        if (text && el.scrollWidth > el.clientWidth) {
          el.title = text;
        } else {
          el.removeAttribute('title');
        }
      }
    }

    function dateEl(value) {
      const el = document.createElement('span');
      el.className = 'date';
      el.textContent = formatDate(value);
      return el;
    }

    function iconFor(item) {
      const wrap = document.createElement('span');
      wrap.className = 'icon ' + (item.kind === 'chat' ? (item.archived ? 'chat-archived' : 'chat') : (item.completed ? 'plan-done' : 'plan-open'));
      wrap.innerHTML = item.kind === 'chat' ? chatIcon() : (item.completed ? planDoneIcon() : planOpenIcon());
      return wrap;
    }

    function formatDate(value) {
      if (!value) return '';
      const date = new Date(value);
      const pad = n => String(n).padStart(2, '0');
      return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    function chatIcon() {
      return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg>';
    }
    function planOpenIcon() {
      return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3" y="2" width="10" height="12" rx="1"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/></svg>';
    }
    function planDoneIcon() {
      return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3" y="2" width="10" height="12" rx="1"/><path d="M5.5 8.2l1.8 1.8 3.4-3.6"/></svg>';
    }
    function moreIcon() {
      return '<svg viewBox="0 0 16 16" fill="currentColor"><circle cx="3.5" cy="8" r="1.2"/><circle cx="8" cy="8" r="1.2"/><circle cx="12.5" cy="8" r="1.2"/></svg>';
    }

    function pinnedChromeHeight() {
      const toolbar = pinnedPanelEl.querySelector('.toolbar');
      return toolbar ? toolbar.offsetHeight : 0;
    }

    function mainChromeHeight() {
      const toolbar = mainPanelEl.querySelector('.toolbar');
      const search = mainPanelEl.querySelector('.search');
      return (toolbar ? toolbar.offsetHeight : 0) + (search ? search.offsetHeight : 0);
    }

    function pinnedListContentHeight() {
      const style = getComputedStyle(pinnedListEl);
      let height = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      for (const child of pinnedListEl.children) {
        height += child.offsetHeight;
      }
      return height;
    }

    function measurePinnedNeeded() {
      return pinnedChromeHeight() + pinnedListContentHeight();
    }

    function clampManualHeight(height) {
      const total = document.body.clientHeight;
      const splitter = splitterEl.hidden ? 0 : (splitterEl.offsetHeight || 10);
      const min = pinnedChromeHeight();
      const max = Math.max(min, total - splitter - mainChromeHeight());
      return Math.max(min, Math.min(height, max));
    }

    function applyPinnedLayout() {
      if (pinnedPanelEl.hidden) {
        pinnedPanelEl.style.height = '';
        return;
      }
      if (draggingSplitter) {
        return;
      }
      const total = document.body.clientHeight;
      if (layout.mode === 'manual' && layout.height > 0) {
        pinnedPanelEl.style.height = clampManualHeight(layout.height) + 'px';
        return;
      }
      const needed = measurePinnedNeeded();
      const max = Math.floor(total / 2);
      pinnedPanelEl.style.height = Math.min(needed, max) + 'px';
    }

    let splitterStartY = 0;
    let splitterStartHeight = 0;
    let splitterMoved = false;
    splitterEl.addEventListener('pointerdown', event => {
      if (event.button !== 0) {
        return;
      }
      draggingSplitter = true;
      splitterMoved = false;
      splitterStartY = event.clientY;
      splitterStartHeight = pinnedPanelEl.offsetHeight;
      splitterEl.setPointerCapture(event.pointerId);
    });
    splitterEl.addEventListener('pointermove', event => {
      if (!draggingSplitter) {
        return;
      }
      const delta = event.clientY - splitterStartY;
      if (Math.abs(delta) > 2) {
        splitterMoved = true;
      }
      if (!splitterMoved) {
        return;
      }
      layout.mode = 'manual';
      layout.height = clampManualHeight(splitterStartHeight + delta);
      pinnedPanelEl.style.height = layout.height + 'px';
    });
    splitterEl.addEventListener('pointerup', event => {
      if (!draggingSplitter) {
        return;
      }
      draggingSplitter = false;
      if (splitterEl.hasPointerCapture(event.pointerId)) {
        splitterEl.releasePointerCapture(event.pointerId);
      }
      if (splitterMoved) {
        layout.mode = 'manual';
        layout.height = pinnedPanelEl.offsetHeight;
        postLayout();
      }
    });
    splitterEl.addEventListener('dblclick', event => {
      event.preventDefault();
      draggingSplitter = false;
      splitterMoved = false;
      layout.mode = 'auto';
      applyPinnedLayout();
      postLayout();
    });

    function bindListClear(list) {
      list.addEventListener('click', event => {
        if (event.button !== 0 || event.ctrlKey || event.shiftKey || event.target.closest('.row')) {
          return;
        }
        clearSelection();
      });
      list.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          clearSelection();
        }
      });
    }
    bindListClear(listEl);
    bindListClear(pinnedListEl);
    window.addEventListener('pagehide', clearSelection);
    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>
`;
