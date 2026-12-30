const studioState = {
  page: 1,
  itemsById: new Map(),
};

/**
 * Route Guard Frontend:
 * Mengalihkan ke login.html jika halaman Creator Studio dibuka tanpa login atau oleh role bukan 'creator'.
 */
function guardCreatorRoute() {
  const token = getToken();
  const role = getUserRole();

  if (!token) {
    setAuthFlash('Kamu harus login sebagai creator untuk mengakses Creator Studio.', 'warning');
    window.location.href = 'login.html';
    return false;
  }

  if (role !== 'creator') {
    setAuthFlash('Akses ditolak (403): Halaman Creator Studio hanya dapat diakses oleh role creator.', 'error');
    window.location.href = 'login.html';
    return false;
  }

  return true;
}

function showThumbnailPreview(url, label = 'Preview cover') {
  const box = document.querySelector('#thumbnail-preview-box');
  const img = document.querySelector('#thumbnail-preview-img');
  const labelEl = document.querySelector('#thumbnail-preview-label');

  if (!url) {
    box.classList.add('hidden');
    img.src = '';
    return;
  }

  img.src = url;
  labelEl.textContent = label;
  box.classList.remove('hidden');
}

function resetMediaForm() {
  const form = document.querySelector('#media-form');
  form.reset();
  clearFieldErrors(form);

  document.querySelector('#editing-media-id').value = '';
  document.querySelector('#form-heading').textContent = 'Tambah Konten Baru';
  document.querySelector('#submit-media-btn').textContent = 'Simpan Konten';
  document.querySelector('#cancel-edit-btn').classList.add('hidden');
  document.querySelector('#thumbnail-hint').textContent =
    'Opsional saat tambah/edit; saat edit jika kosong maka gambar lama dipertahankan.';
  showThumbnailPreview('');
}

function enterEditMode(media) {
  const form = document.querySelector('#media-form');
  clearFieldErrors(form);
  setAlert(document.querySelector('#form-feedback'), '');

  document.querySelector('#editing-media-id').value = String(media.id);
  form.title.value = media.title ?? '';
  form.type.value = media.type ?? '';
  form.score.value = media.score ?? '';
  form.genres.value = Array.isArray(media.genres) ? media.genres.join(', ') : '';
  form.synopsis.value = media.synopsis ?? '';
  form.episodes.value = media.episodes ?? '';
  form.duration_minutes.value = media.duration_minutes ?? '';
  form.status.value = media.status ?? '';
  form.season.value = media.season ?? '';
  form.thumbnail.value = '';

  document.querySelector('#form-heading').textContent = `Edit Konten #${media.id}`;
  document.querySelector('#submit-media-btn').textContent = 'Perbarui Konten (PATCH)';
  document.querySelector('#cancel-edit-btn').classList.remove('hidden');
  document.querySelector('#thumbnail-hint').textContent =
    'Pilih file baru jika ingin mengganti cover, atau biarkan kosong untuk mempertahankan cover lama.';

  if (media.thumbnail_url) {
    showThumbnailPreview(media.thumbnail_url, 'Cover saat ini');
  } else {
    showThumbnailPreview('');
  }

  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadStudioMedia(page = 1) {
  studioState.page = page;

  const listEl = document.querySelector('#studio-media-list');
  const statusEl = document.querySelector('#studio-status');
  const countEl = document.querySelector('#studio-count');
  const globalAlert = document.querySelector('#studio-global-alert');
  const refreshBtn = document.querySelector('#studio-refresh-btn');

  statusEl.textContent = 'Memuat daftar konten Creator Studio...';
  statusEl.className = 'status-bar loading';
  setAlert(globalAlert, '');
  if (refreshBtn) refreshBtn.disabled = true;

  try {
    const result = await apiFetch(`/creator-studio/media?page=${page}`);
    const items = Array.isArray(result.data) ? result.data : [];

    studioState.itemsById = new Map(items.map((item) => [item.id, item]));

    statusEl.textContent = '';
    statusEl.className = 'status-bar';
    countEl.textContent = `${result.meta?.total ?? items.length} konten`;

    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Belum ada konten FlipPlay. Tambahkan konten pertama di form sebelah kiri.</div>';
      renderStudioPagination(null);
      return;
    }

    listEl.innerHTML = items.map(renderStudioItem).join('');
    renderStudioPagination(result.meta);
  } catch (error) {
    statusEl.textContent = '';
    statusEl.className = 'status-bar';
    if (error.status === 403) {
      setAlert(
        globalAlert,
        '403 Forbidden: Backend menolak akses karena akun ini tidak memiliki role creator.',
        'error'
      );
    } else if (error.status !== 401) {
      setAlert(globalAlert, `Gagal memuat konten Creator Studio: ${error.message}`, 'error');
    }
    listEl.innerHTML = '';
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

function renderStudioItem(media) {
  const genres = Array.isArray(media.genres) ? media.genres.join(', ') : '-';
  const thumbHtml = media.thumbnail_url
    ? `<a href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener noreferrer" title="Buka URL Cover">
         <img class="studio-thumb" src="${escapeHtml(media.thumbnail_url)}" alt="${escapeHtml(media.title)}">
       </a>`
    : '<div class="studio-thumb-empty">No Cover</div>';

  return `
    <article class="studio-item" data-media-id="${media.id}">
      <div class="studio-item-main">
        ${thumbHtml}
        <div class="studio-item-info">
          <h3>${escapeHtml(media.title)}</h3>
          <div class="studio-item-meta">
            <span>ID #${media.id}</span>
            <span>${escapeHtml(media.type).toUpperCase()}</span>
            <span>&#9733; ${escapeHtml(media.score)}</span>
            <span>${escapeHtml(genres)}</span>
            ${
              media.thumbnail_url
                ? `<a class="thumb-url-link" href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener noreferrer">URL Cover</a>`
                : ''
            }
          </div>
        </div>
      </div>
      <div class="studio-item-actions">
        <button type="button" class="btn btn-secondary btn-sm edit-media-btn" data-id="${media.id}">Edit</button>
        <button
          type="button"
          class="btn btn-danger btn-sm delete-media-btn"
          data-id="${media.id}"
          data-title="${escapeHtml(media.title)}"
        >
          Hapus
        </button>
      </div>
    </article>
  `;
}

function renderStudioPagination(meta) {
  const paginationEl = document.querySelector('#studio-pagination');
  paginationEl.innerHTML = '';

  if (!meta || meta.last_page <= 1) return;

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'btn btn-secondary btn-sm';
  prevBtn.textContent = 'Sebelumnya';
  prevBtn.disabled = meta.current_page <= 1;
  prevBtn.addEventListener('click', () => loadStudioMedia(meta.current_page - 1));

  const info = document.createElement('span');
  info.className = 'pagination-info';
  info.textContent = `Halaman ${meta.current_page} dari ${meta.last_page}`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'btn btn-secondary btn-sm';
  nextBtn.textContent = 'Berikutnya';
  nextBtn.disabled = meta.current_page >= meta.last_page;
  nextBtn.addEventListener('click', () => loadStudioMedia(meta.current_page + 1));

  paginationEl.appendChild(prevBtn);
  paginationEl.appendChild(info);
  paginationEl.appendChild(nextBtn);
}

/**
 * Mengirim FormData untuk Tambah Konten (POST) maupun Edit Konten (PATCH via method spoofing _method=PATCH).
 */
async function handleMediaFormSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const editingId = document.querySelector('#editing-media-id').value;
  const isEditing = Boolean(editingId);
  const submitBtn = document.querySelector('#submit-media-btn');
  const feedbackEl = document.querySelector('#form-feedback');

  clearFieldErrors(form);
  setAlert(feedbackEl, '');

  submitBtn.disabled = true;
  submitBtn.textContent = isEditing ? 'Memperbarui...' : 'Menyimpan...';

  const formData = new FormData();
  formData.append('title', form.title.value.trim());
  formData.append('type', form.type.value);
  formData.append('score', form.score.value);
  formData.append('synopsis', form.synopsis.value.trim());

  const genres = form.genres.value
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);

  genres.forEach((genre) => {
    formData.append('genres[]', genre);
  });

  if (form.episodes.value.trim() !== '') {
    formData.append('episodes', form.episodes.value.trim());
  }
  if (form.duration_minutes.value.trim() !== '') {
    formData.append('duration_minutes', form.duration_minutes.value.trim());
  }
  if (form.status.value.trim() !== '') {
    formData.append('status', form.status.value.trim());
  }
  if (form.season.value.trim() !== '') {
    formData.append('season', form.season.value.trim());
  }

  const fileInput = form.thumbnail;
  if (fileInput.files && fileInput.files.length > 0) {
    formData.append('thumbnail', fileInput.files[0]);
  }

  // Method spoofing untuk PATCH + multipart/form-data di Laravel (Modul 6 Bab 3.2)
  if (isEditing) {
    formData.append('_method', 'PATCH');
  }

  const endpoint = isEditing ? `/creator-studio/media/${editingId}` : '/creator-studio/media';

  try {
    await apiFetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    resetMediaForm();
    setAlert(
      feedbackEl,
      isEditing
        ? 'Konten berhasil diperbarui! Perubahan sudah tersimpan di database.'
        : 'Konten baru berhasil diunggah dan langsung tampil di halaman utama!',
      'success'
    );
    await loadStudioMedia(isEditing ? studioState.page : 1);
  } catch (error) {
    if (error.status === 422) {
      showFieldErrors(form, error.body?.errors || {});
      setAlert(feedbackEl, 'Periksa kembali input yang ditandai merah di bawah.', 'error');
    } else if (error.status === 403) {
      setAlert(feedbackEl, '403 Forbidden: Kamu tidak punya akses creator untuk aksi ini.', 'error');
    } else if (error.status !== 401) {
      setAlert(feedbackEl, `Gagal menyimpan konten: ${error.message}`, 'error');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = document.querySelector('#editing-media-id').value
      ? 'Perbarui Konten (PATCH)'
      : 'Simpan Konten';
  }
}

async function handleDeleteMedia(mediaId, mediaTitle, buttonEl) {
  const confirmed = confirm(`Yakin ingin menghapus konten "${mediaTitle}"? Tindakan ini tidak bisa dibatalkan.`);
  if (!confirmed) return;

  const actionFeedback = document.querySelector('#studio-action-feedback');
  setAlert(actionFeedback, '');

  buttonEl.disabled = true;
  buttonEl.textContent = 'Menghapus...';

  try {
    await apiFetch(`/creator-studio/media/${mediaId}`, { method: 'DELETE' });

    if (document.querySelector('#editing-media-id').value === String(mediaId)) {
      resetMediaForm();
    }

    setAlert(actionFeedback, `Konten "${mediaTitle}" berhasil dihapus.`, 'success');
    await loadStudioMedia(studioState.page);
  } catch (error) {
    if (error.status === 403) {
      setAlert(actionFeedback, '403 Forbidden: Kamu tidak punya akses untuk menghapus konten ini.', 'error');
    } else if (error.status === 404) {
      setAlert(actionFeedback, 'Konten tidak ditemukan, mungkin sudah terhapus sebelumnya.', 'warning');
      await loadStudioMedia(studioState.page);
    } else if (error.status !== 401) {
      setAlert(actionFeedback, `Gagal menghapus konten: ${error.message}`, 'error');
    }

    buttonEl.disabled = false;
    buttonEl.textContent = 'Hapus';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // 1. Jalankan route guard sebelum merender konten Creator Studio
  if (!guardCreatorRoute()) return;

  // 2. Tampilkan halaman jika lolos route guard
  document.querySelector('#studio-main').classList.remove('hidden');
  renderNavigation('studio');
  loadStudioMedia(1);

  document.querySelector('#media-form').addEventListener('submit', handleMediaFormSubmit);
  document.querySelector('#cancel-edit-btn').addEventListener('click', () => {
    resetMediaForm();
    setAlert(document.querySelector('#form-feedback'), '');
  });
  document.querySelector('#studio-refresh-btn').addEventListener('click', () => {
    loadStudioMedia(studioState.page);
  });

  // Preview file cover saat dipilih
  document.querySelector('#thumbnail').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      showThumbnailPreview(objectUrl, `Dipilih: ${file.name}`);
    }
  });

  // Event delegation tombol Edit & Hapus
  document.querySelector('#studio-media-list').addEventListener('click', (event) => {
    const editBtn = event.target.closest('.edit-media-btn');
    if (editBtn) {
      const media = studioState.itemsById.get(Number(editBtn.dataset.id));
      if (media) enterEditMode(media);
      return;
    }

    const deleteBtn = event.target.closest('.delete-media-btn');
    if (deleteBtn) {
      handleDeleteMedia(Number(deleteBtn.dataset.id), deleteBtn.dataset.title, deleteBtn);
    }
  });
});

