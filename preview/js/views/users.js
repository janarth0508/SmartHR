/* NexaHR Preview — Company workspace user management */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const ROLES = [
    ['COMPANY_ADMIN', 'Company Admin', 'Full control of the company workspace: employees, payroll, users, settings and statutory toggles.'],
    ['HR_ADMIN', 'HR Admin', 'Manages employees, departments, attendance and leave. Views payroll and reports without processing.'],
    ['PAYROLL_ADMIN', 'Payroll Admin', 'Manages salary structures, processes payroll, reviews, approves, locks and generates payslips.'],
    ['ACCOUNTS', 'Accounts', 'Views payroll, PF & ESI, payslips and financial reports. Download and export access only.'],
    ['MANAGER', 'Manager', 'Views team employees and reports; can mark attendance and review/approve leave requests.'],
    ['EMPLOYEE', 'Employee', 'Self-service preview: own profile summary, attendance, leave requests and payslips.']
  ];
  const ROLE_LABEL = {}; ROLES.forEach(function (r) { ROLE_LABEL[r[0]] = r[1]; });
  const ROLE_TONE = { COMPANY_ADMIN: 'violet', HR_ADMIN: 'blue', PAYROLL_ADMIN: 'teal', ACCOUNTS: 'amber', MANAGER: 'indigo', EMPLOYEE: 'slate' };
  const USER_TONE = { ACTIVE: 'green', INVITED: 'amber', SUSPENDED: 'red' };
  const USER_LABEL = { ACTIVE: 'Active', INVITED: 'Invited', SUSPENDED: 'Suspended' };
  function planOf(co) { return (App.state.plans || []).filter(function (p) { return p.id === co.planId; })[0] || null; }
  function companyUsers(co) { return (App.state.users || []).filter(function (u) { return !u.platformLevel && u.companyId === co.id; }); }
  function seatLimit(co) { const p = planOf(co); return p ? Math.max(1, Number(p.userLimit) || 1) : 5; }

  function openModal(id) {
    const co = App.company(); if (!co || !App.guardWrite()) return;
    const u = id ? companyUsers(co).filter(function (x) { return x.id === id; })[0] : null;
    if (id && !u) { UI.toast('User not found in this workspace.', 'error'); return; }
    const v = u || { name: '', email: '', role: 'EMPLOYEE', status: 'ACTIVE' };
    const body = '<form id="user-form" data-form="user-save" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(u ? u.id : '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="uf-name">Full Name <em>*</em></label><input class="input" id="uf-name" name="name" required maxlength="80" value="' + attr(v.name) + '" placeholder="e.g. Priya Sharma"></div>' +
      '<div class="field"><label for="uf-email">Email Address <em>*</em></label><input class="input" id="uf-email" name="email" type="email" required maxlength="120" value="' + attr(v.email) + '" placeholder="name@company.com"></div>' +
      '<div class="field"><label for="uf-role">Workspace Role <em>*</em></label><select class="select" id="uf-role" name="role">' + ROLES.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === v.role ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="uf-status">Account Status <em>*</em></label><select class="select" id="uf-status" name="status">' + ['ACTIVE', 'INVITED', 'SUSPENDED'].map(function (s) { return '<option value="' + s + '"' + (s === v.status ? ' selected' : '') + '>' + esc(USER_LABEL[s]) + '</option>'; }).join('') + '</select></div>' +
      '</div><div class="inline-note" style="margin-top:12px">' + Icon('info', 14) + ' In this browser preview, sign-in is simulated by the “View as role” selector — no real invitation email or password is sent. In production, invitations are tokenised, emailed, and passwords are hashed and verified on the server.</div>' +
      '<div class="form-section-title">' + Icon('shield', 15) + 'Role permissions reference</div><div class="role-matrix">' + ROLES.map(function (r) { return '<div class="role-row"><span class="badge badge-' + (ROLE_TONE[r[0]] || 'slate') + '">' + esc(r[1]) + '</span><span>' + esc(r[2]) + '</span></div>'; }).join('') + '</div></form>';
    UI.openModal({
      title: u ? 'Edit Workspace User' : 'Add Workspace User', subtitle: co.name + ' · ' + companyUsers(co).length + ' / ' + seatLimit(co) + ' seats on ' + (planOf(co) ? planOf(co).name : 'current') + ' plan', size: 'lg', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="user-form" class="btn btn-primary">' + Icon('save', 16) + (u ? 'Save User' : 'Add User') + '</button>'
    });
  }

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('User Management', 'Select or register a company workspace to manage users.');
    const f = App.ui.users; const canManage = App.can('manageUsers');
    const all = companyUsers(co); const limit = seatLimit(co); const plan = planOf(co);
    const usedSeats = all.filter(function (u) { return u.status !== 'SUSPENDED'; }).length;
    const list = all.filter(function (u) {
      if (f.role && u.role !== f.role) return false;
      if (f.status && u.status !== f.status) return false;
      if (f.search) { const q = f.search.toLowerCase(); if ([u.name, u.email, ROLE_LABEL[u.role] || u.role].join(' ').toLowerCase().indexOf(q) === -1) return false; }
      return true;
    }).sort(function (a, b) { return String(a.createdAt || a.joinedAt || '').localeCompare(String(b.createdAt || b.joinedAt || '')); });
    const pct = Math.min(100, Math.round((usedSeats / Math.max(1, limit)) * 100));
    let h = '<div class="page"><div class="page-head"><div><h2>User Management</h2><p>Workspace accounts and role assignments for ' + esc(co.name) + '. Company users can only access this company’s data.</p></div>' +
      '<div class="page-actions">' + (canManage ? '<button type="button" class="btn btn-primary" data-action="user-add">' + Icon('userPlus', 16) + 'Add User</button>' : '') + '</div></div>';
    if (!canManage) h += UI.banner('info', 'eye', '<b>View-only access.</b> Only the Company Admin (or Platform Super Admin) can add, edit or deactivate workspace users.');
    h += '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('usersCog', 19) + '</span></div><div class="kpi-value">' + all.length + '</div><div class="kpi-label">Workspace Users</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('checkCircle', 19) + '</span></div><div class="kpi-value">' + all.filter(function (u) { return u.status === 'ACTIVE'; }).length + '</div><div class="kpi-label">Active Users</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-violet">' + Icon('plans', 19) + '</span></div><div class="kpi-value">' + usedSeats + ' / ' + limit + '</div><div class="kpi-label">Seats Used · ' + esc(plan ? plan.name : 'Plan') + '</div><div class="progress progress-' + (pct >= 90 ? 'rose' : 'blue') + '" style="margin-top:8px"><span style="width:' + pct + '%"></span></div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-amber">' + Icon('shield', 19) + '</span></div><div class="kpi-value">' + all.filter(function (u) { return u.status === 'INVITED'; }).length + '</div><div class="kpi-label">Invited (Not Yet Active)</div></div></div>';
    h += '<div class="toolbar"><div class="search-box">' + Icon('search', 16) + '<input class="input" id="user-search" data-input="user-search" placeholder="Search name, email or role…" value="' + attr(f.search || '') + '" aria-label="Search users"></div>' +
      '<select class="select toolbar-select" data-change="user-role-filter" aria-label="Filter by role"><option value="">All roles</option>' + ROLES.map(function (r) { return '<option value="' + r[0] + '"' + (f.role === r[0] ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join('') + '</select>' +
      '<select class="select toolbar-select" data-change="user-status-filter" aria-label="Filter by status"><option value="">All statuses</option>' + ['ACTIVE', 'INVITED', 'SUSPENDED'].map(function (st) { return '<option value="' + st + '"' + (f.status === st ? ' selected' : '') + '>' + esc(USER_LABEL[st]) + '</option>'; }).join('') + '</select>' +
      '<span class="toolbar-count">' + list.length + ' of ' + all.length + ' users</span></div>';
    if (!list.length) h += '<div class="card">' + UI.empty('usersCog', all.length ? 'No users match these filters' : 'No workspace users yet', all.length ? 'Try another search, role or status filter.' : 'Add a Company Admin, HR Admin, Payroll Admin or other users to collaborate in this workspace.', all.length ? '' : (canManage ? '<button type="button" class="btn btn-primary" data-action="user-add">' + Icon('userPlus', 16) + 'Add User</button>' : '')) + '</div>';
    else {
      h += '<div class="table-wrap"><table class="table responsive"><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Data Scope</th><th style="text-align:right">Actions</th></tr></thead><tbody>';
      list.forEach(function (u) {
        h += '<tr><td data-label="User"><div class="cell"><div class="entity-cell">' + UI.avatar(u.name, '', 'sm') + '<div><div class="entity-name">' + esc(u.name) + ' ' + UI.demoBadge(u.isDemo) + '</div><div class="entity-sub">' + esc(u.email) + '</div></div></div></div></td>' +
          '<td data-label="Role"><div class="cell"><span class="badge badge-' + (ROLE_TONE[u.role] || 'slate') + '">' + esc(ROLE_LABEL[u.role] || u.role) + '</span></div></td>' +
          '<td data-label="Status"><div class="cell">' + UI.badge(USER_LABEL[u.status] || u.status, USER_TONE[u.status] || 'slate') + '</div></td>' +
          '<td data-label="Joined"><div class="cell">' + esc(U.dateLabel((u.joinedAt || u.createdAt || '').slice(0, 10))) + '</div></td>' +
          '<td data-label="Data Scope"><div class="cell"><div class="sub" style="margin-top:0">' + Icon('shield', 12) + ' ' + esc(co.id) + ' only</div></div></td>' +
          '<td data-label="Actions"><div class="cell cell-actions"><div class="table-actions">' + (canManage ? '<button type="button" class="icon-btn" title="Edit user" aria-label="Edit ' + attr(u.name) + '" data-action="user-edit" data-id="' + attr(u.id) + '">' + Icon('edit', 15) + '</button>' +
            '<button type="button" class="btn btn-xs ' + (u.status === 'SUSPENDED' ? 'btn-soft' : 'btn-danger-soft') + '" data-action="user-toggle" data-id="' + attr(u.id) + '">' + (u.status === 'SUSPENDED' ? 'Activate' : 'Deactivate') + '</button>' : '<span class="muted small">—</span>') + '</div></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3>Role Permission Reference</h3><p>Seven roles are defined for NexaHR. In production every API route checks role permissions and company scope on the server.</p></div></div><div class="card-body"><div class="role-grid">' +
      [['Platform Super Admin', 'Platform-wide', 'Manages companies, subscription plans, platform audit logs, platform settings and effective-dated statutory configurations. Does not belong to a single company workspace.', 'violet']].concat(ROLES.map(function (r) { return [r[1], r[0], r[2], ROLE_TONE[r[0]]]; })).map(function (r) {
        return '<div class="role-card"><div><span class="badge badge-' + r[3] + '">' + esc(r[0]) + '</span><span class="mono small muted">' + esc(r[1]) + '</span></div><p>' + esc(r[2]) + '</p></div>';
      }).join('') + '</div></div></div></div>';
    return h;
  }

  function click(action, el) {
    const co = App.company(); if (!co) return true;
    if (action === 'user-add') { openModal(null); return true; }
    if (action === 'user-edit') { openModal(el.dataset.id); return true; }
    if (action === 'user-toggle') {
      if (!App.guardWrite()) return true;
      const u = companyUsers(co).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!u) return true;
      const users = companyUsers(co); const deactivating = u.status !== 'SUSPENDED';
      if (deactivating) {
        if (u.role === 'COMPANY_ADMIN' && u.status === 'ACTIVE' && users.filter(function (x) { return x.role === 'COMPANY_ADMIN' && x.status === 'ACTIVE' && x.id !== u.id; }).length === 0) { UI.toast('Cannot deactivate the last active Company Admin. Promote another active user to Company Admin first.', 'error', 5500); return true; }
        UI.confirm({
          title: 'Deactivate ' + u.name + '?', tone: 'danger', icon: 'lock', confirmLabel: 'Deactivate user',
          message: '<p><b>' + esc(u.name) + '</b> (' + esc(ROLE_LABEL[u.role] || u.role) + ') will no longer be able to sign in to ' + esc(co.name) + '. Their seat is freed for another user. Historical audit entries remain intact.</p>',
          onConfirm: function () {
            u.status = 'SUSPENDED'; u.updatedAt = new Date().toISOString();
            App.log('User', 'Deactivated workspace user', 'User', u.id, 'Deactivated ' + u.name + ' (' + (ROLE_LABEL[u.role] || u.role) + ') in ' + co.name + '.', co.id);
            if (!App.save().ok) return; App.render(); UI.toast(u.name + ' deactivated. The seat is now available.', 'success');
          }
        });
      } else {
        const used = companyUsers(co).filter(function (x) { return x.status !== 'SUSPENDED'; }).length;
        if (used >= seatLimit(co)) { UI.toast('Cannot reactivate: user seat limit (' + seatLimit(co) + ') reached on the ' + (planOf(co) ? planOf(co).name : 'current') + ' plan. Deactivate another user or upgrade the plan.', 'error', 5500); return true; }
        u.status = 'ACTIVE'; u.updatedAt = new Date().toISOString();
        App.log('User', 'Activated workspace user', 'User', u.id, 'Reactivated ' + u.name + ' in ' + co.name + '.', co.id);
        if (!App.save().ok) return true; App.render(); UI.toast(u.name + ' reactivated.', 'success');
      }
      return true;
    }
    return false;
  }
  function change(name, el) {
    if (name === 'user-role-filter') { App.ui.users.role = el.value; App.render(); return true; }
    if (name === 'user-status-filter') { App.ui.users.status = el.value; App.render(); return true; }
    return false;
  }
  function input(name, el) { if (name === 'user-search') { App.ui.users.search = el.value; App.render(); return true; } return false; }

  function submit(name, form) {
    if (name !== 'user-save') return false;
    const s = App.state, co = App.company(); if (!co) return true;
    if (!App.guardWrite(true)) return true;
    const fd = new FormData(form); const id = String(fd.get('id') || '');
    const existing = id ? companyUsers(co).filter(function (u) { return u.id === id; })[0] : null;
    const v = { name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim().toLowerCase(), role: String(fd.get('role') || ''), status: String(fd.get('status') || 'ACTIVE') };
    function fail(m) { UI.toast(m, 'error', 5500); return true; }
    if (v.name.length < 2) return fail('User name is required (at least 2 characters).');
    if (!U.isEmail(v.email)) return fail('Enter a valid email address.');
    if (!ROLE_LABEL[v.role]) return fail('Select a valid workspace role.');
    if (['ACTIVE', 'INVITED', 'SUSPENDED'].indexOf(v.status) === -1) return fail('Select a valid account status.');
    if ((s.users || []).some(function (u) { return u.email.toLowerCase() === v.email && u.id !== id; })) return fail('This email is already used by another platform user. Each user needs a unique email.');
    const users = companyUsers(co); const limit = seatLimit(co);
    const usedExcluding = users.filter(function (u) { return u.status !== 'SUSPENDED' && u.id !== id; }).length;
    if (v.status !== 'SUSPENDED' && usedExcluding >= limit) return fail('User seat limit reached (' + limit + ' on the ' + (planOf(co) ? planOf(co).name : 'current') + ' plan). Deactivate another user or assign a larger plan.');
    if (existing) {
      if (existing.role === 'COMPANY_ADMIN' && existing.status === 'ACTIVE' && (v.role !== 'COMPANY_ADMIN' || v.status !== 'ACTIVE')) {
        const otherAdmins = users.filter(function (u) { return u.id !== existing.id && u.role === 'COMPANY_ADMIN' && u.status === 'ACTIVE'; }).length;
        if (otherAdmins === 0) return fail('At least one active Company Admin is required. Promote another active user to Company Admin first.');
      }
      const old = existing.role + '/' + existing.status;
      Object.assign(existing, v, { updatedAt: new Date().toISOString() });
      App.log('User', 'Updated workspace user', 'User', existing.id, 'Updated ' + v.name + ' (' + v.email + '): ' + (ROLE_LABEL[v.role]) + ', ' + USER_LABEL[v.status] + ' (was ' + old + ').', co.id);
      if (!App.save().ok) return true; UI.closeModal(); App.render(); UI.toast(v.name + ' updated.', 'success'); return true;
    }
    const user = Object.assign({ id: U.uid('USR'), platformLevel: false, companyId: co.id, joinedAt: new Date().toISOString(), isDemo: false, createdAt: new Date().toISOString() }, v);
    s.users.push(user);
    App.log('User', 'Added workspace user', 'User', user.id, 'Added ' + v.name + ' (' + v.email + ') as ' + ROLE_LABEL[v.role] + ' in ' + co.name + '.', co.id);
    if (!App.save().ok) { s.users.pop(); return true; }
    UI.closeModal(); App.render(); UI.toast(v.name + ' added as ' + ROLE_LABEL[v.role] + '.', 'success');
    return true;
  }

  global.UsersView = { render: render, click: click, change: change, input: input, submit: submit, ROLES: ROLES, ROLE_LABEL: ROLE_LABEL };
})(window);
