/* NexaHR Preview — Attendance: daily entry, bulk marking, monthly calendar, employee-wise summary, exports */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const STATUS_LIST = ['PRESENT', 'ABSENT', 'HALF_DAY', 'PAID_LEAVE', 'UNPAID_LEAVE', 'WEEKLY_OFF', 'HOLIDAY'];
  const SHORT = { PRESENT: 'P', ABSENT: 'A', HALF_DAY: 'HD', PAID_LEAVE: 'PL', UNPAID_LEAVE: 'UL', WEEKLY_OFF: 'WO', HOLIDAY: 'H' };

  function activeEmps(co) {
    return (App.state.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; }).sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
  }
  function findRecord(companyId, employeeId, date) {
    return (App.state.attendance || []).filter(function (a) { return a.companyId === companyId && a.employeeId === employeeId && a.date === date; })[0] || null;
  }
  function upsert(companyId, employeeId, date, data) {
    const s = App.state; let rec = findRecord(companyId, employeeId, date);
    if (!rec) {
      rec = { id: U.uid('ATT'), companyId: companyId, employeeId: employeeId, date: date, isDemo: false };
      s.attendance.push(rec);
    }
    rec.status = data.status; rec.lateMinutes = data.lateMinutes; rec.overtimeMinutes = data.overtimeMinutes; rec.note = data.note || '';
    rec.updatedAt = new Date().toISOString(); rec.updatedBy = App.actor().name;
    return rec;
  }
  function cleanupNum(v, max) { const n = parseInt(v, 10); return isNaN(n) ? 0 : U.clamp(n, 0, max); }

  function dailyTab(co, f) {
    const emps = activeEmps(co).filter(function (e) { const q = (f.search || '').toLowerCase(); return !q || [e.name, e.empCode, e.designation].join(' ').toLowerCase().indexOf(q) !== -1; });
    const date = f.date || U.todayISO();
    const canManage = App.can('manageAttendance');
    const depts = {}; (App.state.departments || []).forEach(function (d) { if (d.companyId === co.id) depts[d.id] = d.name; });
    const dateObjs = emps.map(function (e) { return findRecord(co.id, e.id, date); });
    const recorded = dateObjs.filter(Boolean).length;
    let h = '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="att-date">Attendance date</label><input class="input" type="date" id="att-date" data-change="att-date" value="' + attr(date) + '" max="' + U.todayISO() + '"></div>' +
      '<div class="search-box">' + Icon('search', 16) + '<input class="input" id="att-search" data-input="att-search" placeholder="Search employee, code, designation…" value="' + attr(f.search || '') + '" aria-label="Search employees"></div>' +
      '<span class="toolbar-count">' + U.esc(U.weekdayName(date)) + ' · ' + recorded + ' of ' + emps.length + ' marked</span></div>';
    if (!canManage) h += UI.banner('info', 'eye', '<b>View-only access.</b> Your preview role can review attendance but cannot mark or modify it.');
    if (!emps.length) return h + '<div class="card">' + UI.empty('users', 'No active employees', 'Add employees to ' + esc(co.name) + ' before marking attendance.') + '</div>';
    if (!canManage) {
      h += '<div class="table-wrap"><table class="table responsive"><thead><tr><th>Employee</th><th>Department</th><th>Status</th><th>Late (min)</th><th>Overtime (min)</th><th>Note</th></tr></thead><tbody>' + emps.map(function (e, i) {
        const r = dateObjs[i];
        return '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(e.name, e.photo, 'sm') + '<div><div class="entity-name">' + esc(e.name) + '</div><div class="entity-sub mono">' + esc(e.empCode) + '</div></div></div></div></td>' +
          '<td data-label="Department"><div class="cell">' + esc(depts[e.departmentId] || '—') + '</div></td><td data-label="Status"><div class="cell">' + (r ? UI.attBadge(r.status) : UI.badge('Not marked', 'slate')) + '</div></td>' +
          '<td data-label="Late"><div class="cell">' + (r ? r.lateMinutes || 0 : '—') + '</div></td><td data-label="Overtime"><div class="cell">' + (r ? r.overtimeMinutes || 0 : '—') + '</div></td><td data-label="Note"><div class="cell">' + esc(r && r.note || '—') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
      return h;
    }
    h += '<form id="att-daily-form" data-form="attendance-daily" novalidate><div class="bulk-bar"><span class="bulk-label">' + Icon('sliders', 15) + 'Bulk action</span>' +
      '<select class="select input-sm" id="att-bulk-status" aria-label="Status to apply to all rows">' + STATUS_LIST.map(function (st) { return '<option value="' + st + '">' + esc(E.STATUS[st]) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="att-bulk-apply">' + Icon('check', 14) + 'Apply to all shown</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="att-bulk-present">' + Icon('checkCircle', 14) + 'All Present</button>' +
      '<span class="bulk-spacer"></span><button type="submit" class="btn btn-primary btn-sm">' + Icon('save', 15) + 'Save Daily Attendance</button></div>' +
      '<div class="table-wrap"><table class="table responsive att-table"><thead><tr><th>Employee</th><th>Department</th><th style="min-width:170px">Status</th><th>Late (min)</th><th>OT (min)</th><th style="min-width:150px">Note</th></tr></thead><tbody>';
    emps.forEach(function (e, i) {
      const r = dateObjs[i]; const st = r ? r.status : (U.weekdayName(date).toUpperCase() === String((co.settings || {}).weeklyOff || 'SUNDAY').toUpperCase() ? 'WEEKLY_OFF' : 'PRESENT');
      h += '<tr data-emp="' + attr(e.id) + '"><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(e.name, e.photo, 'sm') + '<div><div class="entity-name">' + esc(e.name) + ' ' + (r ? '' : '<span class="badge badge-slate">Unmarked</span>') + '</div><div class="entity-sub"><span class="mono">' + esc(e.empCode) + '</span> · ' + esc(e.designation || '') + '</div></div></div></div></td>' +
        '<td data-label="Department"><div class="cell">' + esc(depts[e.departmentId] || '—') + '</div></td>' +
        '<td data-label="Status"><div class="cell"><select class="select input-sm att-status" name="st_' + attr(e.id) + '" aria-label="Attendance status for ' + attr(e.name) + '">' + STATUS_LIST.map(function (s) { return '<option value="' + s + '"' + (s === st ? ' selected' : '') + '>' + esc(E.STATUS[s]) + '</option>'; }).join('') + '</select></div></td>' +
        '<td data-label="Late (min)"><div class="cell"><input class="input input-sm num-sm" type="number" min="0" max="600" step="1" name="lt_' + attr(e.id) + '" value="' + (r ? r.lateMinutes || 0 : 0) + '" aria-label="Late minutes for ' + attr(e.name) + '"></div></td>' +
        '<td data-label="OT (min)"><div class="cell"><input class="input input-sm num-sm" type="number" min="0" max="720" step="1" name="ot_' + attr(e.id) + '" value="' + (r ? r.overtimeMinutes || 0 : 0) + '" aria-label="Overtime minutes for ' + attr(e.name) + '"></div></td>' +
        '<td data-label="Note"><div class="cell"><input class="input input-sm" type="text" maxlength="80" name="nt_' + attr(e.id) + '" value="' + attr(r && r.note || '') + '" placeholder="Optional note" aria-label="Note for ' + attr(e.name) + '"></div></td></tr>';
    });
    h += '</tbody></table></div><div class="form-actions"><span class="muted small">' + Icon('info', 13) + ' Absent, Half Day and Unpaid Leave count as Loss of Pay (LOP) in payroll. Late and OT minutes feed overtime pay when the structure has an Overtime component.</span><button type="submit" class="btn btn-primary">' + Icon('save', 15) + 'Save Daily Attendance</button></div></form>';
    return h;
  }

  function calendarTab(co, f) {
    const emps = activeEmps(co); if (!emps.length) return '<div class="card">' + UI.empty('users', 'No active employees', 'Add employees before viewing the attendance calendar.') + '</div>';
    const month = f.calMonth || U.monthKey(new Date());
    const emp = emps.filter(function (e) { return e.id === f.calEmpId; })[0] || emps[0];
    const records = (App.state.attendance || []).filter(function (a) { return a.companyId === co.id && a.employeeId === emp.id && a.date.slice(0, 7) === month; });
    const byDate = {}; records.forEach(function (r) { byDate[r.date] = r; });
    const summary = E.attendanceSummary(records, month);
    const total = U.daysInMonth(month);
    const first = month + '-01'; const offset = (U.parseISO(first).getDay() + 6) % 7; // Monday-first grid
    const canManage = App.can('manageAttendance') && !App.companySuspended();
    let h = '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="att-cal-month">Month</label><input class="input" type="month" id="att-cal-month" data-change="att-cal-month" value="' + attr(month) + '" max="' + U.monthKey(new Date()) + '"></div>' +
      '<div class="field-inline"><label for="att-cal-emp">Employee</label><select class="select" id="att-cal-emp" data-change="att-cal-emp">' + emps.map(function (e) { return '<option value="' + attr(e.id) + '"' + (e.id === emp.id ? ' selected' : '') + '>' + esc(e.name) + ' (' + esc(e.empCode) + ')</option>'; }).join('') + '</select></div>' +
      '<span class="toolbar-count">' + esc(U.monthLabel(month)) + ' · ' + records.length + ' recorded days</span></div>';
    h += '<div class="att-layout"><div class="card"><div class="card-head"><div><h3>' + esc(emp.name) + ' · ' + esc(U.monthLabel(month)) + '</h3><p>Click a day to ' + (canManage ? 'mark or edit attendance' : 'view details') + '.</p></div><span class="chip">' + Icon('calendar', 13) + summary.payableDays + ' / ' + summary.totalDays + ' payable days</span></div>' +
      '<div class="card-body"><div class="cal-grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return '<div class="cal-dow">' + d + '</div>'; }).join('') +
      Array(offset).fill('<div class="cal-cell cal-empty"></div>').join('');
    for (let d = 1; d <= total; d++) {
      const date = month + '-' + U.pad2(d); const r = byDate[date]; const future = date > U.todayISO();
      h += '<button type="button" class="cal-cell cal-day' + (r ? ' cal-' + r.status.toLowerCase() : '') + (future ? ' cal-future' : '') + '" data-action="att-cal-day" data-date="' + date + '" title="' + attr(r ? E.STATUS[r.status] : (future ? 'Future date' : 'Not marked')) + '">' +
        '<span class="cal-num">' + d + '</span>' + (r ? '<span class="cal-tag">' + SHORT[r.status] + '</span>' + ((r.lateMinutes || r.overtimeMinutes) ? '<span class="cal-min">' + (r.lateMinutes ? 'L' + r.lateMinutes : '') + (r.lateMinutes && r.overtimeMinutes ? ' ' : '') + (r.overtimeMinutes ? 'OT' + r.overtimeMinutes : '') + '</span>' : '') : (future ? '' : '<span class="cal-none">—</span>')) + '</button>';
    }
    h += '</div><div class="cal-legend">' + STATUS_LIST.map(function (s) { return '<span><i class="cal-dot cal-' + s.toLowerCase() + '"></i>' + esc(E.STATUS[s]) + '</span>'; }).join('') + '</div></div></div>' +
      '<div class="stack-lg"><div class="panel"><h4>' + Icon('reports', 15) + 'Monthly Summary</h4><div class="stat-mini-grid">' +
      '<div><b>' + summary.present + '</b><span>Present</span></div><div><b>' + summary.absent + '</b><span>Absent</span></div><div><b>' + summary.halfDays + '</b><span>Half days</span></div><div><b>' + summary.paidLeave + '</b><span>Paid leave</span></div>' +
      '<div><b>' + summary.unpaidLeave + '</b><span>Unpaid leave</span></div><div><b>' + summary.weeklyOff + '</b><span>Weekly offs</span></div><div><b>' + summary.holiday + '</b><span>Holidays</span></div><div><b>' + summary.lopDays + '</b><span>LOP days</span></div></div>' +
      '<div class="sub" style="margin-top:12px">Late arrivals: <b>' + summary.lateCount + '</b> (' + summary.lateMinutes + ' min) · Overtime: <b>' + summary.overtimeHours + '</b> hrs (' + summary.overtimeMinutes + ' min)</div></div>' +
      '<div class="panel"><h4>' + Icon('info', 15) + 'Quick Actions</h4><div class="quick-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="att-export-csv">' + Icon('download', 15) + 'Export Summary CSV</button><button type="button" class="btn btn-secondary btn-sm" data-action="att-export-pdf">' + Icon('file', 15) + 'Export Summary PDF</button></div><div class="muted small" style="margin-top:10px">Attendance entries for the selected month determine payable days and LOP in payroll. Weekly offs and holidays are paid.</div></div></div></div>';
    return h;
  }

  function summaryTab(co, f) {
    const month = f.month || U.monthKey(new Date());
    const emps = activeEmps(co);
    const depts = {}; (App.state.departments || []).forEach(function (d) { if (d.companyId === co.id) depts[d.id] = d.name; });
    let h = '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="att-sum-month">Month</label><input class="input" type="month" id="att-sum-month" data-change="att-month" value="' + attr(month) + '"></div>' +
      '<span class="toolbar-count">' + esc(U.monthLabel(month)) + ' · ' + emps.length + ' employees</span><span class="bulk-spacer"></span>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="att-export-csv">' + Icon('download', 15) + 'Export CSV</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="att-export-pdf">' + Icon('file', 15) + 'Export PDF</button></div>';
    if (!emps.length) return h + '<div class="card">' + UI.empty('users', 'No active employees', 'Add employees to view monthly attendance summaries.') + '</div>';
    const totals = { present: 0, absent: 0, halfDays: 0, paidLeave: 0, unpaidLeave: 0, weeklyOff: 0, holiday: 0, lopDays: 0, payableDays: 0, lateCount: 0, lateMinutes: 0, overtimeHours: 0 };
    let rows = '';
    emps.forEach(function (e) {
      const sum = summaryRows(co, e, month);
      Object.keys(totals).forEach(function (k) { totals[k] += sum[k] || 0; });
      h += '';
      rows += '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(e.name, e.photo, 'sm') + '<div><div class="entity-name">' + esc(e.name) + '</div><div class="entity-sub"><span class="mono">' + esc(e.empCode) + '</span> · ' + esc(depts[e.departmentId] || '—') + '</div></div></div></div></td>' +
        '<td data-label="Present"><div class="cell">' + sum.present + '</div></td><td data-label="Absent"><div class="cell">' + sum.absent + '</div></td><td data-label="Half Day"><div class="cell">' + sum.halfDays + '</div></td>' +
        '<td data-label="Paid Leave"><div class="cell">' + sum.paidLeave + '</div></td><td data-label="Unpaid Leave"><div class="cell">' + sum.unpaidLeave + '</div></td><td data-label="Weekly Off"><div class="cell">' + sum.weeklyOff + '</div></td><td data-label="Holiday"><div class="cell">' + sum.holiday + '</div></td>' +
        '<td data-label="LOP Days"><div class="cell"><span class="badge ' + (sum.lopDays > 0 ? 'badge-rose' : 'badge-slate') + '">' + sum.lopDays + '</span></div></td><td data-label="Payable"><div class="cell"><b>' + sum.payableDays + '</b> / ' + sum.totalDays + '</div></td>' +
        '<td data-label="Late / OT"><div class="cell"><span class="' + (sum.lateCount ? 'text-amber' : '') + '">' + sum.lateCount + ' late (' + sum.lateMinutes + 'm)</span><div class="sub">OT ' + sum.overtimeHours + ' hrs</div></div></td></tr>';
    });
    h += '<div class="table-wrap"><table class="table responsive"><thead><tr><th>Employee</th><th>Present</th><th>Absent</th><th>Half Day</th><th>Paid Leave</th><th>Unpaid Leave</th><th>Weekly Off</th><th>Holiday</th><th>LOP Days</th><th>Payable</th><th>Late / OT</th></tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><td><b>Total (' + emps.length + ' employees)</b></td><td><b>' + totals.present + '</b></td><td><b>' + totals.absent + '</b></td><td><b>' + totals.halfDays + '</b></td><td><b>' + totals.paidLeave + '</b></td><td><b>' + totals.unpaidLeave + '</b></td><td><b>' + totals.weeklyOff + '</b></td><td><b>' + totals.holiday + '</b></td><td><b>' + totals.lopDays + '</b></td><td><b>' + totals.payableDays + '</b></td><td><b>' + totals.lateCount + ' late · ' + totals.overtimeHours + ' OT hrs</b></td></tr></tfoot></table></div>';
    return h;
  }
  function summaryRows(co, emp, month) {
    const recs = (App.state.attendance || []).filter(function (a) { return a.companyId === co.id && a.employeeId === emp.id && a.date.slice(0, 7) === month; });
    return E.attendanceSummary(recs, month);
  }

  function render() {
    const co = App.company();
    if (!co) return App.noCompanyState('Attendance', 'Select or register a company workspace to manage attendance.');
    const f = App.ui.att;
    const tab = f.tab || 'daily';
    let h = '<div class="page"><div class="page-head"><div><h2>Attendance</h2><p>Daily marking, bulk entry, monthly calendar and employee-wise summaries for ' + esc(co.name) + '.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="att-export-csv">' + Icon('download', 16) + 'Export CSV</button><button type="button" class="btn btn-secondary" data-action="att-export-pdf">' + Icon('file', 16) + 'Export PDF</button></div></div>';
    h += '<div class="tabs" role="tablist">' + [['daily', 'Daily Entry', 'calendar'], ['calendar', 'Monthly Calendar', 'grid'], ['summary', 'Monthly Summary', 'reports']].map(function (t) {
      return '<button type="button" class="tab' + (tab === t[0] ? ' active' : '') + '" role="tab" aria-selected="' + (tab === t[0]) + '" data-action="att-tab" data-tab="' + t[0] + '">' + Icon(t[2], 15) + t[1] + '</button>';
    }).join('') + '</div>';
    h += tab === 'calendar' ? calendarTab(co, f) : (tab === 'summary' ? summaryTab(co, f) : dailyTab(co, f));
    h += '</div>';
    return h;
  }

  function openDayModal(date) {
    const co = App.company(); if (!co) return;
    const f = App.ui.att; const emps = activeEmps(co);
    if (!f.calEmpId && emps.length) f.calEmpId = emps[0].id;
    const emp = emps.filter(function (e) { return e.id === f.calEmpId; })[0] || emps[0]; if (!emp) return;
    const r = findRecord(co.id, emp.id, date);
    const canManage = App.can('manageAttendance') && App.guardWrite(true);
    const status = r ? r.status : 'PRESENT';
    const body = '<div class="inline-note" style="margin-bottom:12px">' + Icon('user', 14) + ' <b>' + esc(emp.name) + '</b> (' + esc(emp.empCode) + ') · ' + esc(U.weekdayName(date)) + ', ' + esc(U.dateLabel(date)) + '</div>' +
      (canManage ? '<form id="att-day-form" data-form="att-day-save" data-emp="' + attr(emp.id) + '" data-date="' + attr(date) + '" novalidate autocomplete="off"><input type="hidden" name="employeeId" value="' + attr(emp.id) + '"><input type="hidden" name="date" value="' + attr(date) + '">' : '') +
      '<div class="form-grid">' +
      '<div class="field"><label for="ad-status">Status</label>' + (canManage ? '<select class="select" id="ad-status" name="status">' + STATUS_LIST.map(function (s) { return '<option value="' + s + '"' + (s === status ? ' selected' : '') + '>' + esc(E.STATUS[s]) + '</option>'; }).join('') + '</select>' : '<div class="static-pill">' + (r ? esc(E.STATUS[r.status]) : 'Not marked') + '</div>') + '</div>' +
      '<div class="field"><label for="ad-late">Late Arrival (minutes)</label>' + (canManage ? '<input class="input" id="ad-late" name="lateMinutes" type="number" min="0" max="600" step="1" value="' + (r ? r.lateMinutes || 0 : 0) + '">' : '<div class="static-pill">' + (r ? r.lateMinutes || 0 : 0) + ' min</div>') + '</div>' +
      '<div class="field"><label for="ad-ot">Overtime (minutes)</label>' + (canManage ? '<input class="input" id="ad-ot" name="overtimeMinutes" type="number" min="0" max="720" step="1" value="' + (r ? r.overtimeMinutes || 0 : 0) + '">' : '<div class="static-pill">' + (r ? r.overtimeMinutes || 0 : 0) + ' min</div>') + '</div>' +
      '<div class="field"><label for="ad-note">Note</label>' + (canManage ? '<input class="input" id="ad-note" name="note" maxlength="80" value="' + attr(r && r.note || '') + '" placeholder="Optional note">' : '<div class="static-pill">' + esc(r && r.note || '—') + '</div>') + '</div></div>' +
      (canManage ? '</form>' : UI.banner('info', 'lock', 'Read-only access — you cannot modify attendance.')) +
      '<div class="muted small" style="margin-top:12px">Status labels: Present, Absent, Half Day, Paid Leave, Unpaid Leave, Weekly Off, Holiday.</div>';
    UI.openModal({
      title: 'Attendance · ' + U.dateLabel(date), subtitle: U.weekdayName(date), size: 'md', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>' +
        (canManage && r ? '<button type="button" class="btn btn-danger-soft" data-action="att-day-clear" data-emp="' + attr(emp.id) + '" data-date="' + attr(date) + '">' + Icon('trash', 15) + 'Clear entry</button>' : '') +
        (canManage ? '<button type="submit" form="att-day-form" class="btn btn-primary">' + Icon('save', 15) + 'Save Attendance</button>' : '')
    });
  }

  function exportRows(co, month) {
    return activeEmps(co).map(function (e) {
      const s = summaryRows(co, e, month); const dept = (App.state.departments || []).filter(function (d) { return d.id === e.departmentId; })[0];
      return { emp: e, dept: dept ? dept.name : '', sum: s };
    });
  }
  function exportCSV() {
    const co = App.company(); if (!co) return;
    const month = App.ui.att.month || U.monthKey(new Date());
    const data = exportRows(co, month);
    const totals = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const rows = data.map(function (x) {
      const s = x.sum; const arr = [s.present, s.absent, s.halfDays, s.paidLeave, s.unpaidLeave, s.weeklyOff, s.holiday, s.lopDays, s.payableDays, s.totalDays, s.lateCount, s.overtimeHours];
      arr.forEach(function (v, i) { totals[i] += Number(v) || 0; });
      return [x.emp.empCode, x.emp.name, x.dept, U.monthLabel(month)].concat(arr);
    });
    const filename = 'Attendance_' + U.safeFilename(co.name) + '_' + month + '.csv';
    U.downloadCSV(filename, ['Employee ID', 'Employee Name', 'Department', 'Month', 'Present', 'Absent', 'Half Days', 'Paid Leave', 'Unpaid Leave', 'Weekly Off', 'Holiday', 'LOP Days', 'Payable Days', 'Total Days', 'Late Count', 'Overtime Hours'], rows);
    UI.toast('Attendance summary CSV exported (' + rows.length + ' employees).', 'success');
  }
  function exportPDF() {
    const co = App.company(); if (!co) return;
    const month = App.ui.att.month || U.monthKey(new Date());
    const data = exportRows(co, month);
    const totals = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const rows = data.map(function (x) {
      const s = x.sum; const arr = [s.present, s.absent, s.halfDays, s.paidLeave, s.unpaidLeave, s.weeklyOff, s.holiday, s.lopDays, s.payableDays];
      arr.forEach(function (v, i) { totals[i] += Number(v) || 0; });
      return [x.emp.empCode, x.emp.name, x.dept].concat(arr).concat([x.sum.lateCount, x.sum.overtimeHours]);
    });
    try {
      const bytes = NexaPDF.tableReport({
        brand: 'NexaHR', title: 'Monthly Attendance Summary', subtitle: co.name + ' · ' + U.monthLabel(month),
        meta: ['Company ID: ' + co.id + '   |   Employees: ' + data.length + (co.isDemo ? '   |   DEMO DATA' : ''), 'Payable days = Total days − LOP days. Present includes only full present days; half days count as 0.5 LOP each.'],
        columns: [{ label: 'Code', weight: 0.85 }, { label: 'Employee', weight: 1.7 }, { label: 'Department', weight: 1.25 }, { label: 'P', weight: 0.4, align: 'right' }, { label: 'A', weight: 0.4, align: 'right' }, { label: 'HD', weight: 0.45, align: 'right' }, { label: 'PL', weight: 0.45, align: 'right' }, { label: 'UL', weight: 0.45, align: 'right' }, { label: 'WO', weight: 0.45, align: 'right' }, { label: 'Hol', weight: 0.45, align: 'right' }, { label: 'LOP', weight: 0.5, align: 'right' }, { label: 'Payable', weight: 0.65, align: 'right' }, { label: 'Late', weight: 0.48, align: 'right' }, { label: 'OT Hrs', weight: 0.55, align: 'right' }],
        rows: rows,
        totals: ['Total', '', ''].concat(totals.map(function (v) { return String(Math.round(v * 100) / 100); })).concat(['', '']),
        note: 'P Present · A Absent · HD Half Day · PL Paid Leave · UL Unpaid Leave · WO Weekly Off · Hol Holiday. Preview report generated from local browser data.'
      });
      const name = 'Attendance_' + U.safeFilename(co.name) + '_' + month + '.pdf';
      NexaPDF.downloadPdf(name, bytes); UI.toast('Attendance summary PDF downloaded: ' + name, 'success');
    } catch (e) { UI.toast('Could not generate attendance PDF: ' + e.message, 'error'); }
  }

  function click(action, el) {
    if (action === 'att-tab') { App.ui.att.tab = el.dataset.tab; App.render(); return true; }
    if (action === 'att-export-csv') { exportCSV(); return true; }
    if (action === 'att-export-pdf') { exportPDF(); return true; }
    if (action === 'att-bulk-apply' || action === 'att-bulk-present') {
      if (!App.guardWrite()) return true;
      const status = action === 'att-bulk-present' ? 'PRESENT' : (document.getElementById('att-bulk-status') || {}).value;
      if (!status) return true;
      Array.prototype.forEach.call(document.querySelectorAll('.att-status'), function (sel) { sel.value = status; });
      UI.toast('Set ' + E.STATUS[status] + ' for all shown rows. Click “Save Daily Attendance” to store.', 'info');
      return true;
    }
    if (action === 'att-cal-day') { const f = App.ui.att; if (f.tab !== 'calendar') return true; openDayModal(el.dataset.date); return true; }
    if (action === 'att-day-clear') {
      if (!App.guardWrite()) return true;
      const co = App.company(); const empId = el.dataset.emp, date = el.dataset.date;
      const r = findRecord(co.id, empId, date); if (!r) { UI.closeModal(); return true; }
      UI.confirm({
        title: 'Clear attendance entry?', tone: 'danger', icon: 'trash', confirmLabel: 'Clear entry',
        message: '<p>Remove the attendance mark for <b>' + esc(U.dateLabel(date)) + '</b>? The day will show as not marked.</p>',
        onConfirm: function () {
          App.state.attendance = App.state.attendance.filter(function (a) { return a.id !== r.id; });
          App.log('Attendance', 'Cleared attendance entry', 'Attendance', r.id, 'Cleared attendance for ' + U.dateLabel(date) + '.', co.id);
          if (App.save().ok) { App.render(); UI.toast('Attendance entry cleared.', 'success'); }
        }
      });
      return true;
    }
    return false;
  }

  function change(name, el) {
    const f = App.ui.att;
    if (name === 'att-date') { f.date = el.value || U.todayISO(); App.render(); return true; }
    if (name === 'att-cal-month') { f.calMonth = el.value || U.monthKey(new Date()); f.tab = 'calendar'; App.render(); return true; }
    if (name === 'att-cal-emp') { f.calEmpId = el.value; f.tab = 'calendar'; App.render(); return true; }
    if (name === 'att-month') { f.month = el.value || U.monthKey(new Date()); App.render(); return true; }
    return false;
  }
  function input(name, el) { if (name === 'att-search') { App.ui.att.search = el.value; App.render(); return true; } return false; }

  function submit(name, form) {
    const co = App.company(); if (!co) return true;
    if (name === 'attendance-daily') {
      if (!App.guardWrite()) return true;
      const f = App.ui.att; const date = f.date || U.todayISO();
      if (date > U.todayISO()) { UI.toast('Attendance cannot be marked for a future date.', 'error'); return true; }
      const fd = new FormData(form); let count = 0;
      const snapshot = U.deepClone(App.state.attendance);
      try {
        activeEmps(co).forEach(function (e) {
          if (!fd.has('st_' + e.id)) return;
          upsert(co.id, e.id, date, { status: String(fd.get('st_' + e.id) || 'PRESENT'), lateMinutes: cleanupNum(fd.get('lt_' + e.id), 600), overtimeMinutes: cleanupNum(fd.get('ot_' + e.id), 720), note: String(fd.get('nt_' + e.id) || '').trim().slice(0, 80) });
          count++;
        });
        App.log('Attendance', 'Saved daily attendance', 'Attendance', date, 'Marked attendance for ' + count + ' employee(s) on ' + U.dateLabel(date) + '.', co.id);
        const res = App.save();
        if (!res.ok) { App.state.attendance = snapshot; UI.toast(res.error, 'error', 6000); return true; }
        App.render(); UI.toast('Daily attendance saved for ' + count + ' employee' + (count === 1 ? '' : 's') + ' on ' + U.dateLabel(date) + '.', 'success');
      } catch (e) { App.state.attendance = snapshot; UI.toast('Could not save attendance: ' + e.message, 'error'); }
      return true;
    }
    if (name === 'att-day-save') {
      if (!App.guardWrite(true)) return true;
      const fd = new FormData(form); const empId = String(fd.get('employeeId') || ''), date = String(fd.get('date') || '');
      if (!date || !empId) return true;
      if (date > U.todayISO()) { UI.toast('Attendance cannot be marked for a future date.', 'error'); return true; }
      const emp = (App.state.employees || []).filter(function (e) { return e.id === empId && e.companyId === co.id; })[0]; if (!emp) return true;
      const data = { status: String(fd.get('status') || 'PRESENT'), lateMinutes: cleanupNum(fd.get('lateMinutes'), 600), overtimeMinutes: cleanupNum(fd.get('overtimeMinutes'), 720), note: String(fd.get('note') || '').trim().slice(0, 80) };
      if (!E.STATUS[data.status]) return true;
      const rec = upsert(co.id, empId, date, data);
      if (data.status !== 'PRESENT' && data.status !== 'HALF_DAY') { rec.lateMinutes = 0; }
      App.log('Attendance', 'Updated attendance entry', 'Attendance', rec.id, emp.name + ' (' + emp.empCode + ') marked ' + E.STATUS[data.status] + ' on ' + U.dateLabel(date) + '.', co.id);
      if (!App.save().ok) return true;
      UI.closeModal(); App.render(); UI.toast(emp.name + ' marked ' + E.STATUS[data.status] + ' for ' + U.dateLabel(date) + '.', 'success');
      return true;
    }
    return false;
  }

  global.AttendanceView = { render: render, click: click, change: change, input: input, submit: submit };
})(window);
