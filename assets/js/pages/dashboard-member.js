(async function () {
  const session = window.SiperpusGuards.requireAuth();
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'dashboard', pageTitle: 'Dashboard Anggota' });

  const u = session.user;
  const qrToken = u.qr_token || u.member_number;
  document.getElementById('member-greeting').textContent = `Halo, ${u.display_name}!`;
  document.getElementById('member-meta').textContent = `${u.member_number} • ${u.education_level || ''} ${u.class_name || ''}`;
  document.getElementById('member-qr-token').textContent = qrToken;
  window.SiperpusUI.renderQrCode(document.getElementById('member-mini-qr'), qrToken, 72);

  let d = null;
  async function loadMemberDashboard() {
    const res = await window.SiperpusAPI.request('dashboard.summary');
    if (!res.success) return;
    d = res.data;
  const feePerDay = Number(d.policies?.late_fee_per_day ?? 1000);

  const myLoans = d.activeLoans.filter((l) => l.member_id === u.member_id);

  // Alert Keterlambatan Pengembalian untuk Guru/Karyawan & Siswa
  const overdueItems = myLoans
    .map((l) => {
      const daysLate = Math.max(0, Math.ceil((new Date() - new Date(l.due_at)) / (1000 * 60 * 60 * 24)));
      return Object.assign({}, l, { daysLate, fine: daysLate * feePerDay });
    })
    .filter((l) => l.daysLate > 0 || l.loan_status === 'OVERDUE');

  const alertEl = document.getElementById('member-overdue-alert');
  if (overdueItems.length > 0 && alertEl) {
    const totalFine = overdueItems.reduce((sum, x) => sum + x.fine, 0);
    alertEl.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-start gap-4">
        <div class="w-11 h-11 rounded-2xl bg-red-500/30 border border-red-400/40 flex items-center justify-center shrink-0 text-red-200">
          <i data-lucide="alert-triangle" class="w-6 h-6"></i>
        </div>
        <div class="flex-1 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-heading font-bold text-base text-white">Peringatan: Anda Terlambat Mengembalikan Buku!</h3>
            <span class="px-3 py-1 rounded-full bg-red-500 text-white text-xs font-bold">Total Denda: ${window.SiperpusUI.formatRupiah(totalFine)}</span>
          </div>
          <p class="text-xs text-red-100/90">Segera kembalikan buku berikut ke perpustakaan agar denda harian (${window.SiperpusUI.formatRupiah(feePerDay)}/hari) tidak terus bertambah:</p>
          <div class="grid sm:grid-cols-2 gap-2 pt-1">
            ${overdueItems
              .map(
                (item) => `
                <div class="p-3 rounded-xl bg-black/25 border border-red-300/25 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-sm font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(item.book_title)}</div>
                    <div class="text-[11px] text-red-200">Terlambat ${item.daysLate} hari (Jatuh tempo ${window.SiperpusUI.formatDateID(item.due_at)})</div>
                  </div>
                  <div class="text-xs font-bold text-amber-300 shrink-0">${window.SiperpusUI.formatRupiah(item.fine)}</div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
    alertEl.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
  }

  const loansBox = document.getElementById('member-active-loans');
  loansBox.innerHTML = myLoans.length
    ? myLoans
        .map((l) => {
          const daysLeft = Math.ceil((new Date(l.due_at) - new Date()) / (1000 * 60 * 60 * 24));
          const fine = daysLeft < 0 ? Math.abs(daysLeft) * feePerDay : 0;
          return `
            <div class="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div class="font-semibold text-sm text-white">${window.SiperpusUI.escapeHtml(l.book_title)}</div>
                <div class="text-xs text-slate-400 mt-0.5">Kode: ${l.inventory_code} • Jatuh tempo: ${window.SiperpusUI.formatDateID(l.due_at)}</div>
                ${fine > 0 ? `<div class="text-xs font-semibold text-red-300 mt-1">Denda saat ini: ${window.SiperpusUI.formatRupiah(fine)}</div>` : ''}
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${
                  daysLeft < 0 ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'
                }">${daysLeft < 0 ? `Terlambat ${Math.abs(daysLeft)} hari` : `Sisa ${daysLeft} hari`}</span>
                <button data-renew-id="${l.loan_id}" class="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium">Perpanjang</button>
              </div>
            </div>`;
        })
        .join('')
    : '<p class="text-sm text-slate-400">Anda belum memiliki buku yang sedang dipinjam. Yuk cari di katalog!</p>';

  loansBox.querySelectorAll('[data-renew-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const r = await window.SiperpusAPI.request('loans.renew', { loan_id: btn.getAttribute('data-renew-id') });
      if (r.success) {
        window.SiperpusUI.showToast('Masa peminjaman diperpanjang 7 hari.');
        loadMemberDashboard();
      } else {
        window.SiperpusUI.showToast(r.error.message, 'error');
      }
    });
  });

  // Antrean Reservasi Saya
  const myRes = (d.reservations || []).filter((r) => r.member_id === u.member_id);
  const resBox = document.getElementById('member-reservations');
  resBox.innerHTML = myRes.length
    ? myRes
        .map(
          (r) => `
          <div class="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
            <div>
              <div class="font-semibold text-sm text-white">${window.SiperpusUI.escapeHtml(r.book_title)}</div>
              <div class="text-xs text-slate-400">Terdaftar: ${window.SiperpusUI.formatDateID(r.created_at)}</div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${
              r.status === 'READY_FOR_PICKUP' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
            }">${r.status === 'READY_FOR_PICKUP' ? 'Siap Diambil!' : 'Menunggu Antrean'}</span>
          </div>`
        )
        .join('')
    : '<p class="text-xs text-slate-400">Anda tidak memiliki antrean reservasi buku saat ini.</p>';

  const chg = d.challenges[0];
  if (chg) {
    const pct = Math.min(100, Math.round((chg.completed_books / chg.target_books) * 100));
    document.getElementById('member-badge').textContent = chg.badge_label;
    document.getElementById('member-challenge-box').innerHTML = `
      <div class="text-sm font-medium text-white">${window.SiperpusUI.escapeHtml(chg.challenge_name)}</div>
      <div class="flex items-center justify-between text-xs text-slate-400 mt-2 mb-1">
        <span>Progres: ${chg.completed_books} / ${chg.target_books} buku</span>
        <span class="font-semibold text-emerald-300">${pct}%</span>
      </div>
      <div class="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
        <div class="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all" style="width: ${pct}%"></div>
      </div>
    `;
  }

  const myNotifs = (d.notifications || []).filter((n) => !n.member_id || n.member_id === u.member_id);
  document.getElementById('member-notifications').innerHTML = myNotifs.length
    ? myNotifs
        .slice(0, 5)
        .map(
          (n) => `
          <div class="p-3 rounded-xl bg-white/5 border border-white/10">
            <div class="text-xs font-semibold text-white">${window.SiperpusUI.escapeHtml(n.title)}</div>
            <div class="text-xs text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(n.message)}</div>
          </div>`
        )
        .join('')
    : '<p class="text-xs text-slate-400">Belum ada notifikasi.</p>';

  }
  await loadMemberDashboard();
  window.SiperpusUI.onLiveUpdate(loadMemberDashboard);

  // Modal Kartu QR & Bebas Pustaka
  const cardModal = document.getElementById('member-card-modal');
  const cardArea = document.getElementById('member-card-print-area');
  const clearanceModal = document.getElementById('clearance-modal');
  const clearanceArea = document.getElementById('clearance-print-area');
  const btnPrintClearance = document.getElementById('btn-print-clearance');

  document.getElementById('btn-member-card').addEventListener('click', () => {
    cardArea.innerHTML = `
      <div class="flex items-center justify-between border-b border-white/20 pb-3">
        <div>
          <div class="text-[10px] uppercase tracking-widest text-cyan-200 font-bold">Kartu Anggota Perpustakaan</div>
          <div class="font-heading font-bold text-sm">SIPERPUS — SMA Negeri 1 Nusantara</div>
        </div>
        <span class="px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold">${u.role}</span>
      </div>
      <div class="flex items-center justify-between gap-4">
        <div class="space-y-1 min-w-0">
          <div class="font-heading font-bold text-lg leading-tight truncate">${window.SiperpusUI.escapeHtml(u.display_name)}</div>
          <div class="text-xs text-blue-100">${u.education_level || ''} • ${window.SiperpusUI.escapeHtml(u.class_name || '')}</div>
          <div class="font-mono text-xs text-cyan-200 font-bold pt-1">${u.member_number}</div>
        </div>
        <div id="modal-member-qr" class="bg-white p-1.5 rounded-xl shrink-0"></div>
      </div>
      <div class="text-[10px] text-blue-100/80 flex justify-between pt-2 border-t border-white/15">
        <span>Token: ${qrToken}</span>
        <span>Berlaku Selama Aktif</span>
      </div>
    `;
    cardModal.classList.remove('hidden');
    window.SiperpusUI.renderQrCode(document.getElementById('modal-member-qr'), qrToken, 84);
  });

  document.getElementById('btn-member-clearance').addEventListener('click', async () => {
    const r = await window.SiperpusAPI.request('clearance.check', { member_id: u.member_id });
    if (!r.success) return;
    const { eligible, activeCount, unpaidCount, unpaidTotal, member, school } = r.data;
    if (!eligible) {
      btnPrintClearance.classList.add('hidden');
      clearanceArea.innerHTML = `
        <div class="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-2">
          <div class="font-bold text-base">Belum Memenuhi Syarat Bebas Pustaka</div>
          <p class="text-xs">Anda masih memiliki tanggungan berikut:</p>
          <ul class="list-disc pl-5 text-xs space-y-1">
            ${activeCount > 0 ? `<li><strong>${activeCount} buku</strong> masih dipinjam / terlambat.</li>` : ''}
            ${unpaidCount > 0 ? `<li><strong>${unpaidCount} denda</strong> belum lunas senilai <strong>${window.SiperpusUI.formatRupiah(unpaidTotal)}</strong>.</li>` : ''}
          </ul>
          <p class="text-xs text-red-700 pt-1">Silakan kembalikan buku dan lunasi denda melalui pustakawan untuk mencetak Surat Bebas Pustaka.</p>
        </div>
      `;
    } else {
      btnPrintClearance.classList.remove('hidden');
      const todayStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      clearanceArea.innerHTML = `
        <div class="border-b-2 border-slate-900 pb-3 text-center">
          <div class="font-bold text-base uppercase">${window.SiperpusUI.escapeHtml(school.name)}</div>
          <div class="text-xs text-slate-600">${window.SiperpusUI.escapeHtml(school.address)} • NPSN: ${school.npsn}</div>
          <div class="text-xs font-bold uppercase tracking-wider mt-1">Perpustakaan Sekolah</div>
        </div>
        <div class="text-center my-5">
          <div class="font-bold text-base underline uppercase">Surat Keterangan Bebas Pustaka</div>
          <div class="text-xs text-slate-600">Nomor: BP/${new Date().getFullYear()}/${member.member_number}</div>
        </div>
        <p class="text-xs leading-relaxed mb-4">Yang bertanda tangan di bawah ini Kepala Perpustakaan ${window.SiperpusUI.escapeHtml(school.name)} menerangkan bahwa:</p>
        <table class="text-xs w-full mb-4">
          <tr><td class="py-1 w-36">Nama Lengkap</td><td class="py-1 font-bold">: ${window.SiperpusUI.escapeHtml(member.display_name)}</td></tr>
          <tr><td class="py-1">Nomor Anggota</td><td class="py-1 font-mono font-bold">: ${member.member_number}</td></tr>
          <tr><td class="py-1">Kelas / Jabatan</td><td class="py-1">: ${member.education_level} — ${window.SiperpusUI.escapeHtml(member.class_name)}</td></tr>
        </table>
        <p class="text-xs leading-relaxed mb-8">
          Berdasarkan catatan sirkulasi perpustakaan, nama tersebut di atas dinyatakan <strong>BEBAS PUSTAKA</strong> (tidak memiliki tanggungan peminjaman buku maupun denda keterlambatan/ganti rugi).
        </p>
        <div class="flex justify-end">
          <div class="text-xs text-center w-56">
            <div>Dikeluarkan pada: ${todayStr}</div>
            <div class="mt-1 font-semibold">Kepala Perpustakaan,</div>
            <div class="h-14"></div>
            <div class="font-bold underline">${window.SiperpusUI.escapeHtml(school.head_librarian)}</div>
            <div class="text-[11px] text-slate-600">NIP. ${school.head_nip}</div>
          </div>
        </div>
      `;
    }
    clearanceModal.classList.remove('hidden');
  });

  document.getElementById('close-card-modal').addEventListener('click', () => cardModal.classList.add('hidden'));
  document.getElementById('close-clearance-modal').addEventListener('click', () => clearanceModal.classList.add('hidden'));

  const printRoot = document.getElementById('print-root');
  document.getElementById('btn-print-card').addEventListener('click', () => {
    printRoot.innerHTML = `
      
      <div style="max-width:420px;margin:0 auto;border:1.5px solid #1e3a8a;border-radius:14px;overflow:hidden;font-family:'DM Sans',Arial,sans-serif;color:#0f172a;background:#fff;">
        <div style="background:#0f2942;color:#fff;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
          <div>
            <div style="font-size:9px;letter-spacing:1px;text-transform:uppercase;color:#7dd3fc;font-weight:700;">Kartu Anggota Perpustakaan</div>
            <div style="font-size:13px;font-weight:800;">${window.SiperpusUI.escapeHtml(d.school_profile?.name || 'SMA Negeri 1 Nusantara')}</div>
          </div>
          <span style="background:#2563eb;color:#fff;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact;">${u.role}</span>
        </div>
        <div style="padding:16px;display:flex;justify-content:space-between;align-items:center;gap:14px;">
          <div>
            <div style="font-size:16px;font-weight:800;">${window.SiperpusUI.escapeHtml(u.display_name)}</div>
            <div style="font-size:12px;color:#475569;margin-top:3px;">${u.education_level || ''} • ${window.SiperpusUI.escapeHtml(u.class_name || '')}</div>
            <div style="font-family:monospace;font-size:12px;font-weight:700;color:#1d4ed8;margin-top:6px;">No. ${u.member_number}</div>
          </div>
          <div id="qr-member-prt" style="border:1px solid #cbd5e1;padding:4px;border-radius:8px;background:#fff;"></div>
        </div>
      </div>`;
    window.SiperpusUI.renderQrCode(document.getElementById('qr-member-prt'), qrToken, 82);
    window.print();
  });
  btnPrintClearance.addEventListener('click', () => {
    printRoot.innerHTML = `${window.SiperpusUI.renderKopSuratHtml(d.school_profile, 'PERPUSTAKAAN SEKOLAH')}${clearanceArea.innerHTML}`;
    window.print();
  });
})();
