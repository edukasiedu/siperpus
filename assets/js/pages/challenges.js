(async function () {
  const session = window.SiperpusGuards.requireAuth();
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'challenges', pageTitle: 'Reading Challenge' });

  const res = await window.SiperpusAPI.request('dashboard.summary');
  if (!res.success) return;

  const list = res.data.challenges || [];
  document.getElementById('challenges-container').innerHTML = list
    .map((c) => {
      const pct = Math.min(100, Math.round((c.completed_books / c.target_books) * 100));
      return `
        <div class="glass-card rounded-2xl p-6 space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 class="font-heading font-bold text-lg">${window.SiperpusUI.escapeHtml(c.challenge_name)}</h2>
              <p class="text-xs text-slate-400 mt-1">${window.SiperpusUI.escapeHtml(c.description)}</p>
            </div>
            <span class="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 shrink-0">${window.SiperpusUI.escapeHtml(c.badge_label)}</span>
          </div>
          <div>
            <div class="flex justify-between text-xs font-medium mb-1.5">
              <span>Progres Selesai Dibaca (${c.completed_books} / ${c.target_books} buku)</span>
              <span>${pct}%</span>
            </div>
            <div class="w-full h-3 bg-white/10 rounded-full overflow-hidden">
              <div class="h-full bg-[#16845B] rounded-full" style="width: ${pct}%"></div>
            </div>
          </div>
          <div class="text-xs text-slate-400">Periode: ${c.start_date} s.d. ${c.end_date}</div>
        </div>`;
    })
    .join('');
})();
