import type { ModelProvider, ProviderName } from "../types.js";
import { MockProvider } from "./mock.js";
import { OpenRouterProvider, type OpenRouterProviderOptions } from "./openrouter.js";

export function createProvider(
  name: ProviderName,
  dryRun: boolean,
  options: { openrouter?: OpenRouterProviderOptions } = {},
): ModelProvider {
  if (dryRun || name === "mock") {
    return new MockProvider();
  }

  return new OpenRouterProvider(options.openrouter);
}
