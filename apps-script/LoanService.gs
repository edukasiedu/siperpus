/**
 * LoanService.gs — Peminjaman, persetujuan, pengembalian, dan perpanjangan dengan LockService
 */
var LoanService = {
  requestLoan: function (claims, payload) {
    return TxLock.withLock(function () {
      var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) {
        return m.user_id === claims.uid;
      });
      if (!members.length) return { error: ['NOT_FOUND', 'Data anggota tidak ditemukan.'] };
      var member = members[0];
      var now = new Date().toISOString();
      var req = {
        request_id: 'req_' + Utilities.getUuid().slice(0, 8),
        school_id: claims.sid,
        member_id: member.member_id,
        book_id: payload.book_id,
        requested_at: now,
        status: 'REQUESTED',
        created_at: now,
        updated_at: now
      };
      Repo.insert(CONFIG.SHEETS.LOAN_REQUESTS, req);
      return { data: req };
    });
  },

  approveRequest: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    return TxLock.withLock(function () {
      var now = new Date().toISOString();
      var ok = Repo.updateById(CONFIG.SHEETS.LOAN_REQUESTS, 'request_id', payload.request_id, {
        status: payload.approve ? 'READY_FOR_PICKUP' : 'REJECTED',
        reviewed_by: claims.uid,
        reviewed_at: now,
        review_note: payload.note || '',
        updated_at: now
      });
      if (!ok) return { error: ['NOT_FOUND', 'Permintaan pinjam tidak ditemukan.'] };
      return { data: { request_id: payload.request_id, status: payload.approve ? 'READY_FOR_PICKUP' : 'REJECTED' } };
    });
  },

  returnCopy: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    return TxLock.withLock(function () {
      var loans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
        return l.loan_id === payload.loan_id;
      });
      if (!loans.length) return { error: ['NOT_FOUND', 'Transaksi pinjam tidak ditemukan.'] };
      var loan = loans[0];
      var now = new Date().toISOString();
      var cond = payload.condition || 'BAIK';

      Repo.updateById(CONFIG.SHEETS.LOANS, 'loan_id', loan.loan_id, {
        loan_status: 'RETURNED',
        returned_at: now,
        updated_at: now
      });
      Repo.updateById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', loan.copy_id, {
        condition_status: cond,
        availability_status: cond === 'BAIK' ? 'AVAILABLE' : 'MAINTENANCE',
        updated_at: now
      });
      Repo.insert(CONFIG.SHEETS.RETURNS, {
        return_id: 'ret_' + Utilities.getUuid().slice(0, 8),
        school_id: claims.sid,
        loan_id: loan.loan_id,
        returned_at: now,
        condition_on_return: cond,
        processed_by: claims.uid,
        created_at: now
      });
      return { data: { loan_id: loan.loan_id, loan_status: 'RETURNED' } };
    });
  }
};
