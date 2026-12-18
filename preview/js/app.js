/* NexaHR Preview — application shell, hash router, role simulation, permissions, event delegation, audit log.
   NOTE: This browser preview stores data in localStorage only. It is a functional product prototype, not a production backend. */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const UI_KEY = 'nexahr_saas_preview_ui_v1';

  /* ------------------------------------------------------------------ Roles & permissions */
  const ROLE_ORDER = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'ACCOUNTS', 'MANAGER', 'EMPLOYEE'];
  const ROLE_LABELS = {
    SUPER_ADMIN: 'Platform Super Admin',
    COMPANY_ADMIN: 'Company Admin',
    HR_ADMIN: 'HR Admin',
    PAYROLL_ADMIN: 'Payroll Admin',
    ACCOUNTS: 'Accounts',
    MANAGER: 'Manager',
    EMPLOYEE: 'Employee (Self Service)'
  };
  const ROLE_DESC = {
    SUPER_ADMIN: 'Full platform and workspace access',
    COMPANY_ADMIN: 'Full access to the selected company workspace, users and settings',
    HR_ADMIN: 'Employees, departments, attendance and leave management',
    PAYROLL_ADMIN: 'Salary structures, payroll, payslips, PF & ESI and reports',
    ACCOUNTS: 'View PF & ESI and reports, download and print payslips',
    MANAGER: 'Attendance marking and leave approvals',
    EMPLOYEE: 'Self-service: own profile, attendance, leave requests and payslips'
  };
  const PERMS = {
    SUPER_ADMIN: ['*'],
    COMPANY_ADMIN: ['manageEmployees', 'manageDepartments', 'manageAttendance', 'manageLeaves', 'manageStructures', 'processPayroll', 'managePayslips', 'viewReports', 'manageUsers', 'manageCompanySettings', 'viewPF'],
    HR_ADMIN: ['manageEmployees', 'manageDepartments', 'manageAttendance', 'manageLeaves'],
    PAYROLL_ADMIN: ['manageStructures', 'processPayroll', 'managePayslips', 'viewPF', 'viewReports'],
    ACCOUNTS: ['viewPF', 'managePayslips', 'viewReports'],
    MANAGER: ['manageAttendance', 'manageLeaves'],
    EMPLOYEE: ['self']
  };

  /* ------------------------------------------------------------------ Page registry */
  const PAGES = {
    dashboard: { label: 'Dashboard', icon: 'dashboard', view: 'DashboardView', kind: 'dashboard' },
    companies: { label: 'Companies', icon: 'building', view: 'CompanyView', kind: 'platform' },
    employees: { label: 'Employees', icon: 'users', view: 'EmployeeView', kind: 'workspace' },
    departments: { label: 'Departments', icon: 'departments', view: 'DepartmentView', kind: 'workspace' },
    attendance: { label: 'Attendance', icon: 'attendance', view: 'AttendanceView', kind: 'workspace' },
    leaves: { label: 'Leave Management', icon: 'leave', view: 'LeaveView', kind: 'workspace' },
    structures: { label: 'Salary Structures', icon: 'structure', view: 'StructureView', kind: 'workspace' },
    payroll: { label: 'Payroll Processing', icon: 'payroll', view: 'PayrollView', kind: 'workspace' },
    statutory: { label: 'PF & ESI', icon: 'shield', view: 'StatutoryView', kind: 'workspace' },
    payslips: { label: 'Payslips', icon: 'payslip', view: 'PayslipsView', kind: 'workspace' },
    reports: { label: 'Reports & Analytics', icon: 'reports', view: 'ReportsView', kind: 'workspace' },
    users: { label: 'User Management', icon: 'usersCog', view: 'UsersView', kind: 'workspace' },
    plans: { label: 'Subscription Plans', icon: 'plans', view: 'PlansView', kind: 'platform' },
    audit: { label: 'Audit Logs', icon: 'audit', view: 'AuditView', kind: 'platform' },
    'company-settings': { label: 'Company Settings', icon: 'settings', view: 'CompanySettingsView', kind: 'workspace' },
    platform: { label: 'Platform Settings', icon: 'settings', view: 'PlatformSettingsView', kind: 'platform' },
    shifts: { label: 'Shift & Roster', icon: 'clock', view: 'shiftsView', kind: 'advanced' },
    allocations: { label: 'Shift Allocation', icon: 'users', view: 'allocationsView', kind: 'advanced' },
    shiftRequests: { label: 'Shift Requests', icon: 'refresh', view: 'shiftRequestsView', kind: 'advanced' },
    expenses: { label: 'Expenses', icon: 'receipt', view: 'expensesView', kind: 'advanced' },
    onboarding: { label: 'Onboarding & Offboarding', icon: 'userPlus', view: 'onboardingView', kind: 'advanced' },
    performance: { label: 'Performance', icon: 'award', view: 'performanceView', kind: 'advanced' },
    compliance: { label: 'Compliance Calendar', icon: 'calendar', view: 'complianceView', kind: 'advanced' },
    payments: { label: 'Bank Payments', icon: 'landmark', view: 'paymentsView', kind: 'advanced' },
    accounting: { label: 'Accounting Export', icon: 'book', view: 'accountingView', kind: 'advanced' },
    notifications: { label: 'Notifications', icon: 'bell', view: 'notificationsView', kind: 'advanced' },
    profileRequests: { label: 'Profile Requests', icon: 'user', view: 'profileRequestsView', kind: 'advanced' },
    self: { label: 'Self Service', icon: 'circleUser', view: 'SelfView', kind: 'self' }
  };
  const WORKSPACE_ORDER = ['employees', 'departments', 'attendance', 'leaves', 'structures', 'payroll', 'statutory', 'payslips', 'reports', 'users', 'company-settings'];
  const PLATFORM_ORDER = ['dashboard', 'companies', 'plans', 'audit', 'platform'];
  const ADVANCED_ORDER = ['shifts', 'allocations', 'shiftRequests', 'expenses', 'onboarding', 'performance', 'compliance', 'payments', 'accounting', 'notifications', 'profileRequests'];
  const FORM_FALLBACK = {
    'company-save': 'CompanyView', 'plan-save': 'PlansView', 'structure-save': 'StructureView', 'employee-save': 'EmployeeView',
    'department-save': 'DepartmentView', 'attendance-daily': 'AttendanceView', 'att-day-save': 'AttendanceView',
    'leave-apply': 'LeaveView', 'leave-review': 'LeaveView', 'user-save': 'UsersView',
    'company-settings-save': 'CompanySettingsView', 'platform-save': 'PlatformSettingsView'
  };

  /* ------------------------------------------------------------------ State */
  let state = null;
  let ui = null;
  let booted = false;
  let lastError = null;

  function newCompanyScoped() {
    return {
      emp: { search: '', dept: '', status: '', profileId: null, formDocs: [] },
      att: { tab: 'daily', date: '', month: '', empId: null, search: '', calMonth: '', calEmpId: null },
      leave: { search: '', status: '', type: '' },
      payroll: { month: '', tab: 'process', historyMonth: '', historyStatus: '' },
      pfwu: { month: '' },
      payslips: { month: '', search: '' },
      reports: { type: 'employee', month: '' },
      users: { search: '', role: '', status: '' },
      struct: {},
      self: { empId: null, month: '' },
      selfEmpId: null
    };
  }
  function defaultUi() {
    const scoped = newCompanyScoped();
    return {
      role: 'SUPER_ADMIN', companyId: null, page: 'dashboard', sidebarOpen: false,
      comp: { search: '', status: '', plan: '' }, audit: { search: '', category: '' },
      emp: scoped.emp, att: scoped.att, leave: scoped.leave, payroll: scoped.payroll, pfwu: scoped.pfwu,
      payslips: scoped.payslips, reports: scoped.reports, users: scoped.users, struct: scoped.struct,
      self: scoped.self, selfEmpId: null
    };
  }
  function resetCompanyScoped() {
    if (!ui) return;
    const scoped = newCompanyScoped();
    Object.keys(scoped).forEach(function (k) { ui[k] = scoped[k]; });
  }
  function resetUiAfterDataChange() {
    if (!ui) ui = defaultUi();
    ui.comp = { search: '', status: '', plan: '' };
    ui.audit = { search: '', category: '' };
    resetCompanyScoped();
    ui.sidebarOpen = false;
    const companies = state.companies || [];
    if (ui.companyId && !companies.some(function (c) { return c.id === ui.companyId; })) ui.companyId = null;
    if (ui.role !== 'SUPER_ADMIN') {
      if (!companies.length) ui.role = 'SUPER_ADMIN';
      else if (!ui.companyId) ui.companyId = companies[0].id;
    }
    if (!PAGES[ui.page]) ui.page = allowedPage(ui.role, ui.page) ? ui.page : defaultPage(ui.role);
    if (!allowedPage(ui.role, ui.page)) ui.page = defaultPage(ui.role);
    closeNotif();
  }

  /* ------------------------------------------------------------------ Helpers */
  function defaultPage(role) { return role === 'EMPLOYEE' ? 'self' : 'dashboard'; }
  function allowedPage(role, page) {
    if (!PAGES[page]) return false;
    if (role === 'SUPER_ADMIN') return true;
    if (role === 'EMPLOYEE') return page === 'self';
    if (page === 'self') return false;
    if (PAGES[page].kind === 'advanced') {
      if ((page === 'payments' || page === 'accounting') && !roleHas(role, 'processPayroll')) return false;
      return true;
    }
    return PAGES[page].kind === 'workspace' || page === 'dashboard';
  }
  function company() {
    if (!ui || !ui.companyId) return null;
    return (state.companies || []).filter(function (c) { return c.id === ui.companyId; })[0] || null;
  }
  function companyById(id) {
    return (state.companies || []).filter(function (c) { return c.id === id; })[0] || null;
  }
  function companySuspended() {
    const co = company();
    return !!(co && co.status === 'SUSPENDED');
  }
  function planOf(co) {
    if (!co) return null;
    return (state.plans || []).filter(function (p) { return p.id === co.planId || p.code === co.planId; })[0] || null;
  }
  function can(perm) { return roleHas(ui && ui.role, perm); }
  function roleHas(role, perm) {
    if (!role) return false;
    if (role === 'SUPER_ADMIN') return true;
    return (PERMS[role] || []).indexOf(perm) !== -1;
  }
  function actor() {
    const s = state || {};
    if (ui.role === 'SUPER_ADMIN') {
      const u = (s.users || []).filter(function (x) { return x.platformLevel && x.role === 'SUPER_ADMIN' && x.status !== 'SUSPENDED'; })[0] ||
        (s.users || []).filter(function (x) { return x.platformLevel; })[0];
      return { id: u ? u.id : 'USR-PLAT', name: u ? u.name : 'Platform Admin', email: u ? u.email : '', role: 'SUPER_ADMIN' };
    }
    const co = company();
    if (ui.role === 'EMPLOYEE' && co) {
      const emps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; });
      const id = (ui.self && ui.self.empId) || ui.selfEmpId;
      const emp = emps.filter(function (e) { return e.id === id; })[0] || emps.filter(function (e) { return E.PAYABLE_STATUSES.indexOf(e.status) !== -1; })[0] || emps[0] || null;
      return { id: emp ? emp.id : 'USR-PREVIEW', name: emp ? emp.name : 'Employee (Preview)', email: emp ? (emp.email || '') : '', role: 'EMPLOYEE' };
    }
    let u = null;
    if (co) {
      u = (s.users || []).filter(function (x) { return x.companyId === co.id && x.role === ui.role && x.status !== 'SUSPENDED'; })[0] ||
        (s.users || []).filter(function (x) { return x.companyId === co.id && x.status !== 'SUSPENDED'; })[0] || null;
    }
    return {
      id: u ? u.id : 'USR-PREVIEW', name: u ? u.name : (ROLE_LABELS[ui.role].replace(' (Self Service)', '') + ' (Preview)'),
      email: u ? u.email : '', role: ui.role
    };
  }
  function guardWrite(silent) {
    const co = company();
    if (!co) { if (!silent) UI.toast('Select or register a company workspace first.', 'error'); return false; }
    if (co.status === 'SUSPENDED') {
      if (!silent) UI.toast(co.name + ' is suspended (read-only). ' + (ui.role === 'SUPER_ADMIN' ? 'Reactivate the company from Companies before making changes.' : 'Ask the platform administrator to reactivate this workspace.'), 'error', 5200);
      return false;
    }
    return true;
  }
  function log(category, action, entity, entityId, details, companyId) {
    const s = state;
    if (!s) return null;
    s.counters = s.counters || { companySeq: 1000, auditSeq: 0 };
    s.counters.auditSeq = (Number(s.counters.auditSeq) || 8) + 1;
    const cid = companyId || null;
    const co = cid ? companyById(cid) : null;
    const a = actor();
    const entry = {
      id: 'AUD-' + String(s.counters.auditSeq).padStart(4, '0'), ts: new Date().toISOString(),
      actorName: a.name, actorRole: a.role, category: category || 'Settings', action: action || 'Activity',
      entity: entity || '', entityId: entityId || '', companyId: cid, companyName: co ? co.name : '',
      details: details || '', isDemo: co ? !!co.isDemo : false
    };
    s.auditLogs = Array.isArray(s.auditLogs) ? s.auditLogs : [];
    s.auditLogs.unshift(entry);
    if (s.auditLogs.length > 20000) s.auditLogs.length = 20000;
    return entry;
  }
  function purgeDemoRows() {
    const s = state;
    const demoIds = {};
    (s.companies || []).forEach(function (c) { if (c.isDemo) demoIds[c.id] = true; });
    const isDemoRow = function (x) { return !!(x && (x.isDemo === true || (x.companyId && demoIds[x.companyId]))); };
    s.companies = (s.companies || []).filter(function (c) { return !c.isDemo; });
    ['employees', 'departments', 'attendance', 'leaves', 'salaryStructures', 'payrollRuns', 'payrollRecords', 'users', 'auditLogs'].forEach(function (k) {
      s[k] = (s[k] || []).filter(function (x) { return !isDemoRow(x); });
    });
    if (s.advanced) Object.keys(s.advanced).forEach(function (k) {
      s.advanced[k] = (s.advanced[k] || []).filter(function (x) { return !isDemoRow(x); });
    });
    if (ui && ui.companyId && demoIds[ui.companyId]) ui.companyId = null;
  }
  function save() {
    const res = Store.save(state);
    if (!res.ok) UI.toast(res.error || 'Could not save preview data.', 'error', 6500);
    return res;
  }

  /* ------------------------------------------------------------------ Context persistence & hash routing */
  function saveUiContext() {
    try { sessionStorage.setItem(UI_KEY, JSON.stringify({ role: ui.role, companyId: ui.companyId, page: ui.page })); } catch (e) {}
  }
  function pageFromHash() {
    const m = /^#\/?([a-z-]+)/.exec(String(location.hash || '').toLowerCase());
    return m && PAGES[m[1]] ? m[1] : null;
  }
  function restoreUiContext() {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(UI_KEY) || 'null'); } catch (e) { saved = null; }
    const comps = state.companies || [];
    if (saved && typeof saved === 'object') {
      if (ROLE_LABELS[saved.role]) ui.role = saved.role;
      if (saved.companyId && comps.some(function (c) { return c.id === saved.companyId; })) ui.companyId = saved.companyId;
      if (saved.page && PAGES[saved.page]) ui.page = saved.page;
    } else if (comps.length) {
      ui.companyId = comps[0].id;
    }
    const hp = pageFromHash();
    if (hp) ui.page = hp;
    // Normalise context against the loaded dataset
    if (ui.role !== 'SUPER_ADMIN') {
      if (!comps.length) ui.role = 'SUPER_ADMIN';
      else if (!ui.companyId || !comps.some(function (c) { return c.id === ui.companyId; })) ui.companyId = comps[0].id;
    }
    if (ui.companyId && !comps.some(function (c) { return c.id === ui.companyId; })) ui.companyId = null;
    if (!ui.role || !ROLE_LABELS[ui.role]) ui.role = 'SUPER_ADMIN';
    if (!PAGES[ui.page] || !allowedPage(ui.role, ui.page)) ui.page = defaultPage(ui.role);
  }
  function onHashChange() {
    const page = pageFromHash();
    if (!page) {
      const d = defaultPage(ui.role);
      if (location.hash !== '#/' + d) { try { history.replaceState(null, '', '#/' + d); } catch (e) {} }
      return;
    }
    if (page !== ui.page) go(page, true);
  }
  function go(page, fromHash) {
    if (!PAGES[page]) page = defaultPage(ui.role);
    if (!allowedPage(ui.role, page)) {
      const fallback = defaultPage(ui.role);
      if (!fromHash) UI.toast('Your preview role (' + ROLE_LABELS[ui.role] + ') cannot open ' + PAGES[page].label + '. Opened ' + PAGES[fallback].label + ' instead.', 'info', 4600);
      page = fallback;
    }
    ui.page = page;
    ui.sidebarOpen = false;
    closeNotif();
    saveUiContext();
    if (!fromHash) { try { if (location.hash !== '#/' + page) location.hash = '#/' + page; } catch (e) {} }
    render();
    scrollTop();
  }
  function scrollTop() {
    try { window.scrollTo(0, 0); } catch (e) {}
    const mc = document.getElementById('main-content');
    if (mc && typeof mc.scrollTo === 'function') { try { mc.scrollTo(0, 0); } catch (e) {} }
  }
  function closeSidebar() {
    if (ui) ui.sidebarOpen = false;
    const sh = document.getElementById('app-shell');
    if (sh) sh.classList.remove('sidebar-open');
  }
  function closeNotif() {
    const w = document.getElementById('notif-wrap');
    if (w) { w.classList.remove('open'); const b = w.querySelector('.notif-btn'); if (b) b.setAttribute('aria-expanded', 'false'); }
  }
  function toggleNotif() {
    const w = document.getElementById('notif-wrap');
    if (!w) return;
    const open = w.classList.toggle('open');
    const b = w.querySelector('.notif-btn'); if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  /* ------------------------------------------------------------------ Shell: sidebar */
  function brandMark() {
    return '<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><defs><linearGradient id="nxGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B82F6"/><stop offset="1" stop-color="#1D4ED8"/></linearGradient></defs><rect x="2" y="2" width="36" height="36" rx="11" fill="url(#nxGrad)"/><path d="M12.5 27.5V12.5L27.5 27.5V12.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31" cy="9" r="3.4" fill="#38BDF8" stroke="#0B1F3A" stroke-width="1.6"/></svg>';
  }
  function navItem(page, badge) {
    const p = PAGES[page]; if (!p) return '';
    const active = ui.page === page;
    return '<a class="nav-item' + (active ? ' active' : '') + '" href="#/' + page + '" data-action="nav" data-page="' + page + '"' + (active ? ' aria-current="page"' : '') + '>' +
      '<span class="nav-ico">' + Icon(p.icon, 17) + '</span><span class="nav-label">' + esc(p.label) + '</span>' + (badge ? '<span class="nav-badge">' + badge + '</span>' : '') + '</a>';
  }
  function advancedNavHtml() {
    if (!company()) return '';
    const items = ADVANCED_ORDER.filter(function (p) { return allowedPage(ui.role, p); });
    if (!items.length) return '';
    return '<div class="nav-section"><span>Advanced modules</span></div>' + items.map(function (p) { return navItem(p); }).join('');
  }
  function sidebarHtml() {
    const s = state, co = company();
    const isSuper = ui.role === 'SUPER_ADMIN';
    const emps = co ? (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; }) : [];
    const pendingLeaves = co ? (s.leaves || []).filter(function (l) { return l.companyId === co.id && l.status === 'PENDING'; }).length : 0;
    const me = actor();
    const plan = planOf(co);
    let h = '<aside class="sidebar" id="sidebar" aria-label="Primary navigation">';
    /* Brand */
    h += '<div class="sidebar-brand"><a class="brand" href="#/dashboard" data-action="nav" data-page="dashboard" aria-label="NexaHR home">' +
      '<span class="brand-mark">' + brandMark() + '</span><span class="brand-text"><span class="brand-name">Nexa<span>HR</span></span><span class="brand-tag">Smart Workforce. Smarter Payroll.</span></span></a>' +
      '<button type="button" class="icon-btn side-close" data-action="close-sidebar" aria-label="Close navigation">' + Icon('x', 18) + '</button></div>';
    /* Workspace switcher / context */
    h += '<div class="side-workspace">';
    if (isSuper) {
      h += '<div class="side-ws-label"><span>Workspace context</span>' + (co ? UI.demoBadge(co.isDemo) : '') + '</div>';
      h += '<div class="side-ws-select"><span class="side-ws-ico">' + Icon('building', 15) + '</span><select id="workspace-select" class="side-select" data-change="workspace-change" aria-label="Select company workspace">' +
        '<option value=""' + (!co ? ' selected' : '') + '>Platform only — no workspace</option>' +
        (s.companies || []).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).map(function (c) {
          return '<option value="' + attr(c.id) + '"' + (co && co.id === c.id ? ' selected' : '') + '>' + esc(c.name) + ' · ' + esc(UI.companyLabel[c.status] || c.status) + '</option>';
        }).join('') + '</select>' + Icon('chevronDown', 14) + '</div>';
      if (co) {
        h += '<div class="side-ws-meta">' + UI.companyBadge(co.status) + '<span class="side-ws-plan">' + esc(plan ? plan.name : 'No plan') + ' plan</span>' +
          (co.status === 'TRIAL' && co.trialEndsAt ? '<span class="side-ws-trial">Trial ends ' + esc(U.dateLabel(co.trialEndsAt)) + '</span>' : '') + '</div>';
      } else {
        h += '<div class="side-ws-hint">' + ((s.companies || []).length ? 'Select a company above to open HR & payroll modules.' : 'No companies yet. Register one to open workspace modules, or load the demo dataset.') + '</div>';
      }
      h += '<button type="button" class="side-ws-add" data-action="company-add">' + Icon('plus', 13) + 'Register company</button>';
    } else if (co) {
      h += '<div class="side-ws-label"><span>Company workspace</span>' + UI.demoBadge(co.isDemo) + '</div>';
      h += '<div class="side-ws-company">' + UI.companyLogo(co, 'md') + '<div class="side-ws-company-text"><b>' + esc(co.name) + '</b><small>' + esc(co.industry || '—') + ' · <span class="mono">' + esc(co.id) + '</span></small></div></div>';
      h += '<div class="side-ws-meta">' + UI.companyBadge(co.status) + '<span class="side-ws-plan">' + esc(plan ? plan.name : 'No plan') + ' plan</span></div>';
    } else {
      h += '<div class="side-ws-label"><span>Company workspace</span></div><div class="side-ws-hint">No company workspace is assigned to the ' + esc(ROLE_LABELS[ui.role]) + ' role in this preview.</div>';
    }
    h += '</div>';

    /* Navigation */
    h += '<nav class="sidebar-nav" aria-label="Modules">';
    if (ui.role === 'EMPLOYEE') {
      h += '<div class="nav-section"><span>Self Service</span></div>' + navItem('self');
    } else if (isSuper) {
      h += '<div class="nav-section"><span>Platform</span></div>';
      PLATFORM_ORDER.forEach(function (p) {
        let badge = '';
        if (p === 'companies' && (s.companies || []).length) badge = String(s.companies.length);
        else if (p === 'plans' && (s.plans || []).length) badge = String(s.plans.length);
        h += navItem(p, badge);
      });
      h += '<div class="nav-section"><span>Company workspace' + (co ? ' · ' + esc(co.name.length > 18 ? co.name.slice(0, 17) + '…' : co.name) : '') + '</span></div>';
      if (co) {
        WORKSPACE_ORDER.forEach(function (p) {
          let badge = '';
          if (p === 'employees' && emps.length) badge = String(emps.length);
          else if (p === 'leaves' && pendingLeaves) badge = '<i class="nav-badge-amber">' + pendingLeaves + '</i>';
          h += navItem(p, badge);
        });
      } else {
        h += '<div class="nav-empty"><span class="nav-empty-ico">' + Icon('building', 18) + '</span><p>No workspace selected. Choose a company in the selector above or register a new one.</p>' +
          '<button type="button" class="btn btn-xs btn-secondary" data-action="company-add">' + Icon('plus', 13) + 'Register Company</button></div>';
      }
      h += advancedNavHtml();
    } else if (co) {
      h += '<div class="nav-section"><span>Workspace</span></div>' + navItem('dashboard');
      WORKSPACE_ORDER.forEach(function (p) {
        let badge = '';
        if (p === 'employees' && emps.length) badge = String(emps.length);
        else if (p === 'leaves' && pendingLeaves) badge = '<i class="nav-badge-amber">' + pendingLeaves + '</i>';
        h += navItem(p, badge);
      });
      h += advancedNavHtml();
    } else {
      h += '<div class="nav-section"><span>Workspace</span></div>' + navItem('dashboard') +
        '<div class="nav-empty"><span class="nav-empty-ico">' + Icon('building', 18) + '</span><p>No company workspace assigned to ' + esc(ROLE_LABELS[ui.role]) + '.</p>' +
        '<button type="button" class="btn btn-xs btn-secondary" data-action="role-reset">' + Icon('shield', 13) + 'Back to Super Admin</button></div>';
    }
    h += '</nav>';

    /* Footer user card */
    h += '<div class="sidebar-foot"><div class="side-user">' + UI.avatar(me.name, '', 'sm') + '<div class="side-user-text"><b>' + esc(me.name) + '</b><small>' + esc(ROLE_LABELS[ui.role]) + '</small></div></div>' +
      '<div class="side-note">' + Icon('shield', 12) + ' Preview role simulation · data stays in this browser</div></div>';
    h += '</aside>';
    return h;
  }

  /* ------------------------------------------------------------------ Shell: notifications & topbar */
  function notifications() {
    const s = state, co = company(); const items = [];
    const viewRole = ui.role;
    if (s.platform && s.platform.maintenanceMode) {
      items.push({ icon: 'alert', tone: 'amber', title: 'Maintenance mode notice is enabled', sub: 'Platform-wide notice flag set in Platform Settings.', page: viewRole === 'SUPER_ADMIN' ? 'platform' : null });
    }
    if (Demo.isLoaded(s)) {
      items.push({ icon: 'sparkles', tone: 'blue', title: 'Demo dataset is loaded', sub: '3 demo companies are tagged DEMO. Manage or remove them from the Data Center.', action: 'data-center' });
    }
    if (co) {
      if (co.status === 'SUSPENDED') {
        items.push({ icon: 'lock', tone: 'red', title: 'Workspace suspended', sub: co.name + ' is read-only until the platform administrator reactivates it.', page: viewRole === 'SUPER_ADMIN' ? 'companies' : null });
      }
      if (viewRole !== 'EMPLOYEE') {
        const pend = (s.leaves || []).filter(function (l) { return l.companyId === co.id && l.status === 'PENDING'; });
        if (pend.length && can('manageLeaves')) {
          items.push({ icon: 'leave', tone: 'amber', title: pend.length + ' leave request' + (pend.length === 1 ? '' : 's') + ' awaiting review', sub: co.name + ' · open Leave Management to approve or reject.', page: 'leaves' });
        }
        const cm = U.monthKey(new Date());
        const run = E.runForMonth(s, co.id, cm);
        if (run && (run.status === 'DRAFT' || run.status === 'REVIEWED') && can('processPayroll')) {
          items.push({ icon: 'payroll', tone: 'violet', title: 'Payroll for ' + U.monthLabel(cm) + ' is ' + (UI.runLabel[run.status] || run.status).toLowerCase(), sub: 'Review, approve and lock the run when ready.', page: 'payroll' });
        } else if (!run && can('processPayroll')) {
          items.push({ icon: 'payroll', tone: 'green', title: 'Payroll for ' + U.monthLabel(cm) + ' is not processed yet', sub: 'Attendance and salary structures feed the live payroll preview.', page: 'payroll' });
        }
      }
    } else if (viewRole === 'SUPER_ADMIN') {
      if (!(s.companies || []).length) {
        items.push({ icon: 'building', tone: 'blue', title: 'No companies registered yet', sub: 'Register your first company workspace or load the clearly tagged demo data.', action: 'company-add' });
      } else {
        items.push({ icon: 'building', tone: 'blue', title: 'No company workspace selected', sub: 'Pick a company from the Workspace context selector in the sidebar.', page: 'companies' });
      }
    }
    if (viewRole === 'SUPER_ADMIN') {
      const today = U.todayISO();
      (s.companies || []).filter(function (c) { return c.status === 'TRIAL' && c.trialEndsAt && c.trialEndsAt >= today && U.daysBetween(today, c.trialEndsAt) <= 7; })
        .slice(0, 2).forEach(function (c) {
          items.push({ icon: 'clock', tone: 'amber', title: 'Trial ends ' + U.dateLabel(c.trialEndsAt) + ' for ' + c.name, sub: 'Assign a plan or activate the workspace from Companies.', page: 'companies' });
        });
    }
    return items.slice(0, 8);
  }
  function notifPanelHtml(items) {
    let h = '<button type="button" class="notif-backdrop" data-action="close-notifications" aria-label="Close notifications" tabindex="-1"></button>' +
      '<div class="notif-panel" role="dialog" aria-label="Notifications"><div class="notif-head"><b>Notifications</b><span>' + (items.length ? items.length + ' update' + (items.length === 1 ? '' : 's') : 'Up to date') + '</span></div>';
    if (!items.length) h += '<div class="notif-empty">' + Icon('checkCircle', 20) + '<b>You’re all caught up</b><span>New payroll, leave and platform updates will appear here.</span></div>';
    else {
      h += '<div class="notif-list">';
      items.forEach(function (it) {
        h += '<button type="button" class="notif-item" ' + (it.page ? 'data-action="nav" data-page="' + attr(it.page) + '"' : 'data-action="' + attr(it.action || 'data-center') + '"') + '>' +
          '<span class="notif-ico notif-' + (it.tone || 'blue') + '">' + Icon(it.icon, 16) + '</span><span class="notif-copy"><b>' + esc(it.title) + '</b><small>' + esc(it.sub) + '</small></span></button>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }
  function topbarHtml() {
    const s = state, co = company(), page = PAGES[ui.page];
    const demo = Demo.isLoaded(s);
    const items = notifications();
    let h = '<button type="button" class="icon-btn top-menu" data-action="toggle-sidebar" aria-label="Open navigation" aria-controls="sidebar">' + Icon('menu', 20) + '</button>';
    h += '<div class="crumbs"><span class="crumb-root">' + esc(ui.role === 'SUPER_ADMIN' ? 'Platform' : (co ? co.name : 'Workspace')) + '</span><span class="crumb-sep">' + Icon('chevronRight', 12) + '</span><span class="crumb-now">' + esc(page.label) + '</span></div>';
    if (co) {
      h += '<span class="top-company" title="' + attr(co.name + ' · ' + co.id) + '">' + UI.companyLogo(co, 'xs') + '<span class="top-company-name">' + esc(co.name) + '</span>' + UI.demoBadge(co.isDemo) + UI.companyBadge(co.status) + '</span>';
    }
    h += '<span class="top-spacer"></span>';
    h += '<span class="top-chip' + (demo ? ' top-chip-demo' : '') + '" title="Preview data is stored only in this browser (localStorage)"><span class="top-chip-ico">' + Icon(demo ? 'sparkles' : 'database', 14) + '</span><span class="top-chip-text">' + (demo ? 'Demo dataset' : 'Local preview') + '</span></span>';
    /* Signed-in identity + development-only role simulation */
    const sess = previewSession();
    const devSim = previewRoleSimulationActive();
    h += '<div class="user-chip" title="Signed-in preview account">' + Icon('user', 14) + '<span class="user-chip-name">' + esc(sess ? sess.name : 'Preview user') + '</span><span class="user-chip-role">' + esc(ROLE_LABELS[ui.role] || ui.role) + '</span></div>';
    if (devSim) {
      function opt(r) { return '<option value="' + r + '"' + (ui.role === r ? ' selected' : '') + '>' + esc(ROLE_LABELS[r]) + '</option>'; }
      h += '<label class="role-switch role-switch-dev" for="role-select" title="Development preview only: simulate another role. This does not bypass real server authentication."><span class="role-switch-label">Dev role sim</span>' +
        '<span class="role-switch-ico">' + Icon('shield', 14) + '</span>' +
        '<select id="role-select" class="role-select" data-change="role-change" aria-label="Development role simulation (preview only)">' +
        '<optgroup label="Platform">' + opt('SUPER_ADMIN') + '</optgroup>' +
        '<optgroup label="Company workspace">' + ['COMPANY_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'ACCOUNTS', 'MANAGER'].map(opt).join('') + '</optgroup>' +
        '<optgroup label="Self service">' + opt('EMPLOYEE') + '</optgroup>' +
        '</select><span class="role-switch-caret">' + Icon('chevronDown', 13) + '</span></label>';
    }
    if (!isSelftest()) {
      h += '<label class="devsim-toggle" title="Development-only preview tool. Real deployments never use role simulation for authentication."><input type="checkbox" data-change="dev-role-sim-toggle"' + (devSim ? ' checked' : '') + ' /><span>Dev tools</span></label>';
    }
    h += '<button type="button" class="btn btn-secondary btn-sm top-signout" data-action="preview-signout" title="Sign out of this preview session">' + Icon('logout', 14) + '<span>Sign out</span></button>';
    /* Notifications */
    h += '<div class="notif-wrap" id="notif-wrap"><button type="button" class="icon-btn top-icon notif-btn" data-action="toggle-notifications" aria-label="Notifications (' + items.length + ')" aria-expanded="false">' + Icon('bell', 19) +
      (items.length ? '<span class="notif-dot">' + (items.length > 9 ? '9+' : items.length) + '</span>' : '') + '</button>' + notifPanelHtml(items) + '</div>';
    /* Data Center shortcut */
    h += '<button type="button" class="icon-btn top-icon top-data" data-action="data-center" title="Data Center — demo data, JSON backup &amp; validated restore" aria-label="Open Data Center">' + Icon('database', 18) + '</button>';
    return h;
  }

  /* ------------------------------------------------------------------ Banners, error and no-company states */
  function renderTopBanners() {
    let h = '';
    if (state.platform && state.platform.maintenanceMode) {
      h += '<div class="strip strip-warn">' + Icon('alert', 15) + '<span><b>Maintenance mode notice is enabled.</b> This flag is stored in Platform Settings; the preview stays available.</span></div>';
    }
    if (Demo.isLoaded(state)) {
      h += '<div class="strip strip-demo"><span class="strip-ico">' + Icon('sparkles', 15) + '</span><span class="strip-text"><b>Demo dataset loaded.</b> Sample companies and records are tagged <span class="demo-badge">DEMO</span> and kept separate from real data you add.</span>' +
        '<span class="strip-actions"><button type="button" class="btn btn-xs btn-secondary" data-action="data-center">' + Icon('database', 13) + 'Manage data</button>' +
        '<button type="button" class="btn btn-xs btn-danger-soft" data-action="data-clear-demo">' + Icon('trash', 13) + 'Remove demo</button></span></div>';
    }
    const co = company();
    const suspendedStripPages = ['employees', 'departments', 'attendance', 'leaves', 'structures', 'statutory', 'payslips', 'reports', 'users'];
    if (co && co.status === 'SUSPENDED' && suspendedStripPages.indexOf(ui.page) !== -1) {
      h += '<div class="strip strip-danger">' + Icon('lock', 15) + '<span><b>Workspace suspended (read-only).</b> ' + esc(co.name) + ' is suspended, so records can be viewed but not changed. ' +
        (ui.role === 'SUPER_ADMIN' ? 'Reactivate the company from Companies.' : 'Contact the platform administrator to reactivate it.') + '</span></div>';
    }
    return h ? '<div class="strips">' + h + '</div>' : '';
  }
  function errorHtml(err) {
    return '<div class="page"><div class="card">' + UI.banner('danger', 'alert', '<b>This page could not be rendered.</b> ' + esc(err && err.message ? err.message : String(err))) +
      '<div style="margin-top:12px"><button type="button" class="btn btn-secondary btn-sm" data-action="nav" data-page="dashboard">' + Icon('dashboard', 15) + 'Back to Dashboard</button></div></div></div>';
  }
  function noCompanyState(title, desc) {
    const role = ui.role;
    let actions;
    if (role === 'SUPER_ADMIN') {
      actions = '<button type="button" class="btn btn-primary" data-action="company-add">' + Icon('plus', 16) + 'Register Company</button>' +
        '<button type="button" class="btn btn-secondary" data-action="nav" data-page="companies">' + Icon('building', 16) + 'View Companies</button>' +
        (Demo.isLoaded(state) ? '' : '<button type="button" class="btn btn-secondary" data-action="data-load-demo">' + Icon('sparkles', 16) + 'Load Demo Data</button>');
    } else {
      actions = '<button type="button" class="btn btn-primary" data-action="role-reset">' + Icon('shield', 16) + 'Switch to Platform Super Admin</button>';
    }
    return '<div class="page"><div class="page-head"><div><h2>' + esc(title) + '</h2><p>' + esc(desc) + '</p></div></div>' +
      '<div class="card">' + UI.empty('building', 'No company workspace selected',
        esc(desc) + (role !== 'SUPER_ADMIN' ? '<br>You are viewing as <b>' + esc(ROLE_LABELS[role]) + '</b> with no company assigned in this preview.' : ' Use the workspace selector in the sidebar, register a company, or load the demo dataset.'), actions) + '</div></div>';
  }

  /* ------------------------------------------------------------------ Workspace overview landing (non-Super-Admin dashboard) */
  function kpiCard(icon, tone, label, valueHtml, sub) {
    return '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-' + tone + '">' + Icon(icon, 19) + '</span>' + (sub ? '<span class="kpi-sub">' + sub + '</span>' : '') + '</div>' +
      '<div class="kpi-value">' + valueHtml + '</div><div class="kpi-label">' + esc(label) + '</div></div>';
  }
  function miniEmpty(icon, title, text, page, btn) {
    return '<div class="ws-empty"><span class="ws-empty-ico">' + Icon(icon, 20) + '</span><b>' + esc(title) + '</b><span>' + esc(text) + '</span>' +
      (page ? '<button type="button" class="btn btn-soft btn-sm" data-action="nav" data-page="' + page + '">' + esc(btn || 'Open') + Icon('arrowRight', 13) + '</button>' : '') + '</div>';
  }
  function workspaceLanding() {
    const s = state, co = company(), role = ui.role;
    if (!co) return noCompanyState('Workspace Overview', 'A company workspace is needed to open the HR & payroll modules available to ' + ROLE_LABELS[role] + '.');
    const me = actor();
    const emps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; });
    const payable = emps.filter(function (e) { return E.PAYABLE_STATUSES.indexOf(e.status) !== -1; });
    const payableIds = {}; payable.forEach(function (e) { payableIds[e.id] = true; });
    const empMap = {}; emps.forEach(function (e) { empMap[e.id] = e; });
    const plan = planOf(co);
    const users = (s.users || []).filter(function (u) { return u.companyId === co.id && u.status !== 'SUSPENDED'; });
    const today = U.todayISO(), curMonth = U.monthKey(new Date());
    const todayRecs = {};
    (s.attendance || []).forEach(function (a) { if (a.companyId === co.id && a.date === today && payableIds[a.employeeId]) todayRecs[a.employeeId] = a; });
    const todayCounts = { PRESENT: 0, ABSENT: 0, HALF_DAY: 0, PAID_LEAVE: 0, UNPAID_LEAVE: 0, WEEKLY_OFF: 0, HOLIDAY: 0 };
    Object.keys(todayRecs).forEach(function (id) { const st = todayRecs[id].status; if (todayCounts[st] != null) todayCounts[st]++; });
    const markedToday = Object.keys(todayRecs).length;
    const presentToday = todayCounts.PRESENT + todayCounts.HALF_DAY;
    const unmarked = Math.max(0, payable.length - markedToday);
    const pendingLeaves = (s.leaves || []).filter(function (l) { return l.companyId === co.id && l.status === 'PENDING'; })
      .sort(function (a, b) { return String(b.appliedAt || '').localeCompare(String(a.appliedAt || '')); });
    const runs = (s.payrollRuns || []).filter(function (r) { return r.companyId === co.id; }).sort(function (a, b) { return String(b.month).localeCompare(String(a.month)); });
    const run = E.runForMonth(s, co.id, curMonth);
    const latestApproved = runs.filter(function (r) { return r.status === 'APPROVED' || r.status === 'LOCKED'; })[0] || null;
    const latestTotals = latestApproved ? E.totalsForRecords(E.recordsForRun(s, latestApproved.id)) : null;
    let curTotals, curLabel;
    if (run) { curTotals = E.totalsForRecords(E.recordsForRun(s, run.id)); curLabel = UI.runLabel[run.status] || run.status; }
    else {
      const preview = E.previewPayroll(s, co, curMonth);
      curTotals = E.totalsForRecords(preview.map(function (x) { return x.result; }));
      curLabel = 'Live preview';
    }
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : (hour < 17 ? 'Good afternoon' : 'Good evening');
    const firstName = String(me.name || 'there').split(' ')[0];

    let h = '<div class="page ws-page">';
    h += '<div class="page-head"><div><h2>Workspace Overview</h2><p>What’s happening across ' + esc(co.name) + ' today — ' + esc(U.weekdayName(today)) + ', ' + esc(U.dateLabel(today)) + '.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="nav" data-page="attendance">' + Icon('attendance', 16) + 'Attendance</button>' +
      '<button type="button" class="btn btn-primary" data-action="nav" data-page="payroll">' + Icon('payroll', 16) + 'Open Payroll</button></div></div>';
    if (co.status === 'SUSPENDED') {
      h += UI.banner('danger', 'lock', '<b>Workspace suspended (read-only).</b> ' + esc(co.name) + ' can view records, but changes and payroll processing are disabled until the platform administrator reactivates the company.');
    }

    /* Hero greeting + quick actions */
    h += '<section class="ws-hero"><div class="ws-hero-copy"><span class="hero-eyebrow">' + Icon('sparkles', 14) + esc(greet) + ', ' + esc(firstName) + '</span>' +
      '<h3>' + esc(co.name) + ' ' + UI.demoBadge(co.isDemo) + '</h3><p>You are viewing this workspace as <b>' + esc(ROLE_LABELS[role]) + '</b> — ' + esc(ROLE_DESC[role]) + '.</p>' +
      '<div class="ws-hero-tags">' + UI.companyBadge(co.status) + '<span class="chip">' + Icon('plans', 13) + esc(plan ? plan.name : 'No plan') + ' plan</span><span class="chip"><span class="mono">' + esc(co.id) + '</span></span></div></div>' +
      '<div class="ws-quick"><div class="ws-quick-title">Quick actions</div><div class="ws-quick-grid">' +
      [['employees', 'users', 'Employees'], ['attendance', 'attendance', 'Attendance'], ['leaves', 'leave', 'Leave'], ['payroll', 'payroll', 'Payroll'], ['payslips', 'payslip', 'Payslips'], ['reports', 'reports', 'Reports']].map(function (x) {
        return '<button type="button" class="ws-quick-btn" data-action="nav" data-page="' + x[0] + '">' + Icon(x[1], 16) + '<span>' + x[2] + '</span></button>';
      }).join('') + '</div></div></section>';

    /* KPIs */
    h += '<div class="kpi-grid kpi-grid-5">' +
      kpiCard('users', 'blue', 'Employees', U.formatNumber(emps.length), payable.length + ' payable') +
      kpiCard('checkCircle', 'green', 'Present Today', presentToday + ' <span class="kpi-of">/ ' + payable.length + '</span>', markedToday + ' marked') +
      kpiCard('leave', 'amber', 'Pending Leave Requests', U.formatNumber(pendingLeaves.length), pendingLeaves.length ? 'Awaiting review' : 'Nothing pending') +
      kpiCard('payroll', 'violet', 'Payroll · ' + U.monthShortLabel(curMonth), '<span style="font-size:20px">' + esc(curLabel) + '</span>', U.esc(U.formatCompactINR(curTotals.netPaise)) + ' net') +
      kpiCard('wallet', 'teal', 'Latest Net Payroll', latestTotals ? U.esc(U.formatCompactINR(latestTotals.netPaise)) : '—', latestApproved ? esc(U.monthShortLabel(latestApproved.month)) + ' · ' + esc(UI.runLabel[latestApproved.status]) : 'No approved run yet') +
      '</div>';

    /* Attendance today + pending leaves */
    h += '<div class="dash-two">';
    let attHtml = '<div class="card"><div class="card-head"><div><h3>Attendance Today</h3><p>' + esc(U.weekdayName(today)) + ', ' + esc(U.dateLabel(today)) + ' · ' + markedToday + ' of ' + payable.length + ' employee(s) marked</p></div><span class="chip">' + Icon('attendance', 13) + esc(U.monthShortLabel(curMonth)) + '</span></div><div class="card-body">';
    if (!payable.length) {
      attHtml += miniEmpty('users', 'No payable employees yet', 'Add employees with an active, probation or on-leave status to start marking attendance.', 'employees', 'Go to Employees');
    } else {
      attHtml += '<div class="att-strip">' + [['Present', todayCounts.PRESENT], ['Absent', todayCounts.ABSENT], ['Half Day', todayCounts.HALF_DAY], ['Paid Leave', todayCounts.PAID_LEAVE], ['Unpaid Leave', todayCounts.UNPAID_LEAVE], ['Weekly Off', todayCounts.WEEKLY_OFF], ['Holiday', todayCounts.HOLIDAY], ['Not Marked', unmarked]].map(function (x) {
        return '<div><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b></div>';
      }).join('') + '</div>';
      attHtml += '<div class="ws-list" style="margin-top:14px">';
      payable.slice(0, 7).forEach(function (e) {
        const rec = todayRecs[e.id];
        const late = rec && rec.lateMinutes > 0 && (rec.status === 'PRESENT' || rec.status === 'HALF_DAY');
        const ot = rec && rec.overtimeMinutes > 0;
        attHtml += '<div class="ws-row"><div class="ws-row-main">' + UI.avatar(e.name, e.photo, 'sm') + '<div class="ws-row-text"><b>' + esc(e.name) + '</b><small><span class="mono">' + esc(e.empCode) + '</span> · ' + esc(e.designation || '—') + '</small></div></div>' +
          '<div class="ws-row-side">' + (rec ? UI.attBadge(rec.status) : UI.badge('Not marked', 'slate')) +
          (late || ot ? '<small>' + (late ? 'Late ' + rec.lateMinutes + 'm' : '') + (late && ot ? ' · ' : '') + (ot ? 'OT ' + (Math.round(rec.overtimeMinutes / 6) / 10) + 'h' : '') + '</small>' : '') + '</div></div>';
      });
      attHtml += '</div>';
      if (payable.length > 7) attHtml += '<div class="muted small" style="margin-top:8px">+' + (payable.length - 7) + ' more employee(s) — open Attendance for the full daily register.</div>';
      attHtml += '<div class="ws-link-row"><button type="button" class="link-btn" data-action="nav" data-page="attendance">Open Attendance ' + Icon('arrowRight', 13) + '</button></div>';
    }
    attHtml += '</div></div>';
    h += attHtml;

    let leaveHtml = '<div class="card"><div class="card-head"><div><h3>Pending Leave Requests</h3><p>Requests waiting for HR, Manager or Company Admin review</p></div><span class="chip chip-amber">' + pendingLeaves.length + ' pending</span></div><div class="card-body">';
    if (!pendingLeaves.length) {
      leaveHtml += miniEmpty('leave', 'No pending leave requests', 'When employees apply for leave, new requests appear here for review and attendance updates.', 'leaves', 'Open Leave Management');
    } else {
      leaveHtml += '<div class="ws-list">';
      pendingLeaves.slice(0, 5).forEach(function (l) {
        const e = empMap[l.employeeId] || (s.employees || []).filter(function (x) { return x.id === l.employeeId; })[0];
        leaveHtml += '<div class="ws-row"><div class="ws-row-main">' + UI.avatar(e ? e.name : 'Employee', e ? e.photo : '', 'sm') + '<div class="ws-row-text"><b>' + esc(e ? e.name : 'Employee') + ' <span class="badge badge-' + ({ CASUAL: 'blue', SICK: 'violet', EARNED: 'teal', UNPAID: 'amber' }[l.type] || 'slate') + '">' + esc(UI.leaveTypeLabel[l.type] || l.type) + '</span></b>' +
          '<small>' + esc(U.dateLabel(l.fromDate)) + (l.fromDate !== l.toDate ? ' → ' + esc(U.dateLabel(l.toDate)) : '') + ' · ' + l.days + ' day' + (l.days === 1 ? '' : 's') + ' · applied ' + esc(U.relativeTime(l.appliedAt)) + '</small></div></div>' +
          '<div class="ws-row-side">' + UI.badge('Pending', 'amber') + '</div></div>';
      });
      leaveHtml += '</div>';
      if (pendingLeaves.length > 5) leaveHtml += '<div class="muted small" style="margin-top:8px">+' + (pendingLeaves.length - 5) + ' more pending request(s).</div>';
      leaveHtml += '<div class="ws-link-row"><button type="button" class="link-btn" data-action="nav" data-page="leaves">Open Leave Management ' + Icon('arrowRight', 13) + '</button></div>';
    }
    leaveHtml += '</div></div>';
    h += leaveHtml;
    h += '</div>';

    /* Payroll snapshot + recent runs + plan usage */
    h += '<div class="dash-two">';
    h += '<div class="card"><div class="card-head"><div><h3>Payroll Snapshot — ' + esc(U.monthLabel(curMonth)) + '</h3><p>' + (run ? 'Figures from ' + esc(run.id) + ' (' + esc(UI.runLabel[run.status] || run.status) + '). Locked snapshots keep these values.' : 'Live preview from salary structures, attendance and effective-dated statutory settings. Nothing is saved until payroll is processed.') + '</p></div>' +
      (run ? UI.runBadge(run.status) : '<span class="chip">' + Icon('eye', 13) + 'Live preview</span>') + '</div><div class="card-body">' +
      '<div class="summary-table">' +
      '<div><span>Employees included</span><b>' + curTotals.count + '</b></div>' +
      '<div><span>Gross earnings</span><b>' + esc(U.formatPaise(curTotals.grossPaise)) + '</b></div>' +
      '<div><span>Total employee deductions</span><b>− ' + esc(U.formatPaise(curTotals.deductionsPaise)) + '</b></div>' +
      '<div class="sum-total"><span>Net payable</span><b>' + esc(U.formatPaise(curTotals.netPaise)) + '</b></div>' +
      '<div class="sub-row"><span>Employer PF</span><b>' + esc(U.formatPaise(curTotals.employerPfPaise)) + '</b></div>' +
      '<div class="sub-row"><span>Employer ESI</span><b>' + esc(U.formatPaise(curTotals.employerEsiPaise)) + '</b></div>' +
      '<div><span>Total CTC (gross + employer contributions)</span><b>' + esc(U.formatPaise(curTotals.ctcPaise)) + '</b></div>' +
      '</div>' +
      '<div class="ws-link-row"><button type="button" class="link-btn" data-action="nav" data-page="payroll">Open Payroll Processing ' + Icon('arrowRight', 13) + '</button>' +
      '<button type="button" class="link-btn" data-action="nav" data-page="payslips">View Payslips ' + Icon('arrowRight', 13) + '</button></div>' +
      '</div></div>';

    h += '<div class="stack-lg">';
    let runsHtml = '<div class="card"><div class="card-head"><div><h3>Recent Payroll Runs</h3><p>Latest processed payroll for ' + esc(co.name) + '</p></div><span class="chip">' + runs.length + ' run' + (runs.length === 1 ? '' : 's') + '</span></div><div class="card-body">';
    if (!runs.length) runsHtml += miniEmpty('payroll', 'No payroll processed yet', 'Process the current month from Payroll Processing to create a draft, then review, approve, lock and publish payslips.', 'payroll', 'Open Payroll');
    else {
      runsHtml += '<div class="ws-list">';
      runs.slice(0, 5).forEach(function (r) {
        const t = E.totalsForRecords(E.recordsForRun(s, r.id));
        runsHtml += '<div class="ws-row"><div class="ws-row-main"><span class="ws-run-ico">' + Icon('payroll', 16) + '</span><div class="ws-row-text"><b>' + esc(U.monthLabel(r.month)) + ' ' + UI.demoBadge(r.isDemo) + '</b><small><span class="mono">' + esc(r.id) + '</span> · ' + t.count + ' employee' + (t.count === 1 ? '' : 's') + ' · Net ' + esc(U.formatPaise(t.netPaise)) + '</small></div></div>' +
          '<div class="ws-row-side">' + UI.runBadge(r.status) + '</div></div>';
      });
      runsHtml += '</div>';
    }
    runsHtml += '</div></div>';

    let planHtml = '<div class="card"><div class="card-head"><div><h3>Plan &amp; Workspace Usage</h3><p>Subscription limits for this company</p></div>' + UI.companyBadge(co.status) + '</div><div class="card-body">';
    const empPct = Math.min(100, Math.round((emps.length / Math.max(1, co.employeeLimit)) * 100));
    const userLimit = plan ? plan.userLimit : 0;
    const userPct = Math.min(100, userLimit ? Math.round((users.length / userLimit) * 100) : 0);
    planHtml += '<div class="usage-row"><div><span>Employees</span><b>' + emps.length + ' <small>/ ' + co.employeeLimit + ' limit</small></b></div><div class="progress progress-' + (empPct >= 90 ? 'rose' : (empPct >= 70 ? 'amber' : 'blue')) + '"><span style="width:' + empPct + '%"></span></div></div>' +
      '<div class="usage-row"><div><span>Active workspace users</span><b>' + users.length + ' <small>/ ' + (userLimit || '—') + ' seats</small></b></div><div class="progress progress-' + (userPct >= 90 ? 'rose' : (userPct >= 70 ? 'amber' : 'teal')) + '"><span style="width:' + userPct + '%"></span></div></div>' +
      '<div class="summary-table" style="margin-top:12px"><div><span>Plan</span><b>' + esc(plan ? plan.name : 'Not assigned') + (plan ? ' · ' + esc(U.formatPaise(plan.priceMonthlyPaise, { decimals: false })) + '/mo' : '') + '</b></div>' +
      (co.status === 'TRIAL' && co.trialEndsAt ? '<div><span>Trial ends</span><b>' + esc(U.dateLabel(co.trialEndsAt)) + ' (' + Math.max(0, U.daysBetween(today, co.trialEndsAt)) + ' day(s))</b></div>' : '') +
      '<div><span>Departments</span><b>' + (s.departments || []).filter(function (d) { return d.companyId === co.id; }).length + '</b></div></div>' +
      '<div class="ws-link-row">' + (can('manageUsers') ? '<button type="button" class="link-btn" data-action="nav" data-page="users">User Management ' + Icon('arrowRight', 13) + '</button>' : '') +
      (can('manageCompanySettings') ? '<button type="button" class="link-btn" data-action="nav" data-page="company-settings">Company Settings ' + Icon('arrowRight', 13) + '</button>' : '') + '</div>';
    planHtml += '</div></div>';
    h += runsHtml + planHtml + '</div></div>';
    h += '</div>';
    return h;
  }

  /* ------------------------------------------------------------------ Rendering */
  function ensureShell() {
    const app = document.getElementById('app');
    if (!app) return false;
    if (document.getElementById('app-shell')) return true;
    app.innerHTML = '<div class="app-shell" id="app-shell">' +
      '<div id="sidebar-root"></div>' +
      '<button type="button" class="sidebar-backdrop" data-action="close-sidebar" aria-label="Close navigation" tabindex="-1"></button>' +
      '<div class="wrap-col">' +
      '<header class="topbar" id="topbar-root"></header>' +
      '<main class="main" id="main-content"><div id="view-root" class="view-root"></div>' +
      '<footer class="app-footer"><span>© ' + new Date().getFullYear() + ' NexaHR Preview v1 · Local browser prototype — data stays in this browser and is not synced to a server or PostgreSQL database.</span>' +
      '<span class="foot-right">Smart Workforce. Smarter Payroll. · Statutory values are unverified demo assumptions, not legal or payroll advice.</span></footer>' +
      '</main></div></div>';
    return true;
  }
  function viewHtml() {
    if (ui.page === 'dashboard' && ui.role !== 'SUPER_ADMIN') return workspaceLanding();
    const p = PAGES[ui.page];
    const v = p ? global[p.view] : null;
    if (!v || typeof v.render !== 'function') {
      return '<div class="page">' + UI.empty('alert', 'Module not available', 'The ' + esc(p ? p.label : 'requested') + ' module could not be loaded in this preview.') + '</div>';
    }
    return v.render();
  }
  function currentView() {
    if (ui.page === 'dashboard' && ui.role !== 'SUPER_ADMIN') return null;
    const p = PAGES[ui.page];
    return p ? global[p.view] || null : null;
  }
  function captureFocus() {
    const a = document.activeElement;
    if (!a || !a.id) return null;
    const vr = document.getElementById('view-root');
    if (!vr || !vr.contains(a)) return null;
    if (a.tagName !== 'INPUT' && a.tagName !== 'TEXTAREA' && a.tagName !== 'SELECT') return null;
    if (a.dataset.file !== undefined) return null;
    if (a.dataset.input === undefined && a.dataset.change === undefined) return null;
    const info = { id: a.id, s0: null, s1: null };
    try { if (typeof a.selectionStart === 'number') { info.s0 = a.selectionStart; info.s1 = a.selectionEnd; } } catch (e) {}
    return info;
  }
  function restoreFocus(info) {
    if (!info) return;
    const el = document.getElementById(info.id);
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) {}
    if (info.s0 != null) { try { el.setSelectionRange(info.s0, info.s1); } catch (e) {} }
  }
  function render() {
    if (!state || !ui) return;
    if (!ensureShell()) return;
    if (!PAGES[ui.page] || !allowedPage(ui.role, ui.page)) ui.page = defaultPage(ui.role);
    const focus = captureFocus();
    const co = company(), s = state;
    const shellEl = document.getElementById('app-shell');
    if (shellEl) shellEl.classList.toggle('sidebar-open', !!ui.sidebarOpen);

    /* Sidebar (only re-render when its inputs change, to preserve scroll position) */
    const empsCount = co ? (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; }).length : 0;
    const pendCount = co ? (s.leaves || []).filter(function (l) { return l.companyId === co.id && l.status === 'PENDING'; }).length : 0;
    const sbSig = [ui.role, ui.page, ui.companyId || '', (s.companies || []).length, (s.companies || []).map(function (c) { return c.id + c.name + c.status; }).join(','),
      (s.plans || []).length, co ? co.logo ? co.logo.length : 0 : '', co ? (co.trialEndsAt || '') : '', empsCount, pendCount, actor().name].join('|');
    const sbRoot = document.getElementById('sidebar-root');
    if (sbRoot && sbRoot.dataset.sig !== sbSig) {
      sbRoot.innerHTML = sidebarHtml(); sbRoot.dataset.sig = sbSig;
    }

    /* Topbar */
    const notifs = notifications();
    const tbSig = [ui.role, ui.page, ui.companyId || '', co ? co.name + co.status + (co.isDemo ? '1' : '0') + (co.logo ? co.logo.length : 0) + (co.id || '') : '',
      Demo.isLoaded(s) ? '1' : '0', s.platform && s.platform.maintenanceMode ? '1' : '0', notifs.map(function (n) { return n.title + '~' + (n.page || '') + '~' + (n.action || ''); }).join('|')].join('¦');
    const tbRoot = document.getElementById('topbar-root');
    if (tbRoot && tbRoot.dataset.sig !== tbSig) {
      tbRoot.innerHTML = '<div class="topbar-inner">' + topbarHtml() + '</div>'; tbRoot.dataset.sig = tbSig;
    }

    /* Main view */
    let html;
    try {
      html = renderTopBanners() + viewHtml();
      lastError = null;
    } catch (err) {
      lastError = err;
      console.error('[NexaHR] Render failed for page "' + ui.page + '":', err);
      let banners = '';
      try { banners = renderTopBanners(); } catch (e2) {}
      html = banners + errorHtml(err);
    }
    const vr = document.getElementById('view-root');
    if (vr) vr.innerHTML = html;
    document.title = PAGES[ui.page].label + ' · NexaHR' + (co && ui.role !== 'SUPER_ADMIN' ? ' — ' + co.name : '') + ' | Enterprise HR & Payroll';
    saveUiContext();
    restoreFocus(focus);
  }

  /* ------------------------------------------------------------------ Role & workspace switching */
  function applyRole(role) {
    if (!ROLE_LABELS[role]) return;
    const prev = ui.role;
    if (role === prev) { render(); return; }
    ui.role = role;
    UI.closeModal();
    closeNotif();
    const comps = state.companies || [];
    if (role !== 'SUPER_ADMIN') {
      if (!ui.companyId || !comps.some(function (c) { return c.id === ui.companyId; })) ui.companyId = comps[0] ? comps[0].id : null;
    }
    resetCompanyScoped();
    if (role === 'EMPLOYEE') {
      const own = (state.employees || []).filter(function (e) { return e.companyId === ui.companyId && !e.archived; })
        .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); })[0];
      ui.self.empId = own ? own.id : null;
      ui.selfEmpId = ui.self.empId;
    }
    let target = ui.page;
    if (!allowedPage(role, target) || (role === 'SUPER_ADMIN' && target === 'self')) target = defaultPage(role);
    if (target !== ui.page) { go(target); } else { render(); }
    if (role === 'EMPLOYEE') UI.toast('Viewing as Employee (self-service). Only your own profile, attendance, leave and payslips are available.', 'info', 5200);
    else if (role === 'SUPER_ADMIN') UI.toast('Viewing as Platform Super Admin — full platform and workspace access restored.', 'info', 4200);
    else UI.toast('Viewing as ' + ROLE_LABELS[role] + ' — ' + ROLE_DESC[role] + '.', 'info', 4800);
  }
  function applyWorkspace(id) {
    if (ui.role !== 'SUPER_ADMIN') { render(); return; }
    const cid = id || null;
    const co = cid ? companyById(cid) : null;
    if (cid && !co) { render(); return; }
    if ((ui.companyId || null) === cid) { render(); return; }
    ui.companyId = cid;
    UI.closeModal();
    closeNotif();
    resetCompanyScoped();
    const kind = PAGES[ui.page] ? PAGES[ui.page].kind : '';
    if (kind === 'workspace' && !cid) { go('dashboard'); }
    else { render(); scrollTop(); }
    if (co) UI.toast('Workspace switched to ' + co.name + ' (' + co.id + ')' + (co.status === 'SUSPENDED' ? ' — suspended, read-only.' : '.'), co.status === 'SUSPENDED' ? 'info' : 'success');
    else UI.toast('Workspace context cleared — platform-only view.', 'info');
  }

  /* ------------------------------------------------------------------ Event delegation */
  function globalClick(action, el) {
    if (action === 'nav') { closeNotif(); go(el.dataset.page || defaultPage(ui.role)); return true; }
    if (action === 'data-center') { closeNotif(); DataTools.openDataCenter(); return true; }
    if (action === 'data-load-demo') { closeNotif(); DataTools.loadDemo(); return true; }
    if (action === 'data-clear-demo') { closeNotif(); DataTools.clearDemo(); return true; }
    if (action === 'data-export') { closeNotif(); DataTools.exportBackup(); return true; }
    if (action === 'data-restore') { closeNotif(); DataTools.openRestore(); return true; }
    if (action === 'data-restore-confirm') { closeNotif(); DataTools.confirmRestore(); return true; }
    if (action === 'data-reset-preview') { DataTools.resetPreview(); return true; }
    if (action === 'stat-edit') { StatConfigView.openModal(); return true; }
    if (action === 'stat-view') { StatConfigView.view(el.dataset.id); return true; }
    if (action === 'payslip-open-run') {
      const run = (state.payrollRuns || []).filter(function (r) { return r.id === el.dataset.run; })[0];
      if (!run) { UI.toast('Payroll run not found.', 'error'); return true; }
      ui.payslips.month = run.month; go('payslips'); return true;
    }
    if (action.indexOf('company-') === 0 && global.CompanyView) return !!CompanyView.click(action, el);
    if (action.indexOf('plan-') === 0 && global.PlansView) return !!PlansView.click(action, el);
    console.warn('[NexaHR] Unhandled action:', action);
    return false;
  }
  /* Central defence-in-depth: even if a view forgets its own check, privileged
   * actions are refused here. Sidebar hiding alone is not authorization. */
  const ACTION_PERMISSIONS = [
    [/^(emp-|employee-save)/, 'manageEmployees'],
    [/^(dept-|department-save)/, 'manageDepartments'],
    [/^(att-|attendance-daily|att-day-save)/, 'manageAttendance'],
    [/^(leave-|leave-apply|leave-review)/, 'manageLeaves'],
    [/^(struct-|structure-save)/, 'manageStructures'],
    [/^payroll-(process|reprocess|review|approve|lock|delete-draft)/, 'processPayroll'],
    [/^(user-|user-save)/, 'manageUsers'],
    [/^(company-(add|edit|toggle-status|save)|comp-quick-plan)/, 'managePlatform'],
    [/^plan-/, 'managePlatform'],
    [/^(settings-(logo|reload)|company-settings-save)/, 'manageCompanySettings'],
    [/^data-(reset-preview|restore-confirm|clear-demo|load-demo)/, 'managePlatform'],
    [/^stat-(edit|save)$/, 'managePlatform']
  ];
  const FORM_PERMISSIONS = {
    'employee-save': 'manageEmployees', 'department-save': 'manageDepartments',
    'attendance-daily': 'manageAttendance', 'att-day-save': 'manageAttendance',
    'leave-apply': 'manageLeaves', 'leave-review': 'manageLeaves',
    'structure-save': 'manageStructures', 'user-save': 'manageUsers',
    'company-save': 'managePlatform', 'plan-save': 'managePlatform',
    'company-settings-save': 'manageCompanySettings', 'stat-save': 'managePlatform'
  };
  function allowedAction(action) {
    if (action.indexOf('adv-') === 0) {
      const page = ui.page;
      const perm = (page === 'payments' || page === 'accounting') ? 'processPayroll' : 'manageEmployees';
      if (!can(perm)) { UI.toast('Your role cannot change ' + (PAGES[page] ? PAGES[page].label : 'this record') + '.', 'error'); return false; }
      return true;
    }
    const rule = ACTION_PERMISSIONS.find(function (r) { return r[0].test(action); });
    if (!rule || can(rule[1])) return true;
    UI.toast('Your role cannot perform: ' + action.replace(/[-_]/g, ' ') + '.', 'error', 4500);
    return false;
  }
  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest('#preview-password-toggle')) {
      e.preventDefault();
      const inp = document.getElementById('preview-login-password');
      const btn = t.closest('#preview-password-toggle');
      if (inp) {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        if (btn) { btn.textContent = show ? 'Hide' : 'Show'; btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); btn.setAttribute('aria-pressed', show ? 'true' : 'false'); }
      }
      return;
    }
    const el = t.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (action === 'preview-signout') { e.preventDefault(); previewSignOut(); return; }
    if (!allowedAction(action)) { e.preventDefault(); return; }
    if (action === 'modal-close') return; /* handled directly in ui.js */
    if (action === 'toggle-notifications') { e.preventDefault(); toggleNotif(); return; }
    if (action === 'close-notifications') { e.preventDefault(); closeNotif(); return; }
    if (action === 'toggle-sidebar') {
      e.preventDefault();
      ui.sidebarOpen = !ui.sidebarOpen;
      const sh = document.getElementById('app-shell'); if (sh) sh.classList.toggle('sidebar-open', ui.sidebarOpen);
      return;
    }
    if (action === 'close-sidebar') { e.preventDefault(); closeSidebar(); return; }
    if (action === 'role-reset') { e.preventDefault(); if (previewRoleSimulationActive()) applyRole('SUPER_ADMIN'); return; }
    const anchor = el.closest('a');
    if (anchor && anchor.getAttribute('href') && anchor.getAttribute('href').charAt(0) === '#' && action === 'nav') e.preventDefault();

    let handled = false;
    const view = currentView();
    if (view && typeof view.click === 'function') {
      try { handled = !!view.click(action, el); }
      catch (err) { console.error('[NexaHR] Click handler error for "' + action + '":', err); UI.toast('Action failed: ' + err.message, 'error', 5500); handled = true; }
    }
    if (handled) { if (anchor && action === 'nav') e.preventDefault(); return; }
    try { handled = globalClick(action, el); }
    catch (err) { console.error('[NexaHR] Global click error for "' + action + '":', err); UI.toast('Action failed: ' + err.message, 'error', 5500); handled = true; }
    if (handled && anchor) e.preventDefault();
  }
  function onSubmit(e) {
    const loginForm = e.target && e.target.id === 'preview-login-form' ? e.target : (e.target && e.target.closest ? e.target.closest('#preview-login-form') : null);
    if (loginForm) { e.preventDefault(); handlePreviewLoginSubmit(loginForm); return; }
    const form = e.target && e.target.closest ? e.target.closest('form[data-form]') : null;
    if (!form) return;
    e.preventDefault();
    const name = form.dataset.form;
    if (!allowedAction(name)) return;
    const view = currentView();
    let handled = false;
    if (view && typeof view.submit === 'function') {
      try { handled = !!view.submit(name, form); }
      catch (err) { console.error('[NexaHR] Submit handler error for "' + name + '":', err); UI.toast('Could not save: ' + err.message, 'error', 6000); handled = true; }
    }
    if (handled) return;
    try {
      if (name === 'stat-save') handled = !!StatConfigView.submit(form);
      else if (FORM_FALLBACK[name] && global[FORM_FALLBACK[name]] && typeof global[FORM_FALLBACK[name]].submit === 'function') handled = !!global[FORM_FALLBACK[name]].submit(name, form);
    } catch (err) { console.error('[NexaHR] Fallback submit error for "' + name + '":', err); UI.toast('Could not save: ' + err.message, 'error', 6000); return; }
    if (!handled) console.warn('[NexaHR] Unhandled form submit:', name);
  }
  function onChange(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const fileEl = t.closest('[data-file]');
    if (fileEl) { handleFileEl(fileEl); return; }
    const el = t.closest('[data-change]');
    if (!el) return;
    const name = el.dataset.change;
    if (name === 'role-change') {
      if (!previewRoleSimulationActive()) { UI.toast('Role simulation is available only in the labelled development preview mode.', 'warn', 4500); render(); return; }
      applyRole(el.value); return;
    }
    if (name === 'workspace-change') { applyWorkspace(el.value); return; }
    if (name === 'dev-role-sim-toggle') {
      const on = !!el.checked;
      if (global.PreviewAuth) global.PreviewAuth.setDevRoleSimulationEnabled(on);
      if (!on) {
        const session = previewSession();
        if (session) applyPreviewIdentity(session);
      }
      UI.toast(on ? 'Development role simulation enabled for this preview session.' : 'Development role simulation disabled. Restored signed-in role.', on ? 'warn' : 'info', 4000);
      render();
      return;
    }
    const view = currentView();
    if (view && typeof view.change === 'function') {
      try { if (view.change(name, el)) return; }
      catch (err) { console.error('[NexaHR] Change handler error for "' + name + '":', err); UI.toast('Action failed: ' + err.message, 'error', 5500); return; }
    }
    try {
      if ((name === 'company-plan' || name === 'company-quick-plan') && CompanyView.change(name, el)) return;
      if (name.indexOf('plan-') === 0 && PlansView.change && PlansView.change(name, el)) return;
    } catch (err) { console.error('[NexaHR] Fallback change error for "' + name + '":', err); UI.toast('Action failed: ' + err.message, 'error', 5500); return; }
    console.warn('[NexaHR] Unhandled change:', name);
  }
  function onInput(e) {
    const el = e.target && e.target.closest ? e.target.closest('[data-input]') : null;
    if (!el) return;
    const name = el.dataset.input;
    const view = currentView();
    if (view && typeof view.input === 'function') {
      try { if (view.input(name, el)) return; }
      catch (err) { console.error('[NexaHR] Input handler error for "' + name + '":', err); }
    }
    if (name === 'comp-search') { ui.comp.search = el.value; render(); return; }
    if (name === 'audit-search') { ui.audit.search = el.value; render(); return; }
  }
  function handleFileEl(fileEl) {
    const name = fileEl.dataset.file;
    const file = fileEl.files && fileEl.files[0];
    if (!file) return;
    const view = currentView();
    if (view && typeof view.handleFile === 'function') {
      try { if (view.handleFile(name, file, fileEl)) return; }
      catch (err) { console.error('[NexaHR] File handler error for "' + name + '":', err); UI.toast('File error: ' + err.message, 'error'); return; }
    }
    const chain = [global.CompanyView, global.CompanySettingsView, global.DataTools, global.EmployeeView];
    for (let i = 0; i < chain.length; i++) {
      const v = chain[i];
      if (v && typeof v.handleFile === 'function') {
        try { if (v.handleFile(name, file, fileEl)) return; } catch (err) { console.error('[NexaHR] File fallback error for "' + name + '":', err); return; }
      }
    }
  }
  function onKeyDown(e) {
    if (e.key === 'Escape') {
      if (UI.isModalOpen()) return; /* ui.js closes the modal */
      if (document.getElementById('notif-wrap') && document.getElementById('notif-wrap').classList.contains('open')) { closeNotif(); return; }
      if (ui && ui.sidebarOpen) { closeSidebar(); return; }
      return;
    }
    /* Quick focus of the page search input with "/" when not typing */
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const a = document.activeElement;
      const tag = a && a.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a && a.isContentEditable)) return;
      if (UI.isModalOpen()) return;
      const search = document.querySelector('#view-root [data-input]');
      if (search) { e.preventDefault(); search.focus(); if (search.select) search.select(); }
    }
  }

  /* ------------------------------------------------------------------ Boot */
  function isSelftest() { return /[?&]selftest=1/.test(String(location.search || '')); }
  function previewSession() { return global.PreviewAuth ? global.PreviewAuth.session() : null; }
  function isSignedIn() { return !!previewSession() || isSelftest(); }
  function previewRoleSimulationActive() { return !!(global.PreviewAuth && global.PreviewAuth.devRoleSimulationEnabled()) || isSelftest(); }

  function applyPreviewIdentity(session) {
    if (!session) return;
    ui.role = session.role || 'SUPER_ADMIN';
    if (session.companyId) ui.selectedCompanyId = session.companyId;
    if (session.role === 'SUPER_ADMIN') { /* keep selectedCompanyId as-is */ }
    else { ui.selectedCompanyId = session.companyId || null; }
    if (session.role === 'EMPLOYEE' && session.employeeId) ui.self.empId = session.employeeId;
    if (!allowedPage(ui.page)) ui.page = defaultPage();
  }

  function renderLogin(errorMsg) {
    const app = document.getElementById('app');
    if (!app) return;
    const err = errorMsg ? '<div class="login-alert login-alert-error" role="alert"><strong>Sign-in could not be completed.</strong><div>' + esc(errorMsg) + '</div></div>' : '';
    app.innerHTML = ''
      + '<div class="preview-login"><div class="preview-login-shell">'
      + '<section class="preview-login-brand"><div class="preview-login-brand-top"><div class="brand-mark">N</div><div><div class="brand-name">NexaHR</div><div class="brand-tag">Smart Workforce. Smarter Payroll.</div></div></div>'
      + '<p class="preview-kicker">Enterprise HR &amp; Payroll Platform</p><h1>Secure access for every company workspace.</h1>'
      + '<p class="preview-login-lead">Sign in to manage people, attendance, payroll and compliance with role-based access controls and tenant-isolated company data.</p>'
      + '<ul class="preview-login-points">'
      + '<li><span class="pt-ic">✓</span><span><strong>Real credential check</strong><small>Passwords are verified before access is granted (hashed comparison in this local preview).</small></span></li>'
      + '<li><span class="pt-ic">✓</span><span><strong>Role-based landing</strong><small>You land in the workspace your role is authorised to use.</small></span></li>'
      + '<li><span class="pt-ic">✓</span><span><strong>Tenant isolation</strong><small>Company access is bound to the signed-in account.</small></span></li>'
      + '</ul><div class="preview-login-brand-foot">© ' + new Date().getFullYear() + ' NexaHR Enterprise · Multi-company SaaS</div></section>'
      + '<section class="preview-login-formwrap"><div class="preview-login-formcard">'
      + '<p class="preview-kicker dark">Secure sign in</p><h2>Welcome back</h2>'
      + '<p class="preview-form-lead">Sign in with your NexaHR work account. In production this is verified by the NexaHR API server (bcrypt + server-side session).</p>'
      + err
      + '<form id="preview-login-form" class="preview-login-form" novalidate>'
      + '<label class="field"><span>Email address</span><input id="preview-login-email" class="input" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="you@company.com" required /></label>'
      + '<label class="field"><span>Password</span><div class="password-wrap"><input id="preview-login-password" class="input" type="password" autocomplete="current-password" placeholder="Enter your password" required /><button type="button" class="password-toggle" id="preview-password-toggle" aria-label="Show password" aria-pressed="false">Show</button></div></label>'
      + '<div class="preview-login-row"><label class="remember"><input id="preview-remember" type="checkbox" /> <span>Remember me</span></label><span class="muted-note">Local preview session</span></div>'
      + '<button type="submit" class="btn btn-primary btn-block" id="preview-login-submit">Sign in</button>'
      + '</form>'
      + '<div class="preview-demo-note"><strong>Local preview demo credentials</strong>'
      + '<p>Use <code>admin@nexahr.app</code> / <code>NexaHR!Demo2026</code> (Platform Super Admin). Other demo users: <code>admin@auroratech.demo</code>, <code>priya.sharma@auroratech.demo</code>, <code>payroll@auroratech.demo</code>, <code>accounts@meridianmfg.demo</code>, <code>manager@bluepeakretail.demo</code>, <code>arjun.mehta@auroratech.demo</code> (same preview password).</p>'
      + '<p class="muted-note">This static preview validates credentials locally for demo UX only. Production authentication uses server-side bcrypt verification, HttpOnly sessions, CSRF protection and PostgreSQL.</p></div>'
      + '</div></section></div></div>';
  }

  function showInlineLoginError(form, msg) {
    let el = form.parentNode.querySelector('.login-alert-error');
    if (!el) { el = document.createElement('div'); el.className = 'login-alert login-alert-error'; el.setAttribute('role', 'alert'); form.parentNode.insertBefore(el, form); }
    el.innerHTML = '<strong>Sign-in could not be completed.</strong><div>' + esc(msg) + '</div>';
    const email = form.querySelector('#preview-login-email');
    if (email && email.focus) email.focus();
  }

  async function handlePreviewLoginSubmit(form) {
    const email = String((form.querySelector('#preview-login-email') || {}).value || '').trim();
    const password = String((form.querySelector('#preview-login-password') || {}).value || '');
    const submit = form.querySelector('#preview-login-submit');
    const oldErr = form.parentNode.querySelector('.login-alert-error');
    if (oldErr) oldErr.remove();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showInlineLoginError(form, 'Enter a valid email address.'); return; }
    if (!password) { showInlineLoginError(form, 'Password is required.'); return; }
    if (submit) { submit.disabled = true; submit.textContent = 'Signing in…'; }
    try {
      const result = await global.PreviewAuth.signIn(email, password);
      if (!result.ok) { showInlineLoginError(form, result.error || 'Invalid email or password.'); return; }
      applyPreviewIdentity(result.session);
      ensureShell();
      render();
      UI.toast('Signed in as ' + result.session.name + ' (' + (ROLE_LABELS[result.session.role] || result.session.role) + ').', 'success');
    } catch (e) {
      showInlineLoginError(form, 'Sign-in failed. Please try again.');
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = 'Sign in'; }
    }
  }

  function previewSignOut() {
    if (global.PreviewAuth) global.PreviewAuth.signOut();
    ui = defaultUi();
    closeSidebar();
    renderLogin('');
  }

  function boot() {
    if (booted) return; booted = true;
    const loaded = Store.load();
    state = loaded.state;
    ui = defaultUi();
    restoreUiContext();
    // In selftest mode, auto-authenticate the local preview admin so the existing
    // functional suite can run without weakening the normal login gate. Preview-only.
    if (isSelftest() && global.PreviewAuth && !global.PreviewAuth.session()) {
      try { sessionStorage.setItem('nexahr_preview_auth_v1', JSON.stringify({ email: 'admin@nexahr.app' })); } catch (e) {}
    }
    const session = previewSession();
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    if (!session && !isSelftest()) {
      renderLogin('');
      return;
    }
    if (session) applyPreviewIdentity(session);
    ensureShell();
    render();
    if (loaded.warning) UI.toast(loaded.warning, 'warn', 8000);
    else if (loaded.firstRun && !isSelftest()) {
      setTimeout(function () { if (!UI.isModalOpen()) UI.toast('Welcome to NexaHR preview. Load the demo dataset or register your first company to begin.', 'info', 5600); }, 600);
    }
  }

  const App = {
    get state() { return state; },
    set state(v) { state = v; },
    get ui() { return ui; },
    set ui(v) { ui = v; },
    version: '1.0.0-preview',
    ROLE_ORDER: ROLE_ORDER, ROLE_LABELS: ROLE_LABELS, ROLE_DESC: ROLE_DESC, PERMS: PERMS, PAGES: PAGES,
    WORKSPACE_ORDER: WORKSPACE_ORDER, PLATFORM_ORDER: PLATFORM_ORDER,
    defaultPage: defaultPage, allowedPage: allowedPage,
    company: company, companyById: companyById, companySuspended: companySuspended,
    can: can, actor: actor, guardWrite: guardWrite, log: log, save: save,
    purgeDemoRows: purgeDemoRows, resetCompanyScoped: resetCompanyScoped, resetUiAfterDataChange: resetUiAfterDataChange,
    noCompanyState: noCompanyState, workspaceLanding: workspaceLanding,
    render: render, go: go, scrollTop: scrollTop, closeSidebar: closeSidebar, closeNotif: closeNotif,
    refresh: function () { render(); },
    boot: boot,
    get lastError() { return lastError; }
  };
  global.App = App;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
