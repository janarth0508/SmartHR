/* NexaHR Preview — dependency-free PDF writer + payslip/report layouts.
   Produces real, printable PDF 1.4 files (Helvetica core fonts, optional JPEG logos). */
(function (global) {
  'use strict';

  const PAGE_W = 595, PAGE_H = 842;
  const NAVY = [0.043, 0.122, 0.227], NAVY_2 = [0.075, 0.196, 0.353], BLUE = [0.145, 0.388, 0.922];
  const SLATE = [0.278, 0.337, 0.412], MUTED = [0.475, 0.529, 0.604], LIGHT = [0.957, 0.969, 0.984];
  const BORDER = [0.855, 0.886, 0.922], WHITE = [1, 1, 1], GREEN = [0.04, 0.47, 0.33], AMBER = [0.72, 0.42, 0.04];
  const PALE_BLUE = [0.925, 0.953, 1];

  function ascii(str) {
    return String(str == null ? '' : str)
      .replace(/\u20B9/g, 'Rs.').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-').replace(/\u2022/g, '|').replace(/\u2026/g, '...')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[^\x20-\x7E]/g, '?');
  }
  function pdfEsc(s) { return ascii(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
  function n(v) { return String(Math.round((Number(v) || 0) * 1000) / 1000); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function col(c) { return n(c[0]) + ' ' + n(c[1]) + ' ' + n(c[2]); }

  function textWidth(str, size, bold) {
    const s = ascii(str); let w = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charAt(i); const code = ch.charCodeAt(0); let f = 0.52;
      if ('iljtfI.,:;!|\'` '.indexOf(ch) !== -1) f = 0.29;
      else if ('mwMW@%'.indexOf(ch) !== -1) f = 0.83;
      else if (code >= 65 && code <= 90) f = 0.67;
      else if (code >= 48 && code <= 57) f = 0.56;
      else if (ch === '-' || ch === ')' || ch === '(') f = 0.36;
      w += f;
    }
    return w * size * (bold ? 1.05 : 1);
  }
  function fitText(str, maxWidth, size, bold) {
    let s = ascii(str);
    if (textWidth(s, size, bold) <= maxWidth) return s;
    while (s.length > 1 && textWidth(s + '...', size, bold) > maxWidth) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '...';
  }
  function wrapText(str, maxWidth, size, bold) {
    const words = ascii(str).split(/\s+/); const lines = []; let cur = '';
    words.forEach(function (w) {
      const test = cur ? cur + ' ' + w : w;
      if (textWidth(test, size, bold) > maxWidth && cur) { lines.push(cur); cur = w; } else cur = test;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || '?').charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase();
  }
  function parseJpeg(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const m = /^data:image\/jpeg;base64,(.+)$/.exec(dataUrl);
    if (!m) return null;
    try {
      const bin = atob(m[1]); const bytes = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
      let i = 2;
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 0xFF) { i++; continue; }
        const marker = bytes[i + 1];
        if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) {
          return { bytes: bytes, height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8] };
        }
        if (marker === 0xD8 || marker === 0xD9 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
        const len = (bytes[i + 2] << 8) | bytes[i + 3]; i += 2 + len;
      }
    } catch (e) { return null; }
    return null;
  }
  function enc(str) { return new TextEncoder().encode(str); }

  function PDFDoc(width, height) {
    this.width = width || PAGE_W; this.height = height || PAGE_H; this.pages = [];
  }
  PDFDoc.prototype.addPage = function () { this.pages.push({ ops: [], images: [] }); return this.pages.length; };
  PDFDoc.prototype._page = function () { if (!this.pages.length) this.addPage(); return this.pages[this.pages.length - 1]; };
  PDFDoc.prototype.op = function (s) { this._page().ops.push(s); };
  PDFDoc.prototype.rect = function (x, y, w, h, o) {
    o = o || {}; let p = '';
    const r = Math.min(o.radius || 0, w / 2, h / 2);
    if (r > 0) {
      const k = 0.5523 * r;
      p = n(x + r) + ' ' + n(y) + ' m ' + n(x + w - r) + ' ' + n(y) + ' l ' +
        n(x + w - r + k) + ' ' + n(y) + ' ' + n(x + w) + ' ' + n(y + r - k) + ' ' + n(x + w) + ' ' + n(y + r) + ' c ' +
        n(x + w) + ' ' + n(y + h - r) + ' l ' +
        n(x + w) + ' ' + n(y + h - r + k) + ' ' + n(x + w - r + k) + ' ' + n(y + h) + ' ' + n(x + w - r) + ' ' + n(y + h) + ' c ' +
        n(x + r) + ' ' + n(y + h) + ' l ' +
        n(x + r - k) + ' ' + n(y + h) + ' ' + n(x) + ' ' + n(y + h - r + k) + ' ' + n(x) + ' ' + n(y + h - r) + ' c ' +
        n(x) + ' ' + n(y + r) + ' l ' +
        n(x) + ' ' + n(y + r - k) + ' ' + n(x + r - k) + ' ' + n(y) + ' ' + n(x + r) + ' ' + n(y) + ' c h';
    } else {
      p = n(x) + ' ' + n(y) + ' ' + n(w) + ' ' + n(h) + ' re';
    }
    let s = 'q ';
    if (o.fill) s += col(o.fill) + ' rg ';
    if (o.stroke) s += col(o.stroke) + ' RG ' + n(o.lineWidth || 0.6) + ' w ';
    s += p + ' ' + (o.fill && o.stroke ? 'B' : (o.fill ? 'f' : 'S')) + ' Q';
    this.op(s);
  };
  PDFDoc.prototype.line = function (x1, y1, x2, y2, o) {
    o = o || {};
    this.op('q ' + col(o.color || BORDER) + ' RG ' + n(o.width || 0.6) + ' w ' + n(x1) + ' ' + n(y1) + ' m ' + n(x2) + ' ' + n(y2) + ' l S Q');
  };
  PDFDoc.prototype.text = function (str, x, y, o) {
    o = o || {};
    const size = o.size || 9; const font = o.font || 'F1'; const bold = font === 'F2';
    let tx = x;
    if (o.align === 'right') tx = x - textWidth(str, size, bold);
    else if (o.align === 'center') tx = x - textWidth(str, size, bold) / 2;
    this.op('BT /' + font + ' ' + n(size) + ' Tf ' + col(o.color || NAVY) + ' rg 1 0 0 1 ' + n(tx) + ' ' + n(y) + ' Tm (' + pdfEsc(str) + ') Tj ET');
  };
  PDFDoc.prototype.image = function (jpeg, x, y, w, h) {
    const page = this._page();
    const idx = page.images.length + 1;
    page.images.push({ name: 'Im' + idx, jpeg: jpeg });
    this.op('q ' + n(w) + ' 0 0 ' + n(h) + ' ' + n(x) + ' ' + n(y) + ' cm /Im' + idx + ' Do Q');
  };
  PDFDoc.prototype.build = function () {
    const objects = [null];
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>';
    let next = 6; const kids = []; const self = this;
    function addObj(body) { const id = next++; objects[id] = body; return id; }
    this.pages.forEach(function (page) {
      const imgRefs = [];
      page.images.forEach(function (im) {
        const jp = im.jpeg; const prefix = '<< /Type /XObject /Subtype /Image /Width ' + jp.width + ' /Height ' + jp.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jp.bytes.length + ' >>\nstream\n';
        const id = addObj({ parts: [enc(prefix), jp.bytes, enc('\nendstream')] });
        imgRefs.push('/' + im.name + ' ' + id + ' 0 R');
      });
      const content = page.ops.join('\n');
      const cbytes = enc(content);
      const contentId = addObj({ parts: [enc('<< /Length ' + cbytes.length + ' >>\nstream\n'), cbytes, enc('\nendstream')] });
      let res = '<< /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>';
      if (imgRefs.length) res += ' /XObject << ' + imgRefs.join(' ') + ' >>';
      res += ' >>';
      const pageId = addObj(enc('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + self.width + ' ' + self.height + '] /Resources ' + res + ' /Contents ' + contentId + ' 0 R >>'));
      kids.push(pageId + ' 0 R');
    });
    objects[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
    const chunks = []; let length = 0;
    function push(data) {
      const b = (typeof data === 'string') ? enc(data) : data; chunks.push(b); length += b.length;
    }
    push('%PDF-1.4\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const offsets = new Array(objects.length).fill(0);
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = length;
      push(id + ' 0 obj\n');
      const obj = objects[id];
      if (obj && obj.parts) obj.parts.forEach(function (p) { push(typeof p === 'string' ? enc(p) : p); });
      else push(String(obj || 'null'));
      push('\nendobj\n');
    }
    const xrefPos = length; const count = objects.length;
    let xref = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
    for (let id = 1; id < count; id++) xref += String(offsets[id]).padStart(10, '0') + ' 00000 n \n';
    xref += 'trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    push(xref);
    const out = new Uint8Array(length); let pos = 0;
    chunks.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  };

  /* ---------------- Payslip layout ---------------- */
  function drawPayslip(doc, company, record) {
    doc.addPage();
    const W = doc.width, H = doc.height;
    const Y = function (top) { return H - top; };
    const cs = company.settings || {};
    const att = record.attendance || {};
    const monthText = global.U.monthLabel(record.month || record.monthKey || '');

    // Header band
    doc.rect(0, Y(94), W, 94, { fill: NAVY });
    doc.rect(0, Y(97), W, 3, { fill: BLUE });
    // Logo mark
    doc.rect(34, Y(70), 48, 48, { fill: NAVY_2, stroke: [0.22, 0.36, 0.56], lineWidth: 0.8, radius: 9 });
    const jp = parseJpeg(company.logo);
    if (jp) {
      try { doc.rect(36, Y(68), 44, 44, { fill: WHITE, radius: 7 }); doc.image(jp, 36, Y(68), 44, 44); } catch (e) { /* fallback below */ }
    } else {
      doc.text(initials(company.name), 58, Y(52), { size: 17, font: 'F2', color: WHITE, align: 'center' });
    }
    const nameSize = Math.min(17, 300 / Math.max(10, textWidth(company.name, 17, true) / 17));
    doc.text(fitText(company.name || 'Company', 300, nameSize, true), 96, Y(35), { size: nameSize, font: 'F2', color: WHITE });
    const addressLine = [company.address, company.state, company.country].filter(Boolean).join(', ');
    doc.text(fitText(addressLine, 300, 8, false), 96, Y(50), { size: 8, color: [0.79, 0.86, 0.95] });
    doc.text(fitText([company.email, company.phone].filter(Boolean).join('  |  '), 300, 8, false), 96, Y(63), { size: 8, color: [0.79, 0.86, 0.95] });
    const regLine = [company.gstin ? 'GSTIN: ' + company.gstin : '', company.pan ? 'PAN: ' + company.pan : '', 'Company ID: ' + company.id].filter(Boolean).join('   |   ');
    doc.text(fitText(regLine, 300, 7.2, false), 96, Y(76), { size: 7.2, color: [0.65, 0.76, 0.9] });
    doc.text('PAYSLIP', W - 34, Y(39), { size: 21, font: 'F2', color: WHITE, align: 'right' });
    doc.text(monthText, W - 34, Y(56), { size: 9.5, color: [0.82, 0.89, 0.98], align: 'right' });
    doc.text('CONFIDENTIAL', W - 34, Y(72), { size: 7, color: [0.62, 0.73, 0.88], align: 'right' });

    // Sub-strip
    doc.rect(0, Y(118), W, 24, { fill: PALE_BLUE });
    doc.text('Employee Payslip  |  ' + monthText, 34, Y(110), { size: 8.8, font: 'F2', color: NAVY });
    doc.text('NexaHR  |  Smart Workforce. Smarter Payroll.', W - 34, Y(110), { size: 7.8, color: MUTED, align: 'right' });

    // Employee details
    doc.text('EMPLOYEE DETAILS', 34, Y(137), { size: 8.2, font: 'F2', color: NAVY });
    doc.line(34, Y(143), W - 34, Y(143), { color: BORDER, width: 0.7 });
    doc.rect(34, Y(266), W - 68, 118, { fill: [0.984, 0.989, 0.996], stroke: BORDER, lineWidth: 0.6, radius: 7 });
    const bank = [record.bank && record.bank.bankName, record.bank && record.bank.accountNumber ? 'A/c ' + String(record.bank.accountNumber).replace(/.(?=.{4})/g, 'X') : ''].filter(Boolean).join(' | ');
    const left = [
      ['Employee Name', record.employeeName],
      ['Employee ID', record.empCode],
      ['Department', record.departmentName || '-'],
      ['Designation', record.designation || '-'],
      ['Date of Joining', global.U.dateLabel(record.joiningDate || '')]
    ];
    const right = [
      ['Employment Type', record.employmentType || '-'],
      ['UAN', record.uan || 'Not provided'],
      ['ESI Number', record.esiNumber || 'Not provided'],
      ['Bank / A/c', bank || 'Not provided'],
      ['Payroll Month', monthText]
    ];
    function detailCol(items, x0) {
      items.forEach(function (it, i) {
        const top = 158 + i * 21.5;
        doc.text(it[0].toUpperCase(), x0, Y(top), { size: 6.4, font: 'F2', color: MUTED });
        doc.text(fitText(it[1] == null || it[1] === '' ? '-' : it[1], 168, 8.8, false), x0 + 86, Y(top), { size: 8.8, color: NAVY });
      });
    }
    detailCol(left, 46); detailCol(right, 306);

    // Attendance strip
    doc.text('ATTENDANCE SUMMARY', 34, Y(285), { size: 8.2, font: 'F2', color: NAVY });
    const stats = [
      ['Total Days', String(att.totalDays == null ? '-' : att.totalDays)],
      ['Payable Days', String(att.payableDays == null ? '-' : att.payableDays)],
      ['LOP Days', String(att.lopDays == null ? '-' : att.lopDays)],
      ['Present Days', String(att.present == null ? '-' : att.present)],
      ['Overtime Hrs', String(att.overtimeHours == null ? '-' : att.overtimeHours)]
    ];
    const boxGap = 8; const boxW = (W - 68 - boxGap * 4) / 5;
    stats.forEach(function (s, i) {
      const x = 34 + i * (boxW + boxGap);
      doc.rect(x, Y(332), boxW, 42, { fill: WHITE, stroke: BORDER, lineWidth: 0.6, radius: 6 });
      doc.text(s[0].toUpperCase(), x + 9, Y(306), { size: 6.3, font: 'F2', color: MUTED });
      doc.text(s[1], x + 9, Y(323), { size: 12.5, font: 'F2', color: NAVY });
    });

    // Earnings & deductions
    const earnings = record.earnings || []; const deductions = record.deductions || [];
    const startTop = 346; const maxRows = Math.max(earnings.length, deductions.length, 6);
    const rowH = maxRows <= 8 ? 19 : Math.max(13, 152 / maxRows);
    const colW = (W - 68 - 12) / 2; const colX = [34, 34 + colW + 12];
    function block(title, items, x0, totalLabel, totalValue) {
      doc.rect(x0, Y(startTop + 22), colW, 22, { fill: NAVY, radius: 4 });
      doc.text(title, x0 + 10, Y(startTop + 14.5), { size: 8.2, font: 'F2', color: WHITE });
      doc.text('AMOUNT (INR)', x0 + colW - 10, Y(startTop + 14.5), { size: 6.6, font: 'F2', color: [0.74, 0.84, 0.96], align: 'right' });
      for (let i = 0; i < maxRows; i++) {
        const top = startTop + 22 + i * rowH;
        if (i % 2 === 1) doc.rect(x0, Y(top + rowH), colW, rowH, { fill: LIGHT });
        doc.line(x0, Y(top + rowH), x0 + colW, Y(top + rowH), { color: [0.91, 0.93, 0.96], width: 0.4 });
        const it = items[i];
        if (it) {
          doc.text(fitText(it.name || it.key || '', colW - 102, Math.min(8.4, rowH - 6), false), x0 + 10, Y(top + rowH * 0.68), { size: Math.min(8.4, rowH - 6), color: SLATE });
          doc.text(global.U.formatPaise(it.paise, { symbol: false }), x0 + colW - 10, Y(top + rowH * 0.68), { size: Math.min(8.4, rowH - 6), color: NAVY, align: 'right' });
        }
      }
      const ty = startTop + 22 + maxRows * rowH;
      doc.rect(x0, Y(ty + 24), colW, 24, { fill: PALE_BLUE, stroke: BORDER, lineWidth: 0.5, radius: 4 });
      doc.text(totalLabel, x0 + 10, Y(ty + 15.5), { size: 8.6, font: 'F2', color: NAVY });
      doc.text(global.U.formatPaise(totalValue, { symbol: false }), x0 + colW - 10, Y(ty + 15.5), { size: 9.6, font: 'F2', color: NAVY, align: 'right' });
      return ty + 24;
    }
    const endL = block('EARNINGS', earnings, colX[0], 'Gross Salary', record.grossPaise || 0);
    block('DEDUCTIONS', deductions, colX[1], 'Total Deductions', record.totalDeductionsPaise || 0);

    // Net pay band
    const netTop = endL + 16;
    doc.rect(34, Y(netTop + 56), W - 68, 56, { fill: NAVY, radius: 8 });
    doc.rect(34, Y(netTop + 56), 5, 56, { fill: BLUE, radius: 2 });
    doc.text('NET PAY', 52, Y(netTop + 23), { size: 9, font: 'F2', color: [0.7, 0.82, 0.98] });
    doc.text('Take-home salary for ' + monthText, 52, Y(netTop + 40), { size: 8.2, color: [0.82, 0.89, 0.97] });
    doc.text(global.U.formatPaise(record.netPaise || 0), W - 48, Y(netTop + 35), { size: 21, font: 'F2', color: WHITE, align: 'right' });

    // Net in words
    const words = 'Net Pay in Words: ' + global.U.amountInWords(record.netPaise || 0);
    const wordLines = wrapText(words, W - 68, 8.4, false);
    wordLines.slice(0, 2).forEach(function (line, i) {
      doc.text(line, 34, Y(netTop + 76 + i * 12), { size: 8.4, color: NAVY });
    });
    let after = netTop + 78 + Math.min(2, wordLines.length) * 12;

    // Employer contributions
    if (cs.showEmployerContributions !== false) {
      doc.rect(34, Y(after + 30), W - 68, 30, { fill: LIGHT, stroke: BORDER, lineWidth: 0.5, radius: 5 });
      const line1 = 'Employer Contributions (not deducted from salary):  PF ' + global.U.formatPaise(record.pfEmployerPaise || 0, { symbol: false }) +
        '  (EPS ' + global.U.formatPaise(record.epsPaise || 0, { symbol: false }) + ' + EPF ' + global.U.formatPaise(record.epfEmployerPaise || 0, { symbol: false }) + ')' +
        '   |   ESI ' + global.U.formatPaise(record.esiEmployerPaise || 0, { symbol: false });
      doc.text(fitText(line1, W - 84, 7.2, false), 44, Y(after + 13), { size: 7.2, color: SLATE });
      const line2 = 'Employer PF: ' + global.U.formatPaise(record.pfEmployerPaise || 0, { symbol: false }) + '   |   Employer ESI: ' +
        global.U.formatPaise(record.esiEmployerPaise || 0, { symbol: false }) + '   |   CTC (Cost to Company): ' +
        global.U.formatPaise(record.ctcPaise || 0, { symbol: false });
      doc.text(fitText(line2, W - 84, 7.2, false), 44, Y(after + 23), { size: 7.2, color: SLATE });
      after += 34;
    }

    // Footer at bottom
    doc.line(34, Y(786), W - 34, Y(786), { color: BORDER, width: 0.7 });
    doc.text('Computer-generated payslip - no signature required.', 34, Y(800), { size: 7.2, color: MUTED });
    doc.text('Statutory figures use demo assumptions; verify Indian PF/ESI/PT rules before production payroll.', 34, Y(810), { size: 6.8, color: MUTED });
    if (company.isDemo || record.isDemo) {
      doc.rect(34, Y(838), 218, 16, { fill: [1, 0.96, 0.86], stroke: [0.98, 0.78, 0.33], lineWidth: 0.5, radius: 4 });
      doc.text('DEMO DATA - sample payslip for preview only', 42, Y(826.5), { size: 7.2, font: 'F2', color: AMBER });
    } else {
      doc.text(fitText('Salary structure: ' + (record.structureName || 'Standard') + '   |   Payroll run: ' + (record.runId || '-'), 300, 7), 34, Y(824), { size: 7, color: MUTED });
    }
    const signName = cs.payslipSignatory || cs.signatoryName || '';
    doc.line(W - 174, Y(804), W - 34, Y(804), { color: [0.6, 0.67, 0.75], width: 0.6 });
    doc.text('Authorised Signatory', W - 104, Y(816), { size: 7.4, font: 'F2', color: NAVY, align: 'center' });
    if (signName) doc.text(fitText(signName, 140, 7, false), W - 104, Y(827), { size: 7, color: MUTED, align: 'center' });
    doc.text('For ' + fitText(company.name || '', 140, 7, false), W - 104, Y(838), { size: 7, color: MUTED, align: 'center' });
  }

  function payslip(company, record) {
    const doc = new PDFDoc(PAGE_W, PAGE_H);
    drawPayslip(doc, company, record);
    return doc.build();
  }
  function bulkPayslips(company, records) {
    const doc = new PDFDoc(PAGE_W, PAGE_H);
    (records || []).forEach(function (r) { drawPayslip(doc, company, r); });
    if (!records || !records.length) drawPayslip(doc, company, { month: global.U.monthKey(new Date()), earnings: [], deductions: [], attendance: {} });
    return doc.build();
  }

  /* ---------------- Report PDF table ---------------- */
  function tableReport(opts) {
    opts = opts || {};
    const doc = new PDFDoc(PAGE_W, PAGE_H);
    const W = doc.width, H = doc.height; const Y = function (t) { return H - t; };
    const margin = 34, contentW = W - margin * 2;
    const columns = opts.columns || [];
    const weights = columns.map(function (c) { return c.weight || 1; });
    const totalW = weights.reduce(function (a, b) { return a + b; }, 0) || 1;
    const widths = weights.map(function (w) { return (w / totalW) * contentW; });
    const rows = opts.rows || [];
    const rowsPerPage = 34;
    const pageCount = Math.max(1, Math.ceil(rows.length / rowsPerPage));
    for (let p = 0; p < pageCount; p++) {
      doc.addPage(); const offset = p * rowsPerPage; const chunk = rows.slice(offset, offset + rowsPerPage);
      doc.rect(0, Y(72), W, 72, { fill: NAVY }); doc.rect(0, Y(75), W, 3, { fill: BLUE });
      doc.text(opts.brand || 'NexaHR', margin, Y(29), { size: 16, font: 'F2', color: WHITE });
      doc.text(opts.title || 'Report', margin, Y(46), { size: 11, font: 'F2', color: [0.85, 0.91, 0.99] });
      doc.text(opts.subtitle || '', margin, Y(60), { size: 7.8, color: [0.68, 0.79, 0.93] });
      doc.text('Generated', W - margin, Y(28), { size: 7.2, color: [0.68, 0.79, 0.93], align: 'right' });
      doc.text(global.U.dateTimeLabel(new Date().toISOString()), W - margin, Y(40), { size: 8, color: WHITE, align: 'right' });
      doc.text('Page ' + (p + 1) + ' of ' + pageCount, W - margin, Y(55), { size: 7.2, color: [0.68, 0.79, 0.93], align: 'right' });

      let top = 92;
      const meta = opts.meta || [];
      if (meta.length && p === 0) {
        meta.forEach(function (m) { doc.text(fitText(m, contentW, 8, false), margin, Y(top), { size: 8, color: SLATE }); top += 12; });
        top += 4;
      }
      // table header
      doc.rect(margin, Y(top + 22), contentW, 22, { fill: NAVY_2, radius: 4 });
      let x = margin;
      columns.forEach(function (c, i) {
        const align = c.align || 'left';
        const tx = align === 'right' ? x + widths[i] - 6 : x + 6;
        doc.text(fitText(c.label, widths[i] - 12, 7.2, true), tx, Y(top + 14.5), { size: 7.2, font: 'F2', color: WHITE, align: align });
        x += widths[i];
      });
      top += 22;
      if (!rows.length) {
        doc.text(opts.emptyText || 'No records found for the selected period.', margin, Y(top + 20), { size: 8.6, font: 'F3', color: MUTED });
      }
      chunk.forEach(function (row, ri) {
        const rh = 17.5;
        if (ri % 2 === 1) doc.rect(margin, Y(top + rh), contentW, rh, { fill: LIGHT });
        doc.line(margin, Y(top + rh), margin + contentW, Y(top + rh), { color: [0.9, 0.93, 0.96], width: 0.4 });
        let cx = margin;
        columns.forEach(function (c, ci) {
          const align = c.align || 'left';
          const val = row[ci] == null ? '' : String(row[ci]);
          const tx = align === 'right' ? cx + widths[ci] - 6 : cx + 6;
          doc.text(fitText(val, widths[ci] - 12, 7.4, false), tx, Y(top + 11.8), { size: 7.4, color: align === 'right' ? NAVY : SLATE, align: align });
          cx += widths[ci];
        });
        top += rh;
      });
      if (opts.totals && opts.totals.length && p === pageCount - 1) {
        top += 4;
        doc.rect(margin, Y(top + 22), contentW, 22, { fill: PALE_BLUE, stroke: BORDER, lineWidth: 0.5, radius: 4 });
        let cx = margin;
        columns.forEach(function (c, ci) {
          const align = c.align || 'left';
          const val = opts.totals[ci] == null ? '' : String(opts.totals[ci]);
          const tx = align === 'right' ? cx + widths[ci] - 6 : cx + 6;
          doc.text(fitText(val, widths[ci] - 12, 7.4, true), tx, Y(top + 14.2), { size: 7.4, font: 'F2', color: NAVY, align: align });
          cx += widths[ci];
        });
        top += 26;
      }
      if (opts.note) {
        top = Math.max(top + 8, 760);
        wrapText(opts.note, contentW, 7, false).slice(0, 3).forEach(function (line) {
          doc.text(line, margin, Y(top), { size: 7, color: MUTED }); top += 10;
        });
      }
      doc.line(margin, Y(800), W - margin, Y(800), { color: BORDER, width: 0.6 });
      doc.text('NexaHR  |  Smart Workforce. Smarter Payroll.', margin, Y(812), { size: 7.2, color: MUTED });
      doc.text('Preview report - generated from local browser data', W - margin, Y(812), { size: 7.2, color: MUTED, align: 'right' });
    }
    return doc.build();
  }

  function downloadPdf(filename, bytes) {
    global.U.downloadBlob(filename, new Blob([bytes], { type: 'application/pdf' }));
  }

  global.NexaPDF = {
    PAGE_W: PAGE_W, PAGE_H: PAGE_H, PDFDoc: PDFDoc, payslip: payslip, bulkPayslips: bulkPayslips,
    tableReport: tableReport, downloadPdf: downloadPdf, fitText: fitText, textWidth: textWidth
  };
})(window);
