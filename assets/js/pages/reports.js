(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH, R.PUSTAKAWAN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'reports', pageTitle: 'Laporan & Ekspor' });

  document.getElementById('report-meta').textContent = `Dibuat oleh: ${session.user.display_name} • Tanggal: ${window.SiperpusUI.formatDateID(new Date().toISOString())}`;

  const [res, summaryRes] = await Promise.all([
    window.SiperpusAPI.request('catalog.list', { page: 1, pageSize: 200 }),
    window.SiperpusAPI.request('dashboard.summary')
  ]);
  if (!res.success) return;
  const books = res.data.items;
  const school = summaryRes.success && summaryRes.data.school_profile
    ? summaryRes.data.school_profile
    : { name: 'SMA Negeri 1 Nusantara', npsn: '20532145', address: 'Jl. Pendidikan No. 45, Kota Nusantara', head_librarian: 'Siti Rahmawati, S.I.Pust.', head_nip: '19860412 201001 2 015' };

  document.getElementById('report-table-container').innerHTML = `
    <table class="w-full text-sm text-left">
      <thead>
        <tr class="border-b border-white/10 text-xs text-slate-400">
          <th class="py-2.5">Judul Buku</th>
          <th class="py-2.5">Kategori</th>
          <th class="py-2.5">Rak</th>
          <th class="py-2.5 text-right">Total Eksemplar</th>
          <th class="py-2.5 text-right">Tersedia</th>
          <th class="py-2.5 text-right">Total Dipinjam</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-white/10">
        ${books
          .map(
            (b) => `<tr>
              <td class="py-2.5 font-medium text-white">${window.SiperpusUI.escapeHtml(b.title)}</td>
              <td class="py-2.5 text-xs text-slate-300">${window.SiperpusUI.escapeHtml(b.category_name)}</td>
              <td class="py-2.5 text-xs text-slate-300">${window.SiperpusUI.escapeHtml(b.rack_code)}</td>
              <td class="py-2.5 text-right text-slate-200">${b.total_copies}</td>
              <td class="py-2.5 text-right text-emerald-400 font-semibold">${b.available_copies}</td>
              <td class="py-2.5 text-right text-slate-200">${b.borrow_count}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

  // Perlindungan Formula Injection sesuai Section 4.12
  function safeCsvCell(val) {
    let s = String(val ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  document.getElementById('btn-export-csv').addEventListener('click', () => {
    const header = ['Judul Buku', 'Penulis', 'Kategori', 'Rak', 'Total Eksemplar', 'Tersedia', 'Total Dipinjam'];
    const rows = books.map((b) => [b.title, b.author, b.category_name, b.rack_code, b.total_copies, b.available_copies, b.borrow_count]);
    const csv = [header, ...rows].map((r) => r.map(safeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `laporan-siperpus-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.SiperpusUI.showToast('Laporan CSV berhasil diunduh.');
  });

  document.getElementById('btn-print-pdf').addEventListener('click', () => {
    const totalCopies = books.reduce((s, b) => s + Number(b.total_copies || 0), 0);
    const totalAvail = books.reduce((s, b) => s + Number(b.available_copies || 0), 0);
    const totalBorrowed = books.reduce((s, b) => s + Number(b.borrow_count || 0), 0);
    const todayStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

    const printRoot = document.getElementById('print-root');
    printRoot.innerHTML = `
      <div style="font-family:'DM Sans',Arial,sans-serif;color:#0f172a;">
        ${window.SiperpusUI.renderKopSuratHtml(school, 'PERPUSTAKAAN SEKOLAH')}
        <div style="text-align:center;margin-bottom:16px;">
          <div style="font-size:15px;font-weight:800;text-transform:uppercase;text-decoration:underline;">LAPORAN REKAPITULASI KOLEKSI &amp; SIRKULASI BUKU</div>
          <div style="font-size:11px;color:#475569;margin-top:3px;">Tanggal Cetak: ${todayStr} • Petugas: ${window.SiperpusUI.escapeHtml(session.user.display_name)}</div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
            <div style="font-size:10px;color:#475569;">Total Judul</div>
            <div style="font-size:14px;font-weight:800;">${books.length}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
            <div style="font-size:10px;color:#475569;">Total Eksemplar</div>
            <div style="font-size:14px;font-weight:800;">${totalCopies}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
            <div style="font-size:10px;color:#475569;">Tersedia di Rak</div>
            <div style="font-size:14px;font-weight:800;color:#059669;">${totalAvail}</div>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
            <div style="font-size:10px;color:#475569;">Akumulasi Peminjaman</div>
            <div style="font-size:14px;font-weight:800;color:#1d4ed8;">${totalBorrowed}</div>
          </div>
        </div>

        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr style="background:#e2e8f0;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:center;width:32px;">No</th>
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:left;">Judul Buku</th>
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:left;">Kategori</th>
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:center;">Rak</th>
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">Total Eks.</th>
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">Tersedia</th>
              <th style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">Dipinjam</th>
            </tr>
          </thead>
          <tbody>
            ${books
              .map(
                (b, idx) => `
                <tr>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${idx + 1}</td>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:600;">${window.SiperpusUI.escapeHtml(b.title)}</td>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;">${window.SiperpusUI.escapeHtml(b.category_name)}</td>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-family:monospace;">${window.SiperpusUI.escapeHtml(b.rack_code)}</td>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:right;">${b.total_copies}</td>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:right;font-weight:600;">${b.available_copies}</td>
                  <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:right;">${b.borrow_count}</td>
                </tr>`
              )
              .join('')}
            <tr style="background:#f1f5f9;font-weight:800;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
              <td colspan="4" style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">TOTAL KESELURUHAN</td>
              <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">${totalCopies}</td>
              <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">${totalAvail}</td>
              <td style="border:1px solid #94a3b8;padding:6px 8px;text-align:right;">${totalBorrowed}</td>
            </tr>
          </tbody>
        </table>

        <div style="display:flex;justify-content:space-between;margin-top:28px;font-size:11px;page-break-inside:avoid;">
          <div style="width:220px;text-align:center;">
            <div>Petugas Perpustakaan,</div>
            <div style="height:54px;"></div>
            <div style="font-weight:700;text-decoration:underline;">${window.SiperpusUI.escapeHtml(session.user.display_name)}</div>
            <div style="color:#475569;">NIP/ID: ${window.SiperpusUI.escapeHtml(session.user.member_number || '-')}</div>
          </div>
          <div style="width:220px;text-align:center;">
            <div>Mengetahui,<br/>Kepala Perpustakaan</div>
            <div style="height:42px;"></div>
            <div style="font-weight:700;text-decoration:underline;">${window.SiperpusUI.escapeHtml(school.head_librarian)}</div>
            <div style="color:#475569;">NIP. ${window.SiperpusUI.escapeHtml(school.head_nip)}</div>
          </div>
        </div>
      </div>
    `;
    window.print();
  });
})();
