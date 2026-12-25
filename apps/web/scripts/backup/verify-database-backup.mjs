import { verifyBackupFiles } from "./backup-contract.mjs";
const [archivePath,manifestPath,expectedTag]=process.argv.slice(2);
if(!archivePath||!manifestPath){process.stderr.write("Usage: node verify-database-backup.mjs <archive.dump.age> <manifest.json> [expected-release-tag]\n");process.exitCode=2;}
else try{const r=await verifyBackupFiles({archivePath,manifestPath});if(expectedTag&&expectedTag!==r.tag)throw new Error("Release tag does not match the backup manifest.");process.stdout.write("Backup integrity verified: "+r.tag+" ("+r.manifest.bytes+" bytes)\n");}
catch(e){process.stderr.write("Backup verification failed: "+(e instanceof Error?e.message:"unknown error")+"\n");process.exitCode=1;}
