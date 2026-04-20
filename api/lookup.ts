import { lookupCompanyEmailContext } from "@email-finder/shared";
import type { VercelRequest, VercelResponse } from "@vercel/node";

function parseBody(req: VercelRequest): unknown {
  const raw = req.body;
  if (raw == null) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return {};
    }
  }
  return raw;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const body = parseBody(req) as {
      personName?: unknown;
      companyName?: unknown;
    };

    const { personName, companyName } = body;

    if (
      typeof personName !== "string" ||
      typeof companyName !== "string" ||
      !personName.trim() ||
      !companyName.trim()
    ) {
      res
        .status(400)
        .json({ error: "personName and companyName (non-empty strings) required" });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: "Server misconfigured: set GEMINI_API_KEY in the environment",
      });
      return;
    }

    const model = process.env.GEMINI_MODEL?.trim() || undefined;

    const disableGrounding =
      process.env.GEMINI_DISABLE_GROUNDING === "true" ||
      process.env.GEMINI_DISABLE_GROUNDING === "1";

    const result = await lookupCompanyEmailContext({
      apiKey,
      personName: personName.trim(),
      companyName: companyName.trim(),
      model,
      disableGrounding,
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Lookup failed";
    res.status(500).json({ error: message });
  }
}
