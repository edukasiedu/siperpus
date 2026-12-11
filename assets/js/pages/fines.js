(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH, R.PUSTAKAWAN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'fines', pageTitle: 'Kas & Denda' });

  const searchEl = document.getElementById('fines-search');
  const statusEl = document.getElementById('fines-status-filter');
  const container = document.getElementById('fines-table-container');
  const modal = document.getElementById('receipt-modal');
  const printArea = document.getElementById('receipt-print-area');
  const printRoot = document.getElementById('print-root');
  let activeReceiptHtml = '';

  async function render() {
    const res = await window.SiperpusAPI.request('fines.list');
    if (!res.success) return;
    const all = res.data.items || [];

    const paidTotal = all.filter((x) => x.fine_status === 'LUNAS').reduce((s, x) => s + Number(x.fine_amount || 0), 0);
    const unpaidTotal = all.filter((x) => x.fine_status !== 'LUNAS').reduce((s, x) => s + Number(x.fine_amount || 0), 0);
    const casesCount = all.filter((x) => x.loan_status === 'LOST' || x.loan_status === 'DAMAGED' || x.replacement_type).length;

    document.getElementById('kpi-fines-paid').textContent = window.SiperpusUI.formatRupiah(paidTotal);
    document.getElementById('kpi-fines-unpaid').textContent = window.SiperpusUI.formatRupiah(unpaidTotal);
    document.getElementById('kpi-fines-cases').textContent = `${casesCount} kasus`;

    const q = (searchEl.value || '').trim().toLowerCase();
    const st = statusEl.value;
    const filtered = all.filter(
      (x) =>
        (!st || x.fine_status === st) &&
        (!q ||
          x.member_name.toLowerCase().includes(q) ||
          (x.member_number || '').toLowerCase().includes(q) ||
          x.book_title.toLowerCase().includes(q))
    );

    if (!filtered.length) {
      container.innerHTML = '<p class="text-sm text-slate-400 py-6 text-center">Belum ada catatan denda yang cocok.</p>';
      return;
    }

    container.innerHTML = `
      <table class="w-full text-sm text-left">
        <thead>
          <tr class="border-b border-white/10 text-xs text-slate-400">
            <th class="py-2.5">Anggota</th>
            <th class="py-2.5">Buku &amp; Keterangan</th>
            <th class="py-2.5">Nominal</th>
            <th class="py-2.5">Status</th>
            <th class="py-2.5 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/10">
          ${filtered
            .map((x) => {
              const ket = x.replacement_type === 'GANTI_UANG'
                ? 'Hilang — Ganti Uang'
                : x.replacement_type === 'GANTI_BUKU'
                ? 'Hilang — Ganti Buku Baru'
                : x.loan_status === 'DAMAGED'
                ? 'Kondisi Robek / Rusak'
                : x.loan_status === 'OVERDUE'
                ? 'Terlambat (Aktif)'
                : 'Denda Keterlambatan';
              return `
              <tr>
                <td class="py-3 text-white font-medium">
                  ${window.SiperpusUI.escapeHtml(x.member_name)}
                  <div class="text-xs text-slate-400">${x.member_number}</div>
                </td>
                <td class="py-3">
                  <div class="text-white font-medium">${window.SiperpusUI.escapeHtml(x.book_title)}</div>
                  <div class="text-xs text-slate-400">${ket} • Jatuh tempo ${window.SiperpusUI.formatDateID(x.due_at)}</div>
                </td>
                <td class="py-3 font-bold text-amber-300">${window.SiperpusUI.formatRupiah(x.fine_amount)}</td>
                <td class="py-3">
                  <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${
                    x.fine_status === 'LUNAS' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                  }">${x.fine_status === 'LUNAS' ? 'LUNAS' : 'BELUM LUNAS'}</span>
                </td>
                <td class="py-3 text-right whitespace-nowrap space-x-1">
                  ${
                    x.fine_status !== 'LUNAS' && x.returned_at
                      ? `<button data-pay="${x.loan_id}" class="px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold">Tandai Lunas</button>`
                      : ''
                  }
                  <button data-receipt="${x.loan_id}" class="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold">Bukti</button>
                </td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>`;

    container.querySelectorAll('[data-pay]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const r = await window.SiperpusAPI.request('fines.markPaid', { loan_id: btn.getAttribute('data-pay') });
        if (r.success) {
          window.SiperpusUI.showToast('Denda ditandai LUNAS.');
          render();
  window.SiperpusUI.onLiveUpdate(render);
        }
      });
    });

    container.querySelectorAll('[data-receipt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = all.find((x) => x.loan_id === btn.getAttribute('data-receipt'));
        if (!item) return;
        activeReceiptHtml = `
          ${window.SiperpusUI.renderKopSuratHtml(null, 'TANDA TERIMA PEMBAYARAN DENDA')}` + `
          <div class="text-center border-b border-slate-200 pb-3">
            <div class="font-bold text-sm uppercase">Perpustakaan Sekolah — SIPERPUS</div>
            <div class="text-[11px] text-slate-500">Tanda Terima Pembayaran Denda / Ganti Rugi</div>
          </div>
          <div class="space-y-1.5">
            <div class="flex justify-between"><span>No. Transaksi</span><strong>${item.loan_id.toUpperCase()}</strong></div>
            <div class="flex justify-between"><span>Anggota</span><strong>${window.SiperpusUI.escapeHtml(item.member_name)} (${item.member_number})</strong></div>
            <div class="flex justify-between"><span>Judul Buku</span><strong>${window.SiperpusUI.escapeHtml(item.book_title)}</strong></div>
            <div class="flex justify-between"><span>Nominal Denda</span><strong>${window.SiperpusUI.formatRupiah(item.fine_amount)}</strong></div>
            <div class="flex justify-between"><span>Status</span><strong>${item.fine_status === 'LUNAS' ? 'LUNAS' : 'BELUM LUNAS'}</strong></div>
            <div class="flex justify-between"><span>Tanggal Cetak</span><span>${new Date().toLocaleDateString('id-ID')}</span></div>
          </div>
          <div class="pt-4 text-right text-[11px] text-slate-600">Petugas: ${window.SiperpusUI.escapeHtml(session.user.display_name)}</div>
        `;
        printArea.innerHTML = activeReceiptHtml;
        modal.classList.remove('hidden');
      });
    });
  }

  document.getElementById('close-receipt-modal').addEventListener('click', () => modal.classList.add('hidden'));
  document.getElementById('btn-print-receipt').addEventListener('click', () => { printRoot.innerHTML = `<div style="max-width:620px;margin:0 auto;font-family:'DM Sans',Arial,sans-serif;">${activeReceiptHtml}</div>`; window.print(); });
  searchEl.addEventListener('input', render);
  statusEl.addEventListener('change', render);
  render();
  window.SiperpusUI.onLiveUpdate(render);
})();
