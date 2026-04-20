# Email pattern lookup

Small monorepo: a React form calls a Node API that uses the **Gemini** API to estimate a company’s typical email format and global headquarters, then builds **candidate email addresses** from the person’s name.

Results are **approximations only** (no MX/SMTP verification). The default flow enables **Google Search grounding** (the `google_search` tool on the Gemini request; legacy `google_search_retrieval` is rejected by current API versions). The app **does not** set `responseMimeType: application/json` when the search tool is on—those options conflict and grounding metadata would be dropped ([Gemini issue discussion](https://github.com/googleapis/js-genai/issues/829)); JSON is parsed from plain text instead.

Grounding may affect billing or quota—see [Gemini pricing](https://ai.google.dev/pricing). Set `GEMINI_DISABLE_GROUNDING=true` to fall back to model-only inference. The API returns `searchToolUsed` so you can confirm whether the tool was attached to the successful request.

## Structure

- `apps/web` — Vite + React + TypeScript UI
- `apps/server` — Express proxy; keeps `GEMINI_API_KEY` server-side
- `packages/shared` — Zod schema, prompts, `lookupCompanyEmailContext()` for reuse in an AI agent

## Prerequisites

- Node.js 20+ (recommended)
- A [Gemini API key](https://aistudio.google.com/apikey)

## Setup

1. Copy environment template and add your key:

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set `GEMINI_API_KEY`.

2. Install dependencies from the repo root:

   ```bash
   npm install
   ```

## Development

From the repo root:

```bash
npm run dev
```

This builds `@email-finder/shared` once, then starts:

- Web UI: [http://localhost:5173](http://localhost:5173) (proxies `/api` to the server)
- API: [http://localhost:3001](http://localhost:3001)

The server loads `.env` from the **repository root** or `apps/server/.env`.

## Production build

```bash
npm run build
```

Run the API with `node apps/server/dist/index.js` (after build) and serve the web `dist` from `apps/web/dist` with `/api` routed to the same origin or your API host. Configure `CORS_ORIGIN` for your deployed web origin.

## Agent reuse

Import `lookupCompanyEmailContext` from `@email-finder/shared` inside a tool handler; pass `apiKey`, `personName`, and `companyName` (optional `model`). The function returns validated JSON plus a `candidates` array.

## Scripts

| Command       | Description                                      |
| ------------- | ------------------------------------------------ |
| `npm run dev` | Build shared, run web + API in parallel          |
| `npm run build` | Build shared, server, and web                  |
| `npm test`    | Run shared package unit tests (`buildCandidates`) |
