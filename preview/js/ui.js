/* NexaHR Preview — toasts, accessible modals, confirmation dialogs, badges */
(function (global) {
  'use strict';
  const U = global.U;

  function toast(message, type, duration) {
    let root = document.getElementById('toast-root');
    if (!root) { root = document.createElement('div'); root.id = 'toast-root'; document.body.appendChild(root); }
    const kind = type || 'success';
    const icons = { success: 'checkCircle', error: 'alert', info: 'info', warn: 'alert' };
    const el = document.createElement('div');
    el.className = 'toast toast-' + kind; el.setAttribute('role', 'status');
    el.innerHTML = '<span class="toast-ico">' + global.Icon(icons[kind] || 'info', 18) + '</span><div class="toast-msg">' + U.esc(message) + '</div>' +
      '<button type="button" class="toast-x" aria-label="Dismiss notification">' + global.Icon('x', 14) + '</button>';
    const remove = function () { if (!el.parentNode) return; el.classList.add('toast-out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220); };
    el.querySelector('.toast-x').addEventListener('click', remove);
    root.appendChild(el);
    while (root.children.length > 5) root.removeChild(root.firstChild);
    setTimeout(remove, duration || 4200);
  }

  let lastFocus = null;
  const UI = {
    toast: toast,
    _confirm: null, _onClose: null, _savedOverflow: '',

    openModal: function (opts) {
      opts = opts || {};
      const root = document.getElementById('modal-root');
      if (!root) return;
      if (!root.innerHTML.trim()) {
        lastFocus = document.activeElement;
        UI._savedOverflow = document.body.style.overflow || '';
      }
      const size = opts.size || 'md';
      root.innerHTML = '<div class="modal-backdrop" id="modal-backdrop">' +
        '<div class="modal modal-' + size + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<div class="modal-head"><div><h3 class="modal-title" id="modal-title">' + U.esc(opts.title || '') + '</h3>' +
        (opts.subtitle ? '<p class="modal-sub">' + U.esc(opts.subtitle) + '</p>' : '') + '</div>' +
        '<button type="button" class="icon-btn modal-x" data-action="modal-close" aria-label="Close dialog">' + global.Icon('x', 18) + '</button></div>' +
        '<div class="modal-body" id="modal-body">' + (opts.body || '') + '</div>' +
        (opts.footer === false ? '' : '<div class="modal-foot" id="modal-foot">' + (opts.footer || '') + '</div>') +
        '</div></div>';
      document.body.style.overflow = 'hidden';
      const backdrop = document.getElementById('modal-backdrop');
      backdrop.addEventListener('mousedown', function (e) { if (e.target === backdrop) UI.closeModal(); });
      setTimeout(function () {
        const f = root.querySelector('.modal-body input:not([type=hidden]):not([disabled]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled]), .modal-foot .btn-primary');
        if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
      }, 30);
    },

    closeModal: function () {
      const root = document.getElementById('modal-root');
      if (!root) return;
      root.innerHTML = '';
      document.body.style.overflow = UI._savedOverflow || '';
      UI._confirm = null; UI._onClose = null;
      if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      lastFocus = null;
    },
    isModalOpen: function () { const r = document.getElementById('modal-root'); return !!(r && r.innerHTML.trim()); },
    setModalBody: function (html) { const b = document.getElementById('modal-body'); if (b) b.innerHTML = html; },
    setModalFooter: function (html) { const f = document.getElementById('modal-foot'); if (f) f.innerHTML = html; },

    confirm: function (opts) {
      opts = opts || {};
      const tone = opts.tone || 'danger';
      const btnCls = tone === 'danger' ? 'btn-danger' : (tone === 'warn' ? 'btn-warn' : 'btn-primary');
      const iconName = opts.icon || (tone === 'danger' ? 'alert' : 'info');
      const requireText = opts.requireText || null;
      UI._confirm = opts;
      UI.openModal({
        title: opts.title || 'Please confirm', size: 'sm', footer: false,
        body: '<div class="confirm-box"><div class="confirm-ico confirm-' + tone + '">' + global.Icon(iconName, 24) + '</div>' +
          '<div class="confirm-copy"><div class="confirm-msg">' + (opts.message || '') + '</div>' +
          (requireText ? '<div class="field" style="margin-top:14px"><label for="ui-confirm-text">' + U.esc(opts.requireTextLabel || ('Type ' + requireText + ' to confirm')) + '</label>' +
            '<input class="input" id="ui-confirm-text" autocomplete="off" placeholder="' + U.attr(requireText) + '"></div>' : '') +
          '</div></div>' +
          '<div class="confirm-actions"><button type="button" class="btn btn-secondary" data-action="modal-close">' + U.esc(opts.cancelLabel || 'Cancel') + '</button>' +
          '<button type="button" class="btn ' + btnCls + '" id="ui-confirm-ok"' + (requireText ? ' disabled' : '') + '>' + U.esc(opts.confirmLabel || 'Confirm') + '</button></div>'
      });
      const ok = document.getElementById('ui-confirm-ok'); const txt = document.getElementById('ui-confirm-text');
      if (txt && ok) {
        txt.addEventListener('input', function () { ok.disabled = txt.value.trim() !== requireText; });
        txt.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !ok.disabled) { e.preventDefault(); ok.click(); } });
      }
      if (ok) ok.addEventListener('click', function () {
        if (txt && txt.value.trim() !== requireText) return;
        const fn = opts.onConfirm; UI.closeModal(); if (typeof fn === 'function') fn();
      });
      if (txt) setTimeout(function () { try { txt.focus(); } catch (e) {} }, 40);
    }
  };

  /* Direct handlers for modal close buttons */
  document.addEventListener('click', function (e) {
    const btn = e.target.closest ? e.target.closest('[data-action="modal-close"]') : null;
    if (btn) { e.preventDefault(); UI.closeModal(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && UI.isModalOpen()) { e.preventDefault(); UI.closeModal(); }
  });

  UI.companyTone = { ACTIVE: 'green', TRIAL: 'amber', SUSPENDED: 'red' };
  UI.companyLabel = { ACTIVE: 'Active', TRIAL: 'Trial', SUSPENDED: 'Suspended' };
  UI.empTone = { ACTIVE: 'green', PROBATION: 'blue', ON_LEAVE: 'amber', RESIGNED: 'slate', TERMINATED: 'red' };
  UI.empLabel = { ACTIVE: 'Active', PROBATION: 'Probation', ON_LEAVE: 'On Leave', RESIGNED: 'Resigned', TERMINATED: 'Terminated' };
  UI.runTone = { DRAFT: 'slate', REVIEWED: 'blue', APPROVED: 'violet', LOCKED: 'green' };
  UI.runLabel = { DRAFT: 'Draft', REVIEWED: 'Reviewed', APPROVED: 'Approved', LOCKED: 'Locked' };
  UI.attTone = { PRESENT: 'green', ABSENT: 'red', HALF_DAY: 'amber', PAID_LEAVE: 'blue', UNPAID_LEAVE: 'rose', WEEKLY_OFF: 'slate', HOLIDAY: 'violet' };
  UI.leaveTone = { PENDING: 'amber', APPROVED: 'green', REJECTED: 'red' };
  UI.leaveLabel = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' };
  UI.leaveTypeLabel = { CASUAL: 'Casual Leave', SICK: 'Sick Leave', EARNED: 'Earned Leave', UNPAID: 'Unpaid Leave' };

  UI.badge = function (label, tone) { return '<span class="badge badge-' + (tone || 'slate') + '">' + U.esc(label) + '</span>'; };
  UI.companyBadge = function (status) { return UI.badge(UI.companyLabel[status] || status, UI.companyTone[status] || 'slate'); };
  UI.empBadge = function (status) { return UI.badge(UI.empLabel[status] || status, UI.empTone[status] || 'slate'); };
  UI.runBadge = function (status) { return UI.badge(UI.runLabel[status] || status, UI.runTone[status] || 'slate'); };
  UI.attBadge = function (status) { return UI.badge((global.E.STATUS && global.E.STATUS[status]) || status, UI.attTone[status] || 'slate'); };
  UI.demoBadge = function (isDemo) { return isDemo ? '<span class="demo-badge" title="Sample data generated for preview only">DEMO</span>' : ''; };
  UI.avatar = function (name, photo, cls) {
    return '<span class="avatar ' + (cls || '') + '">' + (photo ? '<img src="' + U.attr(photo) + '" alt="">' : U.esc(U.initials(name))) + '</span>';
  };
  UI.companyLogo = function (company, cls) {
    const bg = U.colorFor(company.id);
    return '<span class="company-logo ' + (cls || '') + '" style="background:' + bg + '">' + (company.logo ? '<img src="' + U.attr(company.logo) + '" alt="">' : U.esc(U.initials(company.name))) + '</span>';
  };
  UI.empty = function (icon, title, desc, actions) {
    return '<div class="empty"><div class="empty-icon">' + global.Icon(icon || 'sparkles', 26) + '</div><div class="empty-title">' + U.esc(title) + '</div>' +
      '<div class="empty-desc">' + (desc || '') + '</div>' + (actions ? '<div class="empty-actions">' + actions + '</div>' : '') + '</div>';
  };
  UI.banner = function (tone, icon, html) {
    return '<div class="banner banner-' + tone + '"><span class="banner-ico">' + global.Icon(icon || 'info', 17) + '</span><div>' + html + '</div></div>';
  };

  global.UI = UI;
})(window);
