import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function findMissingCiTestScripts(packageJson, workflowText) {
  const scripts = packageJson?.scripts;
  if (!scripts || typeof scripts !== "object" || Array.isArray(scripts)) {
    throw new TypeError("The web package must define a scripts object.");
  }
  if (typeof workflowText !== "string" || workflowText.length === 0) {
    throw new TypeError("The CI workflow must be non-empty text.");
  }

  return Object.keys(scripts)
    .filter((name) => name.startsWith("test:"))
    .filter((name) => !workflowText.includes(`npm run ${name} --workspace @qamariya/web`))
    .sort();
}

async function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const packagePath = resolve(here, "../../package.json");
  const workflowPath = resolve(here, "../../../.github/workflows/ci.yml");
  const [packageText, workflowText] = await Promise.all([
    readFile(packagePath, "utf8"),
    readFile(workflowPath, "utf8"),
  ]);
  const missing = findMissingCiTestScripts(JSON.parse(packageText), workflowText);
  if (missing.length) {
    console.error("CI does not execute these web test scripts:");
    for (const name of missing) console.error(` - ${name}`);
    process.exitCode = 1;
    return;
  }
  const count = Object.keys(JSON.parse(packageText).scripts).filter((name) => name.startsWith("test:")).length;
  console.log(`CI coverage passed: all ${count} web test scripts are invoked by the workflow.`);
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  await main();
}
