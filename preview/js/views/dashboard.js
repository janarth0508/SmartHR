/* NexaHR Preview — Platform Super Admin dashboard */
(function (global) {
  'use strict';
  const U = global.U;
  const attr = U.attr;

  function kpi(icon, tone, label, value, sub) {
    return '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-' + tone + '">' + Icon(icon, 19) + '</span>' +
      (sub ? '<span class="kpi-sub">' + sub + '</span>' : '') + '</div><div class="kpi-value">' + value + '</div><div class="kpi-label">' + U.esc(label) + '</div></div>';
  }
  function chartEmpty(text, btn) {
    return '<div class="chart-empty"><div class="empty-icon">' + Icon('reports', 22) + '</div><div class="empty-mini-title">No chart data yet</div><div class="muted small">' + U.esc(text || 'Register a company or load demo data to populate this chart.') + '</div>' +
      (btn ? '<button type="button" class="btn btn-soft btn-sm" data-action="data-load-demo" style="margin-top:10px">' + Icon('sparkles', 15) + 'Load Demo Data</button>' : '') + '</div>';
  }

  function companyPrice(state, planId) {
    const p = (state.plans || []).filter(function (x) { return x.id === planId || x.code === planId; })[0];
    return p ? Number(p.priceMonthlyPaise) || 0 : 0;
  }
  function planName(state, planId) {
    const p = (state.plans || []).filter(function (x) { return x.id === planId || x.code === planId; })[0];
    return p ? p.name : '—';
  }
  function auditIcon(category) {
    const map = { Company: 'building', Employee: 'users', Department: 'departments', Attendance: 'attendance', Leave: 'leave', 'Salary Structure': 'structure', Payroll: 'payroll', User: 'usersCog', Plan: 'plans', Settings: 'settings', Statutory: 'shield', Data: 'database' };
    return map[category] || 'activity';
  }

  function hero() {
    return '<section class="hero-card">' +
      '<div class="hero-glow"></div><div class="hero-copy"><span class="hero-eyebrow">' + Icon('sparkles', 14) + ' Welcome to NexaHR</span>' +
      '<h2>Smart Workforce.<br>Smarter Payroll.</h2>' +
      '<p>Your multi-company HR &amp; payroll platform is ready. Load a clearly tagged demo dataset to explore every module, or register your first real company workspace.</p>' +
      '<div class="hero-actions"><button type="button" class="btn btn-hero" data-action="data-load-demo">' + Icon('sparkles', 17) + 'Load Demo Data</button>' +
      '<button type="button" class="btn btn-hero-ghost" data-action="company-add">' + Icon('plus', 17) + 'Register First Company</button>' +
      '<button type="button" class="btn btn-hero-ghost" data-action="data-restore">' + Icon('upload', 17) + 'Restore Backup</button></div>' +
      '<div class="hero-note">' + Icon('info', 14) + ' Sample data is never loaded automatically. Every demo company and employee is marked DEMO.</div></div>' +
      '<div class="hero-panel"><div class="hero-panel-title">What you can explore</div>' +
      ['Platform analytics & multi-company management', 'Employees, departments & document records', 'Attendance, leave & monthly summaries', 'Salary structures & decimal-safe payroll', 'PF, ESI & effective-dated statutory settings', 'PDF payslips, reports, users & audit logs'].map(function (t) {
        return '<div class="hero-feature">' + Icon('checkCircle', 16) + '<span>' + U.esc(t) + '</span></div>';
      }).join('') + '</div></section>';
  }

  function render() {
    const s = App.state, ui = App.ui;
    const companies = s.companies || [];
    const plans = s.plans || [];
    const active = companies.filter(function (c) { return c.status === 'ACTIVE'; });
    const trial = companies.filter(function (c) { return c.status === 'TRIAL'; });
    const suspended = companies.filter(function (c) { return c.status === 'SUSPENDED'; });
    const employees = (s.employees || []).filter(function (e) { return !e.archived; });
    const curMonth = U.monthKey(new Date());
    const months = U.lastMonths(6, curMonth);

    const activeMrr = active.reduce(function (a, c) { return a + companyPrice(s, c.planId); }, 0);
    const approvedRunIds = {}; const approvedRuns = [];
    (s.payrollRuns || []).forEach(function (r) { if (r.status === 'APPROVED' || r.status === 'LOCKED') { approvedRunIds[r.id] = true; approvedRuns.push(r); } });
    let processedNet = 0, processedGross = 0;
    (s.payrollRecords || []).forEach(function (rec) { if (approvedRunIds[rec.runId]) { processedNet += rec.netPaise || 0; processedGross += rec.grossPaise || 0; } });

    let h = '<div class="page">';
    h += '<div class="page-head"><div><h2>Platform Dashboard</h2><p>Overview of every company, subscription and payroll processed on ' + U.esc(s.platform.name || 'NexaHR') + '.</p></div>' +
      '<div class="page-actions">' +
      (companies.length ? '<button type="button" class="btn btn-secondary" data-action="data-center">' + Icon('database', 16) + 'Data Center</button>' : '') +
      '<button type="button" class="btn btn-primary" data-action="company-add">' + Icon('plus', 16) + 'Register Company</button></div></div>';

    if (!companies.length) h += hero();

    h += '<div class="kpi-grid">' +
      kpi('building', 'blue', 'Total Companies', U.formatNumber(companies.length), 'All workspaces') +
      kpi('checkCircle', 'green', 'Active Companies', U.formatNumber(active.length), 'Paid / active accounts') +
      kpi('clock', 'amber', 'Trial Companies', U.formatNumber(trial.length), trial.length ? 'In trial period' : 'No active trials') +
      kpi('lock', 'red', 'Suspended Companies', U.formatNumber(suspended.length), suspended.length ? 'Workspace read-only' : 'None suspended') +
      kpi('users', 'indigo', 'Total Employees', U.formatNumber(employees.length), 'Across all companies') +
      kpi('usersCog', 'cyan', 'Total Platform Users', U.formatNumber((s.users || []).length), 'Admins, HR, payroll & staff') +
      kpi('plans', 'violet', 'Monthly Subscription Revenue', U.formatCompactINR(activeMrr), U.esc(U.formatPaise(activeMrr)) + ' / month') +
      kpi('payroll', 'teal', 'Total Payroll Processed', U.formatCompactINR(processedNet), U.esc(U.formatPaise(processedNet, { decimals: false })) + ' net · ' + approvedRuns.length + ' run' + (approvedRuns.length === 1 ? '' : 's')) +
      '</div>';

    /* Charts: growth & revenue */
    const growthValues = months.map(function (m) {
      const end = U.monthEndISO(m);
      return companies.filter(function (c) { return String(c.createdAt || '').slice(0, 10) <= end; }).length;
    });
    const revValues = months.map(function (m) {
      const end = U.monthEndISO(m);
      return (s.companies || []).filter(function (c) { return c.status === 'ACTIVE' && String(c.createdAt || '').slice(0, 10) <= end; })
        .reduce(function (a, c) { return a + companyPrice(s, c.planId); }, 0);
    });
    const labels = months.map(function (m) { return U.monthShortLabel(m); });
    const growthChart = companies.length ? Charts.area({ labels: labels, values: growthValues, format: function (v) { return v + ' companies'; }, axisFormat: function (v) { return String(Math.round(v)); }, integer: true, color: '#2563EB', ariaLabel: 'Company growth over the last 6 months' }) : chartEmpty('Company growth appears once you register a company.', true);
    const revenueChart = companies.length ? Charts.bars({ labels: labels, values: revValues, format: function (v) { return U.formatCompactINR(v); }, axisFormat: function (v) { return U.formatCompactINR(v); }, color: '#1E40AF', ariaLabel: 'Monthly subscription revenue' }) : chartEmpty('Monthly subscription revenue appears once an active company subscribes to a plan.', true);

    h += '<div class="dash-two">' +
      '<div class="card"><div class="card-head"><div><h3>Company Growth</h3><p>Cumulative registered companies over the last 6 months</p></div><span class="chip">' + Icon('trendingUp', 13) + U.formatNumber(companies.length) + ' total</span></div><div class="card-body chart-body">' + growthChart + '</div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Monthly Subscription Revenue</h3><p>Active subscriptions × plan monthly price (current status)</p></div><span class="chip chip-green">' + U.formatCompactINR(activeMrr) + ' MRR</span></div><div class="card-body chart-body">' + revenueChart + '</div></div>' +
      '</div>';

    /* Bottom: distribution, recent companies, activities */
    let dist;
    if (!companies.length) dist = chartEmpty('Employee distribution by company will appear here.', false);
    else {
      const items = companies.slice().sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); }).map(function (c, i) {
        return { label: c.name.length > 22 ? c.name.slice(0, 21) + '…' : c.name, value: (s.employees || []).filter(function (e) { return e.companyId === c.id && !e.archived; }).length, color: ['#2563EB', '#0E7490', '#7C3AED', '#F59E0B', '#10B981'][i % 5] };
      });
      dist = '<div class="dist-summary"><div class="dist-big"><b>' + U.formatNumber(items.reduce(function (a, b) { return a + b.value; }, 0)) + '</b><span>Employees across ' + companies.length + ' compan' + (companies.length === 1 ? 'y' : 'ies') + '</span></div></div>' +
        Charts.donut(items, { centerValue: items.reduce(function (a, b) { return a + b.value; }, 0), centerLabel: 'Employees', ariaLabel: 'Employee distribution by company' });
    }

    const recentCompanies = companies.slice().sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); }).slice(0, 5);
    const compHtml = recentCompanies.length ? '<div class="list-stack">' + recentCompanies.map(function (c) {
      const count = (s.employees || []).filter(function (e) { return e.companyId === c.id && !e.archived; }).length;
      return '<div class="recent-row"><button type="button" class="company-cell btn-unstyled" data-action="company-view" data-id="' + attr(c.id) + '">' + UI.companyLogo(c, 'sm') +
        '<span class="company-cell-text"><b>' + U.esc(c.name) + '</b><small class="company-cell-sub"><span>' + U.esc(c.industry || '-') + ' · ' + count + ' employee' + (count === 1 ? '' : 's') + '</span>' + UI.demoBadge(c.isDemo) + '</small></span></button>' +
        '<div class="recent-meta">' + UI.companyBadge(c.status) + '<small>' + U.esc(U.relativeTime(c.createdAt)) + '</small></div></div>';
    }).join('') + '</div>' : UI.empty('building', 'No companies registered yet', 'Register a company or load demo data to see recent registrations here.');

    const recentLogs = (s.auditLogs || []).slice().sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); }).slice(0, 6);
    const logHtml = recentLogs.length ? '<div class="list-stack">' + recentLogs.map(function (l) {
      return '<div class="activity-row"><span class="activity-ico">' + Icon(auditIcon(l.category), 16) + '</span><div class="activity-copy"><div><b>' + U.esc(l.actorName || 'System') + '</b> · ' + U.esc(l.action || l.category || 'Activity') + '</div>' +
        '<small>' + U.esc(l.companyName || (l.entity || 'Platform')) + ' · ' + U.esc(U.relativeTime(l.ts)) + '</small></div></div>';
    }).join('') + '</div>' : UI.empty('activity', 'No platform activity yet', 'Actions across companies, payroll and settings will be recorded here.');

    h += '<div class="dash-bottom">' +
      '<div class="card"><div class="card-head"><div><h3>Employee Distribution</h3><p>Active &amp; probation employees by company</p></div></div><div class="card-body">' + dist + '</div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Recently Registered Companies</h3><p>Newest workspaces on the platform</p></div><button type="button" class="link-btn" data-action="nav" data-page="companies">View all ' + Icon('arrowRight', 13) + '</button></div><div class="card-body">' + compHtml + '</div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Recent Platform Activities</h3><p>Latest actions from connected application data</p></div><button type="button" class="link-btn" data-action="nav" data-page="audit">Audit logs ' + Icon('arrowRight', 13) + '</button></div><div class="card-body">' + logHtml + '</div></div>' +
      '</div>';

    // Workspace snapshot for selected company
    const co = App.company();
    if (co) {
      const coEmps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; });
      const coRuns = (s.payrollRuns || []).filter(function (r) { return r.companyId === co.id; }).sort(function (a, b) { return String(b.month).localeCompare(String(a.month)); });
      const latestRun = coRuns[0];
      const attRecs = (s.attendance || []).filter(function (a) { return a.companyId === co.id && a.date.slice(0, 7) === curMonth; });
      const present = attRecs.filter(function (a) { return a.status === 'PRESENT' || a.status === 'HALF_DAY'; }).length;
      const pct = attRecs.length ? Math.round((present / attRecs.length) * 100) : 0;
      h += '<div class="card snapshot-card"><div class="card-head"><div><h3>Workspace Snapshot ' + UI.demoBadge(co.isDemo) + '</h3><p>' + U.esc(co.name) + ' · ' + U.esc(planName(s, co.planId)) + ' plan ' + UI.companyBadge(co.status) + '</p></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="nav" data-page="employees">Open workspace ' + Icon('arrowRight', 14) + '</button></div>' +
        '<div class="card-body"><div class="mini-stats mini-stats-4">' +
        '<div><b>' + coEmps.length + '</b><span>Employees (limit ' + co.employeeLimit + ')</span></div>' +
        '<div><b>' + (s.departments || []).filter(function (d) { return d.companyId === co.id; }).length + '</b><span>Departments</span></div>' +
        '<div><b>' + pct + '%</b><span>Attendance marked present · ' + U.monthLabel(curMonth) + '</span></div>' +
        '<div><b>' + U.esc(latestRun ? U.monthLabel(latestRun.month) : 'Not run') + '</b><span>Latest payroll ' + (latestRun ? '· ' + UI.runLabel[latestRun.status] : '') + '</span></div>' +
        '</div></div></div>';
    }
    h += '</div>';
    return h;
  }

  global.DashboardView = { render: render };
})(window);
