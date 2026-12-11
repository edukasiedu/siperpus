/**
 * MemberService.gs — Manajemen anggota dan persetujuan pendaftaran oleh Admin
 */
var MemberService = {
  list: function (claims) {
    Authz.requireRole(claims, [CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN, CONFIG.ROLES.PUSTAKAWAN]);
    var users = Repo.findAll(CONFIG.SHEETS.USERS, function (u) {
      return u.school_id === claims.sid;
    }).map(function (u) {
      return {
        user_id: u.user_id,
        email: u.email,
        display_name: u.display_name,
        role: u.role,
        account_status: u.account_status
      };
    });
    return { data: { items: users } };
  },

  approve: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var now = new Date().toISOString();
    var status = payload.approve ? 'ACTIVE' : 'REJECTED';
    Repo.updateById(CONFIG.SHEETS.USERS, 'user_id', payload.user_id, {
      account_status: status,
      updated_at: now
    });
    if (payload.approve) {
      var memberNo = 'ANG-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
      Repo.updateById(CONFIG.SHEETS.MEMBERS, 'user_id', payload.user_id, {
        member_number: memberNo,
        approval_status: 'ACTIVE',
        join_date: now,
        updated_at: now
      });
    }
    return { data: { user_id: payload.user_id, account_status: status } };
  }
};
