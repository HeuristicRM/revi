import type {
  JsonSchema,
  ModelProvider,
  ModelRequest,
  ModelResponse,
  OpenRouterMaxPrice,
  OpenRouterProviderSort,
} from "../types.js";

type OpenRouterUsage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  cost?: number;
};

type OpenRouterResponse = {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | null;
    };
    error?: {
      message?: string;
    };
  }>;
  usage?: OpenRouterUsage;
  error?: {
    message?: string;
  };
};

export type OpenRouterProviderOptions = {
  apiKey?: string;
  appTitle?: string;
  httpReferer?: string;
  endpoint?: string;
  providerSort?: OpenRouterProviderSort | undefined;
  maxPrice?: OpenRouterMaxPrice | undefined;
};

export class OpenRouterProvider implements ModelProvider {
  readonly name = "openrouter" as const;
  private readonly apiKey: string;
  private readonly appTitle: string;
  private readonly httpReferer: string | undefined;
  private readonly endpoint: string;
  private readonly providerSort: OpenRouterProviderSort | undefined;
  private readonly maxPrice: OpenRouterMaxPrice | undefined;

  constructor(options: OpenRouterProviderOptions = {}) {
    const apiKey = options.apiKey ?? process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is required for live OpenRouter calls.");
    }

    this.apiKey = apiKey;
    this.appTitle = options.appTitle ?? "Revi";
    this.httpReferer = options.httpReferer ?? process.env.OPENROUTER_HTTP_REFERER;
    this.endpoint = options.endpoint ?? "https://openrouter.ai/api/v1/chat/completions";
    this.providerSort = options.providerSort;
    this.maxPrice = options.maxPrice;
  }

  async completeJson<T>(request: ModelRequest): Promise<ModelResponse<T>> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        temperature: request.temperature ?? 0.1,
        max_tokens: request.maxTokens ?? 3000,
        response_format: jsonSchemaFormat(request.schemaName, request.schema),
        provider: providerPreferences({
          requireParameters: true,
          sort: this.providerSort,
          maxPrice: this.maxPrice,
        }),
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as OpenRouterResponse;
    if (!response.ok) {
      throw new Error(
        payload.error?.message ?? `OpenRouter request failed with ${response.status}`,
      );
    }

    const choice = payload.choices?.[0];
    if (choice?.error?.message) {
      throw new Error(choice.error.message);
    }

    const content = choice?.message?.content;
    if (!content) {
      throw new Error("OpenRouter returned an empty completion.");
    }

    return {
      data: parseJson<T>(content),
      model: payload.model ?? request.model,
      usage: payload.usage
        ? {
            inputTokens: payload.usage.prompt_tokens,
            outputTokens: payload.usage.completion_tokens,
            totalTokens: payload.usage.total_tokens,
            costCredits: payload.usage.cost,
          }
        : undefined,
    };
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "X-OpenRouter-Title": this.appTitle,
    };

    if (this.httpReferer) {
      headers["HTTP-Referer"] = this.httpReferer;
    }

    return headers;
  }
}

export function providerPreferences(options: {
  requireParameters: boolean;
  sort?: OpenRouterProviderSort | undefined;
  maxPrice?: OpenRouterMaxPrice | undefined;
}): Record<string, unknown> {
  const preferences: Record<string, unknown> = {
    require_parameters: options.requireParameters,
  };

  if (options.sort) {
    preferences.sort = options.sort;
  }

  if (options.maxPrice && Object.keys(options.maxPrice).length > 0) {
    preferences.max_price = options.maxPrice;
  }

  return preferences;
}

function jsonSchemaFormat(name: string, schema: JsonSchema): unknown {
  return {
    type: "json_schema",
    json_schema: {
      name,
      strict: true,
      schema,
    },
  };
}

function parseJson<T>(content: string): T {
  try {
    return JSON.parse(content) as T;
  } catch {
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1]) as T;
    }

    throw new Error("Model response was not valid JSON.");
  }
}
