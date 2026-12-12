/**
 * Config.gs — Konstanta aplikasi & konfigurasi Script Properties
 */
var CONFIG = {
  TIMEZONE: 'Asia/Jakarta',
  TOKEN_TTL_SECONDS: 60 * 60 * 12, // 12 jam
  SHEETS: {
    SCHOOLS: 'Schools',
    USERS: 'Users',
    MEMBERS: 'Members',
    BOOKS: 'Books',
    BOOK_COPIES: 'BookCopies',
    CATEGORIES: 'Categories',
    RACKS: 'Racks',
    LOAN_REQUESTS: 'LoanRequests',
    LOANS: 'Loans',
    RETURNS: 'Returns',
    POLICIES: 'Policies',
    NOTIFICATIONS: 'Notifications',
    WISHLISTS: 'Wishlists',
    REVIEWS: 'Reviews',
    RESERVATIONS: 'Reservations',
    CHALLENGES: 'Challenges',
    CHALLENGE_PROGRESS: 'ChallengeProgress',
    DIGITAL_RESOURCES: 'DigitalResources',
    ANNOUNCEMENTS: 'Announcements',
    AUDIT_LOGS: 'AuditLogs',
    SYSTEM_CONFIG: 'SystemConfig'
  },
  ROLES: {
    SUPER_ADMIN: 'SUPER_ADMIN',
    ADMIN_SEKOLAH: 'ADMIN_SEKOLAH',
    PUSTAKAWAN: 'PUSTAKAWAN',
    SISWA: 'SISWA',
    GURU: 'GURU'
  }
};

function getProp_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}
