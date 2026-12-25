import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
const ARCHIVE=/^qamariya-db-[0-9]{8}T[0-9]{6}Z\.dump\.age$/,HASH=/^[a-f0-9]{64}$/,COMMIT=/^(?:[a-f0-9]{40}|local)$/;
export function createBackupManifest(v){
 if(!v||typeof v!=="object")throw new TypeError("Backup manifest input is required.");
 const {archiveName,createdAt,sourceCommit,sha256,bytes}=v;
 if(typeof archiveName!=="string"||!ARCHIVE.test(archiveName))throw new TypeError("Invalid encrypted backup archive name.");
 if(typeof createdAt!=="string"||!Number.isFinite(Date.parse(createdAt))||new Date(createdAt).toISOString()!==createdAt)throw new TypeError("Backup timestamp must be canonical UTC ISO 8601.");
 if(typeof sourceCommit!=="string"||!COMMIT.test(sourceCommit))throw new TypeError("Backup source commit must be a full Git SHA or local.");
 if(typeof sha256!=="string"||!HASH.test(sha256))throw new TypeError("Backup SHA-256 must be a lowercase hexadecimal digest.");
 if(!Number.isSafeInteger(bytes)||bytes<1)throw new TypeError("Backup size must be a positive safe integer.");
 return Object.freeze({version:1,archive:archiveName,createdAt,sourceCommit,encryption:"age",scope:"public-schema-only",sha256,bytes});
}
export async function hashFile(filePath){
 const digest=createHash("sha256");let bytes=0;
 for await(const chunk of createReadStream(filePath)){digest.update(chunk);bytes+=chunk.byteLength;}
 return Object.freeze({sha256:digest.digest("hex"),bytes});
}
export async function verifyBackupFiles({archivePath,manifestPath}){
 if(typeof archivePath!=="string"||typeof manifestPath!=="string")throw new TypeError("Archive and manifest paths are required.");
 const raw=JSON.parse(await readFile(manifestPath,"utf8"));
 if(!raw||raw.version!==1||raw.encryption!=="age"||raw.scope!=="public-schema-only")throw new Error("Unsupported backup manifest format.");
 const manifest=createBackupManifest({archiveName:raw.archive,createdAt:raw.createdAt,sourceCommit:raw.sourceCommit,sha256:raw.sha256,bytes:raw.bytes});
 if(path.basename(archivePath)!==manifest.archive)throw new Error("Backup archive filename does not match its manifest.");
 const actual=await hashFile(archivePath);
 if(actual.bytes!==manifest.bytes||actual.sha256!==manifest.sha256)throw new Error("Backup archive integrity check failed.");
 return Object.freeze({manifest,tag:manifest.archive.replace(/\.dump\.age$/,"")});
}
export function parsePostgresConnectionString(value){
 if(typeof value!=="string"||!value.trim()||/[\s\u0000-\u001f]/.test(value))throw new TypeError("A PostgreSQL connection URL is required.");
 let url;try{url=new URL(value)}catch{throw new TypeError("PostgreSQL connection URL is invalid.");}
 if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname||!url.username||!url.password)throw new TypeError("A credentialed PostgreSQL URL is required.");
 const sslmode=url.searchParams.get("sslmode")||"require";
 if(!["require","verify-ca","verify-full"].includes(sslmode))throw new Error("PostgreSQL backup and restore connections must enforce TLS.");
 const database=decodeURIComponent(url.pathname.replace(/^\//,""));if(!database)throw new TypeError("PostgreSQL database name is required.");
 return Object.freeze({hostname:url.hostname,port:url.port||"5432",username:decodeURIComponent(url.username),password:decodeURIComponent(url.password),database,sslmode});
}
export function validateRestoreTarget(value){
 const t=parsePostgresConnectionString(value);if(!/_restore_test$/i.test(t.database))throw new Error("Restore is blocked unless the database name ends with _restore_test.");
 return Object.freeze({hostname:t.hostname,database:t.database});
}
export function minimalToolEnvironment(){
 return {PATH:process.env.PATH||"",HOME:process.env.HOME||"",LANG:process.env.LANG||"C",TMPDIR:process.env.TMPDIR||"/tmp"};
}
export function postgresClientEnvironment(connectionString){
 const c=parsePostgresConnectionString(connectionString);
 return {...minimalToolEnvironment(),PGHOST:c.hostname,PGPORT:c.port,PGUSER:c.username,PGPASSWORD:c.password,PGDATABASE:c.database,PGSSLMODE:c.sslmode,PGCONNECT_TIMEOUT:"15"};
}
