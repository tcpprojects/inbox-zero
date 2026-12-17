import { extractOtpCode, isOtpSubject } from "@inboxzero/mail-core/otp";
import type { EmailLabels } from "@/providers/email-label-types";
import { SystemType } from "@/generated/prisma/enums";
import { getLatestNonDraftMessage } from "@/utils/email/latest-message";
import { getMessageTimestamp } from "@/utils/email/message-timestamp";
import { decodeHtmlEntities, decodeSnippet } from "@/utils/gmail/decode";
import { GmailLabel } from "@/utils/gmail/label";
import { getRuleLabel } from "@/utils/rule/consts";

const OTP_LABEL = getRuleLabel(SystemType.OTP).toLowerCase();

export type EmailCodeMessage = {
  subject?: string | null;
  headers?: { subject?: string | null } | null;
  snippet?: string | null;
  textPlain?: string | null;
  textHtml?: string | null;
  labelIds?: string[];
  internalDate?: string | null;
  date?: string;
};

// Explicit OTP/verification cues that may appear on the same line as a code or
// immediately above it in an email body.
const OTP_CUE_PATTERN =
  /\b(?:one[- ]time\s+(?:pass)?code|one[- ]time\s+password|one[- ]time\s+pin|single[- ]use\s+(?:pass)?code|verification\s+(?:code|passcode|pin)|security\s+(?:code|passcode|pin)|login\s+(?:code|passcode|pin)|log[- ]in\s+(?:code|passcode|pin)|sign[- ]?in\s+(?:code|passcode|pin)|authentication\s+(?:code|passcode|pin)|auth\s+(?:code|passcode|pin)|confirmation\s+(?:code|passcode|pin)|temporary\s+(?:code|passcode|pin)|access\s+(?:code|passcode|pin)|device\s+(?:code|passcode|pin)|account\s+(?:code|passcode|pin)|email\s+verification\s+code|(?:2fa|two[- ]factor|two[- ]step|mfa)\s+(?:code|passcode|pin)|otp|\d-digit\s+(?:code|passcode|pin)|(?:here(?:'s| is)\s+your|your)\s+(?:[\w.&'-]+\s+){0,2}(?:passcode|(?:code|pin)\s*(?:is|:|$))|(?:enter|use|type|input)\s+(?:the\s+|this\s+|the\s+following\s+)?(?:code|passcode|pin)\b|(?:is\s+your)\s+(?:[\w.&'-]+\s+){0,3}(?:code|passcode|pin))\b/i;

// Secondary cues that often sit directly beneath a standalone code block.
const OTP_FOLLOWUP_CUE_PATTERN =
  /\b(?:here(?:'s| is)\s+your\s+(?:code|passcode|pin)|(?:this|your)\s+(?:code|passcode|pin)\s+(?:will\s+)?expire(?:s)?\s+in\b|(?:it|code|passcode)\s+(?:will\s+)?expire(?:s)?\s+in\s+\d+\s*(?:min|minute|hour|sec)|(?:code|passcode|pin)\s+is\s+valid\s+for\b|(?:enter|use)\s+this\s+(?:code|passcode|pin)\b|(?:never|do\s+not|don't)\s+share\s+this\s+(?:code|passcode|pin)\b|is\s+your\s+(?:[\w.&'-]+\s+){0,3}(?:verification|security|login|sign[- ]?in|one[- ]time)?\s*(?:code|passcode|pin))\b/i;

const NON_OTP_CONTEXT_PATTERN =
  /\b(?:promo|promotion|promotional|discount|coupon|voucher|referral|gift(?:\s*card)?|offer|redeem|checkout|cart|bonus|reward|loyalty|affiliate|order|invoice|receipt|tracking|shipment|parcel|package|postal|zip|po\s+box|suite|ste\.?|apt\.?|ext\.?|tel\.?|phone|fax|call|routing|card\s+ending|ending\s+in|last\s+4|copyright)\b|%\s*off\b/i;

const BOOKING_BODY_PATTERN =
  /\b(?:reservation|itinerary|booking|flight|airline|boarding\s+pass|hotel|check[- ]in|rental\s+car)\b/i;

const CONFIRMATION_ONLY_CUE_PATTERN = /\bconfirmation\s+code\b/i;

// Matches a candidate code token inside cleaned text.
const CANDIDATE_CODE_PATTERN =
  /(?<![\w.,/$€£¥#+-]|\d[ -]|\d:|\) )(?:[A-Z]{1,3}-)?(\d{3,4}[ -]\d{3,4}|\d(?: \d){3,7}|\d{4,8}|(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,8})(?![\w%]|[.,:/ -]\d)/g;

// Matches a line that is solely a verification code (with optional surrounding
// brackets or punctuation).
const STANDALONE_CODE_LINE_PATTERN =
  /^[[\]()"'`*\s]*(?:[A-Z]{1,3}-)?(\d{3,4}[ -]\d{3,4}|\d(?: \d){3,7}|\d{4,8}|(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,8})[[\]()"'`*.\s]*$/;

const YEAR_PATTERN = /^(?:19|20)\d{2}$/;
const STATE_ZIP_BEFORE_PATTERN = /\b[A-Z]{2},?\s*$/;
const EXCLUDED_ALPHANUMERIC_TOKENS = new Set([
  "BASE64",
  "SHA256",
  "SHA512",
  "UTF8",
  "HTML5",
  "HTTP2",
  "TLS12",
  "TLS13",
  "COVID19",
  "WIN32",
  "WIN64",
  "ARM64",
  "X8664",
  "10MINS",
  "15MINS",
  "30MINS",
  "60MINS",
  "24HRS",
  "48HRS",
  "72HRS",
]);

/**
 * Extracts a verification / one-time passcode from the latest non-draft
 * message in a thread for display in the reader's summary card.
 */
export function getThreadReaderOtpCode(
  messages: EmailCodeMessage[],
  userLabels?: EmailLabels,
): string | null {
  if (messages.length === 0) return null;
  const latest = getLatestNonDraftMessage({
    messages: messages.map((message) => ({
      ...message,
      date: message.date ?? "",
    })),
    isDraft: (message) => message.labelIds?.includes(GmailLabel.DRAFT) ?? false,
    getTimestamp: getMessageTimestamp,
  });
  if (!latest) return null;
  return extractEmailCodeFromMessage(latest, userLabels);
}

/**
 * Extracts a verification / one-time passcode from a single full email
 * message (subject, snippet, plain text, and/or HTML body).
 */
export function extractEmailCodeFromMessage(
  message: EmailCodeMessage,
  userLabels?: EmailLabels,
): string | null {
  if (message.labelIds?.includes(GmailLabel.DRAFT)) return null;

  const subject = (message.headers?.subject || message.subject || "").trim();
  const hasOtpLabel = hasOtpSystemLabel(message.labelIds, userLabels);
  const subjectIsOtp = isOtpSubject(subject);

  // 1. Highest precision: subject already carries OTP intent (or OTP label)
  //    and contains the code itself (e.g. "193199 is your UNiDAYS passcode").
  if (hasOtpLabel || subjectIsOtp) {
    const subjectCode = findValidCodeInLine(subject);
    if (subjectCode) return subjectCode;
  }

  const plainBody = cleanPlainText(message.textPlain);
  const htmlBody = cleanHtmlToText(message.textHtml);
  const snippet = cleanPlainText(decodeSnippet(message.snippet));
  const sources = [plainBody, htmlBody, snippet].filter(Boolean);

  // 2. Context-anchored extraction in body/snippet: catches emails whose
  //    subject is generic (e.g. "Verify your email", "Sign in to Notion")
  //    as well as multi-line HTML templates ("One-time passcode\n193199").
  for (const source of sources) {
    const code = extractContextAnchoredCode(source);
    if (code) return code;
  }

  // 3. Fallback when the subject or OTP label already confirms this is an OTP
  //    email, even if the body template omits a repeating cue next to the code.
  if (hasOtpLabel || subjectIsOtp) {
    for (const source of sources) {
      const standalone = findStandaloneCodeLine(source);
      if (standalone) return standalone;
    }
    for (const source of sources) {
      const filtered = findFirstSafeCode(source);
      if (filtered) return filtered;
    }
    return extractOtpCode([subject, snippet]);
  }

  return null;
}

function hasOtpSystemLabel(
  labelIds?: string[],
  userLabels?: EmailLabels,
): boolean {
  if (!labelIds?.length) return false;
  return labelIds.some((idOrName) => {
    const name = userLabels?.[idOrName]?.name ?? idOrName;
    return name.toLowerCase() === OTP_LABEL;
  });
}

function cleanPlainText(text?: string | null): string {
  if (!text) return "";
  return stripQuotedReplies(
    text
      .replace(/\r\n?/g, "\n")
      .replace(/[\u200B-\u200D\uFEFF\u034F\u00AD]/g, "")
      .replace(/\u00A0/g, " ")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/\bwww\.\S+/gi, " ")
      .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

function cleanHtmlToText(html?: string | null): string {
  if (!html) return "";
  const withoutNonVisible = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, " ");

  const withLineBreaks = withoutNonVisible
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /<\/(?:p|div|tr|li|h[1-6]|section|article|table|header|footer|blockquote)>/gi,
      "\n",
    )
    .replace(/<(?:hr)\b[^>]*>/gi, "\n")
    .replace(/<\/(?:td|th)>/gi, " ")
    .replace(/<[^>]+>/g, "");

  return cleanPlainText(decodeHtmlEntities(withLineBreaks));
}

function stripQuotedReplies(text: string): string {
  const lines = text.split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^On .+ wrote:$/i.test(trimmed)) break;
    if (/^-{2,}\s*Forwarded message\s*-{2,}$/i.test(trimmed)) break;
    if (trimmed.startsWith(">")) continue;
    kept.push(trimmed);
  }
  return kept.join("\n").trim();
}

function extractContextAnchoredCode(text: string): string | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const isBookingEmail = BOOKING_BODY_PATTERN.test(text);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    // Case A & B: Line has an explicit OTP cue.
    const cueMatch = OTP_CUE_PATTERN.exec(line);
    if (cueMatch && !NON_OTP_CONTEXT_PATTERN.test(line)) {
      if (isBookingEmail && CONFIRMATION_ONLY_CUE_PATTERN.test(cueMatch[0])) {
        continue;
      }

      // A1: Code on the same line (prefer text after the cue, then full line
      // for patterns like "193199 is your verification code").
      const afterCue = line.slice(cueMatch.index + cueMatch[0].length);
      const codeAfterCue = findValidCodeInLine(afterCue);
      if (codeAfterCue) return codeAfterCue;

      const codeOnSameLine = findValidCodeInLine(line);
      if (codeOnSameLine) return codeOnSameLine;

      // B: Code on the next 1–2 lines right below the cue heading
      // (e.g. "One-time passcode\n193199").
      for (let offset = 1; offset <= 2 && i + offset < lines.length; offset += 1) {
        const nextLine = lines[i + offset];
        const standalone = extractStandaloneCode(nextLine);
        if (standalone) return standalone;
        if (nextLine.length <= 40 && !NON_OTP_CONTEXT_PATTERN.test(nextLine)) {
          const nearby = findValidCodeInLine(nextLine);
          if (nearby) return nearby;
        }
      }
    }

    // Case C: Standalone code line followed immediately by an OTP cue or expiry
    // notice (e.g. "193199\nHere is your passcode.\nIt will expire in 5 minutes.").
    const standaloneHere = extractStandaloneCode(line);
    if (standaloneHere) {
      const lookahead = lines.slice(i + 1, i + 3).join(" ");
      if (
        OTP_FOLLOWUP_CUE_PATTERN.test(lookahead) &&
        !NON_OTP_CONTEXT_PATTERN.test(lookahead)
      ) {
        if (
          !(isBookingEmail && CONFIRMATION_ONLY_CUE_PATTERN.test(lookahead))
        ) {
          return standaloneHere;
        }
      }
    }
  }

  return null;
}

function findStandaloneCodeLine(text: string): string | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of lines) {
    const code = extractStandaloneCode(line);
    if (code) return code;
  }
  return null;
}

function findFirstSafeCode(text: string): string | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of lines) {
    if (NON_OTP_CONTEXT_PATTERN.test(line)) continue;
    const code = findValidCodeInLine(line);
    if (code) return code;
  }
  return null;
}

function extractStandaloneCode(line: string): string | null {
  const match = STANDALONE_CODE_LINE_PATTERN.exec(line);
  if (!match) return null;
  const normalized = normalizeCode(match[1]);
  return isAcceptableCode(normalized) ? normalized : null;
}

function findValidCodeInLine(line: string): string | null {
  for (const match of line.matchAll(CANDIDATE_CODE_PATTERN)) {
    const raw = match[1];
    const index = match.index ?? 0;
    const before = line.slice(Math.max(0, index - 32), index);
    const after = line.slice(index + match[0].length, index + match[0].length + 16);

    if (NON_OTP_CONTEXT_PATTERN.test(before)) continue;
    if (STATE_ZIP_BEFORE_PATTERN.test(before)) continue;
    if (/^\s*(?:min|mins|minute|minutes|sec|secs|second|seconds|hr|hrs|hour|hours|day|days|px|pt|em|rem|mb|gb|kb|%|am|pm)\b/i.test(after)) {
      continue;
    }

    const normalized = normalizeCode(raw);
    if (isAcceptableCode(normalized)) return normalized;
  }
  return null;
}

function normalizeCode(raw: string): string {
  return raw.replace(/[ -]/g, "");
}

function isAcceptableCode(code: string): boolean {
  if (code.length < 4 || code.length > 8) return false;
  if (YEAR_PATTERN.test(code)) return false;
  if (EXCLUDED_ALPHANUMERIC_TOKENS.has(code)) return false;
  return true;
}
