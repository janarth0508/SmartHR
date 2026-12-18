/* NexaHR Preview — Leave management: apply, approve/reject with attendance sync, balances, filters */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const TYPE_TONE = { CASUAL: 'blue', SICK: 'violet', EARNED: 'teal', UNPAID: 'amber' };

  function activeEmps(co) {
    return (App.state.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; }).sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
  }
  function empOf(id) { return (App.state.employees || []).filter(function (e) { return e.id === id; })[0] || null; }
  function deptName(co, id) { const d = (App.state.departments || []).filter(function (x) { return x.companyId === co.id && x.id === id; })[0]; return d ? d.name : '—'; }

  function openApply(empId) {
    const co = App.company(); if (!co) return;
    const s = App.state; const emps = activeEmps(co); if (!emps.length) { UI.toast('Add employees before applying for leave.', 'error'); return; }
    const lockedEmp = empId ? emps.filter(function (e) { return e.id === empId; })[0] : null;
    const selfMode = App.ui.role === 'EMPLOYEE';
    if (selfMode && !lockedEmp) { UI.toast('No employee record is linked to this preview account.', 'error'); return; }
    const body = '<form id="leave-form" data-form="leave-apply" novalidate autocomplete="off">' +
      '<div class="form-grid">' +
      '<div class="field span-2"><label for="lf-emp">Employee <em>*</em></label>' + ((lockedEmp || selfMode) ? '<div class="static-pill">' + Icon('user', 15) + esc((lockedEmp || {}).name || '—') + ' (' + esc((lockedEmp || {}).empCode || '') + ')</div><input type="hidden" name="employeeId" value="' + attr((lockedEmp || {}).id || '') + '">' : '<select class="select" id="lf-emp" name="employeeId">' + emps.map(function (e) { return '<option value="' + attr(e.id) + '">' + esc(e.name) + ' (' + esc(e.empCode) + ')</option>'; }).join('') + '</select>') + '</div>' +
      '<div class="field"><label for="lf-type">Leave Type <em>*</em></label><select class="select" id="lf-type" name="type">' + E.LEAVE_TYPES.map(function (t) { return '<option value="' + t + '">' + esc(UI.leaveTypeLabel[t] || t) + '</option>'; }).join('') + '</select><div class="field-hint">Unpaid leave is deducted as LOP in payroll.</div></div>' +
      '<div class="field"><label>Leave Days</label><div class="static-pill" id="lf-days">Calculated from dates</div></div>' +
      '<div class="field"><label for="lf-from">From Date <em>*</em></label><input class="input" id="lf-from" name="fromDate" type="date" required value="' + U.addDaysISO(U.todayISO(), 1) + '" data-change="leave-dates"></div>' +
      '<div class="field"><label for="lf-to">To Date <em>*</em></label><input class="input" id="lf-to" name="toDate" type="date" required value="' + U.addDaysISO(U.todayISO(), 1) + '" data-change="leave-dates"></div>' +
      '<div class="field span-2"><label for="lf-reason">Reason <em>*</em></label><textarea class="textarea" id="lf-reason" name="reason" rows="3" maxlength="240" required placeholder="Briefly explain the reason for leave"></textarea></div></div>' +
      '<div class="inline-note" style="margin-top:12px">' + Icon('info', 14) + ' Approved leave automatically updates attendance for the selected dates (weekly offs are skipped). Pending requests do not affect payroll.</div></form>';
    UI.openModal({
      title: 'Apply for Leave', subtitle: co.name, size: 'md', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="leave-form" class="btn btn-primary">' + Icon('check', 15) + 'Submit Leave Request</button>'
    });
  }

  function openReview(id, decision) {
    const s = App.state; const l = (s.leaves || []).filter(function (x) { return x.id === id; })[0]; if (!l) return;
    if (!App.guardWrite()) return;
    const emp = empOf(l.employeeId); const approve = decision === 'APPROVE';
    const body = '<div class="confirm-box"><div class="confirm-ico ' + (approve ? 'confirm-primary' : 'confirm-danger') + '">' + Icon(approve ? 'checkCircle' : 'x', 24) + '</div><div class="confirm-copy"><div class="confirm-msg">' +
      '<p><b>' + esc(emp ? emp.name : 'Employee') + '</b> requested <b>' + l.days + ' day' + (l.days === 1 ? '' : 's') + '</b> of <b>' + esc(UI.leaveTypeLabel[l.type] || l.type) + '</b> from ' + esc(U.dateLabel(l.fromDate)) + ' to ' + esc(U.dateLabel(l.toDate)) + '.</p>' +
      '<p style="margin-top:8px"><b>Reason:</b> ' + esc(l.reason || '—') + '</p>' +
      (approve ? '<p style="margin-top:8px">Approving marks those dates as <b>' + (l.type === 'UNPAID' ? 'Unpaid Leave' : 'Paid Leave') + '</b> in attendance. ' + (l.type === 'UNPAID' ? 'Unpaid leave days are treated as LOP in payroll.' : 'Paid leave does not reduce payable days.') + '</p>' : '') +
      '</div></div></div>' +
      '<form id="leave-review-form" data-form="leave-review" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(l.id) + '"><input type="hidden" name="decision" value="' + (approve ? 'APPROVED' : 'REJECTED') + '">' +
      '<div class="field" style="margin-top:6px"><label for="lr-note">Review Note ' + (approve ? '(optional)' : '<em>*</em>') + '</label><textarea class="textarea" id="lr-note" name="reviewNote" rows="2" maxlength="160" placeholder="' + (approve ? 'Optional note for the employee' : 'Tell the employee why this request is rejected') + '"></textarea></div></form>';
    UI.openModal({
      title: approve ? 'Approve Leave Request' : 'Reject Leave Request', subtitle: l.id + ' · ' + (emp ? emp.empCode : ''), size: 'sm', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="leave-review-form" class="btn ' + (approve ? 'btn-primary' : 'btn-danger') + '">' + Icon(approve ? 'check' : 'x', 15) + (approve ? 'Approve Leave' : 'Reject Request') + '</button>'
    });
  }

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('Leave Management', 'Select or register a company workspace to manage leave requests.');
    const f = App.ui.leave;
    const canReview = App.can('manageLeaves');
    const canApply = App.ui.role !== 'EMPLOYEE';
    const all = (s.leaves || []).filter(function (l) { return l.companyId === co.id; });
    const list = all.filter(function (l) {
      if (f.status && l.status !== f.status) return false;
      if (f.type && l.type !== f.type) return false;
      if (f.search) { const emp = empOf(l.employeeId); const q = f.search.toLowerCase(); if ([(emp && emp.name), (emp && emp.empCode), l.reason, l.id].join(' ').toLowerCase().indexOf(q) === -1) return false; }
      return true;
    }).sort(function (a, b) { return String(b.appliedAt || '').localeCompare(String(a.appliedAt || '')); });
    const pending = all.filter(function (l) { return l.status === 'PENDING'; }).length;
    const approved = all.filter(function (l) { return l.status === 'APPROVED'; });
    const curMonth = U.monthKey(new Date());
    const approvedThisMonth = approved.filter(function (l) { return String(l.fromDate).slice(0, 7) === curMonth || String(l.toDate).slice(0, 7) === curMonth; });
    const unpaidDays = approved.filter(function (l) { return l.type === 'UNPAID'; }).reduce(function (a, l) { return a + (l.days || 0); }, 0);

    let h = '<div class="page"><div class="page-head"><div><h2>Leave Management</h2><p>Apply for leave, review pending requests and keep attendance and payroll LOP in sync for ' + esc(co.name) + '.</p></div>' +
      '<div class="page-actions">' + (canApply ? '<button type="button" class="btn btn-primary" data-action="leave-apply">' + Icon('plus', 16) + 'Apply for Leave</button>' : '') + '</div></div>';
    if (App.ui.role === 'EMPLOYEE') h += UI.banner('info', 'user', 'Self-service preview: use “Apply for Leave” to submit a request for your own employee record. Approvals are performed by HR, Manager or Company Admin roles.');
    h += '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-amber">' + Icon('clock', 19) + '</span></div><div class="kpi-value">' + pending + '</div><div class="kpi-label">Pending Requests</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('checkCircle', 19) + '</span></div><div class="kpi-value">' + approved.length + '</div><div class="kpi-label">Approved Requests</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('calendar', 19) + '</span></div><div class="kpi-value">' + approvedThisMonth.reduce(function (a, l) { return a + (l.days || 0); }, 0) + '</div><div class="kpi-label">Approved Leave Days · ' + esc(U.monthShortLabel(curMonth)) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-rose">' + Icon('wallet', 19) + '</span></div><div class="kpi-value">' + unpaidDays + '</div><div class="kpi-label">Approved Unpaid Days (LOP)</div></div></div>';
    h += '<div class="toolbar"><div class="search-box">' + Icon('search', 16) + '<input class="input" id="leave-search" data-input="leave-search" placeholder="Search employee, code, reason…" value="' + attr(f.search || '') + '" aria-label="Search leave requests"></div>' +
      '<select class="select toolbar-select" data-change="leave-status-filter" aria-label="Filter by status"><option value="">All statuses</option>' + ['PENDING', 'APPROVED', 'REJECTED'].map(function (st) { return '<option value="' + st + '"' + (f.status === st ? ' selected' : '') + '>' + UI.leaveLabel[st] + '</option>'; }).join('') + '</select>' +
      '<select class="select toolbar-select" data-change="leave-type-filter" aria-label="Filter by leave type"><option value="">All leave types</option>' + E.LEAVE_TYPES.map(function (t) { return '<option value="' + t + '"' + (f.type === t ? ' selected' : '') + '>' + esc(UI.leaveTypeLabel[t]) + '</option>'; }).join('') + '</select>' +
      '<span class="toolbar-count">' + list.length + ' of ' + all.length + ' requests</span></div>';
    if (!list.length) {
      h += '<div class="card">' + (all.length ? UI.empty('search', 'No leave requests match these filters', 'Try another search term, status or leave type.', '<button type="button" class="btn btn-secondary" data-action="leave-clear-filters">Clear filters</button>')
        : UI.empty('leave', 'No leave requests yet', 'Apply for leave to create a request. Approved leave updates attendance automatically.', (canApply ? '<button type="button" class="btn btn-primary" data-action="leave-apply">' + Icon('plus', 16) + 'Apply for Leave</button>' : ''))) + '</div>';
    } else {
      h += '<div class="table-wrap"><table class="table responsive leaves-table"><thead><tr><th>Employee</th><th>Leave Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
      list.forEach(function (l) {
        const emp = empOf(l.employeeId);
        const reviewed = l.status !== 'PENDING';
        h += '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(emp ? emp.name : 'Employee', emp && emp.photo, 'sm') + '<div><div class="entity-name">' + esc(emp ? emp.name : 'Archived employee') + ' ' + UI.demoBadge(l.isDemo) + '</div><div class="entity-sub"><span class="mono">' + esc(emp ? emp.empCode : '—') + '</span> · ' + esc(deptName(co, emp ? emp.departmentId : '')) + '</div></div></div></div></td>' +
          '<td data-label="Leave Type"><div class="cell"><span class="badge badge-' + (TYPE_TONE[l.type] || 'slate') + '">' + esc(UI.leaveTypeLabel[l.type] || l.type) + '</span></div></td>' +
          '<td data-label="Dates"><div class="cell"><div class="strong">' + esc(U.dateLabel(l.fromDate)) + (l.fromDate !== l.toDate ? ' → ' + esc(U.dateLabel(l.toDate)) : '') + '</div><div class="sub">Applied ' + esc(U.relativeTime(l.appliedAt)) + '</div></div></td>' +
          '<td data-label="Days"><div class="cell"><b>' + esc(l.days) + '</b></div></td>' +
          '<td data-label="Reason"><div class="cell"><div class="sub clamp-2" style="margin-top:0">' + esc(l.reason || '—') + '</div>' + (reviewed ? '<div class="sub">' + (l.status === 'APPROVED' ? 'Approved' : 'Reviewed') + ' by ' + esc(l.reviewedBy || 'Admin') + (l.reviewNote ? ': “' + esc(l.reviewNote) + '”' : '') + '</div>' : '') + '</div></td>' +
          '<td data-label="Status"><div class="cell">' + UI.badge(UI.leaveLabel[l.status] || l.status, UI.leaveTone[l.status] || 'slate') + '</div></td>' +
          '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' +
          (l.status === 'PENDING' && canReview ? '<button type="button" class="btn btn-xs btn-primary-soft" data-action="leave-approve" data-id="' + attr(l.id) + '">' + Icon('check', 13) + 'Approve</button><button type="button" class="btn btn-xs btn-danger-soft" data-action="leave-reject" data-id="' + attr(l.id) + '">' + Icon('x', 13) + 'Reject</button>' : '<span class="muted small">' + (l.status === 'PENDING' ? 'Awaiting review' : '—') + '</span>') +
          '</div></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'leave-apply') { openApply(null); return true; }
    if (action === 'leave-approve') { openReview(el.dataset.id, 'APPROVE'); return true; }
    if (action === 'leave-reject') { openReview(el.dataset.id, 'REJECT'); return true; }
    if (action === 'leave-clear-filters') { App.ui.leave.search = ''; App.ui.leave.status = ''; App.ui.leave.type = ''; App.render(); return true; }
    return false;
  }
  function change(name, el) {
    if (name === 'leave-status-filter') { App.ui.leave.status = el.value; App.render(); return true; }
    if (name === 'leave-type-filter') { App.ui.leave.type = el.value; App.render(); return true; }
    if (name === 'leave-dates') {
      const a = document.getElementById('lf-from'), b = document.getElementById('lf-to'), box = document.getElementById('lf-days');
      if (!a || !b) return true;
      if (name === 'leave-dates' && el && el.id === 'lf-from' && b.value && b.value < a.value) b.value = a.value;
      if (box) { const d = a.value && b.value && a.value <= b.value ? U.daysBetween(a.value, b.value) : 0; box.textContent = d ? d + ' calendar day' + (d === 1 ? '' : 's') : 'Select valid dates'; }
      return true;
    }
    return false;
  }
  function input(name, el) { if (name === 'leave-search') { App.ui.leave.search = el.value; App.render(); return true; } return false; }

  function submit(name, form) {
    const co = App.company(); if (!co) return true;
    const s = App.state; const fd = new FormData(form);
    if (name === 'leave-apply') {
      const emp = activeEmps(co).filter(function (e) { return e.id === String(fd.get('employeeId') || ''); })[0];
      const type = String(fd.get('type') || ''); const fromDate = String(fd.get('fromDate') || ''), toDate = String(fd.get('toDate') || '');
      const reason = String(fd.get('reason') || '').trim();
      if (!emp) { UI.toast('Select a valid active employee.', 'error'); return true; }
      if (E.LEAVE_TYPES.indexOf(type) === -1) { UI.toast('Select a valid leave type.', 'error'); return true; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !U.parseISO(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate) || !U.parseISO(toDate)) { UI.toast('Choose valid from and to dates.', 'error'); return true; }
      if (toDate < fromDate) { UI.toast('To date cannot be before from date.', 'error'); return true; }
      const days = U.daysBetween(fromDate, toDate);
      if (days < 1 || days > 60) { UI.toast('A leave request must be between 1 and 60 days.', 'error'); return true; }
      if (reason.length < 3) { UI.toast('Please provide a brief reason for leave.', 'error'); return true; }
      const overlap = (s.leaves || []).some(function (l) { return l.companyId === co.id && l.employeeId === emp.id && (l.status === 'PENDING' || l.status === 'APPROVED') && !(toDate < l.fromDate || fromDate > l.toDate); });
      if (overlap) { UI.toast(emp.name + ' already has a pending or approved leave request overlapping these dates.', 'error', 5500); return true; }
      const leave = { id: U.uid('LV'), companyId: co.id, employeeId: emp.id, type: type, fromDate: fromDate, toDate: toDate, days: days, reason: reason.slice(0, 240), status: 'PENDING', appliedAt: new Date().toISOString(), reviewedBy: null, reviewedAt: null, reviewNote: '', isDemo: false };
      s.leaves.push(leave);
      App.log('Leave', 'Applied for leave', 'Leave request', leave.id, emp.name + ' (' + emp.empCode + ') requested ' + days + ' day(s) of ' + type + ' leave from ' + U.dateLabel(fromDate) + ' to ' + U.dateLabel(toDate) + '.', co.id);
      if (!App.save().ok) { s.leaves.pop(); return true; }
      UI.closeModal(); App.render(); UI.toast('Leave request submitted for review (' + days + ' day' + (days === 1 ? '' : 's') + ').', 'success');
      return true;
    }
    if (name === 'leave-review') {
      const id = String(fd.get('id') || ''), decision = String(fd.get('decision') || ''); const note = String(fd.get('reviewNote') || '').trim();
      const l = (s.leaves || []).filter(function (x) { return x.id === id && x.companyId === co.id; })[0]; if (!l || l.status !== 'PENDING') return true;
      if (!App.guardWrite(true)) return true;
      if (decision !== 'APPROVED' && decision !== 'REJECTED') return true;
      if (decision === 'REJECTED' && note.length < 3) { UI.toast('Please add a short note explaining the rejection.', 'error'); return true; }
      const emp = empOf(l.employeeId); const before = U.deepClone(s.attendance);
      l.status = decision; l.reviewedBy = App.actor().name; l.reviewedAt = new Date().toISOString(); l.reviewNote = note.slice(0, 160);
      if (decision === 'APPROVED') {
        const attStatus = l.type === 'UNPAID' ? 'UNPAID_LEAVE' : 'PAID_LEAVE';
        U.eachDate(l.fromDate, l.toDate).forEach(function (date) {
          if (U.weekdayName(date).toUpperCase() === String((co.settings || {}).weeklyOff || 'SUNDAY').toUpperCase()) return;
          let rec = s.attendance.filter(function (a) { return a.companyId === co.id && a.employeeId === l.employeeId && a.date === date; })[0];
          if (!rec) { rec = { id: U.uid('ATT'), companyId: co.id, employeeId: l.employeeId, date: date, lateMinutes: 0, overtimeMinutes: 0, isDemo: false }; s.attendance.push(rec); }
          rec.status = attStatus; rec.lateMinutes = 0; rec.overtimeMinutes = 0; rec.note = 'Leave approved: ' + l.type; rec.updatedAt = new Date().toISOString(); rec.updatedBy = App.actor().name;
        });
      }
      App.log('Leave', decision === 'APPROVED' ? 'Approved leave' : 'Rejected leave', 'Leave request', l.id, (decision === 'APPROVED' ? 'Approved ' : 'Rejected ') + l.days + ' day(s) of ' + l.type + ' leave for ' + (emp ? emp.name : 'employee') + (note ? ' · Note: ' + note : '') + '.', co.id);
      const res = App.save();
      if (!res.ok) { s.attendance = before; UI.toast(res.error, 'error', 6000); return true; }
      UI.closeModal(); App.render();
      UI.toast(decision === 'APPROVED' ? 'Leave approved. Attendance updated for the leave dates.' : 'Leave request rejected.', 'success');
      return true;
    }
    return false;
  }

  global.LeaveView = { render: render, click: click, change: change, input: input, submit: submit, openApply: openApply };
})(window);
