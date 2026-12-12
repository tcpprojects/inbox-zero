/* eslint-disable no-process-env */
import { z } from "zod";
import { redis } from "@/utils/redis";

export const MAIL_SYNC_MIN_WINDOW_DAYS = 0;
export const MAIL_SYNC_MAX_WINDOW_DAYS = 3650;
export const MAIL_SYNC_MIN_PAGE_SIZE = 5;
export const MAIL_SYNC_MAX_PAGE_SIZE = 50;

export const DEFAULT_MAIL_SYNC_WINDOW_DAYS = 90;
export const DEFAULT_MAIL_SYNC_INCLUDE_INBOX = true;
export const DEFAULT_MAIL_ENUMERATION_MAX_PAGE_SIZE = 15;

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
  };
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
    const parsed = mailSyncSettingsSchema.safeParse(raw);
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
