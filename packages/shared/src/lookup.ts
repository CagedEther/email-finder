import {
  GoogleGenerativeAI,
  type GenerateContentResponse,
  type Tool,
} from "@google/generative-ai";
import { buildCandidateEmails } from "./candidates.js";
import {
  extractGroundingFromResponse,
  type GroundingSource,
} from "./grounding.js";
import {
  buildLookupUserMessage,
  getLookupSystemInstruction,
} from "./prompt.js";
import { parseLookupResultJson, type LookupResult } from "./schema.js";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/**
 * Current Gemini API expects the `google_search` tool, not legacy
 * `google_search_retrieval` (400: "Please use google_search tool instead").
 * The SDK's `Tool` union may not list this field yet—cast is intentional.
 */
const googleSearchGroundingTool = { googleSearch: {} } as Tool;

export type LookupCompanyEmailContextInput = {
  apiKey: string;
  personName: string;
  companyName: string;
  /** Override model id (e.g. gemini-1.5-flash) */
  model?: string;
  /**
   * When true, skip Google Search grounding (e.g. API tier without grounding).
   * @default false
   */
  disableGrounding?: boolean;
};

export type LookupCompanyEmailContextOutput = LookupResult & {
  candidates: string[];
  /** Pages the model used when grounding ran (may be empty). */
  sources: GroundingSource[];
  /** Queries issued during grounding, when provided by the API. */
  webSearchQueries: string[];
  /**
   * True if the successful request included the Google Search retrieval tool.
   * When false, results are model-only (or grounding was disabled / rejected).
   */
  searchToolUsed: boolean;
};

/**
 * Gemini does not combine `responseMimeType: application/json` with search
 * grounding reliably; JSON mode can disable or strip grounding. When the
 * search tool is on, we omit JSON MIME and parse text instead.
 * @see https://github.com/googleapis/js-genai/issues/829
 */
function useJsonMimeTypeForRequest(
  wantJsonMime: boolean,
  useGrounding: boolean
): boolean {
  if (useGrounding) {
    return false;
  }
  return wantJsonMime;
}

/** Only retry without grounding when the API clearly rejects the grounding tool. */
function isGroundingToolRejectedError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    (msg.includes("googlesearch") || msg.includes("google_search")) &&
      (msg.includes("not supported") ||
        msg.includes("invalid") ||
        msg.includes("disallowed")) ||
    msg.includes("googlesearchretrieval") ||
    msg.includes("search_retrieval") ||
    (msg.includes("grounding") && msg.includes("not supported")) ||
    (msg.includes("grounding") && msg.includes("unavailable")) ||
    (msg.includes("function calling") &&
      msg.includes("application/json") &&
      msg.includes("unsupported"))
  );
}

async function generateLookupJson(input: {
  apiKey: string;
  model: string;
  userMessage: string;
  useGrounding: boolean;
  useJsonMimeType: boolean;
}): Promise<{
  text: string;
  rawResponse: GenerateContentResponse;
  searchToolUsed: boolean;
}> {
  const { apiKey, model, userMessage, useGrounding, useJsonMimeType } = input;
  const jsonMime = useJsonMimeTypeForRequest(useJsonMimeType, useGrounding);

  const genAI = new GoogleGenerativeAI(apiKey);
  const generativeModel = genAI.getGenerativeModel({
    model,
    systemInstruction: getLookupSystemInstruction({
      grounding: useGrounding,
    }),
    tools: useGrounding ? [googleSearchGroundingTool] : undefined,
    generationConfig: jsonMime
      ? { responseMimeType: "application/json" }
      : undefined,
  });

  const result = await generativeModel.generateContent(userMessage);
  const text = result.response.text();
  return {
    text,
    rawResponse: result.response,
    searchToolUsed: useGrounding,
  };
}

export async function lookupCompanyEmailContext(
  input: LookupCompanyEmailContextInput
): Promise<LookupCompanyEmailContextOutput> {
  const {
    apiKey,
    personName,
    companyName,
    model = DEFAULT_GEMINI_MODEL,
    disableGrounding = false,
  } = input;

  const userMessage = buildLookupUserMessage(
    personName.trim(),
    companyName.trim()
  );

  let useGrounding = !disableGrounding;
  let wantJsonMime = true;
  let text: string;
  let rawResponse: GenerateContentResponse;
  let searchToolUsed = false;

  try {
    const out = await generateLookupJson({
      apiKey,
      model,
      userMessage,
      useGrounding,
      useJsonMimeType: wantJsonMime,
    });
    text = out.text;
    rawResponse = out.rawResponse;
    searchToolUsed = out.searchToolUsed;
  } catch (err) {
    if (useGrounding && isGroundingToolRejectedError(err)) {
      const out = await generateLookupJson({
        apiKey,
        model,
        userMessage,
        useGrounding: false,
        useJsonMimeType: wantJsonMime,
      });
      text = out.text;
      rawResponse = out.rawResponse;
      searchToolUsed = out.searchToolUsed;
      useGrounding = false;
    } else if (wantJsonMime && useJsonMimeTypeForRequest(wantJsonMime, useGrounding)) {
      const out = await generateLookupJson({
        apiKey,
        model,
        userMessage,
        useGrounding,
        useJsonMimeType: false,
      });
      text = out.text;
      rawResponse = out.rawResponse;
      searchToolUsed = out.searchToolUsed;
    } else {
      throw err;
    }
  }

  let data: LookupResult;
  try {
    data = parseLookupResultJson(text);
  } catch (parseErr) {
    if (wantJsonMime && useJsonMimeTypeForRequest(wantJsonMime, useGrounding)) {
      const out = await generateLookupJson({
        apiKey,
        model,
        userMessage,
        useGrounding,
        useJsonMimeType: false,
      });
      text = out.text;
      rawResponse = out.rawResponse;
      searchToolUsed = out.searchToolUsed;
      data = parseLookupResultJson(text);
    } else {
      throw parseErr;
    }
  }

  const candidates = buildCandidateEmails(
    personName,
    data.primaryDomain,
    data.localPartTemplates
  );

  const { sources, webSearchQueries } =
    extractGroundingFromResponse(rawResponse);

  return {
    ...data,
    candidates,
    sources,
    webSearchQueries,
    searchToolUsed,
  };
}
