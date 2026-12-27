// PreToolUse hook for Bash: blocks commands an agent should never run in this repo.
// Exit code 2 blocks the call and sends the reason back to the agent.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const cmd = input.tool_input?.command ?? "";

const rules = [
  [/\brm\s+-rf?\s+(\/|~|\.)(\s|$)/, "Refusing recursive delete of the repo or home directory."],
  [/\.env\b/, "Secrets in .env are off-limits to agents."],
  [/git\s+push\s+.*--force/, "Force-push is not allowed."],
  [/curl\s+.*-X\s*(POST|PUT|PATCH|DELETE)/i, "No write calls to external APIs from the shell. This project is read-only."],
];

for (const [re, reason] of rules) {
  if (re.test(cmd)) {
    console.error(`Blocked by guard-bash: ${reason}\nCommand: ${cmd}`);
    process.exit(2);
  }
}
