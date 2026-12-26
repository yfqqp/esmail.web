import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir,chmod,rename,rm,writeFile } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { createBackupManifest,hashFile,postgresClientEnvironment,minimalToolEnvironment } from "./backup-contract.mjs";
import { beginBackupSnapshot } from "./postgres-snapshot.mjs";
function required(n){const v=process.env[n];if(typeof v!=="string"||!v.trim())throw new Error("Required backup configuration is missing: "+n);return v.trim();}
async function streamDumpIntoAge(recipient,archive,env,snapshot){
 const dump=spawn("pg_dump",["--format=custom","--no-owner","--no-acl","--schema=public","--lock-wait-timeout=30s","--snapshot="+snapshot],{env,stdio:["ignore","pipe","pipe"]});
 const age=spawn("age",["--recipient",recipient,"--output",archive],{env:minimalToolEnvironment(),stdio:["pipe","ignore","pipe"]});
 let dumpDiagnostic="",ageDiagnostic="";
 dump.stderr.on("data",c=>{if(dumpDiagnostic.length<2048)dumpDiagnostic+=c.toString("utf8")});
 age.stderr.on("data",c=>{if(ageDiagnostic.length<2048)ageDiagnostic+=c.toString("utf8")});
 const dumpClosed=new Promise((resolve,reject)=>{dump.once("error",reject);dump.once("close",resolve)});
 const ageClosed=new Promise((resolve,reject)=>{age.once("error",reject);age.once("close",resolve)});
 try{
  const [dumpCode,ageCode]=await Promise.all([dumpClosed,ageClosed,pipeline(dump.stdout,age.stdin)]);
  if(dumpCode!==0)throw new Error("pg_dump failed with exit code "+dumpCode+(dumpDiagnostic?"; diagnostic output was suppressed.":"."));
  if(ageCode!==0)throw new Error("age encryption failed with exit code "+ageCode+(ageDiagnostic?"; diagnostic output was suppressed.":"."));
 }catch(error){dump.kill();age.kill();await Promise.allSettled([dumpClosed,ageClosed]);await rm(archive,{force:true});throw error;}
}
async function main(){
 process.umask(0o077);
 const db=required("BACKUP_READER_DB_URL"),recipient=required("AGE_PUBLIC_KEY"),retentionClass=process.env.BACKUP_RETENTION_CLASS||"weekly";
 if(!["weekly","monthly"].includes(retentionClass))throw new Error("BACKUP_RETENTION_CLASS must be weekly or monthly.");
 if(/[\r\n\u0000]/.test(recipient))throw new Error("AGE_PUBLIC_KEY must be a single-line age recipient.");
 const env=postgresClientEnvironment(db),dir=path.resolve(process.env.BACKUP_OUTPUT_DIR||path.join(process.cwd(),"backup-output"));await mkdir(dir,{recursive:true,mode:0o700});
 const createdAt=new Date().toISOString(),stamp=createdAt.replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z"),name="qamariya-db-"+retentionClass+"-"+stamp+".dump.age",archive=path.join(dir,name),manifestPath=archive+".manifest.json";
 const snapshot=await beginBackupSnapshot(env);
 try{
  await streamDumpIntoAge(recipient,archive,env,snapshot.snapshot);await chmod(archive,0o600);
  const digest=await hashFile(archive);if(!digest.bytes)throw new Error("Encrypted backup archive is empty.");
  const sourceCommit=/^[a-f0-9]{40}$/i.test(process.env.GITHUB_SHA||"")?process.env.GITHUB_SHA.toLowerCase():"local";
  const manifest=createBackupManifest({archiveName:name,createdAt,sourceCommit,sha256:digest.sha256,bytes:digest.bytes,retentionClass,rowCounts:snapshot.rowCounts}),tmp=manifestPath+".tmp";
  await writeFile(tmp,JSON.stringify(manifest,null,2)+"\n",{flag:"wx",mode:0o600});await rename(tmp,manifestPath);await chmod(manifestPath,0o600);
  process.stdout.write("Encrypted "+retentionClass+" backup created: "+name+"\n");
  process.stdout.write("SHA-256: "+digest.sha256+"; tables counted: "+Object.keys(snapshot.rowCounts).length+"\n");
 }finally{await snapshot.close();await rm(manifestPath+".tmp",{force:true});}
}
main().catch(e=>{process.stderr.write("QAMARIYA backup failed: "+(e instanceof Error?e.message:"unknown error")+"\n");process.exitCode=1});
