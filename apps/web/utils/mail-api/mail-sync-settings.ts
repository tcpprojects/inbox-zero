/* eslint-disable no-process-env */
import { z } from "zod";
import { redis } from "@/utils/redis";

export const MAIL_SYNC_MIN_WINDOW_DAYS = 0;
export const MAIL_SYNC_MAX_WINDOW_DAYS = 3650;
export const MAIL_SYNC_MIN_PAGE_SIZE = 5;
export const MAIL_SYNC_MAX_PAGE_SIZE = 50;
export const MAIL_SYNC_MIN_INITIAL_MESSAGES = 0;
export const MAIL_SYNC_MAX_INITIAL_MESSAGES = 10000;

export const DEFAULT_MAIL_SYNC_WINDOW_DAYS = 30;
export const DEFAULT_MAIL_SYNC_INCLUDE_INBOX = true;
export const DEFAULT_MAIL_ENUMERATION_MAX_PAGE_SIZE = 15;
export const DEFAULT_MAIL_ENUMERATION_MAX_MESSAGES = 300;
export const DEFAULT_MAIL_ENUMERATION_PACE_MS = 2500;

export const mailSyncSettingsSchema = z.object({
  syncWindowDays: z
    .number()
    .int()
    .min(MAIL_SYNC_MIN_WINDOW_DAYS)
    .max(MAIL_SYNC_MAX_WINDOW_DAYS),
  includeInbox: z.boolean(),
  maxPageSize: z
    .number()
    .int()
    .min(MAIL_SYNC_MIN_PAGE_SIZE)
    .max(MAIL_SYNC_MAX_PAGE_SIZE),
  maxInitialMessages: z
    .number()
    .int()
    .min(MAIL_SYNC_MIN_INITIAL_MESSAGES)
    .max(MAIL_SYNC_MAX_INITIAL_MESSAGES),
});

export type MailSyncSettings = z.infer<typeof mailSyncSettingsSchema>;

function parseEnvInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw?.trim()) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseEnvBool(raw: string | undefined, fallback: boolean): boolean {
  if (!raw?.trim()) return fallback;
  const lower = raw.trim().toLowerCase();
  if (lower === "true" || lower === "1") return true;
  if (lower === "false" || lower === "0") return false;
  return fallback;
}

export function getDefaultMailSyncSettings(): MailSyncSettings {
  return {
    syncWindowDays: parseEnvInt(
      process.env.MAIL_SYNC_WINDOW_DAYS,
      DEFAULT_MAIL_SYNC_WINDOW_DAYS,
      MAIL_SYNC_MIN_WINDOW_DAYS,
      MAIL_SYNC_MAX_WINDOW_DAYS,
    ),
    includeInbox: parseEnvBool(
      process.env.MAIL_SYNC_INCLUDE_INBOX,
      DEFAULT_MAIL_SYNC_INCLUDE_INBOX,
    ),
    maxPageSize: parseEnvInt(
      process.env.MAIL_ENUMERATION_MAX_PAGE_SIZE,
      DEFAULT_MAIL_ENUMERATION_MAX_PAGE_SIZE,
      MAIL_SYNC_MIN_PAGE_SIZE,
      MAIL_SYNC_MAX_PAGE_SIZE,
    ),
    maxInitialMessages: parseEnvInt(
      process.env.MAIL_ENUMERATION_MAX_MESSAGES,
      DEFAULT_MAIL_ENUMERATION_MAX_MESSAGES,
      MAIL_SYNC_MIN_INITIAL_MESSAGES,
      MAIL_SYNC_MAX_INITIAL_MESSAGES,
    ),
  };
}

export function getEnumerationPaceMs(): number {
  return parseEnvInt(
    process.env.MAIL_ENUMERATION_PACE_MS,
    DEFAULT_MAIL_ENUMERATION_PACE_MS,
    0,
    30000,
  );
}

function mailSyncSettingsRedisKey(emailAccountId: string): string {
  return `mail-sync-settings:${emailAccountId}`;
}

export async function getMailSyncSettings(
  emailAccountId: string,
): Promise<MailSyncSettings> {
  const defaults = getDefaultMailSyncSettings();
  try {
    const stored = await redis.get<unknown>(
      mailSyncSettingsRedisKey(emailAccountId),
    );
    if (!stored) return defaults;

    const raw =
      typeof stored === "string" ? (JSON.parse(stored) as unknown) : stored;
    if (!raw || typeof raw !== "object") return defaults;
    const merged = { ...defaults, ...(raw as Record<string, unknown>) };
    const parsed = mailSyncSettingsSchema.safeParse(merged);
    if (parsed.success) return parsed.data;
    return defaults;
  } catch {
    return defaults;
  }
}

export async function saveMailSyncSettings(
  emailAccountId: string,
  input: MailSyncSettings,
): Promise<MailSyncSettings> {
  const validated = mailSyncSettingsSchema.parse(input);
  await redis.set(
    mailSyncSettingsRedisKey(emailAccountId),
    JSON.stringify(validated),
  );
  return validated;
}

export function buildGmailEnumerationQuery(
  settings: MailSyncSettings,
): string | undefined {
  if (settings.syncWindowDays <= 0) return undefined;
  const dateClause = `newer_than:${settings.syncWindowDays}d`;
  return settings.includeInbox ? `in:inbox OR ${dateClause}` : dateClause;
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new Error("Aborted"));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Coordinates Gmail initial-sync pages per account across all open devices
 * (Mac + phone) so concurrent enumeration stays below Google's 6,000 units/min
 * per-user quota and never triggers 403 retry storms.
 */
export async function paceGmailEnumeration(
  emailAccountId: string,
  signal?: AbortSignal,
): Promise<void> {
  const paceMs = getEnumerationPaceMs();
  if (paceMs <= 0) return;

  const key = `mail-enum-pace:${emailAccountId}`;
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    if (signal?.aborted) {
      throw signal.reason ?? new Error("Aborted");
    }
    try {
      const acquired = await redis.set(key, "1", { nx: true, px: paceMs });
      if (acquired) return;
      const ttlMs = await redis.pttl(key);
      const waitMs =
        typeof ttlMs === "number" && ttlMs > 0
          ? Math.min(ttlMs + 50, 1500)
          : Math.min(paceMs, 500);
      await sleepAbortable(waitMs, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      return;
    }
  }
}
