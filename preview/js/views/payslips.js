/* NexaHR Preview — Payslips: history, HTML preview, PDF download, print, bulk generation */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  function approvedRuns(co) {
    return (App.state.payrollRuns || []).filter(function (r) { return r.companyId === co.id && (r.status === 'APPROVED' || r.status === 'LOCKED'); })
      .sort(function (a, b) { return String(b.month + b.createdAt).localeCompare(String(a.month + a.createdAt)); });
  }
  function runOf(co, month) {
    const runs = approvedRuns(co).filter(function (r) { return r.month === month; });
    return runs[0] || null;
  }
  function recordsFor(co, run, search) {
    const list = E.recordsForRun(App.state, run.id).filter(function (r) {
      if (!search) return true; const q = search.toLowerCase();
      return [r.employeeName, r.empCode, r.departmentName, r.designation].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    return list;
  }
  function openPreview(recId) {
    const co = App.company(); const rec = (App.state.payrollRecords || []).filter(function (r) { return r.id === recId; })[0]; if (!co || !rec) { UI.toast('Payslip record not found.', 'error'); return; }
    const run = (App.state.payrollRuns || []).filter(function (r) { return r.id === rec.runId; })[0];
    if (!run || (run.status !== 'APPROVED' && run.status !== 'LOCKED')) { UI.toast('Payslips are generated only after payroll approval.', 'error'); return; }
    UI.openModal({
      title: 'Payslip Preview', subtitle: rec.employeeName + ' · ' + U.monthLabel(rec.month) + ' · Run ' + rec.runId, size: 'xl',
      body: '<div class="payslip-preview-wrap">' + Payslip.html(co, rec) + '</div>',
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>' +
        '<button type="button" class="btn btn-secondary" data-action="payslip-print-one" data-id="' + attr(rec.id) + '">' + Icon('printer', 15) + 'Print</button>' +
        '<button type="button" class="btn btn-primary" data-action="payslip-download-one" data-id="' + attr(rec.id) + '">' + Icon('download', 15) + 'Download PDF</button>'
    });
  }

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('Payslips', 'Select or register a company workspace to view payslips.');
    Payslip.ensureStyles();
    const f = App.ui.payslips; const runs = approvedRuns(co);
    if (!f.month || !runs.some(function (r) { return r.month === f.month; })) { f.month = runs.length ? runs[0].month : U.monthKey(new Date()); }
    const run = runOf(co, f.month);
    const recs = run ? recordsFor(co, run, f.search) : [];
    const t = E.totalsForRecords(recs);
    let h = '<div class="page"><div class="page-head"><div><h2>Payslips</h2><p>Generate, preview, download and print professional payslips with company logo, attendance, earnings, deductions and net pay in words for ' + esc(co.name) + '.</p></div>' +
      '<div class="page-actions">' +
      (run ? '<button type="button" class="btn btn-secondary" data-action="payslips-print-bulk">' + Icon('printer', 16) + 'Print All</button><button type="button" class="btn btn-primary" data-action="payslips-download-bulk">' + Icon('download', 16) + 'Bulk Download PDF (' + recs.length + ')</button>' : '') + '</div></div>';
    h += UI.banner('warn', 'info', '<b>Statutory note:</b> Payslips use snapshot figures from the approved/locked payroll run. PF, EPS, ESI and PT values follow demo assumptions configured under PF &amp; ESI and should be verified before real payroll use.');
    if (!runs.length) {
      h += '<div class="card">' + UI.empty('payslip', 'No payslips available yet', 'Payslips are generated automatically when a payroll run is approved. Process this month’s payroll under Payroll Processing, review and approve it to unlock payslips here.',
        (App.can('processPayroll') ? '<button type="button" class="btn btn-primary" data-action="nav" data-page="payroll">' + Icon('payroll', 16) + 'Go to Payroll Processing</button>' : '<span class="badge badge-slate">Ask a Payroll Admin or Company Admin</span>')) + '</div></div>';
      return h;
    }
    h += '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="ps-month">Payslip month</label><select class="select" id="ps-month" data-change="payslips-month">' + runs.map(function (r) { return '<option value="' + attr(r.month) + '"' + (r.month === f.month ? ' selected' : '') + '>' + esc(U.monthLabel(r.month)) + ' — ' + esc(r.id) + ' (' + esc(UI.runLabel[r.status]) + ')</option>'; }).join('') + '</select></div>' +
      '<div class="search-box">' + Icon('search', 16) + '<input class="input" id="payslip-search" data-input="payslip-search" placeholder="Search employee, code, department…" value="' + attr(f.search || '') + '" aria-label="Search payslips"></div>' +
      '<span class="toolbar-count">' + recs.length + ' payslip' + (recs.length === 1 ? '' : 's') + ' · ' + esc(U.monthLabel(f.month)) + '</span></div>';
    if (!run) { h += '<div class="card">' + UI.empty('payslip', 'No approved payroll for ' + U.monthLabel(f.month), 'Select another month with an approved or locked run, or approve this month’s payroll first.') + '</div></div>'; return h; }
    h += '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('payslip', 19) + '</span><span class="chip">' + UI.runBadge(run.status) + '</span></div><div class="kpi-value">' + recs.length + '</div><div class="kpi-label">Payslips in ' + esc(U.monthLabel(f.month)) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-indigo">' + Icon('trendingUp', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(t.grossPaise)) + '</div><div class="kpi-label">Total Gross Earnings</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-amber">' + Icon('wallet', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(t.deductionsPaise)) + '</div><div class="kpi-label">Total Deductions</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('checkCircle', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(t.netPaise)) + '</div><div class="kpi-label">Total Net Pay</div></div></div>';
    h += '<div class="card"><div class="card-head"><div><h3>Payslip History — ' + esc(U.monthLabel(f.month)) + '</h3><p>Run ' + esc(run.id) + ' · ' + esc(UI.runLabel[run.status]) + (run.approvedAt ? ' on ' + esc(U.dateLabel((run.approvedAt || '').slice(0, 10))) : '') + ' · ' + esc(run.employeeCount || recs.length) + ' employees</p></div><span class="chip">' + Icon('lock', 13) + (run.status === 'LOCKED' ? 'Locked & final' : 'Approved') + '</span></div><div class="card-body">';
    if (!recs.length) h += UI.empty('search', 'No payslips match your search', 'Try a different employee name, code or department.');
    else {
      h += '<div class="table-wrap"><table class="table responsive payslips-table"><thead><tr><th>Employee</th><th>Department &amp; Designation</th><th>Attendance</th><th>Gross</th><th>Deductions</th><th>Net Pay</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
      recs.forEach(function (r) {
        const att = r.attendance || {};
        h += '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(r.employeeName, '', 'sm') + '<div><div class="entity-name">' + esc(r.employeeName) + '</div><div class="entity-sub"><span class="mono">' + esc(r.empCode) + '</span> · ' + esc(r.structureName || '') + '</div></div></div></div></td>' +
          '<td data-label="Department"><div class="cell"><div class="strong">' + esc(r.departmentName || '—') + '</div><div class="sub">' + esc(r.designation || '—') + '</div></div></td>' +
          '<td data-label="Attendance"><div class="cell">' + (att.payableDays == null ? '—' : att.payableDays + ' / ' + att.totalDays) + '<div class="sub">LOP ' + (att.lopDays || 0) + ' d</div></div></td>' +
          '<td data-label="Gross"><div class="cell">' + esc(U.formatPaise(r.grossPaise)) + '</div></td>' +
          '<td data-label="Deductions"><div class="cell">' + esc(U.formatPaise(r.totalDeductionsPaise)) + '</div></td>' +
          '<td data-label="Net Pay"><div class="cell"><b class="net-text">' + esc(U.formatPaise(r.netPaise)) + '</b></div></td>' +
          '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' +
          '<button type="button" class="btn btn-xs btn-soft" data-action="payslip-preview" data-id="' + attr(r.id) + '">' + Icon('eye', 13) + 'Preview</button>' +
          '<button type="button" class="icon-btn" title="Download PDF" aria-label="Download PDF payslip for ' + attr(r.employeeName) + '" data-action="payslip-download-one" data-id="' + attr(r.id) + '">' + Icon('download', 16) + '</button>' +
          '<button type="button" class="icon-btn" title="Print payslip" aria-label="Print payslip for ' + attr(r.employeeName) + '" data-action="payslip-print-one" data-id="' + attr(r.id) + '">' + Icon('printer', 16) + '</button>' +
          '</div></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div></div></div>';
    return h;
  }

  function recById(id) { return (App.state.payrollRecords || []).filter(function (r) { return r.id === id; })[0] || null; }
  function click(action, el) {
    const co = App.company(); if (!co) return true; const f = App.ui.payslips; const run = runOf(co, f.month);
    if (action === 'payslip-preview') { openPreview(el.dataset.id); return true; }
    if (action === 'payslip-download-one') { const rec = recById(el.dataset.id); if (rec) Payslip.download(co, rec); return true; }
    if (action === 'payslip-print-one') { const rec = recById(el.dataset.id); if (rec) Payslip.printOne(co, rec); return true; }
    if (action === 'payslips-download-bulk') { if (!run) return true; Payslip.downloadBulk(co, recordsFor(co, run, f.search || ''), f.month); return true; }
    if (action === 'payslips-print-bulk') { if (!run) return true; Payslip.printBulk(co, recordsFor(co, run, f.search || '')); return true; }
    return false;
  }
  function change(name, el) { if (name === 'payslips-month') { App.ui.payslips.month = el.value; App.ui.payslips.search = ''; App.render(); return true; } return false; }
  function input(name, el) { if (name === 'payslip-search') { App.ui.payslips.search = el.value; App.render(); return true; } return false; }

  global.PayslipsView = { render: render, click: click, change: change, input: input, openPreview: openPreview };
})(window);
