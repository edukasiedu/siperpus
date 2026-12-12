/**
 * MemberService.gs — Manajemen anggota, persetujuan pendaftaran, dan wishlist
 */
var MemberService = {
  list: function (claims) {
    Authz.requireRole(claims, [CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN, CONFIG.ROLES.PUSTAKAWAN]);
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS);
    var memberByUid = {};
    members.forEach(function (m) { memberByUid[m.user_id] = m; });

    var users = Repo.findAll(CONFIG.SHEETS.USERS, function (u) {
      return !claims.sid || u.school_id === claims.sid || !u.school_id;
    }).map(function (u) {
      var m = memberByUid[u.user_id] || {};
      return {
        user_id: u.user_id,
        school_id: u.school_id || 'sch_01',
        email: u.email,
        display_name: u.display_name,
        role: u.role,
        account_status: u.account_status,
        member_id: m.member_id || '',
        member_number: m.member_number || 'MENUNGGU',
        education_level: m.education_level || 'SMA',
        class_name: m.class_name || '-',
        qr_token: m.qr_token || ''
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
      var qrToken = 'QR-MBR-' + Utilities.getUuid().slice(0, 6).toUpperCase();
      Repo.updateById(CONFIG.SHEETS.MEMBERS, 'user_id', payload.user_id, {
        member_number: memberNo,
        qr_token: qrToken,
        approval_status: 'ACTIVE',
        join_date: now,
        updated_at: now
      });
    } else {
      Repo.updateById(CONFIG.SHEETS.MEMBERS, 'user_id', payload.user_id, {
        approval_status: 'REJECTED',
        updated_at: now
      });
    }
    return { data: { user_id: payload.user_id, account_status: status } };
  },

  toggleWishlist: function (claims, payload) {
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.user_id === claims.uid; });
    var mbrId = members.length ? members[0].member_id : claims.uid;
    var existing = Repo.findAll(CONFIG.SHEETS.WISHLISTS, function (w) {
      return w.member_id === mbrId && w.book_id === payload.book_id;
    });
    if (existing.length) {
      Repo.deleteById(CONFIG.SHEETS.WISHLISTS, 'wishlist_id', existing[0].wishlist_id);
      return { data: { added: false } };
    }
    Repo.insert(CONFIG.SHEETS.WISHLISTS, {
      wishlist_id: 'wl_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      member_id: mbrId,
      book_id: payload.book_id,
      created_at: new Date().toISOString()
    });
    return { data: { added: true } };
  }
};
