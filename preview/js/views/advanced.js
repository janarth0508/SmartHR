/* NexaHR Preview — Advanced HRMS modules: shifts, expenses, onboarding, performance,
   compliance, bank payments, accounting export, notifications and profile requests. */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  const empOptions = function () {
    const co = App.company();
    return (App.state.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; })
      .sort(function (a, b) { return String(a.empCode).localeCompare(String(b.empCode)); })
      .map(function (e) { return [e.id, e.empCode + ' · ' + e.name]; });
  };
  const shiftOptions = function () {
    const co = App.company();
    return (adv('shifts')).filter(function (s) { return s.companyId === co.id; })
      .map(function (s) { return [s.id, s.code + ' · ' + s.name]; });
  };
  function adv(key) { return ((App.state.advanced || {})[key] || []); }
  function scoped(key) { const co = App.company(); return adv(key).filter(function (x) { return x.companyId === co.id; }); }

  const MODULES = {
    shifts: {
      title: 'Shift & Roster Management', icon: 'clock',
      subtitle: 'Create shifts, allocate employees, rotate schedules and approve shift changes.',
      list: 'shifts', columns: ['Shift', 'Code', 'Timing', 'Hours', 'Flexible', 'Status'],
      row: function (x) { return [x.name, x.code, (x.start || '—') + ' – ' + (x.end || '—'), x.hours, x.flexible ? 'Yes' : 'No', x.status]; },
      fields: [
        ['name', 'Shift Name', 'text', true], ['code', 'Code', 'text', true],
        ['start', 'Start Time', 'time'], ['end', 'End Time', 'time'],
        ['hours', 'Hours per Shift', 'number'], ['flexible', 'Flexible Timing', 'checkbox'],
        ['status', 'Status', 'select', false, [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive']]]
      ], defaults: { status: 'ACTIVE', hours: 8 }, note: 'Day, General and Night shifts can be created. Shift-wise attendance is available in Attendance reports.'
    },
    allocations: {
      title: 'Employee Shift Allocation', icon: 'users',
      subtitle: 'Assign employees to shifts, set effective dates and rotation patterns.',
      list: 'allocations', columns: ['Employee', 'Shift', 'From', 'Rotation', 'Status'],
      row: function (x) {
        const e = (App.state.employees || []).filter(function (v) { return v.id === x.employeeId; })[0];
        const s = adv('shifts').filter(function (v) { return v.id === x.shiftId; })[0];
        return [e ? e.name : x.employeeId, s ? s.name : x.shiftId, U.dateLabel(x.fromDate), x.rotation || 'None', x.status];
      },
      fields: [
        ['employeeId', 'Employee', 'select', true, empOptions],
        ['shiftId', 'Shift', 'select', true, shiftOptions],
        ['fromDate', 'Effective From', 'date', true],
        ['rotation', 'Rotation', 'select', false, [['None', 'None'], ['Weekly', 'Weekly'], ['Fortnightly', 'Fortnightly'], ['Monthly', 'Monthly']]],
        ['status', 'Status', 'select', false, [['ACTIVE', 'Active'], ['ENDED', 'Ended']]]
      ], defaults: { status: 'ACTIVE', rotation: 'None' }
    },
    shiftRequests: {
      title: 'Shift Change Requests', icon: 'refresh',
      subtitle: 'Employee shift-change requests with manager approval.',
      list: 'shiftRequests', columns: ['Employee', 'From', 'To', 'Date', 'Reason', 'Status'],
      row: function (x) {
        const e = (App.state.employees || []).filter(function (v) { return v.id === x.employeeId; })[0];
        return [e ? e.name : x.employeeId, x.fromShift, x.toShift, U.dateLabel(x.date), x.reason, x.status];
      },
      fields: [
        ['employeeId', 'Employee', 'select', true, empOptions],
        ['fromShift', 'From Shift', 'text', true], ['toShift', 'To Shift', 'text', true],
        ['date', 'Effective Date', 'date', true], ['reason', 'Reason', 'text', true]
      ], defaults: { status: 'PENDING' },
      transitions: [['PENDING', 'APPROVED'], ['PENDING', 'REJECTED']]
    },
    expenses: {
      title: 'Expense & Reimbursement', icon: 'receipt',
      subtitle: 'Travel, food and accommodation claims with manager and accounts approval. Approved claims can be added to payroll.',
      list: 'expenses', columns: ['Employee', 'Category', 'Amount', 'Date', 'Bill', 'Status'],
      row: function (x) {
        const e = (App.state.employees || []).filter(function (v) { return v.id === x.employeeId; })[0];
        return [e ? e.name : x.employeeId, x.category, U.formatPaise(x.amount), U.dateLabel(x.date), x.bill || '—', x.status];
      },
      fields: [
        ['employeeId', 'Employee', 'select', true, empOptions],
        ['category', 'Category', 'select', true, [['Travel', 'Travel'], ['Food', 'Food'], ['Accommodation', 'Accommodation'], ['Other', 'Other']]],
        ['amount', 'Amount (₹)', 'number', true],
        ['date', 'Expense Date', 'date', true],
        ['bill', 'Bill Reference / Upload Name', 'text']
      ], defaults: { status: 'SUBMITTED' }, money: ['amount'],
      transitions: [['SUBMITTED', 'MANAGER_APPROVED'], ['MANAGER_APPROVED', 'ACCOUNTS_APPROVED'], ['ACCOUNTS_APPROVED', 'PAID']],
      note: 'Bill uploads are stored as document references in the browser preview; production uses private object storage.'
    },
    onboarding: {
      title: 'Onboarding & Offboarding', icon: 'userPlus',
      subtitle: 'Digital joining forms, document collection, probation tracking and exit formalities.',
      list: 'onboarding', columns: ['Employee', 'Joining', 'Stage', 'Documents', 'Checklist', 'Status'],
      row: function (x) { return [x.name, U.dateLabel(x.joiningDate), x.stage, x.documents || '—', x.checklist || '—', x.status]; },
      fields: [
        ['name', 'Employee Name', 'text', true], ['employeeId', 'Linked Employee', 'select', false, empOptions],
        ['joiningDate', 'Joining Date', 'date', true],
        ['stage', 'Stage', 'select', false, [['JOINING', 'Joining'], ['PROBATION', 'Probation'], ['CONFIRMED', 'Confirmed'], ['EXIT', 'Exit']]],
        ['documents', 'Documents Collected', 'text'], ['checklist', 'Joining / Exit Checklist', 'text']
      ], defaults: { status: 'IN_PROGRESS', stage: 'JOINING' },
      transitions: [['IN_PROGRESS', 'COMPLETED']],
      extraActions: [['Resignation', 'resignation'], ['Experience Letter', 'experience-letter'], ['Relieving Letter', 'relieving-letter'], ['Full & Final', 'full-final']],
      note: 'Confirmation reminders and asset-return checklists are tracked on each record. Letter generation records an audit entry.'
    },
    performance: {
      title: 'Performance Management', icon: 'award',
      subtitle: 'KPIs, reviews, manager feedback, appraisals, increments and promotions.',
      list: 'performance', columns: ['Employee', 'Period', 'KPI', 'Rating', 'Outcome', 'Status'],
      row: function (x) {
        const e = (App.state.employees || []).filter(function (v) { return v.id === x.employeeId; })[0];
        return [e ? e.name : x.employeeId, x.period, x.kpi, x.rating, x.outcome || '—', x.status];
      },
      fields: [
        ['employeeId', 'Employee', 'select', true, empOptions],
        ['period', 'Review Period', 'text', true], ['kpi', 'KPI', 'text', true],
        ['rating', 'Rating (1–5)', 'number', true],
        ['feedback', 'Manager Feedback', 'text'],
        ['outcome', 'Outcome', 'select', false, [['None', 'None'], ['Increment', 'Increment'], ['Promotion', 'Promotion'], ['PIP', 'Performance Improvement']]]
      ], defaults: { status: 'DRAFT', outcome: 'None' },
      transitions: [['DRAFT', 'COMPLETED']]
    },
    compliance: {
      title: 'Compliance Calendar', icon: 'calendar',
      subtitle: 'PF, ESI, Professional Tax and payroll deadlines with document/contract expiry alerts.',
      list: 'compliance', columns: ['Obligation', 'Authority', 'Due Date', 'Note', 'Status'],
      row: function (x) { return [x.kind, x.authority || '—', U.dateLabel(x.dueDate), x.note || '—', x.status]; },
      fields: [
        ['kind', 'Obligation', 'select', true, [['PF', 'PF'], ['ESI', 'ESI'], ['Professional Tax', 'Professional Tax'], ['Payroll', 'Payroll Deadline'], ['Document Expiry', 'Document Expiry'], ['Contract Expiry', 'Contract Expiry']]],
        ['authority', 'Authority', 'text'], ['dueDate', 'Due Date', 'date', true],
        ['note', 'Note', 'text']
      ], defaults: { status: 'PENDING' },
      transitions: [['PENDING', 'COMPLETED']],
      note: 'All seeded deadlines and rates are DEMO values. Configure and verify against official EPFO, ESIC and state-date sources before use.'
    },
    payments: {
      title: 'Bank Payment Management', icon: 'landmark',
      subtitle: 'Salary payment register, bank transfer statements and reconciliation. Generating a file never marks salary as paid.',
      list: 'payments', columns: ['Month', 'Mode', 'Reference', 'Amount', 'Status', 'Note'],
      row: function (x) { return [x.month, x.mode, x.reference || '—', U.formatPaise(x.amount), x.status, x.note || '—']; },
      fields: [
        ['month', 'Payroll Month', 'month', true],
        ['mode', 'Transfer Mode', 'select', true, [['NEFT', 'NEFT'], ['RTGS', 'RTGS'], ['IMPS', 'IMPS'], ['ACH', 'ACH']]],
        ['reference', 'Payment Reference', 'text'],
        ['amount', 'Amount (₹)', 'number', true], ['note', 'Note', 'text']
      ], defaults: { status: 'GENERATED' }, money: ['amount'],
      transitions: [['GENERATED', 'CONFIRMED'], ['GENERATED', 'FAILED'], ['FAILED', 'RETRYED'], ['RETRYED', 'CONFIRMED']],
      note: 'CONFIRMED requires an actual bank acknowledgement. The preview never marks a run paid from a generated file alone.'
    },
    accounting: {
      title: 'Accounting Integration', icon: 'book',
      subtitle: 'Tally-compatible CSV export of salary, PF/ESI payable, expense and department cost entries.',
      list: 'accounting', columns: ['Month', 'Export Type', 'Entries', 'Exported At', 'Status'],
      row: function (x) { return [x.month, x.exportType, x.entries, U.dateTimeLabel(x.exportedAt), x.status]; },
      fields: [
        ['month', 'Accounting Month', 'month', true],
        ['exportType', 'Export Format', 'select', true, [['Tally-compatible CSV', 'Tally-compatible CSV'], ['Journal CSV', 'Journal CSV'], ['Department Cost CSV', 'Department Cost CSV']]],
        ['note', 'Note', 'text']
      ], defaults: { status: 'DRAFT' },
      transitions: [['DRAFT', 'EXPORTED']],
      export: true,
      note: 'This is a file export, not direct Tally synchronisation. No external accounting system is contacted.'
    },
    notifications: {
      title: 'Notification Centre', icon: 'bell',
      subtitle: 'In-app alerts for leave, payroll and payslips. Email and WhatsApp providers are integration points only.',
      list: 'notifications', columns: ['Type', 'Employee', 'Message', 'When', 'Status'],
      row: function (x) {
        const e = (App.state.employees || []).filter(function (v) { return v.id === x.employeeId; })[0];
        return [x.type, e ? e.name : 'Company-wide', x.message, U.relativeTime(x.ts || x.createdAt), x.read ? 'Read' : 'Unread'];
      },
      fields: [
        ['employeeId', 'Employee', 'select', false, empOptions],
        ['type', 'Type', 'select', true, [['Leave approval', 'Leave approval'], ['Payroll processing', 'Payroll processing'], ['Payslip available', 'Payslip available'], ['Joining reminder', 'Joining reminder'], ['Document expiry', 'Document expiry']]],
        ['message', 'Message', 'text', true]
      ], defaults: { read: false },
      transitions: [['Unread', 'Read']],
      note: 'No email or WhatsApp message is sent. Configure a provider in production; delivery status must come from the provider, not this preview.'
    },
    profileRequests: {
      title: 'Profile Update Requests', icon: 'user',
      subtitle: 'Employee-initiated profile changes awaiting HR approval.',
      list: 'profileRequests', columns: ['Employee', 'Field', 'Old Value', 'New Value', 'Status'],
      row: function (x) {
        const e = (App.state.employees || []).filter(function (v) { return v.id === x.employeeId; })[0];
        return [e ? e.name : x.employeeId, x.field, x.oldValue || '—', x.newValue, x.status];
      },
      fields: [
        ['employeeId', 'Employee', 'select', true, empOptions], ['field', 'Field', 'text', true],
        ['oldValue', 'Old Value', 'text'], ['newValue', 'New Value', 'text', true]
      ], defaults: { status: 'PENDING' },
      transitions: [['PENDING', 'APPROVED'], ['PENDING', 'REJECTED']]
    }
  };

  function statusBadge(status) {
    const tone = /APPROVED|COMPLETED|CONFIRMED|ACTIVE|Read|EXPORTED/.test(status) ? 'green' : /REJECTED|FAILED|ENDED|INACTIVE/.test(status) ? 'rose' : 'amber';
    return '<span class="badge badge-' + tone + '">' + esc(status) + '</span>';
  }
  function valueFor(x, field) {
    const name = field[0]; let v = x[name];
    if (field[1] === 'Amount (₹)' || name === 'amount') v = U.formatPaise(x.amount || 0);
    return v == null || v === '' ? '—' : String(v);
  }

  function render() {
    const co = App.company();
    if (!co) return App.noCompanyState('Advanced Modules', 'Select a company workspace to use advanced HRMS modules.');
    const page = App.ui.page;
    const m = MODULES[page];
    if (!m) return '<div class="page"><div class="card"><div class="card-body">Unknown advanced module.</div></div></div>';
    const rows = scoped(m.list).slice().sort(function (a, b) { return String(b.createdAt || b.ts || '').localeCompare(String(a.createdAt || a.ts || '')); });
    const f = App.ui.adv || (App.ui.adv = {});
    const state = f[page] || (f[page] = { search: '', status: '' });
    const filtered = rows.filter(function (x) {
      if (state.status && x.status !== state.status) return false;
      if (state.search && JSON.stringify(x).toLowerCase().indexOf(state.search.toLowerCase()) === -1) return false;
      return true;
    });
    const statuses = [...new Set(rows.map(function (x) { return x.status; }).filter(Boolean))];
    let h = '<div class="page"><div class="page-head"><div><h2>' + esc(m.title) + '</h2><p>' + esc(m.subtitle) + '</p></div>' +
      '<div class="page-actions">' +
      (m.export ? '<button type="button" class="btn btn-secondary" data-action="adv-export">' + Icon('download', 16) + 'Export CSV</button>' : '') +
      '<button type="button" class="btn btn-primary" data-action="adv-add">' + Icon('plus', 16) + 'Add Record</button></div></div>';
    if (m.note) h += UI.banner('info', 'info', U.esc(m.note));
    h += '<div class="toolbar"><div class="search-box">' + Icon('search', 16) + '<input class="input" id="adv-search" data-input="adv-search" placeholder="Search records" value="' + attr(state.search) + '"></div>' +
      '<select class="select toolbar-select" data-change="adv-status"><option value="">All statuses</option>' +
      statuses.map(function (s) { return '<option value="' + attr(s) + '"' + (state.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
      '<span class="toolbar-count">' + filtered.length + ' of ' + rows.length + ' records</span></div>';
    if (!filtered.length) {
      h += '<div class="card">' + UI.empty('database', 'No records yet', 'Add the first record using the button above.') + '</div></div>';
      return h;
    }
    h += '<div class="table-wrap"><table class="table responsive"><thead><tr>' + m.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '<th style="text-align:right">Actions</th></tr></thead><tbody>';
    filtered.forEach(function (x) {
      h += '<tr>' + m.row(x).map(function (v, i) { return '<td data-label="' + attr(m.columns[i]) + '">' + (m.columns[i] === 'Status' ? statusBadge(String(v)) : esc(v)) + '</td>'; }).join('') +
        '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' +
        '<button type="button" class="btn btn-xs btn-soft" data-action="adv-edit" data-id="' + attr(x.id) + '">' + Icon('edit', 13) + 'Edit</button>' +
        (m.transitions || []).filter(function (t) { return t[0] === x.status; }).map(function (t) {
          return '<button type="button" class="btn btn-xs btn-primary-soft" data-action="adv-transition" data-id="' + attr(x.id) + '" data-to="' + attr(t[1]) + '">' + esc(t[1]) + '</button>';
        }).join('') +
        (m.extraActions || []).map(function (a) {
          return '<button type="button" class="btn btn-xs btn-secondary" data-action="adv-letter" data-id="' + attr(x.id) + '" data-letter="' + attr(a[1]) + '">' + esc(a[0]) + '</button>';
        }).join('') +
        '<button type="button" class="icon-btn icon-btn-danger" data-action="adv-delete" data-id="' + attr(x.id) + '">' + Icon('trash', 15) + '</button>' +
        '</div></div></td></tr>';
    });
    h += '</tbody></table></div></div>';
    return h;
  }

  function findRow(list, id) { return adv(list).filter(function (x) { return x.id === id; })[0]; }

  function openForm(row) {
    const page = App.ui.page, m = MODULES[page], co = App.company();
    const v = row || {};
    let body = '<form id="adv-form" data-form="adv-save" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(v.id || '') + '"><div class="form-grid">';
    m.fields.forEach(function (f) {
      const [name, label, type, required, options] = f;
      let opts = typeof options === 'function' ? options() : (options || []);
      if (type === 'checkbox') {
        body += '<div class="field span-2"><label class="check"><input type="checkbox" name="' + name + '"' + (v[name] ? ' checked' : '') + '> ' + esc(label) + '</label></div>';
      } else if (type === 'select') {
        body += '<div class="field"><label for="adv-' + name + '">' + esc(label) + (required ? ' <em>*</em>' : '') + '</label><select class="select" id="adv-' + name + '" name="' + name + '"' + (required ? ' required' : '') + '>' +
          (required ? '<option value="">Select…</option>' : '<option value=""></option>') +
          opts.map(function (o) { return '<option value="' + attr(o[0]) + '"' + (String(v[name] || '') === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
      } else {
        body += '<div class="field"><label for="adv-' + name + '">' + esc(label) + (required ? ' <em>*</em>' : '') + '</label><input class="input" id="adv-' + name + '" name="' + name + '" type="' + type + '" value="' + attr(v[name] == null ? (m.defaults && m.defaults[name]) || '' : v[name]) + '"' + (required ? ' required' : '') + '></div>';
      }
    });
    body += '</div></form>';
    UI.openModal({
      title: row ? 'Edit ' + m.title.replace(' Management', '') : 'New ' + m.title.replace(' Management', '').replace(' & Reimbursement', ''),
      subtitle: co.name + ' · ' + co.id, size: 'lg', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="adv-form" class="btn btn-primary">Save Record</button>'
    });
  }

  function click(action, el) {
    const page = App.ui.page, m = MODULES[page];
    if (!m || !App.company()) return false;
    if (!App.guardWrite(true)) return true;
    if (action === 'adv-add') { openForm(null); return true; }
    if (action === 'adv-edit') { const row = findRow(m.list, el.dataset.id); if (row) openForm(row); return true; }
    if (action === 'adv-delete') {
      const row = findRow(m.list, el.dataset.id); if (!row) return true;
      UI.confirm({ title: 'Delete record?', tone: 'danger', icon: 'trash', confirmLabel: 'Delete', requireText: 'DELETE',
        message: '<p>Permanently remove <b>' + esc(row.id) + '</b>? Historical financial records are not altered.</p>',
        onConfirm: function () {
          App.state.advanced[m.list] = adv(m.list).filter(function (x) { return x.id !== row.id; });
          App.log('Data', 'Deleted advanced record', m.title, row.id, 'Record deleted from ' + m.title + '.', App.company().id);
          App.save(); App.render(); UI.toast('Record deleted.', 'success');
        } });
      return true;
    }
    if (action === 'adv-transition') {
      const row = findRow(m.list, el.dataset.id); if (!row) return true;
      const to = el.dataset.to;
      if (m.list === 'payments' && to === 'CONFIRMED') {
        UI.confirm({ title: 'Confirm bank payment?', tone: 'primary', icon: 'landmark', confirmLabel: 'Mark confirmed', requireText: 'CONFIRMED',
          message: '<p>Only confirm after verifying the bank acknowledgement for reference <b>' + esc(row.reference || '—') + '</b>. A generated file alone is not proof of payment.</p>',
          onConfirm: function () { applyTransition(m, row, to); } });
        return true;
      }
      applyTransition(m, row, to);
      return true;
    }
    if (action === 'adv-letter') {
      const row = findRow(m.list, el.dataset.id); if (!row) return true;
      App.log('Employee', 'Generated ' + el.dataset.letter, 'Onboarding', row.id, el.dataset.letter + ' generated for ' + row.name + '.', App.company().id);
      App.save(); UI.toast(el.dataset.letter + ' queued for generation (demo record logged).', 'success');
      return true;
    }
    if (action === 'adv-export') { exportLedger(m); return true; }
    return false;
  }

  function applyTransition(m, row, to) {
    const prev = row.status; row.status = to; row.updatedAt = new Date().toISOString();
    if (m.list === 'profileRequests' && to === 'APPROVED') {
      const emp = (App.state.employees || []).filter(function (e) { return e.id === row.employeeId && e.companyId === App.company().id; })[0];
      if (emp && row.field) emp[row.field.toLowerCase()] = row.newValue;
    }
    if (m.list === 'expenses' && to === 'PAID') {
      App.state.advanced.accounting.push({ id: U.uid('ACC'), companyId: App.company().id, month: U.monthKey(new Date()), exportType: 'Reimbursement entry', entries: 1, note: row.category + ' reimbursement ' + U.formatPaise(row.amount), status: 'DRAFT', isDemo: false, createdAt: new Date().toISOString() });
    }
    App.log('Data', 'Updated ' + m.title, m.title, row.id, prev + ' → ' + to + '.', App.company().id);
    App.save(); App.render(); UI.toast('Status updated to ' + to + '.', 'success');
  }

  function exportLedger(m) {
    const co = App.company(); const rows = scoped(m.list);
    const headers = m.columns.concat(['Status', 'Record ID']);
    const data = rows.map(function (x) { return m.row(x).concat([x.status, x.id]); });
    U.downloadCSV(U.safeFilename(m.title) + '_' + U.safeFilename(co.name) + '_' + U.todayISO() + '.csv', headers, data);
    UI.toast(m.title + ' CSV exported.', 'success');
  }

  function submit(name, form) {
    if (name !== 'adv-save') return false;
    const page = App.ui.page, m = MODULES[page], co = App.company();
    if (!m || !co || !App.guardWrite(true)) return true;
    const fd = new FormData(form); const id = String(fd.get('id') || '');
    const existing = id ? findRow(m.list, id) : null;
    const data = { companyId: co.id, isDemo: false, updatedAt: new Date().toISOString() };
    m.fields.forEach(function (f) {
      const [field, label, type, required] = f;
      let v = type === 'checkbox' ? !!fd.get(field) : String(fd.get(field) || '').trim();
      if (required && !v) { UI.toast(label + ' is required.', 'error'); return; }
      if ((m.money || []).indexOf(field) !== -1 && v !== '') {
        const p = U.parseRupees(v); if (p === null) { UI.toast(label + ' must be a valid amount.', 'error'); return; }
        v = p;
      }
      if (type === 'number' && v !== '') v = Number(v);
      data[field] = v;
    });
    Object.keys(m.defaults || {}).forEach(function (k) { if (data[k] === undefined || data[k] === '') data[k] = m.defaults[k]; });
    if (!existing) {
      data.id = U.uid('ADV'); data.createdAt = new Date().toISOString(); data.ts = data.createdAt;
      App.state.advanced[m.list] = adv(m.list).concat([data]);
      App.log('Data', 'Created ' + m.title, m.title, data.id, 'New record created.', co.id);
    } else Object.assign(existing, data);
    if (!App.save().ok) return true;
    UI.closeModal(); App.render(); UI.toast(existing ? 'Record updated.' : 'Record created.', 'success');
    return true;
  }

  function change(name, el) {
    const page = App.ui.page; const f = App.ui.adv[page];
    if (name === 'adv-status') { f.status = el.value; App.render(); return true; }
    return false;
  }
  function input(name, el) {
    const page = App.ui.page; const f = App.ui.adv[page];
    if (name === 'adv-search') { f.search = el.value; App.render(); return true; }
    return false;
  }

  const view = { render: render, click: click, change: change, input: input, submit: submit, MODULES: MODULES };
  global.AdvancedView = view;
  Object.keys(MODULES).forEach(function (k) { global[k + 'View'] = view; });
})(window);
