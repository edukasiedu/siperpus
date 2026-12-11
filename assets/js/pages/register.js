(function () {
  const form = document.getElementById('register-form');
  const alertBox = document.getElementById('register-alert');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.classList.add('hidden');

    const payload = {
      full_name: document.getElementById('full_name').value,
      email: document.getElementById('email').value,
      identity_number: document.getElementById('identity_number').value,
      member_type: document.getElementById('member_type').value,
      education_level: document.getElementById('education_level').value,
      class_name: document.getElementById('class_name').value,
      password: document.getElementById('password').value
    };

    const btn = form.querySelector('button[type="submit"]');
    const orig = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.classList.add('opacity-75', 'cursor-wait');
      btn.innerHTML = '<span class="inline-flex items-center justify-center gap-2"><span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span><span>Mendaftarkan...</span></span>';
    }
    const res = await window.SiperpusAPI.request('auth.register', payload);
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('opacity-75', 'cursor-wait');
      btn.innerHTML = orig;
    }
    if (!res.success) {
      alertBox.textContent = res.error.message;
      alertBox.className = 'rounded-xl p-3.5 text-sm bg-red-50 text-[#DC4C4C] border border-red-200';
      alertBox.classList.remove('hidden');
      return;
    }

    alertBox.innerHTML = `${res.data.message} <a href="verify-account.html" class="underline font-semibold ml-1">Lihat status</a>`;
    alertBox.className = 'rounded-xl p-3.5 text-sm bg-emerald-50 text-[#16845B] border border-emerald-200';
    alertBox.classList.remove('hidden');
    form.reset();
  });
})();
