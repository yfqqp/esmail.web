import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { EditorPostgresRepository } from "../lib/editor/editor-postgres-repository.mjs";

const document = { id:"page-home", slug:"home", status:"draft", version:1, nodes:[{id:"hero",type:"section",props:{},children:[{id:"title",type:"heading",props:{level:1},content:{en:"Home"}}]}] };
const context = { actorId:"trusted-editor", requestId:"request-00001" };
const fingerprint = (value) => {
  const stable = (v) => Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v;
  return createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
};
function poolFixture({ page = null, failAudit = false } = {}) {
  const state = { page, idem: new Map(), queries: [], released: 0 };
  const client = {
    async query(sql, values = []) {
      state.queries.push({ sql, values });
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.startsWith("INSERT INTO qamariya_cms_idempotency")) {
        const key = values.slice(0,3).join("|");
        if (!state.idem.has(key)) state.idem.set(key, { payload_fingerprint: values[3], result: null });
        return { rows: [] };
      }
      if (sql.startsWith("SELECT payload_fingerprint,result FROM qamariya_cms_idempotency")) {
        const key = values.join("|");
        return { rows: state.idem.has(key) ? [state.idem.get(key)] : [] };
      }
      if (sql.startsWith("UPDATE qamariya_cms_idempotency")) {
        state.idem.get(values.slice(0,3).join("|")).result = JSON.parse(values[3]);
        return { rows: [] };
      }
      if (sql.startsWith("INSERT INTO qamariya_editor_pages")) {
        state.page = { id:values[0], slug:values[1], status:"draft", version:1, document:values[2], updated_at:values[3], updated_by:values[4] };
        return { rows: [] };
      }
      if (sql.startsWith("SELECT id,slug,status,version,document,updated_at,updated_by FROM qamariya_editor_pages WHERE id=$1 FOR UPDATE")) return { rows: state.page ? [state.page] : [] };
      if (sql.startsWith("UPDATE qamariya_editor_pages")) {
        if (state.forceZeroUpdate) return { rows: [], rowCount: 0 };
        state.page = { ...state.page, slug:values[1], version:values[2], document:values[3], updated_at:values[4], updated_by:values[5] };
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith("INSERT INTO qamariya_editor_page_audit") && failAudit) throw new Error("audit storage unavailable");
      return { rows: [] };
    },
    release() { state.released += 1; }
  };
  return { state, pool: { connect: async () => client, query: (...args) => client.query(...args) } };
}
const make = (fixture) => new EditorPostgresRepository(fixture.pool, { idFactory: (() => { let n=0; return () => "record-"+(++n); })(), now: () => new Date("2026-12-23T10:00:00.000Z") });

test("creates page, version snapshot, audit and idempotency result in one transaction", async () => {
  const fixture = poolFixture(), repository = make(fixture);
  const saved = await repository.create(document, context);
  assert.equal(saved.version, 1);
  assert.equal(saved.updatedBy, context.actorId);
  assert.deepEqual(fixture.state.queries.filter((q) => /^(INSERT INTO qamariya_editor_pages|INSERT INTO qamariya_editor_page_versions|INSERT INTO qamariya_editor_page_audit)/.test(q.sql)).length, 3);
  assert.equal(fixture.state.queries[0].sql, "BEGIN");
  assert.equal(fixture.state.queries.at(-1).sql, "COMMIT");
  assert.equal(fixture.state.released, 1);
});

test("replays an identical create request without duplicating writes", async () => {
  const fixture = poolFixture(), repository = make(fixture);
  const first = await repository.create(document, context);
  const second = await repository.create(document, context);
  assert.deepEqual(second, first);
  assert.equal(fixture.state.queries.filter((q) => q.sql.startsWith("INSERT INTO qamariya_editor_pages")).length, 1);
});

test("rolls back the complete write when audit persistence fails", async () => {
  const fixture = poolFixture({ failAudit:true }), repository = make(fixture);
  await assert.rejects(repository.create(document, context), /audit storage unavailable/);
  assert.ok(fixture.state.queries.some((q) => q.sql === "ROLLBACK"));
  assert.equal(fixture.state.queries.at(-1).sql, "ROLLBACK");
  assert.equal(fixture.state.released, 1);
});

test("rejects stale versions while holding a row lock and rolls back", async () => {
  const fixture = poolFixture({ page:{ id:document.id, slug:"home", status:"draft", version:3, document:JSON.stringify(document), updated_at:new Date("2026-12-22T10:00:00Z"), updated_by:"other" } });
  const repository = make(fixture);
  await assert.rejects(repository.update(document.id, document, 2, { ...context, requestId:"request-00002" }), (error) => error.code === "EDITOR_VERSION_CONFLICT" && error.actualVersion === 3);
  assert.ok(fixture.state.queries.some((q) => q.sql.includes("FOR UPDATE")));
  assert.equal(fixture.state.queries.at(-1).sql, "ROLLBACK");
});

test("uses bound parameters for page lookup and rejects invalid pagination", async () => {
  const fixture = poolFixture(), repository = make(fixture);
  await repository.getById("x' OR 1=1 --");
  const lookup = fixture.state.queries.at(-1);
  assert.match(lookup.sql, /WHERE id=\$1/);
  assert.deepEqual(lookup.values, ["x' OR 1=1 --"]);
  await assert.rejects(repository.list({ limit:101 }), (error) => error.code === "EDITOR_INVALID_REQUEST");
});

test("does not append a revision or audit when the guarded SQL update affects no row", async () => {
  const fixture = poolFixture({ page:{ id:document.id, slug:"home", status:"draft", version:1, document:JSON.stringify(document), updated_at:new Date("2026-12-22T10:00:00Z"), updated_by:"other" } });
  fixture.state.forceZeroUpdate = true;
  const repository = make(fixture);
  await assert.rejects(repository.update(document.id, document, 1, { ...context, requestId:"request-00003" }), error => error.code === "EDITOR_VERSION_CONFLICT");
  assert.equal(fixture.state.queries.some(query => query.sql.startsWith("INSERT INTO qamariya_editor_page_versions")), false);
  assert.equal(fixture.state.queries.some(query => query.sql.startsWith("INSERT INTO qamariya_editor_page_audit")), false);
  assert.equal(fixture.state.queries.at(-1).sql, "ROLLBACK");
});
