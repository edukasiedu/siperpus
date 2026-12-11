/**
 * SpreadsheetRepository.gs — Lapisan abstraksi baca/tulis Google Sheets (batch read/write).
 * Memudahkan migrasi ke database relasional tanpa mengubah logika bisnis.
 */
var Repo = {
  getSpreadsheet: function () {
    var id = getProp_('SPREADSHEET_ID');
    if (!id) throw new Error('SPREADSHEET_ID belum diatur di Script Properties.');
    return SpreadsheetApp.openById(id);
  },

  findAll: function (sheetName, filterFn) {
    var sheet = this.getSpreadsheet().getSheetByName(sheetName);
    if (!sheet) return [];
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return [];
    var headers = values[0];
    var rows = [];
    for (var i = 1; i < values.length; i++) {
      var obj = {};
      for (var j = 0; j < headers.length; j++) {
        obj[headers[j]] = values[i][j];
      }
      obj._rowIndex = i + 1;
      if (!filterFn || filterFn(obj)) rows.push(obj);
    }
    return rows;
  },

  insert: function (sheetName, record) {
    var sheet = this.getSpreadsheet().getSheetByName(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var row = headers.map(function (h) {
      return record[h] !== undefined ? record[h] : '';
    });
    sheet.appendRow(row);
    return record;
  },

  updateById: function (sheetName, idCol, idVal, patch) {
    var sheet = this.getSpreadsheet().getSheetByName(sheetName);
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return false;
    var headers = values[0];
    var idIdx = headers.indexOf(idCol);
    if (idIdx === -1) return false;

    for (var i = 1; i < values.length; i++) {
      if (String(values[i][idIdx]) === String(idVal)) {
        for (var key in patch) {
          var colIdx = headers.indexOf(key);
          if (colIdx !== -1) values[i][colIdx] = patch[key];
        }
        sheet.getRange(i + 1, 1, 1, headers.length).setValues([values[i]]);
        return true;
      }
    }
    return false;
  }
};
