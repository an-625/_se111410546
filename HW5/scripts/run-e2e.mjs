import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const healthUrl = "http://127.0.0.1:3000/api/health";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(" ")} exited with ${code ?? signal}`));
      }
    });
  });
}

async function waitForHealth(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(healthUrl);
      if (response.ok) {
        const body = await response.json();
        if (body.status === "ok") return;
      }
    } catch {
      // Server is not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Timed out waiting for ${healthUrl}`);
}

const playwrightCli = path.join(root, "node_modules", "playwright", "cli.js");
let exitCode = 0;

await run("docker", ["compose", "up", "-d", "--build", "app"]);

try {
  await waitForHealth(10 * 60 * 1000);
  await run(process.execPath, [playwrightCli, "test", "-c", "e2e/playwright.config.ts"]);
} catch (error) {
  console.error(error.message);
  exitCode = 1;
  try {
    await run("docker", ["compose", "logs", "--no-color", "app"]);
  } catch {
    // Ignore logging failures.
  }
} finally {
  try {
    await run("docker", ["compose", "down", "--remove-orphans"]);
  } catch (error) {
    console.error(`warning: ${error.message}`);
  }
}

process.exit(exitCode);
