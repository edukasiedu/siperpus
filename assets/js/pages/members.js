(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH, R.PUSTAKAWAN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'members', pageTitle: 'Anggota & Bebas Pustaka' });

  const filterEl = document.getElementById('member-status-filter');
  const searchEl = document.getElementById('member-search');
  const container = document.getElementById('members-table-container');
  const printRoot = document.getElementById('print-root');

  const cardModal = document.getElementById('member-card-modal');
  const cardPreview = document.getElementById('member-card-preview-area');
  const clearanceModal = document.getElementById('clearance-modal');
  const clearancePreview = document.getElementById('clearance-preview-area');
  const btnPrintClearance = document.getElementById('btn-print-clearance');

  const selectedMemberIds = new Set();
  let currentUsers = [];
  let schoolProfile = null;
  let activeModalMember = null;
  let activeClearanceData = null;

  function updateBulkCount() {
    document.querySelectorAll('.bulk-count').forEach((el) => {
      el.textContent = String(selectedMemberIds.size);
    });
  }

  function buildMemberCardHtml(u, school, qrContainerId) {
    const s = school || { name: 'SMA Negeri 1 Nusantara', address: 'Jl. Pendidikan No. 45' };
    const token = u.qr_token || u.member_number;
    return `
      <div class="id-card-print" style="background:#ffffff;color:#0f172a;border:1.5px solid #1e3a8a;border-radius:14px;overflow:hidden;font-family:'DM Sans',Arial,sans-serif;">
        <div style="background:#0f2942;color:#ffffff;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
          <div>
            <div style="font-size:9px;letter-spacing:1px;text-transform:uppercase;color:#7dd3fc;font-weight:700;">Kartu Anggota Perpustakaan</div>
            <div style="font-size:12px;font-weight:800;">${window.SiperpusUI.escapeHtml(s.name)}</div>
          </div>
          <span style="background:#2563eb;color:#ffffff;padding:2px 8px;border-radius:99px;font-size:9px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact;">${u.role}</span>
        </div>
        <div style="padding:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:14px;font-weight:800;color:#0f172a;line-height:1.25;">${window.SiperpusUI.escapeHtml(u.display_name)}</div>
            <div style="font-size:11px;color:#475569;margin-top:3px;">${u.education_level || ''} • ${window.SiperpusUI.escapeHtml(u.class_name || '')}</div>
            <div style="font-family:monospace;font-size:11px;font-weight:700;color:#1d4ed8;margin-top:6px;">No. ${u.member_number}</div>
            <div style="font-size:9.5px;color:#64748b;margin-top:4px;">Token: ${token}</div>
          </div>
          <div id="${qrContainerId}" style="border:1px solid #cbd5e1;padding:4px;border-radius:8px;background:#ffffff;flex-shrink:0;"></div>
        </div>
        <div style="background:#f1f5f9;padding:6px 14px;font-size:9.5px;color:#475569;display:flex;justify-content:space-between;border-top:1px solid #e2e8f0;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
          <span>SIPERPUS Digital Library</span>
          <span>Berlaku Selama Aktif</span>
        </div>
      </div>`;
  }

  function buildClearanceLetterHtml(data) {
    const { member, school } = data;
    const todayStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    return `
      <div class="clearance-page" style="font-family:'DM Sans',Arial,sans-serif;color:#0f172a;background:#ffffff;">
        ${window.SiperpusUI.renderKopSuratHtml(school, 'PERPUSTAKAAN SEKOLAH')}
        <div style="text-align:center;margin:18px 0 20px 0;">
          <div style="font-size:15px;font-weight:800;text-transform:uppercase;text-decoration:underline;">SURAT KETERANGAN BEBAS PUSTAKA</div>
          <div style="font-size:11.5px;color:#475569;margin-top:3px;">Nomor: BP/${new Date().getFullYear()}/${member.member_number}</div>
        </div>
        <p style="font-size:12px;line-height:1.65;margin-bottom:14px;">
          Yang bertanda tangan di bawah ini Kepala Perpustakaan ${window.SiperpusUI.escapeHtml(school.name)} menerangkan dengan sesungguhnya bahwa:
        </p>
        <table style="width:100%;font-size:12px;margin-bottom:16px;border-collapse:collapse;">
          <tr><td style="padding:4px 0;width:150px;color:#334155;">Nama Lengkap</td><td style="padding:4px 0;font-weight:700;">: ${window.SiperpusUI.escapeHtml(member.display_name)}</td></tr>
          <tr><td style="padding:4px 0;color:#334155;">Nomor Anggota</td><td style="padding:4px 0;font-family:monospace;font-weight:700;">: ${member.member_number}</td></tr>
          <tr><td style="padding:4px 0;color:#334155;">Status / Kelas</td><td style="padding:4px 0;">: ${member.role} — ${member.education_level || ''} ${window.SiperpusUI.escapeHtml(member.class_name || '')}</td></tr>
          <tr><td style="padding:4px 0;color:#334155;">Email Terdaftar</td><td style="padding:4px 0;">: ${window.SiperpusUI.escapeHtml(member.email)}</td></tr>
        </table>
        <p style="font-size:12px;line-height:1.7;margin-bottom:28px;">
          Berdasarkan pemeriksaan data sirkulasi perpustakaan, yang bersangkutan dinyatakan <strong>BEBAS PUSTAKA</strong> (tidak memiliki tanggungan peminjaman buku, keterlambatan, maupun denda ganti rugi). Surat keterangan ini diterbitkan untuk dipergunakan sebagai syarat administrasi sekolah sebagaimana mestinya.
        </p>
        <div style="display:flex;justify-content:flex-end;">
          <div style="width:230px;text-align:center;font-size:12px;">
            <div>Dikeluarkan pada: ${todayStr}</div>
            <div style="margin-top:3px;font-weight:600;">Kepala Perpustakaan,</div>
            <div style="height:56px;"></div>
            <div style="font-weight:800;text-decoration:underline;">${window.SiperpusUI.escapeHtml(school.head_librarian)}</div>
            <div style="font-size:11px;color:#475569;">NIP. ${window.SiperpusUI.escapeHtml(school.head_nip)}</div>
          </div>
        </div>
      </div>`;
  }

  function openMemberCard(u) {
    activeModalMember = u;
    cardPreview.innerHTML = buildMemberCardHtml(u, schoolProfile, 'modal-member-qr');
    cardModal.classList.remove('hidden');
    window.SiperpusUI.renderQrCode(document.getElementById('modal-member-qr'), u.qr_token || u.member_number, 78);
  }

  async function openClearance(memberId) {
    const r = await window.SiperpusAPI.request('clearance.check', { member_id: memberId });
    if (!r.success) return;
    const { eligible, activeCount, unpaidCount, unpaidTotal, member } = r.data;
    activeClearanceData = r.data;

    if (!eligible) {
      btnPrintClearance.classList.add('hidden');
      clearancePreview.innerHTML = `
        <div class="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-2">
          <div class="font-bold text-base">Belum Memenuhi Syarat Bebas Pustaka</div>
          <p class="text-xs">Anggota <strong>${window.SiperpusUI.escapeHtml(member.display_name)}</strong> (${member.member_number}) masih memiliki tanggungan:</p>
          <ul class="list-disc pl-5 text-xs space-y-1">
            ${activeCount > 0 ? `<li><strong>${activeCount} buku</strong> masih berstatus dipinjam / terlambat.</li>` : ''}
            ${unpaidCount > 0 ? `<li><strong>${unpaidCount} denda</strong> belum lunas senilai <strong>${window.SiperpusUI.formatRupiah(unpaidTotal)}</strong>.</li>` : ''}
          </ul>
          <p class="text-xs text-red-700 pt-1">Selesaikan pengembalian dan pelunasan denda di menu Pengembalian / Kas &amp; Denda terlebih dahulu.</p>
        </div>`;
    } else {
      btnPrintClearance.classList.remove('hidden');
      clearancePreview.innerHTML = buildClearanceLetterHtml(r.data);
    }
    clearanceModal.classList.remove('hidden');
  }

  async function render() {
    const [res, sumRes] = await Promise.all([
      window.SiperpusAPI.request('members.list'),
      window.SiperpusAPI.request('dashboard.summary')
    ]);
    if (!res.success) return;
    if (sumRes.success) schoolProfile = sumRes.data.school_profile;
    currentUsers = res.data.items;

    const status = filterEl.value;
    const q = (searchEl.value || '').trim().toLowerCase();
    const list = currentUsers.filter(
      (u) =>
        (!status || u.account_status === status) &&
        (!q ||
          u.display_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.member_number || '').toLowerCase().includes(q) ||
          (u.class_name || '').toLowerCase().includes(q))
    );

    if (!list.length) {
      container.innerHTML = '<p class="text-sm text-slate-400 py-6 text-center">Tidak ada anggota yang cocok dengan pencarian.</p>';
      return;
    }

    const activeInList = list.filter((u) => u.account_status === 'ACTIVE');
    const allChecked = activeInList.length > 0 && activeInList.every((u) => selectedMemberIds.has(u.member_id));

    container.innerHTML = `<table class="w-full text-sm text-left">
      <thead>
        <tr class="border-b border-white/10 text-xs text-slate-400">
          <th class="py-2.5 pr-3 w-8">
            <input id="check-all-members" type="checkbox" class="w-4 h-4 accent-blue-500" ${allChecked ? 'checked' : ''} title="Pilih semua anggota aktif" />
          </th>
          <th class="py-2.5">Nama</th>
          <th class="py-2.5">Peran &amp; Jenjang</th>
          <th class="py-2.5">No. Anggota</th>
          <th class="py-2.5">Status</th>
          <th class="py-2.5 text-right">Aksi</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-white/10">
        ${list
          .map(
            (u) => `<tr>
              <td class="py-3 pr-3">
                ${
                  u.account_status === 'ACTIVE'
                    ? `<input type="checkbox" data-member-check="${u.member_id}" class="w-4 h-4 accent-blue-500" ${selectedMemberIds.has(u.member_id) ? 'checked' : ''} />`
                    : ''
                }
              </td>
              <td class="py-3 font-medium text-white">${window.SiperpusUI.escapeHtml(u.display_name)}<div class="text-xs text-slate-400">${window.SiperpusUI.escapeHtml(u.email)}</div></td>
              <td class="py-3 text-xs text-slate-300">${u.role} • ${u.education_level} (${window.SiperpusUI.escapeHtml(u.class_name)})</td>
              <td class="py-3 font-mono text-xs text-slate-300">${u.member_number}</td>
              <td class="py-3 text-xs font-semibold ${u.account_status === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-300'}">${u.account_status}</td>
              <td class="py-3 text-right whitespace-nowrap space-x-1">
                ${
                  u.account_status === 'PENDING_APPROVAL'
                    ? `<button data-approve="${u.user_id}" class="px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-semibold">Setujui</button>
                       <button data-reject="${u.user_id}" class="px-3 py-1.5 rounded-lg bg-[#EF4444] text-white text-xs font-semibold">Tolak</button>`
                    : `<button data-card="${u.member_id}" class="px-2.5 py-1.5 rounded-lg bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 text-xs font-semibold">Kartu QR</button>
                       <button data-clearance="${u.member_id}" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-xs font-semibold">Bebas Pustaka</button>`
                }
              </td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

    document.getElementById('check-all-members')?.addEventListener('change', (e) => {
      activeInList.forEach((u) => {
        if (e.target.checked) selectedMemberIds.add(u.member_id);
        else selectedMemberIds.delete(u.member_id);
      });
      updateBulkCount();
      render();
  window.SiperpusUI.onLiveUpdate(render);
    });

    container.querySelectorAll('[data-member-check]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-member-check');
        if (cb.checked) selectedMemberIds.add(id);
        else selectedMemberIds.delete(id);
        updateBulkCount();
      });
    });

    container.querySelectorAll('[data-approve]').forEach((b) =>
      b.addEventListener('click', async () => {
        await window.SiperpusAPI.request('members.approve', { user_id: b.getAttribute('data-approve'), approve: true });
        window.SiperpusUI.showToast('Anggota disetujui.');
        render();
  window.SiperpusUI.onLiveUpdate(render);
      })
    );
    container.querySelectorAll('[data-reject]').forEach((b) =>
      b.addEventListener('click', async () => {
        await window.SiperpusAPI.request('members.approve', { user_id: b.getAttribute('data-reject'), approve: false });
        window.SiperpusUI.showToast('Pendaftaran ditolak.', 'warning');
        render();
  window.SiperpusUI.onLiveUpdate(render);
      })
    );
    container.querySelectorAll('[data-card]').forEach((b) =>
      b.addEventListener('click', () => {
        const member = list.find((x) => x.member_id === b.getAttribute('data-card'));
        if (member) openMemberCard(member);
      })
    );
    container.querySelectorAll('[data-clearance]').forEach((b) =>
      b.addEventListener('click', () => openClearance(b.getAttribute('data-clearance')))
    );
    updateBulkCount();
  }

  // Cetak Massal Kartu QR
  document.getElementById('btn-bulk-cards').addEventListener('click', () => {
    const chosen = currentUsers.filter((u) => selectedMemberIds.has(u.member_id));
    if (!chosen.length) {
      window.SiperpusUI.showToast('Centang minimal 1 anggota aktif terlebih dahulu.', 'warning');
      return;
    }
    printRoot.innerHTML = `
      
      <div class="print-cards-grid">
        ${chosen.map((u) => buildMemberCardHtml(u, schoolProfile, `qr-bulk-${u.member_id}`)).join('')}
      </div>`;
    chosen.forEach((u) => {
      window.SiperpusUI.renderQrCode(document.getElementById(`qr-bulk-${u.member_id}`), u.qr_token || u.member_number, 74);
    });
    window.print();
  });

  // Cetak Massal Surat Bebas Pustaka
  document.getElementById('btn-bulk-clearance').addEventListener('click', async () => {
    const chosenIds = Array.from(selectedMemberIds);
    if (!chosenIds.length) {
      window.SiperpusUI.showToast('Centang minimal 1 anggota aktif terlebih dahulu.', 'warning');
      return;
    }
    const results = await Promise.all(chosenIds.map((id) => window.SiperpusAPI.request('clearance.check', { member_id: id })));
    const eligibleList = results.filter((r) => r.success && r.data.eligible).map((r) => r.data);
    const ineligibleNames = results
      .filter((r) => r.success && !r.data.eligible)
      .map((r) => r.data.member.display_name);

    if (!eligibleList.length) {
      window.SiperpusUI.showToast(`Tidak ada anggota terpilih yang memenuhi syarat bebas pustaka (${ineligibleNames.join(', ')} masih punya tanggungan).`, 'error');
      return;
    }
    if (ineligibleNames.length) {
      window.SiperpusUI.showToast(`Melewati ${ineligibleNames.length} anggota yang masih punya pinjaman/denda: ${ineligibleNames.join(', ')}`, 'warning');
    }
    printRoot.innerHTML = eligibleList.map((data) => buildClearanceLetterHtml(data)).join('');
    window.print();
  });

  document.getElementById('close-card-modal').addEventListener('click', () => cardModal.classList.add('hidden'));
  document.getElementById('close-clearance-modal').addEventListener('click', () => clearanceModal.classList.add('hidden'));

  document.getElementById('btn-print-card').addEventListener('click', () => {
    if (!activeModalMember) return;
    printRoot.innerHTML = `
      
      <div style="max-width:400px;margin:0 auto;">
        ${buildMemberCardHtml(activeModalMember, schoolProfile, 'qr-single-prt')}
      </div>`;
    window.SiperpusUI.renderQrCode(document.getElementById('qr-single-prt'), activeModalMember.qr_token || activeModalMember.member_number, 80);
    window.print();
  });

  btnPrintClearance.addEventListener('click', () => {
    if (!activeClearanceData || !activeClearanceData.eligible) return;
    printRoot.innerHTML = buildClearanceLetterHtml(activeClearanceData);
    window.print();
  });

  filterEl.addEventListener('change', render);
  searchEl.addEventListener('input', render);
  render();
  window.SiperpusUI.onLiveUpdate(render);
})();
