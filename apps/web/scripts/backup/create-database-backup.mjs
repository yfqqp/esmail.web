import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir,chmod,rename,rm,stat,writeFile,readFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { createBackupManifest } from "./backup-contract.mjs";
function required(name){const v=process.env[name];if(typeof v!=="string"||!v.trim())throw new Error("Required backup configuration is missing: "+name);return v.trim();}
function run(command,args,{env,stdoutPath}={}) {
  const child=spawn(command,args,{env,stdio:["ignore","pipe","pipe"]});let diagnostic="";
  child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});
  const closed=new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",resolve)});
  const streamed=stdoutPath?pipeline(child.stdout,createWriteStream(stdoutPath,{flags:"wx",mode:0o600})):new Promise(resolve=>{child.stdout.resume();child.stdout.once("end",resolve)});
  return Promise.all([closed,streamed]).then(([code])=>{if(code!==0)throw new Error(command+" failed with exit code "+code+(diagnostic?"; diagnostic output was suppressed.":"."))});
}
async function main(){
  const db=required("BACKUP_READER_DB_URL"),recipient=required("AGE_PUBLIC_KEY");
  if(!/^postgres(?:ql)?:\/\//i.test(db))throw new Error("BACKUP_READER_DB_URL must be a PostgreSQL connection URL.");
  if(/[\r\n\u0000]/.test(recipient))throw new Error("AGE_PUBLIC_KEY must be a single-line age recipient.");
  const dir=path.resolve(process.env.BACKUP_OUTPUT_DIR||path.join(process.cwd(),"backup-output"));await mkdir(dir,{recursive:true,mode:0o700});
  const createdAt=new Date().toISOString(),stamp=createdAt.replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
  const name="qamariya-db-"+stamp+".dump.age",archive=path.join(dir,name),raw=path.join(dir,name.replace(/\.age$/,"")),manifestPath=archive+".manifest.json";
  const env={...process.env,PGDATABASE:db,PGSSLMODE:"require",PGCONNECT_TIMEOUT:"15"};
  try{
    await run("pg_dump",["--format=custom","--no-owner","--no-acl","--schema=public","--lock-wait-timeout=30s"],{env,stdoutPath:raw});
    await chmod(raw,0o600);await run("age",["--recipient",recipient,"--output",archive,raw],{env:process.env});await chmod(archive,0o600);
    const size=(await stat(archive)).size;if(!size)throw new Error("Encrypted backup archive is empty.");
    const sha256=createHash("sha256").update(await readFile(archive)).digest("hex");
    const sourceCommit=/^[a-f0-9]{40}$/i.test(process.env.GITHUB_SHA||"")?process.env.GITHUB_SHA.toLowerCase():"local";
    const manifest=createBackupManifest({archiveName:name,createdAt,sourceCommit,sha256,bytes:size});
    const tmp=manifestPath+".tmp";await writeFile(tmp,JSON.stringify(manifest,null,2)+"\n",{flag:"wx",mode:0o600});await rename(tmp,manifestPath);await chmod(manifestPath,0o600);
    process.stdout.write("Encrypted database backup created: "+name+"\nSHA-256: "+sha256+"\n");
  }finally{await rm(raw,{force:true});}
}
main().catch(e=>{process.stderr.write("QAMARIYA backup failed: "+(e instanceof Error?e.message:"unknown error")+"\n");process.exitCode=1});
