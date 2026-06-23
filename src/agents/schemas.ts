import type { JsonSchema } from "../types.js";

const severity = {
  type: "string",
  enum: ["low", "medium", "high", "critical"],
  description: "Impact level if the issue ships.",
};

const findingSchema = {
  type: "object",
  properties: {
    severity,
    confidence: {
      type: "number",
      minimum: 0,
      maximum: 1,
      description: "How well the finding is supported by supplied evidence.",
    },
    title: {
      type: "string",
      description: "Short, concrete issue title.",
    },
    file: {
      type: "string",
      description: "Relevant file path, if known.",
    },
    line: {
      type: "number",
      description: "Relevant line number, if known.",
    },
    evidence: {
      type: "string",
      description: "Specific evidence from diff, logs, or test output.",
    },
    recommendation: {
      type: "string",
      description: "Actionable fix or verification step.",
    },
  },
  required: ["severity", "confidence", "title", "evidence", "recommendation"],
  additionalProperties: false,
};

export const reviewSchema: JsonSchema = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Concise overall review summary.",
    },
    risk: severity,
    shouldBlock: {
      type: "boolean",
      description: "True when the PR should fail the CI review gate.",
    },
    findings: {
      type: "array",
      items: findingSchema,
      description: "Only real, evidence-backed issues.",
    },
    testGaps: {
      type: "array",
      items: { type: "string" },
      description: "Missing tests or verification gaps that matter.",
    },
  },
  required: ["summary", "risk", "shouldBlock", "findings", "testGaps"],
  additionalProperties: false,
};

export const qaSchema: JsonSchema = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Concise QA result summary.",
    },
    status: {
      type: "string",
      enum: ["passed", "failed", "error"],
    },
    risk: severity,
    shouldBlock: {
      type: "boolean",
      description: "True when QA should fail the CI gate.",
    },
    failures: {
      type: "array",
      items: findingSchema,
      description: "Evidence-backed failures from logs, screenshots, traces, or command output.",
    },
    nextSteps: {
      type: "array",
      items: { type: "string" },
      description: "Concrete follow-up actions.",
    },
  },
  required: ["summary", "status", "risk", "shouldBlock", "failures", "nextSteps"],
  additionalProperties: false,
};
