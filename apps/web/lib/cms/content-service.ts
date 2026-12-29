import { cmsContentConstants, validateContentDocument, validatePublishTransition } from "./content-schema.mjs";
import type { CmsContentDocument, CmsLocale } from "./content-schema";
import { CmsAal2RequiredError, CmsConflictError, CmsPermissionError } from "./repository-errors.mjs";
import type { CmsAuditDraft, CmsRepository, CmsWriteContext } from "./repository";
import { hasCmsCapability, isCmsAal2Required, type CmsCapability, type CmsPrincipal } from "./permissions.mjs";

export interface CmsAuthorizer {
  resolvePrincipal(): Promise<CmsPrincipal | null>;
}

export class CmsValidationError extends Error {
  readonly code = "CMS_VALIDATION_FAILED";
  readonly issues: ReturnType<typeof validateContentDocument>;
  constructor(issues: ReturnType<typeof validateContentDocument>) {
    super("The content does not satisfy CMS validation rules.");
    this.issues = issues;
    this.name = "CmsValidationError";
  }
}

export class CmsRequestError extends Error {
  readonly code = "CMS_INVALID_REQUEST";
  constructor(message: string) {
    super(message);
    this.name = "CmsRequestError";
  }
}

export class CmsNotFoundError extends Error {
  readonly code = "CMS_NOT_FOUND";
  constructor() {
    super("Content not found.");
    this.name = "CmsNotFoundError";
  }
}

function validateMutationInput(id: string, expectedVersion: number, requestId: string): void {
  if (typeof id !== "string" || !id.trim() || id.length > 128) {
    throw new CmsRequestError("A valid content identifier is required.");
  }
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw new CmsRequestError("Expected content version must be a positive safe integer.");
  }
  if (typeof requestId !== "string" || !/^[a-zA-Z0-9._:-]{8,128}$/.test(requestId)) {
    throw new CmsRequestError("A valid request ID (8–128 safe characters) is required.");
  }
}

function normalizeDraftPatch(value: unknown): NonNullable<Parameters<CmsRepository["update"]>[1]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new CmsRequestError("A content patch object is required.");
  }
  const allowed = new Set(["slug", "translations", "coverImage", "tags"]);
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.some(([key]) => !allowed.has(key))) {
    throw new CmsRequestError("The content patch contains unsupported fields.");
  }
  return Object.fromEntries(entries) as NonNullable<Parameters<CmsRepository["update"]>[1]>;
}

function auditDraft(
  actorId: string,
  action: CmsAuditDraft["action"],
  resourceId: string,
  previousVersion: number,
  nextVersion: number,
  requestId: string,
  metadata?: CmsAuditDraft["metadata"]
): CmsAuditDraft {
  return {
    actorId,
    action,
    resourceType: "content",
    resourceId,
    previousVersion,
    nextVersion,
    requestId,
    ...(metadata ? { metadata } : {})
  };
}

export class CmsContentService {
  private readonly repository: CmsRepository;
  private readonly authorizer: CmsAuthorizer;

  constructor(repository: CmsRepository, authorizer: CmsAuthorizer) {
    this.repository = repository;
    this.authorizer = authorizer;
  }

  private async require(capability: CmsCapability): Promise<CmsPrincipal> {
    const principal = await this.authorizer.resolvePrincipal();
    if (!principal) throw new CmsPermissionError();\n    if (isCmsAal2Required(principal, capability)) throw new CmsAal2RequiredError();\n    if (!hasCmsCapability(principal, capability)) throw new CmsPermissionError();
    return principal;
  }

  private assertExpectedVersion(expectedVersion: number, actualVersion: number): void {
    if (expectedVersion !== actualVersion) {
      throw new CmsConflictError(expectedVersion, actualVersion);
    }
  }

  async list(input: Parameters<CmsRepository["list"]>[0]) {
    await this.require("content:read");
    return this.repository.list(input);
  }

  /** Public listing. The repository applies the published filter; this layer rechecks every row. */
  async listPublished(input: {
    type?: CmsContentDocument["type"];
    locale: CmsLocale;
    search?: string;
    limit?: number;
    cursor?: string;
  }) {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        !cmsContentConstants.LOCALES.includes(input.locale) ||
        (input.type !== undefined && !cmsContentConstants.CONTENT_TYPES.includes(input.type)) ||
        (input.search !== undefined && (typeof input.search !== "string" || input.search.length > 100)) ||
        (input.limit !== undefined && (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 50)) ||
        (input.cursor !== undefined && (typeof input.cursor !== "string" || !/^(0|[1-9]\d{0,8})$/.test(input.cursor)))) {
      throw new CmsRequestError("Invalid public content listing filters.");
    }
    const page = await this.repository.list({
      status: "published",
      type: input.type,
      locale: input.locale,
      search: input.search?.trim() || undefined,
      limit: input.limit ?? 20,
      cursor: input.cursor
    });
    if (!page || typeof page !== "object" || Array.isArray(page) || !Array.isArray(page.items) ||
        !Number.isSafeInteger(page.total) || page.total < 0 ||
        !(page.nextCursor === null || (typeof page.nextCursor === "string" && /^(0|[1-9]\d{0,8})$/.test(page.nextCursor)))) {
      throw new TypeError("CMS repository returned a malformed public content page.");
    }
    const items = page.items.filter(document =>
      document && typeof document === "object" && !Array.isArray(document) &&
      document.status === "published" &&
      (!input.type || document.type === input.type) &&
      Boolean(document.translations?.[input.locale]) &&
      validateContentDocument(document).length === 0
    );
    // If the repository ignored publication filters, do not expose its unfiltered total.
    const rejectedRows = page.items.length - items.length;
    return { items, nextCursor: page.nextCursor, total: rejectedRows > 0 ? items.length : page.total };
  }

  /** Public delivery read: the repository contract must return published records only. */
  async getPublishedBySlug(
    type: CmsContentDocument["type"],
    slug: string,
    locale: CmsLocale
  ): Promise<CmsContentDocument | null> {
    if (!cmsContentConstants.CONTENT_TYPES.includes(type) || typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120 || !cmsContentConstants.LOCALES.includes(locale)) {
      throw new CmsRequestError("A valid content type, slug and locale are required.");
    }
    const document = await this.repository.getPublishedBySlug(type, slug, locale);
    if (!document || typeof document !== "object" || Array.isArray(document) ||
        document.status !== "published" || document.type !== type || document.slug !== slug ||
        !document.translations?.[locale] || validateContentDocument(document).length > 0) {
      return null;
    }
    return document;
  }

  async reorder(type: "project" | "article", ids: string[], requestId: string) {
    const principal = await this.require("content:reorder");
    if (type !== "project" && type !== "article") {
      throw new CmsRequestError("Only projects and articles support manual ordering.");
    }
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 500 ||
        ids.some(id => typeof id !== "string" || !id.trim() || id.length > 128) ||
        new Set(ids).size !== ids.length) {
      throw new CmsRequestError("A unique list of 1 to 500 content identifiers is required.");
    }
    if (typeof requestId !== "string" || !/^[a-zA-Z0-9._:-]{8,128}$/.test(requestId)) {
      throw new CmsRequestError("A valid request ID is required.");
    }
    return this.repository.reorder(type, ids, {
      actorId: principal.id,
      requestId,
      expectedVersion: null
    });
  }

  async getById(id: string): Promise<CmsContentDocument> {
    await this.require("content:read");
    if (typeof id !== "string" || !id.trim() || id.length > 128) {
      throw new CmsRequestError("A valid content identifier is required.");
    }
    const document = await this.repository.getById(id);
    if (!document) throw new CmsNotFoundError();
    return document;
  }

  async listVersions(resourceId: string, limit = 20) {
    await this.require("content:read");
    if (typeof resourceId !== "string" || !resourceId.trim() || resourceId.length > 128) {
      throw new CmsRequestError("A valid content identifier is required.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new CmsRequestError("Version page size must be between 1 and 50.");
    }
    return this.repository.listVersions(resourceId, limit);
  }

  async restoreVersion(
    id: string,
    sourceVersion: number,
    expectedVersion: number,
    requestId: string
  ): Promise<CmsContentDocument> {
    const principal = await this.require("content:write");
    validateMutationInput(id, expectedVersion, requestId);
    if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 1) {
      throw new CmsRequestError("A valid source version is required.");
    }
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    const historical = await this.repository.getVersion(id, sourceVersion);
    if (!historical || historical.resourceId !== id || historical.snapshot.id !== id ||
        historical.version !== sourceVersion || historical.snapshot.version !== sourceVersion) {
      throw new CmsNotFoundError();
    }
    const candidate: CmsContentDocument = {
      ...historical.snapshot,
      status: "draft",
      version: current.version + 1,
      publishedAt: undefined,
      publishedBy: undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: principal.id
    };
    const issues = validateContentDocument(candidate);
    if (issues.length) throw new CmsValidationError(issues);
    return this.repository.updateWithAudit(
      id,
      {
        slug: candidate.slug,
        translations: candidate.translations,
        coverImage: candidate.coverImage,
        tags: candidate.tags,
        status: "draft",
        publishedAt: undefined,
        publishedBy: undefined
      },
      { actorId: principal.id, requestId, expectedVersion },
      auditDraft(principal.id, "restored", id, current.version, current.version + 1, requestId, {
        restoredFromVersion: sourceVersion
      })
    );
  }

  async getAuditTrail(resourceId: string, limit = 50) {
    await this.require("audit:read");
    if (typeof resourceId !== "string" || !resourceId.trim() || resourceId.length > 128) {
      throw new CmsRequestError("A valid content identifier is required.");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new CmsRequestError("Audit page size must be between 1 and 100.");
    }
    return this.repository.getAuditTrail(resourceId, limit);
  }

  async createDraft(
    input: Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">,
    requestId: string
  ): Promise<CmsContentDocument> {
    const principal = await this.require("content:write");
    if (typeof requestId !== "string" || !/^[a-zA-Z0-9._:-]{8,128}$/.test(requestId)) {
      throw new CmsRequestError("A valid request ID (8–128 safe characters) is required.");
    }
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new CmsRequestError("A content document is required.");
    }
    const candidate: CmsContentDocument = {
      ...input,
      status: "draft",
      version: 1,
      publishedAt: undefined,
      publishedBy: undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: principal.id
    };
    const issues = validateContentDocument(candidate);
    if (issues.length) throw new CmsValidationError(issues);
    return this.repository.createWithAudit(
      {
        ...input,
        status: "draft",
        publishedAt: undefined,
        publishedBy: undefined
      },
      { actorId: principal.id, requestId, expectedVersion: null },
      auditDraft(principal.id, "created", input.id, 0, 1, requestId)
    );
  }

  async importDrafts(value: unknown, requestId: string): Promise<CmsContentDocument[]> {
    const principal = await this.require("content:write");
    if (typeof requestId !== "string" || !/^[a-zA-Z0-9._:-]{8,128}$/.test(requestId)) throw new CmsRequestError("A valid request ID (8–128 safe characters) is required.");
    if (!Array.isArray(value) || value.length < 1 || value.length > 50) throw new CmsRequestError("A bulk import must contain between 1 and 50 content records.");
    let encoded: string;
    try { encoded = JSON.stringify(value); } catch { throw new CmsRequestError("The import must be valid JSON data."); }
    if (typeof encoded !== "string" || new TextEncoder().encode(encoded).byteLength > 2 * 1024 * 1024) throw new CmsRequestError("The bulk import cannot exceed 2 MB.");
    const ids = new Set<string>();
    const slugs = new Set<string>();
    const documents: Array<Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">> = [];
    for (const raw of value) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new CmsRequestError("Every imported record must be an object.");
      const candidate = { ...raw, status: "draft" as const, publishedAt: undefined, publishedBy: undefined, version: 1, updatedAt: new Date().toISOString(), updatedBy: principal.id } as unknown as CmsContentDocument;
      const issues = validateContentDocument(candidate, { requireAllLocales: true });
      if (issues.length) throw new CmsValidationError(issues);
      if (ids.has(candidate.id)) throw new CmsRequestError("The import contains duplicate content identifiers.");
      const slugKey = candidate.type + ":" + candidate.slug;
      if (slugs.has(slugKey)) throw new CmsRequestError("The import contains duplicate slugs for the same content type.");
      ids.add(candidate.id); slugs.add(slugKey);
      const document = Object.fromEntries(Object.entries(candidate).filter(([key]) => !["version", "updatedAt", "updatedBy"].includes(key))) as Omit<CmsContentDocument, "version" | "updatedAt" | "updatedBy">;
      documents.push(document);
    }
    const now = new Date().toISOString();
    const audits = documents.map((document) => auditDraft(principal.id, "created", document.id, 0, 1, requestId, { source: "bulk_import", importedAt: now }));
    return this.repository.createManyWithAudit(documents, { actorId: principal.id, requestId, expectedVersion: null }, audits);
  }

  async saveDraft(
    id: string,
    patch: Parameters<CmsRepository["update"]>[1],
    expectedVersion: number,
    requestId: string
  ): Promise<CmsContentDocument> {
    const principal = await this.require("content:write");
    validateMutationInput(id, expectedVersion, requestId);
    const safePatch = normalizeDraftPatch(patch);
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    if (current.status !== "draft") {
      throw new CmsRequestError("Only draft content can be edited. Withdraw it from review or restore it as a draft first.");
    }

    const candidate: CmsContentDocument = {
      ...current,
      ...safePatch,
      translations: safePatch.translations
        ? { ...current.translations, ...safePatch.translations }
        : current.translations,
      coverImage: safePatch.coverImage ?? current.coverImage,
      tags: safePatch.tags ?? current.tags,
      status: "draft",
      version: current.version + 1,
      publishedAt: undefined,
      publishedBy: undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: principal.id
    };
    const issues = validateContentDocument(candidate);
    if (issues.length) throw new CmsValidationError(issues);

    const context: CmsWriteContext = { actorId: principal.id, requestId, expectedVersion };
    return this.repository.updateWithAudit(
      id,
      { ...safePatch, translations: candidate.translations, status: "draft", publishedAt: undefined, publishedBy: undefined },
      context,
      auditDraft(principal.id, "updated", id, current.version, current.version + 1, requestId)
    );
  }

  async submitForReview(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:review");
    validateMutationInput(id, expectedVersion, requestId);
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    if (current.status !== "draft") throw new CmsRequestError("Only draft content can be submitted for review.");
    const issues = validateContentDocument({ ...current, status: "review" }, { requireAllLocales: true });
    if (issues.length) throw new CmsValidationError(issues);
    return this.repository.updateWithAudit(
      id,
      { status: "review", publishedAt: undefined, publishedBy: undefined },
      { actorId: principal.id, requestId, expectedVersion },
      auditDraft(principal.id, "submitted_for_review", id, current.version, current.version + 1, requestId)
    );
  }

  async withdrawFromReview(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:write");
    validateMutationInput(id, expectedVersion, requestId);
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    if (current.status !== "review") throw new CmsRequestError("Only content awaiting review can be returned to draft.");
    return this.repository.updateWithAudit(
      id,
      { status: "draft", publishedAt: undefined, publishedBy: undefined },
      { actorId: principal.id, requestId, expectedVersion },
      auditDraft(principal.id, "updated", id, current.version, current.version + 1, requestId)
    );
  }

  async restoreArchived(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:archive");
    validateMutationInput(id, expectedVersion, requestId);
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    if (current.status !== "archived") throw new CmsRequestError("Only archived content can be restored.");
    return this.repository.updateWithAudit(
      id,
      { status: "draft", publishedAt: undefined, publishedBy: undefined },
      { actorId: principal.id, requestId, expectedVersion },
      auditDraft(principal.id, "restored", id, current.version, current.version + 1, requestId)
    );
  }

  async publish(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:publish");
    validateMutationInput(id, expectedVersion, requestId);
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    if (current.status !== "review") throw new CmsRequestError("Only reviewed content can be published. Submit the draft for review first.");
    const issues = validatePublishTransition(current, principal.id);
    if (issues.length) throw new CmsValidationError(issues);

    const now = new Date().toISOString();
    return this.repository.updateWithAudit(
      id,
      { status: "published", publishedAt: now, publishedBy: principal.id },
      { actorId: principal.id, requestId, expectedVersion },
      auditDraft(principal.id, "published", id, current.version, current.version + 1, requestId)
    );
  }

  async archive(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:archive");
    validateMutationInput(id, expectedVersion, requestId);
    const current = await this.repository.getById(id);
    if (!current) throw new CmsNotFoundError();
    this.assertExpectedVersion(expectedVersion, current.version);
    if (current.status === "archived") {
      throw new CmsRequestError("Content is already archived.");
    }

    return this.repository.updateWithAudit(
      id,
      { status: "archived" },
      { actorId: principal.id, requestId, expectedVersion },
      auditDraft(principal.id, "archived", id, current.version, current.version + 1, requestId)
    );
  }
}
