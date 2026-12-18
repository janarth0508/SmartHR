/* NexaHR Preview — data management tools: Load Demo, Clear Demo, Backup export, validated restore, reset */
(function (global) {
  'use strict';
  const U = global.U;
  const DT = { _pendingRestore: null };

  function hasDemoData() { return Demo.isLoaded(App.state); }
  function hasAnyData() { return (App.state.companies || []).length > 0 || (App.state.employees || []).length > 0 || (App.state.payrollRecords || []).length > 0; }
  function stamp() {
    const d = new Date();
    return d.getFullYear() + U.pad2(d.getMonth() + 1) + U.pad2(d.getDate()) + '-' + U.pad2(d.getHours()) + U.pad2(d.getMinutes());
  }

  DT.loadDemo = function () {
    if (hasDemoData()) { UI.toast('Demo data is already loaded. Remove demo data first if you want to reload it.', 'info'); return; }
    const real = hasAnyData();
    UI.confirm({
      title: 'Load demo data?', tone: 'primary', icon: 'sparkles', confirmLabel: 'Load demo data',
      message: '<p>This adds <b>3 demo companies</b>, <b>15 demo employees</b>, <b>3 departments per company</b>, sample attendance, salary structures, leave requests and payroll history.</p>' +
        '<p style="margin-top:8px">Every demo company and employee is clearly tagged <span class="demo-badge">DEMO</span>. ' + (real ? 'Demo companies are added as separate workspaces; your existing companies, employees and payroll are <b>not modified</b>.' : 'Nothing is loaded automatically — you are choosing to add sample data now.') + '</p>',
      onConfirm: DT.applyDemo
    });
  };

  DT.applyDemo = function () {
    try {
      // Never duplicate demo rows; remove any orphaned demo-tagged rows first
      App.purgeDemoRows();
      Demo.apply(App.state);
      App.log('Data', 'Loaded demo dataset', 'Platform', 'DEMO', 'Loaded 3 demo companies, 15 demo employees, attendance, salary structures and sample payroll history.');
      const res = App.save();
      if (!res.ok) { UI.toast(res.error, 'error', 6000); App.render(); return; }
      App.ui.role = 'SUPER_ADMIN';
      App.ui.companyId = 'CMP-D1001';
      App.resetCompanyScoped();
      App.closeSidebar();
      UI.toast('Demo dataset loaded: 3 demo companies, 15 demo employees and sample payroll.', 'success');
      App.go(App.ui.page === 'dashboard' ? 'dashboard' : 'dashboard');
    } catch (e) {
      UI.toast('Could not load demo data: ' + e.message, 'error', 6000);
      App.render();
    }
  };

  DT.clearDemo = function () {
    if (!hasDemoData()) { UI.toast('There is no demo data to remove.', 'info'); return; }
    const demoCompanies = App.state.companies.filter(function (c) { return c.isDemo; }).length;
    UI.confirm({
      title: 'Remove all demo data?', tone: 'danger', icon: 'trash', confirmLabel: 'Remove demo data',
      message: '<p>This permanently removes the <b>' + demoCompanies + ' demo compan' + (demoCompanies === 1 ? 'y' : 'ies') + '</b> and all DEMO-tagged employees, departments, attendance, leaves, salary structures, payroll runs, payroll records, users and demo activity logs.</p>' +
        '<p style="margin-top:8px"><b>Your real workspace data is not touched.</b> This cannot be undone.</p>',
      onConfirm: DT.applyClearDemo
    });
  };

  DT.applyClearDemo = function () {
    const demoCompanyIds = {};
    App.state.companies.forEach(function (c) { if (c.isDemo) demoCompanyIds[c.id] = true; });
    const isDemoRow = function (x) { return x && (x.isDemo === true || (x.companyId && demoCompanyIds[x.companyId])); };
    const beforeCompanies = App.state.companies.length;
    App.state.companies = App.state.companies.filter(function (c) { return !c.isDemo; });
    ['employees', 'departments', 'attendance', 'leaves', 'salaryStructures', 'payrollRuns', 'payrollRecords', 'users', 'auditLogs'].forEach(function (k) {
      App.state[k] = (App.state[k] || []).filter(function (x) { return !isDemoRow(x); });
    });
    if (App.state.advanced) Object.keys(App.state.advanced).forEach(function (k) {
      App.state.advanced[k] = (App.state.advanced[k] || []).filter(function (x) { return !isDemoRow(x); });
    });
    const removed = beforeCompanies - App.state.companies.length;
    if (App.ui.companyId && demoCompanyIds[App.ui.companyId]) {
      const first = App.state.companies[0];
      App.ui.companyId = first ? first.id : null;
    }
    App.resetCompanyScoped();
    App.log('Data', 'Removed demo data', 'Platform', 'DEMO', 'Removed ' + removed + ' demo compan' + (removed === 1 ? 'y' : 'ies') + ' and all DEMO-tagged rows. Real workspace data preserved.');
    const res = App.save();
    if (!res.ok) { UI.toast(res.error, 'error', 6000); return; }
    App.render();
    UI.toast(removed ? 'Demo data removed. Real workspace data was not changed.' : 'Demo data removed.', 'success');
  };

  DT.exportBackup = function () {
    try {
      const payload = Store.exportPayload(App.state);
      const filename = 'NexaHR-preview-backup-' + stamp() + '.json';
      U.downloadText(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
      UI.toast('JSON backup exported: ' + filename, 'success');
      return true;
    } catch (e) { UI.toast('Could not export backup: ' + e.message, 'error'); return false; }
  };

  DT.openRestore = function () {
    DT._pendingRestore = null;
    UI.openModal({
      title: 'Restore JSON backup', subtitle: 'The file is validated before any existing preview data is replaced', size: 'lg', footer: false,
      body: '<div class="restore-drop"><div class="empty-icon">' + Icon('uploadCloud', 24) + '</div>' +
        '<div class="empty-title" style="font-size:15px">Choose a NexaHR preview backup</div>' +
        '<div class="muted small" style="margin:6px 0 14px">Exported with “Export JSON Backup” from this preview. Maximum file size 15 MB.</div>' +
        '<input type="file" id="backup-file-input" data-file="backup-file" accept="application/json,.json" class="visually-hidden">' +
        '<label for="backup-file-input" class="btn btn-primary">' + Icon('folder', 16) + 'Select backup file</label></div>' +
        '<div id="restore-preview" class="restore-preview"></div>' +
        '<div class="restore-actions"><button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="restore-confirm-btn" data-action="data-restore-confirm" disabled>' + Icon('database', 16) + 'Restore backup</button></div>'
    });
  };

  DT.handleFile = function (name, file, el) {
    if (name !== 'backup-file' || !file) return;
    if (file.size > 15 * 1024 * 1024) { DT.showRestoreError(['File is larger than 15 MB.']); return; }
    const reader = new FileReader();
    reader.onerror = function () { DT.showRestoreError(['Could not read the selected file.']); };
    reader.onload = function () {
      let parsed;
      try { parsed = JSON.parse(String(reader.result)); } catch (e) { DT.showRestoreError(['The file is not valid JSON: ' + e.message]); return; }
      const result = Store.validateBackup(parsed);
      if (!result.ok) { DT.showRestoreError(result.errors); return; }
      DT._pendingRestore = { data: result.data, summary: result.summary, filename: file.name, parsed: parsed };
      DT.showRestorePreview(file.name, result);
    };
    reader.readAsText(file);
  };

  DT.showRestoreError = function (errors) {
    DT._pendingRestore = null;
    const box = document.getElementById('restore-preview'); if (box) box.innerHTML = UI.banner('danger', 'alert', '<b>Backup could not be restored.</b><ul class="mini-list">' + errors.slice(0, 8).map(function (e) { return '<li>' + U.esc(e) + '</li>'; }).join('') + '</ul>');
    const btn = document.getElementById('restore-confirm-btn'); if (btn) btn.disabled = true;
  };

  DT.showRestorePreview = function (filename, result) {
    const s = result.summary;
    const box = document.getElementById('restore-preview');
    if (!box) return;
    box.innerHTML = UI.banner('success', 'checkCircle', '<b>Valid backup:</b> ' + U.esc(filename) + ' — schema, record references and amounts passed validation.') +
      '<div class="mini-stats">' +
      '<div><b>' + s.companies + '</b><span>Companies</span></div><div><b>' + s.employees + '</b><span>Employees</span></div>' +
      '<div><b>' + s.payrollRuns + '</b><span>Payroll runs</span></div><div><b>' + s.payrollRecords + '</b><span>Payslip records</span></div>' +
      '<div><b>' + s.users + '</b><span>Users</span></div><div><b>' + s.attendance + '</b><span>Attendance rows</span></div></div>';
    const btn = document.getElementById('restore-confirm-btn'); if (btn) btn.disabled = false;
  };

  DT.confirmRestore = function () {
    if (!DT._pendingRestore) { UI.toast('Select a valid backup file first.', 'error'); return; }
    const pending = DT._pendingRestore;
    const current = { companies: App.state.companies.length, employees: App.state.employees.length };
    const existing = hasAnyData();
    UI.confirm({
      title: 'Replace current preview data?', tone: 'danger', icon: 'alert', confirmLabel: 'Restore and replace',
      requireText: existing ? 'RESTORE' : null, requireTextLabel: 'Type RESTORE to replace existing data',
      message: '<p>The validated backup <b>' + U.esc(pending.filename) + '</b> will replace everything currently stored in this browser preview.</p>' +
        '<p style="margin-top:8px">Current data: <b>' + current.companies + '</b> compan' + (current.companies === 1 ? 'y' : 'ies') + ', <b>' + current.employees + '</b> employees.<br>' +
        'Backup: <b>' + pending.summary.companies + '</b> compan' + (pending.summary.companies === 1 ? 'y' : 'ies') + ', <b>' + pending.summary.employees + '</b> employees, <b>' + pending.summary.payrollRecords + '</b> payslip records.</p>' +
        '<p style="margin-top:8px">' + (existing ? 'Export a backup first if you may need the current data.' : 'Continue to restore this valid backup.') + '</p>',
      onConfirm: DT.applyRestore
    });
  };

  DT.applyRestore = function () {
    const pending = DT._pendingRestore; if (!pending) return;
    try {
      App.state = pending.data;
      App.resetUiAfterDataChange();
      App.log('Data', 'Restored JSON backup', 'Platform', 'RESTORE', 'Restored validated backup "' + pending.filename + '": ' + pending.summary.companies + ' companies, ' + pending.summary.employees + ' employees, ' + pending.summary.payrollRecords + ' payroll records.');
      const res = App.save();
      if (!res.ok) { UI.toast(res.error, 'error', 6000); }
      DT._pendingRestore = null;
      if (App.ui.companyId === null && App.state.companies.length) App.ui.companyId = App.state.companies[0].id;
      UI.closeModal();
      UI.toast('Backup restored: ' + pending.summary.companies + ' companies, ' + pending.summary.employees + ' employees and ' + pending.summary.payrollRecords + ' payroll records.', 'success');
      App.go('dashboard');
    } catch (e) { UI.toast('Restore failed: ' + e.message, 'error', 6000); }
  };

  DT.openDataCenter = function () {
    const s = App.state;
    const demo = hasDemoData();
    const stat = '<div class="data-summary"><div><b>' + s.companies.length + '</b><span>Companies</span></div><div><b>' + s.employees.length + '</b><span>Employees</span></div><div><b>' + s.payrollRecords.length + '</b><span>Payroll records</span></div><div><b>' + U.fileSizeLabel(U.storageBytes()) + '</b><span>Local storage used</span></div></div>';
    UI.openModal({
      title: 'Data Center', subtitle: 'Local browser preview data — sample data is only loaded when you choose', size: 'lg', footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>',
      body: stat +
        '<div class="data-grid">' +
        '<div class="data-card"><span class="data-ico kpi-blue">' + Icon('sparkles', 19) + '</span><h4>Load Demo Data</h4><p>Adds 3 clearly tagged DEMO companies, 15 employees, departments, attendance, salary structures and payroll history. Never loads automatically.</p>' +
        (demo ? '<span class="badge badge-green">Demo data already loaded</span>' : '<button type="button" class="btn btn-primary btn-sm" data-action="data-load-demo">' + Icon('sparkles', 15) + 'Load Demo Data</button>') + '</div>' +
        '<div class="data-card"><span class="data-ico kpi-amber">' + Icon('trash', 19) + '</span><h4>Remove Demo Data</h4><p>Deletes only DEMO-tagged companies and rows. Your real workspace data is preserved.</p>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="data-clear-demo"' + (demo ? '' : ' disabled') + '>' + Icon('trash', 15) + 'Remove Demo Data</button></div>' +
        '<div class="data-card"><span class="data-ico kpi-green">' + Icon('download', 19) + '</span><h4>Export JSON Backup</h4><p>Downloads the full preview dataset (companies, employees, attendance, payroll, settings, audit log) as one JSON file.</p>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="data-export">' + Icon('download', 15) + 'Export JSON Backup</button></div>' +
        '<div class="data-card"><span class="data-ico kpi-violet">' + Icon('upload', 19) + '</span><h4>Restore JSON Backup</h4><p>Validates the backup file and shows a summary before asking for confirmation. Existing data is never overwritten silently.</p>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="data-restore">' + Icon('upload', 15) + 'Restore Backup…</button></div>' +
        '</div>' + UI.banner('info', 'lock', 'Preview data is stored in this browser only (localStorage key <code>nexahr_saas_preview_v1</code>). It is not a production database and is not shared across devices or users.') 
    });
  };

  DT.resetPreview = function () {
    UI.confirm({
      title: 'Reset all preview data?', tone: 'danger', icon: 'alert', confirmLabel: 'Reset preview', requireText: 'RESET', requireTextLabel: 'Type RESET to clear the preview workspace',
      message: '<p>This clears <b>all companies, employees, attendance, payroll, users and settings</b> in this browser preview and returns to the empty starting workspace.</p><p style="margin-top:8px">Export a JSON backup first if you may need this data. This cannot be undone.</p>',
      onConfirm: function () {
        App.state = Store.defaults();
        App.resetUiAfterDataChange();
        const res = App.save();
        if (!res.ok) { UI.toast(res.error, 'error', 6000); return; }
        UI.toast('Preview workspace reset to an empty starting state.', 'success');
        App.go('dashboard');
      }
    });
  };

  DT.confirmRestoreAction = function () { DT.confirmRestore(); };
  global.DataTools = DT;
})(window);
