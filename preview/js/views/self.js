/* NexaHR Preview — Employee self-service: profile, attendance summary, leave balances/requests and payslips */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const TYPE_TONE = { CASUAL: 'blue', SICK: 'violet', EARNED: 'teal', UNPAID: 'amber' };
  const ENTITLEMENT = { CASUAL: 12, SICK: 12, EARNED: 15 };

  function deptName(co, id) { const d = (App.state.departments || []).filter(function (x) { return x.companyId === co.id && x.id === id; })[0]; return d ? d.name : '—'; }
  function activeEmps(co) {
    return (App.state.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; })
      .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
  }
  function selectedEmp(co, emps) {
    const f = App.ui.self;
    if (App.ui.role === 'EMPLOYEE') {
      /* An employee is bound to their own record; the selector is not an identity switch. */
      const own = emps.filter(function (e) { return e.id === f.empId; })[0];
      f.empId = own ? own.id : (emps[0] ? emps[0].id : null);
      return own || emps[0] || null;
    }
    const id = f.empId || App.ui.selfEmpId;
    let emp = emps.filter(function (e) { return e.id === id; })[0];
    if (!emp) { emp = emps[0] || null; f.empId = emp ? emp.id : null; }
    return emp;
  }
  function year() { return String(new Date().getFullYear()); }
  function leaveRows(co, emp) {
    return (App.state.leaves || []).filter(function (l) { return l.companyId === co.id && l.employeeId === emp.id; })
      .sort(function (a, b) { return String(b.appliedAt || '').localeCompare(String(a.appliedAt || '')); });
  }
  function payslipRows(co, emp) {
    const s = App.state; const runs = {};
    (s.payrollRuns || []).forEach(function (r) { if (r.companyId === co.id && (r.status === 'APPROVED' || r.status === 'LOCKED')) runs[r.id] = r; });
    return (s.payrollRecords || []).filter(function (r) { return r.companyId === co.id && r.employeeId === emp.id && runs[r.runId]; })
      .map(function (r) { return { rec: r, run: runs[r.runId] }; })
      .sort(function (a, b) { return String(b.rec.month).localeCompare(String(a.rec.month)); });
  }

  function render() {
    const s = App.state, co = App.company(), f = App.ui.self;
    if (!co) return App.noCompanyState('Self Service', 'Select or register a company workspace to view your employee self-service portal.');
    const emps = activeEmps(co);
    if (!emps.length) {
      return '<div class="page"><div class="page-head"><div><h2>Self Service</h2><p>Your profile, attendance, leave and payslips in one place.</p></div></div>' +
        '<div class="card">' + UI.empty('circleUser', 'No employee record found', 'Your self-service portal needs an active employee record in ' + U.esc(co.name) + '. Ask your HR or Company Admin to add you as an employee.', '<button type="button" class="btn btn-primary" data-action="nav" data-page="employees">' + Icon('users', 16) + 'Go to Employees</button>') + '</div></div>';
    }
    const emp = selectedEmp(co, emps);
    const selfRole = App.ui.role === 'EMPLOYEE';
    const month = f.month || U.monthKey(new Date());
    const curMonth = U.monthKey(new Date());
    const attRecs = (s.attendance || []).filter(function (a) { return a.companyId === co.id && a.employeeId === emp.id && a.date.slice(0, 7) === month; });
    const att = E.attendanceSummary(attRecs, month);
    const leaves = leaveRows(co, emp);
    const yr = year();
    const used = { CASUAL: 0, SICK: 0, EARNED: 0, UNPAID: 0 };
    leaves.forEach(function (l) { if (l.status === 'APPROVED' && String(l.fromDate || '').slice(0, 4) === yr) used[l.type] = (used[l.type] || 0) + (l.days || 0); });
    const pendingCount = leaves.filter(function (l) { return l.status === 'PENDING'; }).length;
    const payslips = payslipRows(co, emp);
    const latestSlip = payslips[0] || null;
    const canApply = !App.companySuspended();
    const struct = E.structureForEmployee(s, co, emp);

    let h = '<div class="page"><div class="page-head"><div><h2>Self Service</h2><p>Welcome' + (emp ? ', ' + esc(emp.name.split(' ')[0]) : '') + '. View your profile, attendance, leave and payslips for ' + esc(co.name) + ' ' + UI.demoBadge(co.isDemo) + '</p></div>' +
      '<div class="page-actions">' +
      (canApply ? '<button type="button" class="btn btn-primary" data-action="self-apply-leave">' + Icon('plus', 16) + 'Apply for Leave</button>' : '') +
      '</div></div>';
    if (App.companySuspended()) h += UI.banner('danger', 'lock', '<b>Workspace suspended (read-only).</b> You can still view your records, but new leave requests are disabled until the company is reactivated.');
    if (selfRole) h += UI.banner('info', 'user', '<b>Employee self-service preview.</b> You are viewing only your own records. Leave approval and payroll are handled by HR, Managers and Payroll Admins.');
    h += '<div class="toolbar toolbar-wrap">' +
      (selfRole
        ? '<div class="field-inline"><label>Signed in as</label><span class="chip">' + Icon('circleUser', 13) + ' ' + esc(emp.name) + ' · ' + esc(emp.empCode) + '</span></div>'
        : '<div class="field-inline"><label for="self-emp">Preview employee</label><select class="select" id="self-emp" data-change="self-emp">' +
          emps.map(function (e) { return '<option value="' + attr(e.id) + '"' + (e.id === emp.id ? ' selected' : '') + '>' + esc(e.name) + ' · ' + esc(e.empCode) + '</option>'; }).join('') + '</select></div>') +
      '<div class="field-inline"><label for="self-month">Attendance month</label><input class="input" type="month" id="self-month" data-change="self-month" value="' + attr(month) + '"></div>' +
      '<span class="chip">' + Icon('shield', 13) + 'Self-service preview' + (selfRole ? ' · own record' : '') + '</span></div>';

    /* Profile hero */
    h += '<div class="profile-hero"><div class="profile-hero-main">' + UI.avatar(emp.name, emp.photo, 'lg') +
      '<div><div class="profile-title"><h3>' + esc(emp.name) + '</h3>' + UI.empBadge(emp.status) + UI.demoBadge(emp.isDemo) + '</div>' +
      '<p><span class="mono">' + esc(emp.empCode) + '</span> · ' + esc(emp.designation || '—') + ' · ' + esc(deptName(co, emp.departmentId)) + ' · Joined ' + esc(U.dateLabel(emp.joiningDate)) + '</p></div></div>' +
      '<div class="profile-hero-actions"><span class="chip">' + Icon('structure', 13) + esc(struct ? struct.name : 'No salary structure') + '</span></div></div>';

    /* KPI strip */
    h += '<div class="kpi-grid kpi-grid-4">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('attendance', 19) + '</span><span class="kpi-sub">' + esc(U.monthLabel(month)) + '</span></div><div class="kpi-value">' + att.payableDays + ' <span class="kpi-of">/ ' + att.totalDays + '</span></div><div class="kpi-label">Payable Days</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('leave', 19) + '</span></div><div class="kpi-value">' + pendingCount + '</div><div class="kpi-label">Pending Leave Requests</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-violet">' + Icon('payslip', 19) + '</span></div><div class="kpi-value">' + payslips.length + '</div><div class="kpi-label">Payslips Available</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-teal">' + Icon('wallet', 19) + '</span></div><div class="kpi-value" style="font-size:22px">' + esc(latestSlip ? U.formatPaise(latestSlip.rec.netPaise) : '—') + '</div><div class="kpi-label">Latest Net Pay' + (latestSlip ? ' · ' + esc(U.monthShortLabel(latestSlip.rec.month)) : '') + '</div></div></div>';

    h += '<div class="self-grid"><div class="stack-lg">';

    /* Attendance summary */
    h += '<div class="card"><div class="card-head"><div><h3>' + Icon('attendance', 17) + 'Attendance Summary — ' + esc(U.monthLabel(month)) + '</h3><p>' + (att.recordedDays ? att.recordedDays + ' day(s) recorded out of ' + att.totalDays : 'No attendance recorded for this month yet') + '</p></div><span class="chip">' + (month === curMonth ? 'Current month' : esc(U.monthShortLabel(month))) + '</span></div><div class="card-body">' +
      '<div class="att-strip">' + [['Present', att.present], ['Absent', att.absent], ['Half Days', att.halfDays], ['Paid Leave', att.paidLeave], ['Unpaid Leave', att.unpaidLeave], ['Weekly Off', att.weeklyOff], ['Holiday', att.holiday], ['LOP Days', att.lopDays], ['Late Arrivals', att.lateCount], ['Overtime', att.overtimeHours + ' h']].map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="self-att-note">' + Icon('info', 13) + ' Payable days = total days − LOP days (absent, unpaid leave and half days). <button type="button" class="link-btn" data-action="nav" data-page="attendance">Open Attendance ' + Icon('arrowRight', 12) + '</button></div>' +
      '</div></div>';

    /* Leave balances + requests */
    h += '<div class="card"><div class="card-head"><div><h3>' + Icon('leave', 17) + 'Leave</h3><p>Your approved leave balances for ' + yr + ' and recent requests</p></div>' +
      (canApply ? '<button type="button" class="btn btn-primary btn-sm" data-action="self-apply-leave">' + Icon('plus', 15) + 'Apply for Leave</button>' : '') + '</div><div class="card-body">' +
      '<div class="leave-bal-grid">' + E.LEAVE_TYPES.map(function (t) {
        const ent = ENTITLEMENT[t]; const u = used[t] || 0;
        if (!ent) return '<div class="leave-bal"><span class="badge badge-' + TYPE_TONE[t] + '">' + esc(UI.leaveTypeLabel[t]) + '</span><b>' + u + ' <small>days taken</small></b><div class="sub">' + (t === 'UNPAID' ? 'No fixed entitlement · treated as LOP in payroll' : '') + '</div></div>';
        const bal = Math.max(0, ent - u); const pct = Math.min(100, Math.round(u / ent * 100));
        return '<div class="leave-bal"><span class="badge badge-' + TYPE_TONE[t] + '">' + esc(UI.leaveTypeLabel[t]) + '</span><b>' + bal + ' <small>of ' + ent + ' left</small></b><div class="progress progress-' + (pct >= 90 ? 'rose' : (pct >= 65 ? 'amber' : 'blue')) + '"><span style="width:' + pct + '%"></span></div><div class="sub">' + u + ' day(s) approved in ' + yr + ' (demo entitlement)</div></div>';
      }).join('') + '</div>';
    h += '<div class="form-section-title" style="margin-top:18px">' + Icon('book', 15) + 'My Leave Requests</div>';
    if (!leaves.length) h += UI.empty('leave', 'No leave requests yet', 'Submitted requests and their approval status will appear here.' + (canApply ? '' : ''));
    else {
      h += '<div class="table-wrap"><table class="table responsive"><thead><tr><th>Leave Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead><tbody>';
      leaves.slice(0, 12).forEach(function (l) {
        h += '<tr><td data-label="Leave Type"><div class="cell"><span class="badge badge-' + (TYPE_TONE[l.type] || 'slate') + '">' + esc(UI.leaveTypeLabel[l.type] || l.type) + '</span></div></td>' +
          '<td data-label="Dates"><div class="cell"><div class="strong">' + esc(U.dateLabel(l.fromDate)) + (l.fromDate !== l.toDate ? ' → ' + esc(U.dateLabel(l.toDate)) : '') + '</div><div class="sub">Applied ' + esc(U.relativeTime(l.appliedAt)) + '</div></div></td>' +
          '<td data-label="Days"><div class="cell"><b>' + esc(l.days) + '</b></div></td>' +
          '<td data-label="Reason"><div class="cell"><div class="sub clamp-2" style="margin-top:0">' + esc(l.reason || '—') + '</div>' + (l.reviewNote ? '<div class="sub">Review note: “' + esc(l.reviewNote) + '”</div>' : '') + '</div></td>' +
          '<td data-label="Status"><div class="cell">' + UI.badge(UI.leaveLabel[l.status] || l.status, UI.leaveTone[l.status] || 'slate') + '</div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div></div>';
    h += '</div><div class="stack-lg">';

    /* Profile details panel */
    const bank = emp.bank || {};
    h += '<div class="panel"><h4>' + Icon('circleUser', 15) + 'My Profile</h4><div class="kv-grid kv-grid-1">' +
      '<div class="kv"><span>Employee ID</span><b class="mono">' + esc(emp.empCode) + '</b></div>' +
      '<div class="kv"><span>Department / Designation</span><b>' + esc(deptName(co, emp.departmentId)) + ' · ' + esc(emp.designation || '—') + '</b></div>' +
      '<div class="kv"><span>Employment Type</span><b>' + esc(emp.employmentType || '—') + '</b></div>' +
      '<div class="kv"><span>Email</span><b>' + esc(emp.email || '—') + '</b></div>' +
      '<div class="kv"><span>Phone</span><b>' + esc(emp.phone || '—') + '</b></div>' +
      '<div class="kv"><span>Date of Birth</span><b>' + esc(U.dateLabel(emp.dob)) + '</b></div>' +
      '<div class="kv"><span>Joining Date</span><b>' + esc(U.dateLabel(emp.joiningDate)) + '</b></div>' +
      '<div class="kv"><span>Bank Account</span><b>' + esc(bank.bankName ? bank.bankName + ' · ' + String(bank.accountNumber || '').replace(/.(?=.{4})/g, '•') : 'Not provided') + '</b></div>' +
      '<div class="kv"><span>UAN / ESI Number</span><b class="mono">' + esc(emp.uan || '—') + ' / ' + esc(emp.esiNumber || '—') + '</b></div>' +
      '</div><div class="muted small" style="margin-top:10px">Need a correction? Contact your HR Admin or Company Admin. In this preview, employee edits are disabled here to reflect self-service read-only access.</div></div>';

    /* Payslips panel */
    h += '<div class="panel"><h4>' + Icon('payslip', 15) + 'My Payslips</h4>';
    if (!payslips.length) {
      h += '<div class="muted small">No payslips yet. Payslips appear here automatically after payroll is approved for a month.</div>';
    } else {
      h += '<div class="payslip-row">';
      payslips.slice(0, 10).forEach(function (x) {
        const r = x.rec;
        h += '<div class="payslip-item"><div class="payslip-item-main"><b>' + esc(U.monthLabel(r.month)) + '</b><span>' + esc(U.formatPaise(r.netPaise)) + ' net</span><small>Gross ' + esc(U.formatPaise(r.grossPaise)) + ' · Deductions ' + esc(U.formatPaise(r.totalDeductionsPaise)) + ' · ' + esc(UI.runLabel[x.run.status] || '') + '</small></div>' +
          '<div class="table-actions">' +
          '<button type="button" class="icon-btn" title="Preview payslip" aria-label="Preview payslip for ' + attr(r.month) + '" data-action="self-view-payslip" data-id="' + attr(r.id) + '">' + Icon('eye', 16) + '</button>' +
          '<button type="button" class="icon-btn" title="Download PDF payslip" aria-label="Download PDF payslip for ' + attr(r.month) + '" data-action="self-download-payslip" data-id="' + attr(r.id) + '">' + Icon('download', 16) + '</button>' +
          '<button type="button" class="icon-btn" title="Print payslip" aria-label="Print payslip for ' + attr(r.month) + '" data-action="self-print-payslip" data-id="' + attr(r.id) + '">' + Icon('printer', 16) + '</button>' +
          '</div></div>';
      });
      h += '</div>';
    }
    h += '<div class="muted small" style="margin-top:10px">' + Icon('lock', 12) + ' Payslip figures are locked snapshots from the approved payroll run.</div></div>';

    h += '</div></div></div>';
    return h;
  }

  function recFor(co, id) {
    const rec = (App.state.payrollRecords || []).filter(function (r) { return r.id === id && r.companyId === co.id; })[0] || null;
    if (!rec) return null;
    const run = (App.state.payrollRuns || []).filter(function (r) { return r.id === rec.runId; })[0];
    if (!run || (run.status !== 'APPROVED' && run.status !== 'LOCKED')) return null;
    return rec;
  }
  function openSlip(id) {
    const co = App.company(); if (!co) return; const rec = recFor(co, id);
    if (!rec) { UI.toast('Payslip is unavailable or payroll is not approved.', 'error'); return; }
    if (global.PayslipsView && PayslipsView.openPreview) { PayslipsView.openPreview(rec.id); return; }
    UI.toast('Payslip preview is not available.', 'error');
  }

  function click(action, el) {
    const co = App.company(); if (!co) return true;
    if (action === 'self-apply-leave') {
      const emps = activeEmps(co); const emp = selectedEmp(co, emps);
      if (!emp) { UI.toast('No active employee record found for self-service.', 'error'); return true; }
      if (!App.guardWrite()) return true;
      LeaveView.openApply(emp.id); return true;
    }
    if (action === 'self-view-payslip') { openSlip(el.dataset.id); return true; }
    if (action === 'self-download-payslip') { const rec = recFor(co, el.dataset.id); if (rec) Payslip.download(co, rec); return true; }
    if (action === 'self-print-payslip') { const rec = recFor(co, el.dataset.id); if (rec) Payslip.printOne(co, rec); return true; }
    return false;
  }
  function change(name, el) {
    if (name === 'self-emp') {
      if (App.ui.role === 'EMPLOYEE') { UI.toast('Employees can only view their own record.', 'error'); App.render(); return true; }
      App.ui.self.empId = el.value; App.ui.selfEmpId = el.value; App.render(); return true;
    }
    if (name === 'self-month') { App.ui.self.month = el.value || U.monthKey(new Date()); App.render(); return true; }
    return false;
  }

  global.SelfView = { render: render, click: click, change: change };
})(window);
