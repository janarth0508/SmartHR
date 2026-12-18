/* NexaHR Preview — PF & ESI workspace: contributions, eligibility, effective-dated statutory configuration */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  function deptName(co, id) { const d = (App.state.departments || []).filter(function (x) { return x.companyId === co.id && x.id === id; })[0]; return d ? d.name : ''; }
  function configFor(co, month, run) {
    const s = App.state;
    if (run && run.statutoryConfigId) { const c = (s.statutoryConfigs || []).filter(function (x) { return x.id === run.statutoryConfigId; })[0]; if (c) return c; }
    return E.statutoryForMonth(s, month);
  }
  function rowsFor(co, month) {
    const s = App.state; const run = E.runForMonth(s, co.id, month);
    if (run) {
      return { source: 'run', run: run, rows: E.recordsForRun(s, run.id).map(function (r) {
        return { empCode: r.empCode, name: r.employeeName, dept: r.departmentName || '', basic: r.basicPaise || 0, gross: r.grossPaise || 0, structure: r.structureName || '', isDemo: r.isDemo,
          pfEligible: (r.pfEmployeePaise || 0) > 0 || (r.pfWagePaise || 0) > 0, pfWage: r.pfWagePaise || 0, pfEe: r.pfEmployeePaise || 0, pfEr: r.pfEmployerPaise || 0, eps: r.epsPaise || 0, epf: r.epfEmployerPaise != null ? r.epfEmployerPaise : Math.max(0, (r.pfEmployerPaise || 0) - (r.epsPaise || 0)),
          esiEligible: (r.esiEmployeePaise || 0) > 0 || (r.esiWagePaise || 0) > 0, esiWage: r.esiWagePaise || 0, esiEe: r.esiEmployeePaise || 0, esiEr: r.esiEmployerPaise || 0, pt: r.ptPaise || 0 };
      }) };
    }
    const preview = E.previewPayroll(s, co, month);
    return { source: 'preview', run: null, rows: preview.map(function (p) {
      const r = p.result;
      return { empCode: p.employee.empCode, name: p.employee.name, dept: deptName(co, p.employee.departmentId), basic: r.basicPaise, gross: r.grossPaise, structure: p.structure.name, isDemo: p.employee.isDemo,
        pfEligible: r.pfEligible, pfWage: r.pfWagePaise, pfEe: r.pfEmployeePaise, pfEr: r.pfEmployerPaise, eps: r.epsPaise, epf: r.epfEmployerPaise,
        esiEligible: r.esiEligible, esiWage: r.esiWagePaise, esiEe: r.esiEmployeePaise, esiEr: r.esiEmployerPaise, pt: r.ptPaise };
    }) };
  }
  function rate(v) { return (Number(v) || 0).toFixed(2).replace(/\.00$/, '') + '%'; }

  function render() {
    const s = App.state, co = App.company(), f = App.ui.pfwu;
    if (!co) return App.noCompanyState('PF & ESI', 'Select or register a company workspace to view provident fund and ESI contributions.');
    const month = f.month || U.monthKey(new Date());
    const data = rowsFor(co, month); const rows = data.rows; const cfg = configFor(co, month, data.run);
    const totals = { eePf: 0, erPf: 0, eps: 0, epf: 0, eeEsi: 0, erEsi: 0, pt: 0, pfWage: 0, esiWage: 0, pfCount: 0, esiCount: 0 };
    rows.forEach(function (r) {
      totals.eePf += r.pfEe; totals.erPf += r.pfEr; totals.eps += r.eps; totals.epf += r.epf; totals.eeEsi += r.esiEe; totals.erEsi += r.esiEr; totals.pt += r.pt; totals.pfWage += r.pfWage; totals.esiWage += r.esiWage;
      if (r.pfEligible) totals.pfCount++; if (r.esiEligible) totals.esiCount++;
    });
    const canConfig = App.ui.role === 'SUPER_ADMIN';
    const configs = (s.statutoryConfigs || []).slice().sort(function (a, b) { return String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)); });

    let h = '<div class="page"><div class="page-head"><div><h2>PF &amp; ESI</h2><p>Provident Fund, EPS and Employee State Insurance contributions for ' + esc(co.name) + ' · ' + esc(U.monthLabel(month)) + '.</p></div>' +
      '<div class="page-actions">' + (canConfig ? '<button type="button" class="btn btn-primary" data-action="pf-add-config">' + Icon('plus', 16) + 'Add Statutory Version</button>' : '') + '</div></div>';
    h += UI.banner('warn', 'alert', '<b>Demo statutory assumptions — not verified legal rates.</b> Current version <b>' + esc(cfg.id) + '</b> (effective from ' + esc(U.dateLabel(cfg.effectiveFrom)) + '): PF ' + rate(cfg.pfEmployeeRate) + ' employee + ' + rate(cfg.pfEmployerRate) + ' employer, EPS ' + rate(cfg.epsRate) + ' of PF wage, ' + (cfg.pfCapAtCeiling ? 'PF wage capped at ' + esc(U.formatPaise(cfg.pfWageCeilingPaise, { decimals: false })) : 'no PF wage ceiling') + '; ESI ' + rate(cfg.esiEmployeeRate) + ' employee + ' + rate(cfg.esiEmployerRate) + ' employer when gross ≤ ' + esc(U.formatPaise(cfg.esiWageLimitPaise, { decimals: false })) + '; PT ' + esc(U.formatPaise(cfg.ptAmountPaise, { decimals: false })) + ' when gross ≥ ' + esc(U.formatPaise(cfg.ptThresholdPaise, { decimals: false })) + '. PF is computed on employee Basic Salary (eligible structures only) and ESI is rounded up to the next rupee (demo convention). Verify current EPFO/ESIC rules and state Professional Tax before production use.');

    h += '<div class="toolbar toolbar-wrap"><div class="field-inline"><label for="pf-month">Contribution month</label><input class="input" type="month" id="pf-month" data-change="pf-month" value="' + attr(month) + '"></div>' +
      '<span class="chip">' + Icon(data.run ? 'lock' : 'eye', 13) + (data.run ? 'Source: ' + esc(data.run.id) + ' records · ' + esc(UI.runLabel[data.run.status]) : 'Source: live payroll preview (not yet processed)') + '</span>' +
      '<span class="bulk-spacer"></span><button type="button" class="btn btn-secondary btn-sm" data-action="pf-export-csv">' + Icon('download', 15) + 'Export PF &amp; ESI CSV</button></div>';

    h += '<div class="kpi-grid kpi-grid-6">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('shield', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(totals.eePf)) + '</div><div class="kpi-label">Employee PF (' + rate(cfg.pfEmployeeRate) + ')</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-indigo">' + Icon('building', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(totals.erPf)) + '</div><div class="kpi-label">Employer PF (' + rate(cfg.pfEmployerRate) + ')</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-violet">' + Icon('award', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(totals.eps)) + '</div><div class="kpi-label">EPS (' + rate(cfg.epsRate) + ') · EPF ' + esc(U.formatPaise(totals.epf)) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-teal">' + Icon('activity', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(totals.eeEsi)) + '</div><div class="kpi-label">Employee ESI (' + rate(cfg.esiEmployeeRate) + ')</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('wallet', 19) + '</span></div><div class="kpi-value">' + esc(U.formatPaise(totals.erEsi)) + '</div><div class="kpi-label">Employer ESI (' + rate(cfg.esiEmployerRate) + ')</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-amber">' + Icon('users', 19) + '</span></div><div class="kpi-value" style="font-size:21px">' + totals.pfCount + ' <span class="muted" style="font-weight:500;font-size:13px">PF</span> · ' + totals.esiCount + ' <span class="muted" style="font-weight:500;font-size:13px">ESI</span></div><div class="kpi-label">Eligible Employees (of ' + rows.length + ')</div></div></div>';

    if (!rows.length) {
      h += '<div class="card">' + UI.empty('shield', 'No contribution data for ' + U.monthLabel(month), 'Add active employees with salary structures, or choose another month.', '<button type="button" class="btn btn-primary" data-action="nav" data-page="employees">Go to Employees</button>') + '</div></div>';
      return h;
    }

    /* Aggregated contribution summary */
    const pieItems = [
      { label: 'Employee PF', value: totals.eePf, color: '#2563EB' }, { label: 'Employer PF (EPS + EPF)', value: totals.erPf, color: '#4338CA' },
      { label: 'Employee ESI', value: totals.eeEsi, color: '#0E7490' }, { label: 'Employer ESI', value: totals.erEsi, color: '#059669' }, { label: 'Professional Tax', value: totals.pt, color: '#D97706' }
    ].filter(function (x) { return x.value > 0; });
    const totalStat = totals.eePf + totals.erPf + totals.eeEsi + totals.erEsi + totals.pt;
    h += '<div class="pf-top"><div class="card"><div class="card-head"><div><h3>Contribution Summary</h3><p>Aggregated statutory contributions for ' + esc(U.monthLabel(month)) + '</p></div><span class="chip">' + Icon('shield', 13) + 'Total ' + esc(U.formatPaise(totalStat)) + '</span></div><div class="card-body">' +
      '<div class="summary-table"><div><span>PF wage base (capped)</span><b>' + esc(U.formatPaise(totals.pfWage)) + '</b></div><div><span>Employee PF</span><b>' + esc(U.formatPaise(totals.eePf)) + '</b></div><div><span>Employer PF</span><b>' + esc(U.formatPaise(totals.erPf)) + '</b></div>' +
      '<div class="sub-row"><span>Employer EPS (' + rate(cfg.epsRate) + ')</span><b>' + esc(U.formatPaise(totals.eps)) + '</b></div><div class="sub-row"><span>Employer EPF (balance)</span><b>' + esc(U.formatPaise(totals.epf)) + '</b></div>' +
      '<div><span>ESI wage base</span><b>' + esc(U.formatPaise(totals.esiWage)) + '</b></div><div><span>Employee ESI</span><b>' + esc(U.formatPaise(totals.eeEsi)) + '</b></div><div><span>Employer ESI</span><b>' + esc(U.formatPaise(totals.erEsi)) + '</b></div><div><span>Professional Tax</span><b>' + esc(U.formatPaise(totals.pt)) + '</b></div>' +
      '<div class="sum-total"><span>Total statutory outflow (employee + employer)</span><b>' + esc(U.formatPaise(totalStat)) + '</b></div><div class="sum-total"><span>Employer share only</span><b>' + esc(U.formatPaise(totals.erPf + totals.erEsi)) + '</b></div></div></div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Contribution Split</h3><p>Share of total statutory contributions</p></div></div><div class="card-body chart-body">' + (pieItems.length ? Charts.donut(pieItems, { centerValue: U.formatCompactINR(totalStat), centerLabel: 'Total', format: function (v) { return U.formatPaise(v, { decimals: false }); }, ariaLabel: 'Statutory contribution split' }) : '<div class="chart-empty"><div class="muted small">Contributions are zero for this month. Check statutory toggles, employee exemptions or wage limits.</div></div>') + '</div></div></div>';

    /* PF table */
    h += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3>Provident Fund Contributions</h3><p>Employee PF, employer PF, EPS and employer EPF per employee · ' + esc(U.monthLabel(month)) + '</p></div><span class="chip">' + totals.pfCount + ' eligible</span></div><div class="card-body">' +
      '<div class="table-wrap"><table class="table responsive"><thead><tr><th>Employee</th><th>Basic Salary</th><th>PF Wage</th><th>Employee PF</th><th>Employer PF</th><th>EPS</th><th>EPF (Employer)</th><th>Status</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(r.name, '', 'sm') + '<div><div class="entity-name">' + esc(r.name) + '</div><div class="entity-sub"><span class="mono">' + esc(r.empCode) + '</span> · ' + esc(r.dept) + '</div></div></div></div></td>' +
        '<td data-label="Basic Salary"><div class="cell">' + esc(U.formatPaise(r.basic)) + '</div></td>' +
        '<td data-label="PF Wage"><div class="cell">' + esc(U.formatPaise(r.pfWage)) + '</div></td>' +
        '<td data-label="Employee PF"><div class="cell"><b>' + esc(U.formatPaise(r.pfEe)) + '</b></div></td>' +
        '<td data-label="Employer PF"><div class="cell">' + esc(U.formatPaise(r.pfEr)) + '</div></td>' +
        '<td data-label="EPS"><div class="cell">' + esc(U.formatPaise(r.eps)) + '</div></td>' +
        '<td data-label="EPF (Employer)"><div class="cell">' + esc(U.formatPaise(r.epf)) + '</div></td>' +
        '<td data-label="Status"><div class="cell">' + (r.pfEligible ? UI.badge('Eligible', 'green') : UI.badge('Not eligible / exempt', 'slate')) + '</div></td></tr>';
    });
    h += '</tbody><tfoot><tr><td><b>Total</b></td><td>—</td><td><b>' + esc(U.formatPaise(totals.pfWage)) + '</b></td><td><b>' + esc(U.formatPaise(totals.eePf)) + '</b></td><td><b>' + esc(U.formatPaise(totals.erPf)) + '</b></td><td><b>' + esc(U.formatPaise(totals.eps)) + '</b></td><td><b>' + esc(U.formatPaise(totals.epf)) + '</b></td><td></td></tr></tfoot></table></div></div></div>';

    /* ESI table */
    h += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3>Employee State Insurance Contributions</h3><p>Eligible when monthly gross is at or below ' + esc(U.formatPaise(cfg.esiWageLimitPaise, { decimals: false })) + ' (demo limit) · ' + esc(U.monthLabel(month)) + '</p></div><span class="chip">' + totals.esiCount + ' eligible</span></div><div class="card-body">' +
      '<div class="table-wrap"><table class="table responsive"><thead><tr><th>Employee</th><th>Gross Salary</th><th>ESI Wage</th><th>Employee ESI</th><th>Employer ESI</th><th>Status</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(r.name, '', 'sm') + '<div><div class="entity-name">' + esc(r.name) + '</div><div class="entity-sub"><span class="mono">' + esc(r.empCode) + '</span> · ' + esc(r.dept) + '</div></div></div></div></td>' +
        '<td data-label="Gross Salary"><div class="cell">' + esc(U.formatPaise(r.gross)) + '</div></td>' +
        '<td data-label="ESI Wage"><div class="cell">' + esc(U.formatPaise(r.esiWage)) + '</div></td>' +
        '<td data-label="Employee ESI"><div class="cell"><b>' + esc(U.formatPaise(r.esiEe)) + '</b></div></td>' +
        '<td data-label="Employer ESI"><div class="cell">' + esc(U.formatPaise(r.esiEr)) + '</div></td>' +
        '<td data-label="Status"><div class="cell">' + (r.esiEligible ? UI.badge('Eligible', 'green') : UI.badge('Above limit / exempt', 'slate')) + '</div></td></tr>';
    });
    h += '</tbody><tfoot><tr><td><b>Total</b></td><td>—</td><td><b>' + esc(U.formatPaise(totals.esiWage)) + '</b></td><td><b>' + esc(U.formatPaise(totals.eeEsi)) + '</b></td><td><b>' + esc(U.formatPaise(totals.erEsi)) + '</b></td><td></td></tr></tfoot></table></div></div></div>';

    /* Config versions */
    h += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3>Statutory Configuration Versions</h3><p>Effective-dated rates, wage definitions and limits. Processed payroll keeps its own snapshot; new versions apply only to payroll months ending on or after the effective date.</p></div>' +
      (canConfig ? '<button type="button" class="btn btn-primary btn-sm" data-action="pf-add-config">' + Icon('plus', 15) + 'Add Effective-Dated Version</button>' : '<span class="chip">' + Icon('lock', 13) + 'Platform Super Admin only</span>') + '</div><div class="card-body"><div class="table-wrap"><table class="table responsive"><thead><tr><th>Effective From</th><th>Version</th><th>Rates</th><th>Limits</th><th>Configured</th><th style="text-align:right">View</th></tr></thead><tbody>';
    configs.forEach(function (c) {
      const cur = c.id === cfg.id;
      h += '<tr><td data-label="Effective From"><div class="cell"><span class="strong">' + esc(U.dateLabel(c.effectiveFrom)) + '</span> ' + (cur ? UI.badge('Used here', 'green') : (c.effectiveFrom > U.monthEndISO(month) ? UI.badge('Future', 'blue') : UI.badge('Superseded', 'slate'))) + '</div></td>' +
        '<td data-label="Version"><div class="cell"><span class="mono">' + esc(c.id) + '</span></div></td>' +
        '<td data-label="Rates"><div class="cell"><div class="sub" style="margin-top:0">PF ' + rate(c.pfEmployeeRate) + ' + ' + rate(c.pfEmployerRate) + ' · EPS ' + rate(c.epsRate) + '</div><div class="sub">ESI ' + rate(c.esiEmployeeRate) + ' + ' + rate(c.esiEmployerRate) + '</div></div></td>' +
        '<td data-label="Limits"><div class="cell"><div class="sub" style="margin-top:0">PF ceiling ' + esc(U.formatPaise(c.pfWageCeilingPaise, { decimals: false })) + (c.pfCapAtCeiling ? ' (cap)' : ' (no cap)') + '</div><div class="sub">ESI limit ' + esc(U.formatPaise(c.esiWageLimitPaise, { decimals: false })) + ' · PT ' + esc(U.formatPaise(c.ptAmountPaise, { decimals: false })) + '</div></div></td>' +
        '<td data-label="Configured"><div class="cell"><div class="sub" style="margin-top:0">' + esc(c.note || '—') + '</div></div></td>' +
        '<td data-label="View"><div class="cell cell-actions"><div class="table-actions"><button type="button" class="icon-btn" title="View version" aria-label="View statutory version" data-action="stat-view" data-id="' + attr(c.id) + '">' + Icon('eye', 16) + '</button></div></div></td></tr>';
    });
    h += '</tbody></table></div></div></div></div>';
    return h;
  }

  function click(action, el) {
    if (action === 'pf-add-config') { if (App.ui.role !== 'SUPER_ADMIN') { UI.toast('Only the Platform Super Admin can change statutory configurations.', 'error'); return true; } StatConfigView.openModal(); return true; }
    if (action === 'pf-export-csv') {
      const co = App.company(); if (!co) return true; const month = App.ui.pfwu.month || U.monthKey(new Date()); const data = rowsFor(co, month);
      const rows = data.rows.map(function (r) { return [r.empCode, r.name, r.dept, month, U.paiseToPlain(r.basic), U.paiseToPlain(r.gross), r.pfEligible ? 'Yes' : 'No', U.paiseToPlain(r.pfWage), U.paiseToPlain(r.pfEe), U.paiseToPlain(r.pfEr), U.paiseToPlain(r.eps), U.paiseToPlain(r.epf), r.esiEligible ? 'Yes' : 'No', U.paiseToPlain(r.esiWage), U.paiseToPlain(r.esiEe), U.paiseToPlain(r.esiEr), U.paiseToPlain(r.pt)]; });
      U.downloadCSV('PF-ESI_' + U.safeFilename(co.name) + '_' + month + '.csv', ['Employee ID', 'Employee Name', 'Department', 'Month', 'Basic (INR)', 'Gross (INR)', 'PF Eligible', 'PF Wage (INR)', 'Employee PF (INR)', 'Employer PF (INR)', 'EPS (INR)', 'Employer EPF (INR)', 'ESI Eligible', 'ESI Wage (INR)', 'Employee ESI (INR)', 'Employer ESI (INR)', 'Professional Tax (INR)'], rows);
      UI.toast('PF & ESI contribution CSV exported (' + rows.length + ' employees).', 'success'); return true;
    }
    return false;
  }
  function change(name, el) { if (name === 'pf-month') { App.ui.pfwu.month = el.value || U.monthKey(new Date()); App.render(); return true; } return false; }

  global.StatutoryView = { render: render, click: click, change: change, rowsFor: rowsFor };
})(window);
