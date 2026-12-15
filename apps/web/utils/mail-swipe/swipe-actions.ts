import { z } from "zod";

export const MAIL_SWIPE_ACTIONS = [
  "archive",
  "delete",
  "mark_read_unread",
  "snooze",
  "move",
  "star",
  "spam",
  "none",
] as const;

export const mailSwipeActionSchema = z.enum(MAIL_SWIPE_ACTIONS);

export type MailSwipeAction = z.infer<typeof mailSwipeActionSchema>;

export const mailSwipeSettingsSchema = z.object({
  leftAction: mailSwipeActionSchema,
  rightAction: mailSwipeActionSchema,
});

export type MailSwipeSettings = z.infer<typeof mailSwipeSettingsSchema>;

export const DEFAULT_MAIL_SWIPE_SETTINGS: MailSwipeSettings = {
  rightAction: "archive",
  leftAction: "snooze",
};

export type MailSwipeActionMeta = {
  id: MailSwipeAction;
  label: string;
  description: string;
  /** Whether completing this swipe dismisses the row off-screen immediately. */
  dismissesRow: boolean;
};

export const MAIL_SWIPE_ACTION_META: Record<
  MailSwipeAction,
  MailSwipeActionMeta
> = {
  archive: {
    id: "archive",
    label: "Archive",
    description: "Archive email (or move back to Inbox if already archived)",
    dismissesRow: true,
  },
  delete: {
    id: "delete",
    label: "Delete",
    description: "Move conversation to Trash",
    dismissesRow: true,
  },
  mark_read_unread: {
    id: "mark_read_unread",
    label: "Mark as read/unread",
    description: "Toggle read status",
    dismissesRow: false,
  },
  snooze: {
    id: "snooze",
    label: "Snooze",
    description: "Choose when the email should return to your inbox",
    dismissesRow: false,
  },
  move: {
    id: "move",
    label: "Move to",
    description: "Pick a label or folder to move the email into",
    dismissesRow: false,
  },
  star: {
    id: "star",
    label: "Add/remove star",
    description: "Toggle star on the conversation",
    dismissesRow: false,
  },
  spam: {
    id: "spam",
    label: "Report spam",
    description: "Mark conversation as spam",
    dismissesRow: true,
  },
  none: {
    id: "none",
    label: "None",
    description: "Disable swipe in this direction",
    dismissesRow: false,
  },
};

const STORAGE_KEY = "inbox-zero:mail-swipe-settings:v1";

export function readCachedMailSwipeSettings(): MailSwipeSettings | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = mailSwipeSettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeCachedMailSwipeSettings(
  settings: MailSwipeSettings,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}
