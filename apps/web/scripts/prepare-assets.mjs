import { cpSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const repositoryRoot = resolve(process.cwd(), "../..");
const publicRoot = resolve(process.cwd(), "public");

const assets = [
  ["assets/profile.webp", "assets/profile.webp"],
  ["assets/brand", "assets/brand"],
  ["assets/achievements", "assets/achievements"],
  ["assets/courses", "assets/courses"],
  ["favicon", "favicon"]
];

for (const [sourcePath, destinationPath] of assets) {
  const source = resolve(repositoryRoot, sourcePath);
  const destination = resolve(publicRoot, destinationPath);

  if (!existsSync(source)) {
    throw new Error(`Required QAMARIYA asset source is missing: ${sourcePath}`);
  }

  mkdirSync(resolve(destination, ".."), { recursive: true });
  cpSync(source, destination, { recursive: true, force: true });
}

console.log("QAMARIYA public assets prepared from the preserved repository assets.");
