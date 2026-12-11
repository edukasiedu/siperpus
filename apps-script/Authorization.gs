/**
 * Authorization.gs — Validasi RBAC di sisi backend
 */
var Authz = {
  requireAuth: function (token) {
    var claims = AuthService.verifyToken(token);
    if (!claims) throw { code: 'UNAUTHORIZED', message: 'Sesi tidak valid atau telah berakhir.' };
    return claims;
  },

  requireRole: function (claims, allowedRoles) {
    if (allowedRoles.indexOf(claims.role) === -1) {
      throw { code: 'FORBIDDEN', message: 'Anda tidak memiliki hak akses untuk tindakan ini.' };
    }
  }
};
