import { validateContentDocument, validatePublishTransition } from "./content-schema.mjs";
import type { CmsContentDocument } from "./content-schema";
import { CmsPermissionError, type CmsAuditEvent, type CmsRepository, type CmsWriteContext } from "./repository";
import { hasCmsCapability, type CmsCapability, type CmsPrincipal } from "./permissions";

export interface CmsAuthorizer {
  resolvePrincipal(): Promise<CmsPrincipal | null>;
}

export interface CmsAuditWriter {
  append(event: Omit<CmsAuditEvent, "id" | "occurredAt">): Promise<void>;
}

export class CmsValidationError extends Error {
  readonly code = "CMS_VALIDATION_FAILED";
  constructor(readonly issues: ReturnType<typeof validateContentDocument>) {
    super("The content does not satisfy CMS validation rules.");
    this.name = "CmsValidationError";
  }
}

export class CmsContentService {
  constructor(
    private readonly repository: CmsRepository,
    private readonly authorizer: CmsAuthorizer,
    private readonly audit: CmsAuditWriter
  ) {}

  private async require(capability: CmsCapability): Promise<CmsPrincipal> {
    const principal = await this.authorizer.resolvePrincipal();
    if (!principal || !hasCmsCapability(principal, capability)) throw new CmsPermissionError();
    return principal;
  }

  async list(input: Parameters<CmsRepository["list"]>[0]) {
    await this.require("content:read");
    return this.repository.list(input);
  }

  async saveDraft(
    id: string,
    patch: Parameters<CmsRepository["update"]>[1],
    expectedVersion: number,
    requestId: string
  ): Promise<CmsContentDocument> {
    const principal = await this.require("content:write");
    const current = await this.repository.getById(id);
    if (!current) throw new Error("Content not found.");

    const candidate: CmsContentDocument = {
      ...current,
      ...patch,
      translations: patch.translations ?? current.translations,
      coverImage: patch.coverImage ?? current.coverImage,
      tags: patch.tags ?? current.tags,
      status: current.status === "published" ? "draft" : (patch.status ?? "draft"),
      version: expectedVersion,
      updatedAt: new Date().toISOString(),
      updatedBy: principal.id
    };
    const issues = validateContentDocument(candidate);
    if (issues.length) throw new CmsValidationError(issues);

    const context: CmsWriteContext = { actorId: principal.id, requestId, expectedVersion };
    const saved = await this.repository.update(id, { ...patch, status: "draft" }, context);
    await this.audit.append({
      actorId: principal.id, action: "updated", resourceType: "content", resourceId: id,
      previousVersion: expectedVersion, nextVersion: saved.version, requestId
    });
    return saved;
  }

  async publish(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:publish");
    const current = await this.repository.getById(id);
    if (!current) throw new Error("Content not found.");
    const issues = validatePublishTransition(current, principal.id);
    if (issues.length) throw new CmsValidationError(issues);

    const now = new Date().toISOString();
    const saved = await this.repository.update(id, {
      status: "published", publishedAt: now, publishedBy: principal.id
    }, { actorId: principal.id, requestId, expectedVersion });
    await this.audit.append({
      actorId: principal.id, action: "published", resourceType: "content", resourceId: id,
      previousVersion: expectedVersion, nextVersion: saved.version, requestId
    });
    return saved;
  }

  async archive(id: string, expectedVersion: number, requestId: string): Promise<CmsContentDocument> {
    const principal = await this.require("content:archive");
    const saved = await this.repository.update(id, { status: "archived" }, {
      actorId: principal.id, requestId, expectedVersion
    });
    await this.audit.append({
      actorId: principal.id, action: "archived", resourceType: "content", resourceId: id,
      previousVersion: expectedVersion, nextVersion: saved.version, requestId
    });
    return saved;
  }
}
