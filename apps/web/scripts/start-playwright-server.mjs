import { spawn } from "node:child_process";

const port = process.env.PLAYWRIGHT_PORT ?? "4173";
const command = process.platform === "win32" ? "npm.cmd" : "npm";
const server = spawn(command, ["run", "start", "--", "-p", port], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    QAMARIYA_ENABLE_TEST_ROUTES: "true",
    // Server-rendered CMS detail pages call the public API through the same
    // Next.js process. Do not use the legacy :3000 development fallback here.
    QAMARIYA_CMS_PUBLIC_ORIGIN: "http://127.0.0.1:" + port + "/"
  },
  stdio: "inherit",
  shell: process.platform === "win32"
});

let stopping = false;
function stop(signal) {
  if (stopping) return;
  stopping = true;
  if (server.exitCode === null && server.signalCode === null) server.kill(signal);
}
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
server.on("error", error => {
  process.stderr.write("Unable to start the Playwright Next.js server: " + error.message + "\n");
  process.exitCode = 1;
});
server.on("exit", (code, signal) => {
  process.exitCode = code ?? (stopping ? 0 : signal ? 1 : 0);
});
