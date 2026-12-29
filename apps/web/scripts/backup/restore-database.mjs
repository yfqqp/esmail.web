import { spawn } from "node:child_process";
import { stat,readFile } from "node:fs/promises";
import { validateRestoreTarget,postgresClientEnvironment,minimalToolEnvironment,parseBackupManifest,assertRestoreTargetEmpty,assertRowCountsMatch } from "./backup-contract.mjs";
import { readPublicTableCounts,readPublicSchemaObjectCount } from "./postgres-snapshot.mjs";
function run(command,args,env){const child=spawn(command,args,{env,stdio:["ignore","ignore","pipe"]});let diagnostic="";child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});return new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",code=>code===0?resolve():reject(new Error(command+" failed with exit code "+code+(diagnostic?"; diagnostic output was suppressed.":"."))))});}
async function main(){
 if(process.env.QAMARIYA_RESTORE_CONFIRM!=="RESTORE_TO_SCRATCH")throw new Error("Restore requires the explicit RESTORE_TO_SCRATCH confirmation.");
 const [archive,manifestPath]=process.argv.slice(2);if(!archive||!manifestPath)throw new Error("A decrypted dump and its manifest are required.");
 const db=process.env.RESTORE_TEST_DB_URL,target=validateRestoreTarget(db),manifest=parseBackupManifest(JSON.parse(await readFile(manifestPath,"utf8"))),info=await stat(archive);
 if(!info.isFile()||info.size<1)throw new Error("The decrypted database dump is empty or unavailable.");
 const env=postgresClientEnvironment(db);await run("pg_restore",["--list",archive],minimalToolEnvironment());
 assertRestoreTargetEmpty(await readPublicSchemaObjectCount(env));
 // No --clean or --if-exists: refuse existing public-schema objects and never overwrite them.
 await run("pg_restore",["--exit-on-error","--no-owner","--no-acl","--dbname",target.database,archive],env);
 const actual=await readPublicTableCounts(env);assertRowCountsMatch(manifest.rowCounts,actual);
 process.stdout.write("Scratch restore and per-table row-count verification passed for "+target.database+" on "+target.hostname+".\n");
}
main().catch(e=>{process.stderr.write("QAMARIYA restore test failed: "+(e instanceof Error?e.message:"unknown error")+"\n");process.exitCode=1});
