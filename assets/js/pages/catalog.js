(async function () {
  const session = window.SiperpusAuth.getSession();
  if (session) {
    window.SiperpusUI.renderAppShell({ activeKey: 'catalog', pageTitle: 'Katalog Buku & E-Book' });
  } else {
    document.getElementById('app-sidebar').classList.add('hidden');
    document.getElementById('app-header').innerHTML = `
      <div class="h-16 glass-header border-b border-white/10 px-4 lg:px-8 flex items-center justify-between shrink-0">
        <a href="../index.html" class="font-heading font-bold text-lg text-cyan-300">SIPERPUS — Katalog Publik</a>
        <a href="../login.html" class="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">Masuk</a>
      </div>`;
  }

  const params = new URLSearchParams(window.location.search);
  const qInput = document.getElementById('filter-q');
  const catSelect = document.getElementById('filter-cat');
  const formatSelect = document.getElementById('filter-format');
  const levelSelect = document.getElementById('filter-level');
  const availSelect = document.getElementById('filter-avail');

  if (params.get('q')) qInput.value = params.get('q');

  const modal = document.getElementById('pdf-reader-modal');
  const modalTitle = document.getElementById('pdf-modal-title');
  const modalBody = document.getElementById('pdf-modal-body');

  function openPdfReader(book) {
    modalTitle.textContent = book.title + (book.pdf_file_name ? ` (${book.pdf_file_name})` : '');
    if (book.pdf_data_url) {
      modalBody.innerHTML = `<iframe src="${book.pdf_data_url}" class="w-full h-full rounded-xl border border-white/10" title="Pembaca PDF ${window.SiperpusUI.escapeHtml(book.title)}"></iframe>`;
    } else {
      modalBody.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center p-8 bg-white/5 rounded-xl border border-white/10">
          <h4 class="font-heading font-bold text-base text-white">File PDF Belum Diunggah</h4>
          <p class="text-xs text-slate-400 max-w-md mt-2 leading-relaxed">
            Buku ini bertanda digital, namun file PDF-nya belum dilampirkan. Petugas dapat mengunggah file PDF melalui menu <strong>Kelola Buku &amp; Rak</strong>.
          </p>
        </div>`;
    }
    modal.classList.remove('hidden');
  }

  document.getElementById('close-pdf-modal')?.addEventListener('click', () => {
    modal.classList.add('hidden');
    modalBody.innerHTML = '';
  });

  let currentPage = 1;
  let lastItems = [];

  async function loadCatalog(page = 1) {
    currentPage = page;
    const res = await window.SiperpusAPI.request('catalog.list', {
      query: qInput.value,
      category_id: catSelect.value,
      format: formatSelect.value,
      level: levelSelect.value,
      availability: availSelect.value,
      page: currentPage,
      pageSize: 8
    });
    if (!res.success) return;

    if (catSelect.options.length === 1 && res.data.categories) {
      res.data.categories.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.category_id;
        opt.textContent = c.category_name;
        catSelect.appendChild(opt);
      });
    }

    const items = res.data.items;
    lastItems = items;
    document.getElementById('catalog-count').textContent = `Menampilkan ${items.length} dari ${res.meta.total} judul buku`;

    const grid = document.getElementById('catalog-grid');
    grid.innerHTML = items.length
      ? items
          .map((b) => {
            const isAvail = b.available_copies > 0 || b.book_format === 'DIGITAL';
            const hasDigital = b.book_format === 'DIGITAL' || b.book_format === 'FISIK_DAN_DIGITAL';
            return `
              <div class="book-card glass-card rounded-2xl overflow-hidden flex flex-col">
                <a href="detail.html?id=${encodeURIComponent(b.book_id)}" class="block">
                  ${window.SiperpusUI.renderBookCover(b, 'h-40')}
                </a>
                <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <a href="detail.html?id=${encodeURIComponent(b.book_id)}" class="font-heading font-bold text-sm text-white hover:text-[#2563EB] line-clamp-1 block">${window.SiperpusUI.escapeHtml(b.title)}</a>
                    <div class="text-xs text-slate-400 mt-0.5">${window.SiperpusUI.escapeHtml(b.author)}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">Rak: ${window.SiperpusUI.escapeHtml(b.rack_code)} • ${window.SiperpusUI.escapeHtml(b.recommended_level)}</div>
                  </div>
                  <div class="flex items-center justify-between pt-2.5 border-t border-white/10 gap-2">
                    <span class="text-xs font-semibold ${isAvail ? 'text-[#16845B]' : 'text-[#DC4C4C]'}">
                      ${b.book_format === 'DIGITAL' ? 'E-Book PDF' : isAvail ? `${b.available_copies}/${b.total_copies} Tersedia` : 'Habis Dipinjam'}
                    </span>
                    ${
                      hasDigital
                        ? `<button type="button" data-read-pdf="${b.book_id}" class="px-2.5 py-1 rounded-lg bg-[#173F67] hover:bg-[#0F2942] text-white text-[11px] font-semibold">Baca PDF</button>`
                        : `<span class="text-xs font-semibold text-amber-600">★ ${b.rating_avg}</span>`
                    }
                  </div>
                </div>
              </div>`;
          })
          .join('')
      : '<div class="col-span-full glass-card rounded-2xl p-8 text-center text-sm text-slate-400">Tidak ada buku yang cocok dengan filter pencarian.</div>';

    grid.querySelectorAll('[data-read-pdf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!session) {
          window.SiperpusUI.showToast('Silakan masuk terlebih dahulu untuk membaca E-Book PDF.', 'warning');
          return;
        }
        const book = lastItems.find((x) => x.book_id === btn.getAttribute('data-read-pdf'));
        if (book) openPdfReader(book);
      });
    });

    const totalPages = Math.max(1, Math.ceil(res.meta.total / res.meta.pageSize));
    const pag = document.getElementById('catalog-pagination');
    pag.innerHTML = Array.from({ length: totalPages }, (_, i) => i + 1)
      .map(
        (p) => `
        <button data-page="${p}" class="px-3.5 py-2 rounded-xl text-xs font-semibold min-w-[40px] ${
          p === currentPage ? 'bg-[#173F67] text-white' : 'bg-white border border-white/10 text-white'
        }">${p}</button>`
      )
      .join('');
    pag.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => loadCatalog(Number(btn.getAttribute('data-page'))));
    });
  }

  [qInput, catSelect, formatSelect, levelSelect, availSelect].forEach((el) => {
    el.addEventListener('input', () => loadCatalog(1));
    el.addEventListener('change', () => loadCatalog(1));
  });

  loadCatalog(1);
})();
