import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp,writeFile,rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createBackupManifest,verifyBackupFiles,validateRestoreTarget } from "./backup-contract.mjs";
const createdAt="2026-12-25T12:30:00.000Z",archiveName="qamariya-db-20261225T123000Z.dump.age",sourceCommit="a".repeat(40);
test("backup manifests accept only explicit encrypted public-schema metadata",()=>{
  const b=Buffer.from("encrypted fixture"),m=createBackupManifest({archiveName,createdAt,sourceCommit,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length});
  assert.equal(m.encryption,"age");assert.equal(m.scope,"public-schema-only");
  assert.throws(()=>createBackupManifest({archiveName:"../dump",createdAt,sourceCommit,sha256:"a".repeat(64),bytes:1}));
  assert.throws(()=>createBackupManifest({archiveName,createdAt:"yesterday",sourceCommit,sha256:"a".repeat(64),bytes:1}));
  assert.throws(()=>createBackupManifest({archiveName,createdAt,sourceCommit,sha256:"A".repeat(64),bytes:1}));
});
test("backup verifier checks exact name, byte count and SHA-256",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"qamariya-backup-"));
  try{const ap=path.join(dir,archiveName),mp=ap+".manifest.json",b=Buffer.from("age-encrypted-fixture");
    const m=createBackupManifest({archiveName,createdAt,sourceCommit,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length});
    await writeFile(ap,b);await writeFile(mp,JSON.stringify(m));assert.equal((await verifyBackupFiles({archivePath:ap,manifestPath:mp})).tag,"qamariya-db-20261225T123000Z");
    await writeFile(ap,Buffer.from("tampered"));await assert.rejects(verifyBackupFiles({archivePath:ap,manifestPath:mp}),/integrity/);
  }finally{await rm(dir,{recursive:true,force:true})}
});
test("restore target permits only TLS PostgreSQL databases with the dedicated suffix",()=>{
  const t=validateRestoreTarget("postgresql://backup:secret@db.example.test:5432/qamariya_restore_test?sslmode=require");
  assert.equal(t.database,"qamariya_restore_test");
  assert.throws(()=>validateRestoreTarget("postgresql://user:pass@db.example.test:5432/postgres?sslmode=require"),/_restore_test/);
  assert.throws(()=>validateRestoreTarget("postgresql://user:pass@db.example.test:5432/qamariya_restore_test?sslmode=disable"),/TLS/);
  assert.throws(()=>validateRestoreTarget("not-a-database-url"),/invalid/);
});
