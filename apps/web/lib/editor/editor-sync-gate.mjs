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
