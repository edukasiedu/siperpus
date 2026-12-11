/**
 * SetupSchema.gs — Inisialisasi idempotent seluruh worksheet & header Google Spreadsheet (Section 9)
 * Jalankan fungsi setupSiperpusSchema() sekali dari editor Apps Script.
 */
function setupSiperpusSchema() {
  var ss = Repo.getSpreadsheet();
  var schema = {
    Schools: ['school_id', 'school_code', 'school_name', 'address', 'logo_file_id', 'timezone', 'status', 'created_at', 'updated_at'],
    Users: ['user_id', 'school_id', 'email', 'phone', 'password_hash', 'password_salt', 'display_name', 'role', 'account_status', 'email_verified_at', 'last_login_at', 'created_at', 'updated_at'],
    Members: ['member_id', 'user_id', 'school_id', 'member_number', 'full_name', 'member_type', 'education_level', 'class_name', 'department', 'identity_number_ref', 'qr_token_hash', 'join_date', 'valid_until', 'approval_status', 'created_at', 'updated_at'],
    Books: ['book_id', 'school_id', 'isbn', 'title', 'subtitle', 'author', 'publisher', 'publication_year', 'edition', 'language', 'category_id', 'recommended_level', 'description', 'keywords', 'cover_file_id', 'book_format', 'catalog_status', 'created_at', 'updated_at'],
    BookCopies: ['copy_id', 'school_id', 'book_id', 'inventory_code', 'barcode_value', 'qr_token_hash', 'rack_id', 'acquisition_date', 'condition_status', 'availability_status', 'notes', 'created_at', 'updated_at'],
    Categories: ['category_id', 'school_id', 'category_name', 'description', 'parent_category_id', 'status', 'created_at', 'updated_at'],
    Racks: ['rack_id', 'school_id', 'rack_code', 'rack_name', 'location_description', 'status'],
    LoanRequests: ['request_id', 'school_id', 'member_id', 'book_id', 'requested_at', 'status', 'reviewed_by', 'reviewed_at', 'review_note', 'expires_at', 'created_at', 'updated_at'],
    Loans: ['loan_id', 'school_id', 'request_id', 'member_id', 'copy_id', 'loaned_at', 'due_at', 'returned_at', 'loan_status', 'renewal_count', 'processed_by', 'created_at', 'updated_at'],
    Returns: ['return_id', 'school_id', 'loan_id', 'returned_at', 'condition_on_return', 'condition_note', 'processed_by', 'created_at'],
    Policies: ['policy_id', 'school_id', 'member_type', 'education_level', 'max_active_loans', 'loan_duration_days', 'max_renewals', 'renewal_duration_days', 'pickup_window_hours', 'late_fee_per_day', 'grace_period_days', 'active', 'updated_at'],
    Notifications: ['notification_id', 'school_id', 'user_id', 'channel', 'notification_type', 'title', 'message', 'related_entity_type', 'related_entity_id', 'scheduled_at', 'sent_at', 'delivery_status', 'deduplication_key', 'read_at', 'created_at'],
    Wishlists: ['wishlist_id', 'school_id', 'member_id', 'book_id', 'created_at'],
    Reviews: ['review_id', 'school_id', 'member_id', 'book_id', 'rating', 'review_text', 'moderation_status', 'moderated_by', 'moderated_at', 'created_at', 'updated_at'],
    Challenges: ['challenge_id', 'school_id', 'challenge_name', 'description', 'start_date', 'end_date', 'target_books', 'eligible_member_types', 'eligible_levels', 'leaderboard_enabled', 'status', 'created_at', 'updated_at'],
    ChallengeProgress: ['progress_id', 'school_id', 'challenge_id', 'member_id', 'completed_books', 'progress_updated_at', 'badge_code', 'created_at', 'updated_at'],
    DigitalResources: ['resource_id', 'school_id', 'book_id', 'file_id', 'file_name', 'mime_type', 'access_mode', 'license_note', 'uploaded_by', 'status', 'created_at', 'updated_at'],
    Announcements: ['announcement_id', 'school_id', 'title', 'content', 'audience', 'publish_at', 'expire_at', 'status', 'created_by', 'created_at', 'updated_at'],
    AuditLogs: ['log_id', 'school_id', 'actor_user_id', 'action', 'entity_type', 'entity_id', 'request_id', 'result', 'created_at'],
    SystemConfig: ['config_key', 'config_value', 'description', 'updated_by', 'updated_at']
  };

  for (var name in schema) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(schema[name]);
      sheet.setFrozenRows(1);
    }
  }
}
