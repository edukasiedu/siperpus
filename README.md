# SIPERPUS — Sistem Informasi Perpustakaan Sekolah

Aplikasi web manajemen perpustakaan sekolah berbasis **HTML5, Tailwind CSS, JavaScript** (Frontend / GitHub Pages) dan **Google Apps Script + Google Spreadsheet + Google Drive** (Backend & Database awal), dirancang sesuai dokumen spesifikasi `PROJECT_SPECIFICATION.md`.

## Struktur Proyek (Terpisah & Modular)

```text
siperpus/
├── index.html                    # Halaman Utama / Katalog Publik
├── login.html                    # Halaman Login
├── register.html                 # Halaman Pendaftaran Mandiri
├── forgot-password.html          # Halaman Lupa / Reset Kata Sandi
├── verify-account.html           # Halaman Verifikasi Akun & OTP
├── dashboard/
│   ├── admin.html                # Dashboard Super Admin / Admin Sekolah
│   ├── librarian.html            # Dashboard Pustakawan
│   └── member.html               # Dashboard Anggota (Siswa / Guru)
├── catalog/
│   ├── index.html                # Katalog Buku Lengkap (Filter & Pagination)
│   └── detail.html               # Detail Buku, Eksemplar, Wishlist & Ulasan
├── transactions/
│   ├── requests.html             # Antrean Permintaan Pinjam
│   ├── active-loans.html         # Peminjaman Aktif & Perpanjangan
│   ├── returns.html              # Pengembalian & Kondisi Buku
│   └── scanner.html              # Pemindai QR / Barcode (+ Input Manual)
├── members/
│   └── index.html                # Manajemen & Persetujuan Anggota
├── reports/
│   └── index.html                # Laporan & Ekspor (CSV/Excel & PDF Cetak)
├── challenges/
│   └── index.html                # Reading Challenge & Badge
├── digital-library/
│   └── index.html                # Katalog Buku Digital
├── assets/
│   ├── css/styles.css            # Custom styling, animasi & print layout
│   └── js/
│       ├── config.js             # Konfigurasi API & mode mock/live
│       ├── mock-data.js          # Data simulasi untuk preview instan
│       ├── api-client.js         # Klien API terpadu (Apps Script / Mock)
│       ├── auth.js               # Manajemen sesi & autentikasi
│       ├── guards.js             # Proteksi halaman berdasarkan role
│       ├── components/layout.js  # Sidebar, Header, Drawer Mobile, Toast
│       └── pages/                # Logika JS terpisah per halaman
└── apps-script/                  # Backend Google Apps Script (.gs)
    ├── Config.gs
    ├── Response.gs
    ├── SpreadsheetRepository.gs
    ├── LockService.gs
    ├── AuthService.gs
    ├── Authorization.gs
    ├── BookService.gs
    ├── LoanService.gs
    ├── MemberService.gs
    ├── SetupSchema.gs
    ├── Triggers.gs
    └── Router.gs
```

## Cara Menjalankan Frontend (Mode Simulasi / Mock)

Secara default, `assets/js/config.js` menggunakan `USE_MOCK_DATA: true` sehingga seluruh halaman (Home, Login, Register, Dashboard per Role, Katalog, Transaksi, Scanner, Laporan) langsung dapat dicoba di browser tanpa backend.

1. Jalankan local web server di folder `siperpus/`, misalnya:
   ```bash
   npx serve .
   # atau dengan Python:
   python3 -m http.server 8080
   ```
2. Buka `http://localhost:8080/index.html`.
3. Untuk mencoba berbagai peran di halaman `login.html`, gunakan tombol **Akun Demo Cepat** (Admin Sekolah, Pustakawan, Siswa, Guru) atau masukkan email/password demo yang tertera di halaman login.

## Cara Menghubungkan ke Google Apps Script & Google Spreadsheet

1. Buat Google Spreadsheet baru, salin **Spreadsheet ID** dari URL-nya.
2. Buka **Extensions → Apps Script**, lalu salin semua file `.gs` dari folder `apps-script/` ke project Apps Script tersebut.
3. Di Apps Script, buka **Project Settings → Script Properties**, tambahkan:
   - `SPREADSHEET_ID`: ID Google Spreadsheet Anda.
   - `AUTH_SECRET`: String acak panjang untuk signing token sesi.
   - `DRIVE_ROOT_FOLDER_ID`: ID folder Google Drive untuk sampul/buku digital.
4. Jalankan fungsi `setupSiperpusSchema()` di `SetupSchema.gs` sekali untuk membuat seluruh worksheet (`Schools`, `Users`, `Members`, `Books`, `BookCopies`, `Loans`, `LoanRequests`, dll.) beserta header-nya secara otomatis.
5. Deploy Apps Script sebagai **Web App** (`Execute as: Me`, akses disesuaikan kebutuhan autentikasi endpoint), lalu salin URL Web App ke `API_BASE_URL` di `assets/js/config.js` dan ubah `USE_MOCK_DATA: false`.
6. Deploy folder frontend ke **GitHub Pages** (HTTPS).
