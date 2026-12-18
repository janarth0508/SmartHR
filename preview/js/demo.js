/* NexaHR Preview — explicit demo dataset generator.
   Demo companies/employees/records are ALWAYS tagged isDemo=true and only loaded on explicit user action.
   Demo tenants are separate companies (CMP-D100x) and never share rows with real workspaces. */
(function (global) {
  'use strict';
  const U = global.U;

  function build(state) {
    const now = new Date();
    const today = U.todayISO();
    const curMonth = U.monthKey(today);
    const prevMonth = U.addMonths(curMonth, -1);
    const prev2Month = U.addMonths(curMonth, -2);
    const ago = function (days) { return new Date(now.getTime() - days * 86400000).toISOString(); };
    const companyDefs = [
      {
        id: 'CMP-D1001', name: 'Aurora Tech Solutions Pvt Ltd', industry: 'Information Technology', email: 'hello@auroratech.demo',
        phone: '+91 80 4123 8800', address: '4th Floor, Prestige Tech Park, Marathahalli', state: 'Karnataka', country: 'India',
        gstin: '29AABCA1234F1Z5', pan: 'AABCA1234F', adminName: 'Ananya Rao', adminEmail: 'admin@auroratech.demo',
        employeeLimit: 100, planId: 'PLAN-PROFESSIONAL', status: 'ACTIVE', createdDaysAgo: 150, trialEndsAt: null
      },
      {
        id: 'CMP-D1002', name: 'Meridian Manufacturing Ltd', industry: 'Manufacturing', email: 'contact@meridianmfg.demo',
        phone: '+91 20 6712 4400', address: 'Plot 18, MIDC Industrial Estate, Chakan', state: 'Maharashtra', country: 'India',
        gstin: '27AABCM5678G1Z2', pan: 'AABCM5678G', adminName: 'Rohit Deshmukh', adminEmail: 'admin@meridianmfg.demo',
        employeeLimit: 25, planId: 'PLAN-STARTER', status: 'TRIAL', createdDaysAgo: 9, trialEndsAt: U.addDaysISO(today, 5)
      },
      {
        id: 'CMP-D1003', name: 'BluePeak Retail Ventures', industry: 'Retail & Consumer', email: 'support@bluepeakretail.demo',
        phone: '+91 40 4855 2100', address: '2nd Floor, Cyber Heights, HITEC City', state: 'Telangana', country: 'India',
        gstin: '36AABCB9012H1Z8', pan: 'AABCB9012H', adminName: 'Sneha Kulkarni', adminEmail: 'admin@bluepeakretail.demo',
        employeeLimit: 250, planId: 'PLAN-ENTERPRISE', status: 'SUSPENDED', createdDaysAgo: 75, trialEndsAt: null
      }
    ];
    const companies = companyDefs.map(function (d) {
      const settings = Store.defaultCompanySettings();
      settings.payslipSignatory = d.adminName;
      settings.payslipFooter = 'Demo payslip for preview only.';
      return {
        id: d.id, name: d.name, logo: '', industry: d.industry, email: d.email, phone: d.phone, address: d.address,
        state: d.state, country: d.country, gstin: d.gstin, pan: d.pan, adminName: d.adminName, adminEmail: d.adminEmail,
        employeeLimit: d.employeeLimit, planId: d.planId, status: d.status, isDemo: true, createdAt: ago(d.createdDaysAgo),
        trialEndsAt: d.trialEndsAt, suspendedAt: d.status === 'SUSPENDED' ? ago(5) : null, settings: settings
      };
    });

    const deptDefs = [
      ['DEP-D101', 'CMP-D1001', 'Engineering', 'ENG', 'Product engineering, platform and quality assurance.'],
      ['DEP-D102', 'CMP-D1001', 'Human Resources', 'HR', 'People operations, hiring and employee experience.'],
      ['DEP-D103', 'CMP-D1001', 'Sales & Marketing', 'SALES', 'Revenue, partnerships and customer growth.'],
      ['DEP-D201', 'CMP-D1002', 'Production', 'PROD', 'Plant operations and machine shop.'],
      ['DEP-D202', 'CMP-D1002', 'Finance & Accounts', 'FIN', 'Accounting, payroll support and statutory compliance.'],
      ['DEP-D203', 'CMP-D1002', 'Quality Assurance', 'QA', 'Incoming inspection and quality systems.'],
      ['DEP-D301', 'CMP-D1003', 'Retail Operations', 'OPS', 'Store operations and regional retail execution.'],
      ['DEP-D302', 'CMP-D1003', 'Merchandising', 'MERCH', 'Category planning, buying and visual merchandising.'],
      ['DEP-D303', 'CMP-D1003', 'Customer Support', 'CS', 'Customer care, returns and escalations.']
    ];
    const departments = deptDefs.map(function (d) {
      return { id: d[0], companyId: d[1], name: d[2], code: d[3], description: d[4], headEmployeeId: null, isDemo: true, createdAt: ago(140) };
    });

    /* Salary structures: one standard per company + a sales incentive plan at Aurora */
    const structures = [];
    companyDefs.forEach(function (c, i) {
      const s = Store.makeStandardStructure(c.id, true);
      s.id = 'STR-D-' + (i + 1); s.isDemo = true; s.createdAt = ago(c.createdDaysAgo);
      structures.push(s);
    });
    const sales = U.deepClone(structures[0]);
    sales.id = 'STR-D-04'; sales.name = 'Sales Incentive Plan'; sales.code = 'SALES'; sales.isDefault = false;
    sales.description = 'Standard structure with a fixed monthly sales incentive of Rs.3,000. Demo only.';
    sales.earnings.forEach(function (e) { if (e.key === 'INCENTIVES') e.value = 300000; });
    sales.createdAt = ago(100);
    structures.push(sales);

    const demoDocText = 'NexaHR demo document\n\nThis is a sample employee document stored only in the browser preview. No real personal data is included.\n';
    function demoDoc(name) {
      const data = 'data:text/plain;base64,' + btoa(demoDocText);
      return [{ id: U.uid('DOC'), name: name, type: 'text/plain', size: demoDocText.length, dataUrl: data, addedAt: ago(30) }];
    }

    const empDefs = [
      /* Aurora Tech (5) */
      ['EMP-D-001', 'CMP-D1001', 'EMP-001', 'Arjun Mehta', 'Male', '1990-04-12', '+91 98450 11223', 'arjun.mehta@auroratech.demo', 'Flat 302, Palm Meadows, Whitefield, Bengaluru', 'DEP-D101', 'Senior Software Engineer', 420, 'Full-time', 'ACTIVE', 6200000, 'STR-D-1', 'HDFC Bank', '50100234567891', 'HDFC0001234', '101234567890', '', 'ABCPM1234K'],
      ['EMP-D-002', 'CMP-D1001', 'EMP-002', 'Priya Sharma', 'Female', '1992-09-23', '+91 98450 11224', 'priya.sharma@auroratech.demo', '12B, Indiranagar 2nd Stage, Bengaluru', 'DEP-D102', 'HR Business Partner', 310, 'Full-time', 'ACTIVE', 4200000, 'STR-D-1', 'ICICI Bank', '00270501234567', 'ICIC0000027', '101234567891', '', 'ABCPM2345L'],
      ['EMP-D-003', 'CMP-D1001', 'EMP-003', 'Karthik Iyer', 'Male', '1988-01-17', '+91 98450 11225', 'karthik.iyer@auroratech.demo', '88, Koramangala 4th Block, Bengaluru', 'DEP-D103', 'Sales Manager', 260, 'Full-time', 'ACTIVE', 4800000, 'STR-D-04', 'State Bank of India', '30481234567890', 'SBIN0004567', '101234567892', '', 'ABCPI3456M'],
      ['EMP-D-004', 'CMP-D1001', 'EMP-004', 'Neha Verma', 'Female', '1998-06-05', '+91 98450 11226', 'neha.verma@auroratech.demo', '204, Brigade Cosmopolis, Whitefield, Bengaluru', 'DEP-D101', 'QA Engineer', 70, 'Full-time', 'PROBATION', 3000000, 'STR-D-1', 'Axis Bank', '918020045612345', 'UTIB0001234', '101234567893', '', 'ABCPV4567N'],
      ['EMP-D-005', 'CMP-D1001', 'EMP-005', 'Rakesh Kumar', 'Male', '1994-11-30', '+91 98450 11227', 'rakesh.kumar@auroratech.demo', '17, Munnekollal Main Road, Bengaluru', 'DEP-D102', 'Office Executive', 200, 'Full-time', 'ACTIVE', 1200000, 'STR-D-1', 'Kotak Mahindra Bank', '7812345678', 'KKBK0008123', '101234567894', '3100123456', 'ABCPK5678P'],
      /* Meridian Manufacturing (5) */
      ['EMP-D-006', 'CMP-D1002', 'EMP-001', 'Vikram Patil', 'Male', '1986-07-19', '+91 98220 22331', 'vikram.patil@meridianmfg.demo', 'Sai Residency, Talegaon MIDC, Pune', 'DEP-D201', 'Production Supervisor', 520, 'Full-time', 'ACTIVE', 3400000, 'STR-D-2', 'Bank of Maharashtra', '60123456789012', 'MAHB0000456', '102345678901', '', 'ABCPP6789Q'],
      ['EMP-D-007', 'CMP-D1002', 'EMP-002', 'Meera Joshi', 'Female', '1989-03-08', '+91 98220 22332', 'meera.joshi@meridianmfg.demo', '14, Baner Road, Aundh, Pune', 'DEP-D202', 'Finance Manager', 600, 'Full-time', 'ACTIVE', 5200000, 'STR-D-2', 'HDFC Bank', '50100987654321', 'HDFC0000456', '102345678902', '', 'ABCPJ7890R'],
      ['EMP-D-008', 'CMP-D1002', 'EMP-003', 'Suresh Nair', 'Male', '1987-12-02', '+91 98220 22333', 'suresh.nair@meridianmfg.demo', 'Shivneri Apartments, Chakan, Pune', 'DEP-D203', 'Quality Inspector', 340, 'Full-time', 'ACTIVE', 2600000, 'STR-D-2', 'State Bank of India', '30491234567891', 'SBIN0012345', '102345678903', '', 'ABCPN8901S'],
      ['EMP-D-009', 'CMP-D1002', 'EMP-004', 'Pooja Kulkarni', 'Female', '1995-05-27', '+91 98220 22334', 'pooja.kulkarni@meridianmfg.demo', '202, Wakad Heights, Pune', 'DEP-D202', 'Accounts Executive', 180, 'Full-time', 'ACTIVE', 2400000, 'STR-D-2', 'ICICI Bank', '00270509876543', 'ICIC0001234', '102345678904', '', 'ABCPK9012T'],
      ['EMP-D-010', 'CMP-D1002', 'EMP-005', 'Imran Shaikh', 'Male', '1993-08-14', '+91 98220 22335', 'imran.shaikh@meridianmfg.demo', 'Plot 7, Chakan Taluka, Pune', 'DEP-D201', 'Machine Operator', 150, 'Full-time', 'ACTIVE', 1250000, 'STR-D-2', 'Axis Bank', '918020056789012', 'UTIB0002345', '102345678905', '3100234567', 'ABCPS0123U'],
      /* BluePeak Retail (5) */
      ['EMP-D-011', 'CMP-D1003', 'EMP-001', 'Sneha Kulkarni', 'Female', '1988-02-21', '+91 98490 33441', 'sneha.kulkarni@bluepeakretail.demo', 'Flat 501, My Home Avatar, Gachibowli, Hyderabad', 'DEP-D301', 'Store Manager', 480, 'Full-time', 'ACTIVE', 4000000, 'STR-D-3', 'HDFC Bank', '50100654321098', 'HDFC0002345', '103456789012', '', 'ABCPK1234V'],
      ['EMP-D-012', 'CMP-D1003', 'EMP-002', 'Aditya Rao', 'Male', '1991-10-09', '+91 98490 33442', 'aditya.rao@bluepeakretail.demo', '302, Aparna Cyber Life, Nallagandla, Hyderabad', 'DEP-D302', 'Merchandising Lead', 390, 'Full-time', 'ACTIVE', 3700000, 'STR-D-3', 'ICICI Bank', '00270505432109', 'ICIC0002345', '103456789013', '', 'ABCPR2345W'],
      ['EMP-D-013', 'CMP-D1003', 'EMP-003', 'Lakshmi Menon', 'Female', '1996-07-16', '+91 98490 33443', 'lakshmi.menon@bluepeakretail.demo', 'Flat 104, Ramky Towers, Gachibowli, Hyderabad', 'DEP-D303', 'Customer Support Executive', 230, 'Full-time', 'ACTIVE', 2200000, 'STR-D-3', 'State Bank of India', '30501234567892', 'SBIN0003456', '103456789014', '', 'ABCPM3456X'],
      ['EMP-D-014', 'CMP-D1003', 'EMP-004', 'Rohan Shetty', 'Male', '1997-03-28', '+91 98490 33444', 'rohan.shetty@bluepeakretail.demo', '8-2-120, Road No. 2, Banjara Hills, Hyderabad', 'DEP-D301', 'Retail Sales Associate', 120, 'Full-time', 'ACTIVE', 1500000, 'STR-D-3', 'Axis Bank', '918020067890123', 'UTIB0003456', '103456789015', '', 'ABCPS4567Y'],
      ['EMP-D-015', 'CMP-D1003', 'EMP-005', 'Farah Khan', 'Female', '1999-01-11', '+91 98490 33445', 'farah.khan@bluepeakretail.demo', 'Flat 203, Sai Nagar, Kukatpally, Hyderabad', 'DEP-D303', 'Customer Support Executive', 190, 'Full-time', 'ON_LEAVE', 1200000, 'STR-D-3', 'Kotak Mahindra Bank', '7890123456', 'KKBK0002345', '103456789016', '3100345678', 'ABCPK5678Z']
    ];
    const bankBranches = [];
    const employees = empDefs.map(function (d, i) {
      const docs = demoDoc(i % 2 === 0 ? 'Offer-Letter.txt' : 'ID-Verification.txt');
      return {
        id: d[0], companyId: d[1], empCode: d[2], name: d[3], photo: '', gender: d[4], dob: d[5], phone: d[6], email: d[7],
        address: d[8], departmentId: d[9], designation: d[10], joiningDate: U.addDaysISO(today, -d[11]),
        employmentType: d[12], status: d[13], basicSalaryPaise: d[14], structureId: d[15],
        bank: { accountName: d[3], accountNumber: d[17], bankName: d[16], ifsc: d[18] },
        uan: d[19], esiNumber: d[20], pan: d[21], pfExempt: false, esiExempt: false,
        isDemo: true, archived: false, documents: docs, createdAt: ago(d[11])
      };
    });
    // Department heads (first employee in each department)
    departments.forEach(function (dep) {
      const head = employees.filter(function (e) { return e.departmentId === dep.id; })[0];
      if (head) dep.headEmployeeId = head.id;
    });

    /* Users (company admins + a few role examples) */
    const users = [];
    let userSeq = 1;
    function addUser(companyId, name, email, role, daysAgo) {
      users.push({ id: 'USR-D-' + String(userSeq++).padStart(3, '0'), platformLevel: false, companyId: companyId, name: name, email: email, role: role, status: 'ACTIVE', joinedAt: ago(daysAgo), isDemo: true });
    }
    addUser('CMP-D1001', 'Ananya Rao', 'admin@auroratech.demo', 'COMPANY_ADMIN', 150);
    addUser('CMP-D1001', 'Priya Sharma', 'priya.sharma@auroratech.demo', 'HR_ADMIN', 140);
    addUser('CMP-D1001', 'Deepak Nair', 'payroll@auroratech.demo', 'PAYROLL_ADMIN', 120);
    addUser('CMP-D1002', 'Rohit Deshmukh', 'admin@meridianmfg.demo', 'COMPANY_ADMIN', 9);
    addUser('CMP-D1002', 'Meera Joshi', 'accounts@meridianmfg.demo', 'ACCOUNTS', 8);
    addUser('CMP-D1003', 'Sneha Kulkarni', 'admin@bluepeakretail.demo', 'COMPANY_ADMIN', 75);
    addUser('CMP-D1003', 'Aditya Rao', 'manager@bluepeakretail.demo', 'MANAGER', 60);

    /* Attendance: previous month (full) + current month up to today */
    const attendance = [];
    let attSeq = 1;
    function recordIndex(companyId, employeeId, date) {
      for (let i = 0; i < attendance.length; i++) {
        if (attendance[i].companyId === companyId && attendance[i].employeeId === employeeId && attendance[i].date === date) return i;
      }
      return -1;
    }
    function upsertAtt(companyId, employeeId, date, status, late, ot, note) {
      const idx = recordIndex(companyId, employeeId, date);
      const rec = {
        id: idx >= 0 ? attendance[idx].id : 'ATT-D-' + String(attSeq++).padStart(6, '0'),
        companyId: companyId, employeeId: employeeId, date: date, status: status,
        lateMinutes: late || 0, overtimeMinutes: ot || 0, note: note || '', isDemo: true
      };
      if (idx >= 0) attendance[idx] = rec; else attendance.push(rec);
    }
    function isWeeklyOff(date, weeklyOff) {
      return U.weekdayName(date).toUpperCase() === String(weeklyOff || 'SUNDAY').toUpperCase();
    }
    companies.forEach(function (company) {
      const emps = employees.filter(function (e) { return e.companyId === company.id; });
      const dates = [];
      const prevDays = U.daysInMonth(prevMonth);
      for (let d = 1; d <= prevDays; d++) dates.push({ date: prevMonth + '-' + U.pad2(d), day: d, month: prevMonth, prev: true });
      const curDays = parseInt(today.slice(8, 10), 10);
      for (let d = 1; d <= curDays; d++) dates.push({ date: curMonth + '-' + U.pad2(d), day: d, month: curMonth, prev: false });
      emps.forEach(function (emp, idx) {
        dates.forEach(function (info) {
          const date = info.date;
          if (isWeeklyOff(date, company.settings.weeklyOff)) {
            upsertAtt(company.id, emp.id, date, 'WEEKLY_OFF', 0, 0, '');
            return;
          }
          let status = 'PRESENT'; let late = 0; let ot = 0; let note = '';
          const forcedDay = info.prev ? (10 + (idx % 3)) : (3 + (idx % 3));
          if (info.day === forcedDay) {
            if (idx % 3 === 0) { status = 'PAID_LEAVE'; note = 'Approved paid leave'; }
            else if (idx % 3 === 1) status = 'ABSENT';
            else { status = 'UNPAID_LEAVE'; note = 'Unpaid leave'; }
          } else if ((info.day + idx * 5) % 23 === 0) {
            status = 'HALF_DAY'; late = 15; ot = 60;
          } else if ((info.day + idx * 7) % 31 === 0) {
            status = 'HOLIDAY'; note = 'Optional holiday';
          } else if ((info.day + idx * 3) % 19 === 0 && idx % 2 === 0) {
            status = 'PAID_LEAVE'; note = 'Casual leave';
          }
          if (status === 'PRESENT' || status === 'HALF_DAY') {
            if ((info.day + idx) % 6 === 0) late = 10 + (idx % 3) * 5;
            if ((info.day + idx) % 4 === 0) ot = 45 + (idx % 4) * 15;
          }
          upsertAtt(company.id, emp.id, date, status, late, ot, note);
        });
      });
    });

    /* Leave applications — approved leave is reflected in attendance so payroll stays consistent */
    const leaves = [];
    let leaveSeq = 1;
    function addLeave(companyId, employeeId, type, fromDate, toDate, reason, status, appliedDaysAgo, reviewNote) {
      const company = companies.filter(function (c) { return c.id === companyId; })[0];
      const admin = users.filter(function (u) { return u.companyId === companyId && u.role === 'COMPANY_ADMIN'; })[0];
      const days = U.daysBetween(fromDate, toDate);
      const leave = {
        id: 'LV-D-' + String(leaveSeq++).padStart(3, '0'), companyId: companyId, employeeId: employeeId, type: type,
        fromDate: fromDate, toDate: toDate, days: days, reason: reason, status: status, appliedAt: ago(appliedDaysAgo),
        reviewedBy: status === 'PENDING' ? null : (admin ? admin.name : 'Company Admin'),
        reviewedAt: status === 'PENDING' ? null : ago(Math.max(0, appliedDaysAgo - 1)), reviewNote: reviewNote || '', isDemo: true
      };
      leaves.push(leave);
      if (status === 'APPROVED') {
        const attStatus = type === 'UNPAID' ? 'UNPAID_LEAVE' : 'PAID_LEAVE';
        U.eachDate(fromDate, toDate).forEach(function (date) {
          if (isWeeklyOff(date, company.settings.weeklyOff)) return;
          upsertAtt(companyId, employeeId, date, attStatus, 0, 0, 'Leave approved: ' + type);
        });
      }
      return leave;
    }
    addLeave('CMP-D1001', 'EMP-D-001', 'CASUAL', U.addDaysISO(today, 4), U.addDaysISO(today, 5), 'Family function out of town', 'PENDING', 1);
    addLeave('CMP-D1001', 'EMP-D-004', 'SICK', prevMonth + '-18', prevMonth + '-19', 'Viral fever - doctor advised rest', 'APPROVED', 22, 'Get well soon');
    addLeave('CMP-D1002', 'EMP-D-008', 'EARNED', prevMonth + '-22', prevMonth + '-23', 'Annual family vacation', 'APPROVED', 30, 'Approved');
    addLeave('CMP-D1002', 'EMP-D-010', 'UNPAID', prevMonth + '-24', prevMonth + '-25', 'Personal work at native place', 'APPROVED', 28, 'Approved as unpaid leave');
    addLeave('CMP-D1003', 'EMP-D-013', 'CASUAL', prevMonth + '-14', prevMonth + '-14', 'Apartment maintenance visit', 'REJECTED', 26, 'Peak season - please reschedule');
    addLeave('CMP-D1003', 'EMP-D-015', 'SICK', prevMonth + '-26', prevMonth + '-27', 'Migraine - advised rest', 'APPROVED', 24, 'Approved');

    /* Payroll runs + records for previous months (computed with the same engine) */
    const payrollRuns = []; const payrollRecords = [];
    let runSeq = 1; let paySeq = 1;
    function deptName(companyId, deptId) {
      const d = departments.filter(function (x) { return x.companyId === companyId && x.id === deptId; })[0];
      return d ? d.name : '';
    }
    function buildRun(company, month, status, createdDaysAgo, lockedDaysAgo, includeAll) {
      const runId = 'RUN-D-' + String(runSeq++).padStart(3, '0');
      const config = E.statutoryForMonth(state, month);
      const recs = [];
      const emps = employees.filter(function (e) { return e.companyId === company.id; })
        .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
      emps.forEach(function (emp) {
        const structure = structures.filter(function (s) { return s.id === emp.structureId; })[0] ||
          structures.filter(function (s) { return s.companyId === company.id && s.isDefault; })[0];
        const empAtt = attendance.filter(function (a) { return a.employeeId === emp.id; });
        const summary = E.attendanceSummary(empAtt, month);
        if (!includeAll && (emp.status === 'RESIGNED' || emp.status === 'TERMINATED')) return;
        const r = E.computeSalary({ employee: emp, structure: structure, attendance: summary, company: company, config: config, month: month });
        const rec = {
          id: 'PAY-D-' + String(paySeq++).padStart(4, '0'), runId: runId, companyId: company.id, month: month,
          employeeId: emp.id, empCode: emp.empCode, employeeName: emp.name, departmentId: emp.departmentId,
          departmentName: deptName(company.id, emp.departmentId), designation: emp.designation,
          structureId: structure.id, structureName: structure.name, joiningDate: emp.joiningDate,
          employmentType: emp.employmentType, uan: emp.uan, esiNumber: emp.esiNumber, bank: U.deepClone(emp.bank || {}),
          attendance: r.attendance, earnings: r.earnings, deductions: r.deductions,
          grossPaise: r.grossPaise, totalDeductionsPaise: r.totalDeductionsPaise, netPaise: r.netPaise,
          pfEmployeePaise: r.pfEmployeePaise, pfEmployerPaise: r.pfEmployerPaise, epsPaise: r.epsPaise, epfEmployerPaise: r.epfEmployerPaise,
          esiEmployeePaise: r.esiEmployeePaise, esiEmployerPaise: r.esiEmployerPaise, ptPaise: r.ptPaise, lopPaise: r.lopPaise,
          pfWagePaise: r.pfWagePaise, esiWagePaise: r.esiWagePaise, ctcPaise: r.ctcPaise, basicPaise: r.basicPaise,
          netInWords: r.netInWords, computedAt: ago(createdDaysAgo), isDemo: true
        };
        recs.push(rec); payrollRecords.push(rec);
      });
      const totals = E.totalsForRecords(recs);
      payrollRuns.push({
        id: runId, companyId: company.id, month: month, status: status, isDemo: true,
        createdAt: ago(createdDaysAgo), createdBy: 'Demo data', reviewedAt: status !== 'DRAFT' ? ago(createdDaysAgo - 1) : null,
        approvedAt: (status === 'APPROVED' || status === 'LOCKED') ? ago(createdDaysAgo - 1) : null,
        lockedAt: status === 'LOCKED' ? ago(lockedDaysAgo || createdDaysAgo - 2) : null,
        payslipGenerated: status === 'APPROVED' || status === 'LOCKED', employeeCount: recs.length,
        totals: { grossPaise: totals.grossPaise, deductionsPaise: totals.deductionsPaise, netPaise: totals.netPaise, employerPfPaise: totals.employerPfPaise, employerEsiPaise: totals.employerEsiPaise, ctcPaise: totals.ctcPaise },
        statutoryConfigId: config.id, statutoryEffectiveFrom: config.effectiveFrom,
        note: 'Demo payroll run generated for preview.'
      });
    }
    const aurora = companies[0], meridian = companies[1], bluepeak = companies[2];
    buildRun(aurora, prev2Month, 'LOCKED', 38, 36, true);
    buildRun(aurora, prevMonth, 'LOCKED', 12, 10, false);
    buildRun(meridian, prevMonth, 'LOCKED', 11, 9, false);
    buildRun(bluepeak, prevMonth, 'APPROVED', 10, null, false);

    /* Platform activities for the demo */
    const auditLogs = [];
    let audSeq = 1;
    function addAudit(daysAgo, actorName, actorRole, category, action, entity, entityId, companyId, details) {
      const co = companies.filter(function (c) { return c.id === companyId; })[0];
      auditLogs.push({
        id: 'AUD-D-' + String(audSeq++).padStart(3, '0'), ts: ago(daysAgo), actorName: actorName, actorRole: actorRole,
        category: category, action: action, entity: entity, entityId: entityId, companyId: companyId || null,
        companyName: co ? co.name : '', details: details, isDemo: true
      });
    }
    addAudit(5, 'Aarav Shah', 'SUPER_ADMIN', 'Company', 'Suspended company', 'Company', 'CMP-D1003', 'CMP-D1003', 'BluePeak Retail Ventures suspended pending subscription renewal discussion.');
    addAudit(9, 'Aarav Shah', 'SUPER_ADMIN', 'Company', 'Registered company', 'Company', 'CMP-D1002', 'CMP-D1002', 'Meridian Manufacturing Ltd registered on the Starter plan with a 14-day trial.');
    addAudit(10, 'System', 'SYSTEM', 'Payroll', 'Approved payroll', 'Payroll run', 'RUN-D-004', 'CMP-D1003', 'Payroll for ' + U.monthLabel(prevMonth) + ' approved (demo history).');
    addAudit(10, 'System', 'SYSTEM', 'Payroll', 'Locked payroll', 'Payroll run', 'RUN-D-003', 'CMP-D1002', 'Payroll for ' + U.monthLabel(prevMonth) + ' locked.');
    addAudit(12, 'System', 'SYSTEM', 'Payroll', 'Locked payroll', 'Payroll run', 'RUN-D-002', 'CMP-D1001', 'Payroll for ' + U.monthLabel(prevMonth) + ' locked.');
    addAudit(22, 'Ananya Rao', 'COMPANY_ADMIN', 'Leave', 'Approved leave', 'Leave request', 'LV-D-002', 'CMP-D1001', 'Approved 2 day(s) of SICK leave for Neha Verma.');
    addAudit(38, 'System', 'SYSTEM', 'Payroll', 'Locked payroll', 'Payroll run', 'RUN-D-001', 'CMP-D1001', 'Payroll for ' + U.monthLabel(prev2Month) + ' locked.');
    addAudit(70, 'Ananya Rao', 'COMPANY_ADMIN', 'Employee', 'Added employee', 'Employee', 'EMP-D-004', 'CMP-D1001', 'Added Neha Verma (EMP-004) to Engineering.');
    addAudit(150, 'Aarav Shah', 'SUPER_ADMIN', 'Company', 'Registered company', 'Company', 'CMP-D1001', 'CMP-D1001', 'Aurora Tech Solutions Pvt Ltd registered on the Professional plan.');

    /* Advanced modules — clearly tagged demo records so Remove Demo Data clears them. */
    const advanced = {
      shifts: [
        { id: 'SHIFT-D01', companyId: 'CMP-D1001', name: 'General Shift', code: 'GEN', start: '09:00', end: '18:00', hours: 8, flexible: false, status: 'ACTIVE', isDemo: true },
        { id: 'SHIFT-D02', companyId: 'CMP-D1001', name: 'Day Shift', code: 'DAY', start: '07:00', end: '16:00', hours: 8, flexible: false, status: 'ACTIVE', isDemo: true },
        { id: 'SHIFT-D03', companyId: 'CMP-D1001', name: 'Night Shift', code: 'NGT', start: '22:00', end: '07:00', hours: 8, flexible: true, status: 'ACTIVE', isDemo: true }
      ],
      allocations: [
        { id: 'ALLOC-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-001', shiftId: 'SHIFT-D01', fromDate: today, rotation: 'None', status: 'ACTIVE', isDemo: true },
        { id: 'ALLOC-D02', companyId: 'CMP-D1001', employeeId: 'EMP-D-004', shiftId: 'SHIFT-D03', fromDate: today, rotation: 'Weekly', status: 'ACTIVE', isDemo: true }
      ],
      shiftRequests: [
        { id: 'SREQ-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-004', fromShift: 'NGT', toShift: 'DAY', date: U.addDaysISO(today, 3), reason: 'Family commitment', status: 'PENDING', isDemo: true }
      ],
      expenses: [
        { id: 'EXP-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-003', category: 'Travel', amount: 245000, date: U.addDaysISO(today, -4), bill: 'Demo cab invoice', status: 'ACCOUNTS_APPROVED', isDemo: true },
        { id: 'EXP-D02', companyId: 'CMP-D1001', employeeId: 'EMP-D-002', category: 'Food', amount: 84000, date: U.addDaysISO(today, -2), bill: 'Demo client meeting', status: 'MANAGER_APPROVED', isDemo: true }
      ],
      onboarding: [
        { id: 'ONB-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-004', name: 'Neha Verma', joiningDate: U.addDaysISO(today, -70), stage: 'PROBATION', documents: 'ID, address, qualification', checklist: 'IT asset, email, payroll', status: 'IN_PROGRESS', isDemo: true }
      ],
      performance: [
        { id: 'PERF-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-001', period: U.monthKey(new Date()), kpi: 'Delivery quality', rating: 4.5, feedback: 'Consistent high-quality delivery', outcome: 'Increment recommended', status: 'COMPLETED', isDemo: true }
      ],
      compliance: [
        { id: 'COMP-D01', companyId: 'CMP-D1001', kind: 'PF', dueDate: U.addDaysISO(today, 5), authority: 'EPFO', note: 'Monthly ECR filing (demo deadline — verify official calendar)', status: 'PENDING', isDemo: true },
        { id: 'COMP-D02', companyId: 'CMP-D1001', kind: 'ESI', dueDate: U.addDaysISO(today, 8), authority: 'ESIC', note: 'Monthly contribution (demo deadline — verify official calendar)', status: 'PENDING', isDemo: true },
        { id: 'COMP-D03', companyId: 'CMP-D1001', kind: 'Professional Tax', dueDate: U.addDaysISO(today, 12), authority: 'State authority', note: 'State-wise deadline varies — verify', status: 'PENDING', isDemo: true }
      ],
      payments: [
        { id: 'PAYREG-D01', companyId: 'CMP-D1001', month: prevMonth, mode: 'NEFT', reference: 'DEMO-REF-001', amount: E.totalsForRecords(payrollRecords.filter(function (r) { return r.companyId === 'CMP-D1001'; })).netPaise, status: 'GENERATED', note: 'Bank file generated only — NOT marked paid', isDemo: true }
      ],
      accounting: [
        { id: 'ACC-D01', companyId: 'CMP-D1001', month: prevMonth, exportType: 'Tally-compatible CSV', entries: 12, note: 'Salary, PF payable, ESI payable and expense entries', status: 'EXPORTED', isDemo: true }
      ],
      notifications: [
        { id: 'NOT-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-004', type: 'Leave approval', message: 'Your SICK leave request was approved.', read: false, isDemo: true },
        { id: 'NOT-D02', companyId: 'CMP-D1001', employeeId: 'EMP-D-001', type: 'Payslip available', message: 'Payslip for ' + U.monthLabel(prevMonth) + ' is available.', read: false, isDemo: true }
      ],
      profileRequests: [
        { id: 'PREQ-D01', companyId: 'CMP-D1001', employeeId: 'EMP-D-002', field: 'Phone', oldValue: '98450 11224', newValue: '98450 11229', status: 'PENDING', isDemo: true }
      ]
    };

    return {
      companies: companies, departments: departments, employees: employees, users: users, salaryStructures: structures,
      attendance: attendance, leaves: leaves, payrollRuns: payrollRuns, payrollRecords: payrollRecords, auditLogs: auditLogs,
      advanced: advanced
    };
  }

  function apply(state) {
    const data = build(state);
    state.companies = (state.companies || []).concat(data.companies);
    state.departments = (state.departments || []).concat(data.departments);
    state.employees = (state.employees || []).concat(data.employees);
    state.users = (state.users || []).concat(data.users);
    state.salaryStructures = (state.salaryStructures || []).concat(data.salaryStructures);
    state.attendance = (state.attendance || []).concat(data.attendance);
    state.leaves = (state.leaves || []).concat(data.leaves);
    state.payrollRuns = (state.payrollRuns || []).concat(data.payrollRuns);
    state.payrollRecords = (state.payrollRecords || []).concat(data.payrollRecords);
    state.auditLogs = (state.auditLogs || []).concat(data.auditLogs);
    state.advanced = state.advanced || {};
    Object.keys(data.advanced).forEach(function (k) {
      state.advanced[k] = (state.advanced[k] || []).concat(data.advanced[k]);
    });
    return data;
  }

  function isLoaded(state) {
    return (state.companies || []).some(function (c) { return c.isDemo; });
  }

  global.Demo = { build: build, apply: apply, isLoaded: isLoaded };
})(window);
