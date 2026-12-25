import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp,writeFile,rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createBackupManifest,verifyBackupFiles,validateRestoreTarget,postgresClientEnvironment,assertRestoreTargetEmpty,assertRowCountsMatch } from "./backup-contract.mjs";
const createdAt="2026-12-25T12:30:00.000Z",archiveName="qamariya-db-weekly-20261225T123000Z.dump.age",sourceCommit="a".repeat(40),rowCounts={achievements:12,projects:3};
test("versioned manifests bind retention class and exact per-table row counts",()=>{
 const b=Buffer.from("encrypted fixture"),m=createBackupManifest({archiveName,createdAt,sourceCommit,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length,retentionClass:"weekly",rowCounts});
 assert.equal(m.version,2);assert.equal(m.encryption,"age");assert.deepEqual(m.rowCounts,rowCounts);
 assert.throws(()=>createBackupManifest({archiveName,createdAt,sourceCommit,sha256:"a".repeat(64),bytes:1,retentionClass:"monthly",rowCounts}));
 assert.throws(()=>createBackupManifest({archiveName,createdAt,sourceCommit,sha256:"a".repeat(64),bytes:1,retentionClass:"weekly",rowCounts:{projects:-1}}));
 assert.throws(()=>createBackupManifest({archiveName,createdAt,sourceCommit,sha256:"a".repeat(64),bytes:1,retentionClass:"weekly",rowCounts:{bad:"two"}}));
 assert.deepEqual(createBackupManifest({archiveName,createdAt,sourceCommit,sha256:"a".repeat(64),bytes:1,retentionClass:"weekly",rowCounts:{projects:"3"}}).rowCounts,{projects:3});
 assert.throws(()=>createBackupManifest({archiveName,createdAt,sourceCommit,sha256:"a".repeat(64),bytes:1,retentionClass:"weekly",rowCounts:{projects:"9007199254740992"}}));
});
test("backup verifier checks exact name, byte count and SHA-256",async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),"qamariya-backup-"));
 try{const ap=path.join(dir,archiveName),mp=ap+".manifest.json",b=Buffer.from("age-encrypted-fixture"),m=createBackupManifest({archiveName,createdAt,sourceCommit,sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length,retentionClass:"weekly",rowCounts});
 await writeFile(ap,b);await writeFile(mp,JSON.stringify(m));assert.equal((await verifyBackupFiles({archivePath:ap,manifestPath:mp})).tag,"qamariya-db-weekly-20261225T123000Z");
 await writeFile(ap,Buffer.from("tampered"));await assert.rejects(verifyBackupFiles({archivePath:ap,manifestPath:mp}),/integrity/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test("restore target permits only TLS PostgreSQL databases with dedicated suffix",()=>{
 const url="postgresql://backup:secret@db.example.test:5432/qamariya_restore_test?sslmode=require",t=validateRestoreTarget(url),env=postgresClientEnvironment(url);
 assert.equal(t.database,"qamariya_restore_test");assert.equal(env.PGPASSWORD,"secret");assert.equal(env.PGSSLMODE,"require");
 assert.throws(()=>validateRestoreTarget("postgresql://user:pass@db.example.test:5432/postgres?sslmode=require"),/_restore_test/);
 assert.throws(()=>validateRestoreTarget("postgresql://user:pass@db.example.test:5432/qamariya_restore_test?sslmode=disable"),/TLS/);
 assert.throws(()=>validateRestoreTarget("not-a-database-url"),/invalid/);
});
test("restore target must contain no public schema objects before a scratch restore",()=>{
 assert.equal(assertRestoreTargetEmpty(0),true);
 assert.throws(()=>assertRestoreTargetEmpty(1),/public schema objects/);
 assert.throws(()=>assertRestoreTargetEmpty({existing_table:0}),/not empty/);
 assert.throws(()=>assertRestoreTargetEmpty(-1),/non-negative safe integer/);
});
test("restore comparison requires identical table sets and row counts",()=>{
 assert.equal(assertRowCountsMatch({a:2,b:0},{a:2,b:0}),true);
 assert.throws(()=>assertRowCountsMatch({a:2},{a:3}),/a: expected 2, restored 3/);
 assert.throws(()=>assertRowCountsMatch({a:2,b:1},{a:2}),/b: expected 1, restored missing/);
});
