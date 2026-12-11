/**
 * Route Guards — Proteksi akses halaman, auto-logout 1 jam, dan masking URL hash.
 */
window.SiperpusGuards = (function () {
  function requireAuth(allowedRoles) {
    const hadActivity = Boolean(localStorage.getItem('siperpus_last_activity_at'));
    const session = window.SiperpusAuth.getSession();
    const prefix = window.SIPERPUS_BASE_PATH || '';

    if (!session || !session.user) {
      window.location.href = `${prefix}login.html${hadActivity ? '#expired=1' : ''}`;
      return null;
    }

    if (session.user.account_status !== 'ACTIVE') {
      window.location.href = `${prefix}verify-account.html`;
      return null;
    }

    if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
      if (!allowedRoles.includes(session.user.role)) {
        window.location.href = window.SiperpusAuth.getDashboardPath(session.user.role);
        return null;
      }
    }

    window.SiperpusAuth.touchActivity(true);
    window.SiperpusAuth.startSessionMonitor();
    return session;
  }

  return { requireAuth };
})();
