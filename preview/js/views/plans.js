/* NexaHR Preview — Subscription plan management */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  function planStats(plan) {
    const s = App.state;
    const cos = (s.companies || []).filter(function (c) { return c.planId === plan.id; });
    const active = cos.filter(function (c) { return c.status === 'ACTIVE'; });
    return { total: cos.length, active: active.length, trial: cos.filter(function (c) { return c.status === 'TRIAL'; }).length, mrr: active.length * (Number(plan.priceMonthlyPaise) || 0) };
  }
  function planName(id) { const p = (App.state.plans || []).filter(function (x) { return x.id === id; })[0]; return p ? p.name : '—'; }

  function openPlanModal(id) {
    const s = App.state; const p = id ? (s.plans || []).filter(function (x) { return x.id === id; })[0] : null;
    if (id && !p) { UI.toast('Plan not found.', 'error'); return; }
    const v = p || { name: '', code: '', tagline: '', priceMonthlyPaise: 0, priceAnnualPaise: 0, employeeLimit: 25, userLimit: 5, storageMb: 2048, trialDays: 14, features: [], active: true, popular: false };
    const featuresText = (v.features || []).join('\n');
    const body = '<form id="plan-form" data-form="plan-save" novalidate autocomplete="off"><input type="hidden" name="id" value="' + attr(p ? p.id : '') + '">' +
      '<div class="form-section-title">' + Icon('plans', 15) + 'Plan details</div><div class="form-grid">' +
      '<div class="field"><label for="pf-name">Plan Name <em>*</em></label><input class="input" id="pf-name" name="name" required maxlength="50" value="' + attr(v.name) + '" placeholder="e.g. Professional"></div>' +
      '<div class="field"><label for="pf-code">Plan Code <em>*</em></label><input class="input" id="pf-code" name="code" required maxlength="24" value="' + attr(v.code) + '" placeholder="e.g. PROFESSIONAL" ' + (p ? 'disabled' : '') + ' style="text-transform:uppercase"><div class="field-hint">' + (p ? 'Plan code cannot be changed once created.' : 'Uppercase letters, numbers and underscores only.') + '</div></div>' +
      '<div class="field span-2"><label for="pf-tagline">Short Tagline</label><input class="input" id="pf-tagline" name="tagline" maxlength="100" value="' + attr(v.tagline) + '" placeholder="Who is this plan for?"></div>' +
      '<div class="field"><label for="pf-monthly">Monthly Price (₹) <em>*</em></label><input class="input" id="pf-monthly" name="priceMonthly" type="number" min="0" step="0.01" value="' + attr(U.paiseToPlain(v.priceMonthlyPaise)) + '"></div>' +
      '<div class="field"><label for="pf-annual">Annual Price (₹) <em>*</em></label><input class="input" id="pf-annual" name="priceAnnual" type="number" min="0" step="0.01" value="' + attr(U.paiseToPlain(v.priceAnnualPaise)) + '"><div class="field-hint">Charged yearly (displayed on plan card).</div></div>' +
      '</div>' +
      '<div class="form-section-title">' + Icon('sliders', 15) + 'Limits &amp; trial</div><div class="form-grid form-grid-3">' +
      '<div class="field"><label for="pf-emp">Employee Limit <em>*</em></label><input class="input" id="pf-emp" name="employeeLimit" type="number" min="1" step="1" value="' + attr(v.employeeLimit) + '"></div>' +
      '<div class="field"><label for="pf-users">User Seats <em>*</em></label><input class="input" id="pf-users" name="userLimit" type="number" min="1" step="1" value="' + attr(v.userLimit) + '"></div>' +
      '<div class="field"><label for="pf-storage">Storage (MB) <em>*</em></label><input class="input" id="pf-storage" name="storageMb" type="number" min="1" step="1" value="' + attr(v.storageMb) + '"></div>' +
      '<div class="field"><label for="pf-trial">Trial Days</label><input class="input" id="pf-trial" name="trialDays" type="number" min="0" max="365" step="1" value="' + attr(v.trialDays) + '"></div>' +
      '<div class="field span-2"><label>Plan Flags</label><div class="check-row"><label class="check"><input type="checkbox" name="active" ' + (v.active !== false ? 'checked' : '') + '> Active (available for new companies)</label>' +
      '<label class="check"><input type="checkbox" name="popular" ' + (v.popular ? 'checked' : '') + '> Highlight as “Most Popular”</label></div></div>' +
      '</div>' +
      '<div class="form-section-title">' + Icon('checkCircle', 15) + 'Features included</div>' +
      '<div class="field"><label for="pf-features">Feature list — one per line</label><textarea class="textarea" id="pf-features" name="features" rows="6" placeholder="Core HR &amp; employee records&#10;Attendance &amp; leave management">' + esc(featuresText) + '</textarea></div>' +
      '</form>';
    UI.openModal({
      title: p ? 'Edit Subscription Plan' : 'Create Subscription Plan', subtitle: p ? p.name + ' · ' + p.code : 'Define pricing, limits and included features', size: 'lg', body: body,
      footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="plan-form" class="btn btn-primary">' + Icon('save', 16) + (p ? 'Save Plan' : 'Create Plan') + '</button>'
    });
  }

  function render() {
    const s = App.state; const plans = (s.plans || []).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
    const activeMrr = (s.companies || []).filter(function (c) { return c.status === 'ACTIVE'; }).reduce(function (a, c) { const p = plans.filter(function (x) { return x.id === c.planId; })[0]; return a + (p ? Number(p.priceMonthlyPaise) || 0 : 0); }, 0);
    let h = '<div class="page"><div class="page-head"><div><h2>Subscription Plans</h2><p>Pricing, workspace limits and features available to companies on the platform.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-primary" data-action="plan-add">' + Icon('plus', 16) + 'New Plan</button></div></div>';
    h += '<div class="kpi-grid kpi-grid-3">' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-blue">' + Icon('plans', 19) + '</span></div><div class="kpi-value">' + plans.length + '</div><div class="kpi-label">Subscription Plans</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-green">' + Icon('building', 19) + '</span></div><div class="kpi-value">' + (s.companies || []).length + '</div><div class="kpi-label">Companies on Plans</div></div>' +
      '<div class="kpi-card"><div class="kpi-top"><span class="kpi-ico kpi-violet">' + Icon('trendingUp', 19) + '</span></div><div class="kpi-value">' + U.esc(U.formatPaise(activeMrr, { decimals: false })) + '</div><div class="kpi-label">Active Monthly Recurring Revenue</div></div>' +
      '</div>';
    h += '<div class="plan-grid">';
    plans.forEach(function (p) {
      const st = planStats(p);
      const inactive = p.active === false;
      h += '<div class="plan-card' + (p.popular ? ' plan-popular' : '') + (inactive ? ' plan-inactive' : '') + '">' +
        '<div class="plan-top"><div><div class="plan-code">' + esc(p.code) + '</div><h3>' + esc(p.name) + '</h3></div><div class="plan-flags">' + (p.popular ? '<span class="badge badge-blue">Most Popular</span>' : '') + (inactive ? '<span class="badge badge-slate">Inactive</span>' : '<span class="badge badge-green">Active</span>') + '</div></div>' +
        '<p class="plan-tagline">' + esc(p.tagline || 'Flexible plan for growing teams.') + '</p>' +
        '<div class="plan-price"><span class="plan-amount">' + esc(U.formatPaise(p.priceMonthlyPaise, { decimals: false })) + '</span><span class="plan-per">/ month</span></div>' +
        '<div class="plan-annual">' + esc(U.formatPaise(p.priceAnnualPaise, { decimals: false })) + ' billed annually · ' + esc(p.trialDays || 0) + '-day trial</div>' +
        '<div class="plan-limits"><div><b>' + esc(p.employeeLimit) + '</b><span>Employees</span></div><div><b>' + esc(p.userLimit) + '</b><span>User seats</span></div><div><b>' + esc(p.storageMb >= 1024 ? (p.storageMb / 1024) + ' GB' : p.storageMb + ' MB') + '</b><span>Storage</span></div></div>' +
        '<div class="plan-features">' + (p.features || []).map(function (f) { return '<div class="plan-feature">' + Icon('check', 14) + '<span>' + esc(f) + '</span></div>'; }).join('') + '</div>' +
        '<div class="plan-stats"><div><b>' + st.total + '</b><span>companies</span></div><div><b>' + st.active + '</b><span>active</span></div><div><b>' + esc(U.formatCompactINR(st.mrr)) + '</b><span>MRR</span></div></div>' +
        '<div class="plan-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="plan-edit" data-id="' + attr(p.id) + '">' + Icon('edit', 15) + 'Edit Plan</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="plan-toggle" data-id="' + attr(p.id) + '">' + Icon(inactive ? 'checkCircle' : 'lock', 15) + (inactive ? 'Activate' : 'Deactivate') + '</button></div>' +
        '</div>';
    });
    h += '</div>';
    h += '<div style="margin-top:18px">' + UI.banner('info', 'info', '<b>Preview billing note:</b> Plan prices are stored locally for preview and drive the dashboard MRR calculation. No payment gateway is connected in this preview; in production, billing records must be marked paid only via a verified payment integration.') + '</div>';
    h += '</div>';
    return h;
  }

  function click(action, el) {
    if (action === 'plan-add') { openPlanModal(null); return true; }
    if (action === 'plan-edit') { openPlanModal(el.dataset.id); return true; }
    if (action === 'plan-toggle') {
      const p = (App.state.plans || []).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!p) return true;
      const deactivating = p.active !== false;
      if (deactivating) {
        const count = (App.state.companies || []).filter(function (c) { return c.planId === p.id; }).length;
        if (count > 0) { UI.toast('Cannot deactivate ' + p.name + ': it is assigned to ' + count + ' compan' + (count === 1 ? 'y' : 'ies') + '. Move them to another plan first.', 'error'); return true; }
        UI.confirm({
          title: 'Deactivate ' + p.name + ' plan?', tone: 'danger', icon: 'lock', confirmLabel: 'Deactivate plan',
          message: '<p>Inactive plans are hidden when registering new companies. Existing data is not affected.</p>',
          onConfirm: function () { p.active = false; App.log('Plan', 'Deactivated subscription plan', 'Plan', p.id, p.name + ' plan deactivated.'); if (!App.save().ok) return; App.render(); UI.toast(p.name + ' plan deactivated.', 'success'); }
        });
      } else {
        p.active = true; App.log('Plan', 'Activated subscription plan', 'Plan', p.id, p.name + ' plan activated.');
        if (!App.save().ok) return true; App.render(); UI.toast(p.name + ' plan activated.', 'success');
      }
      return true;
    }
    return false;
  }

  function submit(name, form) {
    if (name !== 'plan-save') return false;
    const s = App.state; const fd = new FormData(form); const id = String(fd.get('id') || '').trim();
    const existing = id ? (s.plans || []).filter(function (p) { return p.id === id; })[0] : null;
    function fail(m) { UI.toast(m, 'error'); return true; }
    const nameV = String(fd.get('name') || '').trim();
    const code = existing ? existing.code : String(fd.get('code') || '').trim().toUpperCase();
    const monthly = U.parseRupees(fd.get('priceMonthly')); const annual = U.parseRupees(fd.get('priceAnnual'));
    const emp = parseInt(fd.get('employeeLimit'), 10), users = parseInt(fd.get('userLimit'), 10), storage = parseInt(fd.get('storageMb'), 10), trial = parseInt(fd.get('trialDays'), 10);
    if (!nameV) return fail('Plan name is required.');
    if (!/^[A-Z0-9_]{2,24}$/.test(code)) return fail('Plan code must be 2–24 characters: uppercase letters, numbers or underscores.');
    if (!existing && (s.plans || []).some(function (p) { return p.code === code; })) return fail('A plan with code ' + code + ' already exists.');
    if (monthly === null || monthly < 0) return fail('Enter a valid non-negative monthly price (up to 2 decimals).');
    if (annual === null || annual < 0) return fail('Enter a valid non-negative annual price (up to 2 decimals).');
    if (!Number.isInteger(emp) || emp < 1 || emp > 1000000) return fail('Employee limit must be a whole number of at least 1.');
    if (!Number.isInteger(users) || users < 1 || users > 100000) return fail('User seats must be a whole number of at least 1.');
    if (!Number.isInteger(storage) || storage < 1) return fail('Storage must be a whole number in MB (at least 1).');
    if (!Number.isInteger(trial) || trial < 0 || trial > 365) return fail('Trial days must be between 0 and 365.');
    const features = String(fd.get('features') || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 20);
    const active = !!fd.get('active'); const popular = !!fd.get('popular');
    if (popular) (s.plans || []).forEach(function (p) { p.popular = false; });
    const data = { name: nameV, code: code, tagline: String(fd.get('tagline') || '').trim(), priceMonthlyPaise: monthly, priceAnnualPaise: annual, employeeLimit: emp, userLimit: users, storageMb: storage, trialDays: trial, features: features, active: active, popular: popular };
    if (existing) {
      if (existing.active !== false && active === false) { const count = (s.companies || []).filter(function (c) { return c.planId === existing.id; }).length; if (count > 0) { UI.toast('Cannot deactivate this plan while ' + count + ' compan' + (count === 1 ? 'y is' : 'ies are') + ' assigned to it.', 'error'); return true; } }
      Object.assign(existing, data);
      App.log('Plan', 'Updated subscription plan', 'Plan', existing.id, existing.name + ' updated: ' + U.formatPaise(monthly, { decimals: false }) + '/mo, ' + emp + ' employees, ' + users + ' user seats.');
    } else {
      const plan = Object.assign({ id: 'PLAN-' + code.replace(/[^A-Z0-9]/g, '_') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(), sort: (s.plans || []).length + 1 }, data);
      s.plans.push(plan);
      App.log('Plan', 'Created subscription plan', 'Plan', plan.id, plan.name + ' created at ' + U.formatPaise(monthly, { decimals: false }) + '/mo.');
    }
    if (!App.save().ok) return true;
    UI.closeModal(); App.render(); UI.toast(existing ? 'Plan updated.' : 'Subscription plan created.', 'success');
    return true;
  }

  global.PlansView = { render: render, click: click, submit: submit };
})(window);
