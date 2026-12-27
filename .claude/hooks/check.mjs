// PostToolUse hook for Edit/Write: typecheck and run tests after every change to TypeScript.
// On failure the output goes back to the agent (exit 2), so it fixes the problem before moving on.
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const input = JSON.parse(readFileSync(0, "utf8"));
const path = input.tool_input?.file_path ?? "";
if (!/\.(ts|mts)$/.test(path)) process.exit(0);

try {
  execSync("npm run -s typecheck && npm test --silent", { stdio: "pipe", encoding: "utf8" });
} catch (e) {
  console.error(`Typecheck/tests failed after editing ${path}:\n${(e.stdout ?? "") + (e.stderr ?? "")}`.slice(0, 4000));
  process.exit(2);
}
