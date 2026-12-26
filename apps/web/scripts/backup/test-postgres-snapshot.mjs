import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { beginBackupSnapshot,readPublicSchemaObjectCount } from "./postgres-snapshot.mjs";
import { postgresClientEnvironment,assertRestoreTargetEmpty } from "./backup-contract.mjs";
test("backup counts use one exported snapshot that pg_dump can import",async()=>{
 const url=process.env.BACKUP_READER_DB_URL;if(!url)throw new Error("BACKUP_READER_DB_URL is required for the PostgreSQL snapshot integration test.");
 const env={...postgresClientEnvironment(url),PGSSLMODE:"disable"};
 const snapshot=await beginBackupSnapshot(env);
 try{
  assert.equal(snapshot.rowCounts.backup_snapshot_fixture,2);
  assert.ok(snapshot.rowCounts.qamariya_backup_runs>=1);
  const objectCount=await readPublicSchemaObjectCount(env);
  assert.ok(objectCount>=3,"catalog inspection must include tables, views and sequences in public schema");
  assert.equal(assertRestoreTargetEmpty(0),true);
  assert.throws(()=>assertRestoreTargetEmpty(objectCount),/public schema objects/);
  const child=spawn("pg_dump",["--schema-only","--schema=public","--no-owner","--no-acl","--snapshot="+snapshot.snapshot],{env,stdio:["ignore","ignore","pipe"]});
  let diagnostic="";child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});
  const code=await new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",resolve)});
  assert.equal(code,0,diagnostic);
 }finally{await snapshot.close();}
});
