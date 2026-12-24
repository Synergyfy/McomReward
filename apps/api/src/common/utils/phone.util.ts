/**
 * Normalise UK phone numbers to E.164 (+44...) for customer number storage
 * and lookup. Accepts local (07700 900123), national (7700 900123),
 * international (447700900123) and +44 forms.
 */
export function normalizeUkPhoneNumber(value?: string | null): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;

  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (digits.startsWith("44") && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return `+44${digits.slice(1)}`;
  }
  if (digits.length === 10 && /^[1-9]/.test(digits)) {
    return `+44${digits}`;
  }

  return null;
}

/**
 * Build all likely identifiers for a participant lookup so staff/businesses
 * can enter either a participant's unique code or their customer number
 * (phone number) in any common UK format.
 */
export function getParticipantLookupCandidates(input: string): string[] {
  const trimmed = (input || "").trim();
  if (!trimmed) return [];

  const candidates = new Set<string>([trimmed]);
  const compact = trimmed.replace(/\s+/g, "");
  if (compact) candidates.add(compact);

  const normalized = normalizeUkPhoneNumber(trimmed);
  if (normalized) {
    candidates.add(normalized);
    const international = normalized.slice(1);
    candidates.add(international);
    if (international.startsWith("44")) {
      const national = international.slice(2);
      candidates.add(`0${national}`);
      candidates.add(national);
    }
  }

  return Array.from(candidates);
}
