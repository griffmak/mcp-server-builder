import { task } from "@trigger.dev/sdk/v3";
import { docReaderTask } from "./docReader";
import { toolPlannerTask } from "./toolPlanner";
import { codeWriterTask } from "./codeWriter";
import type { GeneratedServer } from "../lib/types";

export const mcpBuilderPipeline = task({
  id: "mcp-builder-pipeline",
  run: async (payload: { url: string }): Promise<GeneratedServer> => {
    console.log(`\n=== MCP Server Builder ===`);
    console.log(`Input URL: ${payload.url}`);
    console.log(`Starting pipeline...\n`);

    // Task 1: Read the docs
    console.log(`[1/3] Doc Reader — scraping and analyzing docs`);
    const docResult = await docReaderTask.triggerAndWait({
      url: payload.url,
    });
    if (!docResult.ok) {
      throw new Error(`Doc Reader failed`);
    }
    const analysis = docResult.output;
    console.log(
      `[1/3] Complete — ${analysis.operations.length} operations found in ${analysis.apiName}`
    );

    // Task 2: Plan the tools
    console.log(`[2/3] Tool Planner — selecting best tools`);
    const planResult = await toolPlannerTask.triggerAndWait(analysis);
    if (!planResult.ok) {
      throw new Error(`Tool Planner failed`);
    }
    const plan = planResult.output;
    console.log(
      `[2/3] Complete — selected ${plan.tools.length} tools: ${plan.tools.map((t) => t.name).join(", ")}`
    );

    // Task 3: Write the code
    console.log(`[3/3] Code Writer — generating FastMCP server`);
    const codeResult = await codeWriterTask.triggerAndWait(plan);
    if (!codeResult.ok) {
      throw new Error(`Code Writer failed`);
    }
    const server = codeResult.output;
    console.log(
      `[3/3] Complete — ${server.toolCount} tools written to ${server.outputPath}`
    );

    console.log(`\n=== Pipeline Complete ===`);
    console.log(`Output: ${server.outputPath}`);
    console.log(`Validation: ${server.validation.valid ? "PASS" : "FAIL"}`);
    if (!server.validation.valid) {
      console.log(`Issues: ${server.validation.issues.join(", ")}`);
    }

    return server;
  },
});
