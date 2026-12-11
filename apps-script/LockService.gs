/**
 * LockService.gs — Penguncian transaksi kritis untuk mencegah double booking.
 */
var TxLock = {
  withLock: function (fn) {
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      return fn();
    } finally {
      lock.releaseLock();
    }
  }
};
