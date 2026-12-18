/* NexaHR Preview — Reports & Analytics: 8 report types with summaries, charts and CSV/PDF export */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const TYPES = [
    ['employee', 'Employee Report', 'users'], ['attendance', 'Attendance Report', 'attendance'], ['payroll', 'Payroll Report', 'payroll'], ['department', 'Department Salary Report', 'departments'],
    ['pf', 'PF Report', 'shield'], ['esi', 'ESI Report', 'activity'], ['leave', 'Leave Report', 'leave'], ['expenditure', 'Salary Expenditure', 'trendingUp']
  ];
  const PALETTE = ['#2563EB', '#0E7490', '#7C3AED', '#D97706', '#059669', '#DB2777', '#4338CA', '#0369A1'];
  const ps = function (v) { return U.formatPaise(v || 0); };
  const cr = function (v) { return U.formatCompactINR(v || 0); };
  const pcs = function (v) { return String(Math.round((Number(v) || 0) * 100) / 100) + '%'; };

  function deptMap(co) { const m = {}; (App.state.departments || []).forEach(function (d) { if (d.companyId === co.id) m[d.id] = d.name; }); return m; }
  function allEmps(co) { return (App.state.employees || []).filter(function (e) { return e.companyId === co.id; }); }
  function activeEmps(co) { return allEmps(co).filter(function (e) { return !e.archived; }).sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); }); }

  function payData(co, month) {
    const s = App.state; const run = E.runForMonth(s, co.id, month); const depts = deptMap(co);
    if (run) {
      return { run: run, live: false, rows: E.recordsForRun(s, run.id).map(function (r) {
        const a = r.attendance || {};
        return { code: r.empCode, name: r.employeeName, dept: r.departmentName || depts[r.departmentId] || 'Unassigned', designation: r.designation || '', basic: r.basicPaise || 0, gross: r.grossPaise || 0, deductions: r.totalDeductionsPaise || 0, net: r.netPaise || 0,
          pfEe: r.pfEmployeePaise || 0, pfEr: r.pfEmployerPaise || 0, eps: r.epsPaise || 0, epf: r.epfEmployerPaise != null ? r.epfEmployerPaise : Math.max(0, (r.pfEmployerPaise || 0) - (r.epsPaise || 0)), esiEe: r.esiEmployeePaise || 0, esiEr: r.esiEmployerPaise || 0, pt: r.ptPaise || 0,
          esiWage: r.esiWagePaise || 0, pfWage: r.pfWagePaise || 0, pfEligible: (r.pfEmployeePaise || 0) > 0 || (r.pfWagePaise || 0) > 0, esiEligible: (r.esiEmployeePaise || 0) > 0 || (r.esiWagePaise || 0) > 0, ctc: r.ctcPaise || 0,
          payableDays: a.payableDays == null ? '' : a.payableDays, totalDays: a.totalDays || '', lopDays: a.lopDays || 0, status: UI.runLabel[run.status] || run.status };
      }) };
    }
    return { run: null, live: true, rows: E.previewPayroll(s, co, month).map(function (p) {
      const r = p.result, a = r.attendance;
      return { code: p.employee.empCode, name: p.employee.name, dept: depts[p.employee.departmentId] || 'Unassigned', designation: p.employee.designation || '', basic: r.basicPaise, gross: r.grossPaise, deductions: r.totalDeductionsPaise, net: r.netPaise,
        pfEe: r.pfEmployeePaise, pfEr: r.pfEmployerPaise, eps: r.epsPaise, epf: r.epfEmployerPaise, esiEe: r.esiEmployeePaise, esiEr: r.esiEmployerPaise, pt: r.ptPaise,
        esiWage: r.esiWagePaise, pfWage: r.pfWagePaise, pfEligible: r.pfEligible, esiEligible: r.esiEligible, ctc: r.ctcPaise,
        payableDays: a.payableDays, totalDays: a.totalDays, lopDays: a.lopDays, status: 'Preview' };
    }) };
  }

  /* ---------------- Report builders ---------------- */
  function buildEmployee(co) {
    const s = App.state, depts = deptMap(co); const curMonth = U.monthKey(new Date());
    const emps = allEmps(co).sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
    const active = emps.filter(function (e) { return !e.archived; });
    const newJoiners = active.filter(function (e) { return String(e.joiningDate || '').slice(0, 7) === curMonth; });
    const byDept = {}; active.forEach(function (e) { const k = depts[e.departmentId] || 'Unassigned'; byDept[k] = (byDept[k] || 0) + 1; });
    const keys = Object.keys(byDept);
    const rows = emps.map(function (e) {
      const st = e.archived ? 'Archived' : (UI.empLabel[e.status] || e.status);
      const struct = E.structureForEmployee(s, co, e);
      return [e.empCode, e.name, depts[e.departmentId] || 'Unassigned', e.designation || '', e.employmentType || '', e.status === 'ACTIVE' ? 'Active' : st, U.dateLabel(e.joiningDate), ps(e.basicSalaryPaise), struct ? struct.name : '—', e.email || '', e.phone || ''];
    });
    return {
      title: 'Employee Report', subtitle: 'Workforce master data for ' + co.name, month: curMonth,
      kpis: [{ label: 'Total Employees', value: String(emps.length), sub: active.length + ' active', tone: 'blue', icon: 'users' }, { label: 'Active Employees', value: String(active.length), sub: emps.length - active.length + ' archived', tone: 'green', icon: 'checkCircle' }, { label: 'New Joiners This Month', value: String(newJoiners.length), sub: U.monthLabel(curMonth), tone: 'violet', icon: 'userPlus' }, { label: 'Departments', value: String(keys.length), sub: 'With active employees', tone: 'teal', icon: 'departments' }],
      chartTitle: 'Active Headcount by Department', chartSub: 'Current active and probation employees', chart: keys.length ? Charts.bars({ labels: keys.map(function (k) { return k.length > 11 ? k.slice(0, 10) + '…' : k; }), values: keys.map(function (k) { return byDept[k]; }), width: 960, height: 250, integer: true, format: function (v) { return v + (v === 1 ? ' employee' : ' employees'); }, axisFormat: function (v) { return String(Math.round(v)); }, color: '#2563EB', ariaLabel: 'Active headcount by department' }) : '<div class="chart-empty"><div class="muted small">Add employees to see department headcount.</div></div>',
      columns: [{ label: 'Code', weight: 0.75 }, { label: 'Employee Name', weight: 1.45 }, { label: 'Department', weight: 1.15 }, { label: 'Designation', weight: 1.25 }, { label: 'Type', weight: 0.8 }, { label: 'Status', weight: 0.75 }, { label: 'Joining Date', weight: 0.9 }, { label: 'Basic Salary', weight: 1, align: 'right' }, { label: 'Structure', weight: 1.1 }, { label: 'Email', weight: 1.5 }, { label: 'Phone', weight: 1 }],
      rows: rows, totals: ['Total', emps.length + ' employees', '', '', '', '', '', ps(U.sum(emps.map(function (e) { return e.basicSalaryPaise || 0; }))), '', '', ''],
      note: 'Includes active and archived employee records. Basic salary is monthly. Status reflects the current master record.'
    };
  }

  function buildAttendance(co, month) {
    const depts = deptMap(co); const emps = activeEmps(co);
    const totals = { present: 0, absent: 0, half: 0, paid: 0, unpaid: 0, wo: 0, hol: 0, lop: 0, payable: 0, late: 0, ot: 0, totalDays: 0 };
    const rows = emps.map(function (e) {
      const recs = (App.state.attendance || []).filter(function (a) { return a.companyId === co.id && a.employeeId === e.id && a.date.slice(0, 7) === month; });
      const a = E.attendanceSummary(recs, month);
      totals.present += a.present; totals.absent += a.absent; totals.half += a.halfDays; totals.paid += a.paidLeave; totals.unpaid += a.unpaidLeave; totals.wo += a.weeklyOff; totals.hol += a.holiday; totals.lop += a.lopDays; totals.payable += a.payableDays; totals.late += a.lateCount; totals.ot += a.overtimeHours; totals.totalDays = a.totalDays;
      return [e.empCode, e.name, depts[e.departmentId] || 'Unassigned', a.present, a.absent, a.halfDays, a.paidLeave, a.unpaidLeave, a.weeklyOff, a.holiday, a.lopDays, a.payableDays, a.lateCount, a.overtimeHours + ' h'];
    });
    const rate = totals.payable && totals.totalDays ? Math.min(100, (totals.payable / (totals.totalDays * Math.max(1, emps.length))) * 100) : 0;
    return {
      title: 'Attendance Report', subtitle: co.name + ' · ' + U.monthLabel(month), month: month,
      kpis: [{ label: 'Employees Tracked', value: String(emps.length), sub: U.monthLabel(month), tone: 'blue', icon: 'users' }, { label: 'Payable Days Rate', value: Math.round(rate) + '%', sub: 'Payable vs total days', tone: 'green', icon: 'checkCircle' }, { label: 'Total LOP Days', value: String(totals.lop), sub: 'Absent, half days, unpaid leave', tone: 'rose', icon: 'alert' }, { label: 'Late Arrivals / OT', value: totals.late + ' / ' + totals.ot + ' h', sub: 'Late count · overtime hours', tone: 'amber', icon: 'clock' }],
      chartTitle: 'Attendance Status Distribution', chartSub: 'All recorded days across active employees',
      chart: (totals.present + totals.paid + totals.wo + totals.hol + totals.half + totals.absent + totals.unpaid) > 0 ? Charts.donut([{ label: 'Present', value: totals.present, color: '#059669' }, { label: 'Paid Leave', value: totals.paid, color: '#2563EB' }, { label: 'Weekly Off', value: totals.wo, color: '#64748B' }, { label: 'Holiday', value: totals.hol, color: '#7C3AED' }, { label: 'Half Day', value: totals.half, color: '#D97706' }, { label: 'Absent', value: totals.absent, color: '#DC2626' }, { label: 'Unpaid Leave', value: totals.unpaid, color: '#E11D48' }], { centerValue: totals.present + totals.absent + totals.half + totals.paid + totals.unpaid + totals.wo + totals.hol, centerLabel: 'Recorded days', ariaLabel: 'Attendance status distribution' }) : '<div class="chart-empty"><div class="muted small">No attendance recorded for ' + U.monthLabel(month) + '.</div></div>',
      columns: [{ label: 'Code', weight: 0.72 }, { label: 'Employee', weight: 1.45 }, { label: 'Department', weight: 1.1 }, { label: 'P', weight: 0.38, align: 'right' }, { label: 'A', weight: 0.38, align: 'right' }, { label: 'HD', weight: 0.42, align: 'right' }, { label: 'PL', weight: 0.42, align: 'right' }, { label: 'UL', weight: 0.42, align: 'right' }, { label: 'WO', weight: 0.42, align: 'right' }, { label: 'Hol', weight: 0.42, align: 'right' }, { label: 'LOP', weight: 0.5, align: 'right' }, { label: 'Payable', weight: 0.65, align: 'right' }, { label: 'Late', weight: 0.48, align: 'right' }, { label: 'OT', weight: 0.55, align: 'right' }],
      rows: rows, totals: ['Total', '', '', totals.present, totals.absent, totals.half, totals.paid, totals.unpaid, totals.wo, totals.hol, totals.lop, totals.payable, totals.late, totals.ot + ' h'],
      note: 'P Present · A Absent · HD Half Day · PL Paid Leave · UL Unpaid Leave · WO Weekly Off · Hol Holiday. LOP days = absent + unpaid leave + 0.5 × half days. Empty rows mean no attendance was recorded in the month.'
    };
  }

  function buildPayroll(co, month) {
    const data = payData(co, month); const rows = data.rows;
    const t = rows.reduce(function (a, r) { a.gross += r.gross; a.ded += r.deductions; a.net += r.net; a.pf += r.pfEe; a.esi += r.esiEe; a.pt += r.pt; a.ctc += r.ctc; return a; }, { gross: 0, ded: 0, net: 0, pf: 0, esi: 0, pt: 0, ctc: 0 });
    const top = rows.slice().sort(function (a, b) { return b.net - a.net; }).slice(0, 7);
    return {
      title: 'Payroll Report', subtitle: co.name + ' · ' + U.monthLabel(month) + (data.run ? ' · Run ' + data.run.id + ' (' + UI.runLabel[data.run.status] + ')' : ' · Live preview (not processed)'), month: month, banner: data.run ? '' : 'No payroll run exists for ' + U.monthLabel(month) + '. Figures below are a live preview from salary structures and attendance; process and approve payroll to finalise them.',
      kpis: [{ label: 'Employees', value: String(rows.length), sub: data.run ? 'Run ' + data.run.id : 'Live preview', tone: 'blue', icon: 'users' }, { label: 'Gross Earnings', value: cr(t.gross), sub: ps(t.gross), tone: 'indigo', icon: 'trendingUp' }, { label: 'Net Payable', value: cr(t.net), sub: ps(t.net), tone: 'green', icon: 'wallet' }, { label: 'Total CTC', value: cr(t.ctc), sub: 'Incl. employer PF & ESI', tone: 'violet', icon: 'building' }],
      chartTitle: 'Highest Net Pay — Top ' + top.length + ' Employees', chartSub: 'Take-home pay for ' + U.monthLabel(month),
      chart: top.length ? Charts.bars({ labels: top.map(function (r) { return r.name.split(' ')[0]; }), values: top.map(function (r) { return r.net; }), width: 960, height: 250, format: function (v) { return ps(v); }, axisFormat: function (v) { return cr(v); }, color: '#1D4ED8', ariaLabel: 'Top net pay by employee' }) : '<div class="chart-empty"><div class="muted small">No payroll rows for this month.</div></div>',
      columns: [{ label: 'Code', weight: 0.72 }, { label: 'Employee', weight: 1.45 }, { label: 'Department', weight: 1.1 }, { label: 'Payable Days', weight: 0.72, align: 'right' }, { label: 'Basic', weight: 0.95, align: 'right' }, { label: 'Gross', weight: 0.98, align: 'right' }, { label: 'PF', weight: 0.75, align: 'right' }, { label: 'ESI', weight: 0.65, align: 'right' }, { label: 'PT', weight: 0.55, align: 'right' }, { label: 'Deductions', weight: 0.95, align: 'right' }, { label: 'Net Pay', weight: 1.02, align: 'right' }],
      rows: rows.map(function (r) { return [r.code, r.name, r.dept, r.payableDays === '' ? '—' : r.payableDays + ' / ' + r.totalDays, ps(r.basic), ps(r.gross), ps(r.pfEe), ps(r.esiEe), ps(r.pt), ps(r.deductions), ps(r.net)]; }),
      totals: ['Total', rows.length + ' employees', '', '', ps(U.sum(rows.map(function (r) { return r.basic; }))), ps(t.gross), ps(t.pf), ps(t.esi), ps(t.pt), ps(t.ded), ps(t.net)],
      note: 'Gross = total earnings. Net = Gross − employee deductions. PF = employee PF on Basic capped at the demo statutory ceiling. ESI applies when gross is within the demo eligibility limit. LOP excludes incentives, bonus and overtime.'
    };
  }

  function buildDepartment(co, month) {
    const data = payData(co, month); const groups = {};
    data.rows.forEach(function (r) { const k = r.dept || 'Unassigned'; if (!groups[k]) groups[k] = { count: 0, basic: 0, gross: 0, ded: 0, net: 0 }; const g = groups[k]; g.count++; g.basic += r.basic; g.gross += r.gross; g.ded += r.deductions; g.net += r.net; });
    const keys = Object.keys(groups).sort(function (a, b) { return groups[b].net - groups[a].net; }); const tot = { count: 0, basic: 0, gross: 0, ded: 0, net: 0 };
    keys.forEach(function (k) { Object.keys(tot).forEach(function (f) { tot[f] += groups[k][f]; }); });
    const maxNet = keys.length ? groups[keys[0]].net : 1;
    return {
      title: 'Department Salary Report', subtitle: co.name + ' · ' + U.monthLabel(month) + (data.run ? ' · Run ' + data.run.id : ' · Live preview'), month: month, banner: data.run ? '' : 'No payroll run exists for ' + U.monthLabel(month) + '. Department salary totals are based on a live preview.',
      kpis: [{ label: 'Departments', value: String(keys.length), sub: 'With payroll rows', tone: 'blue', icon: 'departments' }, { label: 'Total Gross', value: cr(tot.gross), sub: ps(tot.gross), tone: 'indigo', icon: 'trendingUp' }, { label: 'Total Net', value: cr(tot.net), sub: ps(tot.net), tone: 'green', icon: 'wallet' }, { label: 'Highest Paid Dept', value: keys.length ? (keys[0].length > 14 ? keys[0].slice(0, 13) + '…' : keys[0]) : '—', sub: keys.length ? cr(groups[keys[0]].net) + ' net' : '', tone: 'violet', icon: 'award' }],
      chartTitle: 'Net Salary by Department', chartSub: 'Total take-home pay for ' + U.monthLabel(month),
      chart: keys.length ? Charts.bars({ labels: keys.map(function (k) { return k.length > 10 ? k.slice(0, 9) + '…' : k; }), values: keys.map(function (k) { return groups[k].net; }), width: 960, height: 250, format: function (v) { return ps(v); }, axisFormat: function (v) { return cr(v); }, color: '#0E7490', ariaLabel: 'Net salary by department' }) : '<div class="chart-empty"><div class="muted small">No department payroll data.</div></div>',
      columns: [{ label: 'Department', weight: 1.6 }, { label: 'Employees', weight: 0.8, align: 'right' }, { label: 'Total Basic', weight: 1.2, align: 'right' }, { label: 'Gross Earnings', weight: 1.25, align: 'right' }, { label: 'Deductions', weight: 1.15, align: 'right' }, { label: 'Net Salary', weight: 1.25, align: 'right' }, { label: 'Avg Net / Employee', weight: 1.2, align: 'right' }, { label: 'Share of Net', weight: 0.9, align: 'right' }],
      rows: keys.map(function (k) { const g = groups[k]; return [k, g.count, ps(g.basic), ps(g.gross), ps(g.ded), ps(g.net), ps(Math.round(g.net / Math.max(1, g.count))), tot.net ? pcs(g.net / tot.net * 100) : '0%']; }),
      totals: ['Total', tot.count, ps(tot.basic), ps(tot.gross), ps(tot.ded), ps(tot.net), ps(Math.round(tot.net / Math.max(1, tot.count))), '100%'],
      note: 'Grouped by the department recorded on each payroll row. Average net = department net ÷ employees. Share of net = department net ÷ total net.'
    };
  }

  function buildStat(co, month, kind) {
    const data = payData(co, month); const rows = data.rows;
    const isPf = kind === 'pf';
    const tot = { ee: 0, er: 0, eps: 0, epf: 0, wage: 0, count: 0, gross: 0 };
    rows.forEach(function (r) { if (isPf) { if (r.pfEligible) { tot.count++; tot.wage += r.pfWage; tot.ee += r.pfEe; tot.er += r.pfEr; tot.eps += r.eps; tot.epf += r.epf; } } else { tot.gross += r.gross; if (r.esiEligible) { tot.count++; tot.wage += r.esiWage; tot.ee += r.esiEe; tot.er += r.esiEr; } } });
    const eligible = rows.filter(function (r) { return isPf ? r.pfEligible : r.esiEligible; });
    const title = isPf ? 'Provident Fund (PF) Report' : 'Employee State Insurance (ESI) Report';
    const kpis = isPf ? [
      { label: 'PF Eligible Employees', value: tot.count + ' / ' + rows.length, sub: data.run ? 'Run ' + data.run.id : 'Live preview', tone: 'blue', icon: 'users' },
      { label: 'Employee PF', value: cr(tot.ee), sub: ps(tot.ee), tone: 'indigo', icon: 'shield' },
      { label: 'Employer PF', value: cr(tot.er), sub: 'EPS ' + ps(tot.eps), tone: 'violet', icon: 'building' },
      { label: 'Employer EPF (Balance)', value: cr(tot.epf), sub: 'PF wage base ' + ps(tot.wage), tone: 'teal', icon: 'wallet' }
    ] : [
      { label: 'ESI Eligible Employees', value: tot.count + ' / ' + rows.length, sub: data.run ? 'Run ' + data.run.id : 'Live preview', tone: 'blue', icon: 'users' },
      { label: 'Employee ESI', value: cr(tot.ee), sub: ps(tot.ee), tone: 'indigo', icon: 'activity' },
      { label: 'Employer ESI', value: cr(tot.er), sub: ps(tot.er), tone: 'green', icon: 'building' },
      { label: 'ESI Wage Base', value: cr(tot.wage), sub: 'Eligible gross wages', tone: 'teal', icon: 'wallet' }
    ];
    const pie = isPf ? [{ label: 'Employee PF', value: tot.ee, color: '#2563EB' }, { label: 'Employer EPS', value: tot.eps, color: '#7C3AED' }, { label: 'Employer EPF', value: tot.epf, color: '#4338CA' }] : [{ label: 'Employee ESI', value: tot.ee, color: '#0E7490' }, { label: 'Employer ESI', value: tot.er, color: '#059669' }];
    const columns = isPf ? [{ label: 'Code', weight: 0.75 }, { label: 'Employee', weight: 1.5 }, { label: 'Department', weight: 1.15 }, { label: 'Basic', weight: 0.95, align: 'right' }, { label: 'PF Wage', weight: 0.95, align: 'right' }, { label: 'Employee PF', weight: 0.95, align: 'right' }, { label: 'Employer PF', weight: 0.95, align: 'right' }, { label: 'EPS', weight: 0.8, align: 'right' }, { label: 'Employer EPF', weight: 0.9, align: 'right' }, { label: 'Eligible', weight: 0.7 }]
      : [{ label: 'Code', weight: 0.75 }, { label: 'Employee', weight: 1.5 }, { label: 'Department', weight: 1.15 }, { label: 'Gross Salary', weight: 1.05, align: 'right' }, { label: 'ESI Wage', weight: 1, align: 'right' }, { label: 'Employee ESI', weight: 1, align: 'right' }, { label: 'Employer ESI', weight: 1, align: 'right' }, { label: 'Eligible', weight: 0.75 }];
    const tableRows = isPf ? eligible.map(function (r) { return [r.code, r.name, r.dept, ps(r.basic), ps(r.pfWage), ps(r.pfEe), ps(r.pfEr), ps(r.eps), ps(r.epf), 'Yes']; }) : eligible.map(function (r) { return [r.code, r.name, r.dept, ps(r.gross), ps(r.esiWage), ps(r.esiEe), ps(r.esiEr), 'Yes']; });
    const totalRow = isPf ? ['Total', tot.count + ' eligible', '', '', ps(tot.wage), ps(tot.ee), ps(tot.er), ps(tot.eps), ps(tot.epf), ''] : ['Total', tot.count + ' eligible', '', '', ps(tot.wage), ps(tot.ee), ps(tot.er), ''];
    return {
      title: title, subtitle: co.name + ' · ' + U.monthLabel(month) + (data.run ? ' · Run ' + data.run.id : ' · Live preview'), month: month, banner: data.run ? '' : 'No payroll run exists for ' + U.monthLabel(month) + '. Contributions are a live preview using the current statutory configuration and employee data.',
      kpis: kpis, chartTitle: (isPf ? 'PF' : 'ESI') + ' Contribution Split', chartSub: 'Only eligible employees are included · demo statutory assumptions',
      chart: (tot.ee + tot.er) > 0 ? Charts.donut(pie, { centerValue: cr(tot.ee + tot.er), centerLabel: 'Total', format: function (v) { return ps(v); }, ariaLabel: title + ' contribution split' }) : '<div class="chart-empty"><div class="muted small">No eligible contributions for ' + U.monthLabel(month) + '.</div></div>',
      columns: columns, rows: tableRows, totals: totalRow, emptyText: 'No eligible employees for ' + (isPf ? 'PF' : 'ESI') + ' in ' + U.monthLabel(month) + '.',
      note: (isPf ? 'PF wage = lower of Basic and the demo wage ceiling (when capping is enabled). Employer PF = EPS + employer EPF. ' : 'ESI applies when gross is at or below the demo eligibility limit; contributions are rounded up to the next rupee (demo convention). ') + 'These are demo statutory assumptions — verify current EPFO/ESIC rules before production use.'
    };
  }

  function buildLeave(co) {
    const s = App.state; const emps = {}; activeEmps(co).forEach(function (e) { emps[e.id] = e; });
    const leaves = (s.leaves || []).filter(function (l) { return l.companyId === co.id; });
    const byEmp = {}; const typeDays = { CASUAL: 0, SICK: 0, EARNED: 0, UNPAID: 0 };
    leaves.forEach(function (l) {
      if (!byEmp[l.employeeId]) byEmp[l.employeeId] = { emp: emps[l.employeeId] || { name: 'Archived / removed employee', empCode: l.empCode || '—', departmentId: '' }, total: 0, approved: 0, pending: 0, rejected: 0, days: 0, unpaid: 0, types: { CASUAL: 0, SICK: 0, EARNED: 0, UNPAID: 0 } };
      const g = byEmp[l.employeeId]; g.total++; if (l.status === 'APPROVED') { g.approved++; g.days += l.days || 0; g.types[l.type] = (g.types[l.type] || 0) + (l.days || 0); typeDays[l.type] = (typeDays[l.type] || 0) + (l.days || 0); if (l.type === 'UNPAID') g.unpaid += l.days || 0; } else if (l.status === 'PENDING') g.pending++; else g.rejected++;
    });
    const depts = deptMap(co); const list = Object.keys(byEmp).map(function (k) { return byEmp[k]; }).sort(function (a, b) { return b.days - a.days; });
    const totApprovedDays = typeDays.CASUAL + typeDays.SICK + typeDays.EARNED + typeDays.UNPAID;
    return {
      title: 'Leave Report', subtitle: 'Leave utilisation and request status for ' + co.name, month: U.monthKey(new Date()),
      kpis: [{ label: 'Total Requests', value: String(leaves.length), sub: list.length + ' employees with requests', tone: 'blue', icon: 'leave' }, { label: 'Pending Requests', value: String(leaves.filter(function (l) { return l.status === 'PENDING'; }).length), sub: 'Awaiting review', tone: 'amber', icon: 'clock' }, { label: 'Approved Leave Days', value: String(totApprovedDays), sub: 'All approved requests', tone: 'green', icon: 'checkCircle' }, { label: 'Approved Unpaid Days', value: String(typeDays.UNPAID), sub: 'Treated as LOP in payroll', tone: 'rose', icon: 'wallet' }],
      chartTitle: 'Approved Leave Days by Type', chartSub: 'All approved leave requests recorded for the company',
      chart: totApprovedDays > 0 ? Charts.donut([{ label: 'Casual Leave', value: typeDays.CASUAL, color: '#2563EB' }, { label: 'Sick Leave', value: typeDays.SICK, color: '#7C3AED' }, { label: 'Earned Leave', value: typeDays.EARNED, color: '#0E7490' }, { label: 'Unpaid Leave', value: typeDays.UNPAID, color: '#D97706' }], { centerValue: totApprovedDays, centerLabel: 'Approved days', ariaLabel: 'Approved leave days by type' }) : '<div class="chart-empty"><div class="muted small">No approved leave yet. Approve leave requests to populate this chart.</div></div>',
      columns: [{ label: 'Code', weight: 0.75 }, { label: 'Employee', weight: 1.6 }, { label: 'Department', weight: 1.2 }, { label: 'Requests', weight: 0.7, align: 'right' }, { label: 'Approved', weight: 0.7, align: 'right' }, { label: 'Pending', weight: 0.65, align: 'right' }, { label: 'Rejected', weight: 0.7, align: 'right' }, { label: 'Approved Days', weight: 0.9, align: 'right' }, { label: 'Unpaid (LOP) Days', weight: 0.95, align: 'right' }],
      rows: list.map(function (g) { return [g.emp.empCode || '—', g.emp.name, depts[g.emp.departmentId] || '—', g.total, g.approved, g.pending, g.rejected, g.days, g.unpaid]; }),
      totals: ['Total', list.length + ' employees', '', leaves.length, list.reduce(function (a, g) { return a + g.approved; }, 0), list.reduce(function (a, g) { return a + g.pending; }, 0), list.reduce(function (a, g) { return a + g.rejected; }, 0), totApprovedDays, typeDays.UNPAID],
      emptyText: 'No leave requests recorded for this company yet.', note: 'Approved paid leave marks attendance as Paid Leave (no LOP). Approved unpaid leave marks attendance as Unpaid Leave and reduces payable days in payroll.'
    };
  }

  function buildExpenditure(co) {
    const s = App.state; const curMonth = U.monthKey(new Date()); const months = U.lastMonths(6, curMonth);
    const runs = (s.payrollRuns || []).filter(function (r) { return r.companyId === co.id; });
    const rows = months.map(function (m) {
      const list = runs.filter(function (r) { return r.month === m; });
      const pick = list.sort(function (a, b) { const rank = { LOCKED: 0, APPROVED: 1, REVIEWED: 2, DRAFT: 3 }; return (rank[a.status] || 9) - (rank[b.status] || 9) || String(b.createdAt).localeCompare(String(a.createdAt)); })[0];
      if (!pick) return { month: m, run: null, label: UI.runLabel ? '' : '', employees: 0, gross: 0, ded: 0, net: 0, pfEr: 0, esiEr: 0, ctc: 0 };
      const t = pick.totals || {};
      return { month: m, run: pick, employees: pick.employeeCount || 0, gross: t.grossPaise || 0, ded: t.deductionsPaise || 0, net: t.netPaise || 0, pfEr: t.employerPfPaise || 0, esiEr: t.employerEsiPaise || 0, ctc: t.ctcPaise || 0 };
    });
    const total = rows.reduce(function (a, r) { a.gross += r.gross; a.ded += r.ded; a.net += r.net; a.pfEr += r.pfEr; a.esiEr += r.esiEr; a.ctc += r.ctc; return a; }, { gross: 0, ded: 0, net: 0, pfEr: 0, esiEr: 0, ctc: 0 });
    const withRuns = rows.filter(function (r) { return r.run; }); const avg = withRuns.length ? Math.round(total.net / withRuns.length) : 0;
    const latest = rows.slice().reverse().filter(function (r) { return r.run; })[0];
    return {
      title: 'Salary Expenditure Report', subtitle: co.name + ' · Last 6 months (' + U.monthShortLabel(months[0]) + ' – ' + U.monthShortLabel(curMonth) + ')', month: curMonth,
      kpis: [{ label: '6-Month Net Payroll', value: cr(total.net), sub: ps(total.net), tone: 'green', icon: 'wallet' }, { label: 'Average Monthly Net', value: cr(avg), sub: withRuns.length + ' month(s) with payroll runs', tone: 'blue', icon: 'trendingUp' }, { label: 'Employer PF + ESI', value: cr(total.pfEr + total.esiEr), sub: 'PF ' + cr(total.pfEr) + ' · ESI ' + cr(total.esiEr), tone: 'violet', icon: 'shield' }, { label: 'Latest Run', value: latest ? U.monthShortLabel(latest.month) : 'None', sub: latest ? UI.runLabel[latest.run.status] + ' · ' + ph(latest.net) : 'No payroll run yet', tone: 'amber', icon: 'payroll' }],
      chartTitle: 'Monthly Net Salary Expenditure', chartSub: 'Net payroll from the latest run in each of the last 6 months', chart: withRuns.length ? Charts.area({ labels: rows.map(function (r) { return U.monthShortLabel(r.month); }), values: rows.map(function (r) { return r.net; }), width: 960, height: 250, format: function (v) { return ps(v); }, axisFormat: function (v) { return cr(v); }, color: '#059669', ariaLabel: 'Monthly net salary expenditure' }) : '<div class="chart-empty"><div class="muted small">No payroll runs found in the last 6 months.</div></div>',
      columns: [{ label: 'Month', weight: 1.1 }, { label: 'Run ID', weight: 1.1 }, { label: 'Status', weight: 0.8 }, { label: 'Employees', weight: 0.7, align: 'right' }, { label: 'Gross Earnings', weight: 1.05, align: 'right' }, { label: 'Deductions', weight: 1, align: 'right' }, { label: 'Net Payroll', weight: 1.05, align: 'right' }, { label: 'Employer PF', weight: 0.95, align: 'right' }, { label: 'Employer ESI', weight: 0.9, align: 'right' }, { label: 'Total CTC', weight: 1.05, align: 'right' }],
      rows: rows.map(function (r) { return r.run ? [U.monthLabel(r.month), r.run.id, UI.runLabel[r.run.status], r.employees, ps(r.gross), ps(r.ded), ps(r.net), ps(r.pfEr), ps(r.esiEr), ps(r.ctc)] : [U.monthLabel(r.month), '—', 'No run', 0, ps(0), ps(0), ps(0), ps(0), ps(0), ps(0)]; }),
      totals: ['Total', '', '', withRuns.reduce(function (a, r) { return a + r.employees; }, 0), ps(total.gross), ps(total.ded), ps(total.net), ps(total.pfEr), ps(total.esiEr), ps(total.ctc)],
      note: 'Salary expenditure uses stored payroll run totals. Where multiple runs exist for a month, locked runs take priority over approved, reviewed and draft runs. Total CTC = gross + employer PF + employer ESI. Employer contributions are not part of net pay.'
    };
  }
  function ph(paise) { return U.formatCompactINR(paise || 0); }

  function buildReport(co, type, month) {
    if (type === 'employee') return buildEmployee(co);
    if (type === 'attendance') return buildAttendance(co, month);
    if (type === 'payroll') return buildPayroll(co, month);
    if (type === 'department') return buildDepartment(co, month);
    if (type === 'pf') return buildStat(co, month, 'pf');
    if (type === 'esi') return buildStat(co, month, 'esi');
    if (type === 'leave') return buildLeave(co);
    return buildExpenditure(co);
  }

  /* ---------------- Export helpers ---------------- */
  function exportCSV(co, rep) {
    const headers = rep.columns.map(function (c) { return c.label; });
    const rows = rep.rows.map(function (r) { return r.slice(); });
    if (rep.totals && rep.totals.length) rows.push(rep.totals.map(function (c, i) { return i === 0 || (i === 1 && typeof c === 'string' && c.indexOf('employees') !== -1) || (i === 1 && /eligible/.test(c)) ? c : c; }));
    const filename = U.safeFilename(rep.title) + '_' + U.safeFilename(co.name) + '_' + rep.month + '.csv';
    U.downloadCSV(filename, headers, rows);
    UI.toast(rep.title + ' CSV exported (' + rep.rows.length + ' rows).', 'success');
  }
  function exportPDF(co, rep) {
    try {
      const columns = rep.columns.map(function (c) { return { label: c.label, weight: c.weight || 1, align: c.align || 'left' }; });
      const bytes = NexaPDF.tableReport({
        brand: 'NexaHR', title: rep.title, subtitle: rep.subtitle,
        meta: ['Company: ' + co.name + ' (Company ID: ' + co.id + ')' + (co.isDemo ? '   |   DEMO DATA' : '') + '   |   Period: ' + U.monthLabel(rep.month || U.monthKey(new Date())), 'Generated from the NexaHR browser preview. Statutory figures use demo assumptions.'],
        columns: columns, rows: rep.rows, totals: rep.totals && rep.totals.length ? rep.totals : null, emptyText: rep.emptyText || 'No records found for the selected period.', note: rep.note || ''
      });
      const filename = U.safeFilename(rep.title) + '_' + U.safeFilename(co.name) + '_' + rep.month + '.pdf';
      NexaPDF.downloadPdf(filename, bytes);
      UI.toast(rep.title + ' PDF downloaded: ' + filename, 'success');
    } catch (e) { UI.toast('Could not generate report PDF: ' + e.message, 'error'); }
  }

  /* ---------------- View ---------------- */
  function render() {
    const co = App.company();
    if (!co) return App.noCompanyState('Reports & Analytics', 'Select or register a company workspace to generate reports.');
    const f = App.ui.reports; if (TYPES.every(function (t) { return t[0] !== f.type; })) f.type = 'employee';
    if (!f.month) f.month = U.monthKey(new Date());
    const monthSensitive = ['attendance', 'payroll', 'department', 'pf', 'esi'].indexOf(f.type) !== -1;
    const rep = buildReport(co, f.type, f.month);
    let h = '<div class="page"><div class="page-head"><div><h2>Reports &amp; Analytics</h2><p>Eight operational and statutory reports for ' + esc(co.name) + ', with CSV and PDF export.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="report-export-csv">' + Icon('download', 16) + 'Export CSV</button><button type="button" class="btn btn-primary" data-action="report-export-pdf">' + Icon('file', 16) + 'Export PDF</button></div></div>';
    h += '<div class="report-tabs">' + TYPES.map(function (t) { return '<button type="button" class="report-tab' + (f.type === t[0] ? ' active' : '') + '" data-action="report-type" data-type="' + t[0] + '">' + Icon(t[2], 15) + '<span>' + esc(t[1]) + '</span></button>'; }).join('') + '</div>';
    h += '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="report-month">Reporting month</label><input class="input" type="month" id="report-month" data-change="report-month" value="' + attr(f.month) + '"' + (monthSensitive ? '' : ' disabled') + '></div>' +
      '<span class="chip">' + Icon('book', 13) + esc(rep.title) + '</span><span class="bulk-spacer"></span><span class="muted small">' + (monthSensitive ? 'Period: ' + esc(U.monthLabel(f.month)) : 'Master-data report — month not applicable') + '</span></div>';
    if (rep.banner) h += UI.banner('warn', 'info', esc(rep.banner));
    h += '<div class="kpi-grid">' + rep.kpis.map(function (k) { return '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-' + k.tone + '">' + Icon(k.icon, 19) + '</span></div><div class="kpi-value">' + esc(k.value) + '</div><div class="kpi-label">' + esc(k.label) + '</div><div class="kpi-sub-line">' + esc(k.sub || '') + '</div></div>'; }).join('') + '</div>';
    h += '<div class="card"><div class="card-head"><div><h3>' + esc(rep.chartTitle) + '</h3><p>' + esc(rep.chartSub) + '</p></div><span class="chip">' + Icon('trendingUp', 13) + 'Visual analytics</span></div><div class="card-body chart-body">' + rep.chart + '</div></div>';
    h += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3>' + esc(rep.title) + '</h3><p>' + esc(rep.subtitle) + '</p></div><span class="chip">' + rep.rows.length + ' row' + (rep.rows.length === 1 ? '' : 's') + '</span></div><div class="card-body">';
    if (!rep.rows.length) h += UI.empty('reports', 'No data for this report', rep.emptyText || 'Process payroll or add records for this period, then run the report again.');
    else {
      h += '<div class="table-wrap"><table class="table responsive report-table"><thead><tr>' + rep.columns.map(function (c) { return '<th' + (c.align === 'right' ? ' style="text-align:right"' : '') + '>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>';
      rep.rows.forEach(function (r) { h += '<tr>' + rep.columns.map(function (c, i) { return '<td data-label="' + attr(c.label) + '"><div class="cell' + (c.align === 'right' ? ' cell-num' : '') + '">' + esc(r[i] == null ? '' : r[i]) + '</div></td>'; }).join('') + '</tr>'; });
      h += '</tbody>' + (rep.totals && rep.totals.length ? '<tfoot><tr>' + rep.columns.map(function (c, i) { return '<td' + (c.align === 'right' ? ' style="text-align:right"' : '') + '>' + esc(rep.totals[i] == null ? '' : rep.totals[i]) + '</td>'; }).join('') + '</tr></tfoot>' : '') + '</table></div>';
    }
    h += '<div class="muted small" style="margin-top:12px">' + Icon('info', 13) + ' ' + esc(rep.note || '') + '</div></div></div></div>';
    return h;
  }

  function click(action, el) {
    const co = App.company(); if (!co) return true; const f = App.ui.reports;
    if (action === 'report-type') { f.type = el.dataset.type; App.render(); App.scrollTop(); return true; }
    if (action === 'report-export-csv') { exportCSV(co, buildReport(co, f.type, f.month)); return true; }
    if (action === 'report-export-pdf') { exportPDF(co, buildReport(co, f.type, f.month)); return true; }
    return false;
  }
  function change(name, el) { if (name === 'report-month') { App.ui.reports.month = el.value || U.monthKey(new Date()); App.render(); return true; } return false; }

  global.ReportsView = { render: render, click: click, change: change, TYPES: TYPES, buildReport: buildReport };
})(window);
