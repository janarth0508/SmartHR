/* NexaHR Preview — statutory configuration & decimal-safe (integer paise) payroll engine.
   IMPORTANT: statutory defaults are DEMO ASSUMPTIONS for India. Verify current PF/EPS/ESI/PT rules
   with a qualified professional before using this logic for real payroll. */
(function (global) {
  'use strict';
  const U = global.U;

  const STATUS = {
    PRESENT: 'Present', ABSENT: 'Absent', HALF_DAY: 'Half Day', PAID_LEAVE: 'Paid Leave',
    UNPAID_LEAVE: 'Unpaid Leave', WEEKLY_OFF: 'Weekly Off', HOLIDAY: 'Holiday'
  };
  const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Intern', 'Consultant'];
  const EMPLOYEE_STATUSES = ['ACTIVE', 'PROBATION', 'ON_LEAVE', 'RESIGNED', 'TERMINATED'];
  const PAYABLE_STATUSES = ['ACTIVE', 'PROBATION', 'ON_LEAVE'];
  const LEAVE_TYPES = ['CASUAL', 'SICK', 'EARNED', 'UNPAID'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DEFAULT_WEEKLY_OFF = 'SUNDAY';

  function activeEmployee(emp) {
    return !!emp && !emp.archived && PAYABLE_STATUSES.indexOf(emp.status) !== -1;
  }

  function defaultConfig(effectiveFrom) {
    return {
      id: 'STAT-BASE',
      effectiveFrom: effectiveFrom || (new Date().getFullYear() + '-01-01'),
      pfEmployeeRate: 12, pfEmployerRate: 12, epsRate: 8.33,
      pfWageCeilingPaise: 1500000, pfCapAtCeiling: true,
      esiEmployeeRate: 0.75, esiEmployerRate: 3.25, esiWageLimitPaise: 2100000,
      ptAmountPaise: 20000, ptThresholdPaise: 1500000,
      note: 'Demo assumption only - verify current Indian statutory rules before production use.',
      createdAt: new Date().toISOString()
    };
  }

  /* Pick the effective-dated statutory configuration for a payroll month. */
  function statutoryForMonth(state, month) {
    const list = (state.statutoryConfigs || []).slice().sort(function (a, b) {
      if (a.effectiveFrom < b.effectiveFrom) return -1;
      if (a.effectiveFrom > b.effectiveFrom) return 1;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    if (!list.length) return defaultConfig();
    const end = U.monthEndISO(month);
    let pick = null;
    list.forEach(function (c) { if (c.effectiveFrom <= end) pick = c; });
    return pick || list[0];
  }

  function attendanceSummary(records, month) {
    const totalDays = U.daysInMonth(month);
    const s = {
      totalDays: totalDays, recordedDays: 0, present: 0, absent: 0, halfDays: 0, paidLeave: 0,
      unpaidLeave: 0, weeklyOff: 0, holiday: 0, lateCount: 0, lateMinutes: 0, overtimeMinutes: 0,
      overtimeHours: 0, lopHalfDays: 0, lopDays: 0, payableDays: totalDays
    };
    (records || []).forEach(function (r) {
      if (!r.date || r.date.slice(0, 7) !== month) return;
      s.recordedDays++;
      switch (r.status) {
        case 'PRESENT': s.present++; break;
        case 'ABSENT': s.absent++; break;
        case 'HALF_DAY': s.halfDays++; break;
        case 'PAID_LEAVE': s.paidLeave++; break;
        case 'UNPAID_LEAVE': s.unpaidLeave++; break;
        case 'WEEKLY_OFF': s.weeklyOff++; break;
        case 'HOLIDAY': s.holiday++; break;
        default: break;
      }
      const late = Math.max(0, Number(r.lateMinutes) || 0);
      const ot = Math.max(0, Number(r.overtimeMinutes) || 0);
      s.lateMinutes += late; s.overtimeMinutes += ot;
      if (late > 0 && (r.status === 'PRESENT' || r.status === 'HALF_DAY')) s.lateCount++;
    });
    s.lopHalfDays = s.absent * 2 + s.unpaidLeave * 2 + s.halfDays;
    s.lopDays = s.lopHalfDays / 2;
    s.payableDays = Math.max(0, totalDays - s.lopDays);
    s.overtimeHours = Math.round((s.overtimeMinutes / 60) * 100) / 100;
    return s;
  }

  /* Core salary computation. All money values are integer paise. */
  function computeSalary(opts) {
    const emp = opts.employee || {};
    const structure = opts.structure || { earnings: [], deductions: [] };
    const att = opts.attendance || attendanceSummary([], opts.month || U.monthKey(new Date()));
    const company = opts.company || {};
    const config = opts.config || defaultConfig();
    const settings = company.settings || {};
    const basic = Math.max(0, Math.round(Number(emp.basicSalaryPaise) || 0));
    const totalDays = att.totalDays || U.daysInMonth(opts.month || U.monthKey(new Date()));
    const hoursPerDay = U.clamp(Number(settings.workingHoursPerDay) || 8, 1, 24);
    const otMultBps = Math.round((Number(settings.overtimeMultiplier) || 1.5) * 100);

    /* 1. Earnings */
    const earnRows = [];
    (structure.earnings || []).forEach(function (c) {
      let amount = 0;
      if (c.type === 'BASIC') amount = basic;
      else if (c.type === 'PERCENT_BASIC') amount = U.percentOf(basic, c.value);
      else if (c.type === 'FIXED') amount = Math.max(0, Math.round(Number(c.value) || 0));
      else if (c.type === 'AUTO_OT') {
        amount = Math.round(basic * (att.overtimeMinutes || 0) * otMultBps / (30 * hoursPerDay * 60 * 100));
      }
      amount = Math.max(0, Math.round(amount));
      earnRows.push({ key: c.key, name: c.name || c.key, type: c.type, paise: amount });
    });
    const earnings = earnRows.map(function (r) { return { key: r.key, name: r.name, paise: r.paise }; });
    let grossPaise = 0; earnings.forEach(function (e) { grossPaise += e.paise; });

    /* 2. LOP — applies to regular earnings (excludes incentives, bonus and overtime) */
    let lopBase = 0;
    earnRows.forEach(function (r) {
      const k = String(r.key || '').toUpperCase();
      if (r.type === 'AUTO_OT' || k.indexOf('INCENTIVE') === 0 || k.indexOf('BONUS') === 0 || k === 'OT' || k === 'OVERTIME') return;
      lopBase += r.paise;
    });
    const lopAmount = (att.lopHalfDays > 0 && totalDays > 0) ? Math.min(lopBase, Math.round(lopBase * att.lopHalfDays / (2 * totalDays))) : 0;

    /* 3. Statutory deductions */
    const dedByKey = {};
    (structure.deductions || []).forEach(function (c) { dedByKey[c.key] = c; });
    const pfComp = dedByKey.PF && dedByKey.PF.type === 'STATUTORY' ? dedByKey.PF : null;
    const esiComp = dedByKey.ESI && dedByKey.ESI.type === 'STATUTORY' ? dedByKey.ESI : null;
    const ptComp = dedByKey.PT && dedByKey.PT.type === 'STATUTORY' ? dedByKey.PT : null;

    let pfWagePaise = 0, pfEmployee = 0, pfEmployer = 0, eps = 0, epfEr = 0, pfEligible = false;
    if (pfComp && settings.pfEnabled !== false && !emp.pfExempt) {
      pfEligible = true;
      const ceiling = Math.max(0, Math.round(Number(config.pfWageCeilingPaise) || 0));
      pfWagePaise = (config.pfCapAtCeiling && ceiling > 0) ? Math.min(basic, ceiling) : basic;
      pfEmployee = U.percentOf(pfWagePaise, config.pfEmployeeRate);
      pfEmployer = U.percentOf(pfWagePaise, config.pfEmployerRate);
      eps = Math.min(pfEmployer, U.percentOf(pfWagePaise, config.epsRate));
      epfEr = pfEmployer - eps;
    }

    let esiWagePaise = 0, esiEmployee = 0, esiEmployer = 0, esiEligible = false;
    if (esiComp && settings.esiEnabled !== false && !emp.esiExempt) {
      const limit = Math.max(0, Math.round(Number(config.esiWageLimitPaise) || 0));
      if (grossPaise > 0 && grossPaise <= limit) {
        esiEligible = true; esiWagePaise = grossPaise;
        const rawEe = U.percentOf(esiWagePaise, config.esiEmployeeRate);
        const rawEr = U.percentOf(esiWagePaise, config.esiEmployerRate);
        esiEmployee = rawEe > 0 ? Math.ceil(rawEe / 100) * 100 : 0; // rounded up to next rupee (demo convention)
        esiEmployer = rawEr > 0 ? Math.ceil(rawEr / 100) * 100 : 0;
      }
    }

    let ptPaise = 0;
    if (ptComp && settings.ptEnabled !== false) {
      const threshold = Math.max(0, Math.round(Number(config.ptThresholdPaise) || 0));
      const amount = Math.max(0, Math.round(Number(config.ptAmountPaise) || 0));
      if (grossPaise > 0 && grossPaise >= threshold) ptPaise = amount;
    }

    /* 4. Structure-driven deductions */
    const deductions = [];
    (structure.deductions || []).forEach(function (c) {
      if (c.type === 'STATUTORY') {
        let amt = 0;
        if (c.key === 'PF') amt = pfEmployee;
        else if (c.key === 'ESI') amt = esiEmployee;
        else if (c.key === 'PT') amt = ptPaise;
        if (amt > 0) deductions.push({ key: c.key, name: c.name || c.key, paise: amt });
      } else if (c.type === 'AUTO_LOP') {
        if (lopAmount > 0) deductions.push({ key: 'LOP', name: c.name || 'LOP (Loss of Pay)', paise: lopAmount });
      } else {
        let amt = 0;
        if (c.type === 'FIXED') amt = Math.max(0, Math.round(Number(c.value) || 0));
        else if (c.type === 'PERCENT_GROSS') amt = U.percentOf(grossPaise, c.value);
        else if (c.type === 'PERCENT_BASIC') amt = U.percentOf(basic, c.value);
        if (amt > 0) deductions.push({ key: c.key, name: c.name || c.key, paise: amt });
      }
    });
    let totalDeductionsPaise = 0; deductions.forEach(function (d) { totalDeductionsPaise += d.paise; });
    const netPaise = grossPaise - totalDeductionsPaise;
    const ctcPaise = grossPaise + pfEmployer + esiEmployer;

    const attendance = {
      totalDays: totalDays, recordedDays: att.recordedDays || 0, present: att.present || 0, absent: att.absent || 0,
      halfDays: att.halfDays || 0, paidLeave: att.paidLeave || 0, unpaidLeave: att.unpaidLeave || 0,
      weeklyOff: att.weeklyOff || 0, holiday: att.holiday || 0, lopDays: att.lopDays || 0,
      lopHalfDays: att.lopHalfDays || 0, payableDays: att.payableDays == null ? totalDays : att.payableDays,
      lateCount: att.lateCount || 0, lateMinutes: att.lateMinutes || 0, overtimeMinutes: att.overtimeMinutes || 0,
      overtimeHours: att.overtimeHours || 0
    };
    const result = {
      earnings: earnings, deductions: deductions, grossPaise: grossPaise, totalDeductionsPaise: totalDeductionsPaise,
      netPaise: netPaise, pfEmployeePaise: pfEmployee, pfEmployerPaise: pfEmployer, epsPaise: eps, epfEmployerPaise: epfEr,
      esiEmployeePaise: esiEmployee, esiEmployerPaise: esiEmployer, ptPaise: ptPaise, lopPaise: lopAmount,
      pfWagePaise: pfWagePaise, esiWagePaise: esiWagePaise, pfEligible: pfEligible, esiEligible: esiEligible,
      ctcPaise: ctcPaise, basicPaise: basic, attendance: attendance, netInWords: U.amountInWords(netPaise),
      overtimePayPaise: (earnRows.filter(function (r) { return r.type === 'AUTO_OT'; })[0] || { paise: 0 }).paise
    };
    return result;
  }

  function structuresFor(state, companyId) {
    return (state.salaryStructures || []).filter(function (s) { return s.companyId === companyId; });
  }
  function defaultStructure(state, companyId) {
    const list = structuresFor(state, companyId);
    return list.filter(function (s) { return s.isDefault; })[0] || list[0] || null;
  }
  function structureForEmployee(state, company, emp) {
    const list = structuresFor(state, company.id);
    if (emp && emp.structureId) {
      const found = list.filter(function (s) { return s.id === emp.structureId; })[0];
      if (found) return found;
    }
    return list.filter(function (s) { return s.isDefault; })[0] || list[0] || null;
  }

  function previewPayroll(state, company, month) {
    const config = statutoryForMonth(state, month);
    const attRecords = (state.attendance || []).filter(function (a) { return a.companyId === company.id; });
    const rows = [];
    (state.employees || []).filter(function (e) { return e.companyId === company.id && activeEmployee(e); })
      .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); })
      .forEach(function (emp) {
        const structure = structureForEmployee(state, company, emp);
        if (!structure) return;
        const empAtt = attRecords.filter(function (a) { return a.employeeId === emp.id; });
        const summary = attendanceSummary(empAtt, month);
        const result = computeSalary({ employee: emp, structure: structure, attendance: summary, company: company, config: config, month: month });
        rows.push({ employee: emp, structure: structure, attendance: summary, result: result, config: config, month: month });
      });
    return rows;
  }

  function runForMonth(state, companyId, month) {
    return (state.payrollRuns || []).filter(function (r) { return r.companyId === companyId && r.month === month; })
      .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })[0] || null;
  }
  function recordsForRun(state, runId) {
    return (state.payrollRecords || []).filter(function (r) { return r.runId === runId; })
      .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
  }
  function totalsForRecords(records) {
    const t = { grossPaise: 0, deductionsPaise: 0, netPaise: 0, employerPfPaise: 0, employerEsiPaise: 0, ctcPaise: 0, count: 0 };
    (records || []).forEach(function (r) {
      t.grossPaise += r.grossPaise || 0; t.deductionsPaise += r.totalDeductionsPaise || 0; t.netPaise += r.netPaise || 0;
      t.employerPfPaise += r.pfEmployerPaise || 0; t.employerEsiPaise += r.esiEmployerPaise || 0; t.ctcPaise += r.ctcPaise || 0; t.count++;
    });
    return t;
  }

  global.E = {
    STATUS: STATUS, EMPLOYMENT_TYPES: EMPLOYMENT_TYPES, EMPLOYEE_STATUSES: EMPLOYEE_STATUSES,
    PAYABLE_STATUSES: PAYABLE_STATUSES, LEAVE_TYPES: LEAVE_TYPES, WEEKDAYS: WEEKDAYS,
    activeEmployee: activeEmployee, defaultConfig: defaultConfig, statutoryForMonth: statutoryForMonth,
    attendanceSummary: attendanceSummary, computeSalary: computeSalary, structuresFor: structuresFor,
    defaultStructure: defaultStructure, structureForEmployee: structureForEmployee, previewPayroll: previewPayroll,
    runForMonth: runForMonth, recordsForRun: recordsForRun, totalsForRecords: totalsForRecords
  };
})(window);
