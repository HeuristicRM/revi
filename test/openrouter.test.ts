import { describe, expect, it } from "bun:test";
import { providerPreferences } from "../src/providers/openrouter.js";

describe("providerPreferences", () => {
  it("includes routing controls when configured", () => {
    expect(
      providerPreferences({
        requireParameters: true,
        sort: "throughput",
        maxPrice: {
          prompt: 0.2,
          completion: 0.5,
        },
      }),
    ).toEqual({
      require_parameters: true,
      sort: "throughput",
      max_price: {
        prompt: 0.2,
        completion: 0.5,
      },
    });
  });

  it("omits optional controls when they are unset", () => {
    expect(providerPreferences({ requireParameters: true })).toEqual({
      require_parameters: true,
    });
  });
});
