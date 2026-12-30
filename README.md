# FlipPlay — REST API Laravel & Integrasi Frontend (Modul 5 & 6)

FlipPlay adalah aplikasi katalog hiburan digital (Series & Movie) yang menghubungkan **REST API Laravel** (autentikasi JWT, RBAC `user` & `creator`, Creator Studio, watchlist/koleksi, file upload cover/thumbnail, dan CORS) dengan **frontend JavaScript murni** tanpa framework.

---

## Daftar Fitur & Cara Penggunaan

### 1. Autentikasi Pengguna (Register, Login, Logout & Proteksi Sesi JWT)
- **Register (`frontend/register.html`):** Buka menu **Register**, isi Nama Lengkap, Email, dan Password (minimal 8 karakter), lalu klik **Daftar Sekarang**. Akun baru otomatis dibuat dengan role `user` dan diarahkan ke halaman Login.
- **Login (`frontend/login.html`):** Masukkan Email dan Password terdaftar (atau gunakan Akun Demo di bawah), lalu klik **Login**. Token JWT dan `userRole` otomatis tersimpan di `localStorage` dan dilampirkan ke setiap request protected melalui `apiFetch()`.
- **Logout:** Klik tombol **Logout** pada navbar untuk memanggil `POST /api/auth/logout` dan menghapus sesi lokal (`localStorage`).
- **Penanganan Token Kedaluwarsa (`401`):** Jika token dihapus/kedaluwarsa lalu pengguna mencoba aksi protected, aplikasi otomatis membersihkan sesi dan mengarahkan ke halaman Login dengan pesan sesi berakhir.

### 2. Katalog Media Publik, Pencarian, Filter & Pagination (`frontend/index.html`)
- Membuka halaman utama otomatis memuat katalog media asli dari `GET /api/media` lengkap dengan *loading state*.
- Gunakan kotak **Cari** untuk mencari judul (`?search=`), tombol filter **Semua / Series / Movie** (`?type=`), serta tombol **Sebelumnya / Berikutnya** untuk berpindah halaman.
- Jika media memiliki cover, klik gambar atau tautan **Buka URL Cover** untuk mengakses file langsung melalui URL dari API.

### 3. Koleksi / Watchlist Pengguna & Uji Endpoint Protected (`frontend/index.html`)
- Setelah login (`user` maupun `creator`), klik **+ Watchlist** pada kartu media untuk menyimpan ke koleksi pribadi (`POST /api/users/{id}/collection`), atau klik lagi untuk menghapusnya (`DELETE /api/users/{id}/collection/{media}`).
- Klik **Cek Profil (Protected)** di navbar untuk menguji endpoint `GET /api/auth/me` (mengembalikan profil aktif saat login, atau menolak `401 Unauthorized` saat belum login/setelah logout).

### 4. Role-Based Access Control (RBAC) & Route Guard
- Menu **Creator Studio** di navbar hanya tampil untuk akun dengan role `creator` dan tersembunyi untuk guest maupun role `user`.
- Jika pengguna tanpa login atau role `user` membuka URL `creator-studio.html` secara langsung, *route guard* otomatis mengalihkan ke `login.html` dengan pesan penolakan (`403`). Proteksi keamanan asli juga ditegakkan di backend melalui middleware `auth:api` dan `role:creator`.

### 5. Creator Studio — CRUD Konten & Upload Cover (`frontend/creator-studio.html`)
- **Tambah Konten (`POST` + `FormData`):** Login sebagai `creator`, buka **Creator Studio**, isi form (Judul, Jenis, Skor, Genre dipisahkan koma, Sinopsis, field opsional) dan pilih file gambar cover (JPG/PNG/WEBP, maks 10 MB), lalu klik **Simpan Konten**. Jika data tidak valid, error validasi `422` tampil per field.
- **Edit Konten (`PATCH` via Method Spoofing):** Klik **Edit** pada salah satu konten di daftar Creator Studio, ubah data dan/atau unggah cover baru (kosongkan file jika ingin mempertahankan cover lama), lalu klik **Perbarui Konten (PATCH)**.
- **Hapus Konten (`DELETE`):** Klik **Hapus** lalu konfirmasi dialog untuk menghapus media beserta file thumbnail-nya dari database dan storage.

---

## Teknologi yang Digunakan

- **Backend:** PHP 8.2+, Laravel 12, `php-open-source-saver/jwt-auth` (JWT Authentication)
- **Database:** MySQL (Laragon)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch` terpusat lewat `apiFetch`, `FormData`, `localStorage`)
- **Pengujian API:** Postman Collection (`Modul5_Demo_FlipPlay_Postman_Collection.json`) & PHPUnit

---

## Struktur Folder Utama

```text
Modul5_Demo/
├── app/
│   ├── Http/
│   │   ├── Controllers/       # AuthController, MediaController, UserController
│   │   ├── Middleware/        # CheckRole (RBAC role:creator)
│   │   ├── Requests/          # LoginRequest, RegisterRequest, StoreMediaRequest, dll.
│   │   └── Resources/         # MediaResource (mengembalikan thumbnail_url), UserResource
│   └── Models/                # User, Media
├── config/
│   ├── cors.php               # Konfigurasi CORS allowed_origins untuk frontend
│   └── jwt.php                # Konfigurasi JWT
├── database/
│   ├── migrations/            # Skema users, media, media_user, role, thumbnail
│   └── seeders/               # DatabaseSeeder, CreatorSeeder, MediaSeeder
├── frontend/
│   ├── css/styles.css         # Styling dark-mode FlipPlay
│   ├── js/
│   │   ├── config.js          # Konfigurasi terpusat API_BASE_URL
│   │   ├── api.js             # Fungsi terpusat apiFetch(), token & handler 401
│   │   ├── ui.js              # Render navbar berbasis role, logout, validasi error per field
│   │   ├── home.js            # Katalog publik, pencarian/filter, pagination, watchlist
│   │   ├── login.js           # Halaman login JWT
│   │   ├── register.js        # Halaman registrasi akun baru (role user)
│   │   └── creator-studio.js  # Route guard creator, CRUD konten & upload cover (FormData)
│   ├── index.html             # Halaman utama katalog FlipPlay
│   ├── login.html             # Halaman login
│   ├── register.html          # Halaman register
│   └── creator-studio.html    # Halaman Creator Studio (khusus role creator)
├── routes/api.php             # Definisi seluruh endpoint REST API
├── .env.example               # Template environment variable tanpa data sensitif
└── Modul5_Demo_FlipPlay_Postman_Collection.json
```

---

## Akun Demo

Akun berikut otomatis tersedia setelah menjalankan `php artisan db:seed`:

| Role | Nama | Email | Password | Akses |
|---|---|---|---|---|
| **creator** | FlipPlay Creator | `creator@flipplay.test` | `creator123` | Katalog, Watchlist, dan **Creator Studio** (CRUD & Upload Cover) |
| **user** | Fajar Pratama | `fajar@student.umm.ac.id` | `password` | Katalog dan Watchlist (tidak dapat mengakses Creator Studio) |

> Pengguna baru yang mendaftar melalui halaman **Register** (`POST /api/auth/register`) otomatis mendapatkan role `user`.

---

## Cara Instalasi

1. Clone repository lalu masuk ke folder project:
   ```bash
   cd Modul5_Demo
   ```
2. Install dependency PHP:
   ```bash
   composer install
   ```
3. Salin file `.env.example` menjadi `.env` dan sesuaikan konfigurasi database MySQL:
   ```bash
   cp .env.example .env
   ```
4. Generate `APP_KEY` dan `JWT_SECRET`:
   ```bash
   php artisan key:generate
   php artisan jwt:secret
   ```
5. Buat database `flipplay_api` di MySQL, lalu jalankan migration dan seeder:
   ```bash
   php artisan migrate --seed
   ```
6. Buat symbolic link agar file upload thumbnail dapat diakses publik:
   ```bash
   php artisan storage:link
   ```

---

## Cara Menjalankan Project

### 1. Menjalankan Backend (Laravel API)
1. Pastikan service **MySQL** (Laragon) sudah aktif.
2. Jalankan server Laravel pada port `8000` (gunakan PHP 8.2+):
   ```bash
   php artisan serve
   ```
   Backend akan berjalan di `http://127.0.0.1:8000`.

### 2. Menjalankan Frontend (JavaScript Murni)
- **Cara 1 — VS Code Live Server:** Buka `frontend/index.html`, klik kanan → **Open with Live Server** (berjalan di `http://127.0.0.1:5500/frontend/index.html`).
- **Cara 2 — Built-in PHP Server:**
  ```bash
  php -S 127.0.0.1:5500 -t frontend
  ```
  Lalu buka `http://127.0.0.1:5500/` di browser.

> Base URL API diatur terpusat di `frontend/js/config.js` (`API_BASE_URL = 'http://127.0.0.1:8000/api'`). Pastikan origin frontend yang digunakan sudah terdaftar di `config/cors.php` bagian `allowed_origins`.

---

## Dokumentasi Endpoint API

Base URL lokal: `http://127.0.0.1:8000`

### Autentikasi

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Tidak | Publik | Mendaftarkan akun pengguna baru (role default `user`) |
| `POST` | `/api/auth/login` | Tidak | Publik | Login pengguna dan mengembalikan token JWT serta data `user` |
| `GET` | `/api/auth/me` | Ya (Bearer) | `user`, `creator` | Mengambil profil pengguna yang sedang aktif |
| `POST` | `/api/auth/logout` | Ya (Bearer) | `user`, `creator` | Mengakhiri sesi dan menginvalidasi token JWT |

### Katalog Media Publik

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/media` | Tidak | Publik | Menampilkan daftar media (mendukung `?search=`, `?type=`, dan pagination) |
| `GET` | `/api/media/{id}` | Tidak | Publik | Menampilkan detail satu media beserta URL cover (`thumbnail_url`) |

### Koleksi / Watchlist Pengguna

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menampilkan daftar media di watchlist pengguna |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menambahkan media (`media_id`) ke watchlist pengguna |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | `user`, `creator` | Menghapus media dari watchlist pengguna |

### Creator Studio (Khusus Creator)

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `GET` | `/api/creator-studio/media` | Ya (Bearer) | `creator` | Menampilkan seluruh media untuk dikelola di Creator Studio |
| `POST` | `/api/creator-studio/media` | Ya (Bearer) | `creator` | Menambahkan media baru (mendukung `FormData` upload `thumbnail` & `genres[]`) |
| `GET` | `/api/creator-studio/media/{id}` | Ya (Bearer) | `creator` | Menampilkan detail satu media di Creator Studio |
| `PATCH` | `/api/creator-studio/media/{id}` | Ya (Bearer) | `creator` | Mengubah data media dan/atau mengganti `thumbnail` (via `POST` + `_method=PATCH`) |
| `DELETE` | `/api/creator-studio/media/{id}` | Ya (Bearer) | `creator` | Menghapus media beserta file thumbnail-nya dari storage |

### Manajemen Media & Users (Khusus Creator)

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/media` | Ya (Bearer) | `creator` | Menambahkan media baru (endpoint manajemen alternatif) |
| `PATCH` | `/api/media/{id}` | Ya (Bearer) | `creator` | Memperbarui data media |
| `DELETE` | `/api/media/{id}` | Ya (Bearer) | `creator` | Menghapus data media |
| `GET` | `/api/users` | Ya (Bearer) | `creator` | Menampilkan daftar seluruh pengguna |
| `POST` | `/api/users` | Ya (Bearer) | `creator` | Menambahkan pengguna baru |
| `GET` | `/api/users/{id}` | Ya (Bearer) | `creator` | Menampilkan detail satu pengguna |
| `PATCH` | `/api/users/{id}` | Ya (Bearer) | `creator` | Memperbarui data pengguna |
| `DELETE` | `/api/users/{id}` | Ya (Bearer) | `creator` | Menghapus pengguna |

---

## Postman Collection

File pengujian seluruh endpoint API (termasuk skenario sukses `200/201`, validasi `422`, autentikasi `401`, RBAC `403`, dan file upload) tersedia pada:

- `Modul5_Demo_FlipPlay_Postman_Collection.json`

Import file tersebut ke Postman, lalu pastikan variabel `base_url` mengarah ke `http://127.0.0.1:8000`.
