(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH, R.PUSTAKAWAN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'labels', pageTitle: 'Cetak Label & QR Buku' });

  const res = await window.SiperpusAPI.request('catalog.list', { page: 1, pageSize: 200 });
  if (!res.success) return;

  const summaryRes = await window.SiperpusAPI.request('dashboard.summary');
  const school = summaryRes.success ? summaryRes.data.school_profile : null;

  const copiesList = [];
  (res.data.items || []).forEach((b) => {
    (b.copies || []).forEach((c) => {
      copiesList.push({
        copy_id: c.copy_id,
        inventory_code: c.inventory_code,
        title: b.title,
        author: b.author,
        rack_code: b.rack_code
      });
    });
  });

  const selectedIds = new Set(copiesList.slice(0, 6).map((c) => c.copy_id));
  const searchEl = document.getElementById('label-search');
  const checklistEl = document.getElementById('label-copy-checklist');
  const previewGrid = document.getElementById('labels-preview-grid');
  const printRoot = document.getElementById('print-root');

  function stickerCardHtml(c, qrId) {
    return `
      <div class="label-sticker bg-white text-slate-900 rounded-xl p-3 border border-slate-300 flex items-center gap-3 overflow-hidden">
        <div id="${qrId}" class="shrink-0"></div>
        <div class="min-w-0 flex-1">
          <div class="text-[9px] font-bold uppercase tracking-wider text-blue-700 truncate">PERPUSTAKAAN</div>
          <div class="text-xs font-bold leading-snug line-clamp-2 mt-0.5 text-slate-900">${window.SiperpusUI.escapeHtml(c.title)}</div>
          <div class="font-mono text-[11px] font-bold mt-1 text-slate-800 truncate">${c.inventory_code}</div>
          <div class="inline-block mt-1 px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">${window.SiperpusUI.escapeHtml(c.rack_code)}</div>
        </div>
      </div>`;
  }

  function renderChecklist() {
    const q = (searchEl.value || '').trim().toLowerCase();
    const filtered = copiesList.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.inventory_code.toLowerCase().includes(q) ||
        c.rack_code.toLowerCase().includes(q)
    );

    checklistEl.innerHTML = filtered.length
      ? filtered
          .map(
            (c) => `
            <label class="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer">
              <input type="checkbox" data-copy-check="${c.copy_id}" class="w-4 h-4 accent-blue-500" ${selectedIds.has(c.copy_id) ? 'checked' : ''} />
              <div class="min-w-0 flex-1">
                <div class="text-xs font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(c.title)}</div>
                <div class="text-[11px] font-mono text-cyan-300">${c.inventory_code} <span class="text-slate-400">• ${c.rack_code}</span></div>
              </div>
            </label>`
          )
          .join('')
      : '<p class="text-xs text-slate-400 py-4 text-center">Tidak ada eksemplar fisik yang cocok.</p>';

    checklistEl.querySelectorAll('[data-copy-check]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.getAttribute('data-copy-check');
        if (cb.checked) selectedIds.add(id);
        else selectedIds.delete(id);
        renderPreview();
      });
    });
  }

  function renderPreview() {
    const chosen = copiesList.filter((c) => selectedIds.has(c.copy_id));
    document.getElementById('selected-label-count').textContent = String(chosen.length);

    if (!chosen.length) {
      previewGrid.innerHTML = '<p class="sm:col-span-2 text-xs text-slate-400 py-8 text-center">Pilih minimal satu eksemplar di sebelah kiri untuk melihat pratinjau label.</p>';
      return;
    }

    previewGrid.innerHTML = chosen.map((c) => stickerCardHtml(c, `qr-prev-${c.copy_id}`)).join('');
    chosen.forEach((c) => {
      window.SiperpusUI.renderQrCode(document.getElementById(`qr-prev-${c.copy_id}`), c.inventory_code, 60);
    });
  }

  document.getElementById('btn-select-all-labels').addEventListener('click', () => {
    copiesList.forEach((c) => selectedIds.add(c.copy_id));
    renderChecklist();
    renderPreview();
  });

  document.getElementById('btn-clear-labels').addEventListener('click', () => {
    selectedIds.clear();
    renderChecklist();
    renderPreview();
  });

  document.getElementById('btn-print-labels').addEventListener('click', () => {
    const chosen = copiesList.filter((c) => selectedIds.has(c.copy_id));
    if (!chosen.length) {
      window.SiperpusUI.showToast('Pilih minimal 1 label untuk dicetak.', 'warning');
      return;
    }
    printRoot.innerHTML = `
      
      <div class="print-labels-grid">
        ${chosen.map((c) => stickerCardHtml(c, `qr-prt-${c.copy_id}`)).join('')}
      </div>
    `;
    chosen.forEach((c) => {
      window.SiperpusUI.renderQrCode(document.getElementById(`qr-prt-${c.copy_id}`), c.inventory_code, 58);
    });
    window.print();
  });

  searchEl.addEventListener('input', renderChecklist);
  renderChecklist();
  renderPreview();
})();
