/**
 * DriveService.gs — Penyimpanan Sampul Buku & File PDF Buku Digital di Google Drive (Privat)
 */
var DriveService = {
  getOrCreateSubfolder: function (folderName) {
    var rootId = getProp_('DRIVE_ROOT_FOLDER_ID');
    var root = rootId ? DriveApp.getFolderById(rootId) : DriveApp.getRootFolder();
    var folders = root.getFoldersByName(folderName);
    if (folders.hasNext()) return folders.next();
    return root.createFolder(folderName);
  },

  uploadBase64: function (folderName, fileName, dataUrl) {
    if (!dataUrl || dataUrl.indexOf('base64,') === -1) return '';
    var parts = dataUrl.split('base64,');
    var mimeMatch = parts[0].match(/data:([^;]+);/);
    var mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    var bytes = Utilities.base64Decode(parts[1]);
    var blob = Utilities.newBlob(bytes, mimeType, fileName);
    var folder = this.getOrCreateSubfolder(folderName);
    var file = folder.createFile(blob);
    // Pastikan akses tetap privat untuk materi digital (Section 4.11 & 11.3)
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    return file.getId();
  }
};
