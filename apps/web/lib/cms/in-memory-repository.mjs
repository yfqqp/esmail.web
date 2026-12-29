/**
 * Deterministic in-memory CMS repository for local previews and contract tests.
 * NOT a production persistence adapter: state is process-local and lost on restart.
 */
function copy(value) { return value === undefined ? undefined : structuredClone(value); }
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])]));
  }
  return value;
}
function fingerprint(value) { return JSON.stringify(stableValue(value)); }
function idempotencyKey(operation, context) {
  return JSON.stringify([operation, context.actorId, context.requestId]);
}
function replayOrThrow(store, key, payloadFingerprint) {
  const prior = store.get(key);
  if (!prior) return null;
  if (prior.fingerprint !== payloadFingerprint) {
    throw Object.assign(new Error("This request ID was already used with a different payload."), { code: "CMS_IDEMPOTENCY_CONFLICT" });
  }
  return copy(prior.result);
}
function rememberIdempotency(store, key, payloadFingerprint, result) {
  store.set(key, { fingerprint: payloadFingerprint, result: copy(result) });
}
function slugKey(document) { return document.type + ":" + document.slug.normalize("NFC").toLocaleLowerCase(); }
function assertAudit(context, audit, resourceId, previousVersion, nextVersion) {
  if (!context || typeof context.actorId !== "string" || !context.actorId.trim() || typeof context.requestId !== "string" || !context.requestId.trim()) throw new TypeError("A valid CMS write context is required.");
  if (!audit || audit.actorId !== context.actorId || audit.requestId !== context.requestId || audit.resourceType !== "content" || audit.resourceId !== resourceId || audit.previousVersion !== previousVersion || audit.nextVersion !== nextVersion) throw new TypeError("The audit event does not match the CMS write.");
}
function cursorOffset(cursor) {
  if (cursor === undefined) return 0;
  if (typeof cursor !== "string" || !/^(0|[1-9][0-9]{0,8})$/.test(cursor)) throw new TypeError("Invalid CMS pagination cursor.");
  return Number(cursor);
}
export class InMemoryCmsRepository {
  #documents = new Map(); #versions = new Map(); #audit = []; #idempotency = new Map(); #order = new Map(); #now; #id; #beforeCommit;
  constructor({ documents = [], now = () => new Date().toISOString(), idFactory = () => "cms-" + Math.random().toString(36).slice(2), beforeCommit = () => {} } = {}) {
    if (!Array.isArray(documents) || typeof now !== "function" || typeof idFactory !== "function" || typeof beforeCommit !== "function") throw new TypeError("Invalid in-memory CMS repository configuration.");
    this.#now = now; this.#id = idFactory; this.#beforeCommit = beforeCommit;
    const ids = new Set(), slugs = new Set();
    for (const raw of documents) {
      const item = copy(raw);
      if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) || !Number.isSafeInteger(item.version) || item.version < 1) throw new TypeError("Initial CMS documents need unique IDs and positive versions.");
      const key = slugKey(item);
      if (slugs.has(key)) throw new TypeError("Initial CMS documents contain duplicate type/slug pairs.");
      ids.add(item.id); slugs.add(key); this.#documents.set(item.id, item);
      this.#versions.set(item.id, [{ id: this.#id(), resourceId: item.id, version: item.version, snapshot: copy(item), createdAt: item.updatedAt, createdBy: item.updatedBy }]);
    }
    for (const type of new Set([...this.#documents.values()].map(item => item.type))) {
      const rows = [...this.#documents.values()].filter(item => item.type === type).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)) || a.id.localeCompare(b.id));
      rows.forEach((item, index) => this.#order.set(item.id, index));
    }
  }
  #appendOrder(document) {
    const positions = [...this.#documents.values()].filter(item => item.type === document.type && this.#order.has(item.id)).map(item => this.#order.get(item.id));
    this.#order.set(document.id, positions.length ? Math.max(...positions) + 1 : 0);
  }
  async list(query = {}) {
    const limit = query.limit ?? 20;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new TypeError("CMS page size must be between 1 and 100.");
    const offset = cursorOffset(query.cursor), search = String(query.search ?? "").trim().normalize("NFC").toLocaleLowerCase();
    const rows = [...this.#documents.values()].filter(item =>
      (!query.type || item.type === query.type) && (!query.status || item.status === query.status) &&
      (!query.locale || Boolean(item.translations?.[query.locale])) &&
      (!search || [item.slug, item.id, ...Object.values(item.translations ?? {}).flatMap(t => [t.title,t.summary,t.body])].some(v => String(v ?? "").normalize("NFC").toLocaleLowerCase().includes(search)))
    ).sort((a,b) => a.type === b.type && this.#order.has(a.id) && this.#order.has(b.id) ? this.#order.get(a.id) - this.#order.get(b.id) : String(b.updatedAt).localeCompare(String(a.updatedAt)) || a.id.localeCompare(b.id));
    const items = rows.slice(offset, offset + limit), next = offset + items.length;
    return { items: copy(items), nextCursor: next < rows.length ? String(next) : null, total: rows.length };
  }
  async reorder(type, ids, context) {
    if (!["project", "article"].includes(type) || !Array.isArray(ids) || ids.length < 1 || ids.length > 500 ||
        ids.some(id => typeof id !== "string" || !id.trim()) || new Set(ids).size !== ids.length ||
        !context || typeof context.actorId !== "string" || !context.actorId.trim() ||
        typeof context.requestId !== "string" || !context.requestId.trim() || context.expectedVersion !== null) {
      throw new TypeError("A valid collection, ordered IDs and write context are required.");
    }
    const key = idempotencyKey("reorder", context);
    const payloadFingerprint = fingerprint({ type, ids });
    const replay = replayOrThrow(this.#idempotency, key, payloadFingerprint);
    if (replay !== null) return replay;
    const currentIds = [...this.#documents.values()].filter(item => item.type === type).map(item => item.id);
    if (currentIds.length !== ids.length || currentIds.some(id => !ids.includes(id))) {
      throw Object.assign(new Error("The collection changed. Refresh the list before saving its order."), { code: "CMS_VERSION_CONFLICT" });
    }
    this.#beforeCommit({ operation: "reorder", type, ids: [...ids] });
    ids.forEach((id, index) => this.#order.set(id, index));
    const result = { type, ids: [...ids] };
    rememberIdempotency(this.#idempotency, key, payloadFingerprint, result);
    return copy(result);
  }
  async getById(id) { return copy(this.#documents.get(id) ?? null); }
  async getPublishedBySlug(type, slug, locale) {
    const found = [...this.#documents.values()].find(item => item.type === type && item.slug === slug && item.status === "published" && item.translations?.[locale]);
    return copy(found ?? null);
  }
  async create(document, context) {
    const now = this.#now();
    if (this.#documents.has(document.id)) throw new Error("CMS content ID already exists.");
    if ([...this.#documents.values()].some(item => slugKey(item) === slugKey(document))) throw new Error("CMS content slug already exists.");
    this.#beforeCommit({ operation:"create", document:copy(document) });
    const saved = { ...copy(document), version:1, updatedAt:now, updatedBy:context.actorId };
    this.#documents.set(saved.id,saved); this.#appendOrder(saved);
    this.#versions.set(saved.id,[{id:this.#id(),resourceId:saved.id,version:1,snapshot:copy(saved),createdAt:now,createdBy:context.actorId}]);
    return copy(saved);
  }
  async createWithAudit(document, context, audit) {
    assertAudit(context,audit,document.id,0,1);
    const key = idempotencyKey("create", context);
    const payloadFingerprint = fingerprint({ document, audit });
    const replay = replayOrThrow(this.#idempotency, key, payloadFingerprint);
    if (replay !== null) return replay;
    const now=this.#now();
    if (this.#documents.has(document.id)) throw new Error("CMS content ID already exists.");
    if ([...this.#documents.values()].some(item=>slugKey(item)===slugKey(document))) throw new Error("CMS content slug already exists.");
    this.#beforeCommit({operation:"createWithAudit",document:copy(document),audit:copy(audit)});
    const saved={...copy(document),version:1,updatedAt:now,updatedBy:context.actorId};
    const version={id:this.#id(),resourceId:saved.id,version:1,snapshot:copy(saved),createdAt:now,createdBy:context.actorId};
    const event={...copy(audit),id:this.#id(),occurredAt:now};
    this.#documents.set(saved.id,saved); this.#appendOrder(saved); this.#versions.set(saved.id,[version]); this.#audit.push(event); rememberIdempotency(this.#idempotency,key,payloadFingerprint,saved);
    return copy(saved);
  }
  async createManyWithAudit(documents,context,audits) {
    if(!Array.isArray(documents)||!documents.length||documents.length!==audits.length) throw new TypeError("Bulk content and audit arrays must be non-empty and aligned.");
    const key=idempotencyKey("bulk-create",context);
    const payloadFingerprint=fingerprint({documents,audits});
    const replay=replayOrThrow(this.#idempotency,key,payloadFingerprint);
    if(replay!==null) return replay;
    const ids=new Set(), slugs=new Set();
    documents.forEach((doc,index)=>{
      assertAudit(context,audits[index],doc.id,0,1);
      const slug=slugKey(doc);
      if(this.#documents.has(doc.id)||ids.has(doc.id)) throw new Error("CMS content ID already exists.");
      if(slugs.has(slug)||[...this.#documents.values()].some(item=>slugKey(item)===slug)) throw new Error("CMS content slug already exists.");
      ids.add(doc.id); slugs.add(slug);
    });
    this.#beforeCommit({operation:"createManyWithAudit",documents:copy(documents),audits:copy(audits)});
    const now=this.#now(), saved=documents.map(doc=>({...copy(doc),version:1,updatedAt:now,updatedBy:context.actorId}));
    const versions=saved.map(doc=>({id:this.#id(),resourceId:doc.id,version:1,snapshot:copy(doc),createdAt:now,createdBy:context.actorId}));
    const events=audits.map(event=>({...copy(event),id:this.#id(),occurredAt:now}));
    saved.forEach((doc,index)=>{this.#documents.set(doc.id,doc);this.#appendOrder(doc);this.#versions.set(doc.id,[versions[index]]);});
    this.#audit.push(...events);rememberIdempotency(this.#idempotency,key,payloadFingerprint,saved);return copy(saved);
  }
  async update(id,patch,context) {
    const current=this.#documents.get(id); if(!current) throw new Error("CMS content not found.");
    if(context.expectedVersion!==current.version) throw new Error("CMS content version conflict.");
    const candidate={...current,...copy(patch),version:current.version+1,updatedAt:this.#now(),updatedBy:context.actorId};
    if([...this.#documents.values()].some(item=>item.id!==id&&slugKey(item)===slugKey(candidate))) throw new Error("CMS content slug already exists.");
    this.#beforeCommit({operation:"update",current:copy(current),candidate:copy(candidate)});
    this.#documents.set(id,candidate);this.#versions.set(id,[...(this.#versions.get(id)??[]),{id:this.#id(),resourceId:id,version:candidate.version,snapshot:copy(candidate),createdAt:candidate.updatedAt,createdBy:context.actorId}]);
    return copy(candidate);
  }
  async updateWithAudit(id,patch,context,audit) {
    const key=idempotencyKey("update",context);
    const payloadFingerprint=fingerprint({id,patch,audit,expectedVersion:context.expectedVersion});
    const replay=replayOrThrow(this.#idempotency,key,payloadFingerprint);
    if(replay!==null) return replay;
    const current=this.#documents.get(id); if(!current) throw new Error("CMS content not found.");
    if(context.expectedVersion!==current.version) throw new Error("CMS content version conflict.");
    assertAudit(context,audit,id,current.version,current.version+1);
    const candidate={...current,...copy(patch),version:current.version+1,updatedAt:this.#now(),updatedBy:context.actorId};
    if([...this.#documents.values()].some(item=>item.id!==id&&slugKey(item)===slugKey(candidate))) throw new Error("CMS content slug already exists.");
    this.#beforeCommit({operation:"updateWithAudit",current:copy(current),candidate:copy(candidate),audit:copy(audit)});
    const version={id:this.#id(),resourceId:id,version:candidate.version,snapshot:copy(candidate),createdAt:candidate.updatedAt,createdBy:context.actorId};
    const event={...copy(audit),id:this.#id(),occurredAt:candidate.updatedAt};
    this.#documents.set(id,candidate);this.#versions.set(id,[...(this.#versions.get(id)??[]),version]);this.#audit.push(event);rememberIdempotency(this.#idempotency,key,payloadFingerprint,candidate);
    return copy(candidate);
  }
  async getAuditTrail(resourceId,limit=50) {
    if(!Number.isInteger(limit)||limit<1||limit>100) throw new TypeError("Audit page size must be between 1 and 100.");
    return copy(this.#audit.filter(event=>event.resourceId===resourceId).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)||b.id.localeCompare(a.id)).slice(0,limit));
  }
  async listVersions(resourceId,limit=20) {
    if(!Number.isInteger(limit)||limit<1||limit>50) throw new TypeError("Version page size must be between 1 and 50.");
    return copy([...(this.#versions.get(resourceId)??[])].sort((a,b)=>b.version-a.version).slice(0,limit));
  }
  async getVersion(resourceId,version) { return copy((this.#versions.get(resourceId)??[]).find(item=>item.version===version)??null); }
}
