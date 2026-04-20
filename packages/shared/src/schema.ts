import { z } from "zod";

export const HqSchema = z.object({
  city: z.string(),
  country: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z.string().optional(),
});

export const LookupResultSchema = z.object({
  primaryDomain: z
    .string()
    .describe("Primary corporate email domain from research, no @ prefix"),
  emailPatternDescription: z
    .string()
    .describe("Human-readable summary of the dominant pattern you recommend"),
  /** How confident the recommended format is, given public evidence (not SMTP verification). */
  emailPatternConfidence: z.enum(["high", "medium", "low"]),
  /**
   * 2–4 sentences: what public signals support the recommendation, or that evidence was weak.
   */
  patternBasis: z.string(),
  /**
   * Short bullets: concrete public clues (e.g. press footers, filings, job posts, repo configs).
   * Use partial/redacted forms if that is all that appeared in sources. No fabricated URLs.
   */
  publicSignals: z.array(z.string()).max(8).default([]),
  localPartTemplates: z
    .array(z.string())
    .min(1)
    .max(8)
    .describe(
      "Templates using ONLY {first}, {last}, {f}, {l} for local part. Order most to least likely from public evidence."
    ),
  exampleEmails: z.array(z.string()).max(3).default([]),
  hq: HqSchema,
  caveats: z.array(z.string()),
});

export type LookupResult = z.infer<typeof LookupResultSchema>;
export type HqInfo = z.infer<typeof HqSchema>;

/** Strip ``` / ```json fences the model sometimes adds when not using responseMimeType JSON. */
export function stripMarkdownJsonFence(text: string): string {
  let t = text.trim();
  const open = /^```(?:json)?\s*\r?\n?/i;
  if (open.test(t)) {
    t = t.replace(open, "");
    const end = t.lastIndexOf("```");
    if (end !== -1) {
      t = t.slice(0, end);
    }
  }
  return t.trim();
}

function extractOuterJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return null;
  }
  return text.slice(start, end + 1);
}

export function parseLookupResultJson(text: string): LookupResult {
  const slices = new Set<string>([
    text.trim(),
    stripMarkdownJsonFence(text),
  ]);
  const extracted = extractOuterJsonObject(stripMarkdownJsonFence(text));
  if (extracted) {
    slices.add(extracted);
  }

  let schemaErr = "";
  for (const slice of slices) {
    if (!slice) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(slice) as unknown;
    } catch {
      continue;
    }
    const parsed = LookupResultSchema.safeParse(raw);
    if (parsed.success) {
      return parsed.data;
    }
    schemaErr = parsed.error.message;
  }

  throw new Error(
    schemaErr ? `Invalid model JSON: ${schemaErr}` : "Model returned non-JSON"
  );
}
