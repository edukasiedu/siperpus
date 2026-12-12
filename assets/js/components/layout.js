/**
 * Komponen UI Bersama: Midnight Navy Glassmorphism Sidebar & Header Tetap.
 */
window.SiperpusUI = (function () {
  function getMenuByRole(role, prefix) {
    const R = window.SIPERPUS_CONFIG.ROLES;
    const isAdmin = role === R.SUPER_ADMIN || role === R.ADMIN_SEKOLAH;
    const isLibrarian = role === R.PUSTAKAWAN;

    const dashUrl = window.SiperpusAuth.getDashboardPath(role);
    const items = [
      { label: 'Dashboard', icon: 'layout-dashboard', href: dashUrl, key: 'dashboard', section: 'UTAMA' },
      { label: 'Katalog Buku & PDF', icon: 'book-open', href: `${prefix}catalog/index.html`, key: 'catalog', section: 'UTAMA' }
    ];

    if (!isAdmin && !isLibrarian) {
      // Menu khusus Anggota (Siswa & Guru/Karyawan)
      items.push({ label: 'Reading Challenge', icon: 'trophy', href: `${prefix}challenges/index.html`, key: 'challenges', section: 'UTAMA' });
    }

    if (isLibrarian) {
      // Menu operasional harian Pustakawan
      items.push(
        { label: 'Kelola Buku & Rak', icon: 'folders', href: `${prefix}catalog/manage.html`, key: 'book-manage', section: 'MODUL PUSTAKAWAN' },
        { label: 'Cetak Label & QR', icon: 'tags', href: `${prefix}catalog/labels.html`, key: 'labels', section: 'MODUL PUSTAKAWAN' },
        { label: 'Permintaan & Antrean', icon: 'book-up', href: `${prefix}transactions/requests.html`, key: 'requests', section: 'MODUL PUSTAKAWAN' },
        { label: 'Peminjaman Aktif', icon: 'clock', href: `${prefix}transactions/active-loans.html`, key: 'active-loans', section: 'MODUL PUSTAKAWAN' },
        { label: 'Pengembalian', icon: 'book-down', href: `${prefix}transactions/returns.html`, key: 'returns', section: 'MODUL PUSTAKAWAN' },
        { label: 'Kas & Denda', icon: 'wallet', href: `${prefix}transactions/fines.html`, key: 'fines', section: 'MODUL PUSTAKAWAN' },
        { label: 'Pemindai QR/Barcode', icon: 'scan-line', href: `${prefix}transactions/scanner.html`, key: 'scanner', section: 'MODUL PUSTAKAWAN' },
        { label: 'Anggota & Bebas Pustaka', icon: 'users', href: `${prefix}members/index.html`, key: 'members', section: 'MODUL PUSTAKAWAN' },
        { label: 'Laporan & Ekspor', icon: 'chart-no-axes-combined', href: `${prefix}reports/index.html`, key: 'reports', section: 'MODUL PUSTAKAWAN' }
      );
    }

    if (isAdmin) {
      // Menu tata kelola & pengawasan Admin Sekolah / Super Admin
      items.push(
        { label: 'Kelola Buku & Rak', icon: 'folders', href: `${prefix}catalog/manage.html`, key: 'book-manage', section: 'MODUL ADMIN' },
        { label: 'Anggota & Bebas Pustaka', icon: 'users', href: `${prefix}members/index.html`, key: 'members', section: 'MODUL ADMIN' },
        { label: 'Kas & Denda', icon: 'wallet', href: `${prefix}transactions/fines.html`, key: 'fines', section: 'MODUL ADMIN' },
        { label: 'Laporan & Ekspor', icon: 'chart-no-axes-combined', href: `${prefix}reports/index.html`, key: 'reports', section: 'MODUL ADMIN' },
        { label: 'Pengumuman & Aturan', icon: 'settings', href: `${prefix}settings/index.html`, key: 'settings', section: 'MODUL ADMIN' }
      );
    }

    return items;
  }

  function renderAppShell({ activeKey, pageTitle }) {
    const session = window.SiperpusAuth.getSession();
    const prefix = window.SIPERPUS_BASE_PATH || '';
    if (!session) return;

    if (window.SiperpusAuth?.maskPageUrl) window.SiperpusAuth.maskPageUrl(activeKey);
    const user = session.user;
    const menu = getMenuByRole(user.role, prefix);
    const roleLabelMap = {
      SUPER_ADMIN: 'Super Admin',
      ADMIN_SEKOLAH: 'Admin Sekolah',
      PUSTAKAWAN: 'Pustakawan',
      SISWA: 'Siswa',
      GURU: 'Guru / Karyawan'
    };

    let lastSection = '';
    const navHtml = menu
      .map((m) => {
        const isActive = m.key === activeKey;
        let sectionHeader = '';
        if (m.section !== lastSection && m.section !== 'UTAMA') {
          lastSection = m.section;
          sectionHeader = `<div class="pt-4 pb-1.5 px-3 text-[10px] font-bold tracking-wider uppercase text-slate-400/80">${m.section}</div>`;
        }
        return `${sectionHeader}
          <a href="${m.href}"
             class="group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all min-h-[42px] ${
               isActive
                 ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-600/30'
                 : 'text-slate-300 hover:bg-white/10 hover:text-white'
             }">
            <span class="flex items-center gap-3 min-w-0">
              <i data-lucide="${m.icon}" class="w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}"></i>
              <span class="truncate">${m.label}</span>
            </span>
            ${!isActive ? '<i data-lucide="chevron-right" class="w-3.5 h-3.5 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"></i>' : ''}
          </a>`;
      })
      .join('');

    const sidebarEl = document.getElementById('app-sidebar');
    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <div class="flex flex-col h-full glass-sidebar text-white">
          <div class="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
            <a href="${prefix}index.html" class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 via-cyan-400 to-emerald-400 p-[2px] shadow-lg shadow-blue-500/20">
                <div class="w-full h-full rounded-full bg-[#081331] flex items-center justify-center">
                  <i data-lucide="library" class="w-5 h-5 text-cyan-300"></i>
                </div>
              </div>
              <div>
                <div class="font-heading font-bold text-base leading-tight tracking-wide">SIPERPUS</div>
                <div class="text-[11px] text-slate-400">Perpustakaan Sekolah</div>
              </div>
            </a>
            <button id="close-mobile-sidebar" class="lg:hidden p-2 rounded-lg hover:bg-white/10" aria-label="Tutup menu">
              <i data-lucide="x" class="w-5 h-5"></i>
            </button>
          </div>
          <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
            ${navHtml}
          </nav>
          <div class="p-4 border-t border-white/10 shrink-0 space-y-3">
            <div class="text-center py-1">
              <div class="text-[11px] font-semibold tracking-wider text-cyan-300/90 uppercase">SIPERPUS v3.0</div>
              <div class="text-[10px] text-slate-400">Literasi • Edukasi • Digital</div>
            </div>
            <button id="btn-logout"
              class="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-red-500/25 border border-white/10 text-slate-200 transition-colors min-h-[40px]">
              <i data-lucide="log-out" class="w-4 h-4"></i>
              <span>Keluar Sesi</span>
            </button>
          </div>
        </div>
      `;
    }

    const headerEl = document.getElementById('app-header');
    if (headerEl) {
      headerEl.innerHTML = `
        <div class="h-16 glass-topbar px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <button id="open-mobile-sidebar" class="lg:hidden p-2 rounded-xl border border-white/15 text-white hover:bg-white/10 min-w-[44px] min-h-[44px] flex items-center justify-center" aria-label="Buka menu">
              <i data-lucide="menu" class="w-5 h-5"></i>
            </button>
            <h1 class="font-heading font-bold text-lg sm:text-xl text-white truncate">${escapeHtml(pageTitle)}</h1>
          </div>

          <div class="hidden xl:block text-center">
            <div class="text-xs italic text-blue-200/80">Membuka Cakrawala Ilmu, Membangun Generasi Pembelajar</div>
          </div>

          <div class="flex items-center gap-3">
            <div class="flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-full bg-white/10 border border-white/15">
              <div class="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                ${escapeHtml(user.display_name.charAt(0).toUpperCase())}
              </div>
              <div class="hidden sm:block text-left pr-1">
                <div class="text-xs font-semibold text-white leading-tight">${escapeHtml(user.display_name)}</div>
                <div class="text-[10px] text-blue-200/80 leading-tight">${roleLabelMap[user.role] || user.role}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    document.getElementById('btn-logout')?.addEventListener('click', () => window.SiperpusAuth.logout());
    const backdrop = document.getElementById('mobile-backdrop');
    document.getElementById('open-mobile-sidebar')?.addEventListener('click', () => {
      sidebarEl?.classList.remove('-translate-x-full');
      backdrop?.classList.remove('hidden');
    });
    const closeDrawer = () => {
      sidebarEl?.classList.add('-translate-x-full');
      backdrop?.classList.add('hidden');
    };
    document.getElementById('close-mobile-sidebar')?.addEventListener('click', closeDrawer);
    backdrop?.addEventListener('click', closeDrawer);

    if (window.lucide) window.lucide.createIcons();
  }

  function renderBookCover(book, heightClass = 'h-48') {
    if (book.cover_data_url) {
      return `
        <div class="${heightClass} relative overflow-hidden bg-slate-900 book-cover-spine">
          <img src="${book.cover_data_url}" alt="Sampul ${escapeHtml(book.title)}" class="w-full h-full object-cover" loading="lazy" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25"></div>
          <span class="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur text-white text-[11px] font-medium border border-white/15">
            ${escapeHtml(book.category_name)}
          </span>
          ${book.book_format !== 'FISIK' ? '<span class="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-bold">PDF</span>' : ''}
        </div>`;
    }
    return `
      <div class="${heightClass} p-4 flex flex-col justify-between text-white relative overflow-hidden book-cover-spine"
           style="background: linear-gradient(145deg, ${book.cover_color || '#173F67'}, #07112B)">
        <div class="flex items-center justify-between gap-2">
          <span class="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur text-[11px] font-medium border border-white/15 truncate">
            ${escapeHtml(book.category_name)}
          </span>
          ${book.book_format !== 'FISIK' ? '<span class="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[10px] font-semibold">PDF</span>' : ''}
        </div>
        <div>
          <div class="font-heading font-bold text-base leading-snug line-clamp-2 drop-shadow-sm">${escapeHtml(book.title)}</div>
          <div class="text-[11px] text-white/75 mt-1 truncate">${escapeHtml(book.author)}</div>
        </div>
      </div>`;
  }

  function renderQrCode(el, text, size = 96) {
    if (!el) return;
    if (window.QRCode) {
      el.innerHTML = '';
      new window.QRCode(el, {
        text: String(text || 'SIPERPUS'),
        width: size,
        height: size,
        colorDark: '#060E24',
        colorLight: '#FFFFFF',
        correctLevel: window.QRCode.CorrectLevel.M
      });
      return;
    }
    // Fallback deterministik pola matriks QR SVG bila offline
    const seedStr = String(text || 'SIPERPUS');
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const n = 21;
    let rects = '';
    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        let on = false;
        if (isFinder(r, c)) {
          const lr = r >= n - 7 ? r - (n - 7) : r;
          const lc = c >= n - 7 ? c - (n - 7) : c;
          on = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
        } else {
          h ^= (r * 31 + c * 17);
          h = Math.imul(h, 16777619);
          on = ((h >>> 0) % 2) === 0;
        }
        if (on) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#060E24"/>`;
      }
    }
    el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" class="bg-white p-1 rounded">${rects}</svg>`;
  }

  function renderKopSuratHtml(school, unitLabel = 'PERPUSTAKAAN SEKOLAH') {
    const s = school || {
      name: 'SMA Negeri 1 Nusantara',
      npsn: '20532145',
      address: 'Jl. Pendidikan No. 45, Kota Nusantara'
    };
    return `
      <div style="display:flex;align-items:center;gap:16px;border-bottom:3px double #0f172a;padding-bottom:12px;margin-bottom:18px;">
        <div style="width:58px;height:58px;border-radius:12px;background:#0f2942;color:#ffffff;display:flex;align-items:center;justify-content:center;flex-shrink:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>
            <path d="M8 7h6"/><path d="M8 11h8"/>
          </svg>
        </div>
        <div style="flex:1;text-align:center;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#334155;">Sistem Informasi Perpustakaan Sekolah (SIPERPUS)</div>
          <div style="font-size:18px;font-weight:800;text-transform:uppercase;color:#0f172a;line-height:1.2;margin-top:2px;">${escapeHtml(s.name)}</div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#1e3a8a;margin-top:2px;">${escapeHtml(unitLabel)}</div>
          <div style="font-size:10.5px;color:#475569;margin-top:2px;">${escapeHtml(s.address)} • NPSN: ${escapeHtml(s.npsn || '-')}</div>
        </div>
        <div style="width:58px;flex-shrink:0;"></div>
      </div>`;
  }

  const liveCallbacks = [];
  let livePollingStarted = false;

  function triggerLiveCallbacks(isSilentPoll = false) {
    if (isSilentPoll) window.__SIPERPUS_SILENT_POLL = true;
    try {
      liveCallbacks.forEach((fn) => {
        try { fn(); } catch (e) { /* abaikan */ }
      });
    } finally {
      if (isSilentPoll) window.__SIPERPUS_SILENT_POLL = false;
    }
  }

  function onLiveUpdate(fn) {
    if (typeof fn !== 'function') return;
    liveCallbacks.push(fn);
    if (!livePollingStarted) {
      livePollingStarted = true;
      window.addEventListener('storage', (e) => {
        if (!e.key || e.key === window.SiperpusMockDB?.STORAGE_KEY) triggerLiveCallbacks(true);
      });
      window.addEventListener('siperpus:db-changed', triggerLiveCallbacks);
      setInterval(() => {
        if (document.visibilityState === 'visible') triggerLiveCallbacks(true);
      }, 5000);
    }
  }

  function setButtonLoading(btn, isLoading, loadingText = 'Memproses...') {
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('opacity-75', 'cursor-wait');
      btn.innerHTML = `<span class="inline-flex items-center justify-center gap-2"><span class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span><span>${escapeHtml(loadingText)}</span></span>`;
    } else {
      btn.disabled = false;
      btn.classList.remove('opacity-75', 'cursor-wait');
      if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
    }
  }

  function formatRupiah(amount) {
    return 'Rp ' + Number(amount || 0).toLocaleString('id-ID');
  }

  function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm';
      document.body.appendChild(container);
    }
    const colors = {
      success: 'bg-emerald-600 text-white border border-emerald-400/40',
      error: 'bg-red-600 text-white border border-red-400/40',
      warning: 'bg-amber-600 text-white border border-amber-400/40',
      info: 'bg-blue-600 text-white border border-blue-400/40'
    };
    const toast = document.createElement('div');
    toast.className = `${colors[type] || colors.info} px-4 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2.5 animate-fade-in`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateID(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }


  function loadExternalScript(src, globalCheck) {
    if (globalCheck()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', reject);
        if (globalCheck()) resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Gagal memuat ' + src));
      document.head.appendChild(s);
    });
  }

  async function renderPdfInto(modalBody, book) {
    if (!modalBody) return;
    let pdfSrc = book?.pdf_data_url || '';
    if (pdfSrc.startsWith('drive:')) {
      modalBody.innerHTML = '<div class="flex items-center justify-center h-full text-sm text-cyan-200">Mengambil file PDF dari Google Drive...</div>';
      const detailRes = await window.SiperpusAPI.request('catalog.detail', { book_id: book.book_id }, { loadingText: 'Memuat file PDF dari Google Drive...' });
      if (detailRes.success && detailRes.data?.book?.pdf_data_url) {
        pdfSrc = detailRes.data.book.pdf_data_url;
        book.pdf_data_url = pdfSrc;
      }
    }

    if (!pdfSrc || pdfSrc.startsWith('drive:')) {
      modalBody.innerHTML = `
        <div class="p-8 rounded-2xl bg-white/5 border border-white/10 text-center space-y-3 my-auto">
          <p class="text-base font-heading font-bold text-white">File PDF E-Book Belum Tersedia</p>
          <p class="text-sm text-slate-400 max-w-md mx-auto">File PDF gagal dimuat atau belum diunggah oleh Pustakawan pada menu <strong>Kelola Buku &amp; Rak</strong>.</p>
        </div>`;
      return;
    }

    modalBody.innerHTML = '<div class="flex flex-col items-center justify-center h-full gap-3 text-sm text-cyan-200"><span class="w-8 h-8 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin"></span><span>Menyiapkan tampilan Flipbook...</span></div>';

    try {
      await loadExternalScript(
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        () => Boolean(window.pdfjsLib)
      );
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

      await loadExternalScript(
        'https://cdn.jsdelivr.net/npm/page-flip@2.0.7/dist/js/page-flip.browser.min.js',
        () => Boolean(window.St && window.St.PageFlip)
      ).catch(() => {});

      let pdfData;
      if (pdfSrc.startsWith('data:')) {
        const b64 = pdfSrc.split('base64,')[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        pdfData = { data: bytes };
      } else {
        pdfData = { url: pdfSrc };
      }

      const pdfDoc = await window.pdfjsLib.getDocument(pdfData).promise;
      const totalPages = pdfDoc.numPages;
      const firstPage = await pdfDoc.getPage(1);
      const baseVp = firstPage.getViewport({ scale: 1 });
      const ratio = baseVp.height / baseVp.width;

      const isMobile = window.innerWidth < 768;
      const stageW = isMobile ? Math.min(380, window.innerWidth - 48) : 440;
      const stageH = Math.round(stageW * ratio);

      modalBody.innerHTML = `
        <div class="flex flex-col h-full w-full select-none">
          <div id="sp-flip-viewport" class="flex-1 overflow-auto flex items-center justify-center p-2 sm:p-4 bg-[#040917]/80 rounded-xl border border-white/10">
            <div id="sp-flip-stage" class="transition-transform duration-200 origin-center">
              <div id="sp-flipbook" class="mx-auto shadow-2xl"></div>
            </div>
          </div>
          <div class="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
            <div class="flex items-center gap-2">
              <button type="button" id="sp-flip-prev" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold min-h-[38px]">‹ Sebelumnya</button>
              <span id="sp-flip-info" class="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 font-mono text-cyan-300">Halaman 1 / ${totalPages}</span>
              <button type="button" id="sp-flip-next" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold min-h-[38px]">Berikutnya ›</button>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" id="sp-flip-zout" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-bold min-h-[38px]" title="Perkecil">−</button>
              <span id="sp-flip-zoom-label" class="px-2 text-[11px] text-slate-300 font-mono">100%</span>
              <button type="button" id="sp-flip-zin" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-bold min-h-[38px]" title="Perbesar">+</button>
            </div>
          </div>
        </div>`;

      const bookEl = document.getElementById('sp-flipbook');
      const stageEl = document.getElementById('sp-flip-stage');
      const infoEl = document.getElementById('sp-flip-info');
      const renderedSet = new Set();

      for (let i = 1; i <= totalPages; i++) {
        const pageDiv = document.createElement('div');
        pageDiv.className = 'bg-white flex items-center justify-center overflow-hidden shadow-inner';
        pageDiv.dataset.pageNum = String(i);
        pageDiv.innerHTML = `<canvas class="w-full h-full block"></canvas>`;
        bookEl.appendChild(pageDiv);
      }

      async function renderPageNum(num) {
        if (num < 1 || num > totalPages || renderedSet.has(num)) return;
        renderedSet.add(num);
        try {
          const page = await pdfDoc.getPage(num);
          const canvas = bookEl.querySelector(`[data-page-num="${num}"] canvas`);
          if (!canvas) return;
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const vp = page.getViewport({ scale: (stageW / page.getViewport({ scale: 1 }).width) * dpr });
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
        } catch {
          renderedSet.delete(num);
        }
      }

      async function renderAround(idx) {
        const p = idx + 1;
        await Promise.all([renderPageNum(p - 1), renderPageNum(p), renderPageNum(p + 1), renderPageNum(p + 2), renderPageNum(p + 3)]);
      }

      let zoom = 1;
      function applyZoom() {
        stageEl.style.transform = `scale(${zoom})`;
        document.getElementById('sp-flip-zoom-label').textContent = `${Math.round(zoom * 100)}%`;
      }
      document.getElementById('sp-flip-zin').addEventListener('click', () => { zoom = Math.min(2, zoom + 0.2); applyZoom(); });
      document.getElementById('sp-flip-zout').addEventListener('click', () => { zoom = Math.max(0.6, zoom - 0.2); applyZoom(); });

      if (window.St && window.St.PageFlip) {
        const pageFlip = new window.St.PageFlip(bookEl, {
          width: stageW,
          height: stageH,
          size: 'stretch',
          minWidth: 240,
          maxWidth: 620,
          minHeight: 300,
          maxHeight: 880,
          showCover: true,
          usePortrait: true,
          mobileScrollSupport: false,
          maxShadowOpacity: 0.45,
          flippingTime: 650
        });
        pageFlip.loadFromHTML(bookEl.querySelectorAll('[data-page-num]'));
        await renderAround(0);

        pageFlip.on('flip', (e) => {
          const cur = Number(e.data || 0);
          infoEl.textContent = `Halaman ${cur + 1} / ${totalPages}`;
          renderAround(cur);
        });

        document.getElementById('sp-flip-prev').addEventListener('click', () => pageFlip.flipPrev());
        document.getElementById('sp-flip-next').addEventListener('click', () => pageFlip.flipNext());
      } else {
        // Fallback sederhana jika CDN PageFlip terblokir: navigasi halaman kanvas 1 per 1
        let curIdx = 0;
        const pages = Array.from(bookEl.querySelectorAll('[data-page-num]'));
        function showSingle(idx) {
          pages.forEach((el, i) => el.classList.toggle('hidden', i !== idx));
          infoEl.textContent = `Halaman ${idx + 1} / ${totalPages}`;
          renderAround(idx);
        }
        showSingle(0);
        document.getElementById('sp-flip-prev').addEventListener('click', () => { if (curIdx > 0) showSingle(--curIdx); });
        document.getElementById('sp-flip-next').addEventListener('click', () => { if (curIdx < totalPages - 1) showSingle(++curIdx); });
      }
    } catch (err) {
      modalBody.innerHTML = `
        <div class="p-8 rounded-2xl bg-white/5 border border-white/10 text-center space-y-3 my-auto">
          <p class="text-base font-heading font-bold text-white">Gagal Memuat Flipbook PDF</p>
          <p class="text-sm text-slate-400 max-w-md mx-auto">${escapeHtml(err?.message || 'Periksa koneksi internet Anda lalu coba lagi.')}</p>
        </div>`;
    }
  }

  return { renderAppShell, renderBookCover, formatRupiah,
    renderQrCode,
    renderKopSuratHtml,
    onLiveUpdate,
    setButtonLoading, renderPdfInto, showToast, escapeHtml, formatDateID };
})();
