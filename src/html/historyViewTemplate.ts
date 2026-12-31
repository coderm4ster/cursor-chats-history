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
    #viewTitle {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      overflow: hidden;
      font-weight: 600;
      text-align: left;
    }
    #viewTitleText {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .toolbar-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex: 0 0 auto;
      margin-left: auto;
    }
    .toolbar-actions button,
    .search input,
    .search button {
      font: inherit;
      color: var(--vscode-foreground);
    }
    .toolbar-actions button,
    .search button,
    .search-clear {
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
    .search-clear:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }
    .toolbar-actions button svg,
    .search button svg,
    .search-clear svg {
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
      overflow: auto;
      padding: 4px 0 8px;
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
    .row.child { padding-left: 24px; }
    .row.nested,
    .project-header.nested {
      margin-left: 24px;
      padding-left: 8px;
    }
    .row.child.nested {
      margin-left: 40px;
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
  <div class="toolbar">
    <div class="toolbar-row">
      <div id="viewTitle">
        <span id="loadSpinner" class="spinner" aria-hidden="true"></span>
        <span id="viewTitleText">Loading…</span>
      </div>
      <div class="toolbar-actions">
        <button id="viewToggle" type="button" title="Switch to Chats" aria-label="Switch to Chats"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg></button>
        <span class="icon-select">
          <button id="filterButton" type="button" title="Current project" aria-label="Current project" data-vscode-context='{"webviewSection":"plansAndChatsFilter","plansAndChatsFilter":"current","preventDefaultContextMenuItems":true}'>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2 4.5h4.2L7.5 6H14v7H2z"/></svg>
          </button>
        </span>
        <span class="icon-select">
          <button id="sortButton" type="button" title="Modified (newest)" aria-label="Modified (newest)" data-vscode-context='{"webviewSection":"plansAndChatsSort","plansAndChatsSortView":"plans","plansAndChatsSort":"modified-desc","preventDefaultContextMenuItems":true}'>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 3v10M2.5 11.5 4 13l1.5-1.5M8 4.5h6M8 8h4.5M8 11.5h3"/></svg>
          </button>
        </span>
      </div>
    </div>
  </div>
  <div id="list" class="list"></div>
  <div class="search">
    <div class="search-field">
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
  <script nonce="{{NONCE}}">
    const vscode = acquireVsCodeApi();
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
      expanded: {},
      projectExpanded: {},
      error: '',
      contentSearchPending: false,
    };

    const listEl = document.getElementById('list');
    const searchEl = document.getElementById('search');
    const clearSearchBtn = document.getElementById('clearSearch');
    const contentToggleBtn = document.getElementById('contentToggle');
    const matchCaseBtn = document.getElementById('matchCaseToggle');
    const matchWordBtn = document.getElementById('matchWordToggle');
    const searchFieldEl = document.querySelector('.search-field');
    const searchSpinnerSlotEl = document.getElementById('searchSpinnerSlot');
    let searchTimer;
    let searchTouched = false;
    const viewTitleEl = document.getElementById('viewTitle');
    const viewTitleTextEl = document.getElementById('viewTitleText');
    const loadSpinnerEl = document.getElementById('loadSpinner');
    const viewToggleBtn = document.getElementById('viewToggle');
    const filterButton = document.getElementById('filterButton');
    const sortButton = document.getElementById('sortButton');
    let lastHydratedView;
    let hydrated = false;

    new ResizeObserver(() => {
      syncTitleTooltips();
    }).observe(listEl);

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
      });
      render();
    }

    function postUi() {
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
    filterButton.addEventListener('click', event => {
      syncFilterMenuContext();
      openNativeMenu(filterButton, event);
    });
    sortButton.addEventListener('click', event => {
      syncSortMenuContext();
      openNativeMenu(sortButton, event);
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
        if (searchTouched && incomingSearch !== searchEl.value) {
          return;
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
        if (searchEl.value !== (state.search || '')) {
          searchEl.value = state.search || '';
        }
        hydrated = true;
        render();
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

    function filterLabel() {
      return state.filterMode === 'all' ? 'All projects' : (state.scopeLabel || 'Current project');
    }

    function sortOptions() {
      const options = [
        { value: 'modified-desc', label: 'Modified (newest)' },
        { value: 'modified-asc', label: 'Modified (oldest)' },
        { value: 'name-asc', label: 'Name (A-Z)' },
        { value: 'name-desc', label: 'Name (Z-A)' },
      ];
      if (state.view === 'plans') {
        options.push({ value: 'completed-asc', label: 'Incomplete first' });
        options.push({ value: 'completed-desc', label: 'Completed first' });
        return options;
      }
      options.push({ value: 'archived-asc', label: 'Active first' });
      options.push({ value: 'archived-desc', label: 'Archived first' });
      return options;
    }

    function sortLabel() {
      const value = state.sortField + '-' + state.sortDirection;
      const match = sortOptions().find(item => item.value === value);
      return match ? match.label : 'Modified (newest)';
    }

    function renderHeader() {
      if (!hydrated) {
        loadSpinnerEl.hidden = false;
        viewTitleTextEl.textContent = 'Loading…';
      } else {
        loadSpinnerEl.hidden = true;
        viewTitleTextEl.textContent = state.view === 'plans' ? 'Plans' : 'Chats';
      }
      const plansView = state.view === 'plans';
      viewToggleBtn.innerHTML = plansView ? chatIcon() : planOpenIcon();
      setButtonHint(viewToggleBtn, plansView ? 'Switch to Chats' : 'Switch to Plans');
      setButtonHint(filterButton, filterLabel());
      setButtonHint(sortButton, sortLabel());
      syncFilterMenuContext();
      syncSortMenuContext();
    }

    function syncFilterMenuContext() {
      filterButton.dataset.vscodeContext = JSON.stringify({
        webviewSection: 'plansAndChatsFilter',
        plansAndChatsFilter: state.filterMode === 'all' ? 'all' : 'current',
        preventDefaultContextMenuItems: true,
      });
    }

    function syncSortMenuContext() {
      sortButton.dataset.vscodeContext = JSON.stringify({
        webviewSection: 'plansAndChatsSort',
        plansAndChatsSortView: state.view === 'chats' ? 'chats' : 'plans',
        plansAndChatsSort: state.sortField + '-' + state.sortDirection,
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

    function render() {
      renderHeader();
      syncSearchControls();

      if (state.error) {
        listEl.innerHTML = '<div class="error"></div>';
        listEl.firstChild.textContent = state.error;
        return;
      }
      const grouped = state.groupMode === 'projects' || state.groupMode === 'all';
      const empty = grouped ? !state.groups.length : !state.roots.length;
      if (empty) {
        listEl.innerHTML = '<div class="empty"></div>';
        listEl.firstChild.textContent = state.contentSearchPending ? 'Searching…' : 'No matching history items.';
        return;
      }

      listEl.innerHTML = '';
      if (grouped) {
        for (const group of state.groups) {
          listEl.appendChild(renderGroup(group, false));
        }
        syncTitleTooltips();
        return;
      }
      for (const root of state.roots) {
        listEl.appendChild(renderRoot(root, false));
      }
      syncTitleTooltips();
    }

    function renderGroup(group, nested) {
      const wrap = document.createElement('div');
      const expanded = state.projectExpanded[group.id] !== false;
      const header = document.createElement('div');
      header.className = nested ? 'row project-header nested' : 'row project-header';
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
      header.addEventListener('click', () => {
        state.projectExpanded[group.id] = !expanded;
        persistAndRender();
      });
      wrap.appendChild(header);
      if (expanded) {
        for (const root of group.roots || []) {
          wrap.appendChild(renderRoot(root, nested));
        }
        for (const childGroup of group.groups || []) {
          wrap.appendChild(renderGroup(childGroup, true));
        }
      }
      return wrap;
    }

    function renderRoot(root, nested) {
      const wrap = document.createElement('div');
      const row = document.createElement('div');
      row.className = nested ? 'row nested' : 'row';
      const expanded = !!state.expanded[root.kind + ':' + root.id];
      row.appendChild(twist(root.children.length ? (expanded ? '▾' : '▸') : ''));
      row.appendChild(iconFor(root));
      row.appendChild(titleEl(root.title, root.kind === 'chat' && root.archived));
      row.appendChild(dateEl(root.modifiedAt));
      row.addEventListener('click', event => {
        if (event.target.closest('.twist') && root.children.length) {
          state.expanded[root.kind + ':' + root.id] = !expanded;
          persistAndRender();
          return;
        }
        vscode.postMessage({ type: 'open', kind: root.kind, id: root.id, uri: root.uri });
      });
      wrap.appendChild(row);
      if (expanded) {
        for (const child of root.children) {
          wrap.appendChild(renderChild(child, nested));
        }
      }
      return wrap;
    }

    function renderChild(child, nested) {
      const row = document.createElement('div');
      row.className = nested ? 'row child nested' : 'row child';
      row.appendChild(twist(''));
      row.appendChild(iconFor(child));
      row.appendChild(titleEl(child.title, child.kind === 'chat' && child.archived));
      row.appendChild(dateEl(child.modifiedAt));
      row.addEventListener('click', () => {
        vscode.postMessage({ type: 'open', kind: child.kind, id: child.id, uri: child.uri });
      });
      return row;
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

    function syncTitleTooltips() {
      for (const el of listEl.querySelectorAll('.title')) {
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

    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>
`;
