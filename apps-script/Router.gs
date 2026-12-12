/**
 * Router.gs — Entry point Web App Apps Script (doGet & doPost)
 */
function doGet() {
  return ApiResponse.ok({ service: 'SIPERPUS API', status: 'ONLINE' });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = body.action || '';
    var payload = body.payload || {};
    var res;

    // Endpoint Publik (token opsional untuk detail buku)
    if (action === 'auth.login') {
      res = AuthService.login(payload);
    } else if (action === 'auth.register') {
      res = AuthService.register(payload);
    } else if (action === 'catalog.list') {
      res = BookService.list(payload);
    } else if (action === 'catalog.detail') {
      var optClaims = body.token ? AuthService.verifyToken(body.token) : null;
      res = BookService.detail(payload, optClaims);
    } else if (action === 'policies.get') {
      res = SettingsService.getPolicies();
    } else {
      // Endpoint Privat (Wajib Token Valid)
      var claims = Authz.requireAuth(body.token);
      if (action === 'books.create') res = BookService.create(claims, payload);
      else if (action === 'books.update') res = BookService.update(claims, payload);
      else if (action === 'books.archive') res = BookService.archive(claims, payload);
      else if (action === 'copies.add') res = BookService.addCopy(claims, payload);
      else if (action === 'copies.delete') res = BookService.deleteCopy(claims, payload);
      else if (action === 'categories.create') res = BookService.createCategory(claims, payload);
      else if (action === 'categories.update') res = BookService.updateCategory(claims, payload);
      else if (action === 'categories.delete') res = BookService.deleteCategory(claims, payload);
      else if (action === 'racks.create') res = BookService.createRack(claims, payload);
      else if (action === 'racks.update') res = BookService.updateRack(claims, payload);
      else if (action === 'racks.delete') res = BookService.deleteRack(claims, payload);
      else if (action === 'loans.directBorrow') res = LoanService.directBorrow(claims, payload);
      else if (action === 'loans.directBorrowBatch') res = LoanService.directBorrowBatch(claims, payload);
      else if (action === 'reviews.add') res = BookService.addReview(claims, payload);
      else if (action === 'wishlist.toggle') res = MemberService.toggleWishlist(claims, payload);
      else if (action === 'loans.request') res = LoanService.requestLoan(claims, payload);
      else if (action === 'loans.approveRequest') res = LoanService.approveRequest(claims, payload);
      else if (action === 'loans.returnCopy') res = LoanService.returnCopy(claims, payload);
      else if (action === 'loans.renew') res = LoanService.renew(claims, payload);
      else if (action === 'fines.list') res = LoanService.listFines(claims);
      else if (action === 'fines.markPaid') res = LoanService.markFinePaid(claims, payload);
      else if (action === 'clearance.check') res = LoanService.checkClearance(claims, payload);
      else if (action === 'reservations.list') res = LoanService.listReservations(claims);
      else if (action === 'reservations.create') res = LoanService.createReservation(claims, payload);
      else if (action === 'reservations.cancel') res = LoanService.cancelReservation(claims, payload);
      else if (action === 'reservations.promote') res = LoanService.promoteReservation(claims, payload);
      else if (action === 'scanner.lookup') res = LoanService.scannerLookup(claims, payload);
      else if (action === 'notifications.sendReminder') res = LoanService.sendReminder(claims, payload);
      else if (action === 'members.list') res = MemberService.list(claims);
      else if (action === 'members.approve') res = MemberService.approve(claims, payload);
      else if (action === 'policies.update') res = SettingsService.updatePolicies(claims, payload);
      else if (action === 'announcements.create') res = SettingsService.createAnnouncement(claims, payload);
      else if (action === 'announcements.delete') res = SettingsService.deleteAnnouncement(claims, payload);
      else if (action === 'dashboard.summary') res = SettingsService.dashboardSummary(claims);
      else return ApiResponse.error('UNKNOWN_ACTION', 'Endpoint "' + action + '" tidak dikenali.');
    }

    if (res && res.error) return ApiResponse.error(res.error[0], res.error[1]);
    return ApiResponse.ok(res.data, res.meta);
  } catch (err) {
    if (err && err.code) return ApiResponse.error(err.code, err.message);
    return ApiResponse.error('SERVER_ERROR', 'Terjadi kesalahan pada server: ' + (err && err.message ? err.message : err));
  }
}
