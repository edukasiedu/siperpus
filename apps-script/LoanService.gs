/**
 * LoanService.gs — Peminjaman, persetujuan, pengembalian, denda, bebas pustaka, reservasi & scanner
 */
var LoanService = {
  _getSchoolProfile: function () {
    var schools = Repo.findAll(CONFIG.SHEETS.SCHOOLS);
    if (schools.length) {
      var s = schools[0];
      return {
        name: s.school_name || 'SMA Negeri 1 Nusantara',
        npsn: s.school_code || '20532145',
        address: s.address || 'Jl. Pendidikan No. 45, Kota Nusantara',
        head_librarian: s.head_librarian || 'Kepala Perpustakaan',
        head_nip: s.head_nip || '-'
      };
    }
    return {
      name: 'SMA Negeri 1 Nusantara',
      npsn: '20532145',
      address: 'Jl. Pendidikan No. 45, Kota Nusantara',
      head_librarian: 'Kepala Perpustakaan',
      head_nip: '-'
    };
  },

  _getPolicies: function () {
    var rows = Repo.findAll(CONFIG.SHEETS.POLICIES);
    if (rows.length) {
      var p = rows[0];
      return {
        max_active_loans: Number(p.max_active_loans || 3),
        loan_duration_days: Number(p.loan_duration_days || 7),
        max_renewals: Number(p.max_renewals || 2),
        late_fee_per_day: Number(p.late_fee_per_day || 1000)
      };
    }
    return { max_active_loans: 3, loan_duration_days: 7, max_renewals: 2, late_fee_per_day: 1000 };
  },

  requestLoan: function (claims, payload) {
    return TxLock.withLock(function () {
      var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.user_id === claims.uid; });
      if (!members.length) return { error: ['NOT_FOUND', 'Data anggota tidak ditemukan.'] };
      var member = members[0];
      var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.book_id === payload.book_id; });
      if (!books.length) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
      var book = books[0];
      var now = new Date().toISOString();
      var req = {
        request_id: 'req_' + Utilities.getUuid().slice(0, 8),
        school_id: claims.sid || 'sch_01',
        member_id: member.member_id,
        member_name: member.full_name || '',
        member_number: member.member_number || '',
        book_id: payload.book_id,
        book_title: book.title || '',
        requested_at: now,
        status: 'REQUESTED',
        review_note: '',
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
      var reqs = Repo.findAll(CONFIG.SHEETS.LOAN_REQUESTS, function (r) { return r.request_id === payload.request_id; });
      if (!reqs.length) return { error: ['NOT_FOUND', 'Permintaan pinjam tidak ditemukan.'] };
      var req = reqs[0];
      var now = new Date().toISOString();
      var status = payload.approve ? 'READY_FOR_PICKUP' : 'REJECTED';
      var note = payload.note || (payload.approve ? 'Siap diambil di meja sirkulasi.' : 'Ditolak pustakawan.');
      Repo.updateById(CONFIG.SHEETS.LOAN_REQUESTS, 'request_id', payload.request_id, {
        status: status,
        reviewed_by: claims.uid,
        reviewed_at: now,
        review_note: note,
        updated_at: now
      });

      // Jika disetujui dan tersedia eksemplar fisik, buat catatan pinjaman aktif jika diminta atau siap ambil
      if (payload.approve) {
        var availCopies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) {
          return c.book_id === req.book_id && c.availability_status === 'AVAILABLE';
        });
        if (availCopies.length) {
          var copy = availCopies[0];
          var pol = LoanService._getPolicies();
          var due = new Date();
          due.setDate(due.getDate() + pol.loan_duration_days);
          Repo.updateById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', copy.copy_id, {
            availability_status: 'BORROWED',
            updated_at: now
          });
          Repo.insert(CONFIG.SHEETS.LOANS, {
            loan_id: 'ln_' + Utilities.getUuid().slice(0, 8),
            school_id: claims.sid || 'sch_01',
            request_id: req.request_id,
            member_id: req.member_id,
            member_name: req.member_name || '',
            member_number: req.member_number || '',
            book_id: req.book_id,
            book_title: req.book_title || '',
            copy_id: copy.copy_id,
            inventory_code: copy.inventory_code || '',
            loaned_at: now,
            due_at: due.toISOString(),
            loan_status: 'ACTIVE',
            renewal_count: 0,
            processed_by: claims.uid,
            created_at: now,
            updated_at: now
          });
        }
      }

      return { data: { request_id: payload.request_id, status: status, review_note: note } };
    });
  },

  returnCopy: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    return TxLock.withLock(function () {
      var loans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) { return l.loan_id === payload.loan_id; });
      if (!loans.length) return { error: ['NOT_FOUND', 'Transaksi pinjam tidak ditemukan.'] };
      var loan = loans[0];
      var now = new Date().toISOString();
      var cond = payload.condition || 'BAIK';
      var fineAmt = Number(payload.fine_amount || 0);
      var fineStatus = fineAmt > 0 ? 'BELUM_LUNAS' : 'NONE';
      var loanStatus = cond === 'HILANG' ? 'LOST' : cond === 'ROBEK' ? 'DAMAGED' : 'RETURNED';
      var repType = payload.replacement_type || '';

      Repo.updateById(CONFIG.SHEETS.LOANS, 'loan_id', loan.loan_id, {
        loan_status: loanStatus,
        returned_at: now,
        fine_amount: fineAmt,
        fine_status: fineStatus,
        replacement_type: repType,
        updated_at: now
      });

      var copyAvail = 'AVAILABLE';
      var copyCond = cond;
      var becameAvailable = false;
      if (cond === 'BAIK') {
        copyAvail = 'AVAILABLE';
        becameAvailable = true;
      } else if (cond === 'ROBEK') {
        copyAvail = 'MAINTENANCE';
      } else if (cond === 'HILANG') {
        if (repType === 'GANTI_BUKU') {
          copyAvail = 'AVAILABLE';
          copyCond = 'BAIK';
          becameAvailable = true;
        } else {
          copyAvail = 'LOST';
        }
      }

      Repo.updateById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', loan.copy_id, {
        condition_status: copyCond,
        availability_status: copyAvail,
        updated_at: now
      });

      Repo.insert(CONFIG.SHEETS.RETURNS, {
        return_id: 'ret_' + Utilities.getUuid().slice(0, 8),
        school_id: claims.sid || 'sch_01',
        loan_id: loan.loan_id,
        returned_at: now,
        condition_on_return: cond,
        condition_note: repType,
        processed_by: claims.uid,
        created_at: now
      });

      if (becameAvailable) {
        var waiting = Repo.findAll(CONFIG.SHEETS.RESERVATIONS, function (r) {
          return r.book_id === loan.book_id && r.status === 'WAITING';
        });
        if (waiting.length) {
          var nextRes = waiting[0];
          Repo.updateById(CONFIG.SHEETS.RESERVATIONS, 'reservation_id', nextRes.reservation_id, {
            status: 'READY_FOR_PICKUP',
            updated_at: now
          });
          Repo.insert(CONFIG.SHEETS.NOTIFICATIONS, {
            notification_id: 'ntf_' + Utilities.getUuid().slice(0, 8),
            school_id: claims.sid || 'sch_01',
            member_id: nextRes.member_id,
            title: 'Buku Antrean Tersedia!',
            message: 'Buku "' + (loan.book_title || '') + '" yang Anda reservasi kini tersedia dan siap diambil di perpustakaan.',
            created_at: now
          });
        }
      }

      return { data: { loan_id: loan.loan_id, loan_status: loanStatus, fine_amount: fineAmt } };
    });
  },

  renew: function (claims, payload) {
    return TxLock.withLock(function () {
      var loans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) { return l.loan_id === payload.loan_id; });
      if (!loans.length) return { error: ['NOT_FOUND', 'Transaksi tidak ditemukan.'] };
      var loan = loans[0];
      var pol = LoanService._getPolicies();
      if (Number(loan.renewal_count || 0) >= pol.max_renewals) {
        return { error: ['MAX_RENEWAL', 'Batas perpanjangan telah tercapai.'] };
      }
      var due = new Date(loan.due_at || Date.now());
      due.setDate(due.getDate() + 7);
      var nextCount = Number(loan.renewal_count || 0) + 1;
      Repo.updateById(CONFIG.SHEETS.LOANS, 'loan_id', loan.loan_id, {
        due_at: due.toISOString(),
        renewal_count: nextCount,
        loan_status: 'ACTIVE',
        updated_at: new Date().toISOString()
      });
      return { data: { loan_id: loan.loan_id, due_at: due.toISOString(), renewal_count: nextCount } };
    });
  },

  listFines: function (claims) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var pol = this._getPolicies();
    var books = Repo.findAll(CONFIG.SHEETS.BOOKS);
    var bookMap = {};
    books.forEach(function (b) { bookMap[b.book_id] = b; });

    var items = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
      return Number(l.fine_amount || 0) > 0 || l.replacement_type || l.loan_status === 'OVERDUE' || l.loan_status === 'LOST' || l.loan_status === 'DAMAGED';
    }).map(function (l) {
      var bk = bookMap[l.book_id] || {};
      var dueMs = new Date(l.due_at || Date.now()).getTime();
      var endMs = l.returned_at ? new Date(l.returned_at).getTime() : Date.now();
      var daysLate = Math.max(0, Math.ceil((endMs - dueMs) / 86400000));
      var estFine = Number(l.fine_amount || 0) || (daysLate * pol.late_fee_per_day);
      return {
        loan_id: l.loan_id,
        member_id: l.member_id,
        member_name: l.member_name || '',
        book_id: l.book_id,
        book_title: l.book_title || bk.title || '-',
        inventory_code: l.inventory_code || '-',
        book_price: Number(bk.price || 75000),
        loan_status: l.loan_status,
        returned_at: l.returned_at || '',
        replacement_type: l.replacement_type || '',
        fine_amount: estFine,
        fine_status: (l.fine_status && l.fine_status !== 'NONE') ? l.fine_status : (l.returned_at ? 'LUNAS' : 'BELUM_LUNAS'),
        fine_paid_at: l.fine_paid_at || ''
      };
    });
    return { data: { items: items } };
  },

  markFinePaid: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var now = new Date().toISOString();
    var ok = Repo.updateById(CONFIG.SHEETS.LOANS, 'loan_id', payload.loan_id, {
      fine_status: 'LUNAS',
      fine_paid_at: now,
      updated_at: now
    });
    if (!ok) return { error: ['NOT_FOUND', 'Data denda tidak ditemukan.'] };
    return { data: { loan_id: payload.loan_id, fine_status: 'LUNAS', fine_paid_at: now } };
  },

  checkClearance: function (claims, payload) {
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS);
    var users = Repo.findAll(CONFIG.SHEETS.USERS);
    var targetId = payload.member_id || '';
    var mbr = null;
    if (targetId) {
      mbr = members.filter(function (m) { return m.member_id === targetId; })[0];
    } else {
      mbr = members.filter(function (m) { return m.user_id === claims.uid; })[0];
    }
    if (!mbr) return { error: ['NOT_FOUND', 'Anggota tidak ditemukan.'] };
    var usr = users.filter(function (u) { return u.user_id === mbr.user_id; })[0] || {};
    var memberObj = {
      member_id: mbr.member_id,
      user_id: mbr.user_id,
      display_name: usr.display_name || mbr.full_name || '-',
      email: usr.email || '-',
      role: usr.role || mbr.member_type || 'SISWA',
      member_number: mbr.member_number || '-',
      education_level: mbr.education_level || 'SMA',
      class_name: mbr.class_name || '-',
      qr_token: mbr.qr_token || ''
    };

    var activeLoans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
      return l.member_id === mbr.member_id && (l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE');
    });
    var unpaidFines = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
      return l.member_id === mbr.member_id && Number(l.fine_amount || 0) > 0 && l.fine_status !== 'LUNAS';
    });
    var unpaidTotal = unpaidFines.reduce(function (s, l) { return s + Number(l.fine_amount || 0); }, 0);

    return {
      data: {
        eligible: activeLoans.length === 0 && unpaidFines.length === 0,
        activeCount: activeLoans.length,
        unpaidCount: unpaidFines.length,
        unpaidTotal: unpaidTotal,
        member: memberObj,
        school: this._getSchoolProfile()
      }
    };
  },

  listReservations: function () {
    var items = Repo.findAll(CONFIG.SHEETS.RESERVATIONS);
    return { data: { items: items } };
  },

  createReservation: function (claims, payload) {
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.user_id === claims.uid; });
    if (!members.length) return { error: ['NOT_FOUND', 'Anggota tidak ditemukan.'] };
    var mbr = members[0];
    var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.book_id === payload.book_id; });
    if (!books.length) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    var dup = Repo.findAll(CONFIG.SHEETS.RESERVATIONS, function (r) {
      return r.book_id === payload.book_id && r.member_id === mbr.member_id && (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP');
    });
    if (dup.length) return { error: ['ALREADY_RESERVED', 'Anda sudah terdaftar di antrean reservasi buku ini.'] };
    var res = {
      reservation_id: 'res_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      book_id: payload.book_id,
      book_title: books[0].title,
      member_id: mbr.member_id,
      member_name: mbr.full_name || '',
      member_number: mbr.member_number || '',
      status: 'WAITING',
      created_at: new Date().toISOString()
    };
    Repo.insert(CONFIG.SHEETS.RESERVATIONS, res);
    return { data: res };
  },

  cancelReservation: function (claims, payload) {
    Repo.deleteById(CONFIG.SHEETS.RESERVATIONS, 'reservation_id', payload.reservation_id);
    return { data: { cancelled: true } };
  },

  promoteReservation: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var items = Repo.findAll(CONFIG.SHEETS.RESERVATIONS, function (r) { return r.reservation_id === payload.reservation_id; });
    if (!items.length) return { error: ['NOT_FOUND', 'Reservasi tidak ditemukan.'] };
    var item = items[0];
    var status = payload.status || 'READY_FOR_PICKUP';
    Repo.updateById(CONFIG.SHEETS.RESERVATIONS, 'reservation_id', item.reservation_id, { status: status });
    Repo.insert(CONFIG.SHEETS.NOTIFICATIONS, {
      notification_id: 'ntf_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      member_id: item.member_id,
      title: 'Reservasi Buku Siap Diambil',
      message: 'Buku "' + item.book_title + '" siap diambil di meja sirkulasi perpustakaan.',
      created_at: new Date().toISOString()
    });
    return { data: { reservation_id: item.reservation_id, status: status } };
  },

  scannerLookup: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var code = String(payload.code || '').trim().toUpperCase();
    var copies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) {
      return String(c.inventory_code || '').toUpperCase() === code;
    });
    if (copies.length) {
      var cp = copies[0];
      var bks = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.book_id === cp.book_id; });
      return { data: { type: 'BOOK_COPY', book: bks[0] || {}, copy: cp } };
    }
    var mbrs = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) {
      return String(m.qr_token || '').toUpperCase() === code || String(m.member_number || '').toUpperCase() === code;
    });
    if (mbrs.length) {
      var m = mbrs[0];
      var usrs = Repo.findAll(CONFIG.SHEETS.USERS, function (u) { return u.user_id === m.user_id; });
      var u = usrs[0] || {};
      return {
        data: {
          type: 'MEMBER',
          member: {
            member_id: m.member_id,
            display_name: u.display_name || m.full_name,
            member_number: m.member_number,
            role: u.role || m.member_type,
            class_name: m.class_name,
            account_status: u.account_status || m.approval_status
          }
        }
      };
    }
    return { error: ['NOT_FOUND', 'Kode "' + code + '" tidak dikenali di sistem.'] };
  },

  sendReminder: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var loans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) { return l.loan_id === payload.loan_id; });
    if (!loans.length) return { error: ['NOT_FOUND', 'Transaksi tidak ditemukan.'] };
    var loan = loans[0];
    var isOverdue = new Date(loan.due_at || Date.now()) < new Date() || loan.loan_status === 'OVERDUE';
    var notif = {
      notification_id: 'ntf_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      member_id: loan.member_id,
      title: isOverdue ? 'Pengingat Terlambat (Pustakawan)' : 'Pengingat Jatuh Tempo',
      message: 'Halo ' + (loan.member_name || 'Anggota') + ', mohon segera mengembalikan buku "' + (loan.book_title || '') + '" (' + (loan.inventory_code || '') + ').',
      created_at: new Date().toISOString()
    };
    Repo.insert(CONFIG.SHEETS.NOTIFICATIONS, notif);
    return { data: notif };
  },

  directBorrow: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    return TxLock.withLock(function () {
      var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.member_id === payload.member_id; });
      if (!members.length) return { error: ['NOT_FOUND', 'Anggota tidak ditemukan.'] };
      var mbr = members[0];
      var users = Repo.findAll(CONFIG.SHEETS.USERS, function (u) { return u.user_id === mbr.user_id; });
      var usr = users[0] || {};
      if (usr.account_status && usr.account_status !== 'ACTIVE') {
        return { error: ['ACCOUNT_INACTIVE', 'Akun anggota belum aktif.'] };
      }
      var copies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) { return c.copy_id === payload.copy_id; });
      if (!copies.length) return { error: ['NOT_FOUND', 'Eksemplar buku tidak ditemukan.'] };
      var copy = copies[0];
      if (copy.availability_status !== 'AVAILABLE') {
        return { error: ['NOT_AVAILABLE', 'Eksemplar buku sedang tidak tersedia (' + copy.availability_status + ').'] };
      }
      var pol = LoanService._getPolicies();
      var activeLoans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
        return l.member_id === mbr.member_id && (l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE');
      });
      if (activeLoans.length >= pol.max_active_loans) {
        return { error: ['LIMIT_REACHED', 'Anggota sudah mencapai batas maksimal ' + pol.max_active_loans + ' pinjaman aktif.'] };
      }
      var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.book_id === copy.book_id; });
      var book = books[0] || {};
      var now = new Date().toISOString();
      var due = new Date();
      due.setDate(due.getDate() + pol.loan_duration_days);

      Repo.updateById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', copy.copy_id, {
        availability_status: 'BORROWED',
        updated_at: now
      });
      if (book.book_id) {
        Repo.updateById(CONFIG.SHEETS.BOOKS, 'book_id', book.book_id, {
          borrow_count: Number(book.borrow_count || 0) + 1
        });
      }

      var newLoan = {
        loan_id: 'ln_' + Utilities.getUuid().slice(0, 8),
        school_id: claims.sid || 'sch_01',
        request_id: '',
        member_id: mbr.member_id,
        member_name: usr.display_name || mbr.full_name || '',
        member_number: mbr.member_number || '',
        book_id: copy.book_id,
        book_title: book.title || '',
        copy_id: copy.copy_id,
        inventory_code: copy.inventory_code || '',
        loaned_at: now,
        due_at: due.toISOString(),
        loan_status: 'ACTIVE',
        renewal_count: 0,
        fine_amount: 0,
        fine_status: 'NONE',
        processed_by: claims.uid,
        created_at: now,
        updated_at: now
      };
      Repo.insert(CONFIG.SHEETS.LOANS, newLoan);
      return { data: newLoan };
    });
  },

  directBorrowBatch: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    return TxLock.withLock(function () {
      var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.member_id === payload.member_id; });
      if (!members.length) return { error: ['NOT_FOUND', 'Anggota tidak ditemukan.'] };
      var mbr = members[0];
      var users = Repo.findAll(CONFIG.SHEETS.USERS, function (u) { return u.user_id === mbr.user_id; });
      var usr = users[0] || {};
      if (usr.account_status && usr.account_status !== 'ACTIVE') {
        return { error: ['ACCOUNT_INACTIVE', 'Akun anggota belum aktif.'] };
      }
      var copyIds = Array.isArray(payload.copy_ids) ? payload.copy_ids : [];
      if (!copyIds.length) return { error: ['VALIDATION_ERROR', 'Pilih minimal 1 buku untuk dipinjam.'] };

      var pol = LoanService._getPolicies();
      var activeLoans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
        return l.member_id === mbr.member_id && (l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE');
      });
      if (activeLoans.length + copyIds.length > pol.max_active_loans) {
        return { error: ['LIMIT_REACHED', 'Total pinjaman (' + activeLoans.length + ' aktif + ' + copyIds.length + ' baru) melebihi batas maksimal ' + pol.max_active_loans + ' buku.'] };
      }

      var allCopies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES);
      var allBooks = Repo.findAll(CONFIG.SHEETS.BOOKS);
      var copyMap = {};
      allCopies.forEach(function (c) { copyMap[c.copy_id] = c; });
      var bookMap = {};
      allBooks.forEach(function (b) { bookMap[b.book_id] = b; });

      for (var k = 0; k < copyIds.length; k++) {
        var cpCheck = copyMap[copyIds[k]];
        if (!cpCheck) return { error: ['NOT_FOUND', 'Salah satu eksemplar buku tidak ditemukan.'] };
        if (cpCheck.availability_status !== 'AVAILABLE') {
          return { error: ['NOT_AVAILABLE', 'Eksemplar ' + cpCheck.inventory_code + ' sedang tidak tersedia (' + cpCheck.availability_status + ').'] };
        }
      }

      var now = new Date().toISOString();
      var due = new Date();
      due.setDate(due.getDate() + pol.loan_duration_days);
      var dueIso = due.toISOString();
      var created = [];

      for (var i = 0; i < copyIds.length; i++) {
        var copy = copyMap[copyIds[i]];
        var book = bookMap[copy.book_id] || {};
        Repo.updateById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', copy.copy_id, {
          availability_status: 'BORROWED',
          updated_at: now
        });
        if (book.book_id) {
          book.borrow_count = Number(book.borrow_count || 0) + 1;
          Repo.updateById(CONFIG.SHEETS.BOOKS, 'book_id', book.book_id, {
            borrow_count: book.borrow_count
          });
        }
        var newLoan = {
          loan_id: 'ln_' + Utilities.getUuid().slice(0, 8),
          school_id: claims.sid || 'sch_01',
          request_id: '',
          member_id: mbr.member_id,
          member_name: usr.display_name || mbr.full_name || '',
          member_number: mbr.member_number || '',
          book_id: copy.book_id,
          book_title: book.title || '',
          copy_id: copy.copy_id,
          inventory_code: copy.inventory_code || '',
          loaned_at: now,
          due_at: dueIso,
          loan_status: 'ACTIVE',
          renewal_count: 0,
          fine_amount: 0,
          fine_status: 'NONE',
          processed_by: claims.uid,
          created_at: now,
          updated_at: now
        };
        Repo.insert(CONFIG.SHEETS.LOANS, newLoan);
        created.push(newLoan);
      }

      return { data: { loans: created } };
    });
  }
};
