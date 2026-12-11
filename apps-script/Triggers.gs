/**
 * Triggers.gs — Pemicu terjadwal harian untuk pengingat jatuh tempo (H-1 & Terlambat)
 * Mengirim notifikasi In-App sekaligus Email otomatis (MailApp) dengan deduplikasi harian.
 */
function runDueDateReminderTrigger() {
  var loans = Repo.findAll(CONFIG.SHEETS.LOANS, function (l) {
    return l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE';
  });
  var existingNotifs = Repo.findAll(CONFIG.SHEETS.NOTIFICATIONS);
  var sentKeys = {};
  existingNotifs.forEach(function (n) {
    sentKeys[n.deduplication_key] = true;
  });

  var now = new Date();
  var todayKey = now.toISOString().slice(0, 10);

  loans.forEach(function (l) {
    var due = new Date(l.due_at);
    var diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) {
      var dedupKey = 'DUE_' + l.loan_id + '_' + todayKey;
      if (!sentKeys[dedupKey]) {
        var isOverdue = diffDays < 0;
        var title = isOverdue ? 'Peringatan Terlambat Mengembalikan Buku' : 'Pengingat Jatuh Tempo Buku (H-1)';
        var msg = isOverdue
          ? 'Pinjaman buku Anda telah melewati jatuh tempo (' + l.due_at + '). Mohon segera kembalikan untuk menghindari penambahan denda.'
          : 'Buku pinjaman Anda akan jatuh tempo besok (' + l.due_at + '). Mohon segera dikembalikan atau perpanjang.';

        Repo.insert(CONFIG.SHEETS.NOTIFICATIONS, {
          notification_id: 'ntf_' + Utilities.getUuid().slice(0, 8),
          school_id: l.school_id,
          user_id: l.member_id,
          channel: 'IN_APP_EMAIL',
          notification_type: isOverdue ? 'OVERDUE' : 'DUE_SOON',
          title: title,
          message: msg,
          related_entity_type: 'LOAN',
          related_entity_id: l.loan_id,
          sent_at: now.toISOString(),
          delivery_status: 'SENT',
          deduplication_key: dedupKey,
          created_at: now.toISOString()
        });

        // Kirim Email otomatis jika alamat email anggota tersedia
        try {
          var user = Repo.findOne(CONFIG.SHEETS.USERS, function (u) { return u.user_id === l.member_id; });
          if (user && user.email) {
            MailApp.sendEmail({
              to: user.email,
              subject: '[SIPERPUS] ' + title,
              body: 'Halo ' + (user.display_name || 'Anggota') + ',\n\n' + msg + '\n\nSalam Literasi,\nPerpustakaan Sekolah (SIPERPUS)'
            });
          }
        } catch (err) {
          Logger.log('Gagal kirim email pengingat: ' + err.message);
        }
      }
    }
  });
}
