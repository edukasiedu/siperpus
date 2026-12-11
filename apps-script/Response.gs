/**
 * Response.gs — Format JSON envelope standar sesuai Section 8.5
 */
var ApiResponse = {
  ok: function (data, meta) {
    var payload = {
      success: true,
      data: data || {},
      meta: Object.assign({ requestId: 'req_' + Utilities.getUuid().slice(0, 8) }, meta || {}),
      error: null
    };
    return ContentService.createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  },

  error: function (code, message) {
    var payload = {
      success: false,
      data: null,
      meta: { requestId: 'req_' + Utilities.getUuid().slice(0, 8) },
      error: { code: code || 'INTERNAL_ERROR', message: message || 'Terjadi kesalahan.' }
    };
    return ContentService.createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  }
};
