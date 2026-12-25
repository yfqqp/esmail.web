import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
const ARCHIVE=/^qamariya-db-\d{8}T\d{6}Z\.dump\.age$/, HASH=/^[a-f0-9]{64}$/, COMMIT=/^(?:[a-f0-9]{40}|local)$/;
export function createBackupManifest(v) {
  if (!v || typeof v!=="object") throw new TypeError("Backup manifest input is required.");
  const {archiveName,createdAt,sourceCommit,sha256,bytes}=v;
  if(typeof archiveName!=="string"||!ARCHIVE.test(archiveName)) throw new TypeError("Invalid encrypted backup archive name.");
  if(typeof createdAt!=="string"||!Number.isFinite(Date.parse(createdAt))||new Date(createdAt).toISOString()!==createdAt) throw new TypeError("Backup timestamp must be canonical UTC ISO 8601.");
  if(typeof sourceCommit!=="string"||!COMMIT.test(sourceCommit)) throw new TypeError("Backup source commit must be a full Git SHA or local.");
  if(typeof sha256!=="string"||!HASH.test(sha256)) throw new TypeError("Backup SHA-256 must be a lowercase hexadecimal digest.");
  if(!Number.isSafeInteger(bytes)||bytes<1) throw new TypeError("Backup size must be a positive safe integer.");
  return Object.freeze({version:1,archive:archiveName,createdAt,sourceCommit,encryption:"age",scope:"public-schema-only",sha256,bytes});
}
export async function verifyBackupFiles({archivePath,manifestPath}) {
  if(typeof archivePath!=="string"||typeof manifestPath!=="string") throw new TypeError("Archive and manifest paths are required.");
  const raw=JSON.parse(await readFile(manifestPath,"utf8"));
  if(!raw||raw.version!==1||raw.encryption!=="age"||raw.scope!=="public-schema-only") throw new Error("Unsupported backup manifest format.");
  const manifest=createBackupManifest({archiveName:raw.archive,createdAt:raw.createdAt,sourceCommit:raw.sourceCommit,sha256:raw.sha256,bytes:raw.bytes});
  if(path.basename(archivePath)!==manifest.archive) throw new Error("Backup archive filename does not match its manifest.");
  const bytes=await readFile(archivePath), digest=createHash("sha256").update(bytes).digest("hex");
  if(bytes.byteLength!==manifest.bytes||digest!==manifest.sha256) throw new Error("Backup archive integrity check failed.");
  return Object.freeze({manifest,tag:manifest.archive.replace(/\.dump\.age$/,"")});
}
export function validateRestoreTarget(value) {
  if(typeof value!=="string"||!value.trim()||/[\s\u0000-\u001f]/.test(value)) throw new TypeError("A dedicated restore-test database URL is required.");
  let url; try{url=new URL(value)}catch{throw new TypeError("Restore-test database URL is invalid.");}
  if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname||!url.username||!url.password) throw new TypeError("Restore-test database URL must be a credentialed PostgreSQL URL.");
  const database=decodeURIComponent(url.pathname.replace(/^\//,""));
  if(!/_restore_test$/i.test(database)) throw new Error("Restore is blocked unless the database name ends with _restore_test.");
  if(url.searchParams.get("sslmode")==="disable") throw new Error("Restore-test database connections must use TLS.");
  return Object.freeze({hostname:url.hostname,database});
}
