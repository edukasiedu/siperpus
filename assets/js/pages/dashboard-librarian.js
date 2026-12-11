(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.PUSTAKAWAN, R.ADMIN_SEKOLAH, R.SUPER_ADMIN]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'dashboard', pageTitle: 'Dashboard Pustakawan' });

  async function loadLibDashboard() {
    const res = await window.SiperpusAPI.request('dashboard.summary');
    if (!res.success) return;
    const d = res.data;

  const pendingReq = d.loanRequests.filter((r) => r.status === 'REQUESTED');
  document.getElementById('lib-kpi-cards').innerHTML = [
    { label: 'Permintaan Baru', value: pendingReq.length, grad: 'from-amber-500/30 to-orange-900/40 border-amber-400/30' },
    { label: 'Peminjaman Aktif', value: d.activeLoans.length, grad: 'from-blue-600/30 to-blue-900/40 border-blue-400/30' },
    { label: 'Terlambat', value: d.overdueLoans.length, grad: 'from-red-600/30 to-rose-900/40 border-red-400/30' }
  ]
    .map(
      (k) => `
      <div class="rounded-2xl border bg-gradient-to-br ${k.grad} p-5 backdrop-blur-md">
        <div class="text-xs font-medium text-slate-300">${k.label}</div>
        <div class="font-heading font-extrabold text-3xl mt-1 text-white">${k.value}</div>
      </div>`
    )
    .join('');

  document.getElementById('lib-request-queue').innerHTML = d.loanRequests.length
    ? d.loanRequests
        .slice(0, 5)
        .map(
          (r) => `
          <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-sm font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(r.book_title)}</div>
              <div class="text-xs text-slate-400">${window.SiperpusUI.escapeHtml(r.member_name)} (${r.member_number})</div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-xs font-semibold ${
              r.status === 'REQUESTED' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
            }">${r.status}</span>
          </div>`
        )
        .join('')
    : '<p class="text-sm text-slate-400">Antrean permintaan kosong.</p>';

  document.getElementById('lib-active-loans').innerHTML = d.activeLoans.length
    ? d.activeLoans
        .map(
          (l) => `
          <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-sm font-semibold text-white truncate">${window.SiperpusUI.escapeHtml(l.book_title)}</div>
              <div class="text-xs text-slate-400">${window.SiperpusUI.escapeHtml(l.member_name)} • ${l.inventory_code}</div>
            </div>
            <span class="text-xs font-semibold ${l.loan_status === 'OVERDUE' ? 'text-red-300' : 'text-emerald-300'}">
              Jatuh tempo ${window.SiperpusUI.formatDateID(l.due_at)}
            </span>
          </div>`
        )
        .join('')
    : '<p class="text-sm text-slate-400">Belum ada peminjaman aktif.</p>';
  }
  await loadLibDashboard();
  window.SiperpusUI.onLiveUpdate(loadLibDashboard);
})();
