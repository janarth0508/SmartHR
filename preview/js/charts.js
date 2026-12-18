/* NexaHR Preview — lightweight dependency-free SVG charts (area, bars, donut) */
(function (global) {
  'use strict';
  let uidCounter = 0;

  function niceMax(max) {
    if (!isFinite(max) || max <= 0) return 1;
    const exp = Math.floor(Math.log10(max)); const base = Math.pow(10, exp); const f = max / base;
    let nf; if (f <= 1) nf = 1; else if (f <= 2) nf = 2; else if (f <= 2.5) nf = 2.5; else if (f <= 5) nf = 5; else nf = 10;
    return nf * base;
  }

  function area(opts) {
    opts = opts || {};
    const labels = opts.labels || [], values = (opts.values || []).map(function (v) { return Number(v) || 0; });
    const W = opts.width || 600, H = opts.height || 232, pl = 52, pr = 16, pt = 22, pb = 34;
    const iw = W - pl - pr, ih = H - pt - pb;
    let max = niceMax(Math.max.apply(null, values.concat([0])));
    if (opts.integer) max = Math.max(4, Math.ceil(max / 4) * 4);
    const fmt = opts.format || function (v) { return String(v); };
    const fmtAxis = opts.axisFormat || fmt;
    const n = Math.max(1, values.length);
    const xs = values.map(function (_, i) { return pl + (n === 1 ? iw / 2 : (i / (n - 1)) * iw); });
    const ys = values.map(function (v) { return pt + ih - (v / max) * ih; });
    const gid = 'gradArea' + (++uidCounter);
    let svg = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + U.esc(opts.ariaLabel || 'Area chart') + '">';
    svg += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + (opts.color || '#2563EB') + '" stop-opacity="0.24"/><stop offset="100%" stop-color="' + (opts.color || '#2563EB') + '" stop-opacity="0.01"/></linearGradient></defs>';
    for (let t = 0; t <= 4; t++) {
      const y = pt + ih - (t / 4) * ih;
      svg += '<line x1="' + pl + '" y1="' + y + '" x2="' + (W - pr) + '" y2="' + y + '" stroke="#E8EEF6" stroke-width="1" ' + (t === 0 ? '' : 'stroke-dasharray="4 5"') + '/>';
      svg += '<text x="' + (pl - 9) + '" y="' + (y + 3.5) + '" text-anchor="end" font-size="10" fill="#8492A6">' + U.esc(fmtAxis(max * t / 4)) + '</text>';
    }
    if (values.length) {
      let line = '';
      if (values.length === 1) line = 'M ' + xs[0] + ' ' + ys[0];
      else {
        line = 'M ' + xs[0] + ' ' + ys[0];
        for (let i = 0; i < values.length - 1; i++) {
          const mx = (xs[i] + xs[i + 1]) / 2;
          line += ' C ' + mx + ' ' + ys[i] + ', ' + mx + ' ' + ys[i + 1] + ', ' + xs[i + 1] + ' ' + ys[i + 1];
        }
      }
      const areaPath = line + ' L ' + xs[xs.length - 1] + ' ' + (pt + ih) + ' L ' + xs[0] + ' ' + (pt + ih) + ' Z';
      svg += '<path d="' + areaPath + '" fill="url(#' + gid + ')"/>';
      svg += '<path d="' + line + '" fill="none" stroke="' + (opts.color || '#2563EB') + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
      values.forEach(function (v, i) {
        svg += '<g class="chart-point"><circle cx="' + xs[i] + '" cy="' + ys[i] + '" r="8" fill="transparent"><title>' + U.esc(labels[i] + ': ' + fmt(v)) + '</title></circle>';
        svg += '<circle cx="' + xs[i] + '" cy="' + ys[i] + '" r="4" fill="#fff" stroke="' + (opts.color || '#2563EB') + '" stroke-width="2.4" pointer-events="none"/></g>';
      });
    }
    labels.forEach(function (lab, i) {
      svg += '<text x="' + xs[i] + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10.5" fill="#64748B" font-weight="600">' + U.esc(lab) + '</text>';
    });
    svg += '</svg>';
    return svg;
  }

  function bars(opts) {
    opts = opts || {};
    const labels = opts.labels || [], values = (opts.values || []).map(function (v) { return Number(v) || 0; });
    const W = opts.width || 600, H = opts.height || 232, pl = 52, pr = 16, pt = 24, pb = 34;
    const iw = W - pl - pr, ih = H - pt - pb;
    let max = niceMax(Math.max.apply(null, values.concat([0])));
    if (opts.integer) max = Math.max(4, Math.ceil(max / 4) * 4);
    const fmt = opts.format || function (v) { return String(v); };
    const fmtAxis = opts.axisFormat || fmt;
    const n = Math.max(1, values.length);
    const step = iw / n; const bw = Math.min(46, step * 0.52);
    const color = opts.color || '#1D4ED8';
    let svg = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + U.esc(opts.ariaLabel || 'Bar chart') + '">';
    for (let t = 0; t <= 4; t++) {
      const y = pt + ih - (t / 4) * ih;
      svg += '<line x1="' + pl + '" y1="' + y + '" x2="' + (W - pr) + '" y2="' + y + '" stroke="#E8EEF6" stroke-width="1" ' + (t === 0 ? '' : 'stroke-dasharray="4 5"') + '/>';
      svg += '<text x="' + (pl - 9) + '" y="' + (y + 3.5) + '" text-anchor="end" font-size="10" fill="#8492A6">' + U.esc(fmtAxis(max * t / 4)) + '</text>';
    }
    values.forEach(function (v, i) {
      const h = Math.max(0, (v / max) * ih);
      const x = pl + i * step + (step - bw) / 2; const y = pt + ih - h;
      svg += '<g class="chart-bar"><rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(h, 1.5) + '" rx="' + Math.min(6, bw / 2) + '" fill="' + color + '" opacity="' + (v > 0 ? '0.92' : '0.25') + '"><title>' + U.esc(labels[i] + ': ' + fmt(v)) + '</title></rect>';
      if (v > 0) svg += '<text x="' + (x + bw / 2) + '" y="' + (y - 6) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">' + U.esc(fmt(v)) + '</text>';
      svg += '</g>';
      svg += '<text x="' + (pl + i * step + step / 2) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10.5" fill="#64748B" font-weight="600">' + U.esc(labels[i]) + '</text>';
    });
    svg += '</svg>';
    return svg;
  }

  function donut(items, opts) {
    opts = opts || {};
    const list = (items || []).filter(function (i) { return Number(i.value) > 0; });
    const total = list.reduce(function (a, b) { return a + Number(b.value); }, 0);
    const fmt = opts.format || function (v) { return String(v); };
    const size = 186, r = 66, c = 2 * Math.PI * r; let offset = 0;
    let svg = '<svg class="donut-svg" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="' + U.esc(opts.ariaLabel || 'Distribution chart') + '">';
    svg += '<circle cx="93" cy="93" r="' + r + '" fill="none" stroke="#EEF2F7" stroke-width="22"/>';
    if (total > 0) {
      list.forEach(function (it) {
        const frac = Number(it.value) / total; const len = frac * c;
        svg += '<circle cx="93" cy="93" r="' + r + '" fill="none" stroke="' + (it.color || '#2563EB') + '" stroke-width="22" stroke-dasharray="' + Math.max(0, len - 2.5) + ' ' + (c - Math.max(0, len - 2.5)) + '" stroke-dashoffset="' + (-offset) + '" stroke-linecap="butt" transform="rotate(-90 93 93)"><title>' + U.esc(it.label + ': ' + fmt(Number(it.value))) + '</title></circle>';
        offset += len;
      });
    }
    svg += '<text x="93" y="88" text-anchor="middle" font-size="26" font-weight="800" fill="#0F172A">' + U.esc(opts.centerValue != null ? opts.centerValue : total) + '</text>';
    svg += '<text x="93" y="107" text-anchor="middle" font-size="10.5" fill="#7B8A9E" font-weight="600">' + U.esc(opts.centerLabel || 'Total') + '</text></svg>';
    let legend = '<div class="donut-legend">';
    if (!list.length) legend += '<div class="muted small">No distributed data yet.</div>';
    list.forEach(function (it) {
      const pct = total ? Math.round((Number(it.value) / total) * 100) : 0;
      legend += '<div class="legend-row"><span class="legend-dot" style="background:' + (it.color || '#2563EB') + '"></span><span class="legend-label">' + U.esc(it.label) + '</span><span class="legend-val">' + U.esc(fmt(Number(it.value))) + ' <em>' + pct + '%</em></span></div>';
    });
    legend += '</div>';
    return '<div class="donut-wrap">' + svg + legend + '</div>';
  }

  global.Charts = { area: area, bars: bars, donut: donut, niceMax: niceMax };
})(window);
