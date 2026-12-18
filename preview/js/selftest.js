/* NexaHR Preview — automated self-test harness (runs ONLY when the URL contains ?selftest=1).
   Usage:
     index.html?selftest=1                  → runs the full functional test suite in the browser and prints a report
     index.html?selftest=1&shot=1&...       → scripted screenshot setup (used by maintainers for visual QA)
   The harness is never loaded in normal use and does not modify data unless explicitly invoked. */
(function (global) {
  'use strict';
  const params = new URLSearchParams(global.location.search || '');
  if (!params.has('selftest')) return;
  const doc = global.document;
  const Q = new URLSearchParams(global.location.search || '');

  /* ------------------------------------------------------------------ error capture */
  const errors = [];
  const warns = [];
  global.addEventListener('error', function (e) {
    errors.push('window.error: ' + (e.message || 'error') + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0) + ':' + (e.colno || 0));
  });
  global.addEventListener('unhandledrejection', function (e) {
    errors.push('unhandledrejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)));
  });
  const nativeError = console.error.bind(console);
  console.error = function () {
    errors.push('console.error: ' + Array.prototype.slice.call(arguments).map(function (a) { return a && a.stack ? a.stack : String(a); }).join(' '));
    nativeError.apply(console, arguments);
  };
  const nativeWarn = console.warn.bind(console);
  console.warn = function () {
    warns.push(Array.prototype.slice.call(arguments).map(String).join(' '));
    nativeWarn.apply(console, arguments);
  };

  /* ------------------------------------------------------------------ tiny helpers */
  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function frame() { return new Promise(function (res) { (global.requestAnimationFrame || setTimeout)(function () { res(); }); }); }
  function clearToasts() { $$('#toast-root > *').forEach(function (t) { t.remove(); }); }
  function closeModal() { if (global.UI && global.UI.isModalOpen()) global.UI.closeModal(); }
  function lastToastText() { const ts = $$('#toast-root > *'); return ts.length ? ts[ts.length - 1].textContent : ''; }

  /* ------------------------------------------------------------------ screenshot scenario mode */
  if (Q.get('shot') === '1') {
    function runShot() {
      const S = global.App, st = S.state;
      try {
        if (!doc.getElementById('nx-shot-noanim')) {
          const stl = doc.createElement('style'); stl.id = 'nx-shot-noanim';
          stl.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }';
          doc.head.appendChild(stl);
        }
        if (Q.get('demo') === '1' && !global.Demo.isLoaded(st)) { global.DataTools.applyDemo(); clearToasts(); }
        const comp = Q.get('company');
        if (comp) {
          const ws = $('#workspace-select');
          if (ws) { ws.value = comp; ws.dispatchEvent(new Event('change', { bubbles: true })); }
          else { S.ui.companyId = comp; S.resetCompanyScoped(); }
        }
        const role = Q.get('role');
        if (role) {
          const rs = $('[data-change="role-change"]');
          if (rs) { rs.value = role; rs.dispatchEvent(new Event('change', { bubbles: true })); }
        }
        const page = Q.get('page');
        if (page) S.go(page);
        const setup = Q.get('setup');
        if (setup && SHOT_SETUPS[setup]) SHOT_SETUPS[setup]();
        clearToasts();
        setTimeout(function () {
          const action = Q.get('click');
          if (action) { const el = $('[data-action="' + action + '"]'); if (el) el.click(); else doc.title = 'SHOT NO ACTION ' + action; }
          const modalClick = Q.get('modalclick');
          if (modalClick) { const el = $('#modal-root [data-action="' + modalClick + '"]'); if (el) el.click(); }
          clearToasts();
          if (Q.get('diag') === '1') {
            const vw = global.innerWidth;
            const wide = [];
            $$('body *').forEach(function (el) {
              if (el.closest('#nx-diag')) return;
              const r = el.getBoundingClientRect();
              if (r.width > 0 && (r.right > vw + 2 || r.width > vw + 2)) {
                wide.push((el.tagName.toLowerCase()) + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '') + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ' w' + Math.round(r.width) + ']');
              }
            });
            const pre = doc.createElement('pre'); pre.id = 'nx-diag';
            pre.textContent = JSON.stringify({ innerWidth: vw, docScrollWidth: doc.documentElement.scrollWidth, bodyScrollWidth: doc.body.scrollWidth, wide: wide.slice(0, 70) }, null, 1);
            pre.style.cssText = 'display:none';
            doc.body.appendChild(pre);
          }
          doc.documentElement.setAttribute('data-shot-ready', '1');
        }, 30);
      } catch (e) { nativeError.call(console, 'shot setup failed', e); }
    }
    const SHOT_SETUPS = {
      'att-calendar': function () { const b = $('[data-action="att-tab"][data-tab="calendar"]'); if (b) b.click(); },
      'att-employee': function () { const b = $('[data-action="att-tab"][data-tab="employee"]'); if (b) b.click(); },
      'att-bulk': function () { const b = $('[data-action="att-tab"][data-tab="bulk"]'); if (b) b.click(); },
      'emp-profile': function () { const b = $('[data-action="emp-view"]'); if (b) b.click(); },
      'payroll-history': function () { const b = $('[data-action="payroll-goto-history"]'); if (b) b.click(); },
      'payroll-run': function () {
        const h = $('[data-action="payroll-goto-history"]'); if (h) h.click();
        const b = $('[data-action="payroll-open-run"]'); if (b) b.click();
      },
      'payroll-record': function () {
        const h = $('[data-action="payroll-goto-history"]'); if (h) h.click();
        const b = $('[data-action="payroll-open-run"]'); if (b) b.click();
        const r = $('[data-action="payroll-record"]'); if (r) r.click();
      },
      'payslip-preview': function () { const b = $('[data-action="payslip-preview"]'); if (b) b.click(); },
      'payroll-review': function () { const b = $('[data-action="payroll-review"]'); if (b) b.click(); },
      'stat-view': function () { const b = $('[data-action="stat-view"]'); if (b) b.click(); },
      'company-view': function () { const b = $('[data-action="company-view"]'); if (b) b.click(); }
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { setTimeout(runShot, 60); });
    else setTimeout(runShot, 60);
    return;
  }

  /* ------------------------------------------------------------------ full functional suite */
  const TESTS = [];
  const results = [];
  let currentGroup = 'General';
  let suiteStarted = 0;

  function group(name) { currentGroup = name; }
  function T(name, fn) { TESTS.push({ group: currentGroup, name: name, fn: fn }); }
  function fmtVal(v) {
    if (typeof v === 'string') return '"' + (v.length > 180 ? v.slice(0, 177) + '…' : v) + '"';
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  function assert(cond, msg) { if (!cond) throw new Error(msg); }
  function eq(actual, expected, msg) { if (actual !== expected) throw new Error(msg + ' — expected ' + fmtVal(expected) + ', got ' + fmtVal(actual)); }
  function neq(actual, unexpected, msg) { if (actual === unexpected) throw new Error(msg + ' — value should not equal ' + fmtVal(unexpected)); }
  function near(actual, expected, msg) { if (Math.abs(Number(actual) - Number(expected)) > 0.0001) throw new Error(msg + ' — expected ' + expected + ', got ' + actual); }
  function includes(haystack, needle, msg) { if (String(haystack).indexOf(needle) === -1) throw new Error(msg + ' — "' + needle + '" not found'); }
  function viewText() { const v = doc.getElementById('view-root'); return v ? v.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function viewHtml() { const v = doc.getElementById('view-root'); return v ? v.innerHTML : ''; }
  function rowsIn(sel) { return $$((sel || '#view-root') + ' .table tbody tr'); }
  function setVal(form, name, value) {
    const el = form.elements[name];
    assert(el, 'Form field not found: ' + name);
    if (el.type === 'checkbox') el.checked = !!value;
    else el.value = String(value);
    if (el.tagName === 'SELECT') eq(el.value, String(value), 'Select "' + name + '" did not accept value');
  }
  function fill(form, values) { Object.keys(values).forEach(function (k) { setVal(form, k, values[k]); }); }
  function submitForm(form) {
    if (typeof form === 'string') form = doc.getElementById(form);
    assert(form, 'Form not found to submit');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }
  function clickAction(action, id) {
    const sel = '[data-action="' + action + '"]' + (id ? '[data-id="' + id + '"]' : '');
    const el = $(sel);
    assert(el, 'No clickable element for action "' + action + '"' + (id ? ' (' + id + ')' : ''));
    el.click();
    return el;
  }
  function confirmNow() {
    const ok = doc.getElementById('ui-confirm-ok');
    assert(ok, 'Confirmation dialog did not open');
    const txt = doc.getElementById('ui-confirm-text');
    if (txt && ok.disabled) {
      const required = txt.getAttribute('placeholder') || '';
      txt.value = required;
      txt.dispatchEvent(new Event('input', { bubbles: true }));
      assert(!ok.disabled, 'Confirmation text "' + required + '" was not accepted');
    }
    ok.click();
  }
  function modalText() { const b = doc.getElementById('modal-body'); return b ? b.textContent.replace(/\s+/g, ' ') : ''; }
  function lastToast() { const ts = $$('#toast-root > *'); return ts.length ? ts[ts.length - 1].textContent : ''; }
  function resetPreview() {
    UI.closeModal(); clearToasts();
    App.state = Store.defaults();
    App.ui.role = 'SUPER_ADMIN'; App.ui.companyId = null; App.ui.page = 'dashboard';
    App.resetUiAfterDataChange();
    Store.save(App.state);
    App.go('dashboard');
    clearToasts();
  }
  function selectWorkspace(id) {
    const ws = $('#workspace-select');
    if (ws) { ws.value = id; ws.dispatchEvent(new Event('change', { bubbles: true })); }
    else { App.ui.companyId = id; App.resetCompanyScoped(); App.render(); }
    clearToasts();
  }
  function setRole(role) {
    const sel = $('[data-change="role-change"]');
    assert(sel, 'Role selector is not available');
    sel.value = role;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    clearToasts();
  }
  function navigate(page) { App.go(page); clearToasts(); }

  function whenBooted() {
    return new Promise(function (resolve) {
      let tries = 0;
      (function wait() {
        if (global.App && global.App.state && doc.getElementById('view-root')) return resolve(true);
        if (tries++ > 400) return resolve(false);
        setTimeout(wait, 15);
      })();
    });
  }
  function nextTick() { return new Promise(function (res) { setTimeout(res, 30); }); }

  /* A saved snapshot keeps the person's real preview data intact across a selftest run. */
  let originalState = null, originalUi = null;

  /* ------------------------------------------------------------------ groups */

  group('Data & utilities');
  T('Money parsing, formatting and words use integer paise', function () {
    eq(U.parseRupees('1,234.56'), 123456, 'parseRupees Indian-style amount');
    eq(U.parseRupees('\u20B9 99'), 9900, 'parseRupees symbol + whole rupees');
    eq(U.parseRupees('12.3'), 1230, 'parseRupees single decimal');
    eq(U.parseRupees('abc'), null, 'parseRupees rejects text');
    eq(U.parseRupees('1.234'), null, 'parseRupees rejects 3 decimals');
    eq(U.formatPaise(123456, { symbol: false }), '1,234.56', 'formatPaise Indian grouping');
    eq(U.formatPaise(-500), '-₹5.00', 'formatPaise negative');
    eq(U.amountInWords(123456), 'Rupees One Thousand Two Hundred Thirty Four and Fifty Six Paise Only', 'amountInWords with paise');
    eq(U.amountInWords(0), 'Rupees Zero Only', 'amountInWords zero');
    eq(U.paiseToPlain(1500000), '15000', 'paiseToPlain strips paise when zero');
  });

  T('Inclusive date arithmetic and month helpers', function () {
    eq(U.daysBetween('2026-01-01', '2026-01-01'), 1, 'same-day span is inclusive');
    eq(U.daysBetween('2026-01-01', '2026-01-31'), 31, 'January span');
    eq(U.daysBetween('2026-02-01', '2026-02-28'), 28, 'February 2026 span');
    eq(U.eachDate('2026-02-27', '2026-03-02').length, 4, 'eachDate crosses month end');
    eq(U.daysInMonth('2024-02'), 29, 'leap year days');
    eq(U.addDaysISO('2026-12-31', 1), '2027-01-01', 'addDaysISO crosses year');
  });

  T('Baseline plans and platform configuration are seeded', function () {
    resetPreview();
    const s = App.state;
    eq(s.companies.length, 0, 'first-run has no companies');
    eq(s.employees.length, 0, 'first-run has no employees');
    eq(s.plans.length, 3, 'three subscription plans seeded');
    const names = s.plans.map(function (p) { return p.name; });
    includes(names.join(','), 'Starter', 'Starter plan');
    includes(names.join(','), 'Professional', 'Professional plan');
    includes(names.join(','), 'Enterprise', 'Enterprise plan');
    eq(s.plans.filter(function (p) { return p.popular; })[0].code, 'PROFESSIONAL', 'Professional is popular');
    eq(s.users.length, 1, 'platform super admin seeded');
    eq(s.users[0].role, 'SUPER_ADMIN', 'seeded user is super admin');
    eq(s.statutoryConfigs.length, 1, 'baseline statutory config seeded');
    eq(s.statutoryConfigs[0].pfEmployeeRate, 12, 'PF rate baseline');
    eq(Store.validateState(s).ok, true, 'baseline state passes schema validation');
  });

  T('Empty workspace shows zero-data onboarding, not demo data', function () {
    resetPreview();
    navigate('dashboard');
    eq(App.state.companies.length, 0, 'no companies in empty state');
    eq(global.Demo.isLoaded(App.state), false, 'demo is not loaded automatically');
    const raw = localStorage.getItem(Store.KEY) || '';
    eq(raw.indexOf('CMP-D1001'), -1, 'localStorage contains no demo company IDs');
    assert(viewText().length > 40, 'empty dashboard renders content');
    assert($('[data-action="company-add"]') || $('[data-action="data-load-demo"]'), 'empty state offers register / load-demo actions');
  });

  T('Explicit demo load creates the full tagged dataset', function () {
    resetPreview();
    global.DataTools.applyDemo();
    clearToasts();
    const s = App.state;
    eq(s.companies.length, 3, 'demo companies created');
    eq(s.employees.length, 15, 'demo employees created');
    eq(s.departments.length, 9, 'three demo departments per company');
    eq(s.salaryStructures.length, 4, 'demo salary structures created');
    eq(s.payrollRuns.length, 4, 'demo payroll runs created');
    assert(s.payrollRecords.length >= 10, 'demo payroll records created');
    eq(s.leaves.length, 6, 'demo leave requests created');
    eq(s.users.length, 8, 'platform + 7 workspace demo users');
    assert(s.auditLogs.length >= 9, 'demo activity logs created');
    eq(global.Demo.isLoaded(s), true, 'Demo.isLoaded recognises the dataset');
    const ids = s.companies.map(function (c) { return c.id; }).sort();
    eq(ids.join(','), 'CMP-D1001,CMP-D1002,CMP-D1003', 'demo company IDs are stable');
    const statuses = s.companies.map(function (c) { return c.id + ':' + c.status; }).sort().join(',');
    eq(statuses, 'CMP-D1001:ACTIVE,CMP-D1002:TRIAL,CMP-D1003:SUSPENDED', 'demo company statuses');
    s.companies.forEach(function (c) { eq(c.isDemo, true, c.id + ' is tagged DEMO'); });
    s.employees.forEach(function (e) { eq(e.isDemo, true, e.empCode + ' is tagged DEMO'); });
    s.payrollRuns.forEach(function (r) { eq(r.isDemo, true, r.id + ' is tagged DEMO'); });
    const loadLogs = s.auditLogs.filter(function (l) { return l.action === 'Loaded demo dataset'; });
    eq(loadLogs.length, 1, 'demo load is logged exactly once');
    eq(App.ui.companyId, 'CMP-D1001', 'demo load selects the primary workspace');
  });

  T('Demo data is isolated per company', function () {
    const s = App.state;
    ['CMP-D1001', 'CMP-D1002', 'CMP-D1003'].forEach(function (cid) {
      eq(s.employees.filter(function (e) { return e.companyId === cid; }).length, 5, cid + ' has five employees');
      eq(s.departments.filter(function (d) { return d.companyId === cid; }).length, 3, cid + ' has three departments');
      assert(s.salaryStructures.some(function (st) { return st.companyId === cid; }), cid + ' has a salary structure');
      assert(s.attendance.some(function (a) { return a.companyId === cid; }), cid + ' has attendance rows');
    });
    s.attendance.forEach(function (a) { assert(['CMP-D1001', 'CMP-D1002', 'CMP-D1003'].indexOf(a.companyId) !== -1, 'attendance in demo company'); });
  });

  group('Rendering & filtering');
  T('Platform dashboard renders KPIs, charts and recent activity', function () {
    selectWorkspace('CMP-D1001');
    navigate('dashboard');
    const txt = viewText();
    eq(App.ui.role, 'SUPER_ADMIN', 'still super admin');
    includes(txt, 'Platform Dashboard', 'dashboard heading');
    includes(txt, 'Total Companies', 'total companies KPI');
    includes(txt, 'Total Employees', 'total employees KPI');
    includes(txt, 'Monthly Subscription Revenue', 'revenue KPI');
    includes(txt, 'Total Payroll Processed', 'payroll KPI');
    includes(txt, 'Company Growth', 'growth chart card');
    includes(txt, 'Recently Registered Companies', 'recent companies list');
    assert($$('#view-root .chart-svg').length >= 2, 'SVG charts rendered');
    assert($$('#view-root .kpi-card').length >= 6, 'platform KPI cards rendered');
  });

  T('Every platform and workspace page renders without a runtime error', function () {
    selectWorkspace('CMP-D1001');
    const failures = [];
    Object.keys(App.PAGES).forEach(function (page) {
      if (page === 'self') return; /* super-admin self route is covered by the employee role test */
      try {
        navigate(page);
        if (App.lastError) { failures.push(page + ': ' + App.lastError.message); return; }
        const html = viewHtml();
        if (html.length < 400) failures.push(page + ': suspiciously small output');
        if (viewText().indexOf('This page could not be rendered') !== -1) failures.push(page + ': error panel rendered');
        if (doc.title.indexOf(App.PAGES[page].label) === -1) failures.push(page + ': title mismatch');
      } catch (e) { failures.push(page + ': ' + e.message); }
    });
    eq(failures.join(' | '), '', 'all page renders clean');
  });

  T('Company search and status filters narrow the list', function () {
    selectWorkspace('CMP-D1001');
    navigate('companies');
    App.ui.comp = { search: 'Aurora', status: '', plan: '' }; App.render();
    eq(rowsIn().length, 1, 'search matches Aurora only');
    App.ui.comp = { search: '', status: 'TRIAL', plan: '' }; App.render();
    eq(rowsIn().length, 1, 'trial filter matches Meridian');
    assert(viewText().indexOf('Meridian') !== -1, 'filtered table shows Meridian');
    App.ui.comp = { search: '', status: 'SUSPENDED', plan: '' }; App.render();
    eq(rowsIn().length, 1, 'suspended filter matches BluePeak');
    App.ui.comp = { search: '', status: '', plan: 'PLAN-PROFESSIONAL' }; App.render();
    eq(rowsIn().length, 1, 'plan filter matches one company');
    clickAction('comp-clear-filters');
    eq(App.ui.comp.search + App.ui.comp.status + App.ui.comp.plan, '', 'clear filters action resets state');
    eq(rowsIn().length, 3, 'all companies restored');
  });

  T('Employee search and filters work inside a company', function () {
    selectWorkspace('CMP-D1001');
    navigate('employees');
    App.ui.emp.search = 'Priya'; App.ui.emp.dept = ''; App.ui.emp.status = ''; App.render();
    eq(rowsIn().length, 1, 'employee name search returns one row');
    includes(viewText(), 'Priya Sharma', 'matched employee visible');
    const deptId = App.state.departments.filter(function (d) { return d.companyId === 'CMP-D1001'; })[0].id;
    App.ui.emp.search = ''; App.ui.emp.dept = deptId; App.render();
    assert(rowsIn().length >= 1, 'department filter returns rows');
    clickAction('emp-clear-filters');
    eq(App.ui.emp.search + App.ui.emp.dept + App.ui.emp.status, '', 'employee filters cleared');
    eq(rowsIn().length, 5, 'all Aurora employees listed');
  });

  group('Roles & permissions');
  T('Role routing matrix matches the permission model', function () {
    App.state = global.Demo.isLoaded(App.state) ? App.state : App.state;
    eq(App.allowedPage('EMPLOYEE', 'self'), true, 'employee may open self');
    eq(App.allowedPage('EMPLOYEE', 'employees'), false, 'employee may not open employee admin');
    eq(App.allowedPage('MANAGER', 'companies'), false, 'manager may not open platform companies');
    eq(App.allowedPage('MANAGER', 'attendance'), true, 'manager may open attendance');
    eq(App.allowedPage('SUPER_ADMIN', 'platform'), true, 'super admin may open platform settings');
    eq(App.allowedPage('HR_ADMIN', 'plans'), false, 'HR admin may not open plans');
    setRole('ACCOUNTS');
    eq(App.can('manageEmployees'), false, 'accounts role cannot manage employees');
    setRole('SUPER_ADMIN');
    eq(App.can('manageEmployees'), true, 'super admin context restores full workspace access');
  });

  T('Employee self-service shows only own records', function () {
    setRole('EMPLOYEE');
    eq(App.ui.page, 'self', 'employee landed on self service');
    const navs = $$('.sidebar .nav-item').map(function (a) { return a.textContent.trim(); });
    eq(navs.join('|'), 'Self Service', 'employee sidebar only exposes self service');
    includes(viewText(), 'Self Service', 'self page heading');
    includes(viewText(), 'My Profile', 'profile panel');
    includes(viewText(), 'Attendance Summary', 'attendance summary');
    assert($('[data-action="self-apply-leave"]'), 'self leave action present');
    navigate('companies');
    eq(App.ui.page, 'self', 'blocked page redirects employee back to self');
  });

  T('Manager is limited to attendance and leave actions', function () {
    selectWorkspace('CMP-D1001');
    setRole('MANAGER');
    navigate('attendance');
    includes(viewText(), 'Attendance', 'manager attendance page');
    assert($('#att-daily-form'), 'manager can mark daily attendance');
    navigate('employees');
    eq(App.ui.page, 'employees', 'employees page is allowed read-only');
    eq(!!$('[data-action="emp-add"]'), false, 'manager cannot add employees');
    navigate('leaves');
    assert($('[data-action="leave-approve"]') || viewText().indexOf('Pending') !== -1, 'leave requests visible to manager');
  });

  T('HR admin can add employees but cannot process payroll', function () {
    setRole('HR_ADMIN');
    navigate('employees');
    assert($('[data-action="emp-add"]'), 'HR admin add employee action visible');
    navigate('payroll');
    eq(!!$('[data-action="payroll-process-all"]'), false, 'HR admin has no payroll processing action');
    includes(viewText(), 'Payroll Processing', 'payroll page still readable');
  });

  T('Payroll admin can process payroll but not add employees', function () {
    setRole('PAYROLL_ADMIN');
    navigate('payroll');
    assert($('[data-action="payroll-process-all"]'), 'payroll admin can process payroll');
    navigate('employees');
    eq(!!$('[data-action="emp-add"]'), false, 'payroll admin cannot add employees');
    navigate('statutory');
    includes(viewText(), 'PF', 'payroll admin can view PF & ESI');
  });

  T('Accounts role is read-only for payroll and can open payslips', function () {
    setRole('ACCOUNTS');
    navigate('payroll');
    eq(!!$('[data-action="payroll-process-all"]'), false, 'accounts cannot process payroll');
    navigate('payslips');
    includes(viewText(), 'Payslips', 'accounts can open payslips');
    assert($('[data-action="payslips-download-bulk"]') || viewText().indexOf('No payslips') !== -1, 'payslip view rendered for accounts');
  });

  T('Super admin context restores full platform access', function () {
    setRole('SUPER_ADMIN');
    navigate('companies');
    includes(viewText(), 'Companies', 'companies page for super admin');
    assert($('[data-action="company-add"]'), 'super admin can register companies');
    selectWorkspace('CMP-D1001');
  });

  group('Company lifecycle');
  T('Registering a company provisions an isolated workspace', function () {
    navigate('companies');
    const before = App.state.companies.map(function (c) { return c.id; });
    clickAction('company-add');
    assert(UI.isModalOpen(), 'company registration modal opened');
    const form = doc.getElementById('company-form');
    assert(form, 'company form exists');
    fill(form, {
      name: 'Testline Solutions Pvt Ltd', industry: 'Information Technology', email: 'hello@testline.example',
      phone: '080 4123 8899', address: '42 Test Park, Indiranagar', state: 'Karnataka', country: 'India',
      gstin: '', pan: '', adminName: 'Meera Nair', adminEmail: 'meera.nair@testline.example',
      planId: 'PLAN-STARTER', employeeLimit: '30', status: 'ACTIVE'
    });
    submitForm(form);
    clearToasts();
    eq(UI.isModalOpen(), false, 'company modal closed after save');
    eq(App.state.companies.length, before.length + 1, 'one company added');
    const co = App.state.companies.filter(function (c) { return c.email === 'hello@testline.example'; })[0];
    assert(co, 'new company exists');
    assert(before.indexOf(co.id) === -1, 'company ID is unique');
    assert(/^CMP-\d+$/.test(co.id), 'company ID uses CMP sequence');
    eq(co.status, 'ACTIVE', 'company registered active');
    eq(co.employeeLimit, 30, 'employee limit saved');
    eq(co.planId, 'PLAN-STARTER', 'plan assigned');
    assert(co.settings && co.settings.weeklyOff === 'SUNDAY', 'default company settings created');
    const admin = App.state.users.filter(function (u) { return u.companyId === co.id && u.role === 'COMPANY_ADMIN'; })[0];
    assert(admin, 'workspace administrator account created');
    eq(admin.email, 'meera.nair@testline.example', 'administrator email stored');
    eq(admin.status, 'ACTIVE', 'administrator active');
    const struct = App.state.salaryStructures.filter(function (st) { return st.companyId === co.id; })[0];
    assert(struct && struct.isDefault, 'standard salary structure created for the workspace');
    eq(App.ui.companyId, co.id, 'new workspace selected');
    assert(App.state.auditLogs.some(function (l) { return l.companyId === co.id && l.action === 'Registered company'; }), 'registration audited');
    includes(viewText(), 'Testline Solutions', 'new company visible in the companies list');
  });

  T('Department creation works inside the new workspace', function () {
    const co = App.state.companies.filter(function (c) { return c.email === 'hello@testline.example'; })[0];
    navigate('departments');
    clickAction('dept-add');
    const form = doc.getElementById('dept-form');
    assert(form, 'department form exists');
    fill(form, { name: 'Engineering', code: 'ENG', description: 'Product engineering and QA', headEmployeeId: '' });
    submitForm(form);
    clearToasts();
    eq(UI.isModalOpen(), false, 'department modal closed');
    const dept = App.state.departments.filter(function (d) { return d.companyId === co.id; })[0];
    assert(dept, 'department created in new company');
    eq(dept.name, 'Engineering', 'department name saved');
    eq(dept.code, 'ENG', 'department code uppercased');
    assert(App.state.departments.every(function (d) { return d.companyId !== co.id || d.id === dept.id; }), 'no duplicate department');
  });

  T('Employee creation, edit, archive and restore preserve history', function () {
    const co = App.state.companies.filter(function (c) { return c.email === 'hello@testline.example'; })[0];
    const dept = App.state.departments.filter(function (d) { return d.companyId === co.id; })[0];
    navigate('employees');
    clickAction('emp-add');
    const form = doc.getElementById('emp-form');
    assert(form, 'employee form exists');
    fill(form, {
      name: 'Riya Kapoor', gender: 'Female', dob: '1993-07-18', phone: '9845012345', email: 'riya.kapoor@testline.example',
      address: '18 Lake View Road, Bengaluru', departmentId: dept.id, designation: 'QA Engineer', joiningDate: '2026-01-05',
      employmentType: 'Full-time', status: 'ACTIVE', basicSalary: '30000', uan: '', esiNumber: '', pan: '',
      bankName: 'HDFC Bank', accountName: 'Riya Kapoor', accountNumber: '123456789012', ifsc: 'HDFC0001234'
    });
    submitForm(form);
    clearToasts();
    eq(UI.isModalOpen(), false, 'employee modal closed');
    const emp = App.state.employees.filter(function (e) { return e.email === 'riya.kapoor@testline.example'; })[0];
    assert(emp, 'employee created');
    eq(emp.companyId, co.id, 'employee isolated to company');
    eq(emp.empCode, 'EMP-001', 'first employee code generated');
    eq(emp.basicSalaryPaise, 3000000, 'basic salary stored in paise');
    eq(emp.status, 'ACTIVE', 'employee status saved');
    eq(emp.bank.ifsc, 'HDFC0001234', 'bank IFSC saved');
    eq(emp.archived, false, 'new employee is not archived');
    includes(viewText(), 'Riya Kapoor', 'employee appears in list');

    clickAction('emp-edit', emp.id);
    const editForm = doc.getElementById('emp-form');
    assert(editForm, 'employee edit form exists');
    fill(editForm, { designation: 'Senior QA Engineer', phone: '9845098765' });
    submitForm(editForm);
    clearToasts();
    eq(emp.designation, 'Senior QA Engineer', 'designation update persisted');
    eq(emp.phone, '9845098765', 'phone update persisted');

    clickAction('emp-archive', emp.id);
    confirmNow();
    clearToasts();
    eq(emp.archived, true, 'employee archived');
    assert(App.state.employees.some(function (e) { return e.id === emp.id && e.archived; }), 'archived record retained');
    eq(!!$('[data-action="emp-edit"][data-id="' + emp.id + '"]'), false, 'archived employee cannot be edited from list');

    App.ui.emp.status = 'ARCHIVED'; App.render();
    assert(viewText().indexOf('Riya Kapoor') !== -1, 'archived filter shows the employee');
    clickAction('emp-restore', emp.id);
    confirmNow();
    clearToasts();
    eq(emp.archived, false, 'employee restored');
    App.ui.emp.status = ''; App.render();
    includes(viewText(), 'Riya Kapoor', 'restored employee back in active list');
    assert(App.state.auditLogs.some(function (l) { return l.entityId === emp.id && l.action === 'Archived employee'; }), 'archive audited');
    assert(App.state.auditLogs.some(function (l) { return l.entityId === emp.id && l.action === 'Restored employee'; }), 'restore audited');
  });

  T('Company suspension blocks writes and reactivation restores them', function () {
    const co = App.state.companies.filter(function (c) { return c.email === 'hello@testline.example'; })[0];
    navigate('companies');
    clickAction('company-toggle-status', co.id);
    confirmNow();
    clearToasts();
    eq(co.status, 'SUSPENDED', 'company suspended');
    assert(App.state.auditLogs.some(function (l) { return l.companyId === co.id && l.action === 'Suspended company'; }), 'suspension audited');

    App.ui.role = 'COMPANY_ADMIN'; App.ui.companyId = co.id; App.resetCompanyScoped();
    navigate('employees');
    eq(!!$('[data-action="emp-add"]'), false, 'suspended workspace hides add employee');
    includes(viewText(), 'Employees', 'suspended employees page renders read-only');

    navigate('attendance');
    const before = App.state.attendance.length;
    clickAction('att-bulk-present');
    includes(lastToast(), 'suspended', 'bulk attendance blocked with explanation');
    eq(App.state.attendance.length, before, 'no attendance rows written while suspended');

    App.ui.role = 'SUPER_ADMIN';
    navigate('companies');
    clickAction('company-toggle-status', co.id);
    confirmNow();
    clearToasts();
    eq(co.status, 'ACTIVE', 'company reactivated');
  });

  /* ------------------------------------------------------------------ Part 2 helpers */
  function auditHas(action, entityId) {
    return (App.state.auditLogs || []).some(function (l) { return l.action === action && (!entityId || l.entityId === entityId); });
  }
  function clickSel(sel, label) {
    const el = $(sel);
    assert(el, label || ('Element not found: ' + sel));
    el.click();
    return el;
  }
  function captureExports() {
    const store = { csv: [], text: [], pdf: [], print: [] };
    const orig = {
      csv: U.downloadCSV, text: U.downloadText, blob: U.downloadBlob,
      pdf: NexaPDF.downloadPdf, printOne: Payslip.printOne, printBulk: Payslip.printBulk
    };
    U.downloadCSV = function (filename, headers, rows) { store.csv.push({ filename: filename, headers: headers, rows: rows }); };
    U.downloadText = function (filename, content, mime) { store.text.push({ filename: filename, content: content, mime: mime }); };
    U.downloadBlob = function () {};
    NexaPDF.downloadPdf = function (filename, bytes) { store.pdf.push({ filename: filename, bytes: bytes }); };
    Payslip.printOne = function (co, rec) { store.print.push({ kind: 'one', rec: rec }); return true; };
    Payslip.printBulk = function (co, recs) { store.print.push({ kind: 'bulk', recs: recs }); return true; };
    store.restore = function () {
      U.downloadCSV = orig.csv; U.downloadText = orig.text; U.downloadBlob = orig.blob;
      NexaPDF.downloadPdf = orig.pdf; Payslip.printOne = orig.printOne; Payslip.printBulk = orig.printBulk;
    };
    return store;
  }
  function pdfSlice(bytes, fromEnd) {
    const part = fromEnd ? bytes.slice(Math.max(0, bytes.length - 400)) : bytes.slice(0, 8);
    let out = '';
    for (let i = 0; i < part.length; i++) out += String.fromCharCode(part[i]);
    return out;
  }
  function assertPdf(bytes, label) {
    assert(bytes && bytes.length > 1200, label + ': PDF is suspiciously small (' + (bytes ? bytes.length : 0) + ' bytes)');
    eq(pdfSlice(bytes, false), '%PDF-1.4', label + ': PDF header');
    assert(pdfSlice(bytes, true).indexOf('%%EOF') !== -1, label + ': PDF EOF marker');
  }
  function activeEmpsOf(companyId) {
    return (App.state.employees || []).filter(function (e) { return e.companyId === companyId && !e.archived; })
      .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
  }
  function futureWeekday(daysAhead) {
    let d = U.addDaysISO(U.todayISO(), daysAhead); let guard = 0;
    while (U.weekdayName(d) === 'Sunday' && guard++ < 7) d = U.addDaysISO(d, 1);
    return d;
  }
  function testline() {
    return App.state.companies.filter(function (c) { return c.email === 'hello@testline.example'; })[0];
  }

  group('Attendance workflow');
  T('Daily attendance saves status, late minutes, overtime and notes', function () {
    selectWorkspace('CMP-D1001'); App.ui.att.tab = 'daily'; navigate('attendance');
    const co = App.company(); const emps = activeEmpsOf(co.id); const emp = emps[0];
    const date = U.addDaysISO(U.todayISO(), -70);
    setChange('#att-date', date);
    assert($('#att-daily-form'), 'daily attendance form rendered');
    const form = doc.getElementById('att-daily-form');
    fill(form, {});
    setVal(form, 'st_' + emp.id, 'ABSENT');
    setVal(form, 'lt_' + emp.id, '20');
    setVal(form, 'ot_' + emp.id, '30');
    setVal(form, 'nt_' + emp.id, 'Self-test mark');
    submitForm(form); clearToasts();
    const rec = (App.state.attendance || []).filter(function (a) {
      return a.companyId === co.id && a.employeeId === emp.id && a.date === date;
    })[0];
    assert(rec, 'attendance record created for today');
    eq(rec.status, 'ABSENT', 'saved status');
    eq(rec.lateMinutes, 20, 'saved late minutes');
    eq(rec.overtimeMinutes, 30, 'saved overtime minutes');
    eq(rec.note, 'Self-test mark', 'saved note');
    eq(rec.isDemo, false, 'manual attendance is not tagged DEMO');
    assert(auditHas('Saved daily attendance'), 'daily attendance save audited');
  });

  T('Bulk Present marks every shown employee and summary exports work', function () {
    selectWorkspace('CMP-D1001'); navigate('attendance');
    const co = App.company(); const date = U.todayISO();
    setChange('#att-date', date);
    clickAction('att-bulk-present');
    $$('#view-root .att-status').forEach(function (sel) { eq(sel.value, 'PRESENT', 'bulk status applied'); });
    submitForm('att-daily-form'); clearToasts();
    const recs = (App.state.attendance || []).filter(function (a) {
      return a.companyId === co.id && a.date === date && activeEmpsOf(co.id).some(function (e) { return e.id === a.employeeId; });
    });
    eq(recs.length, 5, 'all five employees marked');
    recs.forEach(function (r) { eq(r.status, 'PRESENT', 'employee marked present'); });

    clickSel('[data-action="att-tab"][data-tab="summary"]', 'summary tab');
    includes(viewText(), 'Total (5 employees)', 'summary totals row');
    assert(rowsIn().length >= 5, 'summary table rows rendered');
    const exp = captureExports();
    try {
      clickSel('[data-action="att-export-csv"]', 'attendance CSV export');
      eq(exp.csv.length, 1, 'attendance CSV captured');
      includes(exp.csv[0].filename, 'Attendance_', 'attendance CSV filename');
      eq(exp.csv[0].headers[0], 'Employee ID', 'attendance CSV header');
      eq(exp.csv[0].rows.length, 5, 'attendance CSV rows');
      clickSel('[data-action="att-export-pdf"]', 'attendance PDF export');
      eq(exp.pdf.length, 1, 'attendance PDF captured');
      assertPdf(exp.pdf[0].bytes, 'Attendance summary PDF');
    } finally { exp.restore(); }
  });

  T('Calendar day editing and clearing update attendance', function () {
    selectWorkspace('CMP-D1001'); navigate('attendance');
    clickSel('[data-action="att-tab"][data-tab="calendar"]', 'calendar tab');
    const cell = $('#view-root .cal-day.cal-present');
    assert(cell, 'a recorded Present day exists in the calendar');
    const date = cell.dataset.date;
    cell.click();
    assert($('#att-day-form'), 'calendar day editor is editable for an authorized role');
    let form = doc.getElementById('att-day-form');
    setVal(form, 'status', 'HALF_DAY');
    setVal(form, 'lateMinutes', '5');
    setVal(form, 'overtimeMinutes', '90');
    setVal(form, 'note', 'Calendar self-test');
    submitForm(form); clearToasts();
    const empId = App.ui.att.calEmpId;
    let rec = (App.state.attendance || []).filter(function (a) {
      return a.companyId === 'CMP-D1001' && a.employeeId === empId && a.date === date;
    })[0];
    assert(rec, 'calendar entry exists after save');
    eq(rec.status, 'HALF_DAY', 'calendar status saved');
    eq(rec.overtimeMinutes, 90, 'calendar overtime saved');
    assert(auditHas('Updated attendance entry'), 'calendar edit audited');

    clickSel('[data-action="att-cal-day"][data-date="' + date + '"]', 'calendar day cell');
    assert($('[data-action="att-day-clear"]'), 'clear action available');
    clickAction('att-day-clear');
    confirmNow(); clearToasts();
    rec = (App.state.attendance || []).filter(function (a) {
      return a.companyId === 'CMP-D1001' && a.employeeId === empId && a.date === date;
    })[0];
    eq(rec, undefined, 'calendar entry cleared');
    assert(auditHas('Cleared attendance entry'), 'calendar clear audited');
  });

  group('Leave workflow');
  T('Leave request applies, approves and syncs attendance', function () {
    selectWorkspace('CMP-D1001'); navigate('leaves');
    const co = App.company(); const emp = activeEmpsOf(co.id)[1]; const from = futureWeekday(12);
    const leaveCount = App.state.leaves.filter(function (l) { return l.companyId === co.id; }).length;
    clickAction('leave-apply');
    const form = $('#leave-form');
    fill(form, { employeeId: emp.id, type: 'CASUAL', fromDate: from, toDate: from, reason: 'Self-test family event' });
    submitForm(form); clearToasts();
    const leave = App.state.leaves.filter(function (l) { return l.companyId === co.id && l.employeeId === emp.id && l.reason === 'Self-test family event'; })[0];
    assert(leave, 'leave request created');
    eq(leave.status, 'PENDING', 'leave starts pending');
    eq(leave.days, 1, 'single-day leave count');
    eq(App.state.leaves.filter(function (l) { return l.companyId === co.id; }).length, leaveCount + 1, 'one leave added');

    clickAction('leave-approve', leave.id);
    const review = $('#leave-review-form');
    fill(review, { reviewNote: 'Approved by self-test' });
    submitForm(review); clearToasts();
    eq(leave.status, 'APPROVED', 'leave approved');
    eq(leave.reviewNote, 'Approved by self-test', 'review note stored');
    assert(leave.reviewedBy, 'reviewer recorded');
    const rec = (App.state.attendance || []).filter(function (a) {
      return a.companyId === co.id && a.employeeId === emp.id && a.date === from;
    })[0];
    assert(rec, 'attendance record created by approval');
    eq(rec.status, 'PAID_LEAVE', 'approved paid leave synced to attendance');
    assert(auditHas('Approved leave', leave.id), 'approval audited');
  });

  T('Leave rejection requires a note and does not touch attendance', function () {
    selectWorkspace('CMP-D1001'); navigate('leaves');
    const co = App.company(); const emp = activeEmpsOf(co.id)[2]; const from = futureWeekday(16);
    clickAction('leave-apply');
    const form = $('#leave-form');
    fill(form, { employeeId: emp.id, type: 'SICK', fromDate: from, toDate: from, reason: 'Self-test rejection case' });
    submitForm(form); clearToasts();
    const leave = App.state.leaves.filter(function (l) { return l.companyId === co.id && l.reason === 'Self-test rejection case'; })[0];
    assert(leave, 'rejection leave request created');
    const attBefore = App.state.attendance.length;

    clickAction('leave-reject', leave.id);
    let review = $('#leave-review-form');
    fill(review, { reviewNote: 'x' });
    submitForm(review);
    eq(leave.status, 'PENDING', 'short rejection note leaves request pending');
    includes(lastToast(), 'short note', 'rejection note validation message');
    clearToasts();

    review = $('#leave-review-form');
    fill(review, { reviewNote: 'Team delivery week - please reschedule' });
    submitForm(review); clearToasts();
    eq(leave.status, 'REJECTED', 'leave rejected');
    eq(leave.reviewNote, 'Team delivery week - please reschedule', 'rejection note stored');
    eq(App.state.attendance.length, attBefore, 'rejection did not modify attendance');
  });

  T('Overlapping leave requests are rejected', function () {
    selectWorkspace('CMP-D1001'); navigate('leaves');
    const co = App.company();
    const approved = App.state.leaves.filter(function (l) { return l.companyId === co.id && l.status === 'APPROVED' && l.reason === 'Self-test family event'; })[0];
    assert(approved, 'approved self-test leave available');
    const count = App.state.leaves.length;
    clickAction('leave-apply');
    const form = $('#leave-form');
    fill(form, { employeeId: approved.employeeId, type: 'CASUAL', fromDate: approved.fromDate, toDate: approved.toDate, reason: 'Overlapping self-test request' });
    submitForm(form);
    includes(lastToast(), 'overlapping', 'overlap validation message');
    eq(App.state.leaves.length, count, 'overlapping request not stored');
    UI.closeModal();
  });

  /* ------------------------------------------------------------------ Part 3 helpers */
  function setChange(sel, value) {
    const el = $(sel);
    assert(el, 'Change control not found: ' + sel);
    el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el;
  }
  function setInput(sel, value) {
    const el = $(sel);
    assert(el, 'Input not found: ' + sel);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el;
  }
  function waitFor(fn, label, timeoutMs) {
    const started = Date.now();
    return new Promise(function (resolve, reject) {
      (function poll() {
        let ok = false;
        try { ok = !!fn(); } catch (e) { ok = false; }
        if (ok) return resolve(true);
        if (Date.now() - started > (timeoutMs || 4000)) return reject(new Error(label || 'Timed out waiting for condition'));
        setTimeout(poll, 40);
      })();
    });
  }
  function monthShift(n) {
    const d = new Date();
    return U.monthKey(new Date(d.getFullYear(), d.getMonth() + n, 15));
  }
  function companyRunList(companyId) {
    return (App.state.payrollRuns || []).filter(function (r) { return r.companyId === companyId; });
  }

  group('Salary structures');
  T('Structure builder validates Basic and saves custom earnings and deductions', function () {
    selectWorkspace('CMP-D1001'); navigate('structures');
    const before = App.state.salaryStructures.filter(function (x) { return x.companyId === 'CMP-D1001'; }).length;
    clickAction('struct-add');
    assert(UI.isModalOpen(), 'structure builder opened');
    let form = $('#struct-form');
    fill(form, { name: 'Self-Test Structure', code: 'SELFTEST', description: 'Created by the automated self-test' });
    clickSel('#struct-earn-rows tr:first-child [data-action="struct-remove-row"]', 'remove Basic row');
    clearToasts();
    submitForm(form);
    includes(lastToast(), 'Basic', 'missing Basic component is rejected');
    eq(App.state.salaryStructures.filter(function (x) { return x.companyId === 'CMP-D1001'; }).length, before, 'invalid structure was not saved');
    closeModal();

    clickAction('struct-add');
    form = $('#struct-form');
    fill(form, { name: 'Self-Test Structure', code: 'SELFTEST', description: 'Created by the automated self-test' });
    $('#struct-earn-template').value = 'SPECIAL';
    clickAction('struct-add-earn');
    let rows = $$('#struct-earn-rows tr');
    let earnRow = rows[rows.length - 1];
    earnRow.querySelector('[data-col="name"]').value = 'Special Allowance';
    earnRow.querySelector('[data-col="value"]').value = '5000';
    $('#struct-ded-template').value = 'TDS';
    clickAction('struct-add-ded');
    rows = $$('#struct-ded-rows tr');
    let dedRow = rows[rows.length - 1];
    dedRow.querySelector('[data-col="name"]').value = 'TDS';
    dedRow.querySelector('[data-col="value"]').value = '1000';
    clearToasts();
    submitForm(form);
    clearToasts();
    eq(UI.isModalOpen(), false, 'structure modal closed after save');

    const st = App.state.salaryStructures.filter(function (x) { return x.companyId === 'CMP-D1001' && x.code === 'SELFTEST'; })[0];
    assert(st, 'custom structure stored');
    eq(st.name, 'Self-Test Structure', 'structure name saved');
    eq(st.isDefault, false, 'custom structure does not steal the default flag');
    eq(st.earnings.length, 3, 'Basic + HRA + custom earning saved');
    eq(st.deductions.length, 3, 'PF + LOP + custom deduction saved');
    const special = st.earnings.filter(function (c) { return c.name === 'Special Allowance'; })[0];
    const tds = st.deductions.filter(function (c) { return c.name === 'TDS'; })[0];
    assert(special && special.value === 500000, 'custom earning stored in paise');
    assert(tds && tds.value === 100000, 'custom deduction stored in paise');
    eq(App.state.salaryStructures.filter(function (x) { return x.companyId === 'CMP-D1001'; }).length, before + 1, 'one structure added');
    includes(viewText(), 'Self-Test Structure', 'structure card rendered');
    assert(auditHas('Created salary structure', st.id), 'structure creation audited');

    const emp = activeEmpsOf('CMP-D1001')[0];
    const summary = E.attendanceSummary([], U.monthKey(new Date()));
    const res = E.computeSalary({ employee: emp, structure: st, attendance: summary, company: App.company(), config: E.statutoryForMonth(App.state, U.monthKey(new Date())), month: U.monthKey(new Date()) });
    const grossCheck = res.earnings.reduce(function (a, e) { return a + e.paise; }, 0);
    eq(res.grossPaise, grossCheck, 'custom structure gross equals sum of earnings');
    eq(res.netPaise, res.grossPaise - res.totalDeductionsPaise, 'custom structure net equals gross minus deductions');
    assert(res.earnings.some(function (e) { return e.name === 'Special Allowance' && e.paise === 500000; }), 'custom earning included in calculation');
    assert(res.deductions.some(function (d) { return d.name === 'TDS' && d.paise === 100000; }), 'custom deduction included in calculation');
    eq(res.pfEmployeePaise, U.percentOf(Math.min(emp.basicSalaryPaise, E.statutoryForMonth(App.state, U.monthKey(new Date())).pfWageCeilingPaise), 12), 'PF computed on the statutory wage base');
  });

  T('Structure edit, default switch and guarded delete work', function () {
    selectWorkspace('CMP-D1001'); navigate('structures');
    const co = App.company();
    const st = App.state.salaryStructures.filter(function (x) { return x.companyId === co.id && x.code === 'SELFTEST'; })[0];
    assert(st, 'self-test structure available');
    clickAction('struct-edit', st.id);
    fill($('#struct-form'), { name: 'Self-Test Structure v2' });
    submitForm($('#struct-form'));
    clearToasts();
    eq(st.name, 'Self-Test Structure v2', 'structure edit saved');
    assert(auditHas('Updated salary structure', st.id), 'structure edit audited');

    const previousDefault = App.state.salaryStructures.filter(function (x) { return x.companyId === co.id && x.isDefault; })[0];
    assert(previousDefault, 'a default structure exists before switching');
    clickAction('struct-set-default', st.id);
    eq(st.isDefault, true, 'custom structure became default');
    eq(previousDefault.isDefault, false, 'previous default cleared');
    assert(auditHas('Set default salary structure', st.id), 'default switch audited');

    clearToasts();
    clickAction('struct-delete', 'STR-D-1');
    includes(lastToast(), 'assigned', 'assigned structure cannot be deleted');
    assert(!$('#ui-confirm-ok'), 'blocked delete did not open a confirmation');

    clickAction('struct-delete', st.id);
    confirmNow(); clearToasts();
    eq(App.state.salaryStructures.some(function (x) { return x.id === st.id; }), false, 'custom structure deleted');
    assert(App.state.salaryStructures.some(function (x) { return x.companyId === co.id && x.isDefault; }), 'a default structure remains after deletion');
    assert(auditHas('Deleted salary structure', st.id), 'structure delete audited');
  });

  group('Payroll processing');
  T('Live preview reconciles gross, net, attendance and statutory formulas', function () {
    selectWorkspace('CMP-D1001'); App.ui.att.tab = 'daily'; navigate('attendance');
    const co = App.company(); const month = U.monthKey(new Date());
    const emp = activeEmpsOf(co.id)[0];
    setChange('#att-date', U.todayISO());
    const form = $('#att-daily-form');
    assert(form, 'daily attendance form available for payroll setup');
    setVal(form, 'st_' + emp.id, 'ABSENT');
    setVal(form, 'lt_' + emp.id, '0');
    setVal(form, 'ot_' + emp.id, '0');
    submitForm(form); clearToasts();

    navigate('payroll');
    setChange('#payroll-month', month); clearToasts();
    includes(viewText(), 'Live Payroll Preview', 'preview shown when no run exists');
    const rows = E.previewPayroll(App.state, co, month);
    eq(rows.length, 5, 'five eligible Aurora employees');
    eq($$('#view-root input[name="pay-pick"]').length, 5, 'preview exposes a selection checkbox per employee');
    const arjun = rows.filter(function (r) { return r.employee.id === emp.id; })[0];
    assert(arjun, 'the marked employee appears in preview');
    assert(arjun.attendance.lopDays >= 1, 'absence creates an LOP day');
    eq(arjun.attendance.payableDays, arjun.attendance.totalDays - arjun.attendance.lopDays, 'payable days reconcile with LOP');

    rows.forEach(function (row) {
      const r = row.result;
      const gross = r.earnings.reduce(function (a, e) { return a + e.paise; }, 0);
      const ded = r.deductions.reduce(function (a, d) { return a + d.paise; }, 0);
      eq(r.grossPaise, gross, row.employee.name + ': gross equals total earnings');
      eq(r.totalDeductionsPaise, ded, row.employee.name + ': deductions equal component sum');
      eq(r.netPaise, r.grossPaise - r.totalDeductionsPaise, row.employee.name + ': net equals gross minus deductions');
      eq(r.netInWords, U.amountInWords(r.netPaise), row.employee.name + ': net words match the amount');
      ['grossPaise', 'totalDeductionsPaise', 'netPaise', 'pfEmployeePaise', 'pfEmployerPaise', 'epsPaise', 'esiEmployeePaise', 'esiEmployerPaise', 'ptPaise', 'pfWagePaise', 'esiWagePaise'].forEach(function (f) {
        assert(Number.isInteger(r[f]), row.employee.name + ': ' + f + ' is integer paise');
      });
      eq(r.pfEmployeePaise, U.percentOf(r.pfWagePaise, row.config.pfEmployeeRate), row.employee.name + ': employee PF rate applied');
      eq(r.epsPaise, Math.min(r.pfEmployerPaise, U.percentOf(r.pfWagePaise, row.config.epsRate)), row.employee.name + ': EPS split applied');
      if (r.esiEligible) {
        eq(r.esiEmployeePaise, Math.ceil(U.percentOf(r.esiWagePaise, row.config.esiEmployeeRate) / 100) * 100, row.employee.name + ': ESI employee amount rounded up to a rupee');
        eq(r.esiEmployerPaise, Math.ceil(U.percentOf(r.esiWagePaise, row.config.esiEmployerRate) / 100) * 100, row.employee.name + ': ESI employer amount rounded up to a rupee');
      } else {
        eq(r.esiEmployeePaise, 0, row.employee.name + ': no ESI above the wage limit');
      }
      eq(r.ptPaise, r.grossPaise >= row.config.ptThresholdPaise ? row.config.ptAmountPaise : 0, row.employee.name + ': professional tax threshold applied');
    });
    eq(rows[0].config.id, E.statutoryForMonth(App.state, month).id, 'preview uses the effective statutory version');
  });

  T('Draft payroll supports individual processing, bulk recompute and deletion', function () {
    selectWorkspace('CMP-D1001'); navigate('payroll');
    const co = App.company(); const month = U.monthKey(new Date());
    setChange('#payroll-month', month); clearToasts();
    eq(E.runForMonth(App.state, co.id, month), null, 'no payroll run exists yet');
    const emp = activeEmpsOf(co.id)[0];
    clickSel('[data-action="payroll-process-one"][data-emp="' + emp.id + '"]', 'process one employee');
    confirmNow(); clearToasts();
    let run = E.runForMonth(App.state, co.id, month);
    assert(run, 'draft run created');
    eq(run.status, 'DRAFT', 'new run is a draft');
    eq(E.recordsForRun(App.state, run.id).length, 1, 'only one employee processed');
    eq(E.recordsForRun(App.state, run.id)[0].employeeId, emp.id, 'the selected employee was processed');
    assert(auditHas('Processed payroll for employee', run.id), 'individual processing audited');

    clickAction('payroll-reprocess-all');
    confirmNow(); clearToasts();
    run = E.runForMonth(App.state, co.id, month);
    eq(run.employeeCount, 5, 'recompute expanded the draft to all employees');
    eq(E.recordsForRun(App.state, run.id).length, 5, 'five draft records after recompute');
    const totals = E.totalsForRecords(E.recordsForRun(App.state, run.id));
    eq(run.totals.netPaise, totals.netPaise, 'draft totals match record totals');
    assert(auditHas('Reprocessed draft payroll', run.id), 'recompute audited');

    clickAction('payroll-delete-draft');
    confirmNow(); clearToasts();
    eq(E.runForMonth(App.state, co.id, month), null, 'draft run deleted');
    eq(App.state.payrollRecords.filter(function (r) { return r.runId === run.id; }).length, 0, 'draft records deleted with the run');
    includes(viewText(), 'Live Payroll Preview', 'preview returns after draft deletion');
    assert(auditHas('Deleted draft payroll', run.id), 'draft deletion audited');

    clickAction('payroll-process-all');
    confirmNow(); clearToasts();
    run = E.runForMonth(App.state, co.id, month);
    assert(run && run.status === 'DRAFT', 'bulk draft recreated');
    eq(E.recordsForRun(App.state, run.id).length, 5, 'bulk processing created five records');
    assert(auditHas('Processed payroll (bulk)', run.id), 'bulk processing audited');
    includes(viewText(), 'Payroll Run ' + run.id, 'draft run panel rendered');
  });

  T('Payroll review, approval, locking and immutability are enforced', function () {
    selectWorkspace('CMP-D1001'); navigate('payroll');
    const co = App.company(); const month = U.monthKey(new Date());
    setChange('#payroll-month', month); clearToasts();
    let run = E.runForMonth(App.state, co.id, month);
    assert(run && run.status === 'DRAFT', 'draft run available');

    clickAction('payroll-review');
    confirmNow(); clearToasts();
    eq(run.status, 'REVIEWED', 'run marked as reviewed');
    assert(run.reviewedBy, 'reviewer recorded');
    eq(!!$('[data-action="payroll-reprocess-all"]'), false, 'reviewed run cannot be recomputed from the UI');
    assert(auditHas('Reviewed payroll', run.id), 'review audited');

    clickAction('payroll-approve');
    confirmNow(); clearToasts();
    eq(run.status, 'APPROVED', 'run approved');
    assert(run.approvedBy, 'approver recorded');
    eq(run.payslipGenerated, true, 'payslips unlocked on approval');
    assert(auditHas('Approved payroll', run.id), 'approval audited');

    const snapshot = JSON.stringify(E.recordsForRun(App.state, run.id));
    clickAction('payroll-lock');
    confirmNow(); clearToasts();
    eq(run.status, 'LOCKED', 'run locked');
    assert(run.lockedBy, 'locker recorded');
    assert(auditHas('Locked payroll', run.id), 'lock audited');
    eq(!!$('[data-action="payroll-reprocess-all"]'), false, 'locked run has no recompute action');
    eq(!!$('[data-action="payroll-delete-draft"]'), false, 'locked run has no delete action');

    clearToasts();
    PayrollView.click('payroll-reprocess-all', { dataset: {} });
    includes(lastToast(), 'Only draft', 'locked run refuses recomputation');
    eq(JSON.stringify(E.recordsForRun(App.state, run.id)), snapshot, 'locked records remain immutable after a blocked recompute');
    eq(run.totals.netPaise, E.totalsForRecords(E.recordsForRun(App.state, run.id)).netPaise, 'locked run totals reconcile');

    clickAction('payroll-goto-history'); clearToasts();
    includes(viewText(), 'Payroll History', 'history tab opens');
    includes(viewText(), run.id, 'locked run appears in history');
    includes(viewText(), 'Locked', 'locked status shown in history');
    assert($$('.runs-table tbody tr').length >= 1, 'history table rendered');
  });

  group('Payslips');
  T('Payslip preview, PDF, print, bulk generation and search work', function () {
    selectWorkspace('CMP-D1001'); navigate('payslips');
    const co = App.company(); const month = U.monthKey(new Date());
    setChange('#ps-month', month); clearToasts();
    const run = E.runForMonth(App.state, co.id, month);
    assert(run && run.status === 'LOCKED', 'current month locked run available');
    const recs = E.recordsForRun(App.state, run.id);
    eq(recs.length, 5, 'five payslips for the locked run');
    eq(rowsIn().length, 5, 'payslip table shows every employee');

    const exp = captureExports();
    try {
      clickAction('payslip-preview', recs[0].id);
      assert(UI.isModalOpen(), 'payslip preview modal opened');
      includes(modalText(), 'PAYSLIP', 'payslip heading in preview');
      includes(modalText(), 'Net Pay in Words', 'net pay in words shown');
      includes(modalText(), recs[0].employeeName, 'employee name shown on preview');
      clickSel('#modal-root [data-action="payslip-download-one"]', 'download payslip from preview');
      eq(exp.pdf.length, 1, 'single payslip PDF captured');
      includes(exp.pdf[0].filename, 'Payslip_' + recs[0].empCode, 'payslip PDF filename');
      assertPdf(exp.pdf[0].bytes, 'single payslip PDF');
      clickSel('#modal-root [data-action="payslip-print-one"]', 'print payslip from preview');
      eq(exp.print.length, 1, 'single print captured');
      eq(exp.print[0].kind, 'one', 'single print payload');
      UI.closeModal();

      clickAction('payslips-download-bulk');
      eq(exp.pdf.length, 2, 'bulk payslip PDF captured');
      includes(exp.pdf[1].filename, 'Payslips_', 'bulk PDF filename');
      assertPdf(exp.pdf[1].bytes, 'bulk payslip PDF');
      clickAction('payslips-print-bulk');
      eq(exp.print.length, 2, 'bulk print captured');
      eq(exp.print[1].kind, 'bulk', 'bulk print payload');
      eq(exp.print[1].recs.length, 5, 'bulk print includes all payslips');
    } finally { exp.restore(); }

    setInput('#payslip-search', 'Priya');
    eq(rowsIn().length, 1, 'payslip search narrows to one row');
    includes(viewText(), 'Priya Sharma', 'searched employee visible');
    setInput('#payslip-search', '');
    eq(rowsIn().length, 5, 'clearing payslip search restores all rows');
  });

  group('Statutory configuration');
  T('Effective-dated PF and ESI settings drive future payroll', function () {
    selectWorkspace('CMP-D1001'); navigate('platform');
    const before = App.state.statutoryConfigs.length;
    clickAction('stat-edit');
    let form = $('#stat-form');
    assert(form, 'statutory version modal opened');
    setVal(form, 'effectiveFrom', '');
    clearToasts();
    submitForm(form);
    includes(lastToast(), 'valid effective-from date', 'invalid effective date rejected');
    eq(App.state.statutoryConfigs.length, before, 'invalid statutory version was not saved');
    eq(UI.isModalOpen(), true, 'modal remains open after validation failure');

    fill(form, {
      effectiveFrom: U.todayISO(), note: 'Self-test statutory version',
      pfEmployeeRate: '10', pfEmployerRate: '10', epsRate: '5', pfWageCeiling: '20000',
      esiEmployeeRate: '1', esiEmployerRate: '4', esiWageLimit: '25000',
      ptAmount: '250', ptThreshold: '18000'
    });
    setVal(form, 'pfCapAtCeiling', true);
    clearToasts();
    submitForm(form);
    clearToasts();
    eq(UI.isModalOpen(), false, 'statutory modal closed after save');
    eq(App.state.statutoryConfigs.length, before + 1, 'one statutory version added');
    const cfg = App.state.statutoryConfigs.filter(function (c) { return c.note === 'Self-test statutory version'; })[0];
    assert(cfg, 'new statutory version stored');
    eq(cfg.pfEmployeeRate, 10, 'PF employee rate saved');
    eq(cfg.pfWageCeilingPaise, 2000000, 'PF ceiling saved in paise');
    eq(cfg.esiWageLimitPaise, 2500000, 'ESI wage limit saved in paise');
    eq(cfg.ptAmountPaise, 25000, 'PT amount saved in paise');
    eq(cfg.ptThresholdPaise, 1800000, 'PT threshold saved in paise');
    eq(cfg.pfCapAtCeiling, true, 'wage ceiling cap enabled');
    assert(auditHas('Added statutory configuration version', cfg.id), 'statutory version audited');

    const month = U.monthKey(new Date());
    eq(E.statutoryForMonth(App.state, month).id, cfg.id, 'new version is effective for the current month');
    neq(E.statutoryForMonth(App.state, monthShift(-1)).id, cfg.id, 'previous month keeps the earlier version');

    const future = monthShift(6);
    const rows = E.previewPayroll(App.state, App.company(), future);
    const arjun = rows.filter(function (r) { return r.employee.empCode === 'EMP-001'; })[0];
    assert(arjun, 'future preview has the first employee');
    eq(arjun.result.pfWagePaise, 2000000, 'future PF wage uses the new ceiling');
    eq(arjun.result.pfEmployeePaise, 200000, 'future employee PF uses the new rate');
    eq(arjun.result.pfEmployerPaise, 200000, 'future employer PF uses the new rate');
    eq(arjun.result.epsPaise, 100000, 'future EPS uses the new rate');
    eq(arjun.result.epfEmployerPaise, 100000, 'future employer EPF is the balance');
    assert(arjun.result.grossPaise > cfg.esiWageLimitPaise, 'high earner is above the ESI limit');
    eq(arjun.result.esiEmployeePaise, 0, 'high earner has no ESI');
    eq(arjun.result.ptPaise, 25000, 'future PT uses the new amount');

    navigate('statutory');
    setChange('#pf-month', future); clearToasts();
    includes(viewText(), cfg.id, 'new version listed on PF & ESI');
    includes(viewText(), 'Employee PF (10%)', 'new PF rate shown in the live preview');
    includes(viewText(), 'Source: live payroll preview', 'future month uses the live preview');
    clickAction('stat-view', cfg.id);
    includes(modalText(), 'Employee PF', 'statutory detail modal shows PF');
    includes(modalText(), '10%', 'statutory detail modal shows the new rate');
    UI.closeModal();

    const exp = captureExports();
    try {
      clickAction('pf-export-csv');
      eq(exp.csv.length, 1, 'PF & ESI CSV captured');
      includes(exp.csv[0].filename, 'PF-ESI_', 'PF & ESI CSV filename');
      eq(exp.csv[0].headers.length, 17, 'PF & ESI CSV has all statutory columns');
      eq(exp.csv[0].rows.length, 5, 'PF & ESI CSV has one row per employee');
    } finally { exp.restore(); }
  });

  group('Reports & analytics');
  T('All eight reports render and export CSV and PDF', function () {
    selectWorkspace('CMP-D1001'); navigate('reports');
    const exp = captureExports();
    const pdfTypes = ['employee', 'payroll', 'pf'];
    const seen = [];
    try {
      ReportsView.TYPES.forEach(function (t) {
        const type = t[0];
        clickSel('[data-action="report-type"][data-type="' + type + '"]', type + ' report tab');
        const co = App.company(); const f = App.ui.reports;
        const rep = ReportsView.buildReport(co, type, f.month);
        assert(rep && rep.columns && rep.columns.length, type + ': report built');
        includes(viewText(), rep.title, type + ': report title rendered');
        if (rep.rows.length) eq($$('.report-table tbody tr').length, rep.rows.length, type + ': rendered row count matches the dataset');
        else includes(viewText(), 'No data for this report', type + ': empty state rendered');

        clickAction('report-export-csv');
        const csv = exp.csv[exp.csv.length - 1];
        assert(csv, type + ': CSV export captured');
        includes(csv.filename, U.safeFilename(rep.title), type + ': CSV filename');
        eq(csv.headers.join('|'), rep.columns.map(function (c) { return c.label; }).join('|'), type + ': CSV headers match columns');
        eq(csv.rows.length, rep.rows.length + (rep.totals && rep.totals.length ? 1 : 0), type + ': CSV rows match data plus totals');

        if (pdfTypes.indexOf(type) !== -1) {
          const beforePdf = exp.pdf.length;
          clickAction('report-export-pdf');
          eq(exp.pdf.length, beforePdf + 1, type + ': PDF generated');
          assertPdf(exp.pdf[exp.pdf.length - 1].bytes, type + ' report');
        }
        seen.push(type + ':' + rep.rows.length);
      });
    } finally { exp.restore(); }
    eq(seen.length, 8, 'all eight report types were exercised');
    setChange('#report-month', monthShift(-1)); clearToasts();
    includes(viewText(), U.monthLabel(monthShift(-1)), 'report month filter applied');
    eq(App.ui.reports.month, monthShift(-1), 'report month state updated');
  });

  group('Administration & governance');
  T('User management creates, edits, deactivates and protects the last admin', function () {
    selectWorkspace('CMP-D1001'); navigate('users');
    const co = App.company();
    const before = App.state.users.filter(function (u) { return u.companyId === co.id; }).length;
    clickAction('user-add');
    let form = $('#user-form');
    assert(form, 'user modal opened');
    fill(form, { name: 'Self-Test User', email: 'self.test.user@auroratech.demo', role: 'HR_ADMIN', status: 'ACTIVE' });
    submitForm(form); clearToasts();
    const user = App.state.users.filter(function (u) { return u.email === 'self.test.user@auroratech.demo'; })[0];
    assert(user, 'workspace user created');
    eq(user.companyId, co.id, 'user isolated to the company');
    eq(user.role, 'HR_ADMIN', 'user role saved');
    eq(App.state.users.filter(function (u) { return u.companyId === co.id; }).length, before + 1, 'one user added');
    assert(auditHas('Added workspace user', user.id), 'user creation audited');

    clickAction('user-add');
    form = $('#user-form');
    fill(form, { name: 'Duplicate User', email: 'self.test.user@auroratech.demo', role: 'EMPLOYEE', status: 'ACTIVE' });
    submitForm(form);
    includes(lastToast(), 'already used', 'duplicate email rejected');
    clearToasts();
    closeModal();

    clickAction('user-edit', user.id);
    form = $('#user-form');
    fill(form, { name: 'Self-Test User Updated' });
    submitForm(form); clearToasts();
    eq(user.name, 'Self-Test User Updated', 'user edit saved');
    assert(auditHas('Updated workspace user', user.id), 'user edit audited');

    clickAction('user-toggle', user.id);
    confirmNow(); clearToasts();
    eq(user.status, 'SUSPENDED', 'user deactivated');
    assert(auditHas('Deactivated workspace user', user.id), 'deactivation audited');
    clickAction('user-toggle', user.id); clearToasts();
    eq(user.status, 'ACTIVE', 'user reactivated');
    assert(auditHas('Activated workspace user', user.id), 'reactivation audited');

    const admin = App.state.users.filter(function (u) { return u.companyId === co.id && u.role === 'COMPANY_ADMIN' && u.status === 'ACTIVE'; })[0];
    assert(admin, 'an active Company Admin exists');
    clearToasts();
    clickAction('user-toggle', admin.id);
    includes(lastToast(), 'last active Company Admin', 'last admin protected');
    assert(!$('#ui-confirm-ok'), 'blocked admin deactivation did not open a confirmation');
  });

  T('Company settings, platform settings and subscription plans persist', function () {
    selectWorkspace('CMP-D1001'); navigate('company-settings');
    const co = App.company();
    const csForm = $('#company-settings-form');
    assert(csForm, 'company settings form rendered');
    fill(csForm, { paymentDay: '7', payslipSignatory: 'Self-Test Signatory', payslipFooter: 'Self-test footer' });
    submitForm(csForm); clearToasts();
    eq(co.settings.paymentDay, 7, 'company payment day saved');
    eq(co.settings.payslipSignatory, 'Self-Test Signatory', 'payslip signatory saved');
    eq(co.settings.payslipFooter, 'Self-test footer', 'payslip footer saved');
    assert(auditHas('Updated company settings', co.id), 'company settings audited');

    navigate('platform');
    const psForm = $('#ps-form');
    assert(psForm, 'platform settings form rendered');
    fill(psForm, { tagline: 'Self-test platform tagline', supportEmail: 'support@selftest.example', financialYearStart: '01-01' });
    submitForm(psForm); clearToasts();
    eq(App.state.platform.tagline, 'Self-test platform tagline', 'platform tagline saved');
    eq(App.state.platform.supportEmail, 'support@selftest.example', 'platform support email saved');
    eq(App.state.platform.financialYearStart, '01-01', 'financial year start saved');
    assert(auditHas('Updated platform settings'), 'platform settings audited');

    navigate('plans');
    const planCount = App.state.plans.length;
    clickAction('plan-add');
    let planForm = $('#plan-form');
    fill(planForm, {
      name: 'Self-Test Plan', code: 'SELFTEST', tagline: 'QA plan', priceMonthly: '499', priceAnnual: '4990',
      employeeLimit: '10', userLimit: '3', storageMb: '1024', trialDays: '7', features: 'Feature A\nFeature B'
    });
    setVal(planForm, 'active', true);
    setVal(planForm, 'popular', false);
    submitForm(planForm); clearToasts();
    const plan = App.state.plans.filter(function (p) { return p.code === 'SELFTEST'; })[0];
    assert(plan, 'subscription plan created');
    eq(App.state.plans.length, planCount + 1, 'one plan added');
    eq(plan.priceMonthlyPaise, 49900, 'monthly plan price saved');
    eq(plan.employeeLimit, 10, 'employee limit saved');
    eq(plan.features.length, 2, 'plan features saved');
    assert(auditHas('Created subscription plan', plan.id), 'plan creation audited');

    clickAction('plan-edit', plan.id);
    planForm = $('#plan-form');
    fill(planForm, { name: 'Self-Test Plan Plus', priceMonthly: '599' });
    submitForm(planForm); clearToasts();
    eq(plan.name, 'Self-Test Plan Plus', 'plan edit saved');
    eq(plan.priceMonthlyPaise, 59900, 'edited plan price saved');
    assert(auditHas('Updated subscription plan', plan.id), 'plan edit audited');

    clearToasts();
    clickAction('plan-toggle', 'PLAN-PROFESSIONAL');
    includes(lastToast(), 'Cannot deactivate', 'assigned plan cannot be deactivated');
    assert(!$('#ui-confirm-ok'), 'blocked plan deactivation did not open a confirmation');

    clickAction('plan-toggle', plan.id);
    confirmNow(); clearToasts();
    eq(plan.active, false, 'unassigned plan deactivated');
    assert(auditHas('Deactivated subscription plan', plan.id), 'plan deactivation audited');
    clickAction('plan-toggle', plan.id); clearToasts();
    eq(plan.active, true, 'plan reactivated');
    assert(auditHas('Activated subscription plan', plan.id), 'plan reactivation audited');
  });

  T('Audit logs filter, show details and export CSV', function () {
    navigate('audit');
    const logs = App.state.auditLogs || [];
    assert(logs.length > 15, 'audit trail has entries from every module');
    const month = U.monthKey(new Date());
    assert(auditHas('Approved payroll'), 'payroll approval logged');
    assert(auditHas('Added statutory configuration version'), 'statutory change logged');

    const payrollCount = logs.filter(function (l) { return l.category === 'Payroll'; }).length;
    setChange('[data-change="audit-category"]', 'Payroll');
    includes(viewText(), payrollCount + ' of ' + logs.length + ' events', 'category filter count');
    const searchCount = logs.filter(function (l) {
      if (l.category !== 'Payroll') return false;
      return [l.actorName, l.actorRole, l.action, l.category, l.entity, l.entityId, l.companyName, l.details].join(' ').toLowerCase().indexOf('approved payroll') !== -1;
    }).length;
    setInput('#audit-search', 'Approved payroll');
    includes(viewText(), searchCount + ' of ' + logs.length + ' events', 'search filter count');
    assert(rowsIn().length > 0, 'filtered audit rows rendered');
    clickSel('#view-root [data-action="audit-view"]', 'audit detail');
    assert(UI.isModalOpen(), 'audit detail modal opened');
    includes(modalText(), 'Event ID', 'audit modal shows event ID');
    includes(modalText(), 'Payroll', 'audit modal shows the category');
    UI.closeModal();

    const exp = captureExports();
    try {
      clickAction('audit-export');
      eq(exp.csv.length, 1, 'audit CSV captured');
      eq(exp.csv[0].headers.length, 10, 'audit CSV headers');
      eq(exp.csv[0].rows.length, searchCount, 'audit CSV respects the active filter');
      includes(exp.csv[0].filename, 'NexaHR-audit-logs-', 'audit CSV filename');
    } finally { exp.restore(); }

    setInput('#audit-search', '');
    setChange('[data-change="audit-category"]', '');
    eq(rowsIn().length, Math.min(logs.length, 300), 'all audit events visible after clearing filters');
    assert(month, 'current month available for audit context');
  });

  T('Backup export, validated restore, and invalid file rejection', async function () {
    navigate('platform');
    const exp = captureExports();
    let payload;
    try {
      clickAction('data-export');
      eq(exp.text.length, 1, 'backup export captured');
      includes(exp.text[0].filename, 'NexaHR-preview-backup-', 'backup filename');
      payload = JSON.parse(exp.text[0].content);
    } finally { exp.restore(); }
    eq(payload.meta.app, 'NexaHR-SaaS-Preview', 'backup envelope app id');
    eq(payload.meta.version, 1, 'backup envelope version');
    const valid = Store.validateBackup(payload);
    eq(valid.ok, true, 'exported backup passes validation' + (valid.errors && valid.errors.length ? ': ' + valid.errors.slice(0, 4).join(' | ') : ''));

    const clone = U.deepClone(payload);
    clone.data.platform.name = 'NexaHR Restored';
    DataTools.openRestore();
    DataTools.handleFile('backup-file', new File([JSON.stringify(clone)], 'valid-backup.json', { type: 'application/json' }));
    await waitFor(function () {
      const btn = doc.getElementById('restore-confirm-btn');
      return btn && !btn.disabled;
    }, 'valid restore preview did not become ready');
    includes($('#restore-preview').textContent, 'Valid backup', 'valid restore preview shown');
    includes($('#restore-preview').textContent, valid.summary.companies + '', 'restore preview shows company count');
    clickAction('data-restore-confirm');
    confirmNow(); clearToasts();
    eq(App.state.platform.name, 'NexaHR Restored', 'restored platform name applied');
    eq(App.state.companies.length, valid.summary.companies, 'restored company count');
    assert(auditHas('Restored JSON backup'), 'restore audited');
    const persisted = JSON.parse(localStorage.getItem(Store.KEY) || '{}');
    eq(persisted.platform.name, 'NexaHR Restored', 'restore persisted to localStorage');

    DataTools.openRestore();
    DataTools.handleFile('backup-file', new File(['{oops'], 'bad.json', { type: 'application/json' }));
    await waitFor(function () { const p = $('#restore-preview'); return p && p.textContent.indexOf('not valid JSON') !== -1; }, 'invalid JSON error did not appear');
    assert(doc.getElementById('restore-confirm-btn').disabled, 'restore disabled for invalid JSON');
    closeModal();

    const wrong = U.deepClone(payload); wrong.meta.app = 'SomeOtherApp';
    DataTools.openRestore();
    DataTools.handleFile('backup-file', new File([JSON.stringify(wrong)], 'wrong.json', { type: 'application/json' }));
    await waitFor(function () { const p = $('#restore-preview'); return p && p.textContent.indexOf('Not a NexaHR preview backup') !== -1; }, 'wrong backup envelope not rejected');
    assert(doc.getElementById('restore-confirm-btn').disabled, 'restore disabled for a foreign backup');
    closeModal();

    const invalid = U.deepClone(payload);
    invalid.data.companies[0].planId = 'PLAN-NOPE';
    const schema = Store.validateBackup(invalid);
    eq(schema.ok, false, 'unknown plan reference rejected by validation');
    includes(schema.errors.join(' '), 'unknown plan', 'validation error names the broken reference');
    DataTools.openRestore();
    DataTools.handleFile('backup-file', new File([JSON.stringify(invalid)], 'invalid-schema.json', { type: 'application/json' }));
    await waitFor(function () { const p = $('#restore-preview'); return p && p.textContent.indexOf('unknown plan') !== -1; }, 'schema validation error did not appear');
    assert(doc.getElementById('restore-confirm-btn').disabled, 'restore disabled for an invalid schema');
    closeModal();
  });

  group('Workspace isolation');
  T('Company workspaces isolate employees, payroll runs and role actions', function () {
    selectWorkspace('CMP-D1002'); navigate('employees');
    includes(viewText(), 'Vikram Patil', 'Meridian employee visible');
    eq(viewText().indexOf('Arjun Mehta'), -1, 'Aurora employees hidden');
    eq(rowsIn().length, 5, 'five Meridian employees');
    navigate('payroll');
    setChange('#payroll-month', U.monthKey(new Date()));
    eq($$('#view-root input[name="pay-pick"]').length, 5, 'payroll preview only includes the active workspace');
    clickAction('payroll-goto-history'); clearToasts();
    const runs = companyRunList('CMP-D1002');
    includes(viewText(), runs.length + ' of ' + runs.length + ' runs', 'history count is scoped to the company');
    eq($$('.runs-table tbody tr').length, runs.length, 'no other company payroll runs visible');

    setRole('HR_ADMIN');
    assert(App.can('manageEmployees'), 'HR admin can manage employees');
    assert(!App.can('processPayroll'), 'HR admin cannot process payroll');
    navigate('payroll');
    eq(!!$('[data-action="payroll-process-all"]'), false, 'HR admin sees no process controls');
    assert($('#view-root .pay-table-ro'), 'HR admin sees the read-only payroll table');

    setRole('ACCOUNTS');
    navigate('payslips');
    includes(viewText(), 'Payslips', 'accounts role can open payslips');
    setRole('SUPER_ADMIN');
    selectWorkspace('CMP-D1001'); navigate('dashboard');
  });

  T('Suspended companies are payroll read-only while payslips stay available', function () {
    selectWorkspace('CMP-D1003'); navigate('payroll');
    includes(viewText(), 'read-only', 'suspension banner shown on payroll');
    eq(!!$('[data-action="payroll-process-all"]'), false, 'no payroll processing for a suspended company');
    const co = App.company();
    navigate('payslips');
    const runs = (App.state.payrollRuns || []).filter(function (r) { return r.companyId === co.id && (r.status === 'APPROVED' || r.status === 'LOCKED'); });
    assert(runs.length > 0, 'approved payroll exists for the suspended demo company');
    setChange('#ps-month', runs[0].month); clearToasts();
    assert(rowsIn().length > 0, 'payslips still render for the suspended company');
    clickAction('payslip-preview', E.recordsForRun(App.state, runs[0].id)[0].id);
    assert(UI.isModalOpen(), 'payslip preview opens despite suspension');
    includes(modalText(), 'Net Pay in Words', 'suspended company payslip shows net pay in words');
    UI.closeModal();
    selectWorkspace('CMP-D1001'); navigate('dashboard');
  });

  group('Reset');
  T('Reset returns the preview to an empty starting state', function () {
    selectWorkspace('CMP-D1001'); navigate('platform');
    assert(App.state.companies.length > 0, 'data exists before reset');
    clickAction('data-reset-preview');
    confirmNow(); clearToasts();
    eq(App.state.companies.length, 0, 'companies cleared');
    eq(App.state.employees.length, 0, 'employees cleared');
    eq(App.state.payrollRuns.length, 0, 'payroll runs cleared');
    eq(App.state.users.length, 1, 'only the platform super admin remains');
    eq(App.state.users[0].role, 'SUPER_ADMIN', 'platform admin restored');
    eq(App.state.plans.length, 3, 'baseline plans restored');
    eq(App.state.statutoryConfigs.length, 1, 'baseline statutory config restored');
    eq(App.ui.companyId, null, 'workspace context cleared');
    const raw = localStorage.getItem(Store.KEY) || '';
    eq(raw.indexOf('CMP-D1001'), -1, 'localStorage no longer contains demo companies');
  });

  group('Advanced modules & security');
  T('Advanced modules render, save, transition and export', function () {
    if (!Demo.isLoaded(App.state)) DataTools.applyDemo();
    clearToasts();
    const co = App.company() || App.state.companies[0];
    selectWorkspace(co.id);
    const checks = [
      ['shifts', { name: 'Self-Test Shift', code: 'ST', start: '09:00', end: '18:00', hours: '8' }],
      ['expenses', { category: 'Travel', amount: '1250.50', date: U.todayISO(), bill: 'Self-test invoice' }],
      ['compliance', { kind: 'PF', authority: 'EPFO', dueDate: U.todayISO(), note: 'Self-test reminder' }]
    ];
    checks.forEach(function (c) {
      navigate(c[0]);
      clickAction('adv-add');
      assert(UI.isModalOpen(), c[0] + ': form opened');
      const form = $('#adv-form');
      fill(form, c[1]);
      submitForm(form);
      clearToasts();
      eq(UI.isModalOpen(), false, c[0] + ': modal closed after save');
      const list = (App.state.advanced || {})[c[0]] || [];
      const row = list.filter(function (x) { return !x.isDemo && (x.code === c[1].code || x.bill === c[1].bill || x.note === c[1].note); })[0];
      assert(row, c[0] + ': record saved');
      eq(row.companyId, co.id, c[0] + ': tenant scoped');
      const tbtn = $('[data-action="adv-transition"][data-id="' + row.id + '"]');
      if (tbtn) { clickSel('[data-action="adv-transition"][data-id="' + row.id + '"]', c[0] + ': status transition'); clearToasts(); }
      if ($('[data-action="adv-export"]')) {
        const exp = captureExports();
        try { clickAction('adv-export'); eq(exp.csv.length, 1, c[0] + ': CSV export'); } finally { exp.restore(); }
      }
    });
    navigate('payments');
    includes(viewText(), 'Bank Payment Management', 'bank payment module renders');
    includes(viewText(), 'generated file alone', 'payments warn that generation is not payment');
    navigate('accounting');
    includes(viewText(), 'not direct Tally', 'accounting export is honestly labelled');
    setRole('SUPER_ADMIN');
  });

  T('Privileged actions are refused for unauthorized roles', function () {
    setRole('EMPLOYEE');
    navigate('self');
    eq(!!$('#self-emp'), false, 'employee cannot switch identity to another person');
    const probe = doc.createElement('button');
    probe.dataset.action = 'emp-add';
    probe.style.display = 'none';
    doc.body.appendChild(probe);
    clearToasts();
    probe.click();
    includes(lastToast(), 'cannot perform', 'central action gate blocks privileged action');
    eq(UI.isModalOpen(), false, 'blocked action did not open a form');
    probe.remove();
    setRole('SUPER_ADMIN');
    clearToasts();
  });

  T('Payroll history payslip action opens the correct payslip month', function () {
    selectWorkspace('CMP-D1001');
    const run = (App.state.payrollRuns || []).filter(function (r) { return r.companyId === 'CMP-D1001' && (r.status === 'APPROVED' || r.status === 'LOCKED'); })[0];
    assert(run, 'approved/locked run available');
    navigate('payroll');
    const probe = doc.createElement('button');
    probe.dataset.action = 'payslip-open-run'; probe.dataset.run = run.id; probe.style.display = 'none';
    doc.body.appendChild(probe); clearToasts(); probe.click(); probe.remove();
    eq(App.ui.page, 'payslips', 'payslips page opened');
    eq(App.ui.payslips.month, run.month, 'payslip month matches the run');
  });

  T('Report rows align with columns and backup validation rejects bad amounts', function () {
    selectWorkspace('CMP-D1001'); navigate('reports');
    ReportsView.TYPES.forEach(function (t) {
      const rep = ReportsView.buildReport(App.company(), t[0], U.monthKey(new Date()));
      rep.rows.forEach(function (r, i) { eq(r.length, rep.columns.length, t[0] + ': row ' + i + ' cell count'); });
      eq((rep.totals || []).length, rep.columns.length, t[0] + ': total cell count');
    });
    const payload = JSON.parse(JSON.stringify(Store.exportPayload(App.state)));
    const bad = U.deepClone(payload);
    bad.data.payrollRecords[0].netPaise = -1;
    eq(Store.validateBackup(bad).ok, false, 'negative payroll amount rejected');
    const mismatch = U.deepClone(payload);
    mismatch.data.payrollRecords[0].netPaise = (mismatch.data.payrollRecords[0].grossPaise || 0) + 1;
    eq(Store.validateBackup(mismatch).ok, false, 'net/gross inconsistency rejected');
    const badRole = U.deepClone(payload);
    badRole.data.users[0].role = 'SUPER_HACKER';
    eq(Store.validateBackup(badRole).ok, false, 'unknown role rejected');
  });

  /*__SUITE_PART3B__*/

  /* ------------------------------------------------------------------ runner */
  function cleanupOriginal() {
    try {
      UI.closeModal(); clearToasts();
      if (originalState) {
        App.state = originalState;
        Store.save(App.state);
        App.resetUiAfterDataChange();
        if (originalUi && originalUi.role) App.ui.role = originalUi.role;
        if (originalUi && originalUi.companyId) App.ui.companyId = originalUi.companyId;
        const page = originalUi && originalUi.page && App.allowedPage(App.ui.role, originalUi.page) ? originalUi.page : App.defaultPage(App.ui.role);
        App.go(page);
        clearToasts();
      }
    } catch (e) { /* keep the report available even if cleanup fails */ }
  }

  function renderReport() {
    const failed = results.filter(function (r) { return !r.pass; });
    const unhandledActions = warns.filter(function (w) { return /Unhandled (action|form submit|change)/.test(w); });
    const pass = failed.length === 0 && errors.length === 0 && unhandledActions.length === 0;
    const elapsed = Math.round((Date.now() - suiteStarted) / 10) / 100;
    const payload = {
      status: pass ? 'PASS' : 'FAIL', passed: results.length - failed.length, failed: failed.length,
      total: results.length, jsErrors: errors.slice(), warnings: warns.slice(), unhandledActions: unhandledActions.slice(),
      elapsedSeconds: elapsed, results: results
    };
    global.__SELFTEST__ = payload;
    doc.title = 'SELFTEST ' + payload.status + ' ' + payload.passed + '/' + payload.total + ' · NexaHR';
    let rows = '';
    let lastGroup = '';
    results.forEach(function (r) {
      if (r.group !== lastGroup) { rows += '<tr class="grp"><td colspan="3">' + U.esc(r.group) + '</td></tr>'; lastGroup = r.group; }
      rows += '<tr class="' + (r.pass ? 'ok' : 'bad') + '"><td>' + (r.pass ? 'PASS' : 'FAIL') + '</td><td>' + U.esc(r.name) + '</td><td>' + U.esc(r.error || '') + '</td></tr>';
    });
    const errHtml = errors.length ? '<h3>JavaScript errors (' + errors.length + ')</h3><pre>' + U.esc(errors.join('\n')) + '</pre>' : '';
    const warnHtml = (warns.length || unhandledActions.length) ? '<h3>Warnings (' + warns.length + ')</h3><pre>' + U.esc(warns.join('\n')) + '</pre>' : '';
    const panel = doc.createElement('div');
    panel.id = 'selftest-report';
    panel.setAttribute('data-status', payload.status);
    panel.innerHTML = '<div class="st-inner"><div class="st-hero ' + (pass ? 'pass' : 'fail') + '"><div><h1>NexaHR preview self-test</h1>' +
      '<p>' + payload.passed + ' of ' + payload.total + ' checks passed · ' + elapsed + 's · ' + errors.length + ' JS error(s)</p></div>' +
      '<span class="st-status">' + payload.status + '</span></div>' +
      '<table class="st-table"><thead><tr><th style="width:64px">Result</th><th>Test</th><th>Details</th></tr></thead><tbody>' + rows + '</tbody></table>' + errHtml + warnHtml +
      '<p class="st-foot">The self-test snapshot is restored afterwards, so existing preview data is left intact. This harness is only loaded with <code>?selftest=1</code>.</p></div>';
    const style = doc.createElement('style');
    style.textContent = '#selftest-report{position:fixed;inset:0;z-index:99999;overflow:auto;background:#EFF4FB;padding:30px 22px;font-family:"Segoe UI",Arial,sans-serif;color:#12263F}' +
      '#selftest-report .st-inner{max-width:1180px;margin:0 auto;background:#fff;border:1px solid #D8E3F1;border-radius:16px;padding:24px 26px;box-shadow:0 24px 70px rgba(15,35,70,.18)}' +
      '#selftest-report h1{margin:0;font-size:23px;letter-spacing:-.03em}#selftest-report .st-hero{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:6px 2px 20px;border-bottom:1px solid #E7EEF7}#selftest-report .st-hero p{margin:6px 0 0;color:#61748E;font-size:13px}' +
      '#selftest-report .st-status{font-size:12px;font-weight:800;letter-spacing:.12em;border-radius:999px;padding:8px 15px}#selftest-report .st-hero.pass .st-status{background:#E5F8EF;color:#047857}#selftest-report .st-hero.fail .st-status{background:#FDECEC;color:#B91C1C}' +
      '#selftest-report .st-table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12.4px}#selftest-report .st-table th{text-align:left;background:#F6F9FD;color:#5B7089;font-size:10.4px;text-transform:uppercase;letter-spacing:.07em;padding:9px 10px;border-bottom:1px solid #E4EBF5}' +
      '#selftest-report .st-table td{padding:7px 10px;border-bottom:1px solid #F0F4F9;vertical-align:top}#selftest-report .st-table tr.grp td{background:#F8FAFD;font-weight:800;color:#1D3A63;font-size:11px;text-transform:uppercase;letter-spacing:.06em;padding:10px}' +
      '#selftest-report .st-table td:first-child{font-weight:800;font-size:11px}#selftest-report tr.ok td:first-child{color:#047857}#selftest-report tr.bad td:first-child{color:#B91C1C}#selftest-report tr.bad{background:#FFF8F8}' +
      '#selftest-report h3{margin:22px 0 6px;font-size:13px}#selftest-report pre{background:#0B1F3A;color:#D7E4F5;border-radius:10px;padding:12px;font-size:11px;overflow:auto;white-space:pre-wrap}#selftest-report .st-foot{color:#7A8DA6;font-size:11.5px;margin:18px 0 0}';
    doc.head.appendChild(style);
    doc.body.appendChild(panel);
    console.log('[SELFTEST] ' + payload.status + ' — ' + payload.passed + '/' + payload.total + ' checks, ' + errors.length + ' JS errors');
  }

  async function runSuite() {
    const ready = await whenBooted();
    suiteStarted = Date.now();
    if (!ready) {
      results.push({ group: 'Boot', name: 'Application booted', pass: false, error: 'App did not boot' });
      renderReport();
      return;
    }
    originalState = U.deepClone(App.state);
    originalUi = { role: App.ui.role, companyId: App.ui.companyId, page: App.ui.page };
    for (let i = 0; i < TESTS.length; i++) {
      const t = TESTS[i];
      try {
        closeModal(); clearToasts();
        await t.fn();
        results.push({ group: t.group, name: t.name, pass: true });
      } catch (e) {
        results.push({ group: t.group, name: t.name, pass: false, error: e && e.message ? e.message : String(e) });
      }
      await nextTick();
    }
    cleanupOriginal();
    renderReport();
  }

  setTimeout(runSuite, 80);
})(window);
