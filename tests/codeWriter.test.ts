import { describe, it, expect } from "vitest";
import { validateGeneratedCode, buildInstallInstructions } from "../src/trigger/codeWriter";

const VALID_CODE = `
from fastmcp import FastMCP
import os
import httpx

mcp = FastMCP("Linear")
API_KEY = os.environ.get("LINEAR_API_KEY", "")
BASE_URL = "https://api.linear.app/graphql"

@mcp.tool()
def create_issue(title: str, team_id: str) -> dict:
    """Create a new Linear issue"""
    query = "mutation { issueCreate(input: {title: $title}) { issue { id } } }"
    response = httpx.post(BASE_URL, json={"query": query}, headers={"Authorization": API_KEY})
    return response.json()

@mcp.tool()
def get_issues(team_id: str) -> dict:
    """List issues for a team"""
    query = "query { issues { nodes { id title } } }"
    response = httpx.post(BASE_URL, json={"query": query}, headers={"Authorization": API_KEY})
    return response.json()

if __name__ == "__main__":
    mcp.run()
`;

const MISSING_DECORATOR = `
from fastmcp import FastMCP
import os

mcp = FastMCP("Linear")
API_KEY = os.environ.get("LINEAR_API_KEY", "")

def create_issue(title: str) -> dict:
    """Create issue"""
    pass

if __name__ == "__main__":
    mcp.run()
`;

const MISSING_RUN = `
from fastmcp import FastMCP
import os

mcp = FastMCP("Linear")
API_KEY = os.environ.get("LINEAR_API_KEY", "")

@mcp.tool()
def create_issue(title: str) -> dict:
    """Create issue"""
    pass
`;

const HARDCODED_KEY = `
from fastmcp import FastMCP
import httpx

mcp = FastMCP("Linear")
API_KEY = "lin_api_abc123hardcoded"

@mcp.tool()
def create_issue(title: str) -> dict:
    """Create issue"""
    pass

if __name__ == "__main__":
    mcp.run()
`;

describe("validateGeneratedCode", () => {
  it("passes valid FastMCP code", () => {
    const result = validateGeneratedCode(VALID_CODE);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(result.toolNames).toContain("create_issue");
    expect(result.toolNames).toContain("get_issues");
  });

  it("catches missing @mcp.tool() decorators", () => {
    const result = validateGeneratedCode(MISSING_DECORATOR);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("decorator"))).toBe(true);
  });

  it("catches missing mcp.run() call", () => {
    const result = validateGeneratedCode(MISSING_RUN);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("mcp.run()"))).toBe(true);
  });

  it("catches hardcoded API key", () => {
    const result = validateGeneratedCode(HARDCODED_KEY);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.includes("os.environ"))).toBe(true);
  });
});

describe("buildInstallInstructions", () => {
  it("includes pip install fastmcp", () => {
    const instructions = buildInstallInstructions("Linear", "LINEAR_API_KEY");
    expect(instructions).toContain("pip install fastmcp");
  });

  it("includes the env var name", () => {
    const instructions = buildInstallInstructions("Linear", "LINEAR_API_KEY");
    expect(instructions).toContain("LINEAR_API_KEY");
  });

  it("includes claude settings json snippet", () => {
    const instructions = buildInstallInstructions("Linear", "LINEAR_API_KEY");
    expect(instructions).toContain("mcpServers");
  });
});
