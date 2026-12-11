(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'dashboard', pageTitle: 'Dashboard Admin Sekolah' });

  document.getElementById('admin-welcome-name').textContent = session.user.display_name;
  document.getElementById('admin-date-pill').querySelector('span').textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const res = await window.SiperpusAPI.request('dashboard.summary');
  if (!res.success) return;
  const d = res.data;

  // Ticker Pengumuman
  const ticker = document.getElementById('admin-ticker');
  if (ticker && d.announcements) {
    ticker.innerHTML = d.announcements
      .map(
        (a) => `<span class="inline-flex items-center gap-2">
          <span>${window.SiperpusUI.escapeHtml(a.title)}</span>
          <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">Baru</span>
        </span>`
      )
      .join('<span class="text-slate-600">•</span>');
  }

  // 4 Glowing Gradient KPI Cards sesuai referensi
  const kpis = [
    {
      label: 'Anggota Aktif',
      value: d.totalMembers,
      sub: `${d.pendingMembers} menunggu`,
      icon: 'users',
      grad: 'from-blue-600/30 to-blue-900/40 border-blue-400/30',
      iconBg: 'bg-blue-500/30 text-blue-300'
    },
    {
      label: 'Eksemplar Tersedia',
      value: d.availableCopies,
      sub: `Dari ${d.totalCopies} total eksemplar`,
      icon: 'book-open',
      grad: 'from-emerald-600/30 to-teal-900/40 border-emerald-400/30',
      iconBg: 'bg-emerald-500/30 text-emerald-300'
    },
    {
      label: 'Peminjaman Aktif',
      value: d.activeLoans.length,
      sub: `${d.loanRequests.length} antrean pinjam`,
      icon: 'book-up',
      grad: 'from-violet-600/30 to-indigo-900/40 border-violet-400/30',
      iconBg: 'bg-violet-500/30 text-violet-300'
    },
    {
      label: 'Buku Terlambat',
      value: d.overdueLoans.length,
      sub: 'Perlu pengingat',
      icon: 'alert-circle',
      grad: 'from-amber-500/30 to-orange-900/40 border-amber-400/30',
      iconBg: 'bg-amber-500/30 text-amber-300'
    }
  ];

  document.getElementById('admin-kpi-cards').innerHTML = kpis
    .map(
      (k) => `
      <div class="rounded-2xl border bg-gradient-to-br ${k.grad} p-4 backdrop-blur-md shadow-lg">
        <div class="flex items-center justify-between mb-2">
          <div class="w-9 h-9 rounded-full ${k.iconBg} flex items-center justify-center">
            <i data-lucide="${k.icon}" class="w-4 h-4"></i>
          </div>
          <span class="text-[11px] font-medium text-slate-300">${k.label}</span>
        </div>
        <div class="font-heading font-extrabold text-3xl text-white">${k.value}</div>
        <div class="text-[11px] text-slate-300/90 mt-1">${k.sub}</div>
      </div>`
    )
    .join('');

  if (window.lucide) window.lucide.createIcons();

  // Donut Chart Status Koleksi
  const donutCtx = document.getElementById('admin-donut-chart');
  if (donutCtx && window.Chart) {
    const onLoan = d.activeLoans.length;
    new Chart(donutCtx, {
      type: 'doughnut',
      data: {
        labels: ['Tersedia', 'Dipinjam', 'Terlambat'],
        datasets: [
          {
            data: [d.availableCopies, onLoan, d.overdueLoans.length],
            backgroundColor: ['#10B981', '#3B82F6', '#F59E0B'],
            borderWidth: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#CBD5E1', boxWidth: 10, font: { size: 11 } }
          }
        }
      }
    });
  }

  // Bar Chart Multi-warna Tren Peminjaman
  const barCtx = document.getElementById('admin-loan-chart');
  if (barCtx && window.Chart) {
    new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
        datasets: [
          {
            label: 'Peminjaman',
            data: [0, 0, 0, 0, 0, d.activeLoans.length + d.overdueLoans.length],
            backgroundColor: ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4'],
            borderRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94A3B8' } },
          x: { grid: { display: false }, ticks: { color: '#94A3B8' } }
        }
      }
    });
  }

  // Pending members
  const mRes = await window.SiperpusAPI.request('members.list');
  const pending = (mRes.data?.items || []).filter((u) => u.account_status === 'PENDING_APPROVAL');
  const pendingBox = document.getElementById('admin-pending-members');
  pendingBox.innerHTML = pending.length
    ? pending
        .map(
          (u) => `
          <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
            <div class="min-w-0">
              <div class="text-sm font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(u.display_name)}</div>
              <div class="text-xs text-slate-400">${u.education_level} • ${window.SiperpusUI.escapeHtml(u.class_name)}</div>
            </div>
            <button data-approve-user="${u.user_id}" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0">Setujui</button>
          </div>`
        )
        .join('')
    : '<p class="text-xs text-slate-400">Tidak ada pendaftaran menunggu persetujuan.</p>';

  pendingBox.querySelectorAll('[data-approve-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-approve-user');
      const ap = await window.SiperpusAPI.request('members.approve', { user_id: uid, approve: true });
      if (ap.success) {
        window.SiperpusUI.showToast('Anggota berhasil disetujui & nomor anggota diterbitkan.');
        loadAdminDashboard();
      }
    });
  });

  // Buku populer
  document.getElementById('admin-popular-books').innerHTML = d.popularBooks
    .map(
      (b) => `
      <div class="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 gap-3">
        <div class="min-w-0">
          <div class="text-sm font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(b.title)}</div>
          <div class="text-xs text-slate-400 truncate">${window.SiperpusUI.escapeHtml(b.author)}</div>
        </div>
        <span class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 shrink-0">${b.borrow_count}x</span>
      </div>`
    )
    .join('');

  // Terlambat
  document.getElementById('admin-overdue-list').innerHTML = d.overdueLoans.length
    ? d.overdueLoans
        .map(
          (l) => `
          <div class="flex items-center justify-between p-3 rounded-xl bg-red-500/15 border border-red-400/25 gap-3">
            <div class="min-w-0">
              <div class="text-sm font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(l.book_title)}</div>
              <div class="text-xs text-slate-300 truncate">${window.SiperpusUI.escapeHtml(l.member_name)} • ${l.inventory_code}</div>
            </div>
            <span class="text-[11px] font-semibold text-red-300 shrink-0">${window.SiperpusUI.formatDateID(l.due_at)}</span>
          </div>`
        )
        .join('')
    : '<p class="text-xs text-slate-400">Tidak ada peminjaman terlambat saat ini.</p>';
})();
