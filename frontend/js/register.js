async function handleRegisterSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const submitBtn = form.querySelector('button[type="submit"]');
  const feedbackEl = document.querySelector('#register-feedback');

  clearFieldErrors(form);
  setAlert(feedbackEl, '');

  submitBtn.disabled = true;
  submitBtn.textContent = 'Mendaftar...';

  const payload = {
    name: form.name.value.trim(),
    email: form.email.value.trim(),
    password: form.password.value,
  };

  try {
    await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRedirect: true,
    });

    sessionStorage.setItem('registered_email', payload.email);
    setAuthFlash('Registrasi berhasil! Akun kamu dibuat dengan role "user". Silakan login.', 'success');
    window.location.href = 'login.html';
  } catch (error) {
    if (error.status === 422) {
      showFieldErrors(form, error.body?.errors || {});
    } else {
      setAlert(feedbackEl, `Registrasi gagal: ${error.message}`, 'error');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Daftar Sekarang';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('#register-form').addEventListener('submit', handleRegisterSubmit);
});

