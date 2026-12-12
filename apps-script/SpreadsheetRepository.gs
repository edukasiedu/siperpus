/**
 * SpreadsheetRepository.gs — Lapisan abstraksi baca/tulis Google Sheets (batch read/write).
 * Mendukung auto-create sheet, auto-append kolom baru, update aman, dan hapus baris permanen.
 */
var Repo = {
  getSpreadsheet: function () {
    var id = getProp_('SPREADSHEET_ID');
    if (!id) throw new Error('SPREADSHEET_ID belum diatur di Script Properties.');
    return SpreadsheetApp.openById(id);
  },

  ensureSheet: function (sheetName, defaultHeaders) {
    var ss = this.getSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      if (defaultHeaders && defaultHeaders.length) {
        sheet.appendRow(defaultHeaders);
        sheet.setFrozenRows(1);
        SpreadsheetApp.flush();
      }
    }
    return sheet;
  },

  ensureColumns: function (sheetName, colNames) {
    var sheet = this.ensureSheet(sheetName, colNames);
    var lastCol = sheet.getLastColumn();
    var headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    var added = false;
    for (var i = 0; i < colNames.length; i++) {
      if (headers.indexOf(colNames[i]) === -1) {
        headers.push(colNames[i]);
        added = true;
      }
    }
    if (added) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      SpreadsheetApp.flush();
    }
    return sheet;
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
    var keys = Object.keys(record);
    var sheet = this.ensureColumns(sheetName, keys);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var row = headers.map(function (h) {
      return record[h] !== undefined ? record[h] : '';
    });
    sheet.appendRow(row);
    SpreadsheetApp.flush();
    return record;
  },

  updateById: function (sheetName, idCol, idVal, patch) {
    var patchKeys = Object.keys(patch || {});
    var sheet = this.ensureColumns(sheetName, [idCol].concat(patchKeys));
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return false;
    var headers = values[0];
    var idIdx = headers.indexOf(idCol);
    if (idIdx === -1) return false;

    for (var i = 1; i < values.length; i++) {
      if (String(values[i][idIdx]).trim() === String(idVal).trim()) {
        var row = [];
        for (var c = 0; c < headers.length; c++) {
          row[c] = values[i][c] !== undefined ? values[i][c] : '';
        }
        for (var key in patch) {
          var colIdx = headers.indexOf(key);
          if (colIdx !== -1) row[colIdx] = patch[key];
        }
        sheet.getRange(i + 1, 1, 1, headers.length).setValues([row]);
        SpreadsheetApp.flush();
        return true;
      }
    }
    return false;
  },

  deleteById: function (sheetName, idCol, idVal) {
    var sheet = this.getSpreadsheet().getSheetByName(sheetName);
    if (!sheet) return false;
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return false;
    var headers = values[0];
    var idIdx = headers.indexOf(idCol);
    if (idIdx === -1) return false;

    for (var i = values.length - 1; i >= 1; i--) {
      if (String(values[i][idIdx]).trim() === String(idVal).trim()) {
        sheet.deleteRow(i + 1);
        SpreadsheetApp.flush();
        return true;
      }
    }
    return false;
  },

  deleteAllByCol: function (sheetName, colName, val) {
    var sheet = this.getSpreadsheet().getSheetByName(sheetName);
    if (!sheet) return 0;
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return 0;
    var headers = values[0];
    var colIdx = headers.indexOf(colName);
    if (colIdx === -1) return 0;

    var count = 0;
    for (var i = values.length - 1; i >= 1; i--) {
      if (String(values[i][colIdx]).trim() === String(val).trim()) {
        sheet.deleteRow(i + 1);
        count++;
      }
    }
    if (count > 0) SpreadsheetApp.flush();
    return count;
  }
};
