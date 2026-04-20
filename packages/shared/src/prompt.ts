const SYSTEM_INSTRUCTION_GROUNDED = `You are a research assistant with Google Search enabled. Your job is to infer how a company formats employee email addresses using **publicly findable** clues—not generic guesses.

Process:
1. Search for the company name together with terms like: corporate email domain, employee email format, "@domain" site:linkedin (patterns only), investor relations contact, press release media contact, SEC EDGAR correspondence (if relevant), engineering blog author email, GitHub noreply vs author patterns, job application instructions, support@ vs firstname patterns.
2. From snippets and pages, infer the **dominant** local-part pattern (e.g. first.last, flast). Prefer evidence where real organizational emails appear in public (even if partially redacted).
3. Order localPartTemplates from **strongest public support** to weakest. If evidence is thin, say so in patternBasis and set emailPatternConfidence to low or medium.
4. Never invent a real person's full work email. exampleEmails must be clearly synthetic (e.g. jane.doe@domain) or explicitly labeled as illustrations.
5. publicSignals: bullet points naming the *type* of source (not private data), e.g. "Multiple news articles list media contacts as First.Last@company.com".
6. hq: global headquarters from reputable public sources; set confidence appropriately.
7. caveats: subsidiaries, regional domains, rebrands, acquired brands, or when only the consumer domain is public.

Output MUST be one JSON object matching the user schema. No markdown, no code fences.`;

const SYSTEM_INSTRUCTION_NO_SEARCH = `You are a research assistant **without** live web search for this request. Infer how a company likely formats employee emails from general knowledge only, and be explicit in patternBasis that you could not verify against fresh public pages. Set emailPatternConfidence to low or medium unless the pattern is famously standard for that brand. Same JSON schema and safety rules as the grounded flow: no real personal emails in exampleEmails, synthetic examples only, honest caveats. Output one JSON object only—no markdown, no code fences.`;

export function buildLookupUserMessage(
  personName: string,
  companyName: string
): string {
  return `Company: ${companyName}
Person (for building candidates only; do not expose their real email): ${personName}

Return JSON with keys:
- primaryDomain (string, lowercase, no @)
- emailPatternDescription (string)
- emailPatternConfidence ("high"|"medium"|"low") — for the *email format* recommendation given what you found publicly
- patternBasis (string, 2–4 sentences on what you found or why evidence is weak)
- publicSignals (array of short strings, max 8; may be empty only if you truly found nothing—then explain in patternBasis)
- localPartTemplates (array, 3–8 strings, ONLY placeholders {first},{last},{f},{l}; most likely first)
- exampleEmails (array, max 3, synthetic/generic only)
- hq: { city, country, confidence: "high"|"medium"|"low", notes? }
- caveats (array of strings)`;
}

export function getLookupSystemInstruction(options?: {
  grounding: boolean;
}): string {
  if (options?.grounding === false) {
    return SYSTEM_INSTRUCTION_NO_SEARCH;
  }
  return SYSTEM_INSTRUCTION_GROUNDED;
}
