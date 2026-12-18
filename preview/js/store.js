/* NexaHR Preview — local preview data store, schema defaults, backup validation.
   NOTE: localStorage is used ONLY for this browser preview. Production uses PostgreSQL via the Express API. */
(function (global) {
  'use strict';
  const U = global.U;
  const KEY = 'nexahr_saas_preview_v1';
  const APP_ID = 'NexaHR-SaaS-Preview';
  const VERSION = 1;

  function defaultCompanySettings() {
    return {
      weeklyOff: 'SUNDAY', workingHoursPerDay: 8, overtimeMultiplier: 1.5, paymentDay: 5, payrollCycle: 'MONTHLY',
      pfEnabled: true, esiEnabled: true, ptEnabled: true,
      payslipSignatory: '', payslipFooter: '', showEmployerContributions: true
    };
  }

  function seedPlans() {
    return [
      {
        id: 'PLAN-STARTER', code: 'STARTER', name: 'Starter', tagline: 'For small teams getting organised',
        priceMonthlyPaise: 299900, priceAnnualPaise: 2999000, employeeLimit: 25, userLimit: 5, storageMb: 2048, trialDays: 14,
        features: ['Core HR & employee records', 'Attendance & leave management', 'Monthly payroll processing', 'Payslips & standard reports', 'Email support'],
        active: true, popular: false, sort: 1
      },
      {
        id: 'PLAN-PROFESSIONAL', code: 'PROFESSIONAL', name: 'Professional', tagline: 'For growing companies scaling payroll',
        priceMonthlyPaise: 599900, priceAnnualPaise: 5999000, employeeLimit: 100, userLimit: 15, storageMb: 10240, trialDays: 14,
        features: ['Everything in Starter', 'PF, ESI & professional tax workspace', 'Custom salary components', 'Advanced reports, CSV & PDF exports', 'Role-based access for 7 roles', 'Priority support'],
        active: true, popular: true, sort: 2
      },
      {
        id: 'PLAN-ENTERPRISE', code: 'ENTERPRISE', name: 'Enterprise', tagline: 'For multi-team organisations with complex payroll',
        priceMonthlyPaise: 1299900, priceAnnualPaise: 12999900, employeeLimit: 500, userLimit: 50, storageMb: 51200, trialDays: 14,
        features: ['Everything in Professional', 'Higher employee & user limits', 'Effective-dated statutory configs', 'Audit logs & data portability', 'Custom onboarding assistance', 'Priority support'],
        active: true, popular: false, sort: 3
      }
    ];
  }

  function makeStandardStructure(companyId, isDefault) {
    return {
      id: U.uid('STR'), companyId: companyId, name: 'Standard Structure', code: 'STD',
      description: 'Default monthly compensation for full-time staff. PF, ESI and PT use the platform statutory configuration.',
      isDefault: isDefault !== false, isDemo: false, createdAt: new Date().toISOString(),
      earnings: [
        { key: 'BASIC', name: 'Basic Salary', type: 'BASIC', value: 0 },
        { key: 'HRA', name: 'House Rent Allowance (HRA)', type: 'PERCENT_BASIC', value: 40 },
        { key: 'CONVEYANCE', name: 'Conveyance Allowance', type: 'FIXED', value: 160000 },
        { key: 'MEDICAL', name: 'Medical Allowance', type: 'FIXED', value: 125000 },
        { key: 'SPECIAL', name: 'Special Allowance', type: 'PERCENT_BASIC', value: 5 },
        { key: 'INCENTIVES', name: 'Incentives', type: 'FIXED', value: 0 },
        { key: 'BONUS', name: 'Bonus', type: 'FIXED', value: 0 },
        { key: 'OVERTIME', name: 'Overtime', type: 'AUTO_OT', value: 0 }
      ],
      deductions: [
        { key: 'PF', name: 'Provident Fund (PF)', type: 'STATUTORY', value: 0 },
        { key: 'ESI', name: 'Employee State Insurance (ESI)', type: 'STATUTORY', value: 0 },
        { key: 'PT', name: 'Professional Tax', type: 'STATUTORY', value: 0 },
        { key: 'TDS', name: 'TDS', type: 'PERCENT_GROSS', value: 0 },
        { key: 'ADVANCE', name: 'Salary Advance', type: 'FIXED', value: 0 },
        { key: 'LOAN', name: 'Loan Recovery', type: 'FIXED', value: 0 },
        { key: 'OTHER', name: 'Other Deductions', type: 'FIXED', value: 0 },
        { key: 'LOP', name: 'LOP (Loss of Pay)', type: 'AUTO_LOP', value: 0 }
      ]
    };
  }

  function defaults() {
    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const cfg = global.E.defaultConfig(year + '-01-01');
    cfg.id = 'STAT-001'; cfg.createdAt = now;
    return {
      meta: { app: APP_ID, version: VERSION, createdAt: now, updatedAt: now },
      platform: {
        name: 'NexaHR', tagline: 'Smart Workforce. Smarter Payroll.', supportEmail: 'support@nexahr.app',
        currency: 'INR', financialYearStart: '04-01', allowSelfRegistration: true, maintenanceMode: false
      },
      plans: seedPlans(),
      companies: [], employees: [], departments: [], attendance: [], leaves: [], salaryStructures: [],
      advanced: {
        shifts: [], allocations: [], shiftRequests: [], expenses: [], onboarding: [], performance: [],
        compliance: [], payments: [], accounting: [], notifications: [], profileRequests: []
      },
      payrollRuns: [], payrollRecords: [], auditLogs: [], statutoryConfigs: [cfg],
      users: [{
        id: 'USR-PLAT-001', platformLevel: true, companyId: null, name: 'Aarav Shah',
        email: 'admin@nexahr.app', role: 'SUPER_ADMIN', status: 'ACTIVE', joinedAt: now, isDemo: false
      }],
      counters: { companySeq: 1000, auditSeq: 0 }
    };
  }

  function nextCompanyId(state) {
    state.counters = state.counters || { companySeq: 1000 };
    let seq = Number(state.counters.companySeq) || 1000;
    let id;
    do { seq++; id = 'CMP-' + seq; } while ((state.companies || []).some(function (c) { return c.id === id; }));
    state.counters.companySeq = seq;
    return id;
  }

  function nextEmpCode(state, companyId) {
    let max = 0;
    (state.employees || []).forEach(function (e) {
      if (e.companyId !== companyId) return;
      const m = /^EMP-(\d+)$/.exec(e.empCode || '');
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'EMP-' + String(max + 1).padStart(3, '0');
  }

  function validateState(data) {
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, errors: ['Data payload is not an object.'] };
    if (!data.platform || typeof data.platform !== 'object') errors.push('Missing platform settings object.');
    const arrays = ['plans', 'companies', 'employees', 'departments', 'attendance', 'leaves', 'salaryStructures', 'payrollRuns', 'payrollRecords', 'users', 'auditLogs', 'statutoryConfigs'];
    const advancedKeys = ['shifts', 'allocations', 'shiftRequests', 'expenses', 'onboarding', 'performance', 'compliance', 'payments', 'accounting', 'notifications', 'profileRequests'];
    arrays.forEach(function (k) { if (!Array.isArray(data[k])) errors.push('Missing or invalid array: ' + k + '.'); });
    if (!data.advanced || typeof data.advanced !== 'object') errors.push('Missing advanced modules data.');
    else advancedKeys.forEach(function (k) { if (!Array.isArray(data.advanced[k])) errors.push('Missing or invalid advanced array: ' + k + '.'); });
    if (errors.length) return { ok: false, errors: errors };
    if (!data.plans.length) errors.push('At least one subscription plan is required.');
    if (!data.users.length) errors.push('At least one platform user is required.');
    if (!data.statutoryConfigs.length) errors.push('At least one statutory configuration is required.');
    const limits = { companies: 500, employees: 25000, departments: 3000, attendance: 800000, leaves: 100000, salaryStructures: 2000, payrollRuns: 20000, payrollRecords: 500000, users: 5000, auditLogs: 20000, plans: 100, statutoryConfigs: 200 };
    arrays.forEach(function (k) { if (data[k].length > limits[k]) errors.push('Too many records in ' + k + ' (max ' + limits[k] + ').'); });
    if (errors.length) return { ok: false, errors: errors };

    function checkIds(list, label, required) {
      const seen = {};
      list.forEach(function (item, i) {
        if (!item || typeof item !== 'object') { errors.push(label + '[' + i + '] is not an object.'); return; }
        if (!item.id || typeof item.id !== 'string') { errors.push(label + '[' + i + '] is missing a string id.'); return; }
        if (seen[item.id]) errors.push('Duplicate ' + label + ' id: ' + item.id + '.');
        seen[item.id] = item;
        if (required) required(item, i);
        if (errors.length > 40) throw new Error('too-many');
      });
      return seen;
    }
    try {
      const plans = checkIds(data.plans, 'plan', function (p) {
        if (!p.code || !p.name) errors.push('Plan ' + (p.id || '?') + ' needs code and name.');
        ['priceMonthlyPaise', 'priceAnnualPaise', 'employeeLimit', 'userLimit'].forEach(function (f) { if (!Number.isFinite(Number(p[f])) || Number(p[f]) < 0) errors.push('Plan ' + p.id + ' has invalid ' + f + '.'); });
      });
      const companies = checkIds(data.companies, 'company', function (c) {
        if (!c.name) errors.push('Company ' + c.id + ' is missing a name.');
        if (!plans[c.planId]) errors.push('Company ' + c.id + ' references an unknown plan.');
        if (['ACTIVE', 'TRIAL', 'SUSPENDED'].indexOf(c.status) === -1) errors.push('Company ' + c.id + ' has an invalid status.');
        if (!Number.isFinite(Number(c.employeeLimit)) || Number(c.employeeLimit) < 1) errors.push('Company ' + c.id + ' has an invalid employee limit.');
      });
      const depts = checkIds(data.departments, 'department', function (d) {
        if (!companies[d.companyId]) errors.push('Department ' + d.id + ' references an unknown company.');
      });
      const employees = checkIds(data.employees, 'employee', function (e) {
        if (!companies[e.companyId]) errors.push('Employee ' + e.id + ' references an unknown company.');
        if (!e.name) errors.push('Employee ' + e.id + ' is missing a name.');
        if (e.departmentId && depts[e.departmentId] && depts[e.departmentId].companyId !== e.companyId) errors.push('Employee ' + e.id + ' is linked to a department in another company.');
      });
      checkIds(data.attendance, 'attendance', function (a) {
        if (!employees[a.employeeId]) errors.push('Attendance ' + a.id + ' references an unknown employee.');
        else if (a.companyId && employees[a.employeeId].companyId !== a.companyId) errors.push('Attendance ' + a.id + ' belongs to a different company than its employee.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) errors.push('Attendance ' + a.id + ' has an invalid date.');
        if (!global.E.STATUS[a.status]) errors.push('Attendance ' + a.id + ' has an invalid status.');
      });
      checkIds(data.leaves, 'leave', function (l) {
        if (!employees[l.employeeId]) errors.push('Leave ' + l.id + ' references an unknown employee.');
        else if (l.companyId && employees[l.employeeId].companyId !== l.companyId) errors.push('Leave ' + l.id + ' belongs to a different company than its employee.');
        if (!l.fromDate || !l.toDate) errors.push('Leave ' + l.id + ' is missing dates.');
      });
      const structures = checkIds(data.salaryStructures, 'salary structure', function (s) {
        if (!companies[s.companyId]) errors.push('Salary structure ' + s.id + ' references an unknown company.');
        if (!Array.isArray(s.earnings) || !Array.isArray(s.deductions)) errors.push('Salary structure ' + s.id + ' needs earnings and deductions arrays.');
      });
      data.employees.forEach(function (e) {
        if (e.structureId && structures[e.structureId] && structures[e.structureId].companyId !== e.companyId) errors.push('Employee ' + e.id + ' uses a salary structure from another company.');
      });
      const runs = checkIds(data.payrollRuns, 'payroll run', function (r) {
        if (!companies[r.companyId]) errors.push('Payroll run ' + r.id + ' references an unknown company.');
        if (!/^\d{4}-\d{2}$/.test(r.month || '')) errors.push('Payroll run ' + r.id + ' has an invalid month.');
      });
      checkIds(data.payrollRecords, 'payroll record', function (r) {
        if (!runs[r.runId]) errors.push('Payroll record ' + r.id + ' references an unknown run.');
        if (!employees[r.employeeId] && !r.employeeName) errors.push('Payroll record ' + r.id + ' has no employee.');
        const gross = Number(r.grossPaise), ded = Number(r.totalDeductionsPaise), net = Number(r.netPaise);
        if (![gross, ded, net].every(function (v) { return Number.isFinite(v) && v >= 0 && Number.isInteger(v); })) {
          errors.push('Payroll record ' + r.id + ' has invalid or negative amounts.');
        } else if (gross - ded !== net) {
          errors.push('Payroll record ' + r.id + ' net does not equal gross minus deductions.');
        }
      });
      const ROLES = ['SUPER_ADMIN', 'COMPANY_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'ACCOUNTS', 'MANAGER', 'EMPLOYEE'];
      checkIds(data.users, 'user', function (u) {
        if (!u.email || !u.name || !u.role) errors.push('User ' + u.id + ' needs name, email and role.');
        if (u.role && ROLES.indexOf(u.role) === -1) errors.push('User ' + u.id + ' has an unknown role.');
        if (u.companyId && !companies[u.companyId]) errors.push('User ' + u.id + ' references an unknown company.');
      });
      checkIds(data.plans, 'plan');
      checkIds(data.statutoryConfigs, 'statutory config', function (c) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(c.effectiveFrom || '')) errors.push('Statutory config ' + c.id + ' has an invalid effective date.');
      });
      data.statutoryConfigs.forEach(function (c) {
        ['pfEmployeeRate', 'pfEmployerRate', 'epsRate', 'esiEmployeeRate', 'esiEmployerRate'].forEach(function (f) {
          const v = Number(c[f]); if (!Number.isFinite(v) || v < 0 || v > 100) errors.push('Statutory config ' + c.id + ' has invalid ' + f + '.');
        });
        ['pfWageCeilingPaise', 'esiWageLimitPaise', 'ptAmountPaise', 'ptThresholdPaise'].forEach(function (f) {
          const v = Number(c[f]); if (!Number.isFinite(v) || v < 0) errors.push('Statutory config ' + c.id + ' has invalid ' + f + '.');
        });
      });
    } catch (e) {
      if (e.message !== 'too-many') errors.push('Validation failed: ' + e.message);
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function summaryOf(data) {
    const c = data.counts || data;
    return {
      companies: (data.companies || []).length, employees: (data.employees || []).length,
      departments: (data.departments || []).length, payrollRuns: (data.payrollRuns || []).length,
      payrollRecords: (data.payrollRecords || []).length, users: (data.users || []).length,
      attendance: (data.attendance || []).length, leaves: (data.leaves || []).length,
      plans: (data.plans || []).length, auditLogs: (data.auditLogs || []).length,
      statutoryConfigs: (data.statutoryConfigs || []).length
    };
  }

  function exportPayload(state) {
    return { meta: { app: APP_ID, version: VERSION, exportedAt: new Date().toISOString(), generator: 'NexaHR-SaaS preview (local browser data)' }, data: state };
  }

  function validateBackup(parsed) {
    const errors = [];
    if (!parsed || typeof parsed !== 'object') return { ok: false, errors: ['The file does not contain a JSON object.'] };
    if (!parsed.meta || parsed.meta.app !== APP_ID) errors.push('Not a NexaHR preview backup (missing meta.app = "' + APP_ID + '").');
    if (!parsed.meta || Number(parsed.meta.version) !== VERSION) errors.push('Unsupported backup version. Expected version ' + VERSION + '.');
    if (!parsed.data || typeof parsed.data !== 'object') errors.push('Backup is missing its data payload.');
    if (errors.length) return { ok: false, errors: errors };
    parsed.data.advanced = Object.assign(defaults().advanced, parsed.data.advanced || {});
    const res = validateState(parsed.data);
    if (!res.ok) return { ok: false, errors: res.errors };
    const clean = U.deepClone(parsed.data);
    clean.meta = Object.assign({ app: APP_ID, version: VERSION }, clean.meta, { app: APP_ID, version: VERSION });
    clean.platform = Object.assign({ name: 'NexaHR', tagline: 'Smart Workforce. Smarter Payroll.', supportEmail: '', currency: 'INR', financialYearStart: '04-01', allowSelfRegistration: true, maintenanceMode: false }, clean.platform);
    clean.counters = Object.assign({ companySeq: 1000, auditSeq: 0 }, clean.counters);
    clean.companies.forEach(function (c) { c.settings = Object.assign(defaultCompanySettings(), c.settings || {}); });
    clean.employees.forEach(function (e) { e.documents = Array.isArray(e.documents) ? e.documents : []; e.bank = e.bank || {}; });
    return { ok: true, errors: [], data: clean, summary: summaryOf(clean) };
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return { state: defaults(), firstRun: true, warning: 'Local storage is unavailable in this browser context; changes will not persist.' }; }
    if (!raw) return { state: defaults(), firstRun: true, warning: null };
    let parsed;
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object') {
      try {
        localStorage.setItem('nexahr_saas_preview_corrupt_' + Date.now(), raw);
        localStorage.removeItem(KEY); /* stop re-quarantining on every reload */
        localStorage.setItem(KEY, JSON.stringify(defaults()));
      } catch (e2) {}
      return { state: defaults(), firstRun: false, warning: 'Existing preview data could not be read. A copy was kept under a corrupt-backup key, and a fresh empty workspace was loaded.' };
    }
    // Accept either raw state or an exported backup envelope
    let data = parsed.data && parsed.meta && parsed.meta.app === APP_ID ? parsed.data : parsed;
    data.advanced = Object.assign(defaults().advanced, data.advanced || {});
    const res = validateState(data);
    if (!res.ok) {
      const fresh = defaults();
      try {
        localStorage.setItem('nexahr_saas_preview_corrupt_' + Date.now(), raw);
        localStorage.removeItem(KEY);
        localStorage.setItem(KEY, JSON.stringify(fresh));
      } catch (e3) {}
      return { state: fresh, firstRun: false, warning: 'Existing preview data failed validation (' + res.errors[0] + '). It was preserved under a corrupt-backup key; a fresh empty workspace was loaded.' };
    }
    return { state: data, firstRun: false, warning: null };
  }

  function save(state) {
    try {
      state.meta = state.meta || { app: APP_ID, version: VERSION };
      state.meta.app = APP_ID; state.meta.version = VERSION; state.meta.updatedAt = new Date().toISOString();
      localStorage.setItem(KEY, JSON.stringify(state));
      return { ok: true };
    } catch (e) {
      let msg = 'Could not save to local storage.';
      if (e && /quota/i.test(String(e.name) + ' ' + String(e.message))) msg = 'Browser storage is full. Remove large photos/documents or export a backup and reset old demo data.';
      return { ok: false, error: msg };
    }
  }

  global.Store = {
    KEY: KEY, APP_ID: APP_ID, VERSION: VERSION, defaults: defaults, defaultCompanySettings: defaultCompanySettings,
    makeStandardStructure: makeStandardStructure, nextCompanyId: nextCompanyId, nextEmpCode: nextEmpCode,
    validateState: validateState, validateBackup: validateBackup, exportPayload: exportPayload, summaryOf: summaryOf,
    load: load, save: save, seedPlans: seedPlans
  };
})(window);
