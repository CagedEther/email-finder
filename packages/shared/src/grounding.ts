import type { GenerateContentResponse } from "@google/generative-ai";

export type GroundingSource = {
  title?: string;
  uri?: string;
};

/**
 * Serializable summary of Google Search grounding on the first candidate.
 */
export function extractGroundingFromResponse(
  response: GenerateContentResponse
): {
  webSearchQueries: string[];
  sources: GroundingSource[];
} {
  const candidate = response.candidates?.[0];
  const gm = candidate?.groundingMetadata;
  const webSearchQueries = gm?.webSearchQueries ?? [];
  const rawChunks = gm?.groundingChuncks ?? [];
  const sources: GroundingSource[] = rawChunks
    .map((c) => ({
      title: c.web?.title,
      uri: c.web?.uri,
    }))
    .filter((s) => Boolean(s.uri?.trim() || s.title?.trim()));
  return { webSearchQueries, sources };
}
