/* NexaHR Preview — shared utilities (money, dates, words, files, escaping) */
(function (global) {
  'use strict';

  function pad2(n) { return String(n).padStart(2, '0'); }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function attr(value) { return esc(value); }

  function uid(prefix) {
    const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
    return (prefix || 'ID') + '-' + Date.now().toString(36).toUpperCase() + rnd;
  }

  function groupIndian(intStr) {
    if (intStr.length <= 3) return intStr;
    const last3 = intStr.slice(-3);
    const rest = intStr.slice(0, -3);
    return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
  }

  function formatPaise(paise, opts) {
    opts = opts || {};
    const symbol = opts.symbol !== false;
    const decimals = opts.decimals !== false;
    const n = Math.round(Number(paise) || 0);
    const neg = n < 0;
    const abs = Math.abs(n);
    const rupees = Math.floor(abs / 100);
    const p = abs % 100;
    let out = (symbol ? '\u20B9' : '') + groupIndian(String(rupees));
    if (decimals) out += '.' + pad2(p);
    return (neg ? '-' : '') + out;
  }

  function formatCompactINR(paise) {
    const n = Math.round(Number(paise) || 0);
    const neg = n < 0;
    const abs = Math.abs(n);
    const rupee = abs / 100;
    let out;
    if (rupee >= 1e7) out = '\u20B9' + (rupee / 1e7).toFixed(2) + ' Cr';
    else if (rupee >= 1e5) out = '\u20B9' + (rupee / 1e5).toFixed(2) + ' L';
    else if (rupee >= 1e3) out = '\u20B9' + (rupee / 1e3).toFixed(1) + 'K';
    else out = formatPaise(abs, { decimals: false });
    return (neg ? '-' : '') + out;
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('en-IN');
  }

  function parseRupees(value) {
    if (value === null || value === undefined) return null;
    let s = String(value).trim().replace(/[\u20B9,\s]/g, '');
    if (s === '') return null;
    if (!/^-?\d+(\.\d{0,2})?$/.test(s)) return null;
    const neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    const parts = s.split('.');
    const whole = parseInt(parts[0] || '0', 10);
    const frac = parseInt(((parts[1] || '') + '00').slice(0, 2), 10);
    const val = whole * 100 + frac;
    if (!Number.isSafeInteger(val)) return null;
    return neg ? -val : val;
  }

  function paiseToPlain(paise) {
    const n = Math.round(Number(paise) || 0);
    const neg = n < 0; const abs = Math.abs(n);
    const rupees = Math.floor(abs / 100); const p = abs % 100;
    return (neg ? '-' : '') + String(rupees) + (p ? '.' + pad2(p) : '');
  }

  function percentOf(paise, percent) {
    const bps = Math.round((Number(percent) || 0) * 100);
    return Math.round((Number(paise) || 0) * bps / 10000);
  }

  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function twoWords(n) {
    if (n < 20) return ONES[n];
    return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  }
  function threeWords(n) {
    const h = Math.floor(n / 100); const r = n % 100;
    let out = '';
    if (h) out += ONES[h] + ' Hundred';
    if (r) out += (out ? ' ' : '') + twoWords(r);
    return out;
  }
  function integerWords(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    if (n === 0) return 'Zero';
    let out = '';
    function part(divisor, label) {
      if (n >= divisor) {
        const q = Math.floor(n / divisor);
        out += (out ? ' ' : '') + integerWords(q) + ' ' + label;
        n = n % divisor;
      }
    }
    part(10000000, 'Crore');
    part(100000, 'Lakh');
    part(1000, 'Thousand');
    if (n > 0) out += (out ? ' ' : '') + threeWords(n);
    return out;
  }
  function amountInWords(paise) {
    const n = Math.round(Number(paise) || 0);
    const neg = n < 0; const abs = Math.abs(n);
    const rupees = Math.floor(abs / 100); const p = abs % 100;
    let out = (neg ? 'Minus ' : '') + 'Rupees ' + integerWords(rupees);
    if (p) out += ' and ' + twoWords(p) + ' Paise';
    return out + ' Only';
  }

  /* ---------- Dates (local time, ISO date strings YYYY-MM-DD) ---------- */
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function toISO(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }
  function parseISO(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
    const y = parseInt(iso.slice(0, 4), 10), m = parseInt(iso.slice(5, 7), 10), d = parseInt(iso.slice(8, 10), 10);
    return new Date(y, m - 1, d);
  }
  function monthKey(dateOrISO) {
    if (!dateOrISO) return monthKey(new Date());
    if (dateOrISO instanceof Date) return dateOrISO.getFullYear() + '-' + pad2(dateOrISO.getMonth() + 1);
    const s = String(dateOrISO);
    if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
    const d = parseISO(s) || new Date(s);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }
  function addMonths(month, n) {
    const parts = String(month).split('-');
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1 + n, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }
  function daysInMonth(month) {
    const parts = String(month).split('-');
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10), 0).getDate();
  }
  function monthEndISO(month) {
    return month + '-' + pad2(daysInMonth(month));
  }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthLabel(month) {
    const parts = String(month).split('-');
    const y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
    return (MONTHS[m - 1] || '') + ' ' + y;
  }
  function monthShortLabel(month) {
    const parts = String(month).split('-');
    return (MONTHS_SHORT[parseInt(parts[1], 10) - 1] || '') + " '" + String(parts[0]).slice(2);
  }
  function dateLabel(iso, withYear) {
    const d = parseISO(iso);
    if (!d) return '\u2014';
    return pad2(d.getDate()) + ' ' + MONTHS_SHORT[d.getMonth()] + (withYear === false ? '' : ' ' + d.getFullYear());
  }
  function dateTimeLabel(iso) {
    if (!iso) return '\u2014';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '\u2014';
    const h = d.getHours(); const ampm = h >= 12 ? 'PM' : 'AM'; const hh = h % 12 || 12;
    return pad2(d.getDate()) + ' ' + MONTHS_SHORT[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad2(hh) + ':' + pad2(d.getMinutes()) + ' ' + ampm;
  }
  function relativeTime(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '\u2014';
    const diff = Date.now() - d.getTime();
    const future = diff < 0;
    const s = Math.abs(diff) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ' + (future ? 'from now' : 'ago');
    if (s < 86400) return Math.floor(s / 3600) + 'h ' + (future ? 'from now' : 'ago');
    if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ' + (future ? 'from now' : 'ago');
    return dateLabel(toISO(d));
  }
  function addDaysISO(iso, n) {
    const d = parseISO(iso) || new Date();
    d.setDate(d.getDate() + n);
    return toISO(d);
  }
  function daysBetween(from, to) {
    const a = parseISO(from), b = parseISO(to);
    if (!a || !b) return 0;
    return Math.round((b - a) / 86400000) + 1;
  }
  function eachDate(from, to) {
    const out = []; let d = parseISO(from); const end = parseISO(to);
    if (!d || !end || end < d) return out;
    let guard = 0;
    while (d <= end && guard < 400) { out.push(toISO(d)); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); guard++; }
    return out;
  }
  function weekdayName(iso) {
    const d = parseISO(iso); if (!d) return '';
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
  }
  function lastMonths(count, endMonth) {
    const end = endMonth || monthKey(new Date());
    const out = [];
    for (let i = count - 1; i >= 0; i--) out.push(addMonths(end, -i));
    return out;
  }
  function monthsWithRuns(runs) {
    const set = {};
    (runs || []).forEach(function (r) { set[r.month] = true; });
    return Object.keys(set).sort().reverse();
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    const first = parts[0].charAt(0); const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  const AVATAR_COLORS = ['#2563EB', '#0E7490', '#7C3AED', '#BE185D', '#B45309', '#047857', '#4338CA', '#0369A1'];
  function colorFor(seed) {
    let h = 0; const s = String(seed || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
  }

  function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim()); }
  function isPhone(s) { return /^[+]?[\d\s-]{7,18}$/.test(String(s || '').trim()); }

  function csvCell(v) {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCSV(headers, rows) {
    const lines = [headers.map(csvCell).join(',')];
    (rows || []).forEach(function (r) { lines.push(r.map(csvCell).join(',')); });
    return '\uFEFF' + lines.join('\r\n');
  }
  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); } catch (e) {} URL.revokeObjectURL(url); }, 1500);
  }
  function downloadText(filename, content, mime) {
    downloadBlob(filename, new Blob([content], { type: mime || 'text/plain;charset=utf-8' }));
  }
  function downloadCSV(filename, headers, rows) {
    downloadText(filename, toCSV(headers, rows), 'text/csv;charset=utf-8');
  }
  function safeFilename(s) { return String(s || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, ''); }
  function fileSizeLabel(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1024 / 1024).toFixed(2) + ' MB';
  }
  function storageBytes() {
    try {
      const raw = localStorage.getItem('nexahr_saas_preview_v1') || '';
      return raw.length * 2;
    } catch (e) { return 0; }
  }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function sum(arr, fn) { return (arr || []).reduce(function (a, x, i) { return a + (fn ? fn(x, i) : x); }, 0); }
  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function readFileAsDataURL(file, maxBytes, allowMime) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('No file selected'));
      if (allowMime && allowMime.length && allowMime.indexOf(file.type) === -1) {
        return reject(new Error('Unsupported file type: ' + (file.type || 'unknown')));
      }
      if (file.size > maxBytes) return reject(new Error('File is too large (' + fileSizeLabel(file.size) + '). Max ' + fileSizeLabel(maxBytes) + '.'));
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error('Could not read file')); };
      reader.readAsDataURL(file);
    });
  }

  /* Resize an image client-side and return a JPEG data URL (keeps localStorage small and PDFs embeddable). */
  function readImageAsJpeg(file, maxBytes, maxDim) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('No file selected'));
      const okTypes = ['image/png', 'image/jpeg', 'image/webp'];
      if (okTypes.indexOf(file.type) === -1) return reject(new Error('Please choose a PNG, JPG or WebP image.'));
      if (file.size > (maxBytes || 5 * 1024 * 1024)) return reject(new Error('Image is too large (max 5 MB before resizing).'));
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read the image.')); };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('That image could not be loaded.')); };
        img.onload = function () {
          try {
            const dim = maxDim || 320;
            const scale = Math.min(1, dim / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale)); const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
            if (dataUrl.length * 0.75 > (maxBytes || 250 * 1024)) dataUrl = canvas.toDataURL('image/jpeg', 0.68);
            resolve(dataUrl);
          } catch (e) { reject(new Error('Image processing failed.')); }
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function debounce(fn, wait) {
    let t; return function () { const args = arguments, ctx = this; clearTimeout(t); t = setTimeout(function () { fn.apply(ctx, args); }, wait || 200); };
  }

  global.U = {
    pad2: pad2, esc: esc, attr: attr, uid: uid, formatPaise: formatPaise, formatCompactINR: formatCompactINR,
    formatNumber: formatNumber, parseRupees: parseRupees, paiseToPlain: paiseToPlain, percentOf: percentOf,
    integerWords: integerWords, amountInWords: amountInWords,
    todayISO: todayISO, toISO: toISO, parseISO: parseISO, monthKey: monthKey, addMonths: addMonths,
    daysInMonth: daysInMonth, monthEndISO: monthEndISO, monthLabel: monthLabel, monthShortLabel: monthShortLabel,
    dateLabel: dateLabel, dateTimeLabel: dateTimeLabel, relativeTime: relativeTime, addDaysISO: addDaysISO,
    daysBetween: daysBetween, eachDate: eachDate, weekdayName: weekdayName, lastMonths: lastMonths,
    monthsWithRuns: monthsWithRuns, MONTHS: MONTHS, MONTHS_SHORT: MONTHS_SHORT,
    initials: initials, colorFor: colorFor, isEmail: isEmail, isPhone: isPhone,
    csvCell: csvCell, toCSV: toCSV, downloadBlob: downloadBlob, downloadText: downloadText, downloadCSV: downloadCSV,
    safeFilename: safeFilename, fileSizeLabel: fileSizeLabel, storageBytes: storageBytes, clamp: clamp, sum: sum,
    deepClone: deepClone, readFileAsDataURL: readFileAsDataURL, readImageAsJpeg: readImageAsJpeg, debounce: debounce
  };
})(window);
