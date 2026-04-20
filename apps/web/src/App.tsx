import { useState, type FormEvent } from 'react'
import './App.css'

type Hq = {
  city: string
  country: string
  confidence: 'high' | 'medium' | 'low'
  notes?: string
}

type GroundingSource = { title?: string; uri?: string }

type LookupResponse = {
  primaryDomain: string
  emailPatternDescription: string
  emailPatternConfidence: 'high' | 'medium' | 'low'
  patternBasis: string
  publicSignals: string[]
  localPartTemplates: string[]
  exampleEmails: string[]
  hq: Hq
  caveats: string[]
  candidates: string[]
  sources: GroundingSource[]
  webSearchQueries: string[]
  /** Whether the API request included the Google Search retrieval tool. */
  searchToolUsed: boolean
}

type ApiError = { error: string }

export default function App() {
  const [personName, setPersonName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<LookupResponse | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setResult(null)
    setLoading(true)
    try {
      const res = await fetch('/api/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personName: personName.trim(),
          companyName: companyName.trim(),
        }),
      })
      const data: unknown = await res.json()
      if (!res.ok) {
        const msg =
          typeof data === 'object' &&
          data !== null &&
          'error' in data &&
          typeof (data as ApiError).error === 'string'
            ? (data as ApiError).error
            : `Request failed (${res.status})`
        throw new Error(msg)
      }
      setResult(data as LookupResponse)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email)
      setCopied(email)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Email pattern lookup</h1>
        <p className="lede">
          Enter a person and company. Gemini uses <strong>Google Search</strong>{' '}
          to find public clues about how that organization formats employee
          emails, recommends a pattern, and builds candidate addresses. Still{' '}
          <strong>approximations</strong>—not inbox verification.
        </p>
      </header>

      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>Full name</span>
          <input
            type="text"
            name="personName"
            autoComplete="name"
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            placeholder="Jane Doe"
            required
            disabled={loading}
          />
        </label>
        <label className="field">
          <span>Company</span>
          <input
            type="text"
            name="companyName"
            autoComplete="organization"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Acme Corporation"
            required
            disabled={loading}
          />
        </label>
        <button type="submit" className="submit" disabled={loading}>
          {loading ? 'Researching…' : 'Research email format & HQ'}
        </button>
      </form>

      {error && (
        <div className="banner error" role="alert">
          {error}
        </div>
      )}

      {result && (
        <section className="results" aria-live="polite">
          <h2>Results</h2>

          <p
            className={
              result.searchToolUsed ? 'grounding-banner on' : 'grounding-banner off'
            }
          >
            {result.searchToolUsed ? (
              <>
                <strong>Google Search grounding</strong> was enabled on this
                request (live retrieval tool).
              </>
            ) : (
              <>
                <strong>No search tool</strong> on this request—results are from
                the model only, or grounding was turned off in{' '}
                <code>GEMINI_DISABLE_GROUNDING</code>.
              </>
            )}
          </p>

          <div className="card">
            <h3>Headquarters</h3>
            <p className="hq-line">
              {result.hq.city}, {result.hq.country}
              <span className={`confidence confidence-${result.hq.confidence}`}>
                {result.hq.confidence} confidence
              </span>
            </p>
            {result.hq.notes && (
              <p className="muted">{result.hq.notes}</p>
            )}
          </div>

          <div className="card">
            <h3>Email recommendation</h3>
            <p className="hq-line">
              <strong>@{result.primaryDomain}</strong>
              <span
                className={`confidence confidence-${result.emailPatternConfidence}`}
              >
                format: {result.emailPatternConfidence}
              </span>
            </p>
            <p className="pattern-desc">{result.patternBasis}</p>
            <p className="pattern-desc muted">{result.emailPatternDescription}</p>
            {result.publicSignals.length > 0 && (
              <>
                <p className="muted small">Public signals considered:</p>
                <ul className="signals">
                  {result.publicSignals.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </>
            )}
            {(result.webSearchQueries.length > 0 || result.sources.length > 0) && (
              <>
                <p className="muted small">Search &amp; sources (grounding):</p>
                {result.webSearchQueries.length > 0 && (
                  <ul className="queries">
                    {result.webSearchQueries.map((q) => (
                      <li key={q}>
                        <code>{q}</code>
                      </li>
                    ))}
                  </ul>
                )}
                {result.sources.length > 0 && (
                  <ul className="sources">
                    {result.sources.map((s, i) => (
                      <li key={s.uri ?? `${s.title ?? 'source'}-${i}`}>
                        {s.uri ? (
                          <a
                            href={s.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {s.title ?? s.uri}
                          </a>
                        ) : (
                          s.title
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            <p className="muted small">Templates (most likely first):</p>
            <ul className="templates">
              {result.localPartTemplates.map((t) => (
                <li key={t}>
                  <code>{t}</code>
                </li>
              ))}
            </ul>
            {result.exampleEmails.length > 0 && (
              <>
                <p className="muted small">Synthetic examples from model:</p>
                <ul className="examples">
                  {result.exampleEmails.map((ex) => (
                    <li key={ex}>
                      <code>{ex}</code>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="card">
            <h3>Candidate addresses</h3>
            <p className="muted small">
              Built from your name and the templates above (same order as
              likelihood).
            </p>
            <ul className="candidates">
              {result.candidates.map((email) => (
                <li key={email} className="candidate-row">
                  <code>{email}</code>
                  <button
                    type="button"
                    className="copy"
                    onClick={() => copyEmail(email)}
                  >
                    {copied === email ? 'Copied' : 'Copy'}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {result.caveats.length > 0 && (
            <div className="card caveats">
              <h3>Caveats</h3>
              <ul>
                {result.caveats.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="disclaimer">
            This tool does not verify inboxes, MX records, or employment.
            Search results can be incomplete or misleading; the model may still
            misread a source. Do not rely on this for legal, compliance, or
            outreach decisions without independent confirmation. You can disable
            grounding with <code>GEMINI_DISABLE_GROUNDING=true</code> on the
            server if needed.
          </p>
        </section>
      )}
    </div>
  )
}
