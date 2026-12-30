/**
 * Konfigurasi terpusat Base URL REST API FlipPlay.
 * Saat aplikasi di-deploy ke production, cukup ubah nilai variabel ini
 * (atau inject lewat window.__FLIPPLAY_API_URL__) tanpa menyentuh kode lainnya.
 */
const API_BASE_URL = window.__FLIPPLAY_API_URL__ || 'http://127.0.0.1:8000/api';

