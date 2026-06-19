import type { ModelProvider, ProviderName } from "../types.js";
import { MockProvider } from "./mock.js";
import { OpenRouterProvider } from "./openrouter.js";

export function createProvider(name: ProviderName, dryRun: boolean): ModelProvider {
  if (dryRun || name === "mock") {
    return new MockProvider();
  }

  return new OpenRouterProvider();
}
