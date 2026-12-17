const OTP_SUBJECT_PATTERNS = [
  /\botp\b/i,
  /\b(?:one[- ]time|single[- ]use) (?:code|password|passcode|pin)\b/i,
  /\b(?:verification|security|login|log[- ]in|sign[ -]?in|authentication|confirmation|access|temporary|device|account) (?:code|passcode|pin)\b/i,
  /\b(?:2fa|two[- ]factor(?: authentication)?|mfa) (?:code|passcode|pin)\b/i,
  /\b(?:code|passcode|pin) (?:for|to) (?:log|sign|verify|confirm|authenticate)\b/i,
  /\b\d-digit (?:code|passcode|pin)\b/i,
  /\b(?:[A-Z]{1,3}-)?\d[\d -]{2,8}\d\s+is your\b(?!.*\b(?:promo|discount|coupon|voucher|referral|gift|order|tracking|postal|zip)\b).*\b(?:code|passcode|pin)\b/i,
  /(?<!\b(?:reset|change|changed|forgot|update|updated)\s)\byour\b(?:\s+[\w.&'-]+){0,3}\s+passcode\b(?!\s+(?:was|has been)\s+(?:changed|reset|updated))/i,
  /\byour\b(?:\s+[\w.&'-]+){0,3}\s+(?:code|pin)\s*(?:is|:)\s*(?:[A-Z]{1,3}-)?(?:\d{4,8}|\d{3,4}[ -]\d{3,4}|(?=[A-Z\d]*\d)(?=[A-Z\d]*[A-Z])[A-Z\d]{6,8})\b/i,
] as const;

const NON_OTP_SUBJECT_PATTERN =
  /\b(?:promo|discount|coupon|voucher|referral|gift\s*card|postal|zip)\s+code\b/i;

// Digits (optionally split into two groups, spaced digit-by-digit, or behind a
// short prefix like "G-") or a mixed letters-and-digits token. Neighbouring
// punctuation that continues a number rules out prices, times, dates, and phone
// numbers.
const OTP_CODE_PATTERN =
  /(?<![\w.,/$€£#+-]|\d[ -]|\d:|\) )(?:[A-Z]{1,3}-)?(\d{3,4}[ -]\d{3,4}|\d(?: \d){3,7}|\d{4,8}|(?=[A-Z\d]*\d)(?=[A-Z\d]*[A-Z])[A-Z\d]{6,8})(?![\w%]|[.,:/ -]\d)/g;
const YEAR_PATTERN = /^(?:19|20)\d{2}$/;

export function isOtpSubject(subject: string): boolean {
  if (NON_OTP_SUBJECT_PATTERN.test(subject)) return false;
  return OTP_SUBJECT_PATTERNS.some((pattern) => pattern.test(subject));
}

/** The code to paste, from the first of the texts that contains one. */
export function extractOtpCode(texts: string[]): string | null {
  for (const text of texts) {
    for (const match of text.matchAll(OTP_CODE_PATTERN)) {
      const code = match[1].replace(/[ -]/g, "");
      if (!YEAR_PATTERN.test(code)) return code;
    }
  }
  return null;
}
