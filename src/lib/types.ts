export interface Operation {
  name: string;
  endpoint: string;
  method: string;
  description: string;
  parameters: OperationParameter[];
}

export interface OperationParameter {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface DocAnalysis {
  apiName: string;
  baseUrl: string;
  authPattern: "bearer" | "api_key" | "basic" | "unknown";
  authHeader: string;
  authEnvVar: string;
  operations: Operation[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: OperationParameter[];
  endpoint: string;
  method: string;
}

export interface ToolPlan {
  apiName: string;
  baseUrl: string;
  authPattern: string;
  authHeader: string;
  authEnvVar: string;
  tools: ToolDefinition[];
  rationale: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: string[];
  toolNames: string[];
}

export interface GeneratedServer {
  code: string;
  toolCount: number;
  outputPath: string;
  validation: ValidationResult;
}
