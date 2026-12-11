(async function () {
  const R = window.SIPERPUS_CONFIG.ROLES;
  const session = window.SiperpusGuards.requireAuth([R.SUPER_ADMIN, R.ADMIN_SEKOLAH]);
  if (!session) return;

  window.SiperpusUI.renderAppShell({ activeKey: 'settings', pageTitle: 'Pengumuman & Kebijakan' });

  async function loadSettings() {
    const res = await window.SiperpusAPI.request('policies.get');
    if (!res.success) return;
    const p = res.data.policies;
    document.getElementById('p_max_loans').value = p.max_active_loans;
    document.getElementById('p_duration').value = p.loan_duration_days;
    document.getElementById('p_renewals').value = p.max_renewals;
    document.getElementById('p_fee').value = p.late_fee_per_day;

    const listEl = document.getElementById('announcements-list');
    listEl.innerHTML = res.data.announcements
      .map(
        (a) => `
        <div class="p-4 rounded-xl border border-white/10 flex items-start justify-between gap-3">
          <div>
            <div class="text-xs text-slate-400">${window.SiperpusUI.formatDateID(a.publish_at)}</div>
            <div class="font-semibold text-sm mt-0.5">${window.SiperpusUI.escapeHtml(a.title)}</div>
            <p class="text-xs text-slate-400 mt-1">${window.SiperpusUI.escapeHtml(a.content)}</p>
          </div>
          <button data-del-ann="${a.announcement_id}" class="text-xs text-[#DC4C4C] font-semibold hover:underline shrink-0">Hapus</button>
        </div>`
      )
      .join('');

    listEl.querySelectorAll('[data-del-ann]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.SiperpusAPI.request('announcements.delete', { announcement_id: btn.getAttribute('data-del-ann') });
        window.SiperpusUI.showToast('Pengumuman dihapus.');
        loadSettings();
      });
    });
  }

  document.getElementById('policy-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pBtn = e.target.querySelector('button[type="submit"]');
    window.SiperpusUI.setButtonLoading(pBtn, true, 'Menyimpan...');
    const res = await window.SiperpusAPI.request('policies.update', {
      max_active_loans: document.getElementById('p_max_loans').value,
      loan_duration_days: document.getElementById('p_duration').value,
      max_renewals: document.getElementById('p_renewals').value,
      late_fee_per_day: document.getElementById('p_fee').value
    });
    window.SiperpusUI.setButtonLoading(pBtn, false);
    if (res.success) window.SiperpusUI.showToast('Kebijakan peminjaman berhasil disimpan.');
  });

  document.getElementById('announcement-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const aBtn = e.target.querySelector('button[type="submit"]');
    window.SiperpusUI.setButtonLoading(aBtn, true, 'Menerbitkan...');
    const res = await window.SiperpusAPI.request('announcements.create', {
      title: document.getElementById('ann_title').value,
      content: document.getElementById('ann_content').value
    });
    window.SiperpusUI.setButtonLoading(aBtn, false);
    if (res.success) {
      e.target.reset();
      window.SiperpusUI.showToast('Pengumuman diterbitkan.');
      loadSettings();
    }
  });

  loadSettings();
})();
