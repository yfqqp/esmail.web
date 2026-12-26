/** Synchronous, per-workbench upload lock and idempotency ledger. */
export function createMediaUploadSession() {
  let uploadingId = null;
  const uploadedIds = new Set();
  return Object.freeze({
    begin(id) {
      if (typeof id !== "string" || !id || uploadingId !== null || uploadedIds.has(id)) return false;
      uploadingId = id;
      return true;
    },
    complete(id) {
      if (uploadingId !== id) return false;
      uploadingId = null;
      uploadedIds.add(id);
      return true;
    },
    fail(id) {
      if (uploadingId !== id) return false;
      uploadingId = null;
      return true;
    },
    remove(id) {
      if (uploadingId === id) return false;
      uploadedIds.delete(id);
      return true;
    },
    clear() {
      if (uploadingId !== null) return false;
      uploadedIds.clear();
      return true;
    },
    isBusy() { return uploadingId !== null; },
    isUploading(id) { return uploadingId === id; },
    hasUploaded(id) { return uploadedIds.has(id); }
  });
}
