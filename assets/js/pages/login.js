(function () {
  if (window.lucide) window.lucide.createIcons();

  const existing = window.SiperpusAuth.getSession();
  if (existing && existing.user && existing.user.account_status === 'ACTIVE') {
    window.location.href = window.SiperpusAuth.getDashboardPath(existing.user.role);
    return;
  }

  const form = document.getElementById('login-form');
  const alertBox = document.getElementById('login-alert');
  const pwdInput = document.getElementById('password');

  if (window.location.hash.includes('expired=1')) {
    alertBox.textContent = 'Sesi Anda telah berakhir otomatis karena tidak aktif lebih dari 1 jam. Silakan masuk kembali.';
    alertBox.className = 'rounded-xl p-3.5 text-sm bg-amber-500/20 text-amber-200 border border-amber-400/30';
    alertBox.classList.remove('hidden');
  }

  document.getElementById('toggle-password')?.addEventListener('click', () => {
    pwdInput.type = pwdInput.type === 'password' ? 'text' : 'password';
  });

  function showError(msg) {
    alertBox.textContent = msg;
    alertBox.className = 'rounded-xl p-3.5 text-sm bg-red-500/20 text-red-200 border border-red-400/30';
    alertBox.classList.remove('hidden');
  }

  async function doLogin(email, password) {
    const btn = document.getElementById('btn-submit-login');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('opacity-75', 'cursor-wait');
    btn.innerHTML = '<span class="inline-flex items-center justify-center gap-2"><span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span><span>Memverifikasi...</span></span>';
    const res = await window.SiperpusAPI.request('auth.login', { email, password });
    btn.disabled = false;
    btn.classList.remove('opacity-75', 'cursor-wait');
    btn.innerHTML = orig;
    if (!res.success) {
      showError(res.error.message || 'Gagal masuk.');
      return;
    }
    const remember = document.getElementById('remember-me').checked;
    window.SiperpusAuth.setSession(res.data, remember);
    window.location.href = window.SiperpusAuth.getDashboardPath(res.data.user.role);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.classList.add('hidden');
    await doLogin(document.getElementById('email').value, pwdInput.value);
  });
})();
