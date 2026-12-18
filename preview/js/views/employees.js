/* NexaHR Preview — Employee management: list, add/edit, profile page, photo, documents, archive/restore */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  const DOC_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  const DOC_MAX = 300 * 1024;

  function deptName(companyId, id) {
    const d = (App.state.departments || []).filter(function (x) { return x.companyId === companyId && x.id === id; })[0];
    return d ? d.name : '—';
  }
  function structureName(emp) {
    const s = E.structureForEmployee(App.state, { id: emp.companyId }, emp); return s ? s.name : '—';
  }
  function docsListHtml(docs, allowRemove, forProfile) {
    if (!docs || !docs.length) return '<div class="muted small">' + (forProfile ? 'No documents uploaded for this employee yet.' : 'No documents added. Upload offer letters, ID proofs or contracts (PDF, PNG, JPG, TXT or DOCX up to 300 KB each).') + '</div>';
    return '<div class="doc-list">' + docs.map(function (d) {
      const dl = d.dataUrl ? '<a class="icon-btn" href="' + attr(d.dataUrl) + '" download="' + attr(d.name || 'document') + '" title="Download ' + attr(d.name) + '" aria-label="Download ' + attr(d.name) + '">' + Icon('download', 15) + '</a>' : '<span class="icon-btn" title="No file data stored">' + Icon('file', 15) + '</span>';
      return '<div class="doc-row"><span class="doc-ico">' + Icon('file', 16) + '</span><div class="doc-meta"><b>' + esc(d.name || 'Document') + '</b><span>' + esc(d.type || 'file') + ' · ' + esc(U.fileSizeLabel(d.size || 0)) + '</span></div>' +
        (allowRemove ? '<button type="button" class="icon-btn" title="Remove document" aria-label="Remove ' + attr(d.name) + '" data-action="emp-doc-remove" data-id="' + attr(d.id) + '">' + Icon('x', 15) + '</button>' : '') + dl + '</div>';
    }).join('') + '</div>';
  }
  function renderDocsInto(allowRemove) {
    const box = document.getElementById('emp-docs-list'); if (box) box.innerHTML = docsListHtml(App.ui.emp.formDocs, allowRemove !== false, false);
  }

  function openEmployeeModal(id) {
    const co = App.company(); if (!co) return;
    const s = App.state; const emp = id ? (s.employees || []).filter(function (e) { return e.id === id && e.companyId === co.id; })[0] : null;
    if (emp && emp.archived) { UI.toast('Restore this archived employee before editing.', 'error'); return; }
    const depts = (s.departments || []).filter(function (d) { return d.companyId === co.id; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!depts.length) { UI.toast('Add at least one department before adding employees.', 'error'); App.go('departments'); return; }
    const structs = E.structuresFor(s, co.id);
    const defStruct = E.defaultStructure(s, co.id);
    const v = emp || { name: '', photo: '', gender: 'Male', dob: '', phone: '', email: '', address: '', departmentId: depts[0].id, designation: '', joiningDate: U.todayISO(), employmentType: 'Full-time', status: 'ACTIVE', basicSalaryPaise: 0, structureId: defStruct ? defStruct.id : '', bank: {}, uan: '', esiNumber: '', pan: '', pfExempt: false, esiExempt: false, documents: [] };
    App.ui.emp.formDocs = U.deepClone(emp ? (emp.documents || []) : []);
    const b = v.bank || {};
    const deptOpts = depts.map(function (d) { return '<option value="' + attr(d.id) + '"' + (d.id === v.departmentId ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('');
    const structOpts = structs.map(function (st) { return '<option value="' + attr(st.id) + '"' + (st.id === v.structureId ? ' selected' : '') + '>' + esc(st.name) + (st.isDefault ? ' (Default)' : '') + '</option>'; }).join('');
    const photoInner = v.photo ? '<img src="' + attr(v.photo) + '" alt="Employee photo">' : esc(U.initials(v.name || 'New Employee'));
    const f = function (label, name, value, type, extra, span, required) {
      return '<div class="field' + (span ? ' span-2' : '') + '"><label for="ef-' + name + '">' + esc(label) + (required ? ' <em>*</em>' : '') + '</label><input class="input" id="ef-' + name + '" name="' + name + '" type="' + (type || 'text') + '" value="' + attr(value == null ? '' : value) + '" ' + (extra || '') + '></div>';
    };
    const body = '<form id="emp-form" data-form="employee-save" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(emp ? emp.id : '') + '">' +
      '<div class="form-section-title">' + Icon('user', 15) + 'Personal &amp; contact details</div>' +
      '<div class="emp-photo-row"><div class="photo-upload"><span class="emp-photo lg" id="emp-photo-preview">' + photoInner + '</span>' +
      '<div><input type="file" id="emp-photo-file" data-file="employee-photo" accept="image/png,image/jpeg,image/webp" class="visually-hidden"><input type="hidden" name="photo" id="emp-photo-data" value="' + attr(v.photo || '') + '">' +
      '<label for="emp-photo-file" class="btn btn-secondary btn-sm">' + Icon('upload', 15) + 'Upload photo</label><button type="button" class="btn btn-ghost btn-sm" data-action="emp-photo-remove">' + Icon('x', 14) + 'Remove</button>' +
      '<div class="field-hint">JPG, PNG or WebP. Resized locally. Monogram avatar is used when no photo is uploaded.</div></div></div></div>' +
      '<div class="form-grid">' +
      f('Employee Name', 'name', v.name, 'text', 'required maxlength="80" placeholder="Full name"', false, true) +
      '<div class="field"><label for="ef-gender">Gender <em>*</em></label><select class="select" id="ef-gender" name="gender">' + ['Male', 'Female', 'Other', 'Prefer not to say'].map(function (g) { return '<option value="' + g + '"' + (g === v.gender ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div>' +
      f('Date of Birth', 'dob', v.dob, 'date', 'required max="' + U.todayISO() + '"', false, true) +
      f('Phone', 'phone', v.phone, 'tel', 'required placeholder="+91 98450 11223"', false, true) +
      f('Email', 'email', v.email, 'email', 'required placeholder="name@company.com"', false, true) +
      f('Address', 'address', v.address, 'text', 'required placeholder="Street, area, city, state"', true, true) +
      '</div>' +
      '<div class="form-section-title">' + Icon('briefcase', 15) + 'Employment &amp; salary</div><div class="form-grid">' +
      '<div class="field"><label for="ef-departmentId">Department <em>*</em></label><select class="select" id="ef-departmentId" name="departmentId">' + deptOpts + '</select></div>' +
      f('Designation', 'designation', v.designation, 'text', 'required maxlength="80" placeholder="e.g. Software Engineer"', false, true) +
      f('Joining Date', 'joiningDate', v.joiningDate, 'date', 'required', false, true) +
      '<div class="field"><label for="ef-employmentType">Employment Type <em>*</em></label><select class="select" id="ef-employmentType" name="employmentType">' + E.EMPLOYMENT_TYPES.map(function (t) { return '<option value="' + attr(t) + '"' + (t === v.employmentType ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="ef-status">Employment Status <em>*</em></label><select class="select" id="ef-status" name="status">' + E.EMPLOYEE_STATUSES.map(function (t) { return '<option value="' + t + '"' + (t === v.status ? ' selected' : '') + '>' + esc(UI.empLabel[t] || t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="ef-structureId">Salary Structure <em>*</em></label><select class="select" id="ef-structureId" name="structureId">' + structOpts + '</select><div class="field-hint">Customize components under Salary Structures.</div></div>' +
      f('Basic Salary (₹ / month)', 'basicSalary', U.paiseToPlain(v.basicSalaryPaise || 0), 'number', 'required min="1" step="0.01" placeholder="e.g. 45000"', false, true) +
      '<div class="field"><label>Employee ID</label><div class="static-pill">' + Icon('key', 15) + (emp ? '<span class="mono">' + esc(emp.empCode) + '</span>' : 'Generated automatically on save') + '</div></div>' +
      '</div>' +
      '<div class="form-section-title">' + Icon('bank', 15) + 'Bank details &amp; statutory</div><div class="form-grid">' +
      f('Bank Name', 'bankName', b.bankName || '', 'text', 'placeholder="e.g. HDFC Bank"') +
      f('Account Holder Name', 'accountName', b.accountName || '', 'text', 'placeholder="As per bank records"') +
      f('Account Number', 'accountNumber', b.accountNumber || '', 'text', 'placeholder="Bank account number" inputmode="numeric"') +
      f('IFSC Code', 'ifsc', b.ifsc || '', 'text', 'placeholder="HDFC0001234" maxlength="11" style="text-transform:uppercase"') +
      f('UAN', 'uan', v.uan || '', 'text', 'placeholder="12-digit Universal Account Number" maxlength="12" inputmode="numeric"') +
      f('ESI Number', 'esiNumber', v.esiNumber || '', 'text', 'placeholder="ESI insurance number" maxlength="20"') +
      f('PAN', 'pan', v.pan || '', 'text', 'placeholder="ABCDE1234F" maxlength="10" style="text-transform:uppercase"') +
      '<div class="field"><label>Statutory Exemptions</label><div class="check-row"><label class="check"><input type="checkbox" name="pfExempt" ' + (v.pfExempt ? 'checked' : '') + '> PF exempt</label><label class="check"><input type="checkbox" name="esiExempt" ' + (v.esiExempt ? 'checked' : '') + '> ESI exempt</label></div><div class="field-hint">Exemptions are demo flags; verify eligibility documents before production use.</div></div>' +
      '</div>' +
      '<div class="form-section-title">' + Icon('folder', 15) + 'Documents</div>' +
      '<input type="file" id="emp-doc-file" data-file="employee-doc" accept=".pdf,.png,.jpg,.jpeg,.txt,.docx" multiple class="visually-hidden">' +
      '<div class="doc-toolbar"><label for="emp-doc-file" class="btn btn-secondary btn-sm">' + Icon('upload', 15) + 'Add documents</label><span class="muted small">PDF, PNG, JPG, TXT or DOCX · max 300 KB each</span></div>' +
      '<div id="emp-docs-list">' + docsListHtml(App.ui.emp.formDocs, true, false) + '</div>' +
      '</form>';
    UI.openModal({
      title: emp ? 'Edit Employee' : 'Add Employee', subtitle: emp ? emp.name + ' · ' + emp.empCode : 'Create an employee record in ' + co.name, size: 'xl', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="emp-form" class="btn btn-primary">' + Icon('save', 16) + (emp ? 'Save Employee' : 'Save Employee') + '</button>'
    });
  }

  function empPayslipHistory(emp) {
    const s = App.state;
    const runs = {}; (s.payrollRuns || []).forEach(function (r) { runs[r.id] = r; });
    return (s.payrollRecords || []).filter(function (r) { return r.employeeId === emp.id && runs[r.runId] && (runs[r.runId].status === 'APPROVED' || runs[r.runId].status === 'LOCKED'); })
      .sort(function (a, b) { return String(b.month).localeCompare(String(a.month)); });
  }

  function renderProfile(emp) {
    const s = App.state, co = App.company();
    const canManage = App.can('manageEmployees') && !App.companySuspended();
    const att = E.attendanceSummary((s.attendance || []).filter(function (a) { return a.employeeId === emp.id; }), U.monthKey(new Date()));
    const struct = E.structureForEmployee(s, co, emp);
    const pays = empPayslipHistory(emp);
    const docs = emp.documents || [];
    const statusBadge = emp.archived ? UI.badge('Archived', 'slate') : UI.empBadge(emp.status);
    const photo = emp.photo ? '<span class="emp-photo xl"><img src="' + attr(emp.photo) + '" alt="' + attr(emp.name) + '"></span>' : '<span class="emp-photo xl" style="background:' + U.colorFor(emp.id) + '">' + esc(U.initials(emp.name)) + '</span>';
    let h = '<div class="page"><div class="page-head"><div class="profile-back-wrap"><button type="button" class="btn btn-ghost btn-sm" data-action="emp-back">' + Icon('arrowLeft', 15) + 'Back to Employees</button>' +
      '<h2>' + esc(emp.name) + '</h2><p>' + esc(emp.designation || '—') + ' · ' + esc(deptName(emp.companyId, emp.departmentId)) + ' · <span class="mono">' + esc(emp.empCode) + '</span></p></div>' +
      '<div class="page-actions">' +
      (!emp.archived && canManage ? '<button type="button" class="btn btn-secondary" data-action="emp-edit" data-id="' + attr(emp.id) + '">' + Icon('edit', 16) + 'Edit Employee</button>' : '') +
      (canManage && !emp.archived ? '<button type="button" class="btn btn-danger-soft" data-action="emp-archive" data-id="' + attr(emp.id) + '">' + Icon('archive', 16) + 'Archive</button>' : '') +
      (canManage && emp.archived ? '<button type="button" class="btn btn-primary" data-action="emp-restore" data-id="' + attr(emp.id) + '">' + Icon('undo', 16) + 'Restore Employee</button>' : '') +
      '</div></div>';
    if (emp.archived) h += '<div style="margin-bottom:16px">' + UI.banner('warn', 'archive', '<b>Archived employee.</b> This record is excluded from active lists and future payroll runs. Historical payroll, payslips and documents are retained and the employee can be restored' + (canManage ? '.' : ' by an authorized HR/Company Admin.') ) + '</div>';
    h += '<div class="emp-hero card"><div class="emp-hero-left">' + photo + '<div><div class="profile-title"><h3>' + esc(emp.name) + '</h3>' + UI.demoBadge(emp.isDemo) + statusBadge + '</div>' +
      '<p class="emp-role">' + esc(emp.designation || '—') + ' · ' + esc(deptName(emp.companyId, emp.departmentId)) + '</p>' +
      '<div class="chip-row"><span class="chip">' + Icon('key', 13) + esc(emp.empCode) + '</span><span class="chip">' + Icon('briefcase', 13) + esc(emp.employmentType || '—') + '</span><span class="chip">' + Icon('calendar', 13) + 'Joined ' + esc(U.dateLabel(emp.joiningDate)) + '</span><span class="chip">' + Icon('building', 13) + esc(co.name) + '</span></div></div></div>' +
      '<div class="emp-hero-stats"><div><span>Basic Salary</span><b>' + esc(U.formatPaise(emp.basicSalaryPaise)) + '</b></div><div><span>Salary Structure</span><b>' + esc(struct ? struct.name : '—') + '</b></div><div><span>Employee ID</span><b class="mono">' + esc(emp.empCode) + '</b></div></div></div>';

    h += '<div class="profile-cols"><div class="stack-lg">' +
      '<div class="panel"><h4>' + Icon('user', 15) + 'Personal &amp; Contact</h4><div class="kv-grid">' +
      kv('Gender', esc(emp.gender || '—')) + kv('Date of Birth', esc(U.dateLabel(emp.dob))) +
      kv('Phone', esc(emp.phone || '—')) + kv('Email', esc(emp.email || '—')) +
      kv('Address', esc(emp.address || '—'), true) + kv('PAN', '<span class="mono">' + esc(emp.pan || 'Not provided') + '</span>') + '</div></div>' +
      '<div class="panel"><h4>' + Icon('briefcase', 15) + 'Employment &amp; Bank</h4><div class="kv-grid">' +
      kv('Department', esc(deptName(emp.companyId, emp.departmentId))) + kv('Designation', esc(emp.designation || '—')) +
      kv('Joining Date', esc(U.dateLabel(emp.joiningDate))) + kv('Employment Type', esc(emp.employmentType || '—')) +
      kv('Bank Name', esc(emp.bank && emp.bank.bankName || '—')) + kv('Account Holder', esc(emp.bank && emp.bank.accountName || '—')) +
      kv('Account Number', '<span class="mono">' + esc(emp.bank && emp.bank.accountNumber || '—') + '</span>') + kv('IFSC Code', '<span class="mono">' + esc(emp.bank && emp.bank.ifsc || '—') + '</span>') + '</div></div>' +
      '<div class="panel"><h4>' + Icon('shield', 15) + 'Statutory Details</h4><div class="kv-grid">' +
      kv('UAN', '<span class="mono">' + esc(emp.uan || 'Not provided') + '</span>') + kv('ESI Number', '<span class="mono">' + esc(emp.esiNumber || 'Not provided') + '</span>') +
      kv('PF Exemption', emp.pfExempt ? UI.badge('Exempt (demo flag)', 'amber') : UI.badge('Not exempt', 'green')) + kv('ESI Exemption', emp.esiExempt ? UI.badge('Exempt (demo flag)', 'amber') : UI.badge('Not exempt', 'green')) + '</div></div>' +
      '<div class="panel"><h4>' + Icon('folder', 15) + 'Documents <span class="count-pill">' + docs.length + '</span></h4>' +
      (docs.length ? docsListHtml(docs, false, true) : '<div class="muted small">No documents uploaded. Edit the employee record to attach offer letters, ID proofs or contracts.</div>') + '</div>' +
      '</div><div class="stack-lg">' +
      '<div class="panel"><h4>' + Icon('attendance', 15) + 'Attendance — ' + esc(U.monthLabel(U.monthKey(new Date()))) + '</h4>' +
      '<div class="stat-mini-grid"><div><b>' + (att.present + att.paidLeave + att.halfDays * 0.5) + '</b><span>Present / Paid</span></div><div><b>' + att.absent + '</b><span>Absent</span></div><div><b>' + att.lopDays + '</b><span>LOP Days</span></div><div><b>' + att.payableDays + ' / ' + att.totalDays + '</b><span>Payable Days</span></div></div>' +
      '<div class="sub" style="margin-top:10px">Recorded days: ' + att.recordedDays + ' · Paid leave: ' + att.paidLeave + ' · Half days: ' + att.halfDays + ' · Late: ' + att.lateCount + ' · OT: ' + att.overtimeHours + ' hrs</div></div>' +
      '<div class="panel"><h4>' + Icon('payslip', 15) + 'Payslip History</h4>' +
      (pays.length ? '<div class="payslip-row">' + pays.map(function (r) {
        return '<div class="payslip-item"><div class="payslip-item-main"><b>' + esc(U.monthLabel(r.month)) + '</b><span>Net ' + esc(U.formatPaise(r.netPaise)) + ' · Gross ' + esc(U.formatPaise(r.grossPaise)) + '</span></div>' +
          '<button type="button" class="icon-btn" title="Download payslip PDF" aria-label="Download payslip ' + attr(U.monthLabel(r.month)) + '" data-action="emp-payslip" data-id="' + attr(r.id) + '">' + Icon('download', 16) + '</button></div>';
      }).join('') + '</div>' : '<div class="muted small">No approved or locked payroll runs include this employee yet. Payslips appear here once payroll is approved.</div>') + '</div>' +
      '<div class="panel"><h4>' + Icon('wallet', 15) + 'Salary Structure Snapshot</h4>' +
      (struct ? '<div class="muted small" style="margin-bottom:8px">' + esc(struct.name) + ' (' + esc(struct.code) + ')</div><div class="struct-chips">' +
        struct.earnings.slice(0, 6).map(function (c) { return '<span class="chip">' + esc(c.name.replace(/ \(.*\)/, '')) + '</span>'; }).join('') + '</div>' : '<div class="muted small">No salary structure configured.</div>') + '</div>' +
      '</div></div></div>';
    return h;
  }
  function kv(label, value, full) { return '<div class="kv' + (full ? ' span-2' : '') + '"><span>' + esc(label) + '</span><b>' + value + '</b></div>'; }

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('Employees', 'Select or register a company workspace to manage employees.');
    const emp = App.ui.emp;
    if (emp.profileId) {
      const p = (s.employees || []).filter(function (e) { return e.id === emp.profileId && e.companyId === co.id; })[0];
      if (p) return renderProfile(p);
      emp.profileId = null;
    }
    const canManage = App.can('manageEmployees') && !App.companySuspended();
    const emps = (s.employees || []).filter(function (e) { return e.companyId === co.id; });
    const activeCount = emps.filter(function (e) { return !e.archived; }).length;
    const list = emps.filter(function (e) {
      if (emp.status === 'ARCHIVED') { if (!e.archived) return false; }
      else { if (e.archived) return false; if (emp.status && e.status !== emp.status) return false; }
      if (emp.dept && e.departmentId !== emp.dept) return false;
      if (emp.search) { const q = emp.search.toLowerCase(); if ([e.name, e.empCode, e.email, e.phone, e.designation, e.empId].join(' ').toLowerCase().indexOf(q) === -1) return false; }
      return true;
    }).sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); });
    const depts = (s.departments || []).filter(function (d) { return d.companyId === co.id; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    const limitPct = Math.min(100, Math.round((activeCount / Math.max(1, co.employeeLimit)) * 100));
    const empFiltersOn = !!(emp.search || emp.dept || emp.status);

    let h = '<div class="page"><div class="page-head"><div><h2>Employees</h2><p>Manage people, compensation, statutory details and documents for ' + esc(co.name) + ' ' + UI.demoBadge(co.isDemo) + '</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="emp-export">' + Icon('download', 16) + 'Export CSV</button>' +
      (canManage ? '<button type="button" class="btn btn-primary" data-action="emp-add">' + Icon('userPlus', 16) + 'Add Employee</button>' : '') + '</div></div>';
    if (!canManage && !App.can('manageEmployees')) h += '<div style="margin-bottom:14px">' + UI.banner('info', 'eye', '<b>View-only access.</b> Your preview role can view employee records but cannot add, edit or archive them.') + '</div>';
    h += '<div class="toolbar"><div class="search-box">' + Icon('search', 16) + '<input class="input" id="emp-search" data-input="emp-search" placeholder="Search name, employee ID, email, designation…" value="' + attr(emp.search) + '" aria-label="Search employees"></div>' +
      '<select class="select toolbar-select" data-change="emp-dept-filter" aria-label="Filter by department"><option value="">All departments</option>' + depts.map(function (d) { return '<option value="' + attr(d.id) + '"' + (emp.dept === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select>' +
      '<select class="select toolbar-select" data-change="emp-status-filter" aria-label="Filter by status"><option value="">All active statuses</option>' + E.EMPLOYEE_STATUSES.map(function (st) { return '<option value="' + st + '"' + (emp.status === st ? ' selected' : '') + '>' + esc(UI.empLabel[st] || st) + '</option>'; }).join('') + '<option value="ARCHIVED"' + (emp.status === 'ARCHIVED' ? ' selected' : '') + '>Archived</option></select>' +
      (empFiltersOn ? '<button type="button" class="btn btn-ghost btn-sm" data-action="emp-clear-filters">' + Icon('x', 14) + 'Clear filters</button>' : '') +
      '<span class="toolbar-count">' + list.length + ' shown · ' + activeCount + ' / ' + co.employeeLimit + ' limit used</span></div>';
    if (!list.length) {
      h += '<div class="card">' + (emps.length
        ? UI.empty('search', 'No employees match these filters', 'Try a different search term or filter.', '<button type="button" class="btn btn-secondary" data-action="emp-clear-filters">Clear filters</button>')
        : UI.empty('users', 'No employees yet', 'Add your first employee to ' + co.name + ', or load demo data from the dashboard to explore with tagged sample records.', (canManage ? '<button type="button" class="btn btn-primary" data-action="emp-add">' + Icon('userPlus', 16) + 'Add Employee</button>' : '') + '<button type="button" class="btn btn-secondary" data-action="nav" data-page="departments">Manage Departments</button>')) + '</div>';
    } else {
      h += '<div class="table-wrap"><table class="table responsive employees-table"><thead><tr><th>Employee</th><th>Department &amp; Designation</th><th>Contact</th><th>Employment</th><th>Basic Salary</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
      list.forEach(function (e) {
        h += '<tr>' +
          '<td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(e.name, e.photo, 'md') + '<div><div class="entity-name">' + esc(e.name) + ' ' + UI.demoBadge(e.isDemo) + '</div><div class="entity-sub"><span class="mono">' + esc(e.empCode) + '</span> · ' + esc(e.gender || '—') + '</div></div></div></div></td>' +
          '<td data-label="Department"><div class="cell"><div class="strong">' + esc(deptName(co.id, e.departmentId)) + '</div><div class="sub">' + esc(e.designation || '—') + '</div></div></td>' +
          '<td data-label="Contact"><div class="cell"><div class="sub" style="margin-top:0">' + esc(e.email || '—') + '</div><div class="sub">' + esc(e.phone || '—') + '</div></div></td>' +
          '<td data-label="Employment"><div class="cell">' + (e.archived ? UI.badge('Archived', 'slate') : UI.empBadge(e.status)) + '<div class="sub">' + esc(e.employmentType || '—') + ' · Joined ' + esc(U.dateLabel(e.joiningDate)) + '</div></div></td>' +
          '<td data-label="Basic Salary"><div class="cell"><div class="strong">' + esc(U.formatPaise(e.basicSalaryPaise)) + '</div><div class="sub">' + esc(structureName(e)) + '</div></div></td>' +
          '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' +
          '<button type="button" class="icon-btn" title="View profile" aria-label="View ' + attr(e.name) + '" data-action="emp-view" data-id="' + attr(e.id) + '">' + Icon('eye', 16) + '</button>' +
          (!e.archived && canManage ? '<button type="button" class="icon-btn" title="Edit employee" aria-label="Edit ' + attr(e.name) + '" data-action="emp-edit" data-id="' + attr(e.id) + '">' + Icon('edit', 15) + '</button>' : '') +
          (!e.archived && canManage ? '<button type="button" class="icon-btn icon-btn-danger" title="Archive employee" aria-label="Archive ' + attr(e.name) + '" data-action="emp-archive" data-id="' + attr(e.id) + '">' + Icon('archive', 15) + '</button>' : '') +
          (e.archived && canManage ? '<button type="button" class="btn btn-xs btn-soft" data-action="emp-restore" data-id="' + attr(e.id) + '">' + Icon('undo', 13) + 'Restore</button>' : '') +
          '</div></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'emp-add') { openEmployeeModal(null); return true; }
    if (action === 'emp-back') { App.ui.emp.profileId = null; App.render(); return true; }
    if (action === 'emp-clear-filters') { App.ui.emp.search = ''; App.ui.emp.dept = ''; App.ui.emp.status = ''; App.render(); return true; }
    if (action === 'emp-view') { App.ui.emp.profileId = el.dataset.id; App.render(); return true; }
    if (action === 'emp-edit') { openEmployeeModal(el.dataset.id); return true; }
    if (action === 'emp-photo-remove') {
      const hid = document.getElementById('emp-photo-data'); if (hid) hid.value = '';
      const prev = document.getElementById('emp-photo-preview'); const nameI = document.getElementById('ef-name');
      if (prev) { prev.innerHTML = esc(U.initials((nameI && nameI.value) || 'Employee')); prev.style.background = U.colorFor('photo'); }
      return true;
    }
    if (action === 'emp-doc-remove') {
      App.ui.emp.formDocs = (App.ui.emp.formDocs || []).filter(function (d) { return d.id !== el.dataset.id; });
      renderDocsInto(true); return true;
    }
    if (action === 'emp-archive') {
      const e = (App.state.employees || []).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!e) return true;
      if (!App.can('manageEmployees')) return true;
      if (App.companySuspended()) { UI.toast('Company is suspended. Workspace is read-only.', 'error'); return true; }
      UI.confirm({
        title: 'Archive ' + e.name + '?', tone: 'danger', icon: 'archive', confirmLabel: 'Archive employee', requireText: 'ARCHIVE', requireTextLabel: 'Type ARCHIVE to confirm',
        message: '<p>Archiving removes <b>' + esc(e.name) + ' (' + esc(e.empCode) + ')</b> from active employee lists and future payroll runs. The record is hidden behind the Archived filter.</p>' +
          '<p style="margin-top:8px"><b>Archival rules:</b> historical payroll records, locked payslips, attendance and documents are preserved. The employee can be restored later by an authorized admin if the employee limit allows.</p>',
        onConfirm: function () {
          e.archived = true; e.archivedAt = new Date().toISOString(); e.archivedBy = App.actor().name;
          App.log('Employee', 'Archived employee', 'Employee', e.id, 'Archived ' + e.name + ' (' + e.empCode + '). Historical payroll and documents retained.', e.companyId);
          if (!App.save().ok) return;
          App.ui.emp.profileId = null; App.render(); UI.toast(e.name + ' archived. Historical records are preserved.', 'success');
        }
      });
      return true;
    }
    if (action === 'emp-restore') {
      const e = (App.state.employees || []).filter(function (x) { return x.id === el.dataset.id; })[0]; const co = App.company();
      if (!e || !co || !App.can('manageEmployees')) return true;
      if (App.companySuspended()) { UI.toast('Company is suspended. Workspace is read-only.', 'error'); return true; }
      const active = (App.state.employees || []).filter(function (x) { return x.companyId === co.id && !x.archived; }).length;
      if (active >= co.employeeLimit) { UI.toast('Cannot restore: employee limit (' + co.employeeLimit + ') reached. Increase the limit or archive another employee first.', 'error'); return true; }
      UI.confirm({
        title: 'Restore ' + e.name + '?', tone: 'primary', icon: 'undo', confirmLabel: 'Restore employee',
        message: '<p><b>' + esc(e.name) + ' (' + esc(e.empCode) + ')</b> will return to the active employee list and future payroll runs.</p><p style="margin-top:8px">Historical payroll records and documents remain unchanged.</p>',
        onConfirm: function () {
          e.archived = false; e.restoredAt = new Date().toISOString(); e.restoredBy = App.actor().name;
          App.log('Employee', 'Restored employee', 'Employee', e.id, 'Restored ' + e.name + ' (' + e.empCode + ') to active employees.', e.companyId);
          if (!App.save().ok) return;
          App.render(); UI.toast(e.name + ' restored to active employees.', 'success');
        }
      });
      return true;
    }
    if (action === 'emp-payslip') {
      const rec = (App.state.payrollRecords || []).filter(function (r) { return r.id === el.dataset.id; })[0];
      if (rec) { const run = (App.state.payrollRuns || []).filter(function (r) { return r.id === rec.runId; })[0]; if (run && (run.status === 'APPROVED' || run.status === 'LOCKED')) Payslip.download(App.company(), rec); else UI.toast('Payslip is available after payroll approval.', 'error'); }
      return true;
    }
    if (action === 'emp-export') { exportCSV(); return true; }
    return false;
  }

  function exportCSV() {
    const co = App.company(); if (!co) return;
    const f = App.ui.emp;
    const list = (App.state.employees || []).filter(function (e) {
      if (e.companyId !== co.id) return false;
      if (f.status === 'ARCHIVED') { if (!e.archived) return false; } else { if (e.archived) return false; if (f.status && e.status !== f.status) return false; }
      if (f.dept && e.departmentId !== f.dept) return false;
      if (f.search) { const q = f.search.toLowerCase(); if ([e.name, e.empCode, e.email, e.phone, e.designation].join(' ').toLowerCase().indexOf(q) === -1) return false; }
      return true;
    });
    const rows = list.map(function (e) {
      return [e.empCode, e.name, deptName(co.id, e.departmentId), e.designation, e.employmentType, e.archived ? 'ARCHIVED' : (UI.empLabel[e.status] || e.status), e.joiningDate, e.email, e.phone, U.formatPaise(e.basicSalaryPaise), e.uan || '', e.esiNumber || '', e.isDemo ? 'DEMO' : 'REAL'];
    });
    const filename = 'Employees_' + U.safeFilename(co.name) + '_' + U.todayISO() + '.csv';
    U.downloadCSV(filename, ['Employee ID', 'Name', 'Department', 'Designation', 'Employment Type', 'Status', 'Joining Date', 'Email', 'Phone', 'Basic Salary (INR)', 'UAN', 'ESI Number', 'Data Tag'], rows);
    UI.toast('Employee CSV exported (' + rows.length + ' rows).', 'success');
  }

  function change(name, el) {
    if (name === 'emp-dept-filter') { App.ui.emp.dept = el.value; App.render(); return true; }
    if (name === 'emp-status-filter') { App.ui.emp.status = el.value; App.render(); return true; }
    return false;
  }
  function input(name, el) { if (name === 'emp-search') { App.ui.emp.search = el.value; App.render(); return true; } return false; }

  function submit(name, form) {
    if (name !== 'employee-save') return false;
    const s = App.state, co = App.company(); if (!co) return true;
    const fd = new FormData(form); const id = String(fd.get('id') || '').trim();
    const existing = id ? (s.employees || []).filter(function (e) { return e.id === id && e.companyId === co.id; })[0] : null;
    if (existing && existing.archived) { UI.toast('Restore this archived employee before editing.', 'error'); return true; }
    const v = {
      name: String(fd.get('name') || '').trim(), photo: String(fd.get('photo') || ''), gender: String(fd.get('gender') || ''),
      dob: String(fd.get('dob') || ''), phone: String(fd.get('phone') || '').trim(), email: String(fd.get('email') || '').trim().toLowerCase(),
      address: String(fd.get('address') || '').trim(), departmentId: String(fd.get('departmentId') || ''), designation: String(fd.get('designation') || '').trim(),
      joiningDate: String(fd.get('joiningDate') || ''), employmentType: String(fd.get('employmentType') || 'Full-time'), status: String(fd.get('status') || 'ACTIVE'),
      structureId: String(fd.get('structureId') || ''), uan: String(fd.get('uan') || '').trim(), esiNumber: String(fd.get('esiNumber') || '').trim(),
      pan: String(fd.get('pan') || '').trim().toUpperCase(), pfExempt: !!fd.get('pfExempt'), esiExempt: !!fd.get('esiExempt'),
      bank: { bankName: String(fd.get('bankName') || '').trim(), accountName: String(fd.get('accountName') || '').trim(), accountNumber: String(fd.get('accountNumber') || '').trim().replace(/\s+/g, ''), ifsc: String(fd.get('ifsc') || '').trim().toUpperCase() }
    };
    const basicPaise = U.parseRupees(fd.get('basicSalary'));
    function fail(m) { UI.toast(m, 'error'); return true; }
    if (v.name.length < 2) return fail('Employee name is required.');
    if (!v.gender) return fail('Gender is required.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.dob) || !U.parseISO(v.dob)) return fail('Enter a valid date of birth.');
    if (v.dob >= U.todayISO()) return fail('Date of birth must be in the past.');
    const dobD = U.parseISO(v.dob); const adult = new Date(dobD.getFullYear() + 16, dobD.getMonth(), dobD.getDate());
    if (adult > new Date()) return fail('Employee must be at least 16 years old.');
    if (!U.isPhone(v.phone)) return fail('Enter a valid phone number.');
    if (!U.isEmail(v.email)) return fail('Enter a valid email address.');
    if (!v.address) return fail('Address is required.');
    const dept = (s.departments || []).filter(function (d) { return d.id === v.departmentId && d.companyId === co.id; })[0];
    if (!dept) return fail('Select a valid department.');
    if (!v.designation) return fail('Designation is required.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.joiningDate) || !U.parseISO(v.joiningDate)) return fail('Enter a valid joining date.');
    if (v.joiningDate < v.dob) return fail('Joining date cannot be before date of birth.');
    if (basicPaise === null || basicPaise < 100) return fail('Basic salary must be a valid amount of at least ₹1.00.');
    if (v.uan && !/^\d{12}$/.test(v.uan)) return fail('UAN must be exactly 12 digits (or leave it blank).');
    if (v.esiNumber && !/^[0-9A-Za-z/-]{6,20}$/.test(v.esiNumber)) return fail('ESI number format looks invalid.');
    if (v.pan && !PAN_RE.test(v.pan)) return fail('PAN must be 10 characters, e.g. ABCDE1234F.');
    if (v.bank.ifsc && !IFSC_RE.test(v.bank.ifsc)) return fail('IFSC code must be 11 characters, e.g. HDFC0001234.');
    if (v.bank.accountNumber && !/^\d{6,20}$/.test(v.bank.accountNumber)) return fail('Bank account number must be 6–20 digits.');
    const struct = (s.salaryStructures || []).filter(function (st) { return st.id === v.structureId && st.companyId === co.id; })[0] || E.defaultStructure(s, co.id);
    if (!struct) return fail('No salary structure found for this company. Create one under Salary Structures first.');
    v.structureId = struct.id;
    if ((s.employees || []).some(function (e) { return e.companyId === co.id && e.email && e.email.toLowerCase() === v.email && e.id !== id; })) return fail('Another employee in this company already uses this email.');
    const docs = U.deepClone(App.ui.emp.formDocs || []);
    if (docs.length > 12) return fail('A maximum of 12 documents can be attached per employee.');
    if (existing) {
      const backup = U.deepClone(existing);
      Object.assign(existing, v, { basicSalaryPaise: basicPaise, documents: docs, updatedAt: new Date().toISOString(), updatedBy: App.actor().name });
      App.log('Employee', 'Updated employee', 'Employee', existing.id, 'Updated ' + v.name + ' (' + existing.empCode + ') · ' + dept.name + ' · Basic ' + U.formatPaise(basicPaise) + '.', co.id);
      if (!App.save().ok) { Object.keys(backup).forEach(function (k) { existing[k] = backup[k]; }); return true; }
      UI.closeModal(); App.render(); UI.toast(v.name + ' updated successfully.', 'success');
      return true;
    }
    const activeCount = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; }).length;
    if (activeCount >= co.employeeLimit) return fail('Employee limit reached (' + co.employeeLimit + '). Increase the company limit or archive an inactive employee first.');
    const emp = Object.assign({
      id: U.uid('EMP'), companyId: co.id, empCode: Store.nextEmpCode(s, co.id), basicSalaryPaise: basicPaise, isDemo: false,
      archived: false, documents: docs, createdAt: new Date().toISOString(), createdBy: App.actor().name
    }, v);
    s.employees.push(emp);
    App.log('Employee', 'Added employee', 'Employee', emp.id, 'Added ' + emp.name + ' (' + emp.empCode + ') to ' + dept.name + ' as ' + emp.designation + '.', co.id);
    if (!App.save().ok) { s.employees.pop(); return true; }
    UI.closeModal(); App.render(); UI.toast(emp.name + ' added as ' + emp.empCode + '.', 'success');
    return true;
  }

  function handleFile(name, file, el) {
    if (name === 'employee-photo' && file) {
      U.readImageAsJpeg(file, 200 * 1024, 360).then(function (dataUrl) {
        const hid = document.getElementById('emp-photo-data'); if (hid) hid.value = dataUrl;
        const prev = document.getElementById('emp-photo-preview'); if (prev) { prev.innerHTML = '<img src="' + attr(dataUrl) + '" alt="Employee photo preview">'; prev.style.background = '#fff'; }
        UI.toast('Photo ready. Save the employee to keep it.', 'info');
      }).catch(function (e) { UI.toast(e.message, 'error'); });
      return true;
    }
    if (name === 'employee-doc' && file) {
      const files = Array.prototype.slice.call(el.files || []);
      if (!files.length) return true;
      const current = App.ui.emp.formDocs || [];
      if (current.length + files.length > 12) { UI.toast('A maximum of 12 documents can be attached per employee.', 'error'); el.value = ''; return true; }
      Promise.all(files.map(function (f) {
        return U.readFileAsDataURL(f, DOC_MAX, DOC_TYPES).then(function (dataUrl) {
          return { id: U.uid('DOC'), name: f.name.slice(0, 80), type: f.type || 'application/octet-stream', size: f.size, dataUrl: dataUrl, addedAt: new Date().toISOString() };
        });
      })).then(function (items) {
        App.ui.emp.formDocs = current.concat(items);
        renderDocsInto(true); el.value = '';
        UI.toast(items.length + ' document' + (items.length === 1 ? '' : 's') + ' attached. Save the employee to keep them.', 'info');
      }).catch(function (e) { el.value = ''; UI.toast(e.message + ' Allowed: PDF, PNG, JPG, TXT, DOCX up to 300 KB each.', 'error', 6000); });
      return true;
    }
    return false;
  }

  global.EmployeeView = { render: render, click: click, change: change, input: input, submit: submit, handleFile: handleFile, openEmployeeModal: openEmployeeModal };
})(window);
