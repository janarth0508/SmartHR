/* NexaHR Preview — Salary structures: component builder with custom earnings & deductions */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const EARN_TYPES = [
    ['BASIC', 'Basic (employee basic salary)'], ['PERCENT_BASIC', '% of Basic'], ['FIXED', 'Fixed amount (₹)'], ['AUTO_OT', 'Overtime (auto from attendance)']
  ];
  const DED_TYPES = [
    ['STATUTORY', 'Statutory (auto PF / ESI / PT)'], ['AUTO_LOP', 'LOP (auto from attendance)'], ['FIXED', 'Fixed amount (₹)'], ['PERCENT_GROSS', '% of Gross'], ['PERCENT_BASIC', '% of Basic']
  ];
  const STAT_KEYS = ['PF', 'ESI', 'PT'];
  const EARN_TEMPLATES = [['HRA', 'House Rent Allowance (HRA)'], ['CONVEYANCE', 'Conveyance Allowance'], ['MEDICAL', 'Medical Allowance'], ['SPECIAL', 'Special Allowance'], ['INCENTIVES', 'Incentives'], ['BONUS', 'Bonus'], ['OVERTIME', 'Overtime'], ['CUSTOM', 'Custom Earnings']];
  const DED_TEMPLATES = [['TDS', 'TDS'], ['ADVANCE', 'Salary Advance'], ['LOAN', 'Loan Recovery'], ['OTHER', 'Other Deductions'], ['CUSTOM_DED', 'Custom Deduction']];

  function typeLabel(list, t) { const x = list.filter(function (i) { return i[0] === t; })[0]; return x ? x[1] : t; }
  function valueText(c, forEarn) {
    if (c.type === 'FIXED') return U.formatPaise(c.value || 0);
    if (c.type === 'PERCENT_BASIC' || c.type === 'PERCENT_GROSS') return (Number(c.value) || 0) + '%';
    return 'Auto';
  }
  function keyFrom(name, prefix) {
    const base = String(name || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 14) || 'CUSTOM';
    return (prefix || '') + base;
  }
  function unitFor(type) {
    if (type === 'FIXED') return '₹ / month';
    if (type === 'PERCENT_BASIC' || type === 'PERCENT_GROSS') return '%';
    return 'Auto';
  }
  function rowHtml(kind, c) {
    const isEarn = kind === 'earn'; const types = isEarn ? EARN_TYPES : DED_TYPES;
    const type = c.type || (isEarn ? 'FIXED' : 'FIXED');
    const auto = ['BASIC', 'AUTO_OT', 'STATUTORY', 'AUTO_LOP'].indexOf(type) !== -1;
    let val = '';
    if (c) { if (c.type === 'FIXED') val = U.paiseToPlain(c.value || 0); else if (c.type === 'PERCENT_BASIC' || c.type === 'PERCENT_GROSS') val = c.value || 0; }
    const typeOpts = types.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === type ? ' selected' : '') + '>' + esc(t[1]) + '</option>'; }).join('');
    return '<tr data-row="' + kind + '" data-key="' + attr(c && c.key || '') + '">' +
      '<td><input class="input input-sm" data-col="name" type="text" maxlength="50" value="' + attr(c && c.name || '') + '" placeholder="Component name" aria-label="Component name"></td>' +
      '<td><select class="select input-sm" data-col="type" data-change="struct-type-change" aria-label="Calculation type">' + typeOpts + '</select></td>' +
      '<td><div class="value-cell"><input class="input input-sm num-md" data-col="value" type="number" min="0" step="0.01" value="' + attr(val) + '"' + (auto ? ' disabled' : '') + ' aria-label="Component value"><span class="unit">' + esc(unitFor(type)) + '</span></div></td>' +
      '<td><button type="button" class="icon-btn icon-btn-danger" data-action="struct-remove-row" title="Remove component" aria-label="Remove component">' + Icon('trash', 15) + '</button></td></tr>';
  }
  function emptyRow(kind) { return rowHtml(kind, { name: '', type: 'FIXED', value: 0 }); }

  function openBuilder(id) {
    const s = App.state, co = App.company(); if (!co) return;
    if (!App.guardWrite()) return;
    const st = id ? (s.salaryStructures || []).filter(function (x) { return x.id === id && x.companyId === co.id; })[0] : null;
    if (id && !st) { UI.toast('Salary structure not found.', 'error'); return; }
    const v = st || { name: '', code: '', description: '', isDefault: false, earnings: [{ key: 'BASIC', name: 'Basic Salary', type: 'BASIC', value: 0 }, { key: 'HRA', name: 'House Rent Allowance (HRA)', type: 'PERCENT_BASIC', value: 40 }], deductions: [{ key: 'PF', name: 'Provident Fund (PF)', type: 'STATUTORY', value: 0 }, { key: 'LOP', name: 'LOP (Loss of Pay)', type: 'AUTO_LOP', value: 0 }] };
    const body = '<form id="struct-form" data-form="structure-save" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(st ? st.id : '') + '">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="stf-name">Structure Name <em>*</em></label><input class="input" id="stf-name" name="name" maxlength="60" required value="' + attr(v.name) + '" placeholder="e.g. Standard Structure"></div>' +
      '<div class="field"><label for="stf-code">Structure Code <em>*</em></label><input class="input" id="stf-code" name="code" maxlength="12" required value="' + attr(v.code) + '" placeholder="e.g. STD" style="text-transform:uppercase"></div>' +
      '<div class="field span-2"><label for="stf-desc">Description</label><input class="input" id="stf-desc" name="description" maxlength="180" value="' + attr(v.description || '') + '" placeholder="Who does this structure apply to?"></div>' +
      '<div class="field span-2"><label class="check"><input type="checkbox" name="isDefault" ' + (v.isDefault ? 'checked' : '') + '> Make this the default salary structure for new employees in ' + esc(co.name) + '</label></div></div>' +
      '<div class="builder-head"><div><div class="form-section-title" style="margin-top:0">' + Icon('trendingUp', 15) + 'Earnings</div><div class="muted small">Basic Salary is the employee’s Basic Salary field. Percentages use Basic; overtime is computed automatically from attendance minutes.</div></div>' +
      '<div class="builder-add"><select class="select input-sm" id="struct-earn-template" aria-label="Earnings template">' + EARN_TEMPLATES.map(function (t) { return '<option value="' + attr(t[0]) + '">' + esc(t[1]) + '</option>'; }).join('') + '</select><button type="button" class="btn btn-secondary btn-sm" data-action="struct-add-earn">' + Icon('plus', 14) + 'Add earning</button></div></div>' +
      '<div class="table-wrap"><table class="table builder-table"><thead><tr><th>Component Name</th><th>Calculation</th><th>Value</th><th></th></tr></thead><tbody id="struct-earn-rows">' + (v.earnings || []).map(function (c) { return rowHtml('earn', c); }).join('') + '</tbody></table></div>' +
      '<div class="builder-head"><div><div class="form-section-title" style="margin-top:0">' + Icon('trendingUp', 15) + 'Deductions</div><div class="muted small">Only one PF, ESI and PT component each is allowed. Statutory amounts come from the effective-dated statutory configuration.</div></div>' +
      '<div class="builder-add"><select class="select input-sm" id="struct-ded-template" aria-label="Deductions template">' + DED_TEMPLATES.map(function (t) { return '<option value="' + attr(t[0]) + '">' + esc(t[1]) + '</option>'; }).join('') + '</select><button type="button" class="btn btn-secondary btn-sm" data-action="struct-add-ded">' + Icon('plus', 14) + 'Add deduction</button></div></div>' +
      '<div class="table-wrap"><table class="table builder-table"><thead><tr><th>Component Name</th><th>Calculation</th><th>Value</th><th></th></tr></thead><tbody id="struct-ded-rows">' + (v.deductions || []).map(function (c) { return rowHtml('ded', c); }).join('') + '</tbody></table></div>' +
      '<div class="inline-note" style="margin-top:14px">' + Icon('info', 14) + ' Gross = total earnings. Net = Gross − total employee deductions. All amounts are calculated in integer paise (no floating-point rounding drift).</div></form>';
    UI.openModal({
      title: st ? 'Edit Salary Structure' : 'New Salary Structure', subtitle: co.name + ' · ' + co.id, size: 'xl', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="struct-form" class="btn btn-primary">' + Icon('save', 16) + (st ? 'Save Structure' : 'Create Structure') + '</button>'
    });
  }

  function addRow(kind) {
    const tplId = kind === 'earn' ? 'struct-earn-template' : 'struct-ded-template'; const tbody = document.getElementById(kind === 'earn' ? 'struct-earn-rows' : 'struct-ded-rows');
    if (!tbody) return;
    const tpl = (document.getElementById(tplId) || {}).value || 'CUSTOM';
    const label = (document.getElementById(tplId) || { selectedOptions: [{ textContent: 'Custom' }] }).selectedOptions[0].textContent;
    let type = 'FIXED';
    if (tpl === 'OVERTIME') type = 'AUTO_OT';
    const html = rowHtml(kind, { name: tpl === 'CUSTOM' || tpl === 'CUSTOM_DED' ? '' : label, type: type, value: 0 });
    tbody.insertAdjacentHTML('beforeend', html);
    const rows = tbody.querySelectorAll('tr'); const last = rows[rows.length - 1]; if (last) { const inp = last.querySelector('[data-col="name"]'); if (inp) inp.focus(); }
  }

  function collectRows(kind) {
    const tbody = document.getElementById(kind === 'earn' ? 'struct-earn-rows' : 'struct-ded-rows'); if (!tbody) return [];
    return Array.prototype.slice.call(tbody.querySelectorAll('tr')).map(function (tr) {
      return { key: tr.getAttribute('data-key') || '', name: String((tr.querySelector('[data-col="name"]') || {}).value || '').trim(), type: String((tr.querySelector('[data-col="type"]') || {}).value || ''), rawValue: String((tr.querySelector('[data-col="value"]') || {}).value || '') };
    });
  }
  function parseRows(rows, kind) {
    const errors = []; const out = []; const seenKeys = {}; const usedStat = {};
    rows.forEach(function (r, i) {
      const label = (kind === 'earn' ? 'Earning' : 'Deduction') + ' row ' + (i + 1);
      if (!r.name) { errors.push(label + ': component name is required.'); return; }
      if (r.name.length < 2 || r.name.length > 50) { errors.push(label + ': name must be 2–50 characters.'); return; }
      let key = r.key;
      if (!key) {
        key = r.type === 'STATUTORY' ? (r.name.toUpperCase().indexOf('PROVIDENT') !== -1 || r.name.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').indexOf('PF') !== -1 ? 'PF' : (r.name.toUpperCase().indexOf('ESI') !== -1 || r.name.toUpperCase().indexOf('STATE INSURANCE') !== -1 ? 'ESI' : (r.name.toUpperCase().indexOf('PROFESSIONAL') !== -1 || r.name.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').indexOf('PT') !== -1 ? 'PT' : keyFrom(r.name)))) : keyFrom(r.name);
        if (kind === 'earn' && r.type === 'BASIC') key = 'BASIC';
        if (kind === 'earn' && r.type === 'AUTO_OT') key = 'OVERTIME';
      }
      if (seenKeys[key]) { errors.push(label + ': duplicate component key ' + key + ' — use distinct component names.'); return; }
      seenKeys[key] = true;
      if (kind === 'ded' && r.type === 'STATUTORY') {
        if (STAT_KEYS.indexOf(key) === -1) { errors.push('Statutory deduction “' + r.name + '” must be PF, ESI or Professional Tax. Choose the matching name or use another calculation type.'); return; }
        if (usedStat[key]) { errors.push('Only one ' + key + ' statutory deduction is allowed.'); return; }
        usedStat[key] = true;
      }
      let value = 0;
      if (r.type === 'FIXED') { const p = U.parseRupees(r.rawValue); if (p === null || p < 0) { errors.push(label + ' (' + r.name + '): enter a valid non-negative rupee amount (max 2 decimals).'); return; } value = p; }
      else if (r.type === 'PERCENT_BASIC' || r.type === 'PERCENT_GROSS') { const p = Number(r.rawValue); if (!isFinite(p) || p < 0 || p > 100) { errors.push(label + ' (' + r.name + '): percentage must be between 0 and 100.'); return; } value = Math.round(p * 100) / 100; }
      out.push({ key: key, name: r.name, type: r.type, value: value });
    });
    if (kind === 'earn') {
      const basics = out.filter(function (c) { return c.type === 'BASIC' || c.key === 'BASIC'; });
      if (basics.length !== 1) errors.push('Earnings must include exactly one Basic Salary component (calculation = Basic).');
      if (!out.length) errors.push('Add at least one earning component.');
    }
    return { rows: out, errors: errors };
  }

  function assignedEmployees(co, stId) {
    return (App.state.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived && e.structureId === stId; });
  }

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('Salary Structures', 'Select or register a company workspace to manage salary structures.');
    const canManage = App.can('manageStructures');
    const list = (s.salaryStructures || []).filter(function (x) { return x.companyId === co.id; }).sort(function (a, b) { return (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || a.name.localeCompare(b.name); });
    const activeEmps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; });
    let h = '<div class="page"><div class="page-head"><div><h2>Salary Structures</h2><p>Define earnings and deductions for ' + esc(co.name) + '. Each employee is linked to one structure.</p></div>' +
      '<div class="page-actions">' + (canManage ? '<button type="button" class="btn btn-primary" data-action="struct-add">' + Icon('plus', 16) + 'New Salary Structure</button>' : '') + '</div></div>';
    if (!canManage) h += UI.banner('info', 'eye', '<b>View-only access.</b> Your preview role can review salary structures but cannot edit them.');
    h += '<div class="kpi-grid kpi-grid-3">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('structure', 19) + '</span></div><div class="kpi-value">' + list.length + '</div><div class="kpi-label">Salary Structures</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('users', 19) + '</span></div><div class="kpi-value">' + activeEmps.length + '</div><div class="kpi-label">Employees Assigned</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-violet">' + Icon('checkCircle', 19) + '</span></div><div class="kpi-value" style="font-size:20px">' + esc((list.filter(function (x) { return x.isDefault; })[0] || { name: 'None' }).name) + '</div><div class="kpi-label">Default Structure</div></div></div>';
    if (!list.length) {
      h += '<div class="card">' + UI.empty('structure', 'No salary structures yet', 'Create a salary structure with Basic, HRA, allowances, PF, ESI and other components to process payroll.', canManage ? '<button type="button" class="btn btn-primary" data-action="struct-add">' + Icon('plus', 16) + 'New Salary Structure</button>' : '') + '</div>';
    } else {
      h += '<div class="struct-grid">';
      list.forEach(function (st) {
        const emps = assignedEmployees(co, st.id);
        const basic = emps.reduce(function (a, e) { return a + (e.basicSalaryPaise || 0); }, 0);
        h += '<div class="card struct-card"><div class="card-head"><div><div class="struct-title"><h3>' + esc(st.name) + '</h3>' + UI.demoBadge(st.isDemo) + (st.isDefault ? '<span class="badge badge-blue">Default</span>' : '') + '</div><p><span class="mono">' + esc(st.code) + '</span> · ' + esc(st.description || 'No description') + '</p></div>' +
          '<div class="table-actions">' + (canManage ? '<button type="button" class="icon-btn" title="Edit structure" aria-label="Edit ' + attr(st.name) + '" data-action="struct-edit" data-id="' + attr(st.id) + '">' + Icon('edit', 15) + '</button>' : '') + '</div></div><div class="card-body">' +
          '<div class="struct-cols"><div><div class="struct-col-title">' + Icon('trendingUp', 14) + 'Earnings (' + (st.earnings || []).length + ')</div><ul class="comp-list">' + (st.earnings || []).map(function (c) { return '<li><span>' + esc(c.name) + '</span><b>' + esc(valueText(c, true)) + '</b></li>'; }).join('') + '</ul></div>' +
          '<div><div class="struct-col-title">' + Icon('wallet', 14) + 'Deductions (' + (st.deductions || []).length + ')</div><ul class="comp-list">' + (st.deductions || []).map(function (c) { return '<li><span>' + esc(c.name) + '</span><b>' + esc(valueText(c, false)) + '</b></li>'; }).join('') + '</ul></div></div>' +
          '<div class="struct-foot"><div class="struct-stat"><span>Employees</span><b>' + emps.length + '</b></div><div class="struct-stat"><span>Total Basic</span><b>' + esc(U.formatCompactINR(basic)) + '</b></div><div class="struct-stat"><span>Components</span><b>' + ((st.earnings || []).length + (st.deductions || []).length) + '</b></div></div>' +
          '<div class="struct-actions">' + (st.isDefault ? '<span class="badge badge-blue">' + Icon('checkCircle', 12) + ' Default structure</span>' : (canManage ? '<button type="button" class="btn btn-secondary btn-sm" data-action="struct-set-default" data-id="' + attr(st.id) + '">' + Icon('checkCircle', 15) + 'Set as Default</button>' : '')) +
          '<span class="bulk-spacer"></span>' + (canManage ? '<button type="button" class="btn btn-ghost btn-sm dept-del" data-action="struct-delete" data-id="' + attr(st.id) + '">' + Icon('trash', 15) + 'Delete</button>' : '') + '</div>' +
          '</div></div>';
      });
      h += '</div>';
    }
    h += '<div style="margin-top:18px">' + UI.banner('warn', 'info', '<b>Payroll formula:</b> Gross = Basic + HRA + Conveyance + Medical + Special + Incentives + Bonus + Overtime (as configured). Net = Gross − employee deductions. LOP is calculated on regular earnings (excluding incentives, bonus and overtime). Statutory rates are demo assumptions.') + '</div>';
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'struct-add') { openBuilder(null); return true; }
    if (action === 'struct-edit') { openBuilder(el.dataset.id); return true; }
    if (action === 'struct-add-earn') { addRow('earn'); return true; }
    if (action === 'struct-add-ded') { addRow('ded'); return true; }
    if (action === 'struct-remove-row') { const tr = el.closest('tr'); if (tr) tr.parentNode.removeChild(tr); return true; }
    if (action === 'struct-set-default') {
      const co = App.company(); const st = (App.state.salaryStructures || []).filter(function (x) { return x.id === el.dataset.id && co && x.companyId === co.id; })[0]; if (!st || !App.guardWrite()) return true;
      App.state.salaryStructures.forEach(function (x) { if (x.companyId === co.id) x.isDefault = (x.id === st.id); });
      App.log('Salary Structure', 'Set default salary structure', 'Salary structure', st.id, st.name + ' is now the default structure for ' + co.name + '.', co.id);
      if (!App.save().ok) return true; App.render(); UI.toast(st.name + ' is now the default salary structure.', 'success'); return true;
    }
    if (action === 'struct-delete') {
      const co = App.company(); const s = App.state; const st = (s.salaryStructures || []).filter(function (x) { return x.id === el.dataset.id && co && x.companyId === co.id; })[0]; if (!st || !App.guardWrite()) return true;
      const assigned = assignedEmployees(co, st.id);
      if (assigned.length) { UI.toast('Cannot delete ' + st.name + ': ' + assigned.length + ' active employee' + (assigned.length === 1 ? ' is' : 's are') + ' assigned to it. Reassign them first.', 'error', 5500); return true; }
      const companyStructs = (s.salaryStructures || []).filter(function (x) { return x.companyId === co.id; });
      if (companyStructs.length <= 1) { UI.toast('At least one salary structure is required per company. Keep this structure or create another first.', 'error'); return true; }
      UI.confirm({
        title: 'Delete ' + st.name + '?', tone: 'danger', icon: 'trash', confirmLabel: 'Delete structure', requireText: 'DELETE', requireTextLabel: 'Type DELETE to confirm',
        message: '<p>This removes <b>' + esc(st.name) + '</b> and its ' + ((st.earnings || []).length + (st.deductions || []).length) + ' components. Locked payroll history keeps its own salary snapshots and is not affected.</p>',
        onConfirm: function () {
          s.salaryStructures = s.salaryStructures.filter(function (x) { return x.id !== st.id; });
          if (st.isDefault) { const rest = s.salaryStructures.filter(function (x) { return x.companyId === co.id; }); if (rest[0]) rest[0].isDefault = true; }
          App.log('Salary Structure', 'Deleted salary structure', 'Salary structure', st.id, 'Deleted ' + st.name + ' from ' + co.name + '.', co.id);
          if (!App.save().ok) return; App.render(); UI.toast(st.name + ' deleted.', 'success');
        }
      });
      return true;
    }
    return false;
  }

  function change(name, el) {
    if (name === 'struct-type-change') {
      const tr = el.closest('tr'); if (!tr) return true; const type = el.value;
      const inp = tr.querySelector('[data-col="value"]'); const unit = tr.querySelector('.unit');
      const auto = ['BASIC', 'AUTO_OT', 'STATUTORY', 'AUTO_LOP'].indexOf(type) !== -1;
      if (inp) { inp.disabled = auto; if (auto) inp.value = 0; }
      if (unit) unit.textContent = unitFor(type);
      if (type === 'BASIC' && tr.getAttribute('data-row') === 'earn') { const n = tr.querySelector('[data-col="name"]'); if (n && !n.value) n.value = 'Basic Salary'; }
      return true;
    }
    return false;
  }

  function submit(name, form) {
    if (name !== 'structure-save') return false;
    const s = App.state, co = App.company(); if (!co) return true;
    if (!App.guardWrite(true)) return true;
    const fd = new FormData(form); const id = String(fd.get('id') || '');
    const existing = id ? (s.salaryStructures || []).filter(function (x) { return x.id === id && x.companyId === co.id; })[0] : null;
    const nm = String(fd.get('name') || '').trim(), code = String(fd.get('code') || '').trim().toUpperCase();
    function fail(m) { UI.toast(m, 'error', 5500); return true; }
    if (nm.length < 2) return fail('Structure name must be at least 2 characters.');
    if (!/^[A-Z0-9_-]{2,12}$/.test(code)) return fail('Structure code must be 2–12 characters (letters, numbers, hyphen or underscore).');
    if ((s.salaryStructures || []).some(function (x) { return x.companyId === co.id && x.id !== id && (x.name.toLowerCase() === nm.toLowerCase() || x.code === code); })) return fail('Another structure in this company already uses this name or code.');
    const earn = parseRows(collectRows('earn'), 'earn'); const ded = parseRows(collectRows('ded'), 'ded');
    if (earn.errors.length) return fail(earn.errors[0]);
    if (ded.errors.length) return fail(ded.errors[0]);
    if (!earn.rows.length) return fail('Add at least one earning component.');
    const data = { name: nm, code: code, description: String(fd.get('description') || '').trim(), isDefault: !!fd.get('isDefault'), earnings: earn.rows, deductions: ded.rows, updatedAt: new Date().toISOString() };
    if (data.isDefault) (s.salaryStructures || []).forEach(function (x) { if (x.companyId === co.id) x.isDefault = false; });
    if (existing) {
      const backup = U.deepClone(existing); Object.assign(existing, data); existing.isDefault = data.isDefault || existing.isDefault;
      if (!(s.salaryStructures || []).some(function (x) { return x.companyId === co.id && x.isDefault; })) existing.isDefault = true;
      App.log('Salary Structure', 'Updated salary structure', 'Salary structure', existing.id, 'Updated ' + nm + ' (' + code + '): ' + earn.rows.length + ' earnings, ' + ded.rows.length + ' deductions.', co.id);
      if (!App.save().ok) { Object.keys(backup).forEach(function (k) { existing[k] = backup[k]; }); return true; }
      UI.closeModal(); App.render(); UI.toast(nm + ' updated.', 'success'); return true;
    }
    const isFirst = !(s.salaryStructures || []).some(function (x) { return x.companyId === co.id; });
    const st = Object.assign({ id: U.uid('STR'), companyId: co.id, isDemo: false, createdAt: new Date().toISOString() }, data, { isDefault: data.isDefault || isFirst });
    s.salaryStructures.push(st);
    App.log('Salary Structure', 'Created salary structure', 'Salary structure', st.id, 'Created ' + nm + ' (' + code + '): ' + earn.rows.length + ' earnings, ' + ded.rows.length + ' deductions.', co.id);
    if (!App.save().ok) { s.salaryStructures.pop(); return true; }
    UI.closeModal(); App.render(); UI.toast(nm + ' created.', 'success');
    return true;
  }

  global.StructureView = { render: render, click: click, change: change, submit: submit, keyFrom: keyFrom };
})(window);
