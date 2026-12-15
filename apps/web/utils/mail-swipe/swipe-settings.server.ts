/* eslint-disable no-process-env */
import { redis } from "@/utils/redis";
import {
  DEFAULT_MAIL_SWIPE_SETTINGS,
  mailSwipeActionSchema,
  mailSwipeSettingsSchema,
  type MailSwipeAction,
  type MailSwipeSettings,
} from "./swipe-actions";

function parseEnvSwipeAction(
  raw: string | undefined,
  fallback: MailSwipeAction,
): MailSwipeAction {
  if (!raw?.trim()) return fallback;
  const parsed = mailSwipeActionSchema.safeParse(raw.trim().toLowerCase());
  return parsed.success ? parsed.data : fallback;
}

export function getDefaultMailSwipeSettings(): MailSwipeSettings {
  return {
    leftAction: parseEnvSwipeAction(
      process.env.MAIL_SWIPE_LEFT_ACTION,
      DEFAULT_MAIL_SWIPE_SETTINGS.leftAction,
    ),
    rightAction: parseEnvSwipeAction(
      process.env.MAIL_SWIPE_RIGHT_ACTION,
      DEFAULT_MAIL_SWIPE_SETTINGS.rightAction,
    ),
  };
}

function mailSwipeSettingsRedisKey(userId: string): string {
  return `mail-swipe-settings:${userId}`;
}

export async function getMailSwipeSettings(
  userId: string,
): Promise<MailSwipeSettings> {
  const defaults = getDefaultMailSwipeSettings();
  try {
    const stored = await redis.get<unknown>(mailSwipeSettingsRedisKey(userId));
    if (!stored) return defaults;

    const raw =
      typeof stored === "string" ? (JSON.parse(stored) as unknown) : stored;
    if (!raw || typeof raw !== "object") return defaults;
    const merged = { ...defaults, ...(raw as Record<string, unknown>) };
    const parsed = mailSwipeSettingsSchema.safeParse(merged);
    return parsed.success ? parsed.data : defaults;
  } catch {
    return defaults;
  }
}

export async function saveMailSwipeSettings(
  userId: string,
  input: MailSwipeSettings,
): Promise<MailSwipeSettings> {
  const validated = mailSwipeSettingsSchema.parse(input);
  await redis.set(
    mailSwipeSettingsRedisKey(userId),
    JSON.stringify(validated),
  );
  return validated;
}
