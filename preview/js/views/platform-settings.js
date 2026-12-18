/* NexaHR Preview — Platform Settings + effective-dated statutory configuration */
(function (global) {
  'use strict';
  const U = global.U, esc = U.esc, attr = U.attr;

  /* ---------------- Statutory configuration (effective-dated versions) ---------------- */
  function rate(v) { return (Number(v) || 0).toFixed(2).replace(/\.00$/, '') + '%'; }
  function fmtCfg(c) {
    return 'PF ' + rate(c.pfEmployeeRate) + ' employee + ' + rate(c.pfEmployerRate) + ' employer (EPS ' + rate(c.epsRate) + '), wage ceiling ' +
      U.formatPaise(c.pfWageCeilingPaise, { decimals: false }) + (c.pfCapAtCeiling ? ' (capped)' : ' (no cap)') +
      ' · ESI ' + rate(c.esiEmployeeRate) + ' + ' + rate(c.esiEmployerRate) + ' up to gross ' + U.formatPaise(c.esiWageLimitPaise, { decimals: false }) +
      ' · PT ' + U.formatPaise(c.ptAmountPaise, { decimals: false }) + ' above ' + U.formatPaise(c.ptThresholdPaise, { decimals: false });
  }

  const StatConfigView = {
    openModal: function () {
      const s = App.state;
      const list = (s.statutoryConfigs || []).slice().sort(function (a, b) { return String(b.effectiveFrom + (b.createdAt || '')).localeCompare(String(a.effectiveFrom + (a.createdAt || ''))); });
      const base = list[0] || E.defaultConfig();
      const body = '<form id="stat-form" data-form="stat-save" novalidate autocomplete="off">' +
        UI.banner('warn', 'alert', '<b>Demo statutory assumptions.</b> These rates, wage ceilings and thresholds are illustrative defaults for the preview. Verify current Indian PF, EPS, ESI and Professional Tax rules (and state-specific Professional Tax) with a qualified professional before production payroll.') +
        '<div class="form-grid" style="margin-top:14px">' +
        '<div class="field"><label for="sf-date">Effective From <em>*</em></label><input class="input" id="sf-date" name="effectiveFrom" type="date" value="' + attr(U.todayISO()) + '" required><div class="field-hint">Applies to payroll months ending on or after this date. Existing payroll snapshots never change.</div></div>' +
        '<div class="field"><label for="sf-note">Version Note</label><input class="input" id="sf-note" name="note" maxlength="160" value="Demo statutory version"></div>' +
        '</div>' +
        '<div class="form-section-title">' + Icon('shield', 15) + 'Provident Fund (PF / EPS)</div><div class="form-grid form-grid-3">' +
        '<div class="field"><label for="sf-pfee">Employee PF Rate (%)</label><input class="input" id="sf-pfee" name="pfEmployeeRate" type="number" min="0" max="100" step="0.01" value="' + attr(base.pfEmployeeRate) + '"></div>' +
        '<div class="field"><label for="sf-pfer">Employer PF Rate (%)</label><input class="input" id="sf-pfer" name="pfEmployerRate" type="number" min="0" max="100" step="0.01" value="' + attr(base.pfEmployerRate) + '"></div>' +
        '<div class="field"><label for="sf-eps">EPS Rate (% of PF wage)</label><input class="input" id="sf-eps" name="epsRate" type="number" min="0" max="100" step="0.01" value="' + attr(base.epsRate) + '"><div class="field-hint">Employer EPF = Employer PF − EPS.</div></div>' +
        '<div class="field"><label for="sf-pfceil">PF Wage Ceiling (₹ / month)</label><input class="input" id="sf-pfceil" name="pfWageCeiling" type="number" min="0" step="0.01" value="' + attr(U.paiseToPlain(base.pfWageCeilingPaise)) + '"></div>' +
        '<div class="field span-2"><label>Wage Definition</label><div class="static-pill" style="height:auto;padding:9px 12px"><label class="check"><input type="checkbox" id="sf-pfcap" name="pfCapAtCeiling" ' + (base.pfCapAtCeiling ? 'checked' : '') + '> Cap PF wage at the ceiling above (PF computed on lower of Basic and ceiling)</label></div><div class="field-hint">PF wage base: employee Basic Salary. Unchecking computes PF on full Basic.</div></div>' +
        '</div>' +
        '<div class="form-section-title">' + Icon('activity', 15) + 'Employee State Insurance (ESI)</div><div class="form-grid form-grid-3">' +
        '<div class="field"><label for="sf-esiee">Employee ESI Rate (%)</label><input class="input" id="sf-esiee" name="esiEmployeeRate" type="number" min="0" max="100" step="0.01" value="' + attr(base.esiEmployeeRate) + '"></div>' +
        '<div class="field"><label for="sf-esier">Employer ESI Rate (%)</label><input class="input" id="sf-esier" name="esiEmployerRate" type="number" min="0" max="100" step="0.01" value="' + attr(base.esiEmployerRate) + '"></div>' +
        '<div class="field"><label for="sf-esilim">Gross Wage Eligibility Limit (₹ / month)</label><input class="input" id="sf-esilim" name="esiWageLimit" type="number" min="0" step="0.01" value="' + attr(U.paiseToPlain(base.esiWageLimitPaise)) + '"><div class="field-hint">ESI applies when monthly gross is at or below this limit.</div></div>' +
        '</div>' +
        '<div class="form-section-title">' + Icon('wallet', 15) + 'Professional Tax (PT)</div><div class="form-grid">' +
        '<div class="field"><label for="sf-ptamt">Monthly PT Amount (₹)</label><input class="input" id="sf-ptamt" name="ptAmount" type="number" min="0" step="0.01" value="' + attr(U.paiseToPlain(base.ptAmountPaise)) + '"></div>' +
        '<div class="field"><label for="sf-ptthr">Gross Threshold (₹ / month)</label><input class="input" id="sf-ptthr" name="ptThreshold" type="number" min="0" step="0.01" value="' + attr(U.paiseToPlain(base.ptThresholdPaise)) + '"><div class="field-hint">PT is deducted when monthly gross is at least this threshold.</div></div>' +
        '</div>' +
        '<div class="inline-note" style="margin-top:14px">' + Icon('info', 14) + ' Saving creates a new version with its own effective date. Previous versions and already processed payroll rows are preserved.</div>' +
        '</form>';
      UI.openModal({
        title: 'Add Statutory Configuration Version', subtitle: 'Configurable rates, wage definitions and limits with effective dates (demo values)', size: 'xl', body: body,
        footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Cancel</button><button type="submit" form="stat-form" class="btn btn-primary">' + Icon('save', 16) + 'Save New Version</button>'
      });
    },

    view: function (id) {
      const c = (App.state.statutoryConfigs || []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
      UI.openModal({
        title: 'Statutory Configuration Version', subtitle: 'Effective from ' + U.dateLabel(c.effectiveFrom) + ' · ' + c.id, size: 'md',
        footer: '<button type="button" class="btn btn-secondary" data-action="modal-close">Close</button>',
        body: '<div class="kv-grid">' +
          '<div class="kv"><span>Effective From</span><b>' + esc(U.dateLabel(c.effectiveFrom)) + '</b></div><div class="kv"><span>Created</span><b>' + esc(U.dateTimeLabel(c.createdAt)) + '</b></div>' +
          '<div class="kv"><span>Employee PF</span><b>' + rate(c.pfEmployeeRate) + '</b></div><div class="kv"><span>Employer PF</span><b>' + rate(c.pfEmployerRate) + '</b></div>' +
          '<div class="kv"><span>EPS</span><b>' + rate(c.epsRate) + '</b></div><div class="kv"><span>PF Wage Ceiling</span><b>' + esc(U.formatPaise(c.pfWageCeilingPaise, { decimals: false })) + (c.pfCapAtCeiling ? ' (capped)' : ' (no cap)') + '</b></div>' +
          '<div class="kv"><span>Employee ESI</span><b>' + rate(c.esiEmployeeRate) + '</b></div><div class="kv"><span>Employer ESI</span><b>' + rate(c.esiEmployerRate) + '</b></div>' +
          '<div class="kv"><span>ESI Gross Limit</span><b>' + esc(U.formatPaise(c.esiWageLimitPaise, { decimals: false })) + '</b></div><div class="kv"><span>Professional Tax</span><b>' + esc(U.formatPaise(c.ptAmountPaise, { decimals: false })) + ' above ' + esc(U.formatPaise(c.ptThresholdPaise, { decimals: false })) + '</b></div>' +
          '<div class="kv span-2"><span>Note</span><b style="font-weight:500">' + esc(c.note || '—') + '</b></div></div>'
      });
    },

    submit: function (form) {
      const s = App.state; const fd = new FormData(form);
      function fail(m) { UI.toast(m, 'error'); return true; }
      const eff = String(fd.get('effectiveFrom') || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eff) || !U.parseISO(eff)) return fail('Choose a valid effective-from date.');
      const rates = {};
      const rateFields = [['pfEmployeeRate', 'Employee PF rate'], ['pfEmployerRate', 'Employer PF rate'], ['epsRate', 'EPS rate'], ['esiEmployeeRate', 'Employee ESI rate'], ['esiEmployerRate', 'Employer ESI rate']];
      for (let i = 0; i < rateFields.length; i++) {
        const v = Number(fd.get(rateFields[i][0]));
        if (!isFinite(v) || v < 0 || v > 100) return fail(rateFields[i][1] + ' must be a number between 0 and 100.');
        rates[rateFields[i][0]] = Math.round(v * 100) / 100;
      }
      if (rates.epsRate > rates.pfEmployerRate) return fail('EPS rate cannot exceed the employer PF rate.');
      const ceil = U.parseRupees(fd.get('pfWageCeiling')), esiLim = U.parseRupees(fd.get('esiWageLimit')), ptAmt = U.parseRupees(fd.get('ptAmount')), ptThr = U.parseRupees(fd.get('ptThreshold'));
      if (ceil === null || ceil < 0) return fail('PF wage ceiling must be a valid non-negative amount.');
      if (esiLim === null || esiLim < 0) return fail('ESI gross wage limit must be a valid non-negative amount.');
      if (ptAmt === null || ptAmt < 0) return fail('Professional tax amount must be a valid non-negative amount.');
      if (ptThr === null || ptThr < 0) return fail('Professional tax threshold must be a valid non-negative amount.');
      const cfg = {
        id: 'STAT-' + String((s.statutoryConfigs || []).length + 1).padStart(3, '0') + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(),
        effectiveFrom: eff, pfEmployeeRate: rates.pfEmployeeRate, pfEmployerRate: rates.pfEmployerRate, epsRate: rates.epsRate,
        pfWageCeilingPaise: ceil, pfCapAtCeiling: !!fd.get('pfCapAtCeiling'),
        esiEmployeeRate: rates.esiEmployeeRate, esiEmployerRate: rates.esiEmployerRate, esiWageLimitPaise: esiLim,
        ptAmountPaise: ptAmt, ptThresholdPaise: ptThr,
        note: String(fd.get('note') || '').trim().slice(0, 160) || 'Demo statutory version', createdAt: new Date().toISOString(), isDemo: false
      };
      s.statutoryConfigs.push(cfg);
      App.log('Statutory', 'Added statutory configuration version', 'Statutory config', cfg.id, 'Effective from ' + eff + ': ' + fmtCfg(cfg));
      if (!App.save().ok) return true;
      UI.closeModal(); App.render();
      UI.toast('Statutory configuration saved (effective ' + U.dateLabel(eff) + '). Payroll for months ending on/after this date will use this version.', 'success');
      return true;
    }
  };
  global.StatConfigView = StatConfigView;

  /* ---------------- Platform Settings page ---------------- */
  function generalCard() {
    const p = App.state.platform || {};
    return '<div class="card"><div class="card-head"><div><h3>Platform Profile</h3><p>Branding and defaults used across the NexaHR platform.</p></div><span class="chip">' + Icon('globe', 13) + 'Platform-wide</span></div>' +
      '<div class="card-body"><form id="ps-form" data-form="platform-save" novalidate autocomplete="off"><div class="form-grid">' +
      '<div class="field"><label for="ps-name">Platform Name</label><input class="input" id="ps-name" name="name" required maxlength="60" value="' + attr(p.name || 'NexaHR') + '"></div>' +
      '<div class="field"><label for="ps-tag">Tagline</label><input class="input" id="ps-tag" name="tagline" maxlength="100" value="' + attr(p.tagline || '') + '"></div>' +
      '<div class="field"><label for="ps-support">Support Email</label><input class="input" id="ps-support" name="supportEmail" type="email" required maxlength="120" value="' + attr(p.supportEmail || '') + '"></div>' +
      '<div class="field"><label for="ps-fy">Financial Year Start</label><select class="select" id="ps-fy" name="financialYearStart"><option value="04-01"' + ((p.financialYearStart || '04-01') === '04-01' ? ' selected' : '') + '>1 April (India)</option><option value="01-01"' + (p.financialYearStart === '01-01' ? ' selected' : '') + '>1 January</option></select></div>' +
      '<div class="field"><label>Currency</label><div class="static-pill">' + Icon('wallet', 15) + ' INR (₹) — Indian Rupee</div></div>' +
      '<div class="field"><label>Access Controls</label><div class="check-row"><label class="check"><input type="checkbox" name="allowSelfRegistration" ' + (p.allowSelfRegistration !== false ? 'checked' : '') + '> Allow company self-registration (preview flag)</label><label class="check"><input type="checkbox" name="maintenanceMode" ' + (p.maintenanceMode ? 'checked' : '') + '> Maintenance mode notice</label></div></div>' +
      '</div><div class="form-actions"><button type="submit" class="btn btn-primary">' + Icon('save', 16) + 'Save Platform Settings</button></div></form></div></div>';
  }

  function statutoryCard() {
    const s = App.state; const curMonth = U.monthKey(new Date()); const active = E.statutoryForMonth(s, curMonth);
    const list = (s.statutoryConfigs || []).slice().sort(function (a, b) { return String(b.effectiveFrom + (b.createdAt || '')).localeCompare(String(a.effectiveFrom + (a.createdAt || ''))); });
    let h = '<div class="card"><div class="card-head"><div><h3>Statutory Configuration — PF, EPS, ESI &amp; PT</h3><p>Effective-dated versions used by the payroll engine. All values below are demo assumptions.</p></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="stat-edit">' + Icon('plus', 15) + 'Add Effective-Dated Version</button></div><div class="card-body">' +
      UI.banner('warn', 'alert', '<b>Demo values — not legal advice.</b> The seeded rates (PF 12% + 12%, EPS 8.33% capped at ' + esc(U.formatPaise(active.pfWageCeilingPaise || 0, { decimals: false })) + ', ESI 0.75% + 3.25% up to ' + esc(U.formatPaise(active.esiWageLimitPaise || 0, { decimals: false })) + ', PT ' + esc(U.formatPaise(active.ptAmountPaise || 0, { decimals: false })) + ') are for preview only. Verify current Indian statutory rules, wage ceilings and state-wise Professional Tax before production deployment.') +
      '<div class="stat-active"><div><span class="eyebrow">Effective for ' + esc(U.monthLabel(curMonth)) + '</span><h4>' + esc(active.id) + ' · effective from ' + esc(U.dateLabel(active.effectiveFrom)) + '</h4><p>' + esc(fmtCfg(active)) + '</p></div>' + UI.badge('Current', 'green') + '</div>' +
      '<div class="table-wrap" style="margin-top:16px"><table class="table responsive"><thead><tr><th>Effective From</th><th>Version</th><th>PF / EPS</th><th>ESI</th><th>Professional Tax</th><th>Configured</th><th style="text-align:right">View</th></tr></thead><tbody>';
    list.forEach(function (c) {
      let status = '';
      if (c.id === active.id) status = ' ' + UI.badge('Current', 'green');
      else if (c.effectiveFrom > U.monthEndISO(curMonth)) status = ' ' + UI.badge('Scheduled', 'blue');
      h += '<tr><td data-label="Effective From"><div class="cell"><span class="strong">' + esc(U.dateLabel(c.effectiveFrom)) + '</span>' + status + '</div></td>' +
        '<td data-label="Version"><div class="cell"><span class="mono">' + esc(c.id) + '</span></div></td>' +
        '<td data-label="PF / EPS"><div class="cell"><div class="sub" style="margin-top:0">' + rate(c.pfEmployeeRate) + ' + ' + rate(c.pfEmployerRate) + ' · EPS ' + rate(c.epsRate) + '<br>Ceiling ' + esc(U.formatPaise(c.pfWageCeilingPaise, { decimals: false })) + (c.pfCapAtCeiling ? ' (capped)' : '') + '</div></div></td>' +
        '<td data-label="ESI"><div class="cell"><div class="sub" style="margin-top:0">' + rate(c.esiEmployeeRate) + ' + ' + rate(c.esiEmployerRate) + '<br>Limit ' + esc(U.formatPaise(c.esiWageLimitPaise, { decimals: false })) + '</div></div></td>' +
        '<td data-label="Professional Tax"><div class="cell"><div class="sub" style="margin-top:0">' + esc(U.formatPaise(c.ptAmountPaise, { decimals: false })) + ' above ' + esc(U.formatPaise(c.ptThresholdPaise, { decimals: false })) + '</div></div></td>' +
        '<td data-label="Configured"><div class="cell"><div class="sub" style="margin-top:0">' + esc(U.dateLabel((c.createdAt || '').slice(0, 10))) + '<br>' + esc(c.note || '') + '</div></div></td>' +
        '<td data-label="View"><div class="cell cell-actions"><div class="table-actions"><button type="button" class="icon-btn" title="View version" aria-label="View statutory version" data-action="stat-view" data-id="' + attr(c.id) + '">' + Icon('eye', 16) + '</button></div></div></td></tr>';
    });
    h += '</tbody></table></div></div></div>';
    return h;
  }

  function dataCard() {
    const s = App.state; const demo = Demo.isLoaded(s); const bytes = U.storageBytes();
    return '<div class="card"><div class="card-head"><div><h3>Preview Data Management</h3><p>Sample data, JSON backup and validated restore for this browser preview. Demo data is never loaded automatically.</p></div>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="data-center">' + Icon('database', 15) + 'Open Data Center</button></div><div class="card-body">' +
      '<div class="mini-stats mini-stats-4"><div><b>' + s.companies.length + '</b><span>Companies</span></div><div><b>' + s.employees.length + '</b><span>Employees</span></div><div><b>' + s.payrollRecords.length + '</b><span>Payroll records</span></div><div><b>' + esc(U.fileSizeLabel(bytes)) + '</b><span>Local storage used</span></div></div>' +
      '<div class="data-action-row">' +
      (demo ? '<span class="badge badge-green">' + Icon('checkCircle', 12) + ' Demo data loaded</span>' : '<button type="button" class="btn btn-primary btn-sm" data-action="data-load-demo">' + Icon('sparkles', 15) + 'Load Demo Data</button>') +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="data-clear-demo"' + (demo ? '' : ' disabled') + '>' + Icon('trash', 15) + 'Remove Demo Data</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="data-export">' + Icon('download', 15) + 'Export JSON Backup</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="data-restore">' + Icon('upload', 15) + 'Restore JSON Backup</button>' +
      '</div>' + UI.banner('info', 'lock', 'Preview data lives in this browser only (localStorage). It is never synced to a server and is not a production database. Passwords and database credentials are never stored in the frontend.') +
      '</div></div>';
  }

  function dangerCard() {
    return '<div class="card danger-card"><div class="card-head"><div><h3>Danger Zone</h3><p>Reset this preview workspace back to an empty starting state.</p></div></div><div class="card-body">' +
      '<div class="danger-row"><div><b>Reset all preview data</b><p class="muted small" style="margin:4px 0 0">Clears all companies, employees, attendance, payroll, users and settings in this browser. You will be asked to type RESET to confirm. Export a backup first.</p></div>' +
      '<button type="button" class="btn btn-danger-soft btn-sm" data-action="data-reset-preview">' + Icon('refresh', 15) + 'Reset Preview Data</button></div></div></div>';
  }

  function render() {
    let h = '<div class="page"><div class="page-head"><div><h2>Platform Settings</h2><p>Platform branding, statutory configuration versions and preview data controls.</p></div>' +
      '<div class="page-actions"><button type="button" class="btn btn-secondary" data-action="data-center">' + Icon('database', 16) + 'Data Center</button></div></div>';
    h += '<div class="stack-lg">' + generalCard() + statutoryCard() + dataCard() + dangerCard() + '</div></div>';
    return h;
  }

  function click(action, el) {
    if (action === 'stat-edit') { StatConfigView.openModal(); return true; }
    if (action === 'stat-view') { StatConfigView.view(el.dataset.id); return true; }
    if (action === 'data-reset-preview') { DataTools.resetPreview(); return true; }
    return false;
  }

  function submit(name, form) {
    if (name === 'stat-save') return StatConfigView.submit(form);
    if (name !== 'platform-save') return false;
    const p = App.state.platform; const fd = new FormData(form); const v = {
      name: String(fd.get('name') || '').trim(), tagline: String(fd.get('tagline') || '').trim(), supportEmail: String(fd.get('supportEmail') || '').trim(),
      financialYearStart: String(fd.get('financialYearStart') || '04-01'), allowSelfRegistration: !!fd.get('allowSelfRegistration'), maintenanceMode: !!fd.get('maintenanceMode')
    };
    if (!v.name) { UI.toast('Platform name is required.', 'error'); return true; }
    if (!U.isEmail(v.supportEmail)) { UI.toast('Enter a valid support email address.', 'error'); return true; }
    Object.assign(p, v);
    App.log('Settings', 'Updated platform settings', 'Platform', 'PLATFORM', 'Platform profile updated: ' + v.name + ' · support ' + v.supportEmail + '.');
    if (!App.save().ok) return true;
    App.render(); UI.toast('Platform settings saved.', 'success');
    return true;
  }

  global.PlatformSettingsView = { render: render, click: click, submit: submit, fmtCfg: fmtCfg };
})(window);
