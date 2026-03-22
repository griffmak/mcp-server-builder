import { task } from "@trigger.dev/sdk/v3";
import { smartSample } from "../lib/firecrawl";

import { callClaudeJSON } from "../lib/claude";
import type { DocAnalysis } from "../lib/types";

const SYSTEM_PROMPT = `You are an API documentation analyst. Given scraped API documentation content, extract a complete, structured analysis. Return ONLY valid JSON — no markdown, no explanation.`;

function buildUserPrompt(url: string, content: string): string {
  return `
URL: ${url}

Documentation content:
${content}

Extract a complete analysis of this API. Return JSON matching this exact shape:
{
  "apiName": "string (e.g. 'Linear', 'GitHub', 'Stripe')",
  "baseUrl": "string (e.g. 'https://api.linear.app/graphql')",
  "authPattern": "bearer | api_key | basic | unknown",
  "authHeader": "string (e.g. 'Authorization' or 'X-API-Key')",
  "authEnvVar": "string (e.g. 'LINEAR_API_KEY' — SCREAMING_SNAKE_CASE)",
  "operations": [
    {
      "name": "string (human readable, e.g. 'Create Issue')",
      "endpoint": "string (path or GraphQL operation name)",
      "method": "string (GET | POST | MUTATION | QUERY | etc.)",
      "description": "string (what this operation does)",
      "parameters": [
        {
          "name": "string",
          "type": "string (str | int | bool | dict | list)",
          "required": true,
          "description": "string"
        }
      ]
    }
  ]
}

Extract ALL operations you can identify from the docs, even if parameters are incomplete.
`;
}

export const docReaderTask = task({
  id: "doc-reader",
  run: async (payload: { url: string }): Promise<DocAnalysis> => {
    console.log(`Reading docs from: ${payload.url}`);

    const content = await smartSample(payload.url);
    console.log(`Scraped ${content.length} characters from docs`);

    const analysis = await callClaudeJSON<DocAnalysis>(
      SYSTEM_PROMPT,
      buildUserPrompt(payload.url, content),
      4096
    );

    console.log(
      `Found ${analysis.operations.length} operations in ${analysis.apiName}`
    );
    return analysis;
  },
});
