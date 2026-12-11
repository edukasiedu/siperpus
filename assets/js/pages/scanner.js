(function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.PUSTAKAWAN, R.ADMIN_SEKOLAH, R.SUPER_ADMIN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'scanner', pageTitle: 'Pemindai QR & Barcode' });

  const resultBox = document.getElementById('scan-result-box');
  let html5QrCode = null;

  async function lookupCode(code) {
    const res = await window.SiperpusAPI.request('scanner.lookup', { code });
    if (!res.success) {
      resultBox.innerHTML = `<span class="text-[#DC4C4C] font-semibold">${window.SiperpusUI.escapeHtml(res.error.message)}</span>`;
      return;
    }
    if (res.data.type === 'BOOK_COPY') {
      const { book, copy } = res.data;
      resultBox.innerHTML = `
        <div class="space-y-1 text-white">
          <div class="text-xs font-semibold text-[#2563EB] uppercase">Eksemplar Buku Ditemukan</div>
          <div class="font-heading font-bold text-base">${window.SiperpusUI.escapeHtml(book.title)}</div>
          <div class="text-xs text-slate-400">Kode: <strong>${copy.inventory_code}</strong> • Rak: ${book.rack_code}</div>
          <div class="text-xs font-semibold ${copy.availability_status === 'AVAILABLE' ? 'text-[#16845B]' : 'text-[#E6A23C]'}">Status: ${copy.availability_status}</div>
        </div>`;
    } else if (res.data.type === 'MEMBER') {
      const m = res.data.member;
      resultBox.innerHTML = `
        <div class="space-y-1 text-white">
          <div class="text-xs font-semibold text-[#16845B] uppercase">Anggota Terverifikasi</div>
          <div class="font-heading font-bold text-base">${window.SiperpusUI.escapeHtml(m.display_name)}</div>
          <div class="text-xs text-slate-400">No. Anggota: <strong>${m.member_number}</strong> • ${m.education_level} ${m.class_name}</div>
        </div>`;
    }
  }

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
})();
