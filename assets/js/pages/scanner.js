(function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.PUSTAKAWAN, R.ADMIN_SEKOLAH, R.SUPER_ADMIN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'scanner', pageTitle: 'Pemindai QR & Barcode' });

  const resultBox = document.getElementById('scan-result-box');
  const memberBox = document.getElementById('selected-member-box');
  const copyBox = document.getElementById('selected-copy-box');
  const btnClearMember = document.getElementById('btn-clear-member');
  const btnClearCopy = document.getElementById('btn-clear-copy');
  const btnDirectBorrow = document.getElementById('btn-direct-borrow');
  const recentBox = document.getElementById('recent-direct-loans');

  let html5QrCode = null;
  let selectedMember = null;
  let selectedCopyData = null;
  let recentLoans = [];
  let lastScannedCode = '';
  let lastScannedAt = 0;

  function renderSlots() {
    if (selectedMember) {
      const activeOk = selectedMember.account_status === 'ACTIVE';
      memberBox.innerHTML = `
        <div class="space-y-1 text-white">
          <div class="font-heading font-bold text-sm">${window.SiperpusUI.escapeHtml(selectedMember.display_name)}</div>
          <div class="font-mono text-[11px] text-cyan-300">${window.SiperpusUI.escapeHtml(selectedMember.member_number)}</div>
          <div class="text-[11px] text-slate-400">${window.SiperpusUI.escapeHtml(selectedMember.education_level || '')} ${window.SiperpusUI.escapeHtml(selectedMember.class_name || '')}</div>
          <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${activeOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}">${selectedMember.account_status}</span>
        </div>`;
      btnClearMember.classList.remove('hidden');
    } else {
      memberBox.innerHTML = 'Belum ada anggota dipindai. Pindai QR Kartu Anggota atau ketik nomor anggota (<span class="font-mono text-slate-300">ANG-...</span>).';
      btnClearMember.classList.add('hidden');
    }

    if (selectedCopyData) {
      const { book, copy } = selectedCopyData;
      const availOk = copy.availability_status === 'AVAILABLE';
      copyBox.innerHTML = `
        <div class="space-y-1 text-white">
          <div class="font-heading font-bold text-sm line-clamp-2">${window.SiperpusUI.escapeHtml(book.title)}</div>
          <div class="font-mono text-[11px] text-emerald-300">${window.SiperpusUI.escapeHtml(copy.inventory_code)}</div>
          <div class="text-[11px] text-slate-400">Rak: ${window.SiperpusUI.escapeHtml(book.rack_code || '-')}</div>
          <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${availOk ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}">${copy.availability_status}</span>
        </div>`;
      btnClearCopy.classList.remove('hidden');
    } else {
      copyBox.innerHTML = 'Belum ada buku dipindai. Pindai QR/Barcode Label Buku (<span class="font-mono text-slate-300">INV-...</span>).';
      btnClearCopy.classList.add('hidden');
    }

    const ready =
      selectedMember &&
      selectedMember.account_status === 'ACTIVE' &&
      selectedCopyData &&
      selectedCopyData.copy.availability_status === 'AVAILABLE';
    btnDirectBorrow.disabled = !ready;
  }

  function renderRecentLoans() {
    if (!recentLoans.length) {
      recentBox.innerHTML = 'Belum ada transaksi peminjaman langsung pada sesi ini.';
      return;
    }
    recentBox.innerHTML = recentLoans
      .slice(0, 5)
      .map(
        (l) => `
        <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/20 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(l.book_title)} <span class="font-mono text-emerald-300">(${window.SiperpusUI.escapeHtml(l.inventory_code)})</span></div>
            <div class="text-[11px] text-slate-300">Peminjam: ${window.SiperpusUI.escapeHtml(l.member_name)} • Jatuh tempo: ${window.SiperpusUI.formatDate(l.due_at)}</div>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold shrink-0">AKTIF</span>
        </div>`
      )
      .join('');
  }

  async function lookupCode(code) {
    const clean = String(code || '').trim();
    if (!clean) return;
    const res = await window.SiperpusAPI.request('scanner.lookup', { code: clean });
    if (!res.success) {
      resultBox.innerHTML = `<span class="text-red-400 font-semibold">${window.SiperpusUI.escapeHtml(res.error.message)}</span>`;
      window.SiperpusUI.showToast(res.error.message, 'error');
      return;
    }
    if (res.data.type === 'BOOK_COPY') {
      const { book, copy } = res.data;
      selectedCopyData = { book, copy };
      resultBox.innerHTML = `
        <div class="space-y-1 text-white">
          <div class="text-[11px] font-semibold text-cyan-300 uppercase">Eksemplar Buku Ditemukan</div>
          <div class="font-heading font-bold text-sm">${window.SiperpusUI.escapeHtml(book.title)}</div>
          <div class="text-xs text-slate-400">Kode: <strong>${copy.inventory_code}</strong> • Rak: ${book.rack_code || '-'}</div>
          <div class="text-xs font-semibold ${copy.availability_status === 'AVAILABLE' ? 'text-emerald-400' : 'text-amber-400'}">Status: ${copy.availability_status}</div>
        </div>`;
      window.SiperpusUI.showToast(
        copy.availability_status === 'AVAILABLE' ? `Buku "${book.title}" siap dipinjam.` : `Eksemplar ${copy.inventory_code} berstatus ${copy.availability_status}.`,
        copy.availability_status === 'AVAILABLE' ? 'success' : 'warning'
      );
      renderSlots();
    } else if (res.data.type === 'MEMBER') {
      const m = res.data.member;
      selectedMember = m;
      resultBox.innerHTML = `
        <div class="space-y-1 text-white">
          <div class="text-[11px] font-semibold text-emerald-300 uppercase">Anggota Terverifikasi</div>
          <div class="font-heading font-bold text-sm">${window.SiperpusUI.escapeHtml(m.display_name)}</div>
          <div class="text-xs text-slate-400">No. Anggota: <strong>${m.member_number}</strong> • ${m.education_level || ''} ${m.class_name || ''}</div>
        </div>`;
      window.SiperpusUI.showToast(`Anggota ${m.display_name} dipilih.`);
      renderSlots();
    }
  }

  btnClearMember.addEventListener('click', () => {
    selectedMember = null;
    renderSlots();
  });

  btnClearCopy.addEventListener('click', () => {
    selectedCopyData = null;
    renderSlots();
  });

  document.getElementById('btn-reset-direct').addEventListener('click', () => {
    selectedMember = null;
    selectedCopyData = null;
    document.getElementById('manual-code').value = '';
    renderSlots();
  });

  btnDirectBorrow.addEventListener('click', async () => {
    if (!selectedMember || !selectedCopyData) return;
    window.SiperpusUI.setButtonLoading(btnDirectBorrow, true, 'Memproses Peminjaman...');
    const res = await window.SiperpusAPI.request('loans.directBorrow', {
      member_id: selectedMember.member_id,
      copy_id: selectedCopyData.copy.copy_id
    });
    window.SiperpusUI.setButtonLoading(btnDirectBorrow, false);
    if (res.success) {
      recentLoans.unshift(res.data);
      renderRecentLoans();
      window.SiperpusUI.showToast(`Peminjaman "${selectedCopyData.book.title}" untuk ${selectedMember.display_name} berhasil dicatat!`);
      selectedCopyData = null;
      document.getElementById('manual-code').value = '';
      renderSlots();
    } else {
      window.SiperpusUI.showToast(res.error?.message || 'Gagal memproses peminjaman.', 'error');
    }
  });

  document.getElementById('manual-scan-form').addEventListener('submit', (e) => {
    e.preventDefault();
    lookupCode(document.getElementById('manual-code').value);
  });

  const btnStart = document.getElementById('btn-start-scan');
  const btnStop = document.getElementById('btn-stop-scan');

  btnStart.addEventListener('click', async () => {
    if (!window.Html5Qrcode) {
      window.SiperpusUI.showToast('Library kamera belum termuat. Gunakan input manual.', 'warning');
      return;
    }
    try {
      html5QrCode = new Html5Qrcode('qr-reader');
      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (decodedText === lastScannedCode && now - lastScannedAt < 2500) return;
          lastScannedCode = decodedText;
          lastScannedAt = now;
          document.getElementById('manual-code').value = decodedText;
          lookupCode(decodedText);
        }
      );
      btnStart.classList.add('hidden');
      btnStop.classList.remove('hidden');
    } catch {
      window.SiperpusUI.showToast('Akses kamera ditolak atau tidak tersedia. Gunakan input manual.', 'warning');
    }
  });

  btnStop.addEventListener('click', async () => {
    if (html5QrCode) {
      await html5QrCode.stop();
      btnStop.classList.add('hidden');
      btnStart.classList.remove('hidden');
    }
  });

  renderSlots();
})();
