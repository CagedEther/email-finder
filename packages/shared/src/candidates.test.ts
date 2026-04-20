import { describe, expect, it } from "vitest";
import {
  buildCandidateEmails,
  normalizeNameParts,
} from "./candidates.js";

describe("normalizeNameParts", () => {
  it("splits first and last", () => {
    expect(normalizeNameParts("Jane Doe")).toEqual({
      first: "jane",
      last: "doe",
      f: "j",
      l: "d",
    });
  });

  it("uses last token as last name for multi-part names", () => {
    expect(normalizeNameParts("Mary Jane Watson")).toEqual({
      first: "mary",
      last: "watson",
      f: "m",
      l: "w",
    });
  });
});

describe("buildCandidateEmails", () => {
  it("substitutes placeholders and dedupes", () => {
    const emails = buildCandidateEmails(
      "Jane Doe",
      "example.com",
      ["{first}.{last}", "{f}{last}", "{first}.{last}"]
    );
    expect(emails).toEqual(["jane.doe@example.com", "jdoe@example.com"]);
  });

  it("strips diacritics", () => {
    const emails = buildCandidateEmails(
      "José García",
      "corp.io",
      ["{first}.{last}"]
    );
    expect(emails).toEqual(["jose.garcia@corp.io"]);
  });
});
