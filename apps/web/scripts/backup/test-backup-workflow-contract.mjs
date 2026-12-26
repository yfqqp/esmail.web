import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const backup=await readFile(new URL("../../../../.github/workflows/backup.yml",import.meta.url),"utf8");
const restore=await readFile(new URL("../../../../.github/workflows/restore-test.yml",import.meta.url),"utf8");
const backupScript=await readFile(new URL("./create-database-backup.mjs",import.meta.url),"utf8");
const snapshotScript=await readFile(new URL("./postgres-snapshot.mjs",import.meta.url),"utf8");
test("database backups are scheduled/manual only and encrypted before release upload",()=>{
 assert.match(backup,/workflow_dispatch:/);assert.match(backup,/schedule:/);assert.ok(backup.includes("0 4 1 * *"));assert.doesNotMatch(backup,/^\s*push:/m);
 assert.match(backup,/create-database-backup\.mjs/);assert.match(backup,/verify-database-backup\.mjs/);assert.match(backup,/gh release create/);
 assert.match(backupScript,/--schema=public/);assert.ok(backupScript.includes("pipeline(dump.stdout,age.stdin)"));assert.ok(backupScript.includes("beginBackupSnapshot"));
 assert.match(snapshotScript,/pg_export_snapshot/);assert.match(snapshotScript,/query_to_xml/);
 assert.match(backup,/BACKUP_READER_DB_URL/);assert.match(backup,/AGE_PUBLIC_KEY/);assert.match(backup,/BACKUP_REPO_TOKEN/);
 assert.ok(backup.includes("slice(8)"));assert.ok(backup.includes("slice(12)"));
});
test("restore is manually gated, checksum-verified and limited to scratch databases",()=>{
 assert.match(restore,/workflow_dispatch:/);assert.doesNotMatch(restore,/^\s*push:/m);
 assert.match(restore,/RESTORE_TO_SCRATCH/);assert.match(restore,/restore-test/);assert.match(restore,/verify-database-backup\.mjs/);
 assert.match(restore,/RESTORE_TEST_DB_URL/);assert.match(restore,/AGE_IDENTITY/);assert.match(restore,/restore-database\.mjs/);
 assert.doesNotMatch(restore,/--clean|--if-exists/);
});
