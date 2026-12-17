"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  KeyboardIcon,
} from "lucide-react";
import { cn } from "@/utils";

const WEEKDAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"] as const;
const OUTER_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const INNER_HOURS_24 = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] as const;
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

const CLOCK_SIZE = 248;
const CLOCK_CENTER = CLOCK_SIZE / 2;
const OUTER_RADIUS = 96;
const INNER_RADIUS = 62;
const RING_SPLIT_RADIUS = (OUTER_RADIUS + INNER_RADIUS) / 2;

export function detectIs24HourClock(): boolean {
  try {
    const resolved = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
    }).resolvedOptions();
    return resolved.hour12 === false;
  } catch {
    return false;
  }
}

export function formatSummaryDate(date: Date): string {
  const now = new Date();
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  }).format(date);
}

export function formatSummaryTime(
  hour: number,
  minute: number,
  is24Hour: boolean,
): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  if (is24Hour) {
    return `${pad(hour)}:${pad(minute)}`;
  }
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${pad(minute)} ${period}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Android Material-style calendar date picker matching Gmail's snooze flow.
 */
export function GmailDatePicker({
  initialDate,
  minDate,
  onCancel,
  onConfirm,
}: {
  initialDate: Date;
  minDate: Date;
  onCancel: () => void;
  onConfirm: (date: Date) => void;
}) {
  const minDay = useMemo(() => startOfDay(minDate), [minDate]);
  const [selected, setSelected] = useState<Date>(() => startOfDay(initialDate));
  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1),
  );

  useEffect(() => {
    const normalized = startOfDay(initialDate);
    setSelected(normalized);
    setViewMonth(new Date(normalized.getFullYear(), normalized.getMonth(), 1));
  }, [initialDate]);

  const monthTitle = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
      }).format(viewMonth),
    [viewMonth],
  );

  const headerDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(selected),
    [selected],
  );

  const canGoPrevMonth =
    viewMonth.getFullYear() > minDay.getFullYear() ||
    (viewMonth.getFullYear() === minDay.getFullYear() &&
      viewMonth.getMonth() > minDay.getMonth());

  const cells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: Array<Date | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(new Date(year, month, day));
    }
    return list;
  }, [viewMonth]);

  return (
    <div className="flex flex-col overflow-hidden">
      {/* Header banner matching Android Material DatePicker */}
      <div className="bg-[#565858] px-6 py-4 text-white dark:bg-[#565858]">
        <div className="font-normal text-sm text-white/75 leading-5">
          {selected.getFullYear()}
        </div>
        <div className="mt-0.5 font-medium text-[30px] leading-tight tracking-tight">
          {headerDateLabel}
        </div>
      </div>

      {/* Calendar body */}
      <div className="bg-popover px-5 pt-4 pb-3 dark:bg-[#0e0f10]">
        <div className="flex items-center justify-between px-1">
          <button
            aria-label="Previous month"
            className="inline-flex size-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-black/[0.06] disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-white/[0.08]"
            disabled={!canGoPrevMonth}
            onClick={() =>
              setViewMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
              )
            }
            type="button"
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <span className="font-medium text-foreground text-sm">
            {monthTitle}
          </span>
          <button
            aria-label="Next month"
            className="inline-flex size-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            onClick={() =>
              setViewMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
              )
            }
            type="button"
          >
            <ChevronRightIcon className="size-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-7 text-center">
          {WEEKDAY_LABELS.map((label, idx) => (
            <span
              className="flex h-8 items-center justify-center font-normal text-muted-foreground text-xs"
              key={`${idx}-${label}`}
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mt-1 grid min-h-[216px] grid-cols-7 place-items-center gap-y-1">
          {cells.map((day, idx) => {
            if (!day) return <span className="size-9" key={`empty-${idx}`} />;
            const isDisabled = day < minDay;
            const isSelected = isSameDay(day, selected);
            const isToday = isSameDay(day, minDay);

            return (
              <button
                aria-label={day.toDateString()}
                aria-pressed={isSelected}
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-full text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-[#242629] font-medium text-white dark:bg-[#cfd2c9] dark:text-[#151715]"
                    : isDisabled
                      ? "cursor-not-allowed text-muted-foreground/35"
                      : cn(
                          "text-foreground hover:bg-black/[0.06] dark:hover:bg-white/[0.08]",
                          isToday && "font-semibold",
                        ),
                )}
                disabled={isDisabled}
                key={day.toISOString()}
                onClick={() => setSelected(day)}
                type="button"
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2 pt-1">
          <button
            className="inline-flex h-9 items-center justify-center rounded-full px-4 font-medium text-foreground text-sm transition-colors hover:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.08]"
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex h-9 items-center justify-center rounded-full px-4 font-medium text-foreground text-sm transition-colors hover:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.08]"
            onClick={() => onConfirm(selected)}
            type="button"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Computes the clock angle and ring from pointer coordinates relative to the
 * clock center. Exported for unit testing.
 */
export function resolveClockPointerValue({
  dx,
  dy,
  mode,
  is24Hour,
  isPm,
}: {
  dx: number;
  dy: number;
  mode: "hour" | "minute";
  is24Hour: boolean;
  isPm: boolean;
}): number {
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
  if (mode === "minute") {
    return Math.round(deg / 6) % 60;
  }

  const sector = Math.round(deg / 30) % 12;
  if (is24Hour) {
    const dist = Math.hypot(dx, dy);
    if (dist < RING_SPLIT_RADIUS) {
      return sector === 0 ? 0 : sector + 12;
    }
    return sector === 0 ? 12 : sector;
  }

  const hour12 = sector === 0 ? 12 : sector;
  if (isPm) {
    return hour12 === 12 ? 12 : hour12 + 12;
  }
  return hour12 === 12 ? 0 : hour12;
}

function polarToClockPoint(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: CLOCK_CENTER + radius * Math.cos(rad),
    y: CLOCK_CENTER + radius * Math.sin(rad),
  };
}

/**
 * Android Material-style radial clock time picker (with keyboard input toggle)
 * matching Gmail's snooze flow.
 */
export function GmailTimePicker({
  initialHour,
  initialMinute,
  is24Hour,
  onCancel,
  onConfirm,
}: {
  initialHour: number;
  initialMinute: number;
  is24Hour: boolean;
  onCancel: () => void;
  onConfirm: (hour: number, minute: number) => void;
}) {
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const [inputMode, setInputMode] = useState<"clock" | "keyboard">("clock");
  const [hourText, setHourText] = useState(() =>
    String(is24Hour ? initialHour : initialHour % 12 || 12).padStart(2, "0"),
  );
  const [minuteText, setMinuteText] = useState(() =>
    String(initialMinute).padStart(2, "0"),
  );
  const clockRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    setHour(initialHour);
    setMinute(initialMinute);
    setMode("hour");
    setInputMode("clock");
    setHourText(
      String(is24Hour ? initialHour : initialHour % 12 || 12).padStart(2, "0"),
    );
    setMinuteText(String(initialMinute).padStart(2, "0"));
  }, [initialHour, initialMinute, is24Hour]);

  const isPm = hour >= 12;
  const displayHour = is24Hour ? hour : hour % 12 || 12;
  const pad = (n: number) => String(n).padStart(2, "0");

  const setPeriod = (nextPm: boolean) => {
    setHour((prev) => {
      if (nextPm && prev < 12) return prev + 12;
      if (!nextPm && prev >= 12) return prev - 12;
      return prev;
    });
  };

  const applyPointer = useCallback(
    (clientX: number, clientY: number) => {
      const rect = clockRef.current?.getBoundingClientRect();
      if (!rect) return;
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const value = resolveClockPointerValue({
        dx,
        dy,
        mode,
        is24Hour,
        isPm,
      });
      if (mode === "hour") {
        setHour(value);
        setHourText(pad(is24Hour ? value : value % 12 || 12));
      } else {
        setMinute(value);
        setMinuteText(pad(value));
      }
    },
    [is24Hour, isPm, mode],
  );

  // Hand angle & length for the active selection.
  const isInner24Hour =
    mode === "hour" && is24Hour && (hour === 0 || hour >= 13);
  const handRadius = isInner24Hour ? INNER_RADIUS : OUTER_RADIUS;
  const handAngleDeg =
    mode === "hour" ? (hour % 12) * 30 : minute * 6;
  const thumbPoint = polarToClockPoint(handAngleDeg, handRadius);

  const commitKeyboardAndConfirm = () => {
    let nextHour = hour;
    let nextMinute = minute;
    if (inputMode === "keyboard") {
      const parsedHour = Number.parseInt(hourText, 10);
      const parsedMinute = Number.parseInt(minuteText, 10);
      if (Number.isFinite(parsedHour)) {
        if (is24Hour) {
          nextHour = Math.max(0, Math.min(23, parsedHour));
        } else {
          const clamped12 = Math.max(1, Math.min(12, parsedHour));
          nextHour = isPm
            ? clamped12 === 12
              ? 12
              : clamped12 + 12
            : clamped12 === 12
              ? 0
              : clamped12;
        }
      }
      if (Number.isFinite(parsedMinute)) {
        nextMinute = Math.max(0, Math.min(59, parsedMinute));
      }
    }
    onConfirm(nextHour, nextMinute);
  };

  return (
    <div className="flex flex-col overflow-hidden">
      {/* Header readout matching Android Material TimePicker */}
      <div className="flex items-center justify-center gap-1 bg-[#565858] px-6 py-4 text-white dark:bg-[#565858]">
        <button
          aria-label="Select hour"
          className={cn(
            "rounded-lg px-1.5 font-normal text-[52px] tabular-nums leading-none tracking-tight transition-colors",
            mode === "hour" || inputMode === "keyboard"
              ? "text-white"
              : "text-white/55 hover:text-white/80",
          )}
          onClick={() => setMode("hour")}
          type="button"
        >
          {pad(displayHour)}
        </button>
        <span className="pb-1 font-normal text-[48px] text-white/60 leading-none">
          :
        </span>
        <button
          aria-label="Select minute"
          className={cn(
            "rounded-lg px-1.5 font-normal text-[52px] tabular-nums leading-none tracking-tight transition-colors",
            mode === "minute" || inputMode === "keyboard"
              ? "text-white"
              : "text-white/55 hover:text-white/80",
          )}
          onClick={() => setMode("minute")}
          type="button"
        >
          {pad(minute)}
        </button>

        {!is24Hour ? (
          <div className="ml-2 flex flex-col gap-0.5 text-sm">
            <button
              className={cn(
                "rounded px-1.5 py-0.5 font-medium transition-colors",
                !isPm ? "text-white" : "text-white/50 hover:text-white/80",
              )}
              onClick={() => setPeriod(false)}
              type="button"
            >
              AM
            </button>
            <button
              className={cn(
                "rounded px-1.5 py-0.5 font-medium transition-colors",
                isPm ? "text-white" : "text-white/50 hover:text-white/80",
              )}
              onClick={() => setPeriod(true)}
              type="button"
            >
              PM
            </button>
          </div>
        ) : null}
      </div>

      {/* Clock face or keyboard inputs */}
      <div className="bg-popover px-5 pt-5 pb-3 dark:bg-[#0e0f10]">
        {inputMode === "clock" ? (
          <div className="flex justify-center">
            <div
              aria-label={mode === "hour" ? "Hour clock face" : "Minute clock face"}
              className="relative select-none touch-none rounded-full bg-muted dark:bg-[#4a4c4e]"
              onPointerDown={(event) => {
                isDraggingRef.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                applyPointer(event.clientX, event.clientY);
              }}
              onPointerMove={(event) => {
                if (!isDraggingRef.current) return;
                applyPointer(event.clientX, event.clientY);
              }}
              onPointerUp={(event) => {
                if (!isDraggingRef.current) return;
                isDraggingRef.current = false;
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  event.currentTarget.releasePointerCapture(event.pointerId);
                }
                if (mode === "hour") {
                  setMode("minute");
                }
              }}
              onPointerCancel={() => {
                isDraggingRef.current = false;
              }}
              ref={clockRef}
              style={{ width: CLOCK_SIZE, height: CLOCK_SIZE }}
            >
              {/* Hand + center pivot + active bubble */}
              <svg
                aria-hidden
                className="pointer-events-none absolute inset-0"
                height={CLOCK_SIZE}
                width={CLOCK_SIZE}
              >
                <line
                  className="stroke-[#242629] dark:stroke-[#cfd2c9]"
                  strokeWidth={2}
                  x1={CLOCK_CENTER}
                  x2={thumbPoint.x}
                  y1={CLOCK_CENTER}
                  y2={thumbPoint.y}
                />
                <circle
                  className="fill-[#242629] dark:fill-[#cfd2c9]"
                  cx={CLOCK_CENTER}
                  cy={CLOCK_CENTER}
                  r={4}
                />
                <circle
                  className="fill-[#242629] dark:fill-[#cfd2c9]"
                  cx={thumbPoint.x}
                  cy={thumbPoint.y}
                  r={20}
                />
                {mode === "minute" && minute % 5 !== 0 ? (
                  <circle
                    className="fill-white dark:fill-[#151715]"
                    cx={thumbPoint.x}
                    cy={thumbPoint.y}
                    r={2.5}
                  />
                ) : null}
              </svg>

              {/* Outer ring labels */}
              {mode === "hour"
                ? OUTER_HOURS.map((value, idx) => {
                    const pt = polarToClockPoint(idx * 30, OUTER_RADIUS);
                    const isSelected = is24Hour
                      ? hour === value
                      : displayHour === value;
                    return (
                      <span
                        className={cn(
                          "pointer-events-none absolute flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-[15px] tabular-nums",
                          isSelected
                            ? "font-medium text-white dark:text-[#151715]"
                            : "text-foreground dark:text-[#eceeed]",
                        )}
                        key={`outer-${value}`}
                        style={{ left: pt.x, top: pt.y }}
                      >
                        {value}
                      </span>
                    );
                  })
                : MINUTE_MARKS.map((value, idx) => {
                    const pt = polarToClockPoint(idx * 30, OUTER_RADIUS);
                    const isSelected = minute === value;
                    return (
                      <span
                        className={cn(
                          "pointer-events-none absolute flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-[15px] tabular-nums",
                          isSelected
                            ? "font-medium text-white dark:text-[#151715]"
                            : "text-foreground dark:text-[#eceeed]",
                        )}
                        key={`min-${value}`}
                        style={{ left: pt.x, top: pt.y }}
                      >
                        {pad(value)}
                      </span>
                    );
                  })}

              {/* Inner ring labels (24-hour mode) */}
              {mode === "hour" && is24Hour
                ? INNER_HOURS_24.map((value, idx) => {
                    const pt = polarToClockPoint(idx * 30, INNER_RADIUS);
                    const isSelected = hour === value;
                    return (
                      <span
                        className={cn(
                          "pointer-events-none absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-xs tabular-nums",
                          isSelected
                            ? "font-medium text-white dark:text-[#151715]"
                            : "text-muted-foreground dark:text-[#cfd2ce]",
                        )}
                        key={`inner-${value}`}
                        style={{ left: pt.x, top: pt.y }}
                      >
                        {value === 0 ? "00" : value}
                      </span>
                    );
                  })
                : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-6">
            <p className="mb-4 text-muted-foreground text-xs">Type in time</p>
            <div className="flex items-center gap-2">
              <div className="flex flex-col items-center gap-1">
                <input
                  aria-label="Hour"
                  className="h-14 w-20 rounded-xl border border-border bg-muted/60 text-center font-medium text-2xl text-foreground tabular-nums outline-none focus:border-foreground dark:border-white/15 dark:bg-[#232528]"
                  inputMode="numeric"
                  maxLength={2}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
                    setHourText(digits);
                    const n = Number.parseInt(digits, 10);
                    if (Number.isFinite(n)) {
                      if (is24Hour && n >= 0 && n <= 23) setHour(n);
                      else if (!is24Hour && n >= 1 && n <= 12) {
                        setHour(
                          isPm ? (n === 12 ? 12 : n + 12) : n === 12 ? 0 : n,
                        );
                      }
                    }
                  }}
                  type="text"
                  value={hourText}
                />
                <span className="text-muted-foreground text-xs">Hour</span>
              </div>
              <span className="pb-5 font-medium text-2xl text-muted-foreground">
                :
              </span>
              <div className="flex flex-col items-center gap-1">
                <input
                  aria-label="Minute"
                  className="h-14 w-20 rounded-xl border border-border bg-muted/60 text-center font-medium text-2xl text-foreground tabular-nums outline-none focus:border-foreground dark:border-white/15 dark:bg-[#232528]"
                  inputMode="numeric"
                  maxLength={2}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
                    setMinuteText(digits);
                    const n = Number.parseInt(digits, 10);
                    if (Number.isFinite(n) && n >= 0 && n <= 59) setMinute(n);
                  }}
                  type="text"
                  value={minuteText}
                />
                <span className="text-muted-foreground text-xs">Minute</span>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between pt-1">
          <button
            aria-label={
              inputMode === "clock"
                ? "Switch to text input mode"
                : "Switch to clock mode"
            }
            className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.08]"
            onClick={() => {
              setInputMode((prev) => {
                if (prev === "clock") {
                  setHourText(pad(displayHour));
                  setMinuteText(pad(minute));
                  return "keyboard";
                }
                return "clock";
              });
            }}
            type="button"
          >
            {inputMode === "clock" ? (
              <KeyboardIcon className="size-5" />
            ) : (
              <ClockIcon className="size-5" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              className="inline-flex h-9 items-center justify-center rounded-full px-4 font-medium text-foreground text-sm transition-colors hover:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.08]"
              onClick={onCancel}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex h-9 items-center justify-center rounded-full px-4 font-medium text-foreground text-sm transition-colors hover:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.08]"
              onClick={commitKeyboardAndConfirm}
              type="button"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
