/* NexaHR Preview — Departments */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  function deptEmployees(companyId, deptId) {
    return (App.state.employees || []).filter(function (e) { return e.companyId === companyId && e.departmentId === deptId && !e.archived; });
  }
  function deptName(companyId, id) {
    const d = (App.state.departments || []).filter(function (x) { return x.companyId === companyId && x.id === id; })[0];
    return d ? d.name : '—';
  }
  function openModal(id) {
    const s = App.state, co = App.company(); if (!co) return;
    if (!App.guardWrite()) return;
    const d = id ? (s.departments || []).filter(function (x) { return x.id === id && x.companyId === co.id; })[0] : null;
    if (id && !d) { UI.toast('Department not found.', 'error'); return; }
    const emps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; });
    const v = d || { name: '', code: '', description: '', headEmployeeId: '' };
    const body = '<form id="dept-form" data-form="department-save" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(d ? d.id : '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="df-name">Department Name <em>*</em></label><input class="input" id="df-name" name="name" required maxlength="60" value="' + attr(v.name) + '" placeholder="e.g. Engineering"></div>' +
      '<div class="field"><label for="df-code">Department Code <em>*</em></label><input class="input" id="df-code" name="code" required maxlength="10" value="' + attr(v.code) + '" placeholder="e.g. ENG" style="text-transform:uppercase"></div>' +
      '<div class="field span-2"><label for="df-desc">Description</label><textarea class="textarea" id="df-desc" name="description" rows="3" maxlength="240" placeholder="What does this department own?">' + esc(v.description || '') + '</textarea></div>' +
      '<div class="field span-2"><label for="df-head">Department Head</label><select class="select" id="df-head" name="headEmployeeId"><option value="">Not assigned</option>' +
      emps.filter(function (e) { return e.departmentId === (d ? d.id : '') || !d; }).map(function (e) { return '<option value="' + attr(e.id) + '"' + (e.id === v.headEmployeeId ? ' selected' : '') + '>' + esc(e.name) + ' (' + esc(e.empCode) + ')</option>'; }).join('') +
      '</select><div class="field-hint">' + (d ? 'Only employees currently in this department are listed.' : 'Save the department first, then assign a head from its employees.') + '</div></div>' +
      '</div></form>';
    UI.openModal({
      title: d ? 'Edit Department' : 'Add Department', subtitle: co.name + ' · ' + co.id, size: 'md', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="dept-form" class="btn btn-primary">' + Icon('save', 16) + (d ? 'Save Department' : 'Create Department') + '</button>'
    });
  }

  function openView(id) {
    const s = App.state, co = App.company(); if (!co) return;
    const d = (s.departments || []).filter(function (x) { return x.id === id && x.companyId === co.id; })[0]; if (!d) return;
    const emps = deptEmployees(co.id, d.id);
    const head = emps.filter(function (e) { return e.id === d.headEmployeeId; })[0] || (s.employees || []).filter(function (e) { return e.id === d.headEmployeeId; })[0];
    const payroll = (s.payrollRecords || []).filter(function (r) { return r.companyId === co.id && r.departmentId === d.id; });
    const latest = {};
    payroll.forEach(function (r) { if (!latest[r.employeeId] || String(r.month) > String(latest[r.employeeId].month)) latest[r.employeeId] = r; });
    const avgNet = Object.keys(latest).length ? Math.round(U.sum(Object.keys(latest).map(function (k) { return latest[k].netPaise || 0; })) / Object.keys(latest).length) : 0;
    const body = '<div class="profile-hero"><div class="profile-hero-main"><span class="kpi-ico kpi-indigo" style="width:46px;height:46px;border-radius:12px">' + Icon('departments', 22) + '</span>' +
      '<div><div class="profile-title"><h3>' + esc(d.name) + '</h3>' + UI.demoBadge(d.isDemo) + '<span class="badge badge-blue">' + esc(d.code || '—') + '</span></div><p>' + esc(d.description || 'No description provided.') + '</p></div></div></div>' +
      '<div class="mini-stats mini-stats-4"><div><b>' + emps.length + '</b><span>Active employees</span></div><div><b>' + esc(head ? head.name : 'Not assigned') + '</b><span>Department head</span></div>' +
      '<div><b>' + esc(U.formatCompactINR(U.sum(emps.map(function (e) { return e.basicSalaryPaise || 0; })))) + '</b><span>Monthly basic (active)</span></div><div><b>' + esc(U.formatCompactINR(avgNet)) + '</b><span>Avg latest net pay</span></div></div>' +
      '<div class="form-section-title">' + Icon('users', 15) + 'Team members</div>' +
      (emps.length ? '<div class="table-wrap"><table class="table responsive"><thead><tr><th>Employee</th><th>Designation</th><th>Status</th><th>Basic Salary</th></tr></thead><tbody>' + emps.map(function (e) {
        return '<tr><td data-label="Employee"><div class="cell"><div class="entity-cell">' + UI.avatar(e.name, e.photo, 'sm') + '<div><div class="entity-name">' + esc(e.name) + '</div><div class="entity-sub mono">' + esc(e.empCode) + '</div></div></div></div></td>' +
          '<td data-label="Designation"><div class="cell">' + esc(e.designation || '—') + '</div></td><td data-label="Status"><div class="cell">' + UI.empBadge(e.status) + '</div></td><td data-label="Basic Salary"><div class="cell">' + esc(U.formatPaise(e.basicSalaryPaise)) + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="muted small">No active employees are assigned to this department.</div>');
    UI.openModal({
      title: 'Department Details', subtitle: co.name, size: 'lg', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>' + (App.can('manageDepartments') ? '<button type="button" class="btn btn-primary" data-action="dept-edit" data-id="' + attr(d.id) + '">' + Icon('edit', 15) + 'Edit Department</button>' : '')
    });
  }

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('Departments', 'Select or register a company workspace to manage departments.');
    const canManage = App.can('manageDepartments');
    const list = (s.departments || []).filter(function (d) { return d.companyId === co.id; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    const activeEmps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; });
    let h = '<div class="page"><div class="page-head"><div><h2>Departments</h2><p>Organise ' + esc(co.name) + ' into teams, assign department heads and review headcount.</p></div>' +
      '<div class="page-actions">' + (canManage ? '<button type="button" class="btn btn-primary" data-action="dept-add">' + Icon('plus', 16) + 'Add Department</button>' : '') + '</div></div>';
    if (!canManage) h += '<div style="margin-bottom:14px">' + UI.banner('info', 'eye', '<b>View-only access.</b> Your preview role can review departments but cannot create, edit or delete them.') + '</div>';
    h += '<div class="kpi-grid kpi-grid-3">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('departments', 19) + '</span></div><div class="kpi-value">' + list.length + '</div><div class="kpi-label">Departments</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('users', 19) + '</span></div><div class="kpi-value">' + activeEmps.length + '</div><div class="kpi-label">Active Employees</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-violet">' + Icon('wallet', 19) + '</span></div><div class="kpi-value">' + esc(U.formatCompactINR(U.sum(activeEmps.map(function (e) { return e.basicSalaryPaise || 0; })))) + '</div><div class="kpi-label">Monthly Basic Payroll</div></div></div>';
    if (!list.length) {
      h += '<div class="card">' + UI.empty('departments', 'No departments yet', 'Create departments such as Engineering, Sales or Finance before adding employees.', canManage ? '<button type="button" class="btn btn-primary" data-action="dept-add">' + Icon('plus', 16) + 'Add Department</button>' : '') + '</div>';
    } else {
      const maxCount = Math.max.apply(null, list.map(function (d) { return deptEmployees(co.id, d.id).length; }).concat([1]));
      h += '<div class="dept-grid">';
      list.forEach(function (d) {
        const emps = deptEmployees(co.id, d.id);
        const head = (s.employees || []).filter(function (e) { return e.id === d.headEmployeeId; })[0];
        const pct = Math.round((emps.length / maxCount) * 100);
        const salary = U.sum(emps.map(function (e) { return e.basicSalaryPaise || 0; }));
        h += '<div class="card dept-card"><div class="dept-head"><span class="kpi-ico kpi-indigo">' + Icon('departments', 19) + '</span><div><h3>' + esc(d.name) + ' ' + UI.demoBadge(d.isDemo) + '</h3><span class="badge badge-slate">' + esc(d.code || '—') + '</span></div>' +
          '<div class="table-actions">' + (canManage ? '<button type="button" class="icon-btn" title="Edit department" aria-label="Edit ' + attr(d.name) + '" data-action="dept-edit" data-id="' + attr(d.id) + '">' + Icon('edit', 15) + '</button>' : '') + '</div></div>' +
          '<p class="dept-desc">' + esc(d.description || 'No description provided.') + '</p>' +
          '<div class="dept-bar"><div class="progress"><span style="width:' + pct + '%"></span></div><span class="muted small">' + emps.length + ' employee' + (emps.length === 1 ? '' : 's') + '</span></div>' +
          '<div class="dept-meta"><div><span>Department Head</span><b>' + esc(head ? head.name : 'Not assigned') + '</b></div><div><span>Monthly Basic</span><b>' + esc(U.formatPaise(salary)) + '</b></div></div>' +
          '<div class="dept-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="dept-view" data-id="' + attr(d.id) + '">' + Icon('eye', 15) + 'View Details</button>' +
          (canManage ? '<button type="button" class="btn btn-ghost btn-sm dept-del" data-action="dept-delete" data-id="' + attr(d.id) + '">' + Icon('trash', 15) + 'Delete</button>' : '') + '</div></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'dept-add') { openModal(null); return true; }
    if (action === 'dept-edit') { openModal(el.dataset.id); return true; }
    if (action === 'dept-view') { openView(el.dataset.id); return true; }
    if (action === 'dept-delete') {
      const co = App.company(); const d = (App.state.departments || []).filter(function (x) { return x.id === el.dataset.id && co && x.companyId === co.id; })[0]; if (!d) return true;
      if (!App.guardWrite()) return true;
      const count = (App.state.employees || []).filter(function (e) { return e.departmentId === d.id; }).length;
      if (count > 0) { UI.toast('Cannot delete ' + d.name + ': ' + count + ' employee record' + (count === 1 ? ' is' : 's are') + ' linked to it. Move them to another department first.', 'error', 5500); return true; }
      UI.confirm({
        title: 'Delete ' + d.name + '?', tone: 'danger', icon: 'trash', confirmLabel: 'Delete department', requireText: 'DELETE', requireTextLabel: 'Type DELETE to confirm',
        message: '<p>The <b>' + esc(d.name) + '</b> department will be permanently removed from ' + esc(co.name) + '. It has no employees linked, so no employee records are affected.</p>',
        onConfirm: function () {
          App.state.departments = App.state.departments.filter(function (x) { return x.id !== d.id; });
          App.log('Department', 'Deleted department', 'Department', d.id, 'Deleted ' + d.name + ' (' + (d.code || '') + ') from ' + co.name + '.', co.id);
          if (!App.save().ok) return; App.render(); UI.toast(d.name + ' deleted.', 'success');
        }
      });
      return true;
    }
    return false;
  }

  function submit(name, form) {
    if (name !== 'department-save') return false;
    const s = App.state, co = App.company(); if (!co) return true;
    if (!App.guardWrite()) return true;
    const fd = new FormData(form); const id = String(fd.get('id') || '');
    const existing = id ? (s.departments || []).filter(function (d) { return d.id === id && d.companyId === co.id; })[0] : null;
    const v = {
      name: String(fd.get('name') || '').trim(), code: String(fd.get('code') || '').trim().toUpperCase(),
      description: String(fd.get('description') || '').trim(), headEmployeeId: String(fd.get('headEmployeeId') || '')
    };
    if (v.name.length < 2) { UI.toast('Department name must be at least 2 characters.', 'error'); return true; }
    if (!/^[A-Z0-9_-]{2,10}$/.test(v.code)) { UI.toast('Department code must be 2–10 characters (letters, numbers, hyphen or underscore).', 'error'); return true; }
    if ((s.departments || []).some(function (d) { return d.companyId === co.id && d.id !== id && (d.name.toLowerCase() === v.name.toLowerCase() || d.code === v.code); })) { UI.toast('A department with this name or code already exists in ' + co.name + '.', 'error'); return true; }
    if (v.headEmployeeId) {
      const head = (s.employees || []).filter(function (e) { return e.id === v.headEmployeeId && e.companyId === co.id && !e.archived; })[0];
      if (!head) { UI.toast('Select a valid department head from active employees.', 'error'); return true; }
      if (existing && head.departmentId !== existing.id) { UI.toast('The department head must belong to this department.', 'error'); return true; }
    }
    if (existing) {
      Object.assign(existing, v, { updatedAt: new Date().toISOString() });
      App.log('Department', 'Updated department', 'Department', existing.id, 'Updated ' + v.name + ' (' + v.code + ').', co.id);
      if (!App.save().ok) return true; UI.closeModal(); App.render(); UI.toast(v.name + ' updated.', 'success'); return true;
    }
    const dept = Object.assign({ id: U.uid('DEP'), companyId: co.id, isDemo: false, createdAt: new Date().toISOString() }, v, { headEmployeeId: '' });
    s.departments.push(dept);
    App.log('Department', 'Created department', 'Department', dept.id, 'Created ' + dept.name + ' (' + dept.code + ') in ' + co.name + '.', co.id);
    if (!App.save().ok) { s.departments.pop(); return true; }
    UI.closeModal(); App.render(); UI.toast(dept.name + ' department created.', 'success');
    return true;
  }

  global.DepartmentView = { render: render, click: click, submit: submit, deptName: deptName, deptEmployees: deptEmployees };
})(window);
