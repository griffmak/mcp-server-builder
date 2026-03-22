import { describe, it, expect } from "vitest";
import { selectBestTools } from "../src/trigger/toolPlanner";
import type { DocAnalysis } from "../src/lib/types";

const mockAnalysis: DocAnalysis = {
  apiName: "Linear",
  baseUrl: "https://api.linear.app/graphql",
  authPattern: "bearer",
  authHeader: "Authorization",
  authEnvVar: "LINEAR_API_KEY",
  operations: [
    {
      name: "Create Issue",
      endpoint: "issueCreate",
      method: "MUTATION",
      description: "Create a new issue",
      parameters: [
        { name: "title", type: "str", required: true, description: "Issue title" },
        { name: "team_id", type: "str", required: true, description: "Team ID" },
      ],
    },
    {
      name: "Get Issues",
      endpoint: "issues",
      method: "QUERY",
      description: "List issues",
      parameters: [],
    },
  ],
};

describe("selectBestTools", () => {
  it("returns a ToolPlan with correct metadata from DocAnalysis", () => {
    const plan = selectBestTools(mockAnalysis, {
      tools: [
        {
          name: "create_issue",
          description: "Create a new Linear issue",
          parameters: [
            { name: "title", type: "str", required: true, description: "Issue title" },
          ],
          endpoint: "issueCreate",
          method: "MUTATION",
        },
      ],
      rationale: "create_issue is the most useful action for daily work",
    });

    expect(plan.apiName).toBe("Linear");
    expect(plan.baseUrl).toBe("https://api.linear.app/graphql");
    expect(plan.authEnvVar).toBe("LINEAR_API_KEY");
    expect(plan.tools).toHaveLength(1);
    expect(plan.tools[0].name).toBe("create_issue");
    expect(plan.rationale).toBeTruthy();
  });

  it("preserves all tool fields", () => {
    const plan = selectBestTools(mockAnalysis, {
      tools: [
        {
          name: "get_issues",
          description: "List Linear issues",
          parameters: [],
          endpoint: "issues",
          method: "QUERY",
        },
      ],
      rationale: "useful for reading state",
    });

    expect(plan.tools[0].endpoint).toBe("issues");
    expect(plan.tools[0].method).toBe("QUERY");
  });
});
