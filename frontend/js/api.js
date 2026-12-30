/**
 * Helper penyimpanan sesi autentikasi di localStorage.
 */
function getToken() {
  return localStorage.getItem('token');
}

function getUserRole() {
  return localStorage.getItem('userRole');
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('userRole', user?.role || 'user');
  localStorage.setItem('user', JSON.stringify(user || {}));
}

function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('user');
}

/**
 * Flash message antar halaman via sessionStorage (untuk pesan redirect 401/403/register/logout).
 */
function setAuthFlash(message, type = 'warning') {
  sessionStorage.setItem('auth_flash', JSON.stringify({ message, type }));
}

function consumeAuthFlash() {
  const raw = sessionStorage.getItem('auth_flash');
  if (!raw) return null;
  sessionStorage.removeItem('auth_flash');
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw, type: 'info' };
  }
}

/**
 * Penanganan global ketika token kedaluwarsa atau tidak valid (401 Unauthorized).
 */
function handleExpiredSession(message = 'Sesi kamu telah berakhir atau token tidak valid. Silakan login kembali.') {
  clearSession();
  setAuthFlash(message, 'warning');
  window.location.href = 'login.html';
}

/**
 * Fungsi fetch terpusat untuk seluruh request ke backend Laravel API FlipPlay.
 * Otomatis menyusun URL lengkap, melampirkan header Accept/Content-Type/Authorization,
 * menangani 401/204, dan melempar error terstruktur saat !response.ok.
 */
async function apiFetch(endpoint, options = {}) {
  const { skipAuthRedirect = false, ...fetchOptions } = options;
  const token = getToken();

  const headers = {
    Accept: 'application/json',
    ...fetchOptions.headers,
  };

  // Jangan set Content-Type manual jika body adalah FormData (browser mengisi multipart boundary otomatis)
  if (!(fetchOptions.body instanceof FormData) && fetchOptions.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  if (response.status === 401 && !skipAuthRedirect) {
    handleExpiredSession();
    const error = new Error('Sesi berakhir, silakan login ulang.');
    error.status = 401;
    throw error;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const error = new Error(errorBody?.message || 'Terjadi kesalahan pada server.');
    error.status = response.status;
    error.body = errorBody;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

