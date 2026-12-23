function freezeState(state) {
  return Object.freeze({
    ...state,
    items: Object.freeze([...state.items]),
    detail: state.detail ? Object.freeze({
      ...state.detail,
      versions: Object.freeze([...state.detail.versions]),
      audit: Object.freeze([...state.detail.audit])
    }) : null
  });
}

function assertDocument(document) {
  if (!document || typeof document.id !== "string" || !document.id.trim() ||
      !Number.isSafeInteger(document.version) || document.version < 1) {
    throw new TypeError("CMS workbench received an invalid document.");
  }
  return document;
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
    for (const listener of this.#listeners) listener();
    return this.#state;
  }

  async load(filters = this.#state.filters) {
    return this.#load(filters, false);
  }

  async #load(filters, allowDuringMutation) {
    if (this.#state.busyAction && !allowDuringMutation) {
      throw new Error("A CMS workbench operation is already in progress.");
    }
    const request = ++this.#listRequest;
    this.#commit({ status: "loading", error: null, filters: { ...filters } });
    try {
      const result = await this.#source.listAll(filters);
      if (request !== this.#listRequest) return this.#state;
      const selectedId = this.#state.selectedId && result.items.some((item) => item.id === this.#state.selectedId)
        ? this.#state.selectedId : result.items[0]?.id ?? null;
      this.#commit({ status: "ready", items: result.items.map(assertDocument), selectedId, detail: null, error: null });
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

  async #select(id, allowDuringMutation) {
    if (this.#state.busyAction && !allowDuringMutation) {
      throw new Error("A CMS workbench operation is already in progress.");
    }
    if (typeof id !== "string" || !id.trim()) throw new TypeError("A CMS document ID is required.");
    // A deliberate selection supersedes any collection request already in flight.
    // Otherwise an older filter response could replace the list underneath the new selection.
    this.#listRequest += 1;
    const request = ++this.#detailRequest;
    this.#commit({ selectedId: id, detail: null, error: null });
    try {
      const detail = await this.#source.loadDetail(id);
      if (request !== this.#detailRequest || this.#state.selectedId !== id) return this.#state;
      assertDocument(detail.document);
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
      const items = this.#state.items.map((item) => item.id === updated.id ? updated : item);
      this.#commit({ items, detail: null });
      await this.#select(updated.id, true);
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
