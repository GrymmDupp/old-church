// Pure client-side safety check for minor posts.
// Runs only in the browser before posting. Never logs, stores, or transmits text.

export type MinorSafetyMatch = {
  matched: boolean
  reasons: string[]
}

const PHONE_RE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/
const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/
const ADDRESS_RE =
  /\b(?:\d{1,5}\s+(?:[A-Za-z0-9.']+\s+){1,4}(?:st|street|ave|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|boulevard|way|pl|place|cir|circle|pkwy|parkway|hwy|highway|trl|trail|ter|terrace)\b\.?|p\.?\s*o\.?\s*box\s+\d+)/i
const SCHOOL_RE =
  /(?:\b[A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,3}\s+(?:high\s+school|middle\s+school|junior\s+high|charter\s+school|prep\s+school|elementary\s+school|school\s+district)\b|\b(?:i\s+go\s+to|my\s+school\s+is|at)\s+[A-Za-z0-9'-]+(?:\s+[A-Za-z0-9'-]+){0,3}\s+(?:high|middle|hs|ms|academy)\b)/i

export function checkMinorPostSafety(text: string): MinorSafetyMatch {
  const value = text ?? ''
  if (!value.trim()) return { matched: false, reasons: [] }
  const reasons: string[] = []
  if (PHONE_RE.test(value)) reasons.push('a phone number')
  if (EMAIL_RE.test(value)) reasons.push('an email address')
  if (ADDRESS_RE.test(value)) reasons.push('a street address')
  if (SCHOOL_RE.test(value)) reasons.push('a school name')
  return { matched: reasons.length > 0, reasons }
}

export function formatSafetyReasons(reasons: string[]): string {
  if (reasons.length === 0) return 'personal contact details'
  if (reasons.length === 1) return reasons[0]
  if (reasons.length === 2) return reasons[0] + ' or ' + reasons[1]
  return reasons.slice(0, -1).join(', ') + ', or ' + reasons[reasons.length - 1]
}
