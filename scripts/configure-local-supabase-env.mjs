import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let statusOutput;

try {
  statusOutput = execFileSync(
    "supabase",
    ["status", "-o", "env"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
} catch (error) {
  console.error("Could not read local Supabase status.");
  console.error(error.stderr?.toString() || error.message);
  process.exit(1);
}

const values = new Map();

for (const line of statusOutput.split(/\r?\n/)) {
  const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
  if (!match) continue;

  let value = match[2];

  if (
    (value.startsWith("'") && value.endsWith("'")) ||
    (value.startsWith('"') && value.endsWith('"'))
  ) {
    value = value.slice(1, -1);
  }

  values.set(match[1], value);
}

const apiUrl = values.get("API_URL");
const anonKey = values.get("ANON_KEY");

if (!apiUrl || !anonKey || !apiUrl.startsWith("http://127.0.0.1:")) {
  console.error("Local Supabase URL or anon key missing.");
  process.exit(1);
}

const localEnv = [
  `SUPABASE_URL=${apiUrl}`,
  `SUPABASE_PUBLISHABLE_KEY=${anonKey}`,
  `VITE_SUPABASE_URL=${apiUrl}`,
  `VITE_SUPABASE_PUBLISHABLE_KEY=${anonKey}`,
  "",
].join("\n");

const repoRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  ".."
);

writeFileSync(resolve(repoRoot, ".env.local"), localEnv, {
  mode: 0o600,
});

console.log("Local Supabase settings written to .env.local.");
