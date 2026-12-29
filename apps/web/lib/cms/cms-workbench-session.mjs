function deepFreeze(value, seen = new WeakSet()) {
  if (!value || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) deepFreeze(child, seen);
  return Object.freeze(value);
}

function freezeState(state) {
  return deepFreeze({
    ...state,
    items: [...state.items],
    detail: state.detail ? { ...state.detail, versions: [...state.detail.versions], audit: [...state.detail.audit] } : null,
    filters: { ...state.filters }
  });
}

function assertDocument(document) {
  if (!document || typeof document.id !== "string" || !document.id.trim() ||
      !Number.isSafeInteger(document.version) || document.version < 1) {
    throw new TypeError("CMS workbench received an invalid document.");
  }
  return document;
}

function assertDetail(detail, expectedId) {
  if (!detail || typeof detail !== "object" || Array.isArray(detail) ||
      !Array.isArray(detail.versions) || !Array.isArray(detail.audit)) {
    throw new TypeError("CMS workbench received malformed document history.");
  }
  const document = assertDocument(detail.document);
  if (document.id !== expectedId) throw new TypeError("CMS workbench returned a detail for a different document.");
  return detail;
}

/**
 * Stateful, framework-neutral session for a remote CMS workbench.
 * It never falls back to demo data or local storage when the API fails.
 */
export class CmsWorkbenchSession {
  #source;
  #listeners = new Set();
  #listRequest = 0;
  #detailRequest = 0;
  #state = freezeState({
    status: "idle", items: [], selectedId: null, detail: null,
    error: null, busyAction: null, filters: {}
  });

  constructor({ dataSource } = {}) {
    const required = ["listAll", "loadDetail", "createDraft", "importDrafts", "saveDraft",
      "submitForReview", "withdrawFromReview", "publish", "archive", "restoreArchived", "restoreVersion"];
    if (!dataSource || required.some((name) => typeof dataSource[name] !== "function")) {
      throw new TypeError("A complete remote CMS workbench data source is required.");
    }
    this.#source = dataSource;
  }

  getSnapshot = () => this.#state;

  subscribe = (listener) => {
    if (typeof listener !== "function") throw new TypeError("A workbench listener is required.");
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  #commit(patch) {
    this.#state = freezeState({ ...this.#state, ...patch });
    // Keep a faulty observer from interrupting state transitions or other subscribers.
    for (const listener of this.#listeners) {
      try { listener(); } catch { /* isolate external-store subscribers */ }
    }
    return this.#state;
  }

  async listAll(filters = {}) {
    if (this.#state.busyAction) throw new Error("A CMS workbench operation is already in progress.");
    if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
      throw new TypeError("CMS workbench filters must be an object.");
    }
    const result = await this.#source.listAll(filters);
    if (!result || typeof result !== "object" || !Array.isArray(result.items)) {
      throw new TypeError("CMS workbench received a malformed content list.");
    }
    const items = result.items.map(assertDocument);
    const ids = new Set();
    for (const item of items) {
      if (ids.has(item.id)) throw new TypeError("CMS workbench received duplicate content identifiers.");
      ids.add(item.id);
    }
    return Object.freeze({ ...result, items: Object.freeze(items) });
  }

  async load(filters = this.#state.filters) {
    return this.#load(filters, false);
  }

  async #load(filters, allowDuringMutation) {
    if (this.#state.busyAction && !allowDuringMutation) {
      throw new Error("A CMS workbench operation is already in progress.");
    }
    if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
      throw new TypeError("CMS workbench filters must be an object.");
    }
    const request = ++this.#listRequest;
    this.#commit({ status: "loading", error: null, filters: { ...filters } });
    try {
      const result = await this.#source.listAll(filters);
      if (request !== this.#listRequest) return this.#state;
      if (!result || typeof result !== "object" || !Array.isArray(result.items)) {
        throw new TypeError("CMS workbench received a malformed content list.");
      }
      const items = result.items.map(assertDocument);
      const ids = new Set();
      for (const item of items) {
        if (ids.has(item.id)) throw new TypeError("CMS workbench received duplicate content identifiers.");
        ids.add(item.id);
      }
      const selectedId = this.#state.selectedId && items.some((item) => item.id === this.#state.selectedId)
        ? this.#state.selectedId : items[0]?.id ?? null;
      this.#commit({ status: "ready", items, selectedId, detail: null, error: null });
      if (selectedId) await this.#select(selectedId, true);
      return this.#state;
    } catch (error) {
      if (request === this.#listRequest) this.#commit({ status: "error", error });
      throw error;
    }
  }

  async select(id) {
    return this.#select(id, false);
  }

  /** Fetch the latest server snapshot without replacing the editor's current base or local draft. */
  async fetchLatestDetail(id) {
    if (typeof id !== "string" || !id.trim()) throw new TypeError("A CMS document ID is required.");
    return assertDetail(await this.#source.loadDetail(id), id);
  }

  async #select(id, allowDuringMutation, { preserveDetail = false } = {}) {
    if (this.#state.busyAction && !allowDuringMutation) {
      throw new Error("A CMS workbench operation is already in progress.");
    }
    if (typeof id !== "string" || !id.trim()) throw new TypeError("A CMS document ID is required.");
    // A deliberate selection supersedes any collection request already in flight.
    // Otherwise an older filter response could replace the list underneath the new selection.
    this.#listRequest += 1;
    const request = ++this.#detailRequest;
    const retainedDetail = preserveDetail && this.#state.detail?.document?.id === id ? this.#state.detail : null;
    // Selecting a document cancels any in-flight list read. Do not leave the
    // external store stuck in "loading" after that superseded request resolves.
    const status = this.#state.status === "loading"
      ? (this.#state.items.length > 0 ? "ready" : "idle")
      : this.#state.status;
    this.#commit({ status, selectedId: id, detail: retainedDetail, error: null });
    try {
      const detail = assertDetail(await this.#source.loadDetail(id), id);
      if (request !== this.#detailRequest || this.#state.selectedId !== id) return this.#state;
      this.#commit({ detail, error: null });
      return this.#state;
    } catch (error) {
      if (request === this.#detailRequest) this.#commit({ error });
      throw error;
    }
  }

  async createDraft(document, options) {
    return this.#mutate("create", async () => {
      const created = assertDocument(await this.#source.createDraft(document, options));
      const items = [created, ...this.#state.items.filter((item) => item.id !== created.id)];
      this.#commit({ items, selectedId: created.id, detail: null });
      await this.#select(created.id, true);
      return created;
    });
  }

  async importDrafts(documents, options) {
    return this.#mutate("import", async () => {
      const result = await this.#source.importDrafts(documents, options);
      await this.#load(this.#state.filters, true);
      return result;
    });
  }

  async reorder(type, ids, options) {
    if (typeof this.#source.reorder !== "function") throw new Error("This CMS data source does not support manual ordering.");
    if (!["project", "article"].includes(type) || !Array.isArray(ids) || ids.length < 1 || ids.length > 500 ||
        ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length) {
      throw new TypeError("A supported CMS collection and a unique ordered ID list are required.");
    }
    return this.#mutate("reorder", async () => {
      const result = await this.#source.reorder(type, ids, options);
      if (!result || result.type !== type || !Array.isArray(result.ids) ||
          result.ids.length !== ids.length || result.ids.some((id, index) => id !== ids[index])) {
        throw new TypeError("CMS ordering returned a mismatched result.");
      }
      await this.#load(this.#state.filters, true);
      return result;
    });
  }

  async saveDraft(patch, options) { return this.#applySelected("save", "saveDraft", [patch, options]); }
  async submitForReview(options) { return this.#applySelected("review", "submitForReview", [options]); }
  async withdrawFromReview(options) { return this.#applySelected("withdraw", "withdrawFromReview", [options]); }
  async publish(options) { return this.#applySelected("publish", "publish", [options]); }
  async archive(options) { return this.#applySelected("archive", "archive", [options]); }
  async restoreArchived(options) { return this.#applySelected("restore", "restoreArchived", [options]); }
  async restoreVersion(sourceVersion, options) { return this.#applySelected("restore-version", "restoreVersion", [sourceVersion, options]); }

  async #applySelected(action, method, args) {
    const current = this.#state.detail?.document;
    if (!current) throw new Error("Select a document before changing CMS content.");
    return this.#mutate(action, async () => {
      const updated = assertDocument(await this.#source[method](current, ...args));
      if (updated.id !== current.id || updated.version <= current.version) {
        throw new TypeError("CMS mutation returned an invalid document identity or version.");
      }
      const items = this.#state.items.map((item) => item.id === updated.id ? updated : item);
      const priorDetail = this.#state.detail;
      // The write is confirmed remotely. Keep it visible even if refreshing history fails.
      this.#commit({
        items,
        selectedId: updated.id,
        detail: priorDetail ? { ...priorDetail, document: updated } : { document: updated, versions: [], audit: [] }
      });
      try {
        await this.#select(updated.id, true, { preserveDetail: true });
      } catch {
        // The confirmed document remains visible; the refresh error is retained in state.
      }
      return updated;
    });
  }

  async #mutate(action, operation) {
    if (this.#state.busyAction) throw new Error("A CMS workbench operation is already in progress.");
    // Any reads started before this write must not overwrite its committed state.
    this.#listRequest += 1;
    this.#detailRequest += 1;
    this.#commit({ busyAction: action, error: null });
    try {
      return await operation();
    } catch (error) {
      this.#commit({ error });
      throw error;
    } finally {
      this.#commit({ busyAction: null });
    }
  }
}
