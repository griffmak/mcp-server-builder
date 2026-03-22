import { task } from "@trigger.dev/sdk/v3";
import { callClaudeJSON } from "../lib/claude";
import type { DocAnalysis, ToolDefinition, ToolPlan } from "../lib/types";

const SYSTEM_PROMPT = `You are designing an MCP (Model Context Protocol) server. MCP servers give Claude tools to call external APIs. Your job is to select the best operations to expose as tools. Return ONLY valid JSON — no markdown, no explanation.`;

function buildUserPrompt(analysis: DocAnalysis): string {
  return `
API: ${analysis.apiName}
Base URL: ${analysis.baseUrl}
Total operations available: ${analysis.operations.length}

All operations:
${JSON.stringify(analysis.operations, null, 2)}

Select the 5-8 MOST VALUABLE operations to expose as MCP tools. Criteria:
1. Actions Claude would actually take on a user's behalf (create, update, search)
2. Self-contained inputs — no complex pre-setup required
3. High everyday utility — things a user would naturally ask Claude to do
4. No redundant duplicates — pick the most useful variant if similar operations exist

For each selected tool, convert the operation name to snake_case (e.g. "Create Issue" → "create_issue").
Make the description something Claude would understand as an instruction (e.g. "Create a new Linear issue with a title and description").

Return JSON:
{
  "tools": [
    {
      "name": "snake_case_function_name",
      "description": "What this tool does — Claude-readable",
      "parameters": [same shape as input parameters],
      "endpoint": "original endpoint name",
      "method": "original method"
    }
  ],
  "rationale": "1-2 sentences explaining why these tools were chosen"
}
`;
}

export interface PlannerOutput {
  tools: ToolDefinition[];
  rationale: string;
}

export function selectBestTools(
  analysis: DocAnalysis,
  plannerOutput: PlannerOutput
): ToolPlan {
  return {
    apiName: analysis.apiName,
    baseUrl: analysis.baseUrl,
    authPattern: analysis.authPattern,
    authHeader: analysis.authHeader,
    authEnvVar: analysis.authEnvVar,
    tools: plannerOutput.tools,
    rationale: plannerOutput.rationale,
  };
}

export const toolPlannerTask = task({
  id: "tool-planner",
  run: async (payload: DocAnalysis): Promise<ToolPlan> => {
    console.log(
      `Planning tools for ${payload.apiName} (${payload.operations.length} operations available)`
    );

    const plannerOutput = await callClaudeJSON<PlannerOutput>(
      SYSTEM_PROMPT,
      buildUserPrompt(payload),
      2048
    );

    const plan = selectBestTools(payload, plannerOutput);
    console.log(
      `Selected ${plan.tools.length} tools: ${plan.tools.map((t) => t.name).join(", ")}`
    );
    console.log(`Rationale: ${plan.rationale}`);

    return plan;
  },
});
