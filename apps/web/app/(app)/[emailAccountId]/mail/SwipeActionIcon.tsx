"use client";

import {
  ArchiveIcon,
  BanIcon,
  ClockIcon,
  FolderInputIcon,
  InboxIcon,
  MailIcon,
  MailOpenIcon,
  ShieldAlertIcon,
  StarIcon,
  StarOffIcon,
  Trash2Icon,
} from "lucide-react";
import type { MailSwipeAction } from "@/utils/mail-swipe/swipe-actions";

/**
 * Material 3 swipe pill surfaces and icon ink classes for both light and dark
 * themes. Kept inside `apps/web/app/**` so Tailwind's content scanner always
 * compiles every arbitrary color utility (`apps/web/utils/**` is not scanned).
 */
export const SWIPE_ACTION_PILL_CLASSES: Record<MailSwipeAction, string> = {
  archive: "bg-[#1e8e3e] text-white dark:bg-[#74e08c] dark:text-[#0b3316]",
  delete: "bg-[#d93025] text-white dark:bg-[#f28b82] dark:text-[#410e0b]",
  mark_read_unread:
    "bg-[#1a73e8] text-white dark:bg-[#8ab4f8] dark:text-[#062e6f]",
  snooze: "bg-[#e37400] text-white dark:bg-[#ffb787] dark:text-[#4a2204]",
  move: "bg-[#007b83] text-white dark:bg-[#78d9ec] dark:text-[#053642]",
  star: "bg-[#d98a00] text-white dark:bg-[#fdd663] dark:text-[#3d2c00]",
  spam: "bg-[#c5221f] text-white dark:bg-[#f6aea9] dark:text-[#410e0b]",
  none: "bg-slate-200 text-slate-600 dark:bg-zinc-700 dark:text-zinc-300",
};

export function SwipeActionIcon({
  action,
  className = "size-5",
  isArchived = false,
  isUnread = false,
  isStarred = false,
}: {
  action: MailSwipeAction;
  className?: string;
  isArchived?: boolean;
  isUnread?: boolean;
  isStarred?: boolean;
}) {
  switch (action) {
    case "archive":
      return isArchived ? (
        <InboxIcon aria-hidden className={className} />
      ) : (
        <ArchiveIcon aria-hidden className={className} />
      );
    case "delete":
      return <Trash2Icon aria-hidden className={className} />;
    case "mark_read_unread":
      return isUnread ? (
        <MailOpenIcon aria-hidden className={className} />
      ) : (
        <MailIcon aria-hidden className={className} />
      );
    case "snooze":
      return <ClockIcon aria-hidden className={className} />;
    case "move":
      return <FolderInputIcon aria-hidden className={className} />;
    case "star":
      return isStarred ? (
        <StarOffIcon aria-hidden className={className} />
      ) : (
        <StarIcon aria-hidden className={className} />
      );
    case "spam":
      return <ShieldAlertIcon aria-hidden className={className} />;
    case "none":
      return <BanIcon aria-hidden className={className} />;
  }
}
