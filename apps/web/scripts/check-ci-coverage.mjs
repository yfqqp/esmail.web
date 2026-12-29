import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export function findMissingCiTestScripts(packageJson, workflowText) {
  if (!packageJson || typeof packageJson !== "object" || Array.isArray(packageJson)) {
    throw new TypeError("package.json must be an object");
  }
  if (!packageJson.scripts || typeof packageJson.scripts !== "object" || Array.isArray(packageJson.scripts)) {
    throw new TypeError("package.json scripts object is required");
  }
  if (typeof workflowText !== "string" || workflowText.trim().length === 0) {
    throw new TypeError("workflow must be non-empty text");
  }

  const testScripts = Object.keys(packageJson.scripts)
    .filter((name) => name.startsWith("test:"))
    .sort();
  return testScripts.filter((name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const command = new RegExp(`npm\\s+run\\s+${escaped}(?=\\s|$)`);
    return !command.test(workflowText);
  });
}

async function main() {
  const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
  const repositoryRoot = path.resolve(scriptDirectory, "../../..");
  const packagePath = path.join(scriptDirectory, "../package.json");
  const workflowPath = path.join(repositoryRoot, ".github/workflows/ci.yml");
  const [packageText, workflowText] = await Promise.all([
    readFile(packagePath, "utf8"),
    readFile(workflowPath, "utf8"),
  ]);
  const missing = findMissingCiTestScripts(JSON.parse(packageText), workflowText);
  if (missing.length) {
    console.error(`CI is missing ${missing.length} test script(s):`);
    for (const name of missing) console.error(` - ${name}`);
    process.exitCode = 1;
    return;
  }
  console.log("CI coverage passed: every package test script is invoked by the workflow.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error("CI coverage check could not complete:", error.message);
    process.exitCode = 1;
  });
}
