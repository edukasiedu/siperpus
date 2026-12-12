(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.PUSTAKAWAN, R.ADMIN_SEKOLAH, R.SUPER_ADMIN]);
  if (!session) return;

  const pageType = document.body.getAttribute('data-tx-page');
  const titleMap = {
    requests: 'Antrean Permintaan Pinjam',
    'active-loans': 'Peminjaman Aktif',
    returns: 'Pengembalian Buku'
  };
  window.SiperpusUI.renderAppShell({ activeKey: pageType, pageTitle: titleMap[pageType] || 'Transaksi' });

  let d = { loanRequests: [], reservations: [], activeLoans: [], policies: { late_fee_per_day: 1000 } };
  let lateFeePerDay = 1000;
  async function refreshData() {
    const res = await window.SiperpusAPI.request('dashboard.summary');
    if (!res.success) {
      window.SiperpusUI.showToast(res.error?.message || 'Gagal memuat data transaksi.', 'error');
      return;
    }
    d = res.data || d;
    lateFeePerDay = Number(d.policies?.late_fee_per_day ?? 1000);
    renderCurrent();
  }
  const searchInput = document.getElementById('tx-search');

  function calcDaysLate(dueAt) {
    const diffMs = Date.now() - new Date(dueAt).getTime();
    return diffMs > 0 ? Math.ceil(diffMs / 86400000) : 0;
  }

  function renderRequests() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const list = (d.loanRequests || []).filter(
      (r) =>
        !q ||
        (r.book_title || '').toLowerCase().includes(q) ||
        (r.member_name || '').toLowerCase().includes(q) ||
        (r.member_number || '').toLowerCase().includes(q)
    );

    const el = document.getElementById('tx-requests-container');
    el.innerHTML = list.length
      ? list
          .map(
            (r) => `
            <div class="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div class="font-semibold text-sm text-white">${window.SiperpusUI.escapeHtml(r.book_title)}</div>
                <div class="text-xs text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(r.member_name)} (${r.member_number}) • ${window.SiperpusUI.formatDateID(r.requested_at)}</div>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${
                  r.status === 'REQUESTED'
                    ? 'bg-amber-500/20 text-amber-300'
                    : r.status === 'READY_FOR_PICKUP'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-red-500/20 text-red-300'
                }">${r.status}</span>
                ${
                  r.status === 'REQUESTED'
                    ? `<button data-req-approve="${r.request_id}" class="px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold">Setujui</button>
                       <button data-req-reject="${r.request_id}" class="px-3 py-1.5 rounded-lg bg-[#EF4444] hover:bg-red-600 text-white text-xs font-semibold">Tolak</button>`
                    : ''
                }
              </div>
            </div>`
          )
          .join('')
      : '<p class="text-sm text-slate-400 py-4 text-center">Tidak ada permintaan pinjam yang cocok.</p>';

    el.querySelectorAll('[data-req-approve]').forEach((b) =>
      b.addEventListener('click', async () => {
        await window.SiperpusAPI.request('loans.approveRequest', { request_id: b.getAttribute('data-req-approve'), approve: true });
        window.SiperpusUI.showToast('Permintaan disetujui (Siap Diambil).');
        refreshData();
      })
    );
    el.querySelectorAll('[data-req-reject]').forEach((b) =>
      b.addEventListener('click', async () => {
        await window.SiperpusAPI.request('loans.approveRequest', { request_id: b.getAttribute('data-req-reject'), approve: false });
        window.SiperpusUI.showToast('Permintaan ditolak.', 'warning');
        refreshData();
      })
    );

    const resEl = document.getElementById('tx-reservations-container');
    if (resEl) {
      const resList = (d.reservations || []).filter(
        (r) =>
          !q ||
          (r.book_title || '').toLowerCase().includes(q) ||
          (r.member_name || '').toLowerCase().includes(q) ||
          (r.member_number || '').toLowerCase().includes(q)
      );
      resEl.innerHTML = resList.length
        ? resList
            .map(
              (r) => `
              <div class="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div class="font-semibold text-sm text-white">${window.SiperpusUI.escapeHtml(r.book_title)}</div>
                  <div class="text-xs text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(r.member_name)} (${r.member_number}) • Antre sejak ${window.SiperpusUI.formatDateID(r.created_at)}</div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${
                    r.status === 'READY_FOR_PICKUP' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }">${r.status}</span>
                  ${
                    r.status === 'WAITING'
                      ? `<button data-res-promote="${r.reservation_id}" class="px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-semibold">Panggil Ambil</button>`
                      : ''
                  }
                  <button data-res-cancel="${r.reservation_id}" class="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 text-xs font-semibold">Batalkan</button>
                </div>
              </div>`
            )
            .join('')
        : '<p class="text-sm text-slate-400 py-4 text-center">Belum ada antrean reservasi buku.</p>';

      resEl.querySelectorAll('[data-res-promote]').forEach((b) =>
        b.addEventListener('click', async () => {
          await window.SiperpusAPI.request('reservations.promote', { reservation_id: b.getAttribute('data-res-promote') });
          window.SiperpusUI.showToast('Anggota diberi notifikasi buku siap diambil!');
          refreshData();
        })
      );
      resEl.querySelectorAll('[data-res-cancel]').forEach((b) =>
        b.addEventListener('click', async () => {
          await window.SiperpusAPI.request('reservations.cancel', { reservation_id: b.getAttribute('data-res-cancel') });
          window.SiperpusUI.showToast('Reservasi dibatalkan.', 'warning');
          refreshData();
        })
      );
    }
  }

  const tabReqLoans = document.getElementById('tab-req-loans');
  const tabReqRes = document.getElementById('tab-req-reservations');
  if (tabReqLoans && tabReqRes) {
    tabReqLoans.addEventListener('click', () => {
      document.getElementById('tx-requests-container').classList.remove('hidden');
      document.getElementById('tx-reservations-container').classList.add('hidden');
      tabReqLoans.className = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white shadow-md';
      tabReqRes.className = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/5 text-slate-300 hover:bg-white/10';
    });
    tabReqRes.addEventListener('click', () => {
      document.getElementById('tx-requests-container').classList.add('hidden');
      document.getElementById('tx-reservations-container').classList.remove('hidden');
      tabReqRes.className = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white shadow-md';
      tabReqLoans.className = 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/5 text-slate-300 hover:bg-white/10';
    });
  }

  function renderActiveLoans() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const list = (d.activeLoans || []).filter(
      (l) =>
        !q ||
        (l.member_name || '').toLowerCase().includes(q) ||
        (l.member_number || '').toLowerCase().includes(q) ||
        (l.book_title || '').toLowerCase().includes(q) ||
        (l.inventory_code || '').toLowerCase().includes(q)
    );

    const el = document.getElementById('tx-active-container');
    el.innerHTML = list.length
      ? `<table class="w-full text-sm text-left">
          <thead><tr class="border-b border-white/10 text-xs text-slate-400"><th class="py-2.5">Anggota</th><th class="py-2.5">Buku &amp; Kode</th><th class="py-2.5">Jatuh Tempo</th><th class="py-2.5">Status</th><th class="py-2.5">Aksi</th></tr></thead>
          <tbody class="divide-y divide-white/10">
            ${list
              .map(
                (l) => `<tr>
                  <td class="py-3 text-white">${window.SiperpusUI.escapeHtml(l.member_name)}<div class="text-xs text-slate-400">${l.member_number}</div></td>
                  <td class="py-3 font-medium text-white">${window.SiperpusUI.escapeHtml(l.book_title)}<div class="text-xs font-mono text-slate-400">${l.inventory_code}</div></td>
                  <td class="py-3 text-xs text-slate-300">${window.SiperpusUI.formatDateID(l.due_at)}</td>
                  <td class="py-3 text-xs font-semibold ${l.loan_status === 'OVERDUE' ? 'text-red-400' : 'text-emerald-400'}">${l.loan_status}</td>
                  <td class="py-3 whitespace-nowrap space-x-1">
                    <button data-renew="${l.loan_id}" class="px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/10">Perpanjang</button>
                    <button data-remind="${l.loan_id}" class="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 text-xs font-semibold">Kirim Pengingat</button>
                  </td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '<p class="text-sm text-slate-400 py-4 text-center">Tidak ada peminjaman aktif yang cocok.</p>';

    el.querySelectorAll('[data-renew]').forEach((b) =>
      b.addEventListener('click', async () => {
        const r = await window.SiperpusAPI.request('loans.renew', { loan_id: b.getAttribute('data-renew') });
        if (r.success) {
          window.SiperpusUI.showToast('Berhasil diperpanjang 7 hari.');
          refreshData();
        } else {
          window.SiperpusUI.showToast(r.error.message, 'error');
        }
      })
    );

    el.querySelectorAll('[data-remind]').forEach((b) =>
      b.addEventListener('click', async () => {
        const r = await window.SiperpusAPI.request('notifications.sendReminder', { loan_id: b.getAttribute('data-remind') });
        if (r.success) {
          window.SiperpusUI.showToast('Notifikasi pengingat jatuh tempo terkirim ke anggota!');
        }
      })
    );
  }

  function renderReturns() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const list = (d.activeLoans || []).filter(
      (l) =>
        !q ||
        (l.member_name || '').toLowerCase().includes(q) ||
        (l.member_number || '').toLowerCase().includes(q) ||
        (l.book_title || '').toLowerCase().includes(q) ||
        (l.inventory_code || '').toLowerCase().includes(q)
    );

    const el = document.getElementById('tx-returns-container');
    el.innerHTML = list.length
      ? `<table class="w-full text-sm text-left">
          <thead>
            <tr class="border-b border-white/10 text-xs text-slate-400">
              <th class="py-2.5">Buku &amp; Peminjam</th>
              <th class="py-2.5">Jatuh Tempo</th>
              <th class="py-2.5">Kondisi Buku</th>
              <th class="py-2.5">Denda &amp; Ganti Rugi</th>
              <th class="py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/10">
            ${list
              .map((l) => {
                const daysLate = calcDaysLate(l.due_at);
                const lateFine = daysLate * lateFeePerDay;
                const bookPrice = Number(l.book_price || 75000);
                return `
                <tr>
                  <td class="py-3.5 pr-3">
                    <div class="font-semibold text-white">${window.SiperpusUI.escapeHtml(l.book_title)}</div>
                    <div class="text-xs text-slate-400 font-mono">${l.inventory_code}</div>
                    <div class="text-xs text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(l.member_name)} (${l.member_number})</div>
                  </td>
                  <td class="py-3.5 pr-3 text-xs">
                    <div class="text-slate-300">${window.SiperpusUI.formatDateID(l.due_at)}</div>
                    ${
                      daysLate > 0
                        ? `<span class="inline-block mt-1 px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-semibold">Terlambat ${daysLate} hari</span>`
                        : '<span class="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">Tepat waktu</span>'
                    }
                  </td>
                  <td class="py-3.5 pr-3">
                    <select id="cond-${l.loan_id}" data-cond-select="${l.loan_id}" data-late-fine="${lateFine}" data-book-price="${bookPrice}" class="px-2.5 py-2 rounded-xl border border-white/10 text-xs min-w-[140px]">
                      <option value="BAIK">Baik</option>
                      <option value="ROBEK">Robek</option>
                      <option value="HILANG">Hilang</option>
                    </select>
                    <div id="rep-wrap-${l.loan_id}" class="hidden mt-2">
                      <select id="rep-${l.loan_id}" data-rep-select="${l.loan_id}" data-late-fine="${lateFine}" data-book-price="${bookPrice}" class="px-2.5 py-2 rounded-xl border border-amber-400/30 text-xs w-full">
                        <option value="GANTI_BUKU">Ganti Buku Baru</option>
                        <option value="GANTI_UANG">Ganti Uang (${window.SiperpusUI.formatRupiah(bookPrice)})</option>
                      </select>
                    </div>
                  </td>
                  <td class="py-3.5 pr-3">
                    <div id="fine-display-${l.loan_id}" data-total-fine="${lateFine}" class="font-bold text-sm ${lateFine > 0 ? 'text-red-400' : 'text-emerald-400'}">
                      ${window.SiperpusUI.formatRupiah(lateFine)}
                    </div>
                    <div id="fine-note-${l.loan_id}" class="text-[11px] text-slate-400 mt-0.5">
                      ${daysLate > 0 ? `Denda telat ${daysLate} hr × ${window.SiperpusUI.formatRupiah(lateFeePerDay)}` : 'Bebas denda keterlambatan'}
                    </div>
                  </td>
                  <td class="py-3.5 text-right whitespace-nowrap">
                    <button data-return-id="${l.loan_id}" class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] hover:brightness-110 text-white text-xs font-semibold shadow-md">
                      Simpan Kembali
                    </button>
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>`
      : '<p class="text-sm text-slate-400 py-4 text-center">Semua buku sudah dikembalikan atau tidak ada yang cocok.</p>';

    function refreshRowFine(lid) {
      const condEl = document.getElementById(`cond-${lid}`);
      const repWrap = document.getElementById(`rep-wrap-${lid}`);
      const repEl = document.getElementById(`rep-${lid}`);
      const fineEl = document.getElementById(`fine-display-${lid}`);
      const noteEl = document.getElementById(`fine-note-${lid}`);
      const lateFine = Number(condEl.getAttribute('data-late-fine') || 0);
      const bookPrice = Number(condEl.getAttribute('data-book-price') || 75000);

      let totalFine = lateFine;
      let noteText = lateFine > 0 ? `Denda telat: ${window.SiperpusUI.formatRupiah(lateFine)}` : 'Bebas denda keterlambatan';

      if (condEl.value === 'HILANG') {
        repWrap.classList.remove('hidden');
        if (repEl.value === 'GANTI_UANG') {
          totalFine = lateFine + bookPrice;
          noteText = `Telat (${window.SiperpusUI.formatRupiah(lateFine)}) + Ganti buku (${window.SiperpusUI.formatRupiah(bookPrice)})`;
        } else {
          noteText = `Wajib ganti buku baru${lateFine > 0 ? ' + denda telat' : ''}`;
        }
      } else {
        repWrap.classList.add('hidden');
        if (condEl.value === 'ROBEK') {
          noteText = `Kondisi robek (perbaikan)${lateFine > 0 ? ' + denda telat' : ''}`;
        }
      }

      fineEl.textContent = window.SiperpusUI.formatRupiah(totalFine);
      fineEl.setAttribute('data-total-fine', String(totalFine));
      fineEl.className = `font-bold text-sm ${totalFine > 0 ? 'text-red-400' : 'text-emerald-400'}`;
      noteEl.textContent = noteText;
    }

    el.querySelectorAll('[data-cond-select]').forEach((sel) => {
      sel.addEventListener('change', () => refreshRowFine(sel.getAttribute('data-cond-select')));
    });

    el.querySelectorAll('[data-rep-select]').forEach((sel) => {
      sel.addEventListener('change', () => refreshRowFine(sel.getAttribute('data-rep-select')));
    });

    el.querySelectorAll('[data-return-id]').forEach((b) =>
      b.addEventListener('click', async () => {
        const lid = b.getAttribute('data-return-id');
        const cond = document.getElementById(`cond-${lid}`).value;
        const rep = cond === 'HILANG' ? document.getElementById(`rep-${lid}`).value : '';
        const fineAmount = Number(document.getElementById(`fine-display-${lid}`).getAttribute('data-total-fine') || 0);
        const r = await window.SiperpusAPI.request('loans.returnCopy', {
          loan_id: lid,
          condition: cond,
          replacement_type: rep,
          fine_amount: fineAmount
        });
        if (r.success) {
          window.SiperpusUI.showToast('Pengembalian, kondisi buku, dan denda berhasil dicatat.');
          refreshData();
        }
      })
    );
  }

  function renderCurrent() {
    if (pageType === 'requests') renderRequests();
    if (pageType === 'active-loans') renderActiveLoans();
    if (pageType === 'returns') renderReturns();
  }

  if (searchInput) searchInput.addEventListener('input', renderCurrent);
  await refreshData();
  window.SiperpusUI.onLiveUpdate(refreshData);
})();
