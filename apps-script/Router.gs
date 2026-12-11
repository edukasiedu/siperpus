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

    // Endpoint Publik
    if (action === 'auth.login') {
      res = AuthService.login(payload);
    } else if (action === 'auth.register') {
      res = AuthService.register(payload);
    } else if (action === 'catalog.list') {
      res = BookService.list(payload);
    } else if (action === 'catalog.detail') {
      res = BookService.detail(payload);
    } else {
      // Endpoint Privat (Wajib Token Valid)
      var claims = Authz.requireAuth(body.token);
      if (action === 'books.create') res = BookService.create(claims, payload);
      else if (action === 'books.update') res = BookService.update(claims, payload);
      else if (action === 'books.archive') res = BookService.archive(claims, payload);
      else if (action === 'copies.add') res = BookService.addCopy(claims, payload);
      else if (action === 'loans.request') res = LoanService.requestLoan(claims, payload);
      else if (action === 'loans.approveRequest') res = LoanService.approveRequest(claims, payload);
      else if (action === 'loans.returnCopy') res = LoanService.returnCopy(claims, payload);
      else if (action === 'members.list') res = MemberService.list(claims);
      else if (action === 'members.approve') res = MemberService.approve(claims, payload);
      else return ApiResponse.error('UNKNOWN_ACTION', 'Endpoint tidak dikenali.');
    }

    if (res && res.error) return ApiResponse.error(res.error[0], res.error[1]);
    return ApiResponse.ok(res.data, res.meta);
  } catch (err) {
    if (err && err.code) return ApiResponse.error(err.code, err.message);
    return ApiResponse.error('SERVER_ERROR', 'Terjadi kesalahan pada server.');
  }
}
