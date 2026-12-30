const catalogState = {
  page: 1,
  search: '',
  type: '',
  watchlistIds: new Set(),
};

// Mencatat apakah pengguna dalam kondisi login saat halaman dimuat (untuk membedakan skenario 401 hapus token vs pasca logout)
let wasLoggedInOnLoad = Boolean(getToken());

async function loadWatchlistIds() {
  const token = getToken();
  const user = getStoredUser();

  if (!token || !user?.id) {
    catalogState.watchlistIds = new Set();
    return;
  }

  try {
    const result = await apiFetch(`/users/${user.id}/collection`, {
      skipAuthRedirect: true,
    });
    const items = Array.isArray(result.data) ? result.data : [];
    catalogState.watchlistIds = new Set(items.map((item) => item.id));
  } catch {
    catalogState.watchlistIds = new Set();
  }
}

async function fetchCatalog(page = 1) {
  catalogState.page = page;

  const gridEl = document.querySelector('#media-grid');
  const statusEl = document.querySelector('#catalog-status');
  const paginationEl = document.querySelector('#pagination');
  const refreshBtn = document.querySelector('#refresh-catalog-btn');

  statusEl.textContent = 'Memuat katalog FlipPlay...';
  statusEl.className = 'status-bar loading';
  if (refreshBtn) refreshBtn.disabled = true;

  const params = new URLSearchParams();
  params.set('page', String(page));
  if (catalogState.search) params.set('search', catalogState.search);
  if (catalogState.type) params.set('type', catalogState.type);

  try {
    await loadWatchlistIds();
    const result = await apiFetch(`/media?${params.toString()}`);
    const items = Array.isArray(result.data) ? result.data : [];

    statusEl.textContent = '';
    statusEl.className = 'status-bar';

    if (items.length === 0) {
      gridEl.innerHTML = '<div class="empty-state">Belum ada konten media yang cocok dengan pencarianmu.</div>';
      paginationEl.innerHTML = '';
      return;
    }

    gridEl.innerHTML = items.map(renderMediaCard).join('');
    renderPagination(result.meta);
  } catch (error) {
    statusEl.textContent = `Gagal memuat katalog FlipPlay: ${error.message}`;
    statusEl.className = 'status-bar error';
    gridEl.innerHTML = '';
    paginationEl.innerHTML = '';
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

function renderMediaCard(media) {
  const genres = Array.isArray(media.genres) ? media.genres : [];
  const inWatchlist = catalogState.watchlistIds.has(media.id);
  const metaParts = [];

  if (media.episodes) metaParts.push(`${media.episodes} eps`);
  if (media.duration_minutes) metaParts.push(`${media.duration_minutes} menit`);
  if (media.season) metaParts.push(media.season);
  if (media.status) metaParts.push(media.status);

  const thumbSection = media.thumbnail_url
    ? `<a href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener noreferrer" style="display:block;width:100%;height:100%;">
         <img class="media-thumb" src="${escapeHtml(media.thumbnail_url)}" alt="${escapeHtml(media.title)}">
       </a>`
    : `<div class="media-thumb-placeholder">${escapeHtml(media.title)}</div>`;

  const thumbLinkHtml = media.thumbnail_url
    ? `<a class="thumb-url-link" href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener noreferrer">Buka URL Cover</a>`
    : '<span style="font-size:0.76rem;color:var(--muted);">Tanpa cover</span>';

  return `
    <article class="media-card" data-media-id="${media.id}">
      <div class="media-thumb-wrap">
        ${thumbSection}
        <div class="media-badges">
          <span class="type-badge">${escapeHtml(media.type)}</span>
          <span class="score-badge">&#9733; ${escapeHtml(media.score)}</span>
        </div>
      </div>
      <div class="media-body">
        <h2 class="media-title">${escapeHtml(media.title)}</h2>
        <div class="genre-list">
          ${genres.map((g) => `<span class="genre-chip">${escapeHtml(g)}</span>`).join('')}
        </div>
        <p class="media-synopsis">${escapeHtml(media.synopsis)}</p>
        ${metaParts.length ? `<div class="media-meta">${metaParts.map((m) => `<span>&bull; ${escapeHtml(m)}</span>`).join('')}</div>` : ''}
        <div class="media-footer">
          ${thumbLinkHtml}
          <button
            type="button"
            class="btn btn-sm ${inWatchlist ? 'btn-primary' : 'btn-secondary'} watchlist-btn"
            data-id="${media.id}"
            data-saved="${inWatchlist ? '1' : '0'}"
          >
            ${inWatchlist ? 'Tersimpan di Watchlist' : '+ Watchlist'}
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderPagination(meta) {
  const paginationEl = document.querySelector('#pagination');
  paginationEl.innerHTML = '';

  if (!meta || meta.last_page <= 1) return;

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'btn btn-secondary btn-sm';
  prevBtn.textContent = 'Sebelumnya';
  prevBtn.disabled = meta.current_page <= 1;
  prevBtn.addEventListener('click', () => fetchCatalog(meta.current_page - 1));

  const info = document.createElement('span');
  info.className = 'pagination-info';
  info.textContent = `Halaman ${meta.current_page} dari ${meta.last_page}`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn btn-secondary btn-sm';
  nextBtn.textContent = 'Berikutnya';
  nextBtn.disabled = meta.current_page >= meta.last_page;
  nextBtn.addEventListener('click', () => fetchCatalog(meta.current_page + 1));

  paginationEl.appendChild(prevBtn);
  paginationEl.appendChild(info);
  paginationEl.appendChild(nextBtn);
}

/**
 * Menguji endpoint protected GET /api/auth/me.
 * - Jika login valid: tampilkan profil aktif.
 * - Jika token dihapus di DevTools (wasLoggedInOnLoad === true): apiFetch tangkap 401 -> redirect ke login.html.
 * - Jika sudah logout (wasLoggedInOnLoad === false): request dikirim & ditolak 401 dengan pesan jelas.
 */
async function checkProtectedProfile() {
  const btn = document.querySelector('#check-profile-btn');
  const feedbackEl = document.querySelector('#protected-feedback');

  btn.disabled = true;
  btn.textContent = 'Memeriksa...';
  setAlert(feedbackEl, 'Mengirim request ke endpoint protected GET /api/auth/me...', 'info');

  try {
    const result = await apiFetch('/auth/me', {
      skipAuthRedirect: !wasLoggedInOnLoad,
    });
    const user = result.user;
    setAlert(
      feedbackEl,
      `Sesi valid (200 OK): Login sebagai ${user.name} (${user.email}) dengan role "${user.role}".`,
      'success'
    );
  } catch (error) {
    if (error.status === 401) {
      setAlert(
        feedbackEl,
        'Request ditolak (401 Unauthorized): Kamu belum login atau sesi sudah logout. Silakan login terlebih dahulu.',
        'error'
      );
    } else if (error.status === 403) {
      setAlert(feedbackEl, 'Akses ditolak (403 Forbidden).', 'error');
    } else {
      setAlert(feedbackEl, `Gagal mengakses endpoint protected: ${error.message}`, 'error');
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Cek Profil (Protected)';
  }
}

async function toggleWatchlist(mediaId, isSaved, buttonEl) {
  const feedbackEl = document.querySelector('#protected-feedback');
  const user = getStoredUser();

  buttonEl.disabled = true;
  const originalText = buttonEl.textContent;
  buttonEl.textContent = 'Memproses...';

  try {
    // Jika belum ada data user di localStorage (misal pasca logout), tetap panggil endpoint protected agar server menolak 401
    if (!user?.id) {
      await apiFetch('/auth/me', { skipAuthRedirect: !wasLoggedInOnLoad });
      return;
    }

    if (isSaved) {
      await apiFetch(`/users/${user.id}/collection/${mediaId}`, {
        method: 'DELETE',
        skipAuthRedirect: !wasLoggedInOnLoad,
      });
      catalogState.watchlistIds.delete(mediaId);
      setAlert(feedbackEl, 'Konten dihapus dari koleksi watchlist kamu.', 'info');
    } else {
      await apiFetch(`/users/${user.id}/collection`, {
        method: 'POST',
        body: JSON.stringify({ media_id: mediaId }),
        skipAuthRedirect: !wasLoggedInOnLoad,
      });
      catalogState.watchlistIds.add(mediaId);
      setAlert(feedbackEl, 'Konten berhasil disimpan ke watchlist kamu.', 'success');
    }

    await fetchCatalog(catalogState.page);
  } catch (error) {
    if (error.status === 401) {
      setAlert(
        feedbackEl,
        'Request ditolak (401 Unauthorized): Silakan login terlebih dahulu untuk mengelola watchlist.',
        'error'
      );
    } else if (error.status === 403) {
      setAlert(feedbackEl, 'Akses ditolak (403 Forbidden).', 'error');
    } else {
      setAlert(feedbackEl, `Gagal memperbarui watchlist: ${error.message}`, 'error');
    }
    buttonEl.disabled = false;
    buttonEl.textContent = originalText;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNavigation('home');

  // Tampilkan tombol shortcut Creator Studio di hero hanya untuk role creator
  const heroStudioBtn = document.querySelector('#hero-studio-btn');
  if (heroStudioBtn && getToken() && getUserRole() === 'creator') {
    heroStudioBtn.classList.remove('hidden');
  }

  // Tampilkan flash message (misal pasca logout)
  const flash = consumeAuthFlash();
  if (flash?.message) {
    setAlert(document.querySelector('#page-flash'), flash.message, flash.type || 'info');
  }

  fetchCatalog(1);

  document.querySelector('#refresh-catalog-btn').addEventListener('click', () => {
    fetchCatalog(catalogState.page);
  });

  document.querySelector('#check-profile-btn').addEventListener('click', checkProtectedProfile);

  document.querySelector('#search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    catalogState.search = document.querySelector('#search-input').value.trim();
    fetchCatalog(1);
  });

  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      catalogState.type = pill.dataset.type || '';
      fetchCatalog(1);
    });
  });

  document.querySelector('#media-grid').addEventListener('click', (event) => {
    const btn = event.target.closest('.watchlist-btn');
    if (!btn) return;
    toggleWatchlist(Number(btn.dataset.id), btn.dataset.saved === '1', btn);
  });
});

