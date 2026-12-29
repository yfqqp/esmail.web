const CONTENT_TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const STATUSES = new Set(["draft", "review", "published", "archived"]);
const LOCALES = new Set(["ar", "en", "ru"]);
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

function assertClient(client) {
  const methods = ["list", "get", "versions", "audit", "createDraft", "importDrafts", "saveDraft", "submitForReview", "withdrawFromReview", "publish", "archive", "restoreArchived", "restoreVersion"];
  if (!client || methods.some((method) => typeof client[method] !== "function")) {
    throw new TypeError("A complete CMS API client is required.");
  }
}

function assertId(id) {
  if (typeof id !== "string" || !id.trim() || id.length > 128) throw new TypeError("A valid CMS document ID is required.");
}
function assertVersion(version, name = "expectedVersion") {
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError(name + " must be a positive safe integer.");
}
function assertDocument(document, label = "CMS API") {
  if (!document || typeof document !== "object" || Array.isArray(document) ||
      typeof document.id !== "string" || !document.id.trim() ||
      !Number.isSafeInteger(document.version) || document.version < 1) {
    throw new TypeError(label + " returned a malformed content document.");
  }
  return document;
}
const AUDIT_ACTIONS = new Set(["created", "updated", "submitted_for_review", "published", "archived", "restored"]);

function assertVersionRecord(record, resourceId) {
  if (!record || typeof record !== "object" || Array.isArray(record) ||
      typeof record.id !== "string" || !record.id.trim() || record.id.length > 128 ||
      record.resourceId !== resourceId ||
      !Number.isSafeInteger(record.version) || record.version < 1 ||
      !record.snapshot || typeof record.snapshot !== "object" || Array.isArray(record.snapshot) ||
      record.snapshot.id !== resourceId || record.snapshot.version !== record.version ||
      typeof record.createdAt !== "string" || !Number.isFinite(Date.parse(record.createdAt)) ||
      typeof record.createdBy !== "string" || !record.createdBy.trim() || record.createdBy.length > 128) {
    throw new TypeError("CMS API returned a malformed or mismatched content version record.");
  }
  assertDocument(record.snapshot, "CMS version snapshot");
  return record;
}

function assertAuditRecord(record, resourceId) {
  if (!record || typeof record !== "object" || Array.isArray(record) ||
      typeof record.id !== "string" || !record.id.trim() || record.id.length > 128 ||
      typeof record.actorId !== "string" || !record.actorId.trim() || record.actorId.length > 128 ||
      !AUDIT_ACTIONS.has(record.action) || record.resourceType !== "content" ||
      record.resourceId !== resourceId ||
      !(record.previousVersion === 0 || (Number.isSafeInteger(record.previousVersion) && record.previousVersion >= 1)) ||
      !Number.isSafeInteger(record.nextVersion) || record.nextVersion < 1 ||
      record.nextVersion !== record.previousVersion + 1 ||
      (record.action === "created" && (record.previousVersion !== 0 || record.nextVersion !== 1)) ||
      (record.action !== "created" && record.previousVersion < 1) ||
      typeof record.occurredAt !== "string" || !Number.isFinite(Date.parse(record.occurredAt)) ||
      typeof record.requestId !== "string" || !/^[a-zA-Z0-9._:-]{8,128}$/.test(record.requestId) ||
      (record.metadata !== undefined && (!record.metadata || typeof record.metadata !== "object" || Array.isArray(record.metadata) ||
        Object.keys(record.metadata).length > 20 ||
        Object.entries(record.metadata).some(([key, value]) => !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key) ||
          !["string", "number", "boolean"].includes(typeof value) ||
          (typeof value === "number" && !Number.isFinite(value)) || (typeof value === "string" && value.length > 500))))) {
    throw new TypeError("CMS API returned a malformed or mismatched content audit record.");
  }
  return record;
}

function assertPage(page) {
  if (!page || typeof page !== "object" || !Array.isArray(page.items) ||
      (page.nextCursor !== null && page.nextCursor !== undefined && (typeof page.nextCursor !== "string" || !/^(0|[1-9]\d{0,8})$/.test(page.nextCursor))) ||
      (page.total !== undefined && (!Number.isSafeInteger(page.total) || page.total < 0))) {
    throw new TypeError("CMS API returned a malformed content page.");
  }
  for (const item of page.items) assertDocument(item);
  return page;
}
function assertFilters(filters = {}) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters)) throw new TypeError("CMS filters must be an object.");
  const allowed = new Set(["type", "status", "locale", "search"]);
  for (const key of Object.keys(filters)) if (!allowed.has(key)) throw new TypeError("Unsupported CMS filter: " + key);
  if (filters.type !== undefined && !CONTENT_TYPES.has(filters.type)) throw new TypeError("Unsupported CMS content type.");
  if (filters.status !== undefined && !STATUSES.has(filters.status)) throw new TypeError("Unsupported CMS status.");
  if (filters.locale !== undefined && !LOCALES.has(filters.locale)) throw new TypeError("Unsupported CMS locale.");
  if (filters.search !== undefined && (typeof filters.search !== "string" || filters.search.length > 120)) throw new TypeError("CMS search must be at most 120 characters.");
  return filters;
}

/**
 * Remote data source for the editorial workbench. It deliberately has no
 * localStorage or in-memory fallback: callers must choose their persistence
 * mode explicitly and handle API failures without silently losing edits.
 */
export class CmsWorkbenchRemoteDataSource {
  constructor({ client, maxDocuments = 500, pageSize = 100 } = {}) {
    assertClient(client);
    if (!Number.isSafeInteger(maxDocuments) || maxDocuments < 1 || maxDocuments > 500) throw new RangeError("maxDocuments must be between 1 and 500.");
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new RangeError("pageSize must be between 1 and 100.");
    this.client = client;
    this.maxDocuments = maxDocuments;
    this.pageSize = pageSize;
  }

  async listAll(filters = {}, { signal } = {}) {
    assertFilters(filters);
    const items = [];
    const seenIds = new Set();
    const seenCursors = new Set();
    let cursor;
    let total = null;
    do {
      const page = assertPage(await this.client.list({ ...filters, limit: this.pageSize, ...(cursor ? { cursor } : {}) }, { signal }));
      if (page.total !== undefined) { if (total === null) total = page.total; else if (total !== page.total) throw new Error("CMS pagination total changed during listing."); }
      for (const item of page.items) {
        if (seenIds.has(item.id)) throw new Error("CMS pagination returned a duplicate document ID.");
        seenIds.add(item.id);
        items.push(item);
      }
      if (items.length > this.maxDocuments) throw new RangeError("CMS result exceeds the configured workbench document limit.");
      const next = page.nextCursor ?? null;
      if (next !== null && (next === cursor || seenCursors.has(next))) throw new Error("CMS pagination cursor repeated; refusing an endless listing.");
      if (next !== null) seenCursors.add(next);
      cursor = next;
    } while (cursor !== null);
    if (total !== null && items.length !== total) throw new Error("CMS pagination ended before all reported documents were loaded.");
    return Object.freeze({ items, total: total ?? items.length, loaded: items.length });
  }

  async loadDetail(id, { historyLimit = 20, auditLimit = 50, signal } = {}) {
    assertId(id);
    if (!Number.isSafeInteger(historyLimit) || historyLimit < 1 || historyLimit > 50) throw new RangeError("historyLimit must be between 1 and 50.");
    if (!Number.isSafeInteger(auditLimit) || auditLimit < 1 || auditLimit > 100) throw new RangeError("auditLimit must be between 1 and 100.");
    const [document, versions, audit] = await Promise.all([
      this.client.get(id, { signal }),
      this.client.versions(id, historyLimit, { signal }),
      this.client.audit(id, auditLimit, { signal }).catch(error => {
        // Audit history is an AAL2 capability. An AAL1 owner may still edit
        // drafts and inspect versions without receiving protected audit data.
        if (error?.status === 403 || error?.code === "CMS_PERMISSION_DENIED") return [];
        throw error;
      })
    ]);
    const current = assertDocument(document);
    if (current.id !== id) throw new TypeError("CMS API returned a document for a different content identifier.");
    if (!Array.isArray(versions) || !Array.isArray(audit) ||
        versions.length > historyLimit || audit.length > auditLimit) {
      throw new TypeError("CMS API returned malformed or oversized version and audit history.");
    }
    const seenVersions = new Set();
    const seenVersionIds = new Set();
    for (const record of versions) {
      assertVersionRecord(record, id);
      if (record.version > current.version || seenVersions.has(record.version) || seenVersionIds.has(record.id)) {
        throw new TypeError("CMS API returned duplicate or out-of-range content version records.");
      }
      seenVersions.add(record.version);
      seenVersionIds.add(record.id);
    }
    const seenAuditIds = new Set();
    const seenAuditRequests = new Set();
    const seenAuditTransitions = new Set();
    for (const record of audit) {
      assertAuditRecord(record, id);
      const transition = record.previousVersion + ":" + record.nextVersion;
      if (record.nextVersion > current.version || seenAuditIds.has(record.id) ||
          seenAuditRequests.has(record.requestId) || seenAuditTransitions.has(transition)) {
        throw new TypeError("CMS API returned duplicate or out-of-range content audit records.");
      }
      seenAuditIds.add(record.id);
      seenAuditRequests.add(record.requestId);
      seenAuditTransitions.add(transition);
    }
    return Object.freeze({ document: current, versions: Object.freeze([...versions]), audit: Object.freeze([...audit]) });
  }

  async createDraft(document, options) {
    return assertDocument(await this.client.createDraft(document, options));
  }
  async importDrafts(documents, options) {
    if (!Array.isArray(documents) || documents.length < 1 || documents.length > 50) throw new RangeError("CMS bulk import accepts between 1 and 50 documents.");
    let encoded;
    try { encoded = JSON.stringify(documents); } catch { throw new TypeError("CMS bulk import must contain valid JSON data."); }
    if (typeof encoded !== "string") throw new TypeError("CMS bulk import must contain valid JSON data.");
    if (new TextEncoder().encode(encoded).byteLength > MAX_IMPORT_BYTES) throw new RangeError("CMS bulk import cannot exceed 2 MB.");
    const ids = new Set();
    const identities = new Set();
    for (const document of documents) {
      if (!document || typeof document !== "object" || Array.isArray(document) ||
          typeof document.id !== "string" || !document.id.trim() || document.id.length > 128) {
        throw new TypeError("CMS bulk import contains a malformed document identity.");
      }
      if (ids.has(document.id)) throw new TypeError("CMS bulk import contains duplicate document IDs.");
      ids.add(document.id);
      if (document.type !== undefined || document.slug !== undefined) {
        if (!CONTENT_TYPES.has(document.type) || typeof document.slug !== "string" ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(document.slug) || document.slug.length > 120) {
          throw new TypeError("CMS bulk import contains a malformed type/slug identity.");
        }
        const identity = document.type + ":" + document.slug.normalize("NFC").toLocaleLowerCase("en");
        if (identities.has(identity)) throw new TypeError("CMS bulk import contains duplicate type/slug identities.");
        identities.add(identity);
      }
    }
    const result = await this.client.importDrafts(documents, options);
    if (!result || typeof result !== "object" || Array.isArray(result) ||
        !Number.isSafeInteger(result.imported) || result.imported !== documents.length) {
      throw new TypeError("CMS API returned a malformed or incomplete bulk-import result.");
    }
    return Object.freeze({ imported: result.imported });
  }
  async reorder(type, ids, options) {
    if (typeof this.client.reorder !== "function") throw new Error("This CMS API client does not support manual ordering.");
    if (!["project", "article"].includes(type) || !Array.isArray(ids) || ids.length < 1 || ids.length > 500 ||
        ids.some(id => typeof id !== "string" || !id.trim() || id.length > 128) || new Set(ids).size !== ids.length) {
      throw new TypeError("CMS reorder requires a supported collection and 1 to 500 unique content IDs.");
    }
    const result = await this.client.reorder(type, ids, options);
    if (!result || result.type !== type || !Array.isArray(result.ids) ||
        result.ids.length !== ids.length || result.ids.some((id, index) => id !== ids[index])) {
      throw new TypeError("CMS API returned a malformed editorial ordering result.");
    }
    return Object.freeze({ type, ids: Object.freeze([...result.ids]) });
  }
  async saveDraft(document, patch, options) {
    assertDocument(document);
    return assertDocument(await this.client.saveDraft(document.id, patch, document.version, options));
  }
  async submitForReview(document, options) {
    assertDocument(document);
    return assertDocument(await this.client.submitForReview(document.id, document.version, options));
  }
  async withdrawFromReview(document, options) {
    assertDocument(document);
    return assertDocument(await this.client.withdrawFromReview(document.id, document.version, options));
  }
  async publish(document, options) {
    assertDocument(document);
    return assertDocument(await this.client.publish(document.id, document.version, options));
  }
  async archive(document, options) {
    assertDocument(document);
    return assertDocument(await this.client.archive(document.id, document.version, options));
  }
  async restoreArchived(document, options) {
    assertDocument(document);
    return assertDocument(await this.client.restoreArchived(document.id, document.version, options));
  }
  async restoreVersion(document, sourceVersion, options) {
    assertDocument(document);
    assertVersion(sourceVersion, "sourceVersion");
    return assertDocument(await this.client.restoreVersion(document.id, sourceVersion, document.version, options));
  }
}
