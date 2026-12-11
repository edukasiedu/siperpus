(async function () {
  const session = window.SiperpusAuth.getSession();
  if (session) {
    window.SiperpusUI.renderAppShell({ activeKey: 'catalog', pageTitle: 'Detail Buku' });
  } else {
    document.getElementById('app-sidebar').classList.add('hidden');
    document.getElementById('app-header').innerHTML = `
      <div class="h-16 glass-header border-b border-white/10 px-4 lg:px-8 flex items-center justify-between shrink-0">
        <a href="../index.html" class="font-heading font-bold text-lg text-cyan-300">SIPERPUS</a>
        <a href="../login.html" class="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">Masuk</a>
      </div>`;
  }

  function resolveBookId() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#ref=')) {
      const tok = decodeURIComponent(hash.slice(5));
      const decoded = window.SiperpusAuth?.decodeToken ? window.SiperpusAuth.decodeToken(tok) : tok;
      if (decoded) return decoded;
    }
    return new URLSearchParams(window.location.search).get('id') || '';
  }
  const bookId = resolveBookId();
  if (!bookId) {
    document.getElementById('book-detail-container').innerHTML = '<p class="text-sm text-red-300">Tautan buku tidak valid atau telah kedaluwarsa.</p>';
    return;
  }
  const res = await window.SiperpusAPI.request('catalog.detail', { book_id: bookId });
  if (!res.success) {
    document.getElementById('book-detail-container').innerHTML = `<p class="text-sm text-[#DC4C4C]">${res.error.message}</p>`;
    return;
  }

  const { book, reviews, inWishlist, reservationsCount, myReservation } = res.data;
  const isAvail = book.available_copies > 0 || book.book_format === 'DIGITAL';
  const hasDigital = book.book_format === 'DIGITAL' || book.book_format === 'FISIK_DAN_DIGITAL';

  document.getElementById('book-detail-container').innerHTML = `
    <div class="grid md:grid-cols-12 gap-6">
      <div class="md:col-span-4 rounded-2xl overflow-hidden">
        ${window.SiperpusUI.renderBookCover(book, 'min-h-[280px] h-full')}
      </div>
      <div class="md:col-span-8 flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${isAvail ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}">
              ${book.book_format === 'DIGITAL' ? 'Koleksi Digital (PDF)' : isAvail ? `${book.available_copies} Eksemplar Tersedia` : 'Sedang Kosong'}
            </span>
            <span class="px-2.5 py-1 rounded-full text-xs font-medium bg-white/10 text-white">Rak: ${window.SiperpusUI.escapeHtml(book.rack_code)}</span>
            <span class="text-xs font-semibold text-amber-300">★ ${book.rating_avg} (${book.rating_count} ulasan)</span>
          </div>
          <h1 class="font-heading font-bold text-2xl text-white">${window.SiperpusUI.escapeHtml(book.title)}</h1>
          <p class="text-sm text-white leading-relaxed">${window.SiperpusUI.escapeHtml(book.description)}</p>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div><span class="text-slate-400 block">Penulis</span><strong>${window.SiperpusUI.escapeHtml(book.author)}</strong></div>
            <div><span class="text-slate-400 block">Penerbit &amp; Tahun</span><strong>${window.SiperpusUI.escapeHtml(book.publisher)} (${book.publication_year})</strong></div>
            <div><span class="text-slate-400 block">ISBN</span><strong>${window.SiperpusUI.escapeHtml(book.isbn || '-')}</strong></div>
          </div>
        </div>
        <div class="flex flex-wrap gap-3 pt-3 border-t border-white/10">
          ${
            isAvail
              ? `<button id="btn-request-loan" class="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold min-h-[44px]">
                  Ajukan Peminjaman
                </button>`
              : myReservation
              ? `<span class="px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs sm:text-sm font-semibold min-h-[44px] inline-flex items-center">
                  ${myReservation.status === 'READY_FOR_PICKUP' ? '✓ Giliran Anda Tersedia (Siap Diambil)' : `✓ Dalam Antrean Reservasi (${reservationsCount} menunggu)`}
                </span>`
              : `<button id="btn-reserve-book" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white text-sm font-semibold min-h-[44px]">
                  Masuk Antrean Reservasi ${reservationsCount ? `(${reservationsCount} antre)` : ''}
                </button>`
          }
          ${
            hasDigital
              ? `<button type="button" id="btn-read-pdf-detail" class="px-5 py-2.5 rounded-xl bg-[#173F67] hover:bg-[#0F2942] text-white text-sm font-semibold min-h-[44px] inline-flex items-center gap-2">
                  <i data-lucide="file-text" class="w-4 h-4"></i>
                  <span>Baca E-Book (PDF)</span>
                </button>`
              : ''
          }
          <button id="btn-toggle-wishlist" class="px-4 py-2.5 rounded-xl border border-white/10 hover:bg-white/10 text-sm font-medium min-h-[44px]">
            ${inWishlist ? '♥ Hapus dari Wishlist' : '♡ Tambah ke Wishlist'}
          </button>
        </div>
      </div>
    </div>
  `;
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById('pdf-reader-modal');
  const modalTitle = document.getElementById('pdf-modal-title');
  const modalBody = document.getElementById('pdf-modal-body');

  document.getElementById('btn-read-pdf-detail')?.addEventListener('click', () => {
    if (!session) {
      window.SiperpusUI.showToast('Silakan masuk terlebih dahulu untuk membaca E-Book PDF.', 'warning');
      return;
    }
    modalTitle.textContent = book.title + (book.pdf_file_name ? ` (${book.pdf_file_name})` : '');
    if (book.pdf_data_url) {
      modalBody.innerHTML = `<iframe src="${book.pdf_data_url}" class="w-full h-full rounded-xl border border-white/10" title="Pembaca PDF"></iframe>`;
    } else {
      modalBody.innerHTML = `<div class="h-full flex items-center justify-center text-center p-8 bg-white/5 rounded-xl text-xs text-slate-400">File PDF belum diunggah untuk buku ini. Unggah melalui menu Kelola Buku &amp; Rak.</div>`;
    }
    modal.classList.remove('hidden');
  });

  document.getElementById('close-pdf-modal')?.addEventListener('click', () => {
    modal.classList.add('hidden');
    modalBody.innerHTML = '';
  });

  document.getElementById('btn-request-loan')?.addEventListener('click', async () => {
    const r = await window.SiperpusAPI.request('loans.request', { book_id: book.book_id });
    if (r.success) window.SiperpusUI.showToast('Permintaan peminjaman terkirim ke antrean pustakawan!');
    else window.SiperpusUI.showToast(r.error.message, 'error');
  });

  document.getElementById('btn-reserve-book')?.addEventListener('click', async () => {
    const r = await window.SiperpusAPI.request('reservations.create', { book_id: book.book_id });
    if (r.success) {
      window.SiperpusUI.showToast('Berhasil masuk antrean reservasi! Anda akan diberi tahu saat buku kembali.');
      const btn = document.getElementById('btn-reserve-book'); if (btn) { btn.outerHTML = '<span class="px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs sm:text-sm font-semibold min-h-[44px] inline-flex items-center">✓ Dalam Antrean Reservasi</span>'; }
    } else {
      window.SiperpusUI.showToast(r.error.message, 'error');
    }
  });

  document.getElementById('btn-toggle-wishlist')?.addEventListener('click', async (e) => {
    const r = await window.SiperpusAPI.request('wishlist.toggle', { book_id: book.book_id });
    if (r.success) {
      e.target.textContent = r.data.added ? '♥ Hapus dari Wishlist' : '♡ Tambah ke Wishlist';
      window.SiperpusUI.showToast(r.data.added ? 'Ditambahkan ke Wishlist.' : 'Dihapus dari Wishlist.');
    } else {
      window.SiperpusUI.showToast(r.error.message, 'error');
    }
  });

  const copiesEl = document.getElementById('book-copies-list');
  copiesEl.innerHTML = (book.copies || []).length
    ? `<table class="w-full text-sm text-left">
        <thead><tr class="border-b border-white/10 text-xs text-slate-400"><th class="py-2">Kode Inventaris</th><th class="py-2">Kondisi</th><th class="py-2">Status</th></tr></thead>
        <tbody class="divide-y divide-white/10">
          ${book.copies
            .map(
              (c) => `<tr>
                <td class="py-2.5 font-mono text-xs font-semibold">${c.inventory_code}</td>
                <td class="py-2.5 text-xs">${c.condition_status}</td>
                <td class="py-2.5 text-xs font-semibold ${c.availability_status === 'AVAILABLE' ? 'text-[#16845B]' : 'text-[#E6A23C]'}">${c.availability_status}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    : '<p class="text-sm text-slate-400">Judul ini tersedia dalam format Buku Digital (PDF).</p>';

  function renderReviews(list) {
    document.getElementById('book-reviews-list').innerHTML = list.length
      ? list
          .map(
            (rv) => `
            <div class="p-3.5 rounded-xl border border-white/10">
              <div class="flex items-center justify-between text-xs mb-1">
                <span class="font-semibold">${window.SiperpusUI.escapeHtml(rv.reviewer_display)}</span>
                <span class="text-amber-300">${'★'.repeat(rv.rating)}</span>
              </div>
              <p class="text-sm text-white">${window.SiperpusUI.escapeHtml(rv.review_text)}</p>
            </div>`
          )
          .join('')
      : '<p class="text-sm text-slate-400">Belum ada ulasan untuk buku ini.</p>';
  }
  renderReviews(reviews);

  document.getElementById('review-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await window.SiperpusAPI.request('reviews.add', {
      book_id: book.book_id,
      rating: document.getElementById('review-rating').value,
      review_text: document.getElementById('review-text').value
    });
    if (r.success) {
      reviews.unshift(r.data);
      renderReviews(reviews);
      e.target.reset();
      window.SiperpusUI.showToast('Ulasan berhasil disimpan.');
    } else {
      window.SiperpusUI.showToast(r.error.message, 'error');
    }
  });
})();
