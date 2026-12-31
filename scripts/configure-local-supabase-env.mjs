import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let statusOutput;
try {
  statusOutput = execFileSync(
    "supabase",
    ["stack", "status", "--stack", "default", "--env", "--output-format", "text"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
} catch {
  console.error("Could not read local Supabase status. Start Supabase first.");
  process.exit(1);
}

const values = new Map();
for (const line of statusOutput.split(/\r?\n/)) {
  const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
  if (!match) continue;
  const rawValue = match[2] ?? "";
  let value = rawValue;
  if (rawValue.startsWith("'") && rawValue.endsWith("'")) {
    value = rawValue.slice(1, -1);
  } else if (rawValue.startsWith('"') && rawValue.endsWith('"')) {
    try {
      value = JSON.parse(rawValue);
    } catch {
      continue;
    }
  }
  values.set(match[1], value);
}

const apiUrl = values.get("API_URL");
const anonKey = values.get("ANON_KEY");
if (!apiUrl || !anonKey || !apiUrl.startsWith("http://127.0.0.1:")) {
  console.error("Local Supabase did not report a loopback API URL and anon key.");
  process.exit(1);
}

const localEnv = [
  `SUPABASE_URL=${apiUrl}`,
  `SUPABASE_PUBLISHABLE_KEY=${anonKey}`,
  `VITE_SUPABASE_URL=${apiUrl}`,
  `VITE_SUPABASE_PUBLISHABLE_KEY=${anonKey}`,
  "",
].join("\n");
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
writeFileSync(resolve(repoRoot, ".env.local"), localEnv, { mode: 0o600 });
console.log("Wrote local Supabase settings to ignored .env.local; key values were not displayed.");