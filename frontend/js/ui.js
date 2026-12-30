/**
 * Escape HTML untuk mencegah celah XSS saat merender data dari API ke innerHTML.
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setAlert(element, message, type = 'info') {
  if (!element) return;
  if (!message) {
    element.textContent = '';
    element.className = 'alert';
    return;
  }
  element.textContent = message;
  element.className = `alert alert-${type}`;
}

function showFieldErrors(form, errors = {}) {
  Object.entries(errors).forEach(([field, messages]) => {
    // Tangani field array seperti genres.0 -> tampilkan ke #error-genres
    const normalizedField = field.split('.')[0];
    const errorEl = form.querySelector(`#error-${normalizedField}`);
    const inputEl = form.querySelector(`[name="${normalizedField}"]`);

    if (errorEl) {
      errorEl.textContent = Array.isArray(messages) ? messages[0] : String(messages);
    }
    if (inputEl) {
      inputEl.classList.add('input-invalid');
    }
  });
}

function clearFieldErrors(form) {
  form.querySelectorAll('[id^="error-"]').forEach((el) => {
    el.textContent = '';
  });
  form.querySelectorAll('.input-invalid').forEach((el) => {
    el.classList.remove('input-invalid');
  });
}

/**
 * Proses logout: memanggil endpoint POST /api/auth/logout lalu menghapus token di localStorage.
 * Dibungkus try...finally agar token tetap dihapus di sisi client meskipun request gagal.
 */
async function logoutUser(buttonEl) {
  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = 'Keluar...';
  }

  try {
    await apiFetch('/auth/logout', {
      method: 'POST',
      skipAuthRedirect: true,
    });
  } catch {
    // Abaikan jika token sudah kedaluwarsa di server; tetap bersihkan sesi lokal
  } finally {
    clearSession();
    setAuthFlash('Kamu berhasil logout. Sesi token telah dihapus.', 'info');
    window.location.href = 'index.html';
  }
}

/**
 * Menyesuaikan tampilan navbar berdasarkan status login & role pengguna.
 * Menu Creator Studio HANYA tampil untuk role === 'creator'.
 */
function renderNavigation(activePage = 'home') {
  const token = getToken();
  const role = getUserRole();
  const user = getStoredUser();

  const studioMenuEl = document.querySelector('#creator-studio-menu');
  const guestActionsEl = document.querySelector('#nav-guest-actions');
  const userActionsEl = document.querySelector('#nav-user-actions');
  const navUserNameEl = document.querySelector('#nav-user-name');
  const navUserRoleEl = document.querySelector('#nav-user-role');
  const logoutBtn = document.querySelector('#nav-logout-btn');

  // Show/hide menu Creator Studio berdasarkan role (kosmetik UI; proteksi asli tetap di backend + route guard)
  if (studioMenuEl) {
    if (token && role === 'creator') {
      studioMenuEl.classList.remove('hidden');
    } else {
      studioMenuEl.classList.add('hidden');
    }
  }

  if (guestActionsEl && userActionsEl) {
    if (token) {
      guestActionsEl.classList.add('hidden');
      userActionsEl.classList.remove('hidden');

      if (navUserNameEl) {
        navUserNameEl.textContent = user?.name || user?.email || 'Pengguna';
      }
      if (navUserRoleEl) {
        navUserRoleEl.textContent = role || 'user';
        navUserRoleEl.className = `role-chip ${role === 'creator' ? 'creator' : ''}`;
      }
    } else {
      guestActionsEl.classList.remove('hidden');
      userActionsEl.classList.add('hidden');
    }
  }

  // Highlight active link
  document.querySelectorAll('.nav-link[data-page]').forEach((link) => {
    link.classList.toggle('active', link.dataset.page === activePage);
  });

  if (logoutBtn && !logoutBtn.dataset.bound) {
    logoutBtn.dataset.bound = 'true';
    logoutBtn.addEventListener('click', () => logoutUser(logoutBtn));
  }
}

