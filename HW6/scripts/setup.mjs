import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const DB_NAME = "guestbook-db";
const isWin = process.platform === "win32";

function run(args, opts = {}) {
  const res = spawnSync(isWin ? "npx.cmd" : "npx", args, {
    cwd: root,
    shell: isWin,
    stdio: opts.capture ? ["inherit", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
  });

  if (res.status !== 0) {
    if (opts.allowFail) return null;
    console.error(`\nCommand failed: npx ${args.join(" ")}`);
    process.exit(res.status ?? 1);
  }
  return res.stdout ?? "";
}

function readDatabases() {
  const out = run(["wrangler", "d1", "list", "--json"], {
    capture: true,
    allowFail: true,
  });
  if (!out) return [];
  try {
    const match = out.match(/\[[\s\S]*\]/);
    return match ? JSON.parse(match[0]) : [];
  } catch {
    return [];
  }
}

console.log("Checking Cloudflare authentication...");
const whoami = run(["wrangler", "whoami"], { capture: true, allowFail: true });
if (whoami === null) {
  console.error(
    "\nNot logged in to Cloudflare. Run this first:\n\n  npx wrangler login\n"
  );
  process.exit(1);
}

let databaseId = readDatabases().find((db) => db.name === DB_NAME)?.uuid;

if (!databaseId) {
  console.log(`\nCreating D1 database "${DB_NAME}"...`);
  run(["wrangler", "d1", "create", DB_NAME]);
  databaseId = readDatabases().find((db) => db.name === DB_NAME)?.uuid;
}

if (!databaseId) {
  console.error(
    `\nCould not find or create the "${DB_NAME}" database. ` +
      "Create it with `npx wrangler d1 create " +
      DB_NAME +
      "` and set database_id in wrangler.jsonc manually."
  );
  process.exit(1);
}

const configPath = join(root, "wrangler.jsonc");
const config = readFileSync(configPath, "utf8");
writeFileSync(
  configPath,
  config.replace(/"database_id":\s*"[^"]*"/, `"database_id": "${databaseId}"`)
);

console.log(`\nDatabase ID: ${databaseId}`);
console.log("Applying schema to the remote database...");
run(["wrangler", "d1", "execute", DB_NAME, "--remote", "--file=./schema.sql"]);

console.log("\nSetup complete. Deploy with:\n\n  npm run deploy\n");
