/* NexaHR Preview — Company workspace settings */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;
  const INDUSTRIES = ['Information Technology', 'Manufacturing', 'Retail & Consumer', 'Healthcare', 'Education', 'Financial Services', 'Logistics & Transport', 'Hospitality', 'Real Estate & Construction', 'Professional Services', 'Other'];
  const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  const _draft = { logo: undefined };

  function render() {
    const s = App.state, co = App.company();
    if (!co) return App.noCompanyState('Company Settings', 'Select or register a company workspace to view settings.');
    const cs = co.settings || (co.settings = Store.defaultCompanySettings());
    const canEdit = App.can('manageCompanySettings') && !App.companySuspended();
    const plan = (s.plans || []).filter(function (p) { return p.id === co.planId; })[0];
    const emps = (s.employees || []).filter(function (e) { return e.companyId === co.id && !e.archived; }).length;
    const logo = _draft.logo !== undefined ? _draft.logo : (co.logo || '');
    const indList = INDUSTRIES.indexOf(co.industry) === -1 && co.industry ? [co.industry].concat(INDUSTRIES) : INDUSTRIES;
    const ro = canEdit ? '' : ' disabled';
    let h = '<div class="page"><div class="page-head"><div><h2>Company Settings</h2><p>Profile, payroll preferences, statutory toggles and payslip branding for ' + esc(co.name) + ' ' + UI.demoBadge(co.isDemo) + '</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="nav" data-page="users">' + Icon('usersCog', 16) + 'User Management</button></div></div>';
    if (App.companySuspended()) h += UI.banner('danger', 'lock', '<b>Workspace suspended (read-only).</b> Settings cannot be changed until the platform admin reactivates this company.');
    else if (!canEdit) h += UI.banner('info', 'eye', '<b>View-only access.</b> Only a Company Admin (or Platform Super Admin) can change company settings.');
    h += '<div class="settings-layout"><form id="company-settings-form" data-form="company-settings-save" novalidate autocomplete="off" class="stack-lg">' +
      '<div class="card"><div class="card-head"><div><h3>' + Icon('building', 17) + 'Company Profile</h3><p>Legal and contact details printed on payslips and reports.</p></div><span class="chip">' + Icon('key', 13) + 'Company ID ' + esc(co.id) + '</span></div><div class="card-body">' +
      '<div class="settings-logo-row"><span class="company-logo xl" id="cs-logo-preview" style="background:' + U.colorFor(co.id) + '">' + (logo ? '<img src="' + attr(logo) + '" alt="Company logo">' : esc(U.initials(co.name))) + '</span>' +
      '<div><div class="strong">Company Logo</div><div class="muted small" style="margin:3px 0 8px">Shown in the sidebar, company pages and PDF payslips. PNG, JPG or WebP; resized locally.</div>' +
      '<input type="file" id="cs-logo-file" data-file="settings-logo" accept="image/png,image/jpeg,image/webp" class="visually-hidden"' + ro + '><input type="hidden" name="logo" id="cs-logo-data" value="' + attr(logo) + '">' +
      (canEdit ? '<label for="cs-logo-file" class="btn btn-secondary btn-sm">' + Icon('upload', 15) + 'Upload logo</label> <button type="button" class="btn btn-ghost btn-sm" data-action="settings-logo-remove">' + Icon('x', 14) + 'Remove</button>' : '') + '</div></div>' +
      '<div class="form-grid">' +
      '<div class="field span-2"><label for="cs-name">Company Name <em>*</em></label><input class="input" id="cs-name" name="name" required maxlength="120" value="' + attr(co.name) + '"' + ro + '></div>' +
      '<div class="field"><label for="cs-industry">Industry <em>*</em></label><select class="select" id="cs-industry" name="industry"' + ro + '>' + indList.map(function (i) { return '<option value="' + attr(i) + '"' + (i === co.industry ? ' selected' : '') + '>' + esc(i) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="cs-email">Company Email <em>*</em></label><input class="input" id="cs-email" name="email" type="email" required value="' + attr(co.email || '') + '"' + ro + '></div>' +
      '<div class="field"><label for="cs-phone">Phone <em>*</em></label><input class="input" id="cs-phone" name="phone" type="tel" required value="' + attr(co.phone || '') + '"' + ro + '></div>' +
      '<div class="field"><label for="cs-address">Address <em>*</em></label><input class="input" id="cs-address" name="address" required value="' + attr(co.address || '') + '"' + ro + '></div>' +
      '<div class="field"><label for="cs-state">State <em>*</em></label><input class="input" id="cs-state" name="state" required value="' + attr(co.state || '') + '"' + ro + '></div>' +
      '<div class="field"><label for="cs-country">Country <em>*</em></label><input class="input" id="cs-country" name="country" required value="' + attr(co.country || '') + '"' + ro + '></div>' +
      '<div class="field"><label for="cs-gstin">GSTIN</label><input class="input" id="cs-gstin" name="gstin" maxlength="15" value="' + attr(co.gstin || '') + '" placeholder="29AABCA1234F1Z5" style="text-transform:uppercase"' + ro + '></div>' +
      '<div class="field"><label for="cs-pan">PAN</label><input class="input" id="cs-pan" name="pan" maxlength="10" value="' + attr(co.pan || '') + '" placeholder="AABCA1234F" style="text-transform:uppercase"' + ro + '></div>' +
      '</div></div></div>' +

      '<div class="card"><div class="card-head"><div><h3>' + Icon('sliders', 17) + 'Payroll &amp; Attendance Preferences</h3><p>Defaults used by attendance, overtime and payroll calculations.</p></div></div><div class="card-body"><div class="form-grid">' +
      '<div class="field"><label for="cs-weekly">Weekly Off <em>*</em></label><select class="select" id="cs-weekly" name="weeklyOff"' + ro + '>' + E.WEEKDAYS.map(function (d) { return '<option value="' + d.toUpperCase() + '"' + (String(cs.weeklyOff).toUpperCase() === d.toUpperCase() ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select><div class="field-hint">Weekly off days are paid and skipped when approving leave.</div></div>' +
      '<div class="field"><label for="cs-hours">Working Hours / Day <em>*</em></label><input class="input" id="cs-hours" name="workingHoursPerDay" type="number" min="1" max="24" step="0.5" value="' + attr(cs.workingHoursPerDay) + '"' + ro + '><div class="field-hint">Used for overtime hourly rate.</div></div>' +
      '<div class="field"><label for="cs-otmult">Overtime Multiplier <em>*</em></label><input class="input" id="cs-otmult" name="overtimeMultiplier" type="number" min="1" max="3" step="0.01" value="' + attr(cs.overtimeMultiplier) + '"' + ro + '><div class="field-hint">Overtime pay = Basic ÷ (30 × hours/day × 60) × OT minutes × multiplier.</div></div>' +
      '<div class="field"><label for="cs-payday">Salary Payment Day</label><input class="input" id="cs-payday" name="paymentDay" type="number" min="1" max="28" step="1" value="' + attr(cs.paymentDay) + '"' + ro + '><div class="field-hint">Display preference only — no bank transfer is executed in preview.</div></div>' +
      '<div class="field"><label>Payroll Cycle</label><div class="static-pill">' + Icon('calendar', 15) + 'Monthly</div></div>' +
      '<div class="field"><label>Currency</label><div class="static-pill">' + Icon('wallet', 15) + 'Indian Rupee (INR ₹) · integer paise engine</div></div>' +
      '</div></div></div>' +

      '<div class="card"><div class="card-head"><div><h3>' + Icon('shield', 17) + 'Statutory Deduction Toggles</h3><p>Turn PF, ESI or Professional Tax components on or off for this company. Rates and ceilings are managed in the effective-dated statutory configuration.</p></div></div><div class="card-body">' +
      '<div class="toggle-grid">' +
      toggle('pfEnabled', 'Provident Fund (PF)', 'Deduct employee PF and accrue employer PF/EPS when the employee’s structure includes a PF component. Rate/Ceiling: see PF & ESI.', cs.pfEnabled !== false, canEdit) +
      toggle('esiEnabled', 'Employee State Insurance (ESI)', 'Deduct employee ESI and accrue employer ESI for employees whose gross is within the ESI wage limit and whose structure includes an ESI component.', cs.esiEnabled !== false, canEdit) +
      toggle('ptEnabled', 'Professional Tax (PT)', 'Deduct Professional Tax when monthly gross reaches the configured threshold and the structure includes a PT component.', cs.ptEnabled !== false, canEdit) +
      '</div><div class="inline-note" style="margin-top:12px">' + Icon('info', 14) + ' Statutory defaults are demo assumptions. Verify current Indian PF/EPS/ESI/PT rules and state-specific Professional Tax before production payroll.</div></div></div>' +

      '<div class="card"><div class="card-head"><div><h3>' + Icon('payslip', 17) + 'Payslip Branding</h3><p>Controls signature block and disclosure lines on HTML, print and PDF payslips.</p></div></div><div class="card-body"><div class="form-grid">' +
      '<div class="field"><label for="cs-signatory">Authorised Signatory Name / Designation</label><input class="input" id="cs-signatory" name="payslipSignatory" maxlength="80" value="' + attr(cs.payslipSignatory || '') + '" placeholder="e.g. Ananya Rao, Director — People" ' + ro + '></div>' +
      '<div class="field"><label for="cs-footer">Payslip Footer Note</label><input class="input" id="cs-footer" name="payslipFooter" maxlength="140" value="' + attr(cs.payslipFooter || '') + '" placeholder="Optional internal note" ' + ro + '></div>' +
      '<div class="field span-2"><label class="check"><input type="checkbox" name="showEmployerContributions" ' + (cs.showEmployerContributions !== false ? 'checked' : '') + ro + '> Show employer PF/ESI contributions and CTC on payslips</label></div>' +
      '</div></div></div>' +
      (canEdit ? '<div class="form-actions sticky-actions"><button type="submit" class="btn btn-primary">' + Icon('save', 16) + 'Save Company Settings</button><button type="button" class="btn btn-ghost" data-action="settings-reload">' + Icon('refresh', 15) + 'Discard Changes</button></div>' : '') +
      '</form>' +
      '<div class="stack-lg"><div class="panel"><h4>' + Icon('plans', 15) + 'Subscription &amp; Usage</h4><div class="kv-grid kv-grid-1">' +
      '<div class="kv"><span>Current Plan</span><b><span class="badge badge-blue">' + esc(plan ? plan.name : 'Unknown') + '</span> ' + esc(plan ? U.formatPaise(plan.priceMonthlyPaise, { decimals: false }) + '/mo' : '') + '</b></div>' +
      '<div class="kv"><span>Account Status</span><b>' + UI.companyBadge(co.status) + '</b></div>' +
      '<div class="kv"><span>Employees</span><b>' + emps + ' / ' + co.employeeLimit + ' allowed</b></div>' +
      '<div class="kv"><span>Workspace ID</span><b class="mono">' + esc(co.id) + '</b></div>' +
      '<div class="kv"><span>Trial Ends</span><b>' + (co.trialEndsAt ? esc(U.dateLabel(co.trialEndsAt)) : '—') + '</b></div></div>' +
      '<div class="muted small" style="margin-top:10px">Plan changes and account activation/suspension are handled by the Platform Super Admin under Companies.</div></div>' +
      '<div class="panel"><h4>' + Icon('info', 15) + 'How Settings Apply</h4><ul class="info-list">' +
      '<li><b>Weekly off</b> affects paid days, attendance defaults and leave approval.</li><li><b>Working hours &amp; OT multiplier</b> affect automatic overtime pay for structures with an Overtime component.</li>' +
      '<li><b>Statutory toggles</b> disable the matching PF / ESI / PT deductions even if the component exists in the salary structure.</li>' +
      '<li><b>Payslip signatory</b> and logo appear on payslips immediately after saving; already approved payroll amounts never change.</li></ul></div></div></div></div>';
    return h;
  }
  function toggle(name, title, desc, on, canEdit) {
    return '<label class="toggle-card' + (on ? ' on' : '') + '"><input type="checkbox" name="' + name + '" ' + (on ? 'checked' : '') + (canEdit ? '' : ' disabled') + '><span class="toggle-ui"></span><div><b>' + esc(title) + '</b><span>' + esc(desc) + '</span></div></label>';
  }

  function click(action) {
    if (action === 'settings-reload') { _draft.logo = undefined; App.render(); return true; }
    if (action === 'settings-logo-remove') {
      const hid = document.getElementById('cs-logo-data'); if (hid) hid.value = ''; _draft.logo = '';
      const prev = document.getElementById('cs-logo-preview'); const co = App.company();
      if (prev) prev.innerHTML = esc(U.initials(co ? co.name : 'Company'));
      return true;
    }
    return false;
  }
  function handleFile(name, file) {
    if (name !== 'settings-logo' || !file) return false;
    U.readImageAsJpeg(file, 240 * 1024, 320).then(function (dataUrl) {
      const hid = document.getElementById('cs-logo-data'); if (hid) hid.value = dataUrl; _draft.logo = dataUrl;
      const prev = document.getElementById('cs-logo-preview'); if (prev) prev.innerHTML = '<img src="' + attr(dataUrl) + '" alt="Company logo preview">';
      UI.toast('Logo ready. Click “Save Company Settings” to keep it.', 'info');
    }).catch(function (e) { UI.toast(e.message, 'error'); });
    return true;
  }

  function submit(name, form) {
    if (name !== 'company-settings-save') return false;
    const co = App.company(); if (!co) return true;
    if (!App.guardWrite(true)) return true;
    const fd = new FormData(form); const cs = co.settings || (co.settings = Store.defaultCompanySettings());
    const v = {
      name: String(fd.get('name') || '').trim(), logo: String(fd.get('logo') || ''), industry: String(fd.get('industry') || '').trim(), email: String(fd.get('email') || '').trim().toLowerCase(), phone: String(fd.get('phone') || '').trim(),
      address: String(fd.get('address') || '').trim(), state: String(fd.get('state') || '').trim(), country: String(fd.get('country') || '').trim(), gstin: String(fd.get('gstin') || '').trim().toUpperCase(), pan: String(fd.get('pan') || '').trim().toUpperCase()
    };
    const st = {
      weeklyOff: String(fd.get('weeklyOff') || 'SUNDAY').toUpperCase(), workingHoursPerDay: Number(fd.get('workingHoursPerDay')), overtimeMultiplier: Number(fd.get('overtimeMultiplier')), paymentDay: parseInt(fd.get('paymentDay'), 10),
      pfEnabled: !!fd.get('pfEnabled'), esiEnabled: !!fd.get('esiEnabled'), ptEnabled: !!fd.get('ptEnabled'), payslipSignatory: String(fd.get('payslipSignatory') || '').trim().slice(0, 80), payslipFooter: String(fd.get('payslipFooter') || '').trim().slice(0, 140), showEmployerContributions: !!fd.get('showEmployerContributions')
    };
    function fail(m) { UI.toast(m, 'error', 5500); return true; }
    if (v.name.length < 2) return fail('Company name is required.');
    if (!v.industry) return fail('Industry is required.');
    if (!U.isEmail(v.email)) return fail('Enter a valid company email address.');
    if (!U.isPhone(v.phone)) return fail('Enter a valid company phone number.');
    if (!v.address || !v.state || !v.country) return fail('Address, state and country are required.');
    if (v.gstin && !GSTIN_RE.test(v.gstin)) return fail('GSTIN must be 15 characters, e.g. 29AABCA1234F1Z5.');
    if (v.pan && !PAN_RE.test(v.pan)) return fail('PAN must be 10 characters, e.g. AABCA1234F.');
    if (E.WEEKDAYS.map(function (d) { return d.toUpperCase(); }).indexOf(st.weeklyOff) === -1) return fail('Select a valid weekly off day.');
    if (!isFinite(st.workingHoursPerDay) || st.workingHoursPerDay < 1 || st.workingHoursPerDay > 24) return fail('Working hours per day must be between 1 and 24.');
    if (!isFinite(st.overtimeMultiplier) || st.overtimeMultiplier < 1 || st.overtimeMultiplier > 3) return fail('Overtime multiplier must be between 1 and 3.');
    if (!Number.isInteger(st.paymentDay) || st.paymentDay < 1 || st.paymentDay > 28) return fail('Salary payment day must be a whole number between 1 and 28.');
    if ((App.state.companies || []).some(function (c) { return c.id !== co.id && c.email && c.email.toLowerCase() === v.email; })) return fail('Another company already uses this email address.');
    Object.assign(co, v); Object.assign(cs, st); co.updatedAt = new Date().toISOString();
    _draft.logo = undefined;
    App.log('Settings', 'Updated company settings', 'Company', co.id, 'Updated profile, payroll preferences, statutory toggles or payslip branding for ' + co.name + '.', co.id);
    if (!App.save().ok) return true;
    App.render(); UI.toast('Company settings saved.', 'success');
    return true;
  }

  global.CompanySettingsView = { render: render, click: click, submit: submit, handleFile: handleFile };
})(window);
