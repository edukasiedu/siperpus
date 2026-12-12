(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH, R.PUSTAKAWAN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'book-manage', pageTitle: 'Kelola Buku & Rak' });

  let allBooks = [];
  let allCategories = [];
  let allRacks = [];
  let pendingCoverDataUrl = '';
  let pendingPdfDataUrl = '';
  let pendingPdfName = '';

  const bookModal = document.getElementById('book-modal');
  const catModal = document.getElementById('cat-modal');
  const rackModal = document.getElementById('rack-modal');
  const copyModal = document.getElementById('copy-modal');

  const tabBtnBooks = document.getElementById('tab-btn-books');
  const tabBtnTax = document.getElementById('tab-btn-taxonomy');
  const panelBooks = document.getElementById('panel-books');
  const panelTax = document.getElementById('panel-taxonomy');
  const searchWrap = document.getElementById('manage-search-wrap');
  const searchInput = document.getElementById('manage-search');

  const coverInput = document.getElementById('b_cover_file');
  const coverPreview = document.getElementById('cover-preview-box');
  const btnClearCover = document.getElementById('btn-clear-cover');

  const pdfInput = document.getElementById('b_pdf_file');
  const pdfInfo = document.getElementById('pdf-file-info');
  const btnClearPdf = document.getElementById('btn-clear-pdf');

  function switchTab(tab) {
    const isBooks = tab === 'books';
    panelBooks.classList.toggle('hidden', !isBooks);
    panelTax.classList.toggle('hidden', isBooks);
    searchWrap.classList.toggle('hidden', !isBooks);

    tabBtnBooks.className = isBooks
      ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white shadow-md shadow-blue-500/20'
      : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/5 text-slate-300 hover:bg-white/10';
    tabBtnTax.className = !isBooks
      ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white shadow-md shadow-blue-500/20'
      : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/5 text-slate-300 hover:bg-white/10';
  }

  tabBtnBooks.addEventListener('click', () => switchTab('books'));
  tabBtnTax.addEventListener('click', () => switchTab('taxonomy'));

  function updateCoverPreview(dataUrl) {
    pendingCoverDataUrl = dataUrl || '';
    if (pendingCoverDataUrl) {
      coverPreview.innerHTML = `<img src="${pendingCoverDataUrl}" alt="Pratinjau sampul" class="w-full h-full object-cover" />`;
      btnClearCover.classList.remove('hidden');
    } else {
      coverPreview.innerHTML = `
        <i data-lucide="image-plus" class="w-8 h-8 text-blue-200 mb-2"></i>
        <span class="text-xs text-blue-100">Belum ada sampul dipilih</span>`;
      btnClearCover.classList.add('hidden');
      if (window.lucide) window.lucide.createIcons();
    }
  }

  function updatePdfPreview(dataUrl, fileName) {
    pendingPdfDataUrl = dataUrl || '';
    pendingPdfName = fileName || '';
    if (pendingPdfDataUrl) {
      pdfInfo.textContent = `✓ ${pendingPdfName || 'Dokumen.pdf'}`;
      pdfInfo.className = 'text-xs font-semibold text-emerald-400 truncate';
      btnClearPdf.classList.remove('hidden');
    } else {
      pdfInfo.textContent = 'Belum ada file PDF';
      pdfInfo.className = 'text-xs text-slate-400 truncate';
      btnClearPdf.classList.add('hidden');
    }
  }

  function resetBookForm() {
    document.getElementById('book-crud-form').reset();
    document.getElementById('edit_book_id').value = '';
    document.getElementById('b_price').value = 75000;
    updateCoverPreview('');
    updatePdfPreview('', '');
    document.getElementById('initial-copies-wrap').classList.remove('hidden');
    document.getElementById('b_copies_label').textContent = 'Eksemplar Fisik Awal';
    document.getElementById('b_copies').value = 2;
    document.getElementById('book-form-title').textContent = 'Tambah Judul Buku Baru';
    document.getElementById('btn-save-book').textContent = 'Simpan Buku';
  }

  function openBookModal() {
    bookModal.classList.remove('hidden');
  }

  function closeBookModal() {
    bookModal.classList.add('hidden');
    resetBookForm();
  }

  document.getElementById('btn-open-book-modal').addEventListener('click', () => {
    resetBookForm();
    openBookModal();
  });
  document.getElementById('close-book-modal').addEventListener('click', closeBookModal);
  document.getElementById('btn-cancel-book-modal').addEventListener('click', closeBookModal);

  document.getElementById('b_format').addEventListener('change', (e) => {
    document.getElementById('initial-copies-wrap').classList.toggle('hidden', e.target.value === 'DIGITAL');
  });

  document.getElementById('btn-open-cat-modal').addEventListener('click', () => {
    document.getElementById('edit_cat_id').value = '';
    document.getElementById('new_cat_name').value = '';
    document.getElementById('cat-modal-title').textContent = 'Tambah Kategori Buku';
    document.getElementById('btn-save-cat').textContent = 'Simpan Kategori';
    catModal.classList.remove('hidden');
  });
  document.getElementById('close-cat-modal').addEventListener('click', () => catModal.classList.add('hidden'));
  document.getElementById('cancel-cat-modal').addEventListener('click', () => catModal.classList.add('hidden'));

  document.getElementById('btn-open-rack-modal').addEventListener('click', () => {
    document.getElementById('edit_rack_id').value = '';
    document.getElementById('new_rack_code').value = '';
    document.getElementById('new_rack_name').value = '';
    document.getElementById('rack-modal-title').textContent = 'Tambah Rak Perpustakaan';
    document.getElementById('btn-save-rack').textContent = 'Simpan Rak';
    rackModal.classList.remove('hidden');
  });
  document.getElementById('close-rack-modal').addEventListener('click', () => rackModal.classList.add('hidden'));
  document.getElementById('cancel-rack-modal').addEventListener('click', () => rackModal.classList.add('hidden'));

  coverInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      window.SiperpusUI.showToast('Ukuran gambar sampul maksimal 2 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateCoverPreview(reader.result);
    reader.readAsDataURL(file);
  });

  btnClearCover.addEventListener('click', () => {
    coverInput.value = '';
    updateCoverPreview('');
  });

  pdfInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      window.SiperpusUI.showToast('Hanya file berformat PDF yang diizinkan.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024 && window.SIPERPUS_CONFIG.USE_MOCK_DATA) {
      window.SiperpusUI.showToast('Pada mode simulasi browser, ukuran PDF maksimal 3 MB (di Google Drive bisa lebih besar).', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updatePdfPreview(reader.result, file.name);
      const fmt = document.getElementById('b_format');
      if (fmt.value === 'FISIK') fmt.value = 'FISIK_DAN_DIGITAL';
    };
    reader.readAsDataURL(file);
  });

  btnClearPdf.addEventListener('click', () => {
    pdfInput.value = '';
    updatePdfPreview('', '');
  });

  async function loadAll() {
    const res = await window.SiperpusAPI.request('catalog.list', { page: 1, pageSize: 200 });
    if (!res.success) return;
    allBooks = res.data.items || [];
    allCategories = res.data.categories || [];
    allRacks = res.data.racks || [];

    const catSel = document.getElementById('b_category');
    catSel.innerHTML = allCategories
      .map((c) => `<option value="${c.category_id}">${window.SiperpusUI.escapeHtml(c.category_name)}</option>`)
      .join('');

    const rackSel = document.getElementById('b_rack');
    rackSel.innerHTML = allRacks
      .map((r) => `<option value="${r.rack_code}">${window.SiperpusUI.escapeHtml(r.rack_code)} — ${window.SiperpusUI.escapeHtml(r.rack_name)}</option>`)
      .join('');

    const catListEl = document.getElementById('categories-list');
    catListEl.innerHTML = allCategories.length
      ? allCategories
          .map(
            (c) => `
            <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs font-medium text-slate-200">
              <span>${window.SiperpusUI.escapeHtml(c.category_name)}</span>
              <button type="button" data-edit-cat="${c.category_id}" title="Edit Kategori" class="text-blue-300 hover:text-blue-200 font-semibold">Edit</button>
              <button type="button" data-del-cat="${c.category_id}" title="Hapus Kategori" class="text-red-300 hover:text-red-200 font-semibold">Hapus</button>
            </div>`
          )
          .join('')
      : '<p class="text-xs text-slate-400">Belum ada kategori.</p>';

    catListEl.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = allCategories.find((x) => x.category_id === btn.getAttribute('data-edit-cat'));
        if (!c) return;
        document.getElementById('edit_cat_id').value = c.category_id;
        document.getElementById('new_cat_name').value = c.category_name;
        document.getElementById('cat-modal-title').textContent = 'Edit Kategori Buku';
        document.getElementById('btn-save-cat').textContent = 'Simpan Perubahan';
        catModal.classList.remove('hidden');
      });
    });

    catListEl.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus kategori ini?')) return;
        const r = await window.SiperpusAPI.request('categories.delete', { category_id: btn.getAttribute('data-del-cat') });
        if (r.success) {
          window.SiperpusUI.showToast('Kategori dihapus.');
          loadAll();
        } else {
          window.SiperpusUI.showToast(r.error?.message || 'Gagal menghapus kategori.', 'error');
        }
      });
    });

    const rackListEl = document.getElementById('racks-list');
    rackListEl.innerHTML = allRacks.length
      ? allRacks
          .map(
            (r) => `
            <div class="p-3 rounded-xl bg-white/5 border border-white/10 text-slate-200 flex items-start justify-between gap-2">
              <div class="min-w-0">
                <strong class="text-cyan-300">${window.SiperpusUI.escapeHtml(r.rack_code)}</strong>
                <div class="text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(r.rack_name)}</div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <button type="button" data-edit-rack="${r.rack_id}" class="text-[11px] text-blue-300 hover:underline font-semibold">Edit</button>
                <button type="button" data-del-rack="${r.rack_id}" class="text-[11px] text-red-300 hover:underline font-semibold">Hapus</button>
              </div>
            </div>`
          )
          .join('')
      : '<p class="text-xs text-slate-400 sm:col-span-2">Belum ada rak.</p>';

    rackListEl.querySelectorAll('[data-edit-rack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rk = allRacks.find((x) => x.rack_id === btn.getAttribute('data-edit-rack'));
        if (!rk) return;
        document.getElementById('edit_rack_id').value = rk.rack_id;
        document.getElementById('new_rack_code').value = rk.rack_code;
        document.getElementById('new_rack_name').value = rk.rack_name;
        document.getElementById('rack-modal-title').textContent = 'Edit Rak Perpustakaan';
        document.getElementById('btn-save-rack').textContent = 'Simpan Perubahan';
        rackModal.classList.remove('hidden');
      });
    });

    rackListEl.querySelectorAll('[data-del-rack]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus rak ini?')) return;
        const r = await window.SiperpusAPI.request('racks.delete', { rack_id: btn.getAttribute('data-del-rack') });
        if (r.success) {
          window.SiperpusUI.showToast('Rak dihapus.');
          loadAll();
        } else {
          window.SiperpusUI.showToast(r.error?.message || 'Gagal menghapus rak.', 'error');
        }
      });
    });

    renderBooksTable();
  }

  function renderBooksTable() {
    const q = (searchInput.value || '').trim().toLowerCase();
    const filtered = allBooks.filter(
      (b) =>
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.isbn || '').toLowerCase().includes(q) ||
        (b.rack_code || '').toLowerCase().includes(q)
    );

    document.getElementById('books-count-badge').textContent = `${filtered.length} judul`;
    const el = document.getElementById('manage-books-table');

    if (!filtered.length) {
      el.innerHTML = '<p class="text-sm text-slate-400 py-6 text-center">Tidak ada buku yang cocok dengan pencarian.</p>';
      return;
    }

    el.innerHTML = `
      <table class="w-full text-sm text-left">
        <thead>
          <tr class="border-b border-white/10 text-xs text-slate-400">
            <th class="py-2.5">Buku</th>
            <th class="py-2.5">Format &amp; Rak</th>
            <th class="py-2.5">Harga Buku</th>
            <th class="py-2.5">Eksemplar</th>
            <th class="py-2.5 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/10">
          ${filtered
            .map(
              (b) => `<tr>
                <td class="py-3 font-medium flex items-center gap-3">
                  ${
                    b.cover_data_url
                      ? `<img src="${b.cover_data_url}" class="w-10 h-14 object-cover rounded-lg border border-white/10 shrink-0" alt="" />`
                      : `<div class="w-10 h-14 rounded-lg shrink-0 flex items-center justify-center text-white text-xs font-bold" style="background:${b.cover_color || '#173F67'}">${window.SiperpusUI.escapeHtml(b.title.charAt(0))}</div>`
                  }
                  <div>
                    <div class="text-white">${window.SiperpusUI.escapeHtml(b.title)}</div>
                    <div class="text-xs text-slate-400">${window.SiperpusUI.escapeHtml(b.author)} • ${b.publication_year}</div>
                  </div>
                </td>
                <td class="py-3 text-xs">
                  <span class="px-2 py-0.5 rounded-full bg-white/10 text-slate-200 font-medium">${b.book_format}</span>
                  ${b.pdf_data_url ? '<span class="ml-1 text-emerald-400 font-semibold">PDF ✓</span>' : ''}
                  <div class="text-slate-400 mt-1">Rak: ${window.SiperpusUI.escapeHtml(b.rack_code)}</div>
                </td>
                <td class="py-3 text-xs font-semibold text-amber-300">
                  ${window.SiperpusUI.formatRupiah(b.price || 75000)}
                </td>
                <td class="py-3 text-xs text-slate-300">
                  <span class="font-semibold text-emerald-400">${b.available_copies}</span> / ${b.total_copies} fisik
                </td>
                <td class="py-3 text-right whitespace-nowrap space-x-1">
                  <button data-copies="${b.book_id}" class="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold">Eksemplar</button>
                  <button data-edit="${b.book_id}" class="px-2.5 py-1.5 rounded-lg bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 text-xs font-semibold">Edit</button>
                  <button data-delete="${b.book_id}" class="px-2.5 py-1.5 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 text-xs font-semibold">Hapus</button>
                </td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`;

    el.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = allBooks.find((x) => x.book_id === btn.getAttribute('data-edit'));
        if (!b) return;
        document.getElementById('edit_book_id').value = b.book_id;
        document.getElementById('b_title').value = b.title;
        document.getElementById('b_author').value = b.author;
        document.getElementById('b_isbn').value = b.isbn || '';
        document.getElementById('b_publisher').value = b.publisher || '';
        document.getElementById('b_year').value = b.publication_year || 2025;
        document.getElementById('b_price').value = b.price || 75000;
        document.getElementById('b_format').value = b.book_format || 'FISIK';
        document.getElementById('b_category').value = b.category_id;
        document.getElementById('b_rack').value = b.rack_code;
        document.getElementById('b_level').value = b.recommended_level;
        document.getElementById('b_desc').value = b.description || '';
        updateCoverPreview(b.cover_data_url || '');
        updatePdfPreview(b.pdf_data_url || '', b.pdf_file_name || '');
        document.getElementById('initial-copies-wrap').classList.toggle('hidden', b.book_format === 'DIGITAL');
        document.getElementById('b_copies_label').textContent = 'Total Eksemplar Fisik';
        document.getElementById('b_copies').value = Number(b.total_copies || (b.copies ? b.copies.length : 0));
        document.getElementById('book-form-title').textContent = `Edit Buku: ${b.title}`;
        document.getElementById('btn-save-book').textContent = 'Simpan Perubahan';
        openBookModal();
      });
    });

    el.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus buku ini dari katalog?')) return;
        const r = await window.SiperpusAPI.request('books.archive', { book_id: btn.getAttribute('data-delete') });
        if (r.success) {
          window.SiperpusUI.showToast('Buku dihapus dari katalog.');
          loadAll();
        } else {
          window.SiperpusUI.showToast(r.error?.message || 'Gagal menghapus buku.', 'error');
        }
      });
    });

    el.querySelectorAll('[data-copies]').forEach((btn) => {
      btn.addEventListener('click', () => openCopyModal(btn.getAttribute('data-copies')));
    });
  }

  searchInput.addEventListener('input', renderBooksTable);

  document.getElementById('book-crud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('edit_book_id').value;
    const payload = {
      book_id: editId || undefined,
      title: document.getElementById('b_title').value,
      author: document.getElementById('b_author').value,
      isbn: document.getElementById('b_isbn').value,
      publisher: document.getElementById('b_publisher').value,
      publication_year: document.getElementById('b_year').value,
      price: document.getElementById('b_price').value,
      book_format: document.getElementById('b_format').value,
      category_id: document.getElementById('b_category').value,
      rack_code: document.getElementById('b_rack').value,
      recommended_level: document.getElementById('b_level').value,
      description: document.getElementById('b_desc').value,
      initial_copies: document.getElementById('b_copies').value,
      target_copies: editId ? document.getElementById('b_copies').value : undefined,
      cover_data_url: pendingCoverDataUrl,
      pdf_data_url: pendingPdfDataUrl,
      pdf_file_name: pendingPdfName
    };

    const saveBtn = document.getElementById('btn-save-book');
    window.SiperpusUI.setButtonLoading(saveBtn, true, 'Menyimpan...');
    const res = await window.SiperpusAPI.request(editId ? 'books.update' : 'books.create', payload);
    window.SiperpusUI.setButtonLoading(saveBtn, false);
    if (res.success) {
      window.SiperpusUI.showToast(editId ? 'Data buku diperbarui.' : 'Buku baru berhasil ditambahkan!');
      closeBookModal();
      loadAll();
    } else {
      window.SiperpusUI.showToast(res.error.message, 'error');
    }
  });

  // Modal Eksemplar
  function openCopyModal(bookId) {
    const b = allBooks.find((x) => x.book_id === bookId);
    if (!b) return;
    document.getElementById('copy_book_id').value = b.book_id;
    document.getElementById('copy-modal-title').textContent = `Eksemplar: ${b.title}`;
    renderCopyList(b);
    copyModal.classList.remove('hidden');
  }

  function renderCopyList(book) {
    const listEl = document.getElementById('copy-modal-list');
    listEl.innerHTML = (book.copies || []).length
      ? book.copies
          .map(
            (c) => `
            <div class="py-2.5 flex items-center justify-between gap-2">
              <div>
                <div class="font-mono text-xs font-semibold text-white">${c.inventory_code}</div>
                <div class="text-xs text-slate-400">${c.availability_status} • ${c.condition_status}</div>
              </div>
              <button data-del-copy="${c.copy_id}" class="text-xs text-red-400 font-semibold hover:underline">Hapus</button>
            </div>`
          )
          .join('')
      : '<p class="py-3 text-xs text-slate-400">Belum ada eksemplar fisik untuk buku ini.</p>';

    listEl.querySelectorAll('[data-del-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.SiperpusAPI.request('copies.delete', {
          book_id: book.book_id,
          copy_id: btn.getAttribute('data-del-copy')
        });
        await loadAll();
        openCopyModal(book.book_id);
      });
    });
  }

  document.getElementById('close-copy-modal').addEventListener('click', () => copyModal.classList.add('hidden'));

  document.getElementById('add-copy-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const bookId = document.getElementById('copy_book_id').value;
    const code = document.getElementById('new_copy_code').value;
    const r = await window.SiperpusAPI.request('copies.add', { book_id: bookId, inventory_code: code });
    if (r.success) {
      document.getElementById('new_copy_code').value = '';
      window.SiperpusUI.showToast('Eksemplar baru ditambahkan.');
      await loadAll();
      openCopyModal(bookId);
    } else {
      window.SiperpusUI.showToast(r.error.message, 'error');
    }
  });

  document.getElementById('category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editCatId = document.getElementById('edit_cat_id').value;
    const btn = e.target.querySelector('button[type="submit"]');
    window.SiperpusUI.setButtonLoading(btn, true, 'Menyimpan...');
    const r = await window.SiperpusAPI.request(editCatId ? 'categories.update' : 'categories.create', {
      category_id: editCatId || undefined,
      category_name: document.getElementById('new_cat_name').value
    });
    window.SiperpusUI.setButtonLoading(btn, false);
    if (r.success) {
      e.target.reset();
      document.getElementById('edit_cat_id').value = '';
      catModal.classList.add('hidden');
      window.SiperpusUI.showToast(editCatId ? 'Kategori diperbarui.' : 'Kategori ditambahkan.');
      loadAll();
    } else {
      window.SiperpusUI.showToast(r.error?.message || 'Gagal menyimpan kategori.', 'error');
    }
  });

  document.getElementById('rack-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const editRackId = document.getElementById('edit_rack_id').value;
    const btn = e.target.querySelector('button[type="submit"]');
    window.SiperpusUI.setButtonLoading(btn, true, 'Menyimpan...');
    const r = await window.SiperpusAPI.request(editRackId ? 'racks.update' : 'racks.create', {
      rack_id: editRackId || undefined,
      rack_code: document.getElementById('new_rack_code').value,
      rack_name: document.getElementById('new_rack_name').value
    });
    window.SiperpusUI.setButtonLoading(btn, false);
    if (r.success) {
      e.target.reset();
      document.getElementById('edit_rack_id').value = '';
      rackModal.classList.add('hidden');
      window.SiperpusUI.showToast(editRackId ? 'Rak diperbarui.' : 'Rak ditambahkan.');
      loadAll();
    } else {
      window.SiperpusUI.showToast(r.error?.message || 'Gagal menyimpan rak.', 'error');
    }
  });

  loadAll();
  window.SiperpusUI.onLiveUpdate(loadAll);
})();
