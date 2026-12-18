/* NexaHR Preview — Multi-company management (register, edit, view, activate, suspend, plan assignment) */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  const INDUSTRIES = ['Information Technology', 'Manufacturing', 'Retail & Consumer', 'Healthcare', 'Education', 'Financial Services', 'Logistics & Transport', 'Hospitality', 'Real Estate & Construction', 'Professional Services', 'Other'];
  const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

  /* fix breakpoint: keep below clean */

  function planOf(c) {
    return (App.state.plans || []).filter(function (p) { return p.id === c.planId || p.code === c.planId; })[0] || null;
  }
  function companyStats(c) {
    const s = App.state;
    return {
      employees: (s.employees || []).filter(function (e) { return e.companyId === c.id && !e.archived; }).length,
      archived: (s.employees || []).filter(function (e) { return e.companyId === c.id && e.archived; }).length,
      departments: (s.departments || []).filter(function (d) { return d.companyId === c.id; }).length,
      users: (s.users || []).filter(function (u) { return u.companyId === c.id; }).length,
      runs: (s.payrollRuns || []).filter(function (r) { return r.companyId === c.id; }).length
    };
  }
  function svgField(label, name, value, type, extra, span, required) {
    return '<div class="field' + (span ? ' span-2' : '') + '"><label for="cf-' + name + '">' + esc(label) + (required ? ' <em>*</em>' : '') + '</label>' +
      '<input class="input" id="cf-' + name + '" name="' + name + '" type="' + (type || 'text') + '" value="' + attr(value == null ? '' : value) + '" ' + (extra || '') + '></div>';
  }

  function companyLogoBlock(c) {
    const logo = c ? (c.logo || '') : '';
    const color = U.colorFor(c ? c.id : 'CMP-NEW');
    const inner = logo ? '<img src="' + attr(logo) + '" alt="Company logo">' : esc(U.initials(c ? c.name : 'New Company'));
    return '<div class="field span-2"><label>Company Logo</label><div class="logo-upload">' +
      '<span class="company-logo xl" id="cf-logo-preview" style="background:' + color + '">' + inner + '</span>' +
      '<div class="logo-upload-actions"><input type="file" id="cf-logo-file" data-file="company-logo" accept="image/png,image/jpeg,image/webp" class="visually-hidden">' +
      '<input type="hidden" name="logo" id="cf-logo-data" value="' + attr(logo) + '">' +
      '<label for="cf-logo-file" class="btn btn-secondary btn-sm">' + Icon('upload', 15) + 'Upload logo</label>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="company-logo-remove">' + Icon('x', 14) + 'Remove</button>' +
      '<div class="field-hint">PNG, JPG or WebP. Resized locally and embedded in PDF payslips. A monogram logo is generated when no logo is uploaded.</div></div></div></div>';
  }

  function openCompanyModal(id) {
    const s = App.state; const c = id ? App.companyById(id) : null;
    const plans = (s.plans || []).filter(function (p) { return p.active !== false || (c && p.id === c.planId); });
    if (!plans.length) { UI.toast('Create an active subscription plan before registering a company.', 'error'); return; }
    const defPlan = plans.filter(function (p) { return p.code === 'STARTER'; })[0] || plans[0];
    const v = c || {
      name: '', logo: '', industry: 'Information Technology', email: '', phone: '', address: '', state: '', country: 'India',
      gstin: '', pan: '', adminName: '', adminEmail: '', employeeLimit: defPlan.employeeLimit, planId: defPlan.id, status: 'TRIAL'
    };
    const indList = INDUSTRIES.indexOf(v.industry) === -1 && v.industry ? [v.industry].concat(INDUSTRIES) : INDUSTRIES;
    const industryOpts = indList.map(function (i) { return '<option value="' + attr(i) + '"' + (i === v.industry ? ' selected' : '') + '>' + esc(i) + '</option>'; }).join('');
    const planOpts = plans.map(function (p) {
      return '<option value="' + attr(p.id) + '"' + (p.id === v.planId ? ' selected' : '') + '>' + esc(p.name) + ' — ' + esc(U.formatPaise(p.priceMonthlyPaise, { decimals: false })) + '/mo · up to ' + p.employeeLimit + ' employees</option>';
    }).join('');
    const statusField = c
      ? '<div class="field"><label>Account Status</label><div class="static-pill">' + UI.companyBadge(c.status) + ' <span class="muted small">Use Activate / Suspend on the company profile</span></div></div>'
      : '<div class="field"><label for="cf-status">Initial Account Status <em>*</em></label><select class="select" id="cf-status" name="status"><option value="TRIAL" selected>Trial (' + (defPlan.trialDays || 14) + ' days)</option><option value="ACTIVE">Active</option></select></div>';

    const body = '<form id="company-form" data-form="company-save" novalidate autocomplete="off">' +
      '<input type="hidden" name="id" value="' + attr(c ? c.id : '') + '">' +
      '<div class="form-section-title">' + Icon('building', 15) + 'Company details</div>' +
      '<div class="form-grid">' +
      svgField('Company Name', 'name', v.name, 'text', 'required maxlength="120" placeholder="e.g. Aurora Tech Solutions Pvt Ltd"', true, true) +
      companyLogoBlock(c) +
      '<div class="field"><label for="cf-industry">Industry <em>*</em></label><select class="select" id="cf-industry" name="industry">' + industryOpts + '</select></div>' +
      svgField('Company Email', 'email', v.email, 'email', 'required placeholder="hello@company.com"', false, true) +
      svgField('Phone', 'phone', v.phone, 'tel', 'required placeholder="+91 80 4123 8800"', false, true) +
      svgField('Address', 'address', v.address, 'text', 'required placeholder="Street, area, city"', true, true) +
      svgField('State', 'state', v.state, 'text', 'required placeholder="e.g. Karnataka"', false, true) +
      svgField('Country', 'country', v.country, 'text', 'required placeholder="India"', false, true) +
      svgField('GSTIN', 'gstin', v.gstin, 'text', 'maxlength="15" placeholder="29AABCA1234F1Z5" style="text-transform:uppercase"', false, false) +
      svgField('PAN', 'pan', v.pan, 'text', 'maxlength="10" placeholder="AABCA1234F" style="text-transform:uppercase"', false, false) +
      '</div>' +
      '<div class="form-section-title">' + Icon('usersCog', 15) + 'Workspace administrator</div>' +
      '<div class="form-grid">' +
      svgField('Admin Name', 'adminName', v.adminName, 'text', 'required placeholder="Full name"', false, true) +
      svgField('Admin Email', 'adminEmail', v.adminEmail, 'email', 'required placeholder="admin@company.com"', false, true) +
      '</div>' +
      (c ? '' : '<div class="inline-note">' + Icon('info', 14) + ' A unique Company ID, an isolated workspace, the first Company Admin account and default company settings are created automatically.</div>') +
      '<div class="form-section-title">' + Icon('plans', 15) + 'Subscription &amp; limits</div>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="cf-plan">Subscription Plan <em>*</em></label><select class="select" id="cf-plan" name="planId" data-change="company-plan">' + planOpts + '</select></div>' +
      svgField('Employee Limit', 'employeeLimit', v.employeeLimit, 'number', 'required min="1" max="100000" step="1"', false, true) +
      statusField +
      '<div class="field"><label>Workspace isolation</label><div class="static-pill">' + Icon('shield', 15) + ' <span class="small">Separate employees, attendance and payroll per company ID</span></div></div>' +
      '</div></form>';

    UI.openModal({
      title: c ? 'Edit Company' : 'Register New Company', subtitle: c ? c.name + ' · ' + c.id : 'Create a new isolated company workspace', size: 'xl', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="company-form" class="btn btn-primary">' + Icon('save', 16) + (c ? 'Save Changes' : 'Register Company') + '</button>'
    });
  }

  function openViewModal(id) {
    const c = App.companyById(id); if (!c) { UI.toast('Company not found.', 'error'); return; }
    const s = App.state; const p = planOf(c); const st = companyStats(c);
    const admin = (s.users || []).filter(function (u) { return u.companyId === c.id && u.role === 'COMPANY_ADMIN'; })[0];
    const logs = (s.auditLogs || []).filter(function (l) { return l.companyId === c.id; }).sort(function (a, b) { return String(b.ts).localeCompare(String(a.ts)); }).slice(0, 4);
    const cs = c.settings || {};
    const plans = (s.plans || []).filter(function (x) { return x.active !== false || x.id === c.planId; });
    const activeRunCount = (s.payrollRuns || []).filter(function (r) { return r.companyId === c.id && (r.status === 'APPROVED' || r.status === 'LOCKED'); });
    const recIds = {}; activeRunCount.forEach(function (r) { recIds[r.id] = true; });
    const netPaid = (s.payrollRecords || []).filter(function (r) { return recIds[r.runId]; }).reduce(function (a, r) { return a + (r.netPaise || 0); }, 0);
    function kv(label, value, full) { return '<div class="kv' + (full ? ' span-2' : '') + '"><span>' + esc(label) + '</span><b>' + value + '</b></div>'; }
    const body = '<div class="profile-hero"><div class="profile-hero-main">' + UI.companyLogo(c, 'xl') +
      '<div><div class="profile-title"><h3>' + esc(c.name) + '</h3>' + UI.demoBadge(c.isDemo) + UI.companyBadge(c.status) + '</div>' +
      '<p>' + esc(c.industry || 'Industry not set') + ' · <span class="mono">' + esc(c.id) + '</span> · Registered ' + esc(U.dateLabel((c.createdAt || '').slice(0, 10))) + '</p></div></div>' +
      '<div class="profile-hero-actions">' +
      (c.status === 'SUSPENDED'
        ? '<button type="button" class="btn btn-primary btn-sm" data-action="company-toggle-status" data-id="' + attr(c.id) + '">' + Icon('checkCircle', 15) + 'Activate Company</button>'
        : '<button type="button" class="btn btn-danger-soft btn-sm" data-action="company-toggle-status" data-id="' + attr(c.id) + '">' + Icon('lock', 15) + 'Suspend Company</button>') +
      '</div></div>' +
      (c.status === 'SUSPENDED' ? '<div style="margin-bottom:14px">' + UI.banner('danger', 'lock', '<b>Workspace suspended.</b> All company workspace modules are read-only until the company is reactivated.') + '</div>' : '') +
      '<div class="profile-grid">' +
      '<div class="panel"><h4>' + Icon('building', 15) + 'Company Profile</h4><div class="kv-grid">' +
      kv('Company Email', esc(c.email || '—')) + kv('Phone', esc(c.phone || '—')) +
      kv('Address', esc(c.address || '—'), true) + kv('State / Country', esc([c.state, c.country].filter(Boolean).join(', ') || '—'), true) +
      kv('GSTIN', '<span class="mono">' + esc(c.gstin || 'Not provided') + '</span>') + kv('PAN', '<span class="mono">' + esc(c.pan || 'Not provided') + '</span>') +
      kv('Trial ends', c.trialEndsAt ? esc(U.dateLabel(c.trialEndsAt)) : '—') +
      '</div></div>' +
      '<div class="panel"><h4>' + Icon('plans', 15) + 'Subscription &amp; Workspace</h4><div class="kv-grid">' +
      kv('Current Plan', '<span class="badge badge-blue">' + esc(p ? p.name : 'Unknown') + '</span> ' + (p ? '<span class="muted small">' + esc(U.formatPaise(p.priceMonthlyPaise, { decimals: false })) + '/mo</span>' : ''), true) +
      '<div class="kv span-2"><span>Assign Subscription Plan</span><select class="select input-sm" data-change="company-quick-plan" data-id="' + attr(c.id) + '" aria-label="Assign subscription plan">' +
      plans.map(function (x) { return '<option value="' + attr(x.id) + '"' + (x.id === c.planId ? ' selected' : '') + '>' + esc(x.name) + ' — ' + esc(U.formatPaise(x.priceMonthlyPaise, { decimals: false })) + '/mo</option>'; }).join('') + '</select></div>' +
      kv('Employees', '<b>' + st.employees + '</b> / limit ' + c.employeeLimit + (st.archived ? ' <span class="muted small">(' + st.archived + ' archived)</span>' : '')) +
      kv('Departments', String(st.departments)) + kv('Workspace Users', st.users + ' / ' + (p ? p.userLimit : '—') + ' seats') +
      kv('Payroll Runs', String(st.runs)) + kv('Net Payroll Processed', esc(U.formatPaise(netPaid))) +
      '</div></div>' +
      '<div class="panel"><h4>' + Icon('usersCog', 15) + 'Administrator &amp; Settings</h4><div class="kv-grid">' +
      kv('Admin Name', esc(c.adminName || (admin ? admin.name : '—'))) + kv('Admin Email', esc(c.adminEmail || (admin ? admin.email : '—'))) +
      kv('Weekly Off', esc(cs.weeklyOff || 'SUNDAY')) + kv('Working Hours / Day', esc(cs.workingHoursPerDay || 8) + ' hrs') +
      kv('Overtime Multiplier', esc(cs.overtimeMultiplier || 1.5) + '×') + kv('Payment Day', 'Day ' + esc(cs.paymentDay || 5)) +
      kv('Statutory Toggles', '<span class="badge ' + (cs.pfEnabled !== false ? 'badge-green' : 'badge-slate') + '">PF ' + (cs.pfEnabled !== false ? 'On' : 'Off') + '</span> <span class="badge ' + (cs.esiEnabled !== false ? 'badge-green' : 'badge-slate') + '">ESI ' + (cs.esiEnabled !== false ? 'On' : 'Off') + '</span> <span class="badge ' + (cs.ptEnabled !== false ? 'badge-green' : 'badge-slate') + '">PT ' + (cs.ptEnabled !== false ? 'On' : 'Off') + '</span>', true) +
      '</div></div>' +
      '<div class="panel"><h4>' + Icon('activity', 15) + 'Recent Company Activity</h4>' +
      (logs.length ? '<div class="list-stack">' + logs.map(function (l) { return '<div class="mini-log"><b>' + esc(l.action) + '</b><span>' + esc(l.actorName) + ' · ' + esc(U.relativeTime(l.ts)) + '</span></div>'; }).join('') + '</div>' : '<div class="muted small">No activity recorded for this company yet.</div>') +
      '</div></div>';

    UI.openModal({
      title: 'Company Profile', subtitle: 'Workspace, subscription and administrator details', size: 'xl', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>' +
        '<button type="button" class="btn btn-secondary" data-action="company-edit" data-id="' + attr(c.id) + '">' + Icon('edit', 15) + 'Edit Company</button>' +
        '<button type="button" class="btn btn-primary" data-action="company-open" data-id="' + attr(c.id) + '">' + Icon('arrowRight', 15) + 'Open Workspace</button>'
    });
  }

  function render() {
    const s = App.state; const f = App.ui.comp;
    const plans = s.plans || [];
    const list = (s.companies || []).filter(function (c) {
      if (f.status && c.status !== f.status) return false;
      if (f.plan && c.planId !== f.plan) return false;
      if (f.search) {
        const q = f.search.toLowerCase();
        if ([c.name, c.industry, c.email, c.id, c.adminName, c.adminEmail].join(' ').toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

    let h = '<div class="page"><div class="page-head"><div><h2>Companies</h2><p>Register companies, manage subscriptions and control workspace access across the platform.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="data-center">' + Icon('database', 16) + 'Data Center</button>' +
      '<button type="button" class="btn btn-primary" data-action="company-add">' + Icon('plus', 16) + 'Register Company</button></div></div>';

    const filtersOn = !!(f.search || f.status || f.plan);
    h += '<div class="toolbar"><div class="search-box">' + Icon('search', 16) + '<input class="input" id="comp-search" data-input="comp-search" placeholder="Search company, ID, industry, admin…" value="' + attr(f.search) + '" aria-label="Search companies"></div>' +
      '<select class="select toolbar-select" data-change="comp-status-filter" aria-label="Filter by status"><option value="">All statuses</option>' +
      ['ACTIVE', 'TRIAL', 'SUSPENDED'].map(function (st) { return '<option value="' + st + '"' + (f.status === st ? ' selected' : '') + '>' + UI.companyLabel[st] + '</option>'; }).join('') + '</select>' +
      '<select class="select toolbar-select" data-change="comp-plan-filter" aria-label="Filter by plan"><option value="">All plans</option>' +
      plans.map(function (p) { return '<option value="' + attr(p.id) + '"' + (f.plan === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' +
      (filtersOn ? '<button type="button" class="btn btn-ghost btn-sm" data-action="comp-clear-filters">' + Icon('x', 14) + 'Clear filters</button>' : '') +
      '<span class="toolbar-count">' + list.length + ' of ' + (s.companies || []).length + ' companies</span></div>';

    if (!list.length) {
      h += '<div class="card">' + ((s.companies || []).length
        ? UI.empty('search', 'No companies match these filters', 'Try a different search term or clear the status / plan filters.', '<button type="button" class="btn btn-secondary" data-action="comp-clear-filters">Clear filters</button>')
        : UI.empty('building', 'No companies registered yet', 'Register your first company workspace, or load the clearly tagged demo dataset to explore the platform.', '<button type="button" class="btn btn-primary" data-action="company-add">' + Icon('plus', 16) + 'Register Company</button><button type="button" class="btn btn-secondary" data-action="data-load-demo">' + Icon('sparkles', 16) + 'Load Demo Data</button>')) + '</div>';
    } else {
      h += '<div class="table-wrap"><table class="table responsive companies-table"><thead><tr><th>Company</th><th>Contact &amp; Administrator</th><th>Plan</th><th>Employees</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
      list.forEach(function (c) {
        const p = planOf(c); const st = companyStats(c);
        const pct = Math.min(100, Math.round((st.employees / Math.max(1, c.employeeLimit)) * 100));
        const barTone = pct >= 95 ? 'rose' : (pct >= 75 ? 'amber' : 'blue');
        h += '<tr>' +
          '<td data-label="Company"><div class="cell"><div class="entity-cell">' + UI.companyLogo(c, 'md') + '<div><div class="entity-name">' + esc(c.name) + ' ' + UI.demoBadge(c.isDemo) + '</div><div class="entity-sub">' + esc(c.industry || '—') + ' · <span class="mono">' + esc(c.id) + '</span></div></div></div></div></td>' +
          '<td data-label="Contact & Admin"><div class="cell"><div class="strong">' + esc(c.adminName || '—') + '</div><div class="sub">' + esc(c.adminEmail || '—') + '</div><div class="sub">' + esc(c.email || '') + (c.phone ? ' · ' + esc(c.phone) : '') + '</div></div></td>' +
          '<td data-label="Plan"><div class="cell">' + (p ? '<span class="badge badge-blue">' + esc(p.name) + '</span><div class="sub">' + esc(U.formatPaise(p.priceMonthlyPaise, { decimals: false })) + ' / month</div>' : UI.badge('Unknown', 'slate')) + '</div></td>' +
          '<td data-label="Employees"><div class="cell"><div class="strong">' + st.employees + ' <span class="muted" style="font-weight:500">/ ' + c.employeeLimit + '</span></div><div class="progress progress-' + barTone + '" style="margin-top:6px;max-width:120px"><span style="width:' + pct + '%"></span></div></div></td>' +
          '<td data-label="Status"><div class="cell">' + UI.companyBadge(c.status) + '<div class="sub">' + (c.status === 'TRIAL' && c.trialEndsAt ? 'Ends ' + esc(U.dateLabel(c.trialEndsAt)) : 'Since ' + esc(U.dateLabel((c.createdAt || '').slice(0, 10)))) + '</div></div></td>' +
          '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' +
          '<button type="button" class="icon-btn" title="View company profile" aria-label="View ' + attr(c.name) + '" data-action="company-view" data-id="' + attr(c.id) + '">' + Icon('eye', 16) + '</button>' +
          '<button type="button" class="icon-btn" title="Edit company" aria-label="Edit ' + attr(c.name) + '" data-action="company-edit" data-id="' + attr(c.id) + '">' + Icon('edit', 15) + '</button>' +
          '<button type="button" class="btn btn-xs ' + (c.status === 'SUSPENDED' ? 'btn-soft' : 'btn-danger-soft') + '" data-action="company-toggle-status" data-id="' + attr(c.id) + '">' + (c.status === 'SUSPENDED' ? 'Activate' : 'Suspend') + '</button>' +
          '</div></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'company-add') { openCompanyModal(null); return true; }
    if (action === 'comp-clear-filters') { App.ui.comp = { search: '', status: '', plan: '' }; App.render(); return true; }
    if (action === 'company-view') { openViewModal(el.dataset.id); return true; }
    if (action === 'company-edit') { openCompanyModal(el.dataset.id); return true; }
    if (action === 'company-open') {
      const c = App.companyById(el.dataset.id); if (!c) return true;
      UI.closeModal(); App.ui.companyId = c.id; App.resetCompanyScoped(); App.go('employees'); return true;
    }
    if (action === 'company-logo-remove') {
      const hid = document.getElementById('cf-logo-data'); if (hid) hid.value = '';
      const prev = document.getElementById('cf-logo-preview');
      const nameInput = document.getElementById('cf-name');
      if (prev) prev.innerHTML = esc(U.initials((nameInput && nameInput.value) || 'Company'));
      return true;
    }
    if (action === 'company-toggle-status') {
      const c = App.companyById(el.dataset.id); if (!c) return true;
      const suspending = c.status !== 'SUSPENDED';
      if (suspending) {
        UI.confirm({
          title: 'Suspend ' + c.name + '?', tone: 'danger', icon: 'lock', confirmLabel: 'Suspend company',
          message: '<p>The company workspace becomes <b>read-only</b> immediately. Its users can still sign in and view records, but cannot add employees, mark attendance, process payroll or change settings.</p>' +
            '<p style="margin-top:8px">Subscription revenue for this company is excluded from monthly recurring revenue while it is suspended. You can reactivate it at any time.</p>',
          onConfirm: function () {
            c._beforeSuspendStatus = c.status;
            c.status = 'SUSPENDED'; c.suspendedAt = new Date().toISOString(); c.suspendedBy = App.actor().name;
            App.log('Company', 'Suspended company', 'Company', c.id, c.name + ' suspended; workspace access set to read-only.', c.id);
            if (!App.save().ok) return;
            App.render(); UI.toast(c.name + ' has been suspended. Workspace access is read-only.', 'success');
          }
        });
      } else {
        UI.confirm({
          title: 'Activate ' + c.name + '?', tone: 'primary', icon: 'checkCircle', confirmLabel: 'Activate company',
          message: '<p>This reactivates the workspace and restores its <b>previous subscription status</b>. Company admins and users can edit records and process payroll again.</p>',
          onConfirm: function () {
            const restoredStatus = c._beforeSuspendStatus === 'TRIAL' ? 'TRIAL' : 'ACTIVE';
            c.status = restoredStatus; delete c._beforeSuspendStatus;
            c.suspendedAt = null; c.activatedAt = new Date().toISOString();
            App.log('Company', 'Activated company', 'Company', c.id, c.name + ' activated.', c.id);
            if (!App.save().ok) return;
            App.render(); UI.toast(c.name + ' is now active.', 'success');
          }
        });
      }
      return true;
    }
    return false;
  }

  function change(name, el) {
    if (name === 'company-plan') {
      const plan = (App.state.plans || []).filter(function (p) { return p.id === el.value; })[0];
      const lim = document.getElementById('cf-employeeLimit');
      if (plan && lim) lim.value = plan.employeeLimit;
      return true;
    }
    if (name === 'comp-status-filter') { App.ui.comp.status = el.value; App.render(); return true; }
    if (name === 'comp-plan-filter') { App.ui.comp.plan = el.value; App.render(); return true; }
    if (name === 'company-quick-plan') {
      const c = App.companyById(el.dataset.id); const plan = (App.state.plans || []).filter(function (p) { return p.id === el.value; })[0];
      if (!c || !plan) return true;
      if (c.planId === plan.id) return true;
      if (plan.active === false) { UI.toast('That plan is inactive and cannot be assigned.', 'error'); App.render(); return true; }
      const old = planOf(c);
      c.planId = plan.id;
      App.log('Company', 'Assigned subscription plan', 'Company', c.id, c.name + ': ' + (old ? old.name : 'Unknown') + ' → ' + plan.name + '.', c.id);
      if (!App.save().ok) return true;
      UI.toast(c.name + ' is now on the ' + plan.name + ' plan.', 'success');
      openViewModal(c.id);
      return true;
    }
    return false;
  }

  function submit(name, form) {
    if (name !== 'company-save') return false;
    const s = App.state; const fd = new FormData(form);
    const id = String(fd.get('id') || '').trim();
    const existing = id ? App.companyById(id) : null;
    const v = {
      name: String(fd.get('name') || '').trim(), logo: String(fd.get('logo') || ''), industry: String(fd.get('industry') || '').trim(),
      email: String(fd.get('email') || '').trim().toLowerCase(), phone: String(fd.get('phone') || '').trim(),
      address: String(fd.get('address') || '').trim(), state: String(fd.get('state') || '').trim(), country: String(fd.get('country') || '').trim(),
      gstin: String(fd.get('gstin') || '').trim().toUpperCase(), pan: String(fd.get('pan') || '').trim().toUpperCase(),
      adminName: String(fd.get('adminName') || '').trim(), adminEmail: String(fd.get('adminEmail') || '').trim().toLowerCase(),
      employeeLimit: parseInt(fd.get('employeeLimit'), 10), planId: String(fd.get('planId') || ''),
      status: existing ? existing.status : String(fd.get('status') || 'TRIAL')
    };
    function fail(msg) { UI.toast(msg, 'error'); return true; }
    if (!v.name || v.name.length < 2) return fail('Company name is required (at least 2 characters).');
    if (!v.industry) return fail('Industry is required.');
    if (!U.isEmail(v.email)) return fail('Enter a valid company email address.');
    if (!v.phone || v.phone.replace(/\D/g, '').length < 7) return fail('Enter a valid company phone number.');
    if (!v.address) return fail('Company address is required.');
    if (!v.state) return fail('State is required.');
    if (!v.country) return fail('Country is required.');
    if (v.gstin && !GSTIN_RE.test(v.gstin)) return fail('GSTIN must be 15 characters, e.g. 29AABCA1234F1Z5.');
    if (v.pan && !PAN_RE.test(v.pan)) return fail('PAN must be 10 characters, e.g. AABCA1234F.');
    if (!v.adminName) return fail('Administrator name is required.');
    if (!U.isEmail(v.adminEmail)) return fail('Enter a valid administrator email address.');
    const plan = (s.plans || []).filter(function (p) { return p.id === v.planId; })[0];
    if (!plan) return fail('Select a valid subscription plan.');
    if (!Number.isInteger(v.employeeLimit) || v.employeeLimit < 1 || v.employeeLimit > 100000) return fail('Employee limit must be a whole number between 1 and 100,000.');
    if ((s.companies || []).some(function (c) { return c.email && c.email.toLowerCase() === v.email && c.id !== id; })) return fail('Another company already uses this company email.');
    if ((s.users || []).some(function (u) { return u.email.toLowerCase() === v.adminEmail && !(existing && u.companyId === existing.id && u.role === 'COMPANY_ADMIN'); })) return fail('This admin email is already used by another platform user. Use a unique email.');
    if (existing) {
      if (v.employeeLimit < (s.employees || []).filter(function (e) { return e.companyId === existing.id && !e.archived; }).length) return fail('Employee limit cannot be lower than the current number of active employees.');
      Object.assign(existing, v);
      const adminUser = (s.users || []).filter(function (u) { return u.companyId === existing.id && u.role === 'COMPANY_ADMIN'; })[0];
      if (adminUser) { adminUser.name = v.adminName; adminUser.email = v.adminEmail; }
      App.log('Company', 'Updated company', 'Company', existing.id, existing.name + ' details updated by platform admin.', existing.id);
      if (!App.save().ok) return true;
      UI.closeModal(); App.render(); UI.toast(existing.name + ' updated successfully.', 'success');
      return true;
    }
    const newId = Store.nextCompanyId(s);
    const settings = Store.defaultCompanySettings(); settings.payslipSignatory = v.adminName;
    const company = Object.assign({ id: newId, isDemo: false, createdAt: new Date().toISOString(), trialEndsAt: v.status === 'TRIAL' ? U.addDaysISO(U.todayISO(), Number(plan.trialDays) || 14) : null, suspendedAt: null, settings: settings }, v);
    s.companies.push(company);
    // Isolated workspace defaults: default salary structure + administrator account + settings
    const structure = Store.makeStandardStructure(newId, true); s.salaryStructures.push(structure);
    s.users.push({ id: U.uid('USR'), platformLevel: false, companyId: newId, name: v.adminName, email: v.adminEmail, role: 'COMPANY_ADMIN', status: 'ACTIVE', joinedAt: new Date().toISOString(), isDemo: false });
    App.log('Company', 'Registered company', 'Company', newId, company.name + ' registered on the ' + plan.name + ' plan with workspace ' + newId + ' and administrator ' + v.adminEmail + '.', newId);
    if (!App.save().ok) return true;
    App.ui.companyId = newId; App.resetCompanyScoped();
    UI.closeModal(); App.render();
    UI.toast('Company registered — workspace ' + newId + ' created with administrator ' + v.adminName + '.', 'success');
    return true;
  }

  function handleFile(name, file, el) {
    if (name !== 'company-logo') return false;
    U.readImageAsJpeg(file, 240 * 1024, 320).then(function (dataUrl) {
      const hid = document.getElementById('cf-logo-data'); if (hid) hid.value = dataUrl;
      const prev = document.getElementById('cf-logo-preview'); if (prev) prev.innerHTML = '<img src="' + attr(dataUrl) + '" alt="Company logo preview">';
      UI.toast('Logo ready. Save the company to keep it.', 'info');
    }).catch(function (e) { UI.toast(e.message, 'error'); });
    return true;
  }

  global.CompanyView = { render: render, click: click, change: change, submit: submit, handleFile: handleFile, openViewModal: openViewModal, openCompanyModal: openCompanyModal, INDUSTRIES: INDUSTRIES, planOf: planOf, companyStats: companyStats };
})(window);
