(async function () {
  if (window.lucide) window.lucide.createIcons();

  const session = window.SiperpusAuth.getSession();
  const authActions = document.getElementById('public-auth-actions');
  if (session && session.user && authActions) {
    const dashUrl = window.SiperpusAuth.getDashboardPath(session.user.role);
    authActions.innerHTML = `
      <a href="${dashUrl}" class="px-4 py-2 rounded-xl text-sm font-semibold bg-[#2563EB] hover:bg-blue-700 text-white shadow-sm min-h-[44px] flex items-center gap-2">
        <i data-lucide="layout-dashboard" class="w-4 h-4"></i>
        <span>Buka Dashboard</span>
      </a>
    `;
    if (window.lucide) window.lucide.createIcons();
  }

  document.getElementById('home-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('home-search-input').value.trim();
    window.location.href = `catalog/index.html${q ? '?q=' + encodeURIComponent(q) : ''}`;
  });

  const res = await window.SiperpusAPI.request('dashboard.summary');
  if (res.success) {
    const d = res.data;
    document.getElementById('stat-titles').textContent = d.totalTitles;
    document.getElementById('stat-available').textContent = d.availableCopies;
    document.getElementById('stat-members').textContent = d.totalMembers;

    const grid = document.getElementById('home-popular-grid');
    if (grid) {
      grid.innerHTML = d.popularBooks
        .map((b) => {
          const avail = (b.copies || []).filter((c) => c.availability_status === 'AVAILABLE').length;
          const isAvail = avail > 0 || b.book_format === 'DIGITAL';
          return `
            <a href="catalog/detail.html?id=${encodeURIComponent(b.book_id)}"
               class="book-card glass-card rounded-2xl overflow-hidden flex flex-col">
              ${window.SiperpusUI.renderBookCover(b, 'h-44')}
              <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div class="font-heading font-bold text-sm text-white line-clamp-1">${window.SiperpusUI.escapeHtml(b.title)}</div>
                  <div class="text-xs text-slate-400 mt-0.5">Jenjang: ${window.SiperpusUI.escapeHtml(b.recommended_level)}</div>
                </div>
                <div class="flex items-center justify-between pt-2 border-t border-white/10">
                  <span class="inline-flex items-center gap-1.5 text-xs font-semibold ${isAvail ? 'text-[#16845B]' : 'text-[#DC4C4C]'}">
                    <span class="w-2 h-2 rounded-full ${isAvail ? 'bg-[#16845B]' : 'bg-[#DC4C4C]'}"></span>
                    ${b.book_format === 'DIGITAL' ? 'E-Book PDF' : isAvail ? `${avail} Tersedia` : 'Sedang Dipinjam'}
                  </span>
                  <span class="text-xs font-semibold text-amber-600">★ ${b.rating_avg}</span>
                </div>
              </div>
            </a>`;
        })
        .join('');
    }

    const annEl = document.getElementById('home-announcements');
    if (annEl) {
      annEl.innerHTML = d.announcements
        .map(
          (a) => `
          <div class="p-4 rounded-xl bg-white/5 border border-white/10">
            <div class="text-xs text-slate-400 mb-1">${window.SiperpusUI.formatDateID(a.publish_at)}</div>
            <h3 class="font-heading font-semibold text-sm text-white">${window.SiperpusUI.escapeHtml(a.title)}</h3>
            <p class="text-xs text-slate-400 mt-1 leading-relaxed">${window.SiperpusUI.escapeHtml(a.content)}</p>
          </div>`
        )
        .join('');
    }
  }
})();
