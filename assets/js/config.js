/**
 * Konfigurasi Publik Frontend SIPERPUS
 * Catatan Keamanan: Jangan pernah menaruh secret/kredensial di file ini.
 */
window.SIPERPUS_CONFIG = {
  APP_NAME: 'SIPERPUS',
  SCHOOL_NAME: 'Perpustakaan Terpadu Nusantara',
  USE_MOCK_DATA: false, // Ubah ke false setelah API_BASE_URL Apps Script siap
  API_BASE_URL: 'https://script.google.com/macros/s/AKfycbzHHut3HR9xfp7vomXoqPG7agztroZJkONOHu2PM1-w8B_G069FtzKxxnjXWZNknVdT/exec',  
  TIMEZONE: 'Asia/Jakarta',
  DEFAULT_PAGE_SIZE: 12,
  SESSION_STORAGE_KEY: 'siperpus_session_v1',
  ROLES: {
    SUPER_ADMIN: 'SUPER_ADMIN',
    ADMIN_SEKOLAH: 'ADMIN_SEKOLAH',
    PUSTAKAWAN: 'PUSTAKAWAN',
    SISWA: 'SISWA',
    GURU: 'GURU'
  },
  ACCOUNT_STATUS: {
    PENDING_VERIFICATION: 'PENDING_VERIFICATION',
    PENDING_APPROVAL: 'PENDING_APPROVAL',
    ACTIVE: 'ACTIVE',
    REJECTED: 'REJECTED',
    SUSPENDED: 'SUSPENDED',
    INACTIVE: 'INACTIVE'
  }
};
