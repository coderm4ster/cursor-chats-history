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
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
      text-align: left;
    }
    .toolbar-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      flex: 0 0 auto;
      margin-left: auto;
    }
    .toolbar-actions button,
    .search input {
      font: inherit;
      color: var(--vscode-foreground);
    }
    .toolbar-actions button {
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
    .toolbar-actions button:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }
    .toolbar-actions button svg {
      width: 16px;
      height: 16px;
      display: block;
    }
    .icon-select {
      position: relative;
      display: inline-flex;
    }
    select {
      width: 100%;
      background: var(--vscode-dropdown-background);
      color: var(--vscode-dropdown-foreground);
      border: 1px solid var(--vscode-dropdown-border, transparent);
      padding: 3px 6px;
    }
    .icon-select button {
      position: relative;
      z-index: 1;
    }
    .icon-select select {
      position: absolute;
      left: 0;
      top: 0;
      width: 22px;
      height: 22px;
      opacity: 0;
      padding: 0;
      border: 0;
      cursor: pointer;
      z-index: 2;
    }
    .project-list {
      display: none;
      flex-direction: column;
      gap: 2px;
      max-height: 110px;
      overflow: auto;
      padding: 4px;
      border: 1px solid var(--vscode-dropdown-border, transparent);
    }
    .project-list.visible { display: flex; }
    .project-list label {
      display: flex;
      gap: 6px;
      align-items: center;
      font-size: 12px;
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
    .project-header {
      background: var(--vscode-sideBarSectionHeader-border, var(--vscode-panel-border));
    }
    .project-header .title {
      color: var(--vscode-descriptionForeground);
    }
    .project-header:hover { background: var(--vscode-list-hoverBackground); }
    .remote-tag {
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
    .title.archived { color: var(--vscode-descriptionForeground); }
    .date {
      flex-shrink: 0;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
      margin-left: 8px;
    }
    .search {
      border-top: 1px solid var(--vscode-sideBarSectionHeader-border, transparent);
      padding: 8px;
    }
    .search input {
      width: 100%;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border, transparent);
      padding: 4px 6px;
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-row">
      <div id="viewTitle">Plans</div>
      <div class="toolbar-actions">
        <button id="viewToggle" type="button" title="Switch to Chats" aria-label="Switch to Chats"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg></button>
        <span class="icon-select">
          <button id="filterButton" type="button" title="Current project" aria-label="Current project">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2 4.5h4.2L7.5 6H14v7H2z"/></svg>
          </button>
          <select id="filterMode" title="Project filter" aria-label="Project filter">
            <option value="current">Current project</option>
            <option value="workspace">Workspace projects</option>
            <option value="all">All projects</option>
          </select>
        </span>
        <span class="icon-select">
          <button id="sortButton" type="button" title="Modified (newest)" aria-label="Modified (newest)">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 3v10M2.5 11.5 4 13l1.5-1.5M8 4.5h6M8 8h4.5M8 11.5h3"/></svg>
          </button>
          <select id="sortOrder" title="Sort" aria-label="Sort">
            <option value="modified-desc">Modified (newest)</option>
            <option value="modified-asc">Modified (oldest)</option>
            <option value="name-asc">Name (A-Z)</option>
            <option value="name-desc">Name (Z-A)</option>
            <option value="completed-asc">Incomplete first</option>
            <option value="completed-desc">Completed first</option>
          </select>
        </span>
      </div>
    </div>
    <div id="projectList" class="project-list"></div>
  </div>
  <div id="list" class="list"></div>
  <div class="search">
    <input id="search" type="search" placeholder="Search titles" />
  </div>
  <script nonce="{{NONCE}}">
    const vscode = acquireVsCodeApi();
    const state = {
      view: 'plans',
      filterMode: 'current',
      selectedProjectIds: [],
      sortField: 'modified',
      sortDirection: 'desc',
      plansSortField: 'modified',
      plansSortDirection: 'desc',
      chatsSortField: 'modified',
      chatsSortDirection: 'desc',
      search: '',
      roots: [],
      groups: [],
      groupByProject: false,
      workspaceProjects: [],
      expanded: {},
      projectExpanded: {},
      error: '',
    };

    const listEl = document.getElementById('list');
    const searchEl = document.getElementById('search');
    const filterEl = document.getElementById('filterMode');
    const sortEl = document.getElementById('sortOrder');
    const projectListEl = document.getElementById('projectList');
    const viewTitleEl = document.getElementById('viewTitle');
    const viewToggleBtn = document.getElementById('viewToggle');
    const filterButton = document.getElementById('filterButton');
    const sortButton = document.getElementById('sortButton');
    let lastHydratedView;

    new ResizeObserver(() => {
      syncTitleTooltips();
    }).observe(listEl);

    function persistAndRender() {
      vscode.setState({
        view: state.view,
        filterMode: state.filterMode,
        selectedProjectIds: state.selectedProjectIds,
        sortField: state.sortField,
        sortDirection: state.sortDirection,
        plansSortField: state.plansSortField,
        plansSortDirection: state.plansSortDirection,
        chatsSortField: state.chatsSortField,
        chatsSortDirection: state.chatsSortDirection,
        search: state.search,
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
        selectedProjectIds: state.selectedProjectIds,
        sortField: state.sortField,
        sortDirection: state.sortDirection,
        plansSortField: state.plansSortField,
        plansSortDirection: state.plansSortDirection,
        chatsSortField: state.chatsSortField,
        chatsSortDirection: state.chatsSortDirection,
        search: state.search,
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

    viewToggleBtn.addEventListener('click', () => {
      switchView(state.view === 'plans' ? 'chats' : 'plans');
    });
    filterButton.addEventListener('click', () => {
      openSelect(filterEl);
    });
    sortButton.addEventListener('click', () => {
      openSelect(sortEl);
    });
    filterEl.addEventListener('change', () => {
      state.filterMode = filterEl.value;
      persistAndRender();
      postUi();
    });
    sortEl.addEventListener('change', () => {
      const [field, direction] = sortEl.value.split('-');
      state.sortField = field;
      state.sortDirection = direction;
      rememberCurrentSort();
      persistAndRender();
      postUi();
    });
    searchEl.addEventListener('input', () => {
      state.search = searchEl.value;
      persistAndRender();
      postUi();
    });

    window.addEventListener('message', event => {
      const message = event.data;
      if (message.type === 'hydrate') {
        const projectExpanded = state.projectExpanded;
        Object.assign(state, message.state || {});
        state.roots = message.roots || [];
        state.groups = message.groups || [];
        state.groupByProject = !!message.groupByProject;
        state.workspaceProjects = message.workspaceProjects || [];
        state.error = message.error || '';
        if (!message.state || message.state.projectExpanded === undefined) {
          state.projectExpanded = projectExpanded || {};
        }
        if (!state.projectExpanded) {
          state.projectExpanded = {};
        }
        searchEl.value = state.search || '';
        render();
        const hydratedView = (message.state && message.state.view) || state.view;
        if (lastHydratedView !== undefined && hydratedView !== lastHydratedView) {
          listEl.scrollTop = 0;
        }
        lastHydratedView = hydratedView;
      }
    });

    function openSelect(selectEl) {
      if (typeof selectEl.showPicker === 'function') {
        try {
          selectEl.showPicker();
          return;
        } catch (error) {
          selectEl.focus();
          return;
        }
      }
      selectEl.focus();
    }

    function selectedOptionLabel(selectEl) {
      const option = selectEl.options[selectEl.selectedIndex];
      return option ? option.textContent : '';
    }

    function setButtonHint(button, text) {
      button.title = text;
      button.setAttribute('aria-label', text);
    }

    function renderHeader() {
      const plansView = state.view === 'plans';
      viewTitleEl.textContent = plansView ? 'Plans' : 'Chats';
      viewToggleBtn.innerHTML = plansView ? chatIcon() : planOpenIcon();
      setButtonHint(viewToggleBtn, plansView ? 'Switch to Chats' : 'Switch to Plans');
      setButtonHint(filterButton, selectedOptionLabel(filterEl));
      setButtonHint(sortButton, selectedOptionLabel(sortEl));
      filterEl.title = selectedOptionLabel(filterEl);
      sortEl.title = selectedOptionLabel(sortEl);
    }

    function render() {
      filterEl.value = state.filterMode;
      syncSortOptions();
      sortEl.value = state.sortField + '-' + state.sortDirection;
      renderHeader();
      renderProjectList();

      if (state.error) {
        listEl.innerHTML = '<div class="error"></div>';
        listEl.firstChild.textContent = state.error;
        return;
      }
      const grouped = !!state.groupByProject;
      const empty = grouped ? !state.groups.length : !state.roots.length;
      if (empty) {
        listEl.innerHTML = '<div class="empty">No matching history items.</div>';
        return;
      }

      listEl.innerHTML = '';
      if (grouped) {
        for (const group of state.groups) {
          listEl.appendChild(renderGroup(group));
        }
        syncTitleTooltips();
        return;
      }
      for (const root of state.roots) {
        listEl.appendChild(renderRoot(root));
      }
      syncTitleTooltips();
    }

    function renderGroup(group) {
      const wrap = document.createElement('div');
      const expanded = state.projectExpanded[group.id] !== false;
      const header = document.createElement('div');
      header.className = 'row project-header';
      header.appendChild(twist(expanded ? '▾' : '▸'));
      header.appendChild(titleEl(group.label));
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
        for (const root of group.roots) {
          wrap.appendChild(renderRoot(root));
        }
      }
      return wrap;
    }

    function syncSortOptions() {
      const completedAsc = sortEl.querySelector('option[value="completed-asc"]');
      const completedDesc = sortEl.querySelector('option[value="completed-desc"]');
      const archivedAsc = sortEl.querySelector('option[value="archived-asc"]');
      const archivedDesc = sortEl.querySelector('option[value="archived-desc"]');
      if (state.view === 'plans') {
        if (!completedAsc) {
          const asc = document.createElement('option');
          asc.value = 'completed-asc';
          asc.textContent = 'Incomplete first';
          sortEl.appendChild(asc);
        }
        if (!completedDesc) {
          const desc = document.createElement('option');
          desc.value = 'completed-desc';
          desc.textContent = 'Completed first';
          sortEl.appendChild(desc);
        }
        if (archivedAsc) {
          archivedAsc.remove();
        }
        if (archivedDesc) {
          archivedDesc.remove();
        }
        return;
      }
      if (completedAsc) {
        completedAsc.remove();
      }
      if (completedDesc) {
        completedDesc.remove();
      }
      if (!archivedAsc) {
        const asc = document.createElement('option');
        asc.value = 'archived-asc';
        asc.textContent = 'Active first';
        sortEl.appendChild(asc);
      }
      if (!archivedDesc) {
        const desc = document.createElement('option');
        desc.value = 'archived-desc';
        desc.textContent = 'Archived first';
        sortEl.appendChild(desc);
      }
    }

    function renderProjectList() {
      const show = state.filterMode === 'workspace' && state.workspaceProjects.length > 1;
      projectListEl.classList.toggle('visible', show);
      projectListEl.innerHTML = '';
      if (!show) {
        return;
      }
      const selected = new Set(state.selectedProjectIds.length ? state.selectedProjectIds : state.workspaceProjects.map(p => p.id));
      for (const project of state.workspaceProjects) {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = selected.has(project.id);
        box.addEventListener('change', () => {
          const next = new Set(selected);
          if (box.checked) next.add(project.id); else next.delete(project.id);
          state.selectedProjectIds = Array.from(next);
          persistAndRender();
          postUi();
        });
        label.appendChild(box);
        label.appendChild(document.createTextNode(project.label));
        projectListEl.appendChild(label);
      }
    }

    function renderRoot(root) {
      const wrap = document.createElement('div');
      const row = document.createElement('div');
      row.className = 'row';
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
          wrap.appendChild(renderChild(child));
        }
      }
      return wrap;
    }

    function renderChild(child) {
      const row = document.createElement('div');
      row.className = 'row child';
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
