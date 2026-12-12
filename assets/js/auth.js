/**
 * Manajemen Autentikasi, Keamanan Sesi (Auto-Logout 1 Jam), Integritas Token & Hash URL SIPERPUS
 */
window.SiperpusAuth = (function () {
  const KEY = window.SIPERPUS_CONFIG.SESSION_STORAGE_KEY;
  const ACTIVITY_KEY = 'siperpus_last_activity_at';
  const IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 1 Jam (3.600.000 ms)
  const APP_SALT = 'SIPERPUS_SEC_2026_V3_SALT';

  let lastTouch = 0;
  let monitorStarted = false;

  function computeChecksum(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    const full = APP_SALT + '|' + str;
    for (let i = 0; i < full.length; i++) {
      const ch = full.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + (i << 3);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
  }

  function hashPassword(password) {
    return 'spw_' + computeChecksum('PW|' + String(password || ''));
  }

  function encodeToken(rawValue) {
    const plain = String(rawValue || '');
    const b64 = btoa(unescape(encodeURIComponent(plain)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const sig = computeChecksum('TOK|' + b64).slice(0, 6);
    return `${b64}.${sig}`;
  }

  function decodeToken(token) {
    try {
      const parts = String(token || '').split('.');
      if (parts.length !== 2) return null;
      const [b64, sig] = parts;
      if (computeChecksum('TOK|' + b64).slice(0, 6) !== sig) return null;
      const pad = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
      return decodeURIComponent(escape(atob(pad)));
    } catch {
      return null;
    }
  }

  function maskPageUrl(pageKey) {
    try {
      if (window.location.search || (window.location.hash && window.location.hash.startsWith('#ref='))) return;
      const hashedRoute = computeChecksum('ROUTE|' + (pageKey || window.location.pathname));
      window.history.replaceState(null, '', `${window.location.pathname}#/s/${hashedRoute}`);
    } catch {
      // Abaikan jika browser membatasi history API
    }
  }

  function signSessionPayload(sessionData) {
    const core = JSON.stringify({
      token: sessionData.token,
      user_id: sessionData.user?.user_id,
      role: sessionData.user?.role,
      member_id: sessionData.user?.member_id,
      issued_at: sessionData.issued_at
    });
    return computeChecksum('SESS|' + core);
  }

  function touchActivity(force = false) {
    const now = Date.now();
    if (!force && now - lastTouch < 15000) return;
    lastTouch = now;
    try {
      localStorage.setItem(ACTIVITY_KEY, String(now));
    } catch {
      // Abaikan
    }
  }

  function isSessionExpired() {
    const rawAct = localStorage.getItem(ACTIVITY_KEY);
    if (!rawAct) return false;
    const elapsed = Date.now() - Number(rawAct);
    return Number.isFinite(elapsed) && elapsed > IDLE_TIMEOUT_MS;
  }

  function clearSession() {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
    localStorage.removeItem(ACTIVITY_KEY);
  }

  function getSession() {
    try {
      if (isSessionExpired()) {
        clearSession();
        return null;
      }
      const raw = sessionStorage.getItem(KEY) || localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.user || !parsed.sig) {
        clearSession();
        return null;
      }
      if (signSessionPayload(parsed) !== parsed.sig) {
        // Sesi dimanipulasi -> paksa keluar
        clearSession();
        return null;
      }
      return parsed;
    } catch {
      clearSession();
      return null;
    }
  }

  function setSession(sessionData, remember = true) {
    const enriched = Object.assign({}, sessionData, { issued_at: Date.now() });
    enriched.sig = signSessionPayload(enriched);
    const str = JSON.stringify(enriched);
    sessionStorage.setItem(KEY, str);
    if (remember) {
      localStorage.setItem(KEY, str);
    }
    touchActivity(true);
  }

  function startSessionMonitor() {
    if (monitorStarted) return;
    monitorStarted = true;
    ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, () => touchActivity(false), { passive: true });
    });
    window.addEventListener('focus', () => {
      if (isSessionExpired()) logout('expired');
    });
    setInterval(() => {
      if (getSession() === null && localStorage.getItem(KEY) === null && sessionStorage.getItem(KEY) === null) {
        return;
      }
      if (isSessionExpired()) {
        logout('expired');
      }
    }, 30000);
  }

  function getDashboardPath(role) {
    const R = window.SIPERPUS_CONFIG.ROLES;
    const prefix = window.SIPERPUS_BASE_PATH || '';
    if (role === R.SUPER_ADMIN || role === R.ADMIN_SEKOLAH) return `${prefix}dashboard/admin.html`;
    if (role === R.PUSTAKAWAN) return `${prefix}dashboard/librarian.html`;
    return `${prefix}dashboard/member.html`;
  }

  function logout(reason) {
    clearSession();
    const prefix = window.SIPERPUS_BASE_PATH || '';
    const suffix = reason === 'expired' ? '#expired=1' : '';
    window.location.href = `${prefix}login.html${suffix}`;
  }

  return {
    getSession,
    setSession,
    clearSession,
    getDashboardPath,
    logout,
    touchActivity,
    startSessionMonitor,
    hashPassword,
    encodeToken,
    decodeToken,
    maskPageUrl
  };
})();
