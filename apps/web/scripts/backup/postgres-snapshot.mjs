import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { validateRowCounts } from "./backup-contract.mjs";
const COUNTS_SQL = "SELECT COALESCE(jsonb_object_agg(table_name,row_count),'{}'::jsonb)::text FROM (SELECT c.relname AS table_name,(xpath('/table/row/row_count/text()',query_to_xml(format('SELECT count(*) AS row_count FROM %I.%I',n.nspname,c.relname),false,false,'')))[1]::text::bigint AS row_count FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','m') ORDER BY c.relname) AS public_table_counts";
const PUBLIC_SCHEMA_OBJECT_COUNT_SQL = "SELECT ("
 + "(SELECT count(*) FROM pg_catalog.pg_class WHERE relnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_proc WHERE pronamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_type WHERE typnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_operator WHERE oprnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_opclass WHERE opcnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_opfamily WHERE opfnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_conversion WHERE connamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_collation WHERE collnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_ts_config WHERE cfgnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_ts_dict WHERE dictnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_ts_parser WHERE prsnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_ts_template WHERE tmplnamespace='public'::regnamespace) + "
 + "(SELECT count(*) FROM pg_catalog.pg_extension WHERE extnamespace='public'::regnamespace)"
 + ")::text";
function diagnosticError(label,diagnostic){return new Error(label+" failed"+(diagnostic?"; PostgreSQL diagnostic output was suppressed.":"."));}
export async function readPublicTableCounts(env){
 const child=spawn("psql",["-X","-A","-t","-q","-v","ON_ERROR_STOP=1","-c",COUNTS_SQL],{env,stdio:["ignore","pipe","pipe"]});
 let stdout="",diagnostic="";child.stdout.setEncoding("utf8");child.stdout.on("data",c=>{stdout+=c});child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});
 const code=await new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",resolve)});
 if(code!==0)throw diagnosticError("Public table row-count query",diagnostic);
 return validateRowCounts(JSON.parse(stdout.trim()||"{}"));
}
export async function readPublicSchemaObjectCount(env){
 const child=spawn("psql",["-X","-A","-t","-q","-v","ON_ERROR_STOP=1","-c",PUBLIC_SCHEMA_OBJECT_COUNT_SQL],{env,stdio:["ignore","pipe","pipe"]});
 let stdout="",diagnostic="";child.stdout.setEncoding("utf8");child.stdout.on("data",c=>{stdout+=c});child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});
 const code=await new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",resolve)});
 if(code!==0)throw diagnosticError("Public schema object-count query",diagnostic);
 const value=stdout.trim();if(!/^(0|[1-9][0-9]*)$/.test(value))throw new Error("Public schema object-count query returned an invalid result.");
 const count=Number(value);if(!Number.isSafeInteger(count))throw new Error("Public schema object count exceeds the safe integer range.");
 return count;
}
export async function beginBackupSnapshot(env){
 const child=spawn("psql",["-X","-A","-t","-q","-v","ON_ERROR_STOP=1"],{env,stdio:["pipe","pipe","pipe"]});
 let diagnostic="";child.stderr.on("data",c=>{if(diagnostic.length<2048)diagnostic+=c.toString("utf8")});
 const closed=new Promise((resolve,reject)=>{child.once("error",reject);child.once("close",code=>code===0?resolve():reject(diagnosticError("Backup snapshot session",diagnostic)))});
 const lines=createInterface({input:child.stdout});
 const linePromise=new Promise((resolve,reject)=>{
  const onLine=line=>{if(line.includes("\t")){lines.off("line",onLine);resolve(line)}};
  lines.on("line",onLine);child.once("close",()=>reject(diagnosticError("Backup snapshot export",diagnostic)));
 });
 try{
  child.stdin.write("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n");
  child.stdin.write("SELECT pg_export_snapshot() || chr(9) || ("+COUNTS_SQL+");\n");
  const line=await linePromise,separator=line.indexOf("\t");
  if(separator<1)throw new Error("Backup snapshot response is malformed.");
  const snapshot=line.slice(0,separator),rowCounts=validateRowCounts(JSON.parse(line.slice(separator+1)));
  if(!/^[0-9A-Fa-f-]+$/.test(snapshot))throw new Error("PostgreSQL returned an invalid exported snapshot identifier.");
  let isClosed=false;
  return Object.freeze({snapshot,rowCounts,close:async()=>{if(isClosed)return;isClosed=true;child.stdin.end("COMMIT;\n\\q\n");await closed;}});
 }catch(error){child.kill();await Promise.allSettled([closed]);throw error;}
}
