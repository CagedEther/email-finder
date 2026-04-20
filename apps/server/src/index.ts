import { lookupCompanyEmailContext } from "@email-finder/shared";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const PORT = Number(process.env.PORT) || 3001;
const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "32kb" }));

app.post("/api/lookup", async (req, res) => {
  try {
    const { personName, companyName } = req.body as {
      personName?: unknown;
      companyName?: unknown;
    };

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
    const message =
      err instanceof Error ? err.message : "Lookup failed";
    res.status(500).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
