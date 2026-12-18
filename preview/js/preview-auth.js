/* NexaHR Preview — local preview authentication gate.
 * This is NOT production authentication. It exists only for the static file://
 * preview so the login UX can be demonstrated without a backend.
 * Real deployments authenticate via the NexaHR API (bcrypt + server-side sessions).
 */
(function (global) {
  'use strict';
  const SESSION_KEY = 'nexahr_preview_auth_v1';
  const DEV_SIM_KEY = 'nexahr_preview_dev_role_sim_v1';
  const SALT = 'nexahr-preview-v1';

  /* Preview-only demo accounts. Passwords are verified by SHA-256 hash comparison
   * in-browser (never plaintext comparison/storage of the real password). These
   * credentials are local-preview-only and are displayed on the preview login screen. */
  const USERS = [
    { id: 'USR-PLAT-001', email: 'admin@nexahr.app', name: 'Aarav Shah', role: 'SUPER_ADMIN', companyId: null, platformLevel: true,
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' },
    { id: 'USR-D-001', email: 'admin@auroratech.demo', name: 'Ananya Rao', role: 'COMPANY_ADMIN', companyId: 'CMP-D1001', platformLevel: false,
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' },
    { id: 'USR-D-002', email: 'priya.sharma@auroratech.demo', name: 'Priya Sharma', role: 'HR_ADMIN', companyId: 'CMP-D1001', platformLevel: false,
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' },
    { id: 'USR-D-003', email: 'payroll@auroratech.demo', name: 'Deepak Nair', role: 'PAYROLL_ADMIN', companyId: 'CMP-D1001', platformLevel: false,
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' },
    { id: 'USR-D-005', email: 'accounts@meridianmfg.demo', name: 'Meera Joshi', role: 'ACCOUNTS', companyId: 'CMP-D1002', platformLevel: false,
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' },
    { id: 'USR-D-007', email: 'manager@bluepeakretail.demo', name: 'Aditya Rao', role: 'MANAGER', companyId: 'CMP-D1003', platformLevel: false,
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' },
    { id: 'EMP-D-001', email: 'arjun.mehta@auroratech.demo', name: 'Arjun Mehta', role: 'EMPLOYEE', companyId: 'CMP-D1001', platformLevel: false, employeeId: 'EMP-D-001',
      passwordHash: 'fdf33fe3df4bb422d8ecd304bdc51b146ff927c917d63370e3179db3ceaa76de' }
  ];

  function toHex(buffer) {
    const bytes = new Uint8Array(buffer);
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }

  async function hashPassword(password) {
    const text = SALT + ':' + String(password || '');
    const enc = new TextEncoder().encode(text);
    if (global.crypto && global.crypto.subtle && global.crypto.subtle.digest) {
      const buf = await global.crypto.subtle.digest('SHA-256', enc);
      return toHex(buf);
    }
    /* Fallback for extremely old browsers: simple non-cryptographic hash (preview only). */
    let h = 2166136261;
    for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }

  function safeEqual(a, b) {
    const aa = String(a || ''); const bb = String(b || '');
    if (aa.length !== bb.length) return false;
    let diff = 0;
    for (let i = 0; i < aa.length; i += 1) diff |= aa.charCodeAt(i) ^ bb.charCodeAt(i);
    return diff === 0;
  }

  function publicSession(user) {
    return { id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.companyId || null, platformLevel: !!user.platformLevel, employeeId: user.employeeId || null, signedInAt: new Date().toISOString() };
  }

  function readSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.email) return null;
      const user = USERS.filter(function (u) { return u.email.toLowerCase() === String(data.email).toLowerCase(); })[0];
      if (!user) return null;
      // Keep role/company bound to the known preview account (no client-side role escalation).
      return publicSession(user);
    } catch (e) { return null; }
  }

  function writeSession(user) { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: user.email })); }
  function clearSession() { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(DEV_SIM_KEY); }

  async function signIn(email, password) {
    const normalized = String(email || '').trim().toLowerCase();
    const user = USERS.filter(function (u) { return u.email.toLowerCase() === normalized; })[0];
    const hash = await hashPassword(password);
    /* Constant-work behavior: always hash even when user is unknown. */
    if (!user || !safeEqual(hash, user.passwordHash)) {
      return { ok: false, error: 'Invalid email or password.' };
    }
    writeSession(user);
    return { ok: true, session: publicSession(user) };
  }

  function signOut() { clearSession(); }
  function session() { return readSession(); }
  function users() { return USERS.map(function (u) { return { email: u.email, name: u.name, role: u.role, companyId: u.companyId }; }); }

  function devRoleSimulationEnabled() { return sessionStorage.getItem(DEV_SIM_KEY) === '1'; }
  function setDevRoleSimulationEnabled(v) {
    if (v) sessionStorage.setItem(DEV_SIM_KEY, '1');
    else sessionStorage.removeItem(DEV_SIM_KEY);
  }

  global.PreviewAuth = {
    USERS: USERS,
    hashPassword: hashPassword,
    signIn: signIn,
    signOut: signOut,
    session: session,
    users: users,
    devRoleSimulationEnabled: devRoleSimulationEnabled,
    setDevRoleSimulationEnabled: setDevRoleSimulationEnabled
  };
})(window);
