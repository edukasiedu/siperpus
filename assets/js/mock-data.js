/**
 * Data Awal Bersih (Tanpa Data Dummy) — SIPERPUS v3
 * Hanya berisi akun resmi Admin & Pustakawan, kategori dasar, rak dasar, dan kebijakan sekolah.
 */
(function () {
  const DEFAULT_CLEAN_DB = {
    school_profile: {
      name: 'SMA Negeri 1 Nusantara',
      npsn: '20532145',
      address: 'Jl. Pendidikan No. 45, Kota Nusantara',
      head_librarian: 'Siti Rahmawati, S.I.Pust.',
      head_nip: '19860412 201001 2 015'
    },
    users: [
      {
        user_id: 'usr_admin_01',
        school_id: 'sch_01',
        email: 'admin@siperpus.sch.id',
        password_hash: 'spw_f40961740b11',
        display_name: 'Administrator Sekolah',
        role: 'ADMIN_SEKOLAH',
        account_status: 'ACTIVE',
        member_id: 'mbr_01',
        member_number: 'ADM-2026-001',
        education_level: 'SMA',
        class_name: 'Tata Usaha',
        qr_token: 'QR-ADM-202601'
      },
      {
        user_id: 'usr_lib_01',
        school_id: 'sch_01',
        email: 'pustakawan@siperpus.sch.id',
        password_hash: 'spw_d0f5322df776',
        display_name: 'Petugas Pustakawan',
        role: 'PUSTAKAWAN',
        account_status: 'ACTIVE',
        member_id: 'mbr_02',
        member_number: 'PST-2026-002',
        education_level: 'SMA',
        class_name: 'Perpustakaan Pusat',
        qr_token: 'QR-PST-202602'
      }
    ],
    categories: [
      { category_id: 'cat_01', category_name: 'Sains & Matematika' },
      { category_id: 'cat_02', category_name: 'Sastra & Fiksi' },
      { category_id: 'cat_03', category_name: 'Sejarah & Budaya' },
      { category_id: 'cat_04', category_name: 'Teknologi & Informatika' },
      { category_id: 'cat_05', category_name: 'Ensiklopedia & Referensi' }
    ],
    racks: [
      { rack_id: 'rk_01', rack_code: 'RAK-A1', rack_name: 'Rak Umum Lt. 1' },
      { rack_id: 'rk_02', rack_code: 'RAK-B1', rack_name: 'Rak Sastra & Fiksi Lt. 1' },
      { rack_id: 'rk_03', rack_code: 'RAK-S1', rack_name: 'Rak Sains & Teknologi Lt. 2' },
      { rack_id: 'rk_04', rack_code: 'RAK-R1', rack_name: 'Rak Referensi & Ensiklopedia' }
    ],
    policies: {
      max_active_loans: 3,
      loan_duration_days: 7,
      max_renewals: 2,
      late_fee_per_day: 1000
    },
    books: [],
    loanRequests: [],
    reservations: [],
    loans: [],
    wishlists: [],
    reviews: [],
    challenges: [],
    announcements: [],
    notifications: []
  };

  const STORAGE_KEY = 'siperpus_mock_db_v4_clean';

  window.SiperpusMockDB = {
    STORAGE_KEY,
    get() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CLEAN_DB));
        return JSON.parse(JSON.stringify(DEFAULT_CLEAN_DB));
      }
      const parsed = JSON.parse(raw);
      if (!parsed.racks) parsed.racks = DEFAULT_CLEAN_DB.racks;
      if (!parsed.policies) parsed.policies = DEFAULT_CLEAN_DB.policies;
      if (!parsed.reservations) parsed.reservations = [];
      if (!parsed.school_profile) parsed.school_profile = DEFAULT_CLEAN_DB.school_profile;
      return parsed;
    },
    save(db) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      try {
        window.dispatchEvent(new CustomEvent('siperpus:db-changed'));
      } catch {
        // Abaikan
      }
    },
    reset() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CLEAN_DB));
      try {
        window.dispatchEvent(new CustomEvent('siperpus:db-changed'));
      } catch {
        // Abaikan
      }
      return this.get();
    }
  };
})();
