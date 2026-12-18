/* NexaHR Preview — Audit logs */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const CATEGORIES = ['Company', 'Employee', 'Department', 'Attendance', 'Leave', 'Salary Structure', 'Payroll', 'User', 'Plan', 'Settings', 'Statutory', 'Data'];
  const CAT_TONE = { Company: 'blue', Employee: 'indigo', Department: 'cyan', Attendance: 'teal', Leave: 'amber', 'Salary Structure': 'violet', Payroll: 'green', User: 'blue', Plan: 'violet', Settings: 'slate', Statutory: 'amber', Data: 'slate' };
  const CAT_ICON = { Company: 'building', Employee: 'users', Department: 'departments', Attendance: 'attendance', Leave: 'leave', 'Salary Structure': 'structure', Payroll: 'payroll', User: 'usersCog', Plan: 'plans', Settings: 'settings', Statutory: 'shield', Data: 'database' };

  function filtered() {
    const s = App.state, f = App.ui.audit;
    return (s.auditLogs || []).slice().sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); }).filter(function (l) {
      if (f.category && l.category !== f.category) return false;
      if (f.search) {
        const q = f.search.toLowerCase();
        if ([l.actorName, l.actorRole, l.action, l.category, l.entity, l.entityId, l.companyName, l.details].join(' ').toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function render() {
    const f = App.ui.audit; const logs = filtered(); const total = (App.state.auditLogs || []).length;
    let h = '<div class="page"><div class="page-head"><div><h2>Audit Logs</h2><p>Chronological record of platform, company, payroll and data actions. Newest entries appear first.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="audit-export">' + Icon('download', 16) + 'Export CSV</button></div></div>';
    h += '<div class="toolbar"><div class="search-box">' + Icon('search', 16) + '<input class="input" id="audit-search" data-input="audit-search" placeholder="Search actor, action, company or details…" value="' + attr(f.search) + '" aria-label="Search audit logs"></div>' +
      '<select class="select toolbar-select" data-change="audit-category" aria-label="Filter by category"><option value="">All categories</option>' +
      CATEGORIES.map(function (c) { return '<option value="' + attr(c) + '"' + (f.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<span class="toolbar-count">' + logs.length + ' of ' + total + ' events</span></div>';
    if (!logs.length) {
      h += '<div class="card">' + (total ? UI.empty('search', 'No audit events match your filters', 'Try a different search term or category.') : UI.empty('audit', 'No audit activity yet', 'Register a company, add employees or process payroll and every important action will be recorded here.')) + '</div>';
    } else {
      h += '<div class="table-wrap"><table class="table responsive"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Company / Entity</th><th>Details</th><th style="text-align:right">View</th></tr></thead><tbody>';
      logs.slice(0, 300).forEach(function (l) {
        h += '<tr>' +
          '<td data-label="When"><div class="cell"><div class="strong">' + esc(U.relativeTime(l.ts)) + '</div><div class="sub">' + esc(U.dateTimeLabel(l.ts)) + '</div></div></td>' +
          '<td data-label="Actor"><div class="cell"><div class="strong">' + esc(l.actorName || 'System') + '</div><div class="sub">' + esc((l.actorRole || '').replace(/_/g, ' ').replace(/\b\w/g, function (m) { return m.toUpperCase(); })) + '</div></div></td>' +
          '<td data-label="Action"><div class="cell"><span class="badge badge-' + (CAT_TONE[l.category] || 'slate') + '">' + Icon(CAT_ICON[l.category] || 'activity', 12) + ' ' + esc(l.category || 'Activity') + '</span><div class="strong" style="margin-top:5px">' + esc(l.action || '') + '</div></div></td>' +
          '<td data-label="Company / Entity"><div class="cell"><div class="strong">' + esc(l.companyName || l.entity || 'Platform') + (l.isDemo ? ' ' + UI.demoBadge(true) : '') + '</div><div class="sub">' + esc(l.entity || '') + (l.entityId ? ' · ' + esc(l.entityId) : '') + '</div></div></td>' +
          '<td data-label="Details"><div class="cell"><div class="sub clamp-2" style="margin-top:0">' + esc(l.details || '—') + '</div></div></td>' +
          '<td data-label="View"><div class="cell cell-actions"><div class="table-actions"><button type="button" class="icon-btn" title="View audit event" aria-label="View audit event" data-action="audit-view" data-id="' + attr(l.id) + '">' + Icon('eye', 16) + '</button></div></div></td></tr>';
      });
      h += '</tbody></table></div>';
      if (logs.length > 300) h += '<div class="muted small" style="margin-top:10px">Showing the latest 300 matching events. Export CSV to download all ' + logs.length + ' matching events.</div>';
    }
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'audit-view') {
      const l = (App.state.auditLogs || []).filter(function (x) { return x.id === el.dataset.id; })[0];
      if (!l) return true;
      UI.openModal({
        title: 'Audit Event', subtitle: l.action, size: 'md', footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>',
        body: '<div class="kv-grid kv-grid-1">' +
          '<div class="kv"><span>Timestamp</span><b>' + esc(U.dateTimeLabel(l.ts)) + ' (' + esc(U.relativeTime(l.ts)) + ')</b></div>' +
          '<div class="kv"><span>Actor</span><b>' + esc(l.actorName || 'System') + ' · ' + esc(l.actorRole || '') + '</b></div>' +
          '<div class="kv"><span>Category</span><b>' + esc(l.category || '—') + '</b></div>' +
          '<div class="kv"><span>Action</span><b>' + esc(l.action || '—') + '</b></div>' +
          '<div class="kv"><span>Entity</span><b>' + esc(l.entity || '—') + (l.entityId ? ' · ' + esc(l.entityId) : '') + '</b></div>' +
          '<div class="kv"><span>Company</span><b>' + esc(l.companyName || 'Platform-wide') + (l.isDemo ? ' ' + UI.demoBadge(true) : '') + '</b></div>' +
          '<div class="kv"><span>Details</span><b style="font-weight:500;line-height:1.6">' + esc(l.details || '—') + '</b></div>' +
          '<div class="kv"><span>Event ID</span><b class="mono">' + esc(l.id) + '</b></div></div>'
      });
      return true;
    }
    if (action === 'audit-export') {
      const logs = filtered();
      const rows = logs.map(function (l) { return [l.ts, l.actorName || '', l.actorRole || '', l.category || '', l.action || '', l.entity || '', l.entityId || '', l.companyName || '', l.isDemo ? 'DEMO' : '', l.details || '']; });
      U.downloadCSV('NexaHR-audit-logs-' + U.todayISO() + '.csv', ['Timestamp', 'Actor', 'Role', 'Category', 'Action', 'Entity', 'Entity ID', 'Company', 'Demo flag', 'Details'], rows);
      UI.toast('Audit log CSV exported (' + rows.length + ' events).', 'success');
      return true;
    }
    return false;
  }

  function change(name, el) {
    if (name === 'audit-category') { App.ui.audit.category = el.value || ''; App.render(); return true; }
    return false;
  }

  global.AuditView = { render: render, click: click, change: change, CATEGORIES: CATEGORIES };
})(window);
