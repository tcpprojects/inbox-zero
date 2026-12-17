export type GmailSnoozeIconKind =
  | "later-today"
  | "tomorrow"
  | "weekend"
  | "next-week";

export type GmailSnoozePreset = {
  id: string;
  label: string;
  icon: GmailSnoozeIconKind;
  until: Date;
};

export const GMAIL_SNOOZE_MORNING_HOUR = 8;
export const GMAIL_SNOOZE_AFTERNOON_HOUR = 13;
export const GMAIL_SNOOZE_EVENING_HOUR = 18;

const EVENING_CUTOFF_HOUR = 17;
const SUNDAY = 0;
const FRIDAY = 5;
const SATURDAY = 6;

function atLocalTime(
  base: Date,
  daysFromNow: number,
  hour: number,
  minute = 0,
): Date {
  const date = new Date(base);
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function daysUntilWeekday(now: Date, targetWeekday: number): number {
  const diff = (targetWeekday - now.getDay() + 7) % 7;
  return diff === 0 ? 7 : diff;
}

/**
 * Returns the 3 Gmail-style quick snooze presets for the 2×2 snooze dialog
 * (paired with "Pick date & time" in the 4th slot). Presets are always in the
 * future, chronologically ordered, and deduplicated across days of the week.
 */
export function getGmailSnoozePresets(now: Date): GmailSnoozePreset[] {
  const day = now.getDay();
  const isBeforeEvening = now.getHours() < EVENING_CUTOFF_HOUR;

  const laterToday = atLocalTime(now, 0, GMAIL_SNOOZE_EVENING_HOUR);
  const tomorrow = atLocalTime(now, 1, GMAIL_SNOOZE_MORNING_HOUR);
  const nextSaturday = atLocalTime(
    now,
    daysUntilWeekday(now, SATURDAY),
    GMAIL_SNOOZE_MORNING_HOUR,
  );
  const nextMonday = atLocalTime(
    now,
    daysUntilWeekday(now, 1),
    GMAIL_SNOOZE_MORNING_HOUR,
  );

  // Mon–Thu
  if (day >= 1 && day <= 4) {
    if (isBeforeEvening) {
      return [
        {
          id: "later-today",
          label: "Later today",
          icon: "later-today",
          until: laterToday,
        },
        {
          id: "tomorrow",
          label: "Tomorrow",
          icon: "tomorrow",
          until: tomorrow,
        },
        {
          id: "next-week",
          label: "Next week",
          icon: "next-week",
          until: nextMonday,
        },
      ];
    }
    return [
      {
        id: "tomorrow",
        label: "Tomorrow",
        icon: "tomorrow",
        until: tomorrow,
      },
      {
        id: "this-weekend",
        label: "This weekend",
        icon: "weekend",
        until: nextSaturday,
      },
      {
        id: "next-week",
        label: "Next week",
        icon: "next-week",
        until: nextMonday,
      },
    ];
  }

  // Friday
  if (day === FRIDAY) {
    if (isBeforeEvening) {
      return [
        {
          id: "later-today",
          label: "Later today",
          icon: "later-today",
          until: laterToday,
        },
        {
          id: "this-weekend",
          label: "This weekend",
          icon: "weekend",
          until: nextSaturday,
        },
        {
          id: "next-week",
          label: "Next week",
          icon: "next-week",
          until: nextMonday,
        },
      ];
    }
    return [
      {
        id: "tomorrow",
        label: "Tomorrow",
        icon: "tomorrow",
        until: tomorrow,
      },
      {
        id: "next-week",
        label: "Next week",
        icon: "next-week",
        until: nextMonday,
      },
      {
        id: "next-weekend",
        label: "Next weekend",
        icon: "weekend",
        until: atLocalTime(now, 8, GMAIL_SNOOZE_MORNING_HOUR),
      },
    ];
  }

  // Saturday
  if (day === SATURDAY) {
    if (isBeforeEvening) {
      return [
        {
          id: "later-today",
          label: "Later today",
          icon: "later-today",
          until: laterToday,
        },
        {
          id: "tomorrow",
          label: "Tomorrow",
          icon: "tomorrow",
          until: tomorrow,
        },
        {
          id: "next-week",
          label: "Next week",
          icon: "next-week",
          until: nextMonday,
        },
      ];
    }
    return [
      {
        id: "tomorrow",
        label: "Tomorrow",
        icon: "tomorrow",
        until: tomorrow,
      },
      {
        id: "next-week",
        label: "Next week",
        icon: "next-week",
        until: nextMonday,
      },
      {
        id: "next-weekend",
        label: "Next weekend",
        icon: "weekend",
        until: nextSaturday,
      },
    ];
  }

  // Sunday
  if (isBeforeEvening) {
    return [
      {
        id: "later-today",
        label: "Later today",
        icon: "later-today",
        until: laterToday,
      },
      {
        id: "tomorrow",
        label: "Tomorrow",
        icon: "tomorrow",
        until: tomorrow,
      },
      {
        id: "next-weekend",
        label: "Next weekend",
        icon: "weekend",
        until: nextSaturday,
      },
    ];
  }

  return [
    {
      id: "tomorrow",
      label: "Tomorrow",
      icon: "tomorrow",
      until: tomorrow,
    },
    {
      id: "next-weekend",
      label: "Next weekend",
      icon: "weekend",
      until: nextSaturday,
    },
    {
      id: "next-week",
      label: "Next week",
      icon: "next-week",
      until: atLocalTime(now, 8, GMAIL_SNOOZE_MORNING_HOUR),
    },
  ];
}

/**
 * Formats a compact Gmail-style snooze timestamp like "Thu 08:00" or "Thu 8:00 AM"
 * depending on the active locale.
 */
export function formatGmailSnoozeTime(date: Date, locale?: string): string {
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: "short",
  }).format(date);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${weekday} ${time}`;
}

/**
 * Returns the default date + HH:MM time when opening "Pick date & time".
 */
export function getDefaultCustomSnooze(now: Date): {
  date: Date;
  timeValue: string;
} {
  if (now.getHours() < GMAIL_SNOOZE_EVENING_HOUR - 1) {
    return {
      date: atLocalTime(now, 0, GMAIL_SNOOZE_EVENING_HOUR),
      timeValue: `${String(GMAIL_SNOOZE_EVENING_HOUR).padStart(2, "0")}:00`,
    };
  }
  return {
    date: atLocalTime(now, 1, GMAIL_SNOOZE_MORNING_HOUR),
    timeValue: `${String(GMAIL_SNOOZE_MORNING_HOUR).padStart(2, "0")}:00`,
  };
}

export function combineDateAndTime(
  date: Date,
  timeValue: string,
): Date | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeValue.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  const combined = new Date(date);
  combined.setHours(hours, minutes, 0, 0);
  return Number.isNaN(combined.getTime()) ? null : combined;
}
