/**
 * SettingsService.gs — Kebijakan Peminjaman, Pengumuman & Ringkasan Dashboard
 */
var SettingsService = {
  getPolicies: function () {
    var pol = LoanService._getPolicies();
    var anns = Repo.findAll(CONFIG.SHEETS.ANNOUNCEMENTS, function (a) { return a.status !== 'DELETED'; });
    anns.reverse();
    return {
      data: {
        policies: pol,
        announcements: anns,
        school_profile: LoanService._getSchoolProfile()
      }
    };
  },

  updatePolicies: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var now = new Date().toISOString();
    var existing = Repo.findAll(CONFIG.SHEETS.POLICIES);
    var patch = {
      max_active_loans: Number(payload.max_active_loans || 3),
      loan_duration_days: Number(payload.loan_duration_days || 7),
      max_renewals: Number(payload.max_renewals || 2),
      late_fee_per_day: Number(payload.late_fee_per_day || 0),
      updated_at: now
    };
    if (existing.length) {
      Repo.updateById(CONFIG.SHEETS.POLICIES, 'policy_id', existing[0].policy_id, patch);
    } else {
      patch.policy_id = 'pol_default';
      patch.school_id = claims.sid || 'sch_01';
      patch.member_type = 'ALL';
      patch.education_level = 'ALL';
      patch.active = true;
      Repo.insert(CONFIG.SHEETS.POLICIES, patch);
    }
    return { data: patch };
  },

  createAnnouncement: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN, CONFIG.ROLES.PUSTAKAWAN]);
    if (!payload.title || !payload.content) return { error: ['VALIDATION_ERROR', 'Judul dan isi pengumuman wajib diisi.'] };
    var now = new Date().toISOString();
    var ann = {
      announcement_id: 'ann_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      title: String(payload.title).trim(),
      content: String(payload.content).trim(),
      audience: 'ALL',
      publish_at: now.slice(0, 10),
      status: 'ACTIVE',
      created_by: claims.uid,
      created_at: now,
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.ANNOUNCEMENTS, ann);
    return { data: ann };
  },

  deleteAnnouncement: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN, CONFIG.ROLES.PUSTAKAWAN]);
    Repo.deleteById(CONFIG.SHEETS.ANNOUNCEMENTS, 'announcement_id', payload.announcement_id);
    return { data: { deleted: true } };
  },

  dashboardSummary: function () {
    var users = Repo.findAll(CONFIG.SHEETS.USERS);
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS);
    var memberMap = {};
    members.forEach(function (m) { memberMap[m.member_id] = m; });
    var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.catalog_status !== 'ARCHIVED'; });
    var copies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES);
    var loans = Repo.findAll(CONFIG.SHEETS.LOANS);
    var reqs = Repo.findAll(CONFIG.SHEETS.LOAN_REQUESTS);
    var resv = Repo.findAll(CONFIG.SHEETS.RESERVATIONS);
    var anns = Repo.findAll(CONFIG.SHEETS.ANNOUNCEMENTS, function (a) { return a.status !== 'DELETED'; });
    var notifs = Repo.findAll(CONFIG.SHEETS.NOTIFICATIONS);
    var challs = Repo.findAll(CONFIG.SHEETS.CHALLENGES);

    var bookMap = {};
    books.forEach(function (b) { bookMap[b.book_id] = b; });

    var activeLoans = loans.filter(function (l) {
      return l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE';
    }).map(function (l) {
      var bk = bookMap[l.book_id] || {};
      var mbr = memberMap[l.member_id] || {};
      l.book_price = Number(l.book_price || bk.price || 75000);
      l.member_number = l.member_number || mbr.member_number || '-';
      return l;
    });

    var now = new Date();
    var overdueLoans = activeLoans.filter(function (l) {
      return l.loan_status === 'OVERDUE' || (l.due_at && new Date(l.due_at) < now);
    });

    var popularBooks = books.slice().sort(function (a, b) {
      return Number(b.borrow_count || 0) - Number(a.borrow_count || 0);
    }).slice(0, 4);

    return {
      data: {
        totalMembers: users.filter(function (u) { return u.account_status === 'ACTIVE'; }).length,
        pendingMembers: users.filter(function (u) { return u.account_status === 'PENDING_APPROVAL'; }).length,
        totalTitles: books.length,
        totalCopies: copies.length,
        availableCopies: copies.filter(function (c) { return c.availability_status === 'AVAILABLE'; }).length,
        policies: LoanService._getPolicies(),
        activeLoans: activeLoans,
        overdueLoans: overdueLoans,
        loanRequests: reqs.slice().reverse(),
        reservations: resv,
        school_profile: LoanService._getSchoolProfile(),
        announcements: anns.slice().reverse(),
        notifications: notifs.slice().reverse(),
        challenges: challs,
        popularBooks: popularBooks
      }
    };
  }
};
