/**
 * DriveService.gs — Penyimpanan Sampul Buku & File PDF Buku Digital di Google Drive
 */
var DriveService = {
  getOrCreateSubfolder: function (folderName) {
    var rootId = getProp_('DRIVE_ROOT_FOLDER_ID');
    var root = rootId ? DriveApp.getFolderById(rootId) : DriveApp.getRootFolder();
    var folders = root.getFoldersByName(folderName);
    if (folders.hasNext()) return folders.next();
    return root.createFolder(folderName);
  },

  uploadBase64: function (folderName, fileName, dataUrl, isPublicView) {
    if (!dataUrl || dataUrl.indexOf('base64,') === -1) return '';
    var parts = dataUrl.split('base64,');
    var mimeMatch = parts[0].match(/data:([^;]+);/);
    var mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    var bytes = Utilities.base64Decode(parts[1]);
    var blob = Utilities.newBlob(bytes, mimeType, fileName);
    var folder = this.getOrCreateSubfolder(folderName);
    var file = folder.createFile(blob);
    if (isPublicView) {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } else {
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    }
    return file.getId();
  },

  readAsDataUrl: function (fileId) {
    if (!fileId) return '';
    try {
      var file = DriveApp.getFileById(fileId);
      var blob = file.getBlob();
      var b64 = Utilities.base64Encode(blob.getBytes());
      return 'data:' + blob.getContentType() + ';base64,' + b64;
    } catch (e) {
      return '';
    }
  }
};
