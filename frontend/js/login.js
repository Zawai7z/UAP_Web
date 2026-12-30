async function handleLoginSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const submitBtn = form.querySelector('button[type="submit"]');
  const errorBanner = document.querySelector('#login-error');

  clearFieldErrors(form);
  setAlert(errorBanner, '');

  submitBtn.disabled = true;
  submitBtn.textContent = 'Memproses...';

  const payload = {
    email: form.email.value.trim(),
    password: form.password.value,
  };

  try {
    const result = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRedirect: true,
    });

    // Endpoint auth mengembalikan { message, user, token } langsung tanpa dibungkus { data: ... }
    saveSession(result.token, result.user);
    setAuthFlash(`Selamat datang, ${result.user?.name || 'Pengguna'}!`, 'success');
    window.location.href = 'index.html';
  } catch (error) {
    if (error.status === 422) {
      showFieldErrors(form, error.body?.errors || {});
    } else if (error.status === 401) {
      setAlert(errorBanner, error.message || 'Email atau password salah.', 'error');
    } else {
      setAlert(errorBanner, `Login gagal: ${error.message}`, 'error');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Login';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Tampilkan flash message (redirect 401, route guard 403, atau sukses registrasi)
  const flash = consumeAuthFlash();
  if (flash?.message) {
    setAlert(document.querySelector('#login-flash'), flash.message, flash.type || 'warning');
  }

  // Pre-fill email jika baru saja selesai registrasi
  const registeredEmail = sessionStorage.getItem('registered_email');
  if (registeredEmail) {
    sessionStorage.removeItem('registered_email');
    const emailInput = document.querySelector('#email');
    if (emailInput) emailInput.value = registeredEmail;
  }

  document.querySelector('#login-form').addEventListener('submit', handleLoginSubmit);
});

