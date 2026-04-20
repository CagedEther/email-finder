import { describe, expect, it } from "vitest";
import { parseLookupResultJson, stripMarkdownJsonFence } from "./schema.js";

const minimal = {
  primaryDomain: "example.com",
  emailPatternDescription: "first.last",
  emailPatternConfidence: "medium" as const,
  patternBasis: "Test basis for the pattern.",
  publicSignals: [],
  localPartTemplates: ["{first}.{last}"],
  exampleEmails: [],
  hq: { city: "X", country: "Y", confidence: "low" as const },
  caveats: [],
};

describe("stripMarkdownJsonFence", () => {
  it("removes json fence", () => {
    const s = "```json\n{\"a\":1}\n```";
    expect(stripMarkdownJsonFence(s)).toBe('{"a":1}');
  });
});

describe("parseLookupResultJson", () => {
  it("parses raw JSON", () => {
    const out = parseLookupResultJson(JSON.stringify(minimal));
    expect(out.primaryDomain).toBe("example.com");
  });

  it("parses fenced JSON", () => {
    const out = parseLookupResultJson(
      "```json\n" + JSON.stringify(minimal) + "\n```"
    );
    expect(out.primaryDomain).toBe("example.com");
  });

  it("parses JSON embedded in prose", () => {
    const out = parseLookupResultJson(
      "Here is the result:\n" + JSON.stringify(minimal) + "\nDone."
    );
    expect(out.primaryDomain).toBe("example.com");
  });
});
