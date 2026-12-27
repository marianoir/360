// Starts the built MCP server over stdio and calls its tools like an MCP client would.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({ command: "node", args: ["--no-warnings", "dist/server.js"] });
const client = new Client({ name: "smoke", version: "0.0.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log("tools:", tools.map((t) => t.name).join(", "));

const show = async (name, args) => {
  const res = await client.callTool({ name, arguments: args });
  console.log(`\n> ${name} ${JSON.stringify(args)}`);
  const data = JSON.parse(res.content[0].text);
  console.log(JSON.stringify(data.summary ? { processor: data.processor, overall: data.overall, summary: data.summary, findings: data.findings.map((f) => f.message) } : data, null, 2));
};

await show("lookup_payment", { reference: "BK-55008" });
await show("reconcile_payments", { processor: "adyen" });
await show("explain_status", { status: "authorized" });
await client.close();
