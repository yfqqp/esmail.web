export function createEditorSyncGate() {
  let generation = 0;
  let activeSlug = null;
  let ready = false;
  return Object.freeze({
    begin(slug) {
      if (typeof slug !== "string" || !slug) throw new TypeError("A page slug is required.");
      generation += 1;
      activeSlug = slug;
      ready = false;
      return generation;
    },
    markReady(token) {
      if (token !== generation || activeSlug === null) return false;
      ready = true;
      return true;
    },
    capture(slug) {
      return ready && activeSlug === slug ? generation : null;
    },
    isCurrent(slug, token) {
      return token === generation && activeSlug === slug;
    },
    isReady(slug) {
      return ready && activeSlug === slug;
    },
    invalidateIfCurrent(slug, token) {
      if (token !== generation || activeSlug !== slug) return false;
      generation += 1;
      activeSlug = null;
      ready = false;
      return true;
    }
  });
}

/** Decide whether a local draft can safely continue syncing against a remote page. */
export function reconcileEditorVersions(localDocument, remoteDocument) {
  if (!remoteDocument || !Number.isSafeInteger(remoteDocument.version) || remoteDocument.version < 1) {
    throw new TypeError("A valid remote page version is required.");
  }
  if (!localDocument) return "use-remote";
  if (!Number.isSafeInteger(localDocument.version) || localDocument.version < 1 ||
      typeof localDocument.snapshot !== "string" || typeof remoteDocument.snapshot !== "string") {
    throw new TypeError("Valid local and remote page snapshots are required.");
  }
  if (localDocument.version < remoteDocument.version) return "remote-ahead";
  if (localDocument.version === remoteDocument.version) {
    return localDocument.snapshot === remoteDocument.snapshot ? "identical" : "same-version-conflict";
  }
  return "local-ahead";
}
