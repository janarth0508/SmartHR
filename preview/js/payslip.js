/* NexaHR Preview — payslip HTML rendering + PDF/download/print helpers */
(function (global) {
  'use strict';
  const U = global.U;

  function css() {
    return [
      '.payslip-sheet{width:100%;max-width:800px;margin:0 auto;background:#fff;color:#0F172A;font-family:"Segoe UI",Arial,sans-serif;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;box-shadow:0 10px 30px rgba(15,23,42,.08);text-align:left}',
      '.ps-head{background:#0B1F3A;color:#fff;padding:20px 24px;display:flex;justify-content:space-between;gap:16px;align-items:flex-start}',
      '.ps-brand{display:flex;gap:14px;align-items:center;min-width:0}',
      '.ps-logo{width:54px;height:54px;border-radius:12px;background:#173A66;border:1px solid rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;overflow:hidden;flex:none;color:#fff}',
      '.ps-logo img{width:100%;height:100%;object-fit:cover}',
      '.ps-company{font-size:17px;font-weight:750;line-height:1.2}',
      '.ps-addr{font-size:10px;color:#C7D6EC;line-height:1.55;margin-top:4px}',
      '.ps-title{text-align:right;flex:none}',
      '.ps-title h2{font-size:21px;letter-spacing:.09em;margin:0;font-weight:800;color:#fff}',
      '.ps-title .ps-month{font-size:11px;color:#C7D6EC;margin-top:4px;font-weight:600}',
      '.ps-title .ps-conf{font-size:8px;letter-spacing:.12em;color:#8FAEDB;margin-top:3px;font-weight:700}',
      '.ps-sub{background:#EEF4FF;padding:9px 24px;display:flex;justify-content:space-between;gap:10px;font-size:10.5px;color:#334155;font-weight:600}',
      '.ps-body{padding:18px 24px 20px}',
      '.ps-section-title{font-size:9.5px;letter-spacing:.08em;font-weight:750;color:#0B1F3A;text-transform:uppercase;margin:14px 0 7px}',
      '.ps-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px 22px;background:#FBFCFE;border:1px solid #E2E8F0;border-radius:8px;padding:12px 14px}',
      '.ps-field{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.ps-field label{font-size:8px;letter-spacing:.05em;color:#7B8A9E;text-transform:uppercase;font-weight:700}',
      '.ps-field span{font-size:11.5px;font-weight:650;color:#0F172A;overflow-wrap:anywhere}',
      '.ps-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}',
      '.ps-stat{border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;background:#fff}',
      '.ps-stat label{display:block;font-size:7.8px;color:#7B8A9E;text-transform:uppercase;font-weight:700;letter-spacing:.04em}',
      '.ps-stat b{font-size:15px;color:#0B1F3A}',
      '.ps-cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
      '.ps-table{width:100%;border-collapse:collapse;font-size:11px}',
      '.ps-table th{background:#0B1F3A;color:#fff;text-align:left;padding:8px 10px;font-size:9px;letter-spacing:.04em}',
      '.ps-table th:last-child{text-align:right}',
      '.ps-table td{padding:6.5px 10px;border-bottom:1px solid #EEF2F7;color:#334155}',
      '.ps-table td:last-child{text-align:right;font-variant-numeric:tabular-nums;color:#0F172A;font-weight:600;white-space:nowrap}',
      '.ps-table tr:nth-child(even) td{background:#F8FAFC}',
      '.ps-total{display:flex;justify-content:space-between;background:#EEF4FF;border:1px solid #D6E4FF;border-radius:7px;padding:8px 10px;font-size:11.5px;font-weight:750;margin-top:6px;color:#0B1F3A}',
      '.ps-net{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#0B1F3A;color:#fff;border-radius:10px;padding:14px 18px;margin-top:14px}',
      '.ps-net small{display:block;font-size:9px;letter-spacing:.08em;color:#9DB9E4;font-weight:700;text-transform:uppercase}',
      '.ps-net span{font-size:9.5px;color:#C7D6EC}',
      '.ps-net b{font-size:23px;letter-spacing:-.3px;white-space:nowrap}',
      '.ps-words{margin-top:8px;font-size:11px;color:#0B1F3A;font-weight:650}',
      '.ps-employer{margin-top:10px;background:#F8FAFC;border:1px solid #E7EDF5;border-radius:8px;padding:9px 12px;font-size:10px;color:#475569;line-height:1.55}',
      '.ps-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:20px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:9px;color:#7B8A9E}',
      '.ps-sign{text-align:center;min-width:160px;border-top:1px solid #94A3B8;padding-top:6px;margin-top:26px}',
      '.ps-sign b{display:block;color:#0F172A;font-size:10px}',
      '.ps-demo{display:inline-block;margin-top:6px;background:#FFFBEB;border:1px solid #FDE68A;color:#92400E;font-size:9px;font-weight:700;border-radius:5px;padding:3px 7px}',
      '@media (max-width:640px){.ps-cols{grid-template-columns:1fr}.ps-grid{grid-template-columns:1fr}.ps-stats{grid-template-columns:repeat(2,1fr)}.ps-head{flex-direction:column}.ps-title{text-align:left}.ps-sub{flex-direction:column}}',
      '@media print{body{background:#fff!important;margin:0!important}.payslip-sheet{border:none!important;border-radius:0!important;box-shadow:none!important;max-width:none!important;width:100%!important}.print-toolbar{display:none!important}.print-page{page-break-after:always}.print-page:last-child{page-break-after:auto}}'
    ].join('\n');
  }
  function ensureStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('nx-payslip-styles')) return;
    const st = document.createElement('style'); st.id = 'nx-payslip-styles'; st.textContent = css();
    document.head.appendChild(st);
  }

  function field(label, value) {
    return '<div class="ps-field"><label>' + U.esc(label) + '</label><span>' + U.esc(value == null || value === '' ? '\u2014' : value) + '</span></div>';
  }
  function table(title, items, totalLabel, totalPaise) {
    let rows = '';
    if (!items || !items.length) rows = '<tr><td colspan="2" style="text-align:center;color:#94A3B8">No components</td></tr>';
    else items.forEach(function (it) { rows += '<tr><td>' + U.esc(it.name || it.key) + '</td><td>' + U.esc(U.formatPaise(it.paise)) + '</td></tr>'; });
    return '<div><table class="ps-table"><thead><tr><th>' + U.esc(title) + '</th><th>Amount (INR)</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="ps-total"><span>' + U.esc(totalLabel) + '</span><span>' + U.esc(U.formatPaise(totalPaise || 0)) + '</span></div></div>';
  }

  function html(company, record) {
    ensureStyles();
    const cs = company.settings || {}; const att = record.attendance || {};
    const monthText = U.monthLabel(record.month || '');
    const logo = company.logo ? '<img src="' + U.attr(company.logo) + '" alt="Company logo">' : U.esc(U.initials(company.name));
    const addressLine = [company.address, company.state, company.country].filter(Boolean).join(', ');
    const bank = [record.bank && record.bank.bankName, record.bank && record.bank.accountNumber ? 'A/c ' + String(record.bank.accountNumber).replace(/.(?=.{4})/g, 'X') : ''].filter(Boolean).join(' | ');
    const regLine = [company.gstin ? 'GSTIN: ' + company.gstin : '', company.pan ? 'PAN: ' + company.pan : '', 'Company ID: ' + company.id].filter(Boolean).join('  |  ');
    const employerBlock = cs.showEmployerContributions === false ? '' :
      '<div class="ps-employer"><b>Employer contributions (not deducted from salary):</b> PF ' + U.esc(U.formatPaise(record.pfEmployerPaise || 0)) +
      ' (EPS ' + U.esc(U.formatPaise(record.epsPaise || 0)) + ' + EPF ' + U.esc(U.formatPaise(record.epfEmployerPaise || 0)) + ') &nbsp;|&nbsp; ESI ' +
      U.esc(U.formatPaise(record.esiEmployerPaise || 0)) + ' &nbsp;|&nbsp; CTC ' + U.esc(U.formatPaise(record.ctcPaise || 0)) + '</div>';
    return '<div class="payslip-sheet">' +
      '<div class="ps-head"><div class="ps-brand"><div class="ps-logo">' + logo + '</div><div><div class="ps-company">' + U.esc(company.name) + '</div>' +
      '<div class="ps-addr">' + U.esc(addressLine) + '<br>' + U.esc([company.email, company.phone].filter(Boolean).join('  |  ')) + '<br>' + U.esc(regLine) + '</div></div></div>' +
      '<div class="ps-title"><h2>PAYSLIP</h2><div class="ps-month">' + U.esc(monthText) + '</div><div class="ps-conf">CONFIDENTIAL</div></div></div>' +
      '<div class="ps-sub"><span>Employee Payslip &nbsp;|&nbsp; ' + U.esc(monthText) + '</span><span>NexaHR &nbsp;|&nbsp; Smart Workforce. Smarter Payroll.</span></div>' +
      '<div class="ps-body">' +
      '<div class="ps-section-title">Employee Details</div>' +
      '<div class="ps-grid">' + field('Employee Name', record.employeeName) + field('Employee ID', record.empCode) +
      field('Department', record.departmentName) + field('Designation', record.designation) +
      field('Date of Joining', U.dateLabel(record.joiningDate)) + field('Employment Type', record.employmentType) +
      field('UAN', record.uan || 'Not provided') + field('ESI Number', record.esiNumber || 'Not provided') +
      field('Bank / Account', bank || 'Not provided') + field('Payroll Month', monthText) + '</div>' +
      '<div class="ps-section-title">Attendance Summary</div>' +
      '<div class="ps-stats">' +
      '<div class="ps-stat"><label>Total Days</label><b>' + U.esc(att.totalDays == null ? '-' : att.totalDays) + '</b></div>' +
      '<div class="ps-stat"><label>Payable Days</label><b>' + U.esc(att.payableDays == null ? '-' : att.payableDays) + '</b></div>' +
      '<div class="ps-stat"><label>LOP Days</label><b>' + U.esc(att.lopDays == null ? '-' : att.lopDays) + '</b></div>' +
      '<div class="ps-stat"><label>Present Days</label><b>' + U.esc(att.present == null ? '-' : att.present) + '</b></div>' +
      '<div class="ps-stat"><label>Overtime Hrs</label><b>' + U.esc(att.overtimeHours == null ? '-' : att.overtimeHours) + '</b></div>' +
      '</div>' +
      '<div class="ps-section-title">Salary Breakdown</div>' +
      '<div class="ps-cols">' + table('Earnings', record.earnings, 'Gross Salary', record.grossPaise) + table('Deductions', record.deductions, 'Total Deductions', record.totalDeductionsPaise) + '</div>' +
      '<div class="ps-net"><div><small>Net Pay</small><span>Take-home salary for ' + U.esc(monthText) + '</span></div><b>' + U.esc(U.formatPaise(record.netPaise || 0)) + '</b></div>' +
      '<div class="ps-words">Net Pay in Words: ' + U.esc(U.amountInWords(record.netPaise || 0)) + '</div>' + employerBlock +
      '<div class="ps-foot"><div><div>Computer-generated payslip &mdash; no signature required.</div><div>Statutory figures use demo assumptions; verify Indian PF/ESI/PT rules before production payroll.</div>' +
      '<div>Salary structure: ' + U.esc(record.structureName || 'Standard') + ' &nbsp;|&nbsp; Payroll run: ' + U.esc(record.runId || '-') + '</div>' +
      ((company.isDemo || record.isDemo) ? '<div class="ps-demo">DEMO DATA &mdash; sample payslip for preview only</div>' : '') +
      '</div><div class="ps-sign"><b>Authorised Signatory</b>' + U.esc(cs.payslipSignatory || '') + '<br>For ' + U.esc(company.name) + '</div></div>' +
      '</div></div>';
  }

  function printWindow(title, bodyHtml) {
    const w = window.open('', '_blank', 'width=960,height=1020');
    if (!w) { if (global.UI) global.UI.toast('Pop-up blocked. Please allow pop-ups for this page to print payslips.', 'error'); return false; }
    const doc = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + U.esc(title) + '</title><style>' + css() +
      '\nhtml,body{margin:0;padding:0;background:#EEF2F7;}body{font-family:"Segoe UI",Arial,sans-serif;padding:0 0 30px;}' +
      '.print-toolbar{position:sticky;top:0;z-index:5;display:flex;gap:10px;align-items:center;justify-content:center;background:#0B1F3A;color:#fff;padding:11px 16px;font-size:12.5px;margin-bottom:20px;box-shadow:0 4px 14px rgba(7,22,43,.2)}' +
      '.print-toolbar button{border:0;background:#2563EB;color:#fff;font-weight:700;font-size:12.5px;padding:8px 15px;border-radius:8px;cursor:pointer}.print-toolbar button:hover{background:#1D4ED8}' +
      '.print-page{padding:0 16px 18px}@page{size:A4;margin:9mm}@media print{.print-page{padding:0}.payslip-sheet{font-size:10px}}' +
      '</style></head><body><div class="print-toolbar"><button type="button" onclick="window.print()">Print / Save as PDF</button><span>' + U.esc(title) + ' &mdash; if the dialog does not open, press Ctrl+P (Cmd+P on Mac).</span></div>' +
      bodyHtml + '</body></html>';
    w.document.open(); w.document.write(doc); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 550);
    return true;
  }

  function download(company, record) {
    try {
      const bytes = global.NexaPDF.payslip(company, record);
      const name = 'Payslip_' + U.safeFilename(record.empCode || 'EMP') + '_' + U.safeFilename(record.employeeName || 'Employee') + '_' + record.month + '.pdf';
      global.NexaPDF.downloadPdf(name, bytes);
      if (global.UI) global.UI.toast('Payslip PDF downloaded: ' + name, 'success');
      return true;
    } catch (e) {
      if (global.UI) global.UI.toast('Could not generate payslip PDF: ' + e.message, 'error');
      return false;
    }
  }
  function downloadBulk(company, records, month) {
    try {
      const bytes = global.NexaPDF.bulkPayslips(company, records || []);
      const name = 'Payslips_' + U.safeFilename(company.name) + '_' + month + '.pdf';
      global.NexaPDF.downloadPdf(name, bytes);
      if (global.UI) global.UI.toast('Bulk payslip PDF downloaded (' + (records || []).length + ' payslips).', 'success');
      return true;
    } catch (e) {
      if (global.UI) global.UI.toast('Could not generate bulk payslip PDF: ' + e.message, 'error');
      return false;
    }
  }
  function printOne(company, record) {
    return printWindow('Payslip - ' + record.employeeName + ' - ' + U.monthLabel(record.month || ''),
      '<div class="print-page">' + html(company, record) + '</div>');
  }
  function printBulk(company, records) {
    const body = (records || []).map(function (r) { return '<div class="print-page">' + html(company, r) + '</div>'; }).join('');
    return printWindow('Payslips - ' + company.name, body || '<p style="padding:30px;text-align:center">No payslips to print.</p>');
  }

  global.Payslip = { css: css, ensureStyles: ensureStyles, html: html, download: download, downloadBulk: downloadBulk, printOne: printOne, printBulk: printBulk };
})(window);
