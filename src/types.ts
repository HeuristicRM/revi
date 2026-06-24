export type Severity = "low" | "medium" | "high" | "critical";
export type ProviderName = "openrouter" | "mock";
export type AgentKind = "review" | "qa";

export type JsonSchema = {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
  description?: string;
};

export type ModelMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ModelRequest = {
  kind: AgentKind;
  model: string;
  messages: ModelMessage[];
  schemaName: string;
  schema: JsonSchema;
  maxTokens?: number;
  temperature?: number;
};

export type ModelUsage = {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
  totalTokens?: number | undefined;
  costCredits?: number | undefined;
};

export type ModelResponse<T> = {
  data: T;
  model: string;
  usage?: ModelUsage | undefined;
};

export type ModelProvider = {
  name: ProviderName;
  completeJson<T>(request: ModelRequest): Promise<ModelResponse<T>>;
};

export type Finding = {
  severity: Severity;
  title: string;
  file?: string;
  line?: number;
  evidence: string;
  recommendation: string;
};

export type StaticAnalysisCommand = {
  name: string;
  command: string;
  timeoutMs: number;
  required: boolean;
};

export type StaticAnalysisResult = StaticAnalysisCommand & {
  status: "passed" | "failed" | "timed_out";
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
};

export type ContextDocument = {
  path: string;
  content: string;
};

export type ReviewContextPack = {
  changedFiles: string[];
  documents: ContextDocument[];
  pullRequest?:
    | {
        title?: string | undefined;
        body?: string | undefined;
        url?: string | undefined;
        labels: string[];
      }
    | undefined;
};

export type ReviewResult = {
  summary: string;
  risk: Severity;
  shouldBlock: boolean;
  findings: Finding[];
  testGaps: string[];
  staticAnalysis?: StaticAnalysisResult[] | undefined;
  contextPack?: ReviewContextPack | undefined;
};

export type QaResult = {
  summary: string;
  status: "passed" | "failed" | "error";
  risk: Severity;
  shouldBlock: boolean;
  failures: Finding[];
  nextSteps: string[];
};

export type AppConfig = {
  provider: ProviderName;
  model: string;
  failOn: Severity;
  maxDiffBytes: number;
  review: {
    base?: string | undefined;
    include: string[];
    exclude: string[];
    context: {
      enabled: boolean;
      maxBytes: number;
      documents: string[];
    };
    staticAnalysis: {
      enabled: boolean;
      autoDetect: boolean;
      commands: StaticAnalysisCommand[];
    };
  };
  qa: {
    command?: string | undefined;
    url?: string | undefined;
    timeoutMs: number;
  };
  github: {
    comment: boolean;
    summary: boolean;
  };
};
