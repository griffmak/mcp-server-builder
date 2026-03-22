import { task } from "@trigger.dev/sdk/v3";
import { callClaude } from "../lib/claude";
import type { ToolPlan, ValidationResult, GeneratedServer } from "../lib/types";
import * as fs from "fs";
import * as path from "path";

const WRITE_SYSTEM_PROMPT = `You are an expert Python developer writing FastMCP servers. FastMCP is a Python library for building MCP (Model Context Protocol) servers. Write clean, correct Python code. Return ONLY the Python code — no markdown fences, no explanation, just the .py file contents.`;

function buildWritePrompt(plan: ToolPlan): string {
  return `
Write a complete, installable FastMCP Python server for the ${plan.apiName} API.

API details:
- Name: ${plan.apiName}
- Base URL: ${plan.baseUrl}
- Auth: ${plan.authPattern} token, sent as "${plan.authHeader}" header
- Env var for API key: ${plan.authEnvVar}

Tools to implement:
${JSON.stringify(plan.tools, null, 2)}

Requirements:
1. Import: from fastmcp import FastMCP, import os, import httpx
2. Create: mcp = FastMCP("${plan.apiName}")
3. Read auth: API_KEY = os.environ.get("${plan.authEnvVar}", "")
4. Each tool MUST have @mcp.tool() decorator
5. Each tool MUST have Python type hints on all parameters
6. Each tool MUST have a docstring (Claude reads this to understand the tool)
7. Use httpx.post() or httpx.get() for API calls
8. End with: if __name__ == "__main__": mcp.run()

For GraphQL APIs, use httpx.post(BASE_URL, json={"query": "...", "variables": {...}}, headers={"Authorization": API_KEY})
For REST APIs, use httpx.get/post(endpoint, headers={"Authorization": f"Bearer {API_KEY}"})

Return ONLY the Python code.
`;
}

export function validateGeneratedCode(code: string): ValidationResult {
  const issues: string[] = [];

  const decoratorMatches = code.match(/@mcp\.tool\(\)/g);
  if (!decoratorMatches || decoratorMatches.length === 0) {
    issues.push("No @mcp.tool() decorator found");
  }

  if (!code.includes("mcp.run()")) {
    issues.push("Missing mcp.run() call in __main__");
  }

  if (!code.includes("os.environ")) {
    issues.push("API key should be read from os.environ, not hardcoded");
  }

  const toolNameRegex = /def (\w+)\(/g;
  const toolNames: string[] = [];
  let match;
  while ((match = toolNameRegex.exec(code)) !== null) {
    if (match[1] !== "main") {
      toolNames.push(match[1]);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    toolNames,
  };
}

export function buildInstallInstructions(
  apiName: string,
  envVar: string
): string {
  const fileName = `${apiName.toLowerCase().replace(/\s+/g, "-")}-mcp-server.py`;
  return `
## Install Instructions

1. Install dependencies:
   pip install fastmcp httpx

2. Set your API key:
   export ${envVar}=your_api_key_here

3. Add to Claude Code settings (~/.claude/settings.json):
   {
     "mcpServers": {
       "${apiName.toLowerCase()}": {
         "command": "python",
         "args": ["${fileName}"],
         "env": { "${envVar}": "your_api_key_here" }
       }
     }
   }

4. Restart Claude Code
`.trim();
}

function stripCodeFences(code: string): string {
  return code
    .replace(/^```python\s*/m, "")
    .replace(/^```\s*/m, "")
    .replace(/```\s*$/m, "")
    .trim();
}

export const codeWriterTask = task({
  id: "code-writer",
  run: async (payload: ToolPlan): Promise<GeneratedServer> => {
    console.log(
      `Writing FastMCP server for ${payload.apiName} (${payload.tools.length} tools)`
    );

    let code = await callClaude(
      WRITE_SYSTEM_PROMPT,
      buildWritePrompt(payload),
      4096
    );
    code = stripCodeFences(code);

    let validation = validateGeneratedCode(code);
    console.log(`Initial validation: ${validation.valid ? "PASS" : "FAIL"}`);

    if (!validation.valid) {
      console.log(
        `Issues found: ${validation.issues.join(", ")}. Requesting fix...`
      );
      const fixPrompt = `
This FastMCP server code has issues:
${validation.issues.join("\n")}

Original code:
${code}

Fix ALL issues and return the corrected Python code only.
`;
      code = await callClaude(WRITE_SYSTEM_PROMPT, fixPrompt, 4096);
      code = stripCodeFences(code);
      validation = validateGeneratedCode(code);
      console.log(`Post-fix validation: ${validation.valid ? "PASS" : "FAIL"}`);
    }

    const outputDir = path.join(process.cwd(), "output");
    const safeName = payload.apiName.toLowerCase().replace(/\s+/g, "-");
    const fileName = `${safeName}-mcp-server.py`;
    const outputPath = path.join(outputDir, fileName);

    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(outputPath, code, "utf8");

    const installInstructions = buildInstallInstructions(
      payload.apiName,
      payload.authEnvVar
    );
    const instructionsPath = path.join(outputDir, `${safeName}-install.md`);
    fs.writeFileSync(instructionsPath, installInstructions, "utf8");

    console.log(`Written to: ${outputPath}`);
    console.log(`Tools generated: ${validation.toolNames.join(", ")}`);

    return {
      code,
      toolCount: validation.toolNames.length,
      outputPath,
      validation,
    };
  },
});
