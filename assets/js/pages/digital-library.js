(async function () {
  const session = window.SiperpusGuards.requireAuth();
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'digital', pageTitle: 'Perpustakaan Digital (PDF)' });

  const res = await window.SiperpusAPI.request('catalog.list', { page: 1, pageSize: 100 });
  if (!res.success) return;

  const digitalBooks = res.data.items.filter(
    (b) => b.book_format === 'DIGITAL' || b.book_format === 'FISIK_DAN_DIGITAL'
  );

  const modal = document.getElementById('pdf-reader-modal');
  const modalTitle = document.getElementById('pdf-modal-title');
  const modalBody = document.getElementById('pdf-modal-body');

  function openPdfReader(book) {
    modalTitle.textContent = book.title + (book.pdf_file_name ? ` (${book.pdf_file_name})` : '');
    if (book.pdf_data_url) {
      modalBody.innerHTML = `<iframe src="${book.pdf_data_url}" class="w-full h-full rounded-xl border border-white/10" title="Pembaca PDF ${window.SiperpusUI.escapeHtml(book.title)}"></iframe>`;
    } else {
      modalBody.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center p-8 bg-[#F4F6FA] rounded-xl border border-white/10">
          <div class="w-14 h-14 rounded-2xl bg-blue-100 text-[#2563EB] flex items-center justify-center mb-3">
            <i data-lucide="file-text" class="w-7 h-7"></i>
          </div>
          <h4 class="font-heading font-bold text-base text-white">Pratinjau Contoh Buku Digital</h4>
          <p class="text-xs text-slate-400 max-w-md mt-2 leading-relaxed">
            Buku bawaan ini belum memiliki file PDF terlampir. Anda dapat mengunggah file PDF asli melalui menu <strong>Kelola Buku &amp; Rak</strong> lalu membacanya langsung di sini.
          </p>
        </div>`;
      if (window.lucide) window.lucide.createIcons();
    }
    modal.classList.remove('hidden');
  }

  document.getElementById('close-pdf-modal')?.addEventListener('click', () => {
    modal.classList.add('hidden');
    modalBody.innerHTML = '';
  });

  document.getElementById('digital-grid').innerHTML = digitalBooks
    .map(
      (b) => `
      <div class="book-card glass-card rounded-2xl overflow-hidden flex flex-col">
        ${window.SiperpusUI.renderBookCover(b, 'h-40')}
        <div class="p-5 flex-1 flex flex-col justify-between gap-4">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#2563EB]">${window.SiperpusUI.escapeHtml(b.recommended_level)}</span>
              ${b.pdf_data_url ? '<span class="text-[11px] font-semibold text-[#16845B]">● PDF Siap</span>' : '<span class="text-[11px] text-slate-400">Belum ada PDF</span>'}
            </div>
            <h3 class="font-heading font-bold text-base text-white">${window.SiperpusUI.escapeHtml(b.title)}</h3>
            <p class="text-xs text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(b.author)}</p>
          </div>
          <div class="flex items-center justify-between pt-3 border-t border-white/10">
            <a href="../catalog/detail.html?id=${encodeURIComponent(b.book_id)}" class="text-xs font-semibold text-cyan-300 hover:underline">Detail</a>
            <button data-read-pdf="${b.book_id}" class="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold">Baca PDF</button>
          </div>
        </div>
      </div>`
    )
    .join('');

  document.querySelectorAll('[data-read-pdf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const book = digitalBooks.find((x) => x.book_id === btn.getAttribute('data-read-pdf'));
      if (book) openPdfReader(book);
    });
  });

  const readParam = new URLSearchParams(window.location.search).get('read');
  if (readParam) {
    const target = digitalBooks.find((x) => x.book_id === readParam);
    if (target) openPdfReader(target);
  }
})();
