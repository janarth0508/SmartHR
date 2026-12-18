/* NexaHR Preview — Payroll processing: live preview, draft runs, individual/bulk processing, review, approval, locking, history */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  function deptName(co, id) { const d = (App.state.departments || []).filter(function (x) { return x.companyId === co.id && x.id === id; })[0]; return d ? d.name : ''; }
  function canProcess() { return App.can('processPayroll') && !App.companySuspended(); }

  function buildRecord(co, runId, row, existingId) {
    const emp = row.employee, r = row.result, att = row.attendance;
    return {
      id: existingId || U.uid('PAY'), runId: runId, companyId: co.id, month: row.month, isDemo: co.isDemo === true,
      employeeId: emp.id, empCode: emp.empCode, employeeName: emp.name, departmentId: emp.departmentId, departmentName: deptName(co, emp.departmentId),
      designation: emp.designation, structureId: row.structure.id, structureName: row.structure.name, joiningDate: emp.joiningDate,
      employmentType: emp.employmentType, uan: emp.uan || '', esiNumber: emp.esiNumber || '', bank: U.deepClone(emp.bank || {}),
      attendance: U.deepClone(r.attendance), earnings: U.deepClone(r.earnings), deductions: U.deepClone(r.deductions),
      grossPaise: r.grossPaise, totalDeductionsPaise: r.totalDeductionsPaise, netPaise: r.netPaise,
      pfEmployeePaise: r.pfEmployeePaise, pfEmployerPaise: r.pfEmployerPaise, epsPaise: r.epsPaise, epfEmployerPaise: r.epfEmployerPaise,
      esiEmployeePaise: r.esiEmployeePaise, esiEmployerPaise: r.esiEmployerPaise, ptPaise: r.ptPaise, lopPaise: r.lopPaise,
      pfWagePaise: r.pfWagePaise, esiWagePaise: r.esiWagePaise, ctcPaise: r.ctcPaise, basicPaise: r.basicPaise,
      netInWords: r.netInWords, computedAt: new Date().toISOString()
    };
  }
  function newRun(co, month, rows, config) {
    const s = App.state; const id = 'RUN-' + String((s.payrollRuns || []).length + 1).padStart(4, '0') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
    const now = new Date().toISOString();
    const run = { id: id, companyId: co.id, month: month, status: 'DRAFT', isDemo: false, createdAt: now, createdBy: App.actor().name, reviewedAt: null, reviewedBy: null, approvedAt: null, approvedBy: null, lockedAt: null, lockedBy: null, payslipGenerated: false, employeeCount: 0, totals: {}, statutoryConfigId: config.id, statutoryEffectiveFrom: config.effectiveFrom, note: '' };
    s.payrollRuns.push(run);
    rows.forEach(function (row) { s.payrollRecords.push(buildRecord(co, id, row, null)); });
    refreshRun(run);
    return run;
  }
  function refreshRun(run) {
    const recs = E.recordsForRun(App.state, run.id); const t = E.totalsForRecords(recs);
    run.employeeCount = recs.length;
    run.totals = { grossPaise: t.grossPaise, deductionsPaise: t.deductionsPaise, netPaise: t.netPaise, employerPfPaise: t.employerPfPaise, employerEsiPaise: t.employerEsiPaise, ctcPaise: t.ctcPaise };
    return run;
  }
  function processAll(co, month, onlyEmpIds) {
    const s = App.state; let run = E.runForMonth(s, co.id, month);
    if (run && run.status !== 'DRAFT') { UI.toast('Payroll for ' + U.monthLabel(month) + ' is already ' + UI.runLabel[run.status] + ' and cannot be reprocessed.', 'error'); return; }
    const preview = E.previewPayroll(s, co, month);
    const rows = onlyEmpIds ? preview.filter(function (r) { return onlyEmpIds.indexOf(r.employee.id) !== -1; }) : preview;
    if (!rows.length) { UI.toast(onlyEmpIds ? 'None of the selected employees are eligible for payroll in this month.' : 'No eligible active employees found. Add employees and assign salary structures first.', 'error'); return; }
    const config = E.statutoryForMonth(s, month);
    if (!run) {
      run = newRun(co, month, rows, config);
      App.log('Payroll', onlyEmpIds && onlyEmpIds.length === 1 ? 'Processed payroll for employee' : 'Processed payroll (bulk)', 'Payroll run', run.id, 'Created draft payroll for ' + U.monthLabel(month) + ' with ' + run.employeeCount + ' employee(s). Gross ' + U.formatPaise(run.totals.grossPaise) + ', Net ' + U.formatPaise(run.totals.netPaise) + '.', co.id);
    } else {
      const existing = E.recordsForRun(s, run.id);
      const existingByEmp = {}; existing.forEach(function (r) { existingByEmp[r.employeeId] = r; });
      if (onlyEmpIds) {
        rows.forEach(function (row) {
          const old = existingByEmp[row.employee.id];
          if (old) { const idx = s.payrollRecords.indexOf(old); s.payrollRecords[idx] = buildRecord(co, run.id, row, old.id); }
          else s.payrollRecords.push(buildRecord(co, run.id, row, null));
        });
      } else {
        s.payrollRecords = s.payrollRecords.filter(function (r) { return r.runId !== run.id; });
        rows.forEach(function (row) { s.payrollRecords.push(buildRecord(co, run.id, row, null)); });
      }
      refreshRun(run); run.statutoryConfigId = config.id; run.statutoryEffectiveFrom = config.effectiveFrom; run.updatedAt = new Date().toISOString(); run.updatedBy = App.actor().name;
      App.log('Payroll', onlyEmpIds ? 'Reprocessed payroll employees' : 'Reprocessed draft payroll', 'Payroll run', run.id, 'Recomputed ' + (onlyEmpIds ? rows.length : rows.length) + ' employee record(s) in draft payroll for ' + U.monthLabel(month) + '. Net ' + U.formatPaise(run.totals.netPaise) + '.', co.id);
    }
    const res = App.save();
    if (!res.ok) { UI.toast(res.error, 'error', 6000); }
    return { ok: res.ok, run: run };
  }

  function openProcessConfirm(co, month, ids, label) {
    if (!App.guardWrite()) return;
    const s = App.state; const run = E.runForMonth(s, co.id, month);
    const preview = E.previewPayroll(s, co, month).filter(function (r) { return !ids || ids.indexOf(r.employee.id) !== -1; });
    if (!preview.length) { UI.toast(ids ? 'Select at least one employee to process.' : 'No eligible active employees found for ' + U.monthLabel(month) + '.', 'error'); return; }
    const gross = preview.reduce(function (a, r) { return a + r.result.grossPaise; }, 0), net = preview.reduce(function (a, r) { return a + r.result.netPaise; }, 0);
    const cfg = E.statutoryForMonth(s, month);
    UI.confirm({
      title: label || 'Process payroll?', tone: 'primary', icon: 'payroll', confirmLabel: (run ? 'Update Draft Payroll' : 'Create Draft Payroll'),
      message: '<p><b>' + U.esc(co.name) + '</b> · <b>' + U.esc(U.monthLabel(month)) + '</b></p>' +
        '<p style="margin-top:8px">' + preview.length + ' employee(s) will be processed into a <b>DRAFT</b> payroll run' + (run ? ' (existing draft ' + U.esc(run.id) + ' will be updated)' : '') + '.</p>' +
        '<div class="confirm-stats"><div><b>' + esc(U.formatPaise(gross)) + '</b><span>Gross earnings</span></div><div><b>' + esc(U.formatPaise(net)) + '</b><span>Net payable</span></div></div>' +
        '<p class="muted small" style="margin-top:8px">Statutory config: ' + esc(cfg.id) + ' (effective ' + esc(U.dateLabel(cfg.effectiveFrom)) + ', demo assumptions). Draft runs can still be recomputed before review.</p>',
      onConfirm: function () {
        const res = processAll(co, month, ids);
        if (!res.ok) return;
        App.ui.payroll.tab = 'process'; App.ui.payroll.month = month; App.render();
        UI.toast('Draft payroll ready for ' + U.monthLabel(month) + ' — ' + res.run.employeeCount + ' employee(s), net ' + U.formatPaise(res.run.totals.netPaise) + '. Review the figures before approval.', 'success', 5200);
      }
    });
  }

  function openRecordModal(recordId) {
    const s = App.state; const rec = (s.payrollRecords || []).filter(function (r) { return r.id === recordId; })[0]; if (!rec) return;
    const run = (s.payrollRuns || []).filter(function (r) { return r.id === rec.runId; })[0];
    const att = rec.attendance || {};
    function compRows(items) { return (items || []).length ? items.map(function (c) { return '<div class="comp-line"><span>' + esc(c.name || c.key) + '</span><b>' + esc(U.formatPaise(c.paise || 0)) + '</b></div>'; }).join('') : '<div class="muted small">None</div>'; }
    const body = '<div class="profile-hero"><div class="profile-hero-main">' + UI.avatar(rec.employeeName, '', 'md') + '<div><div class="profile-title"><h3>' + esc(rec.employeeName) + '</h3>' + UI.badge(rec.month, 'slate') + '</div><p><span class="mono">' + esc(rec.empCode) + '</span> · ' + esc(rec.designation || '') + ' · ' + esc(rec.departmentName || '') + ' · Run ' + esc(rec.runId) + '</p></div></div></div>' +
      '<div class="att-strip">' + [['Total Days', att.totalDays], ['Recorded', att.recordedDays], ['Present', att.present], ['Paid Leave', att.paidLeave], ['Absent', att.absent], ['Half Days', att.halfDays], ['Unpaid Leave', att.unpaidLeave], ['LOP Days', att.lopDays], ['Payable Days', att.payableDays], ['OT Hours', att.overtimeHours]].map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1] == null ? '—' : x[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="pay-cols"><div class="panel"><h4>' + Icon('trendingUp', 15) + 'Earnings</h4>' + compRows(rec.earnings) + '<div class="comp-total"><span>Gross Salary</span><b>' + esc(U.formatPaise(rec.grossPaise)) + '</b></div></div>' +
      '<div class="panel"><h4>' + Icon('wallet', 15) + 'Deductions</h4>' + compRows(rec.deductions) + '<div class="comp-total"><span>Total Deductions</span><b>' + esc(U.formatPaise(rec.totalDeductionsPaise)) + '</b></div></div></div>' +
      '<div class="pay-net"><div><small>NET PAY</small><span>' + esc(U.amountInWords(rec.netPaise)) + '</span></div><b>' + esc(U.formatPaise(rec.netPaise)) + '</b></div>' +
      '<div class="mini-stats mini-stats-4" style="margin-top:12px"><div><b>' + esc(U.formatPaise(rec.pfEmployeePaise || 0)) + '</b><span>Employee PF</span></div><div><b>' + esc(U.formatPaise(rec.pfEmployerPaise || 0)) + '</b><span>Employer PF (EPS ' + esc(U.formatPaise(rec.epsPaise || 0)) + ')</span></div><div><b>' + esc(U.formatPaise(rec.esiEmployeePaise || 0)) + '</b><span>Employee ESI</span></div><div><b>' + esc(U.formatPaise(rec.esiEmployerPaise || 0)) + '</b><span>Employer ESI</span></div></div>' +
      '<div class="muted small" style="margin-top:10px">Structure: ' + esc(rec.structureName || '—') + ' · PF wage ' + esc(U.formatPaise(rec.pfWagePaise || 0)) + ' · ESI wage ' + esc(U.formatPaise(rec.esiWagePaise || 0)) + ' · CTC ' + esc(U.formatPaise(rec.ctcPaise || 0)) + ' · Computed ' + esc(U.dateTimeLabel(rec.computedAt)) + '</div>';
    UI.openModal({
      title: 'Payroll Record', subtitle: U.monthLabel(rec.month) + ' · ' + (run ? UI.runLabel[run.status] : ''), size: 'lg', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>' + (run && (run.status === 'APPROVED' || run.status === 'LOCKED') ? '<button type="button" class="btn btn-primary" data-action="payroll-payslip" data-id="' + attr(rec.id) + '">' + Icon('download', 15) + 'Download Payslip PDF</button>' : '')
    });
  }

  function previewTable(co, month) {
    const s = App.state; const rows = E.previewPayroll(s, co, month); const cfg = E.statutoryForMonth(s, month);
    const can = canProcess();
    const totals = rows.reduce(function (a, r) { a.gross += r.result.grossPaise; a.ded += r.result.totalDeductionsPaise; a.net += r.result.netPaise; return a; }, { gross: 0, ded: 0, net: 0 });
    let h = '<div class="card"><div class="card-head"><div><h3>Live Payroll Preview — ' + esc(U.monthLabel(month)) + '</h3><p>Calculated from each employee’s salary structure and recorded attendance. Nothing is saved until you process payroll.</p></div>' +
      '<span class="chip">' + Icon('shield', 13) + 'Statutory config ' + esc(cfg.id) + ' · eff. ' + esc(U.dateLabel(cfg.effectiveFrom)) + '</span></div><div class="card-body">';
    h += '<div class="pay-summary"><div><span>Eligible Employees</span><b>' + rows.length + '</b></div><div><span>Projected Gross</span><b>' + esc(U.formatPaise(totals.gross)) + '</b></div><div><span>Projected Deductions</span><b>' + esc(U.formatPaise(totals.ded)) + '</b></div><div class="pay-summary-net"><span>Projected Net Pay</span><b>' + esc(U.formatPaise(totals.net)) + '</b></div></div>';
    if (!rows.length) { h += UI.empty('payroll', 'No eligible employees', 'Active and probation employees with a salary structure appear here. Add employees or check employment statuses.'); return h + '</div></div>'; }
    if (can) h += '<div class="bulk-bar"><label class="check"><input type="checkbox" id="pay-select-all" data-change="pay-select-all"> Select all</label><span class="bulk-spacer"></span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="payroll-process-selected">' + Icon('checkCircle', 15) + 'Process Selected</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="payroll-process-all">' + Icon('payroll', 15) + 'Process All Employees</button></div>';
    h += '<div class="table-wrap"><table class="table responsive ' + (can ? 'pay-table' : 'pay-table-ro') + '"><thead><tr>' + (can ? '<th style="width:36px"></th>' : '') + '<th>Employee</th><th>Attendance</th><th>Basic</th><th>Gross</th><th title="PF, ESI and Professional Tax">PF / ESI / PT</th><th>Deductions</th><th>Net Pay</th>' + (can ? '<th style="text-align:right">Action</th>' : '') + '</tr></thead><tbody>';
    rows.forEach(function (row) {
      const e = row.employee, r = row.result, a = r.attendance;
      h += '<tr><td data-label="Select">' + (can ? '<div class="cell"><input type="checkbox" name="pay-pick" value="' + attr(e.id) + '" aria-label="Select ' + attr(e.name) + '"></div>' : '') + '</td>' +
        '<td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(e.name, e.photo, 'sm') + '<div><div class="entity-name">' + esc(e.name) + ' ' + UI.demoBadge(e.isDemo) + '</div><div class="entity-sub"><span class="mono">' + esc(e.empCode) + '</span> · ' + esc(e.designation || '') + '</div></div></div></div></td>' +
        '<td data-label="Attendance"><div class="cell"><b>' + a.payableDays + '</b> / ' + a.totalDays + ' payable<div class="sub">LOP ' + a.lopDays + ' d · OT ' + a.overtimeHours + ' h</div></div></td>' +
        '<td data-label="Basic"><div class="cell">' + esc(U.formatPaise(r.basicPaise)) + '</div></td>' +
        '<td data-label="Gross Earnings"><div class="cell"><b>' + esc(U.formatPaise(r.grossPaise)) + '</b></div></td>' +
        '<td data-label="PF + ESI + PT"><div class="cell"><div class="sub" style="margin-top:0">PF ' + esc(U.formatPaise(r.pfEmployeePaise)) + '</div><div class="sub">ESI ' + esc(U.formatPaise(r.esiEmployeePaise)) + ' · PT ' + esc(U.formatPaise(r.ptPaise)) + '</div></div></td>' +
        '<td data-label="Total Deductions"><div class="cell">' + esc(U.formatPaise(r.totalDeductionsPaise)) + '</div></td>' +
        '<td data-label="Net Pay"><div class="cell"><b class="net-text">' + esc(U.formatPaise(r.netPaise)) + '</b></div></td>' +
        (can ? '<td data-label="Action"><div class="cell cell-actions"><div class="table-actions"><button type="button" class="btn btn-xs btn-soft" data-action="payroll-process-one" data-emp="' + attr(e.id) + '">' + Icon('check', 13) + 'Process</button></div></div></td>' : '') + '</tr>';
    });
    h += '</tbody></table></div><div class="muted small" style="margin-top:10px">Formulas: Gross = total earnings (Basic + HRA + allowances + incentives/bonus + overtime). Net = Gross − total employee deductions. PF is computed on Basic capped at the statutory wage ceiling; ESI applies when gross is within the eligibility limit and is rounded up to the next rupee (demo convention). LOP reduces regular earnings, excluding incentives, bonus and overtime.</div></div></div>';
    return h;
  }

  function runPanel(co, month, run) {
    const s = App.state; const recs = E.recordsForRun(s, run.id); const t = E.totalsForRecords(recs);
    const status = run.status; const can = canProcess();
    const editable = status === 'DRAFT';
    let h = '<div class="card run-card"><div class="card-head"><div><div class="run-title"><h3>Payroll Run ' + esc(run.id) + '</h3>' + UI.runBadge(status) + UI.demoBadge(run.isDemo) + '</div><p>' + esc(U.monthLabel(run.month)) + ' · Created by ' + esc(run.createdBy || '—') + ' on ' + esc(U.dateTimeLabel(run.createdAt)) + ' · Statutory config ' + esc(run.statutoryConfigId || '—') + (run.statutoryEffectiveFrom ? ' (effective ' + esc(U.dateLabel(run.statutoryEffectiveFrom)) + ')' : '') + '</p></div>' +
      '<div class="run-actions">' +
      (status === 'DRAFT' && can ? '<button type="button" class="btn btn-secondary btn-sm" data-action="payroll-reprocess-all">' + Icon('refresh', 15) + 'Recompute All</button><button type="button" class="btn btn-primary btn-sm" data-action="payroll-review">' + Icon('eye', 15) + 'Mark as Reviewed</button><button type="button" class="btn btn-danger-soft btn-sm" data-action="payroll-delete-draft">' + Icon('trash', 15) + 'Delete Draft</button>' : '') +
      (status === 'REVIEWED' && can ? '<button type="button" class="btn btn-primary btn-sm" data-action="payroll-approve">' + Icon('checkCircle', 15) + 'Approve Payroll</button>' : '') +
      (status === 'APPROVED' && can ? '<button type="button" class="btn btn-primary btn-sm" data-action="payroll-lock">' + Icon('lock', 15) + 'Lock Payroll</button>' : '') +
      ((status === 'APPROVED' || status === 'LOCKED') ? '<button type="button" class="btn btn-secondary btn-sm" data-action="payroll-bulk-payslips">' + Icon('download', 15) + 'Bulk Payslip PDF</button>' : '') +
      '</div></div><div class="card-body">';
    h += '<div class="pay-summary"><div><span>Employees</span><b>' + recs.length + '</b></div><div><span>Gross Earnings</span><b>' + esc(U.formatPaise(t.grossPaise)) + '</b></div><div><span>Employee Deductions</span><b>' + esc(U.formatPaise(t.deductionsPaise)) + '</b></div><div class="pay-summary-net"><span>Net Pay</span><b>' + esc(U.formatPaise(t.netPaise)) + '</b></div></div>' +
      '<div class="trail">' + [['Draft created', run.createdAt, run.createdBy], ['Reviewed', run.reviewedAt, run.reviewedBy], ['Approved', run.approvedAt, run.approvedBy], ['Locked', run.lockedAt, run.lockedBy]].map(function (x, i) {
        const done = !!x[1] || (i === 0);
        return '<div class="trail-step' + (done ? ' done' : '') + '"><span class="trail-dot">' + (done ? Icon('check', 12) : '') + '</span><div><b>' + esc(x[0]) + '</b><small>' + esc(x[1] ? U.dateTimeLabel(x[1]) + (x[2] ? ' · ' + x[2] : '') : 'Pending') + '</small></div></div>';
      }).join('') + '</div>';
    if (status === 'DRAFT') h += UI.banner('info', 'info', '<b>Draft run.</b> ' + (can ? 'Recompute all or individual employees, then mark as Reviewed. Figures are locked for editing after approval.' : 'This draft is read-only for your role. A Payroll Admin or Company Admin must review and approve it.'));
    if (status === 'REVIEWED') h += UI.banner('warn', 'eye', '<b>Reviewed — awaiting approval.</b> ' + (can ? 'Approve to generate payslips, or ask an admin to approve.' : 'A Payroll Admin or Company Admin must approve this run.'));
    if (status === 'APPROVED') h += UI.banner('success', 'checkCircle', '<b>Approved.</b> Payslips are now available. ' + (can ? 'Lock the payroll to finalise it; approved figures cannot be edited.' : 'Locked by an authorized admin when finalised.'));
    if (status === 'LOCKED') h += UI.banner('success', 'lock', '<b>Locked &amp; final.</b> This payroll run is immutable. Recomputing, editing or deleting is disabled; payslips remain available. Create a new statutory version or correct future months instead of altering locked history.');
    h += '<div class="table-wrap" style="margin-top:14px"><table class="table responsive pay-records-table"><thead><tr><th>Employee</th><th>Payable Days</th><th>Gross</th><th>PF (Emp.)</th><th>ESI (Emp.)</th><th>PT</th><th>Deductions</th><th>Net Pay</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
    recs.forEach(function (r) {
      h += '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(r.employeeName, '', 'sm') + '<div><div class="entity-name">' + esc(r.employeeName) + '</div><div class="entity-sub"><span class="mono">' + esc(r.empCode) + '</span> · ' + esc(r.departmentName || '—') + '</div></div></div></div></td>' +
        '<td data-label="Payable Days"><div class="cell">' + ((r.attendance || {}).payableDays == null ? '—' : r.attendance.payableDays) + ' / ' + ((r.attendance || {}).totalDays || '—') + '<div class="sub">LOP ' + ((r.attendance || {}).lopDays || 0) + ' d</div></div></td>' +
        '<td data-label="Gross"><div class="cell">' + esc(U.formatPaise(r.grossPaise)) + '</div></td>' +
        '<td data-label="PF"><div class="cell">' + esc(U.formatPaise(r.pfEmployeePaise || 0)) + '</div></td>' +
        '<td data-label="ESI"><div class="cell">' + esc(U.formatPaise(r.esiEmployeePaise || 0)) + '</div></td>' +
        '<td data-label="PT"><div class="cell">' + esc(U.formatPaise(r.ptPaise || 0)) + '</div></td>' +
        '<td data-label="Total Deductions"><div class="cell">' + esc(U.formatPaise(r.totalDeductionsPaise || 0)) + '</div></td>' +
        '<td data-label="Net Pay"><div class="cell"><b class="net-text">' + esc(U.formatPaise(r.netPaise || 0)) + '</b></div></td>' +
        '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' +
        '<button type="button" class="icon-btn" title="View payroll record" aria-label="View record for ' + attr(r.employeeName) + '" data-action="payroll-record" data-id="' + attr(r.id) + '">' + Icon('eye', 16) + '</button>' +
        (editable && can ? '<button type="button" class="btn btn-xs btn-soft" data-action="payroll-reprocess-one" data-emp="' + attr(r.employeeId) + '">' + Icon('refresh', 13) + 'Recompute</button>' : '') +
        ((status === 'APPROVED' || status === 'LOCKED') ? '<button type="button" class="icon-btn" title="Download payslip PDF" aria-label="Download payslip for ' + attr(r.employeeName) + '" data-action="payroll-payslip" data-id="' + attr(r.id) + '">' + Icon('download', 16) + '</button>' : '') +
        '</div></div></td></tr>';
    });
    h += '</tbody></table></div><div class="muted small" style="margin-top:10px">Employer contributions (not deducted from employee salary): PF ' + esc(U.formatPaise(t.employerPfPaise)) + ' · ESI ' + esc(U.formatPaise(t.employerEsiPaise)) + ' · Total CTC ' + esc(U.formatPaise(t.ctcPaise)) + '. Payroll figures are immutable snapshots — later edits to employee salary or statutory rates never alter processed records.</div></div></div>';
    return h;
  }

  function historyTab(co) {
    const s = App.state; const f = App.ui.payroll;
    const all = (s.payrollRuns || []).filter(function (r) { return r.companyId === co.id; });
    const list = all.filter(function (r) { if (f.historyMonth && r.month !== f.historyMonth) return false; if (f.historyStatus && r.status !== f.historyStatus) return false; return true; }).sort(function (a, b) { return String(b.month + b.createdAt).localeCompare(String(a.month + a.createdAt)); });
    let h = '<div class="card"><div class="card-head"><div><h3>Payroll History</h3><p>Every processed run for ' + esc(co.name) + ', including drafts, approved and locked payroll.</p></div></div><div class="card-body">' +
      '<div class="toolbar" style="margin-bottom:14px"><input class="input toolbar-select" type="month" data-change="payroll-history-month" value="' + attr(f.historyMonth || '') + '" aria-label="Filter history by month">' +
      '<select class="select toolbar-select" data-change="payroll-history-status" aria-label="Filter history by status"><option value="">All statuses</option>' + ['DRAFT', 'REVIEWED', 'APPROVED', 'LOCKED'].map(function (st) { return '<option value="' + st + '"' + (f.historyStatus === st ? ' selected' : '') + '>' + UI.runLabel[st] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="payroll-history-clear">Clear filters</button><span class="bulk-spacer"></span><span class="toolbar-count">' + list.length + ' of ' + all.length + ' runs</span></div>';
    if (!list.length) {
      h += all.length ? UI.empty('search', 'No payroll runs match these filters', 'Clear the month or status filter to see all runs.') : UI.empty('payroll', 'No payroll processed yet', 'Go to Process Payroll to preview and create this month’s payroll. Once approved or locked, payslips become available.', '<button type="button" class="btn btn-primary" data-action="payroll-goto-process">' + Icon('payroll', 16) + 'Process Payroll</button>');
    } else {
      h += '<div class="table-wrap"><table class="table responsive runs-table"><thead><tr><th>Payroll Month</th><th>Run ID</th><th>Status</th><th>Employees</th><th>Gross</th><th>Deductions</th><th>Net Pay</th><th>Created</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
      list.forEach(function (r) {
        const t = r.totals || {};
        h += '<tr><td data-label="Month"><div class="cell"><b>' + esc(U.monthLabel(r.month)) + '</b> ' + UI.demoBadge(r.isDemo) + '</div></td>' +
          '<td data-label="Run ID"><div class="cell"><span class="mono">' + esc(r.id) + '</span></div></td>' +
          '<td data-label="Status"><div class="cell">' + UI.runBadge(r.status) + '</div></td>' +
          '<td data-label="Employees"><div class="cell">' + (r.employeeCount || 0) + '</div></td>' +
          '<td data-label="Gross"><div class="cell">' + esc(U.formatPaise(t.grossPaise || 0)) + '</div></td>' +
          '<td data-label="Deductions"><div class="cell">' + esc(U.formatPaise(t.deductionsPaise || 0)) + '</div></td>' +
          '<td data-label="Net Pay"><div class="cell"><b>' + esc(U.formatPaise(t.netPaise || 0)) + '</b></div></td>' +
          '<td data-label="Created"><div class="cell"><div class="sub" style="margin-top:0">' + esc(U.dateLabel((r.createdAt || '').slice(0, 10))) + '</div><div class="sub">' + esc(r.createdBy || '—') + '</div></div></td>' +
          '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions"><button type="button" class="btn btn-xs btn-soft" data-action="payroll-open-run" data-month="' + attr(r.month) + '">' + Icon('eye', 13) + 'Open</button>' +
          ((r.status === 'APPROVED' || r.status === 'LOCKED') ? '<button type="button" class="icon-btn" title="Open payslips" aria-label="Open payslips" data-action="payslip-open-run" data-run="' + attr(r.id) + '">' + Icon('payslip', 16) + '</button>' : '') + '</div></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div></div>';
    return h;
  }

  function render() {
    const co = App.company();
    if (!co) return App.noCompanyState('Payroll Processing', 'Select or register a company workspace to process payroll.');
    const f = App.ui.payroll; const s = App.state;
    if (!f.month) f.month = U.monthKey(new Date());
    if (f.tab !== 'history') f.tab = 'process';
    let h = '<div class="page"><div class="page-head"><div><h2>Payroll Processing</h2><p>Preview, process, review, approve and lock monthly payroll for ' + esc(co.name) + ' ' + UI.demoBadge(co.isDemo) + '</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="payroll-goto-history">' + Icon('activity', 16) + 'Payroll History</button></div></div>';
    if (App.companySuspended()) h += '<div style="margin-bottom:14px">' + UI.banner('danger', 'lock', '<b>Workspace suspended (read-only).</b> Payroll cannot be processed, reviewed, approved or locked until the platform admin reactivates this company.') + '</div>';
    else if (f.tab === 'process') h += '<div style="margin-bottom:14px">' + UI.banner('warn', 'info', '<b>Demo statutory assumptions.</b> PF, EPS, ESI and Professional Tax use effective-dated preview defaults, not verified legal rules. Review the PF &amp; ESI page and consult a professional before production payroll.') + '</div>';
    if (f.tab === 'history') { h += '<div id="payroll-history-anchor">' + historyTab(co) + '</div></div>'; return h; }
    h += '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="payroll-month">Payroll month</label><input class="input" type="month" id="payroll-month" data-change="payroll-month" value="' + attr(f.month) + '"></div>' +
      '<div class="field-inline"><span class="muted small">' + Icon('calendar', 13) + ' Today: ' + esc(U.dateLabel(U.todayISO())) + '</span></div></div>';
    const run = E.runForMonth(s, co.id, f.month);
    h += run ? runPanel(co, f.month, run) : previewTable(co, f.month);
    h += '</div>';
    return h;
  }

  function click(action, el) {
    const co = App.company(); if (!co) return true; const f = App.ui.payroll; const s = App.state;
    const run = E.runForMonth(s, co.id, f.month);
    if (action === 'payroll-goto-history') { f.tab = 'history'; App.render(); return true; }
    if (action === 'payroll-goto-process') { f.tab = 'process'; App.render(); return true; }
    if (action === 'payroll-history-clear') { f.historyMonth = ''; f.historyStatus = ''; App.render(); return true; }
    if (action === 'payroll-open-run') { f.month = el.dataset.month; f.tab = 'process'; App.render(); App.scrollTop(); return true; }
    if (action === 'payroll-process-all') { if (App.guardWrite()) openProcessConfirm(co, f.month, null, 'Process all employees?'); return true; }
    if (action === 'payroll-process-selected') {
      if (!App.guardWrite()) return true;
      const ids = Array.prototype.slice.call(document.querySelectorAll('input[name="pay-pick"]:checked')).map(function (c) { return c.value; });
      if (!ids.length) { UI.toast('Select at least one employee checkbox first.', 'error'); return true; }
      openProcessConfirm(co, f.month, ids, 'Process selected employees?'); return true;
    }
    if (action === 'payroll-process-one') { if (App.guardWrite()) openProcessConfirm(co, f.month, [el.dataset.emp], 'Process employee payroll?'); return true; }
    if (action === 'payroll-record') { openRecordModal(el.dataset.id); return true; }
    if (action === 'payroll-payslip') {
      const rec = (s.payrollRecords || []).filter(function (r) { return r.id === el.dataset.id; })[0]; const rn = rec && (s.payrollRuns || []).filter(function (r) { return r.id === rec.runId; })[0];
      if (!rec || !rn || (rn.status !== 'APPROVED' && rn.status !== 'LOCKED')) { UI.toast('Payslip is available only after payroll approval.', 'error'); return true; }
      Payslip.download(co, rec); return true;
    }
    if (action === 'payroll-reprocess-all') {
      if (!App.guardWrite(true)) return true;
      if (!run || run.status !== 'DRAFT') { UI.toast('Only draft payroll can be recomputed.', 'error'); return true; }
      openProcessConfirm(co, f.month, null, 'Recompute draft payroll?'); return true;
    }
    if (action === 'payroll-reprocess-one') {
      if (!App.guardWrite(true)) return true;
      const emp = (s.employees || []).filter(function (e) { return e.id === el.dataset.emp && e.companyId === co.id; })[0]; if (!emp) return true;
      const preview = E.previewPayroll(s, co, f.month).filter(function (r) { return r.employee.id === emp.id; })[0];
      if (!preview) { UI.toast(emp.name + ' is not eligible for payroll (archived, resigned, terminated or no salary structure). Existing draft record kept unchanged.', 'error', 5500); return true; }
      const existing = E.recordsForRun(s, run.id).filter(function (r) { return r.employeeId === emp.id; })[0];
      if (existing) { const idx = s.payrollRecords.indexOf(existing); s.payrollRecords[idx] = buildRecord(co, run.id, preview, existing.id); }
      else s.payrollRecords.push(buildRecord(co, run.id, preview, null));
      refreshRun(run);
      App.log('Payroll', 'Recomputed employee payroll', 'Payroll run', run.id, 'Recomputed draft payroll for ' + emp.name + ' (' + emp.empCode + ') · ' + U.monthLabel(f.month) + '.', co.id);
      if (!App.save().ok) return true; App.render(); UI.toast(emp.name + ' recomputed in the draft payroll.', 'success'); return true;
    }
    if (action === 'payroll-delete-draft') {
      if (!App.guardWrite(true) || !run || run.status !== 'DRAFT') return true;
      UI.confirm({
        title: 'Delete draft payroll?', tone: 'danger', icon: 'trash', confirmLabel: 'Delete draft', requireText: 'DELETE', requireTextLabel: 'Type DELETE to confirm',
        message: '<p>Delete draft run <b>' + esc(run.id) + '</b> for <b>' + esc(U.monthLabel(f.month)) + '</b> and its ' + run.employeeCount + ' computed record(s)? The live preview will be shown again and you can reprocess later.</p>',
        onConfirm: function () {
          s.payrollRuns = s.payrollRuns.filter(function (r) { return r.id !== run.id; });
          s.payrollRecords = s.payrollRecords.filter(function (r) { return r.runId !== run.id; });
          App.log('Payroll', 'Deleted draft payroll', 'Payroll run', run.id, 'Deleted draft payroll for ' + U.monthLabel(f.month) + '.', co.id);
          if (!App.save().ok) return; App.render(); UI.toast('Draft payroll deleted.', 'success');
        }
      }); return true;
    }
    if (action === 'payroll-review') {
      if (!App.guardWrite(true) || !run || run.status !== 'DRAFT') return true;
      if (!run.employeeCount) { UI.toast('Cannot review an empty payroll run.', 'error'); return true; }
      UI.confirm({
        title: 'Mark payroll as Reviewed?', tone: 'primary', icon: 'eye', confirmLabel: 'Mark as Reviewed',
        message: '<p>Run <b>' + esc(run.id) + '</b> for <b>' + esc(U.monthLabel(f.month)) + '</b> has ' + run.employeeCount + ' employee(s): Gross ' + esc(U.formatPaise(run.totals.grossPaise)) + ', Deductions ' + esc(U.formatPaise(run.totals.deductionsPaise)) + ', Net ' + esc(U.formatPaise(run.totals.netPaise)) + '.</p><p style="margin-top:8px">After review the draft is no longer editable. A Payroll Admin or Company Admin can then approve it.</p>',
        onConfirm: function () {
          run.status = 'REVIEWED'; run.reviewedAt = new Date().toISOString(); run.reviewedBy = App.actor().name;
          App.log('Payroll', 'Reviewed payroll', 'Payroll run', run.id, 'Reviewed ' + U.monthLabel(f.month) + ' payroll: ' + run.employeeCount + ' employees, net ' + U.formatPaise(run.totals.netPaise) + '.', co.id);
          if (!App.save().ok) return; App.render(); UI.toast('Payroll marked as Reviewed and awaiting approval.', 'success');
        }
      }); return true;
    }
    if (action === 'payroll-approve') {
      if (!App.guardWrite(true) || !run || run.status !== 'REVIEWED') return true;
      UI.confirm({
        title: 'Approve payroll for ' + U.monthLabel(f.month) + '?', tone: 'primary', icon: 'checkCircle', confirmLabel: 'Approve Payroll',
        message: '<p>Approving run <b>' + esc(run.id) + '</b> finalises employee salaries and <b>generates payslips</b> for ' + run.employeeCount + ' employee(s).</p>' +
          '<div class="confirm-stats"><div><b>' + esc(U.formatPaise(run.totals.grossPaise)) + '</b><span>Gross</span></div><div><b>' + esc(U.formatPaise(run.totals.netPaise)) + '</b><span>Net payable</span></div></div>' +
          '<p style="margin-top:8px">Approved records cannot be edited. The run can still be locked for finalisation.</p>',
        onConfirm: function () {
          run.status = 'APPROVED'; run.approvedAt = new Date().toISOString(); run.approvedBy = App.actor().name; run.payslipGenerated = true;
          App.log('Payroll', 'Approved payroll', 'Payroll run', run.id, 'Approved ' + U.monthLabel(f.month) + ' payroll for ' + co.name + ': ' + run.employeeCount + ' employees, net ' + U.formatPaise(run.totals.netPaise) + '. Payslips generated.', co.id);
          if (!App.save().ok) return; App.render(); UI.toast('Payroll approved. Payslips are now available for download.', 'success', 4800);
        }
      }); return true;
    }
    if (action === 'payroll-lock') {
      if (!App.guardWrite(true) || !run || run.status !== 'APPROVED') return true;
      UI.confirm({
        title: 'Lock payroll for ' + U.monthLabel(f.month) + '?', tone: 'danger', icon: 'lock', confirmLabel: 'Lock Payroll', requireText: 'LOCK', requireTextLabel: 'Type LOCK to permanently finalise this payroll run',
        message: '<p>Locking run <b>' + esc(run.id) + '</b> makes the approved payroll <b>permanent and immutable</b>. No further recomputation, deletion or edits are possible, and payslips remain available.</p><p style="margin-top:8px">Verify all ' + run.employeeCount + ' records are correct before locking.</p>',
        onConfirm: function () {
          run.status = 'LOCKED'; run.lockedAt = new Date().toISOString(); run.lockedBy = App.actor().name; run.payslipGenerated = true;
          App.log('Payroll', 'Locked payroll', 'Payroll run', run.id, 'Locked ' + U.monthLabel(f.month) + ' payroll for ' + co.name + ': ' + run.employeeCount + ' employees, net ' + U.formatPaise(run.totals.netPaise) + '.', co.id);
          if (!App.save().ok) return; App.render(); UI.toast('Payroll locked and finalised. Records are now immutable.', 'success', 4500);
        }
      }); return true;
    }
    if (action === 'payroll-bulk-payslips') {
      if (!run || (run.status !== 'APPROVED' && run.status !== 'LOCKED')) { UI.toast('Approve the payroll before generating payslips.', 'error'); return true; }
      Payslip.downloadBulk(co, E.recordsForRun(s, run.id), f.month); return true;
    }
    return false;
  }

  function change(name, el) {
    const f = App.ui.payroll;
    if (name === 'payroll-month') { f.month = el.value || U.monthKey(new Date()); f.tab = 'process'; App.render(); return true; }
    if (name === 'payroll-history-month') { f.historyMonth = el.value; f.tab = 'history'; App.render(); return true; }
    if (name === 'payroll-history-status') { f.historyStatus = el.value; f.tab = 'history'; App.render(); return true; }
    if (name === 'pay-select-all') { Array.prototype.forEach.call(document.querySelectorAll('input[name="pay-pick"]'), function (c) { c.checked = el.checked; }); return true; }
    return false;
  }

  global.PayrollView = { render: render, click: click, change: change, buildRecord: buildRecord, refreshRun: refreshRun };
})(window);
