import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { verifyBackupFiles } from "./backup-contract.mjs";
function required(n){const v=process.env[n];if(typeof v!=="string"||!v.trim())throw new Error("Required backup recording configuration is missing: "+n);return v.trim();}
async function main(){
  const [archive,manifestFile]=process.argv.slice(2);if(!archive||!manifestFile)throw new Error("Archive and manifest paths are required.");
  const db=required("BACKUP_RECORDER_DB_URL");if(!/^postgres(?:ql)?:\/\//i.test(db))throw new Error("BACKUP_RECORDER_DB_URL must be a PostgreSQL connection URL.");
  const {manifest,tag}=await verifyBackupFiles({archivePath:archive,manifestPath:manifestFile});
  const kind=process.env.QAMARIYA_BACKUP_KIND||"backup";if(!["backup","restore_test"].includes(kind))throw new Error("Unsupported backup run kind.");
  const started=process.env.QAMARIYA_BACKUP_STARTED_AT||manifest.createdAt;if(!Number.isFinite(Date.parse(started)))throw new Error("Backup run start time is invalid.");
  const completed=new Date().toISOString(),elapsed=Math.max(0,Date.parse(completed)-Date.parse(started));
  const vars=[["run_id",randomUUID()],["kind",kind],["archive_tag",tag],["archive_sha256",manifest.sha256],["archive_bytes",String(manifest.bytes)],["source_commit",manifest.sourceCommit],["started_at",new Date(started).toISOString()],["completed_at",completed],["elapsed_ms",String(elapsed)]];
  const sql="INSERT INTO public.qamariya_backup_runs (id,kind,status,archive_tag,archive_sha256,archive_bytes,schema_name,source_commit,started_at,completed_at,elapsed_ms) VALUES (:'run_id',:'kind','success',:'archive_tag',:'archive_sha256',:archive_bytes,'public',:'source_commit',:'started_at'::timestamptz,:'completed_at'::timestamptz,:elapsed_ms)";
  const args=["-X","-v","ON_ERROR_STOP=1","-c",sql];for(const [k,v] of vars)args.push("-v",k+"="+v);
  const child=spawn("psql",args,{env:{...process.env,PGDATABASE:db,PGSSLMODE:"require",PGCONNECT_TIMEOUT:"15"},stdio:["ignore","ignore","pipe"]});
  let diagnostic="";child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});
  await new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",code=>code===0?resolve():reject(new Error("Backup run recording failed with exit code "+code+(diagnostic?"; diagnostic output was suppressed.":"."))))});
  process.stdout.write("Backup run recorded: "+kind+" / success.\n");
}
main().catch(e=>{process.stderr.write("QAMARIYA backup recording failed: "+(e instanceof Error?e.message:"unknown error")+"\n");process.exitCode=1});
