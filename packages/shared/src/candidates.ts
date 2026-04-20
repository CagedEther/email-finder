export type NameParts = {
  first: string;
  last: string;
  f: string;
  l: string;
};

/** Trim and split on whitespace; first token = first name, last token = last name. */
export function normalizeNameParts(fullName: string): NameParts {
  const trimmed = fullName.trim().replace(/\s+/g, " ");
  const parts = trimmed.split(" ").filter(Boolean);
  const first = (parts[0] ?? "").toLowerCase();
  const last =
    parts.length > 1 ? (parts[parts.length - 1] ?? "").toLowerCase() : "";
  return {
    first,
    last,
    f: first.slice(0, 1),
    l: last.slice(0, 1),
  };
}

function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Keep a-z only for email local parts (simple ASCII policy). */
function asciiLetters(s: string): string {
  return stripDiacritics(s).toLowerCase().replace(/[^a-z]/g, "");
}

function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
}

/**
 * Expand localPartTemplates into concrete candidate emails.
 * Templates use {first}, {last}, {f}, {l} (case-insensitive).
 */
export function buildCandidateEmails(
  fullName: string,
  domain: string,
  templates: string[]
): string[] {
  const { first, last } = normalizeNameParts(fullName);
  const firstKey = asciiLetters(first);
  const lastKey = asciiLetters(last);
  const keys = {
    first: firstKey,
    last: lastKey,
    f: firstKey.slice(0, 1),
    l: lastKey.slice(0, 1),
  };
  const dom = normalizeDomain(domain);
  if (!dom) return [];

  const emails = new Set<string>();
  for (const template of templates) {
    let local = template
      .replace(/\{first\}/gi, keys.first)
      .replace(/\{last\}/gi, keys.last)
      .replace(/\{f\}/gi, keys.f)
      .replace(/\{l\}/gi, keys.l);
    local = local.toLowerCase().replace(/[^a-z0-9._+-]/g, "");
    if (local.length > 0) {
      emails.add(`${local}@${dom}`);
    }
  }
  return [...emails];
}
