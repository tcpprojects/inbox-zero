"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/utils";
import {
  detectIs24HourClock,
  formatSummaryDate,
  formatSummaryTime,
  GmailDatePicker,
  GmailTimePicker,
} from "@/app/(app)/[emailAccountId]/mail/GmailDateTimePickers";
import {
  formatGmailSnoozeTime,
  getGmailSnoozePresets,
  type GmailSnoozeIconKind,
} from "@/app/(app)/[emailAccountId]/mail/snooze-presets";

type SnoozeStep = "grid" | "date" | "time" | "summary";

function getInitialCustomDateTime(now: Date) {
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
  return {
    date: new Date(
      oneHourLater.getFullYear(),
      oneHourLater.getMonth(),
      oneHourLater.getDate(),
    ),
    hour: oneHourLater.getHours(),
    minute: oneHourLater.getMinutes(),
  };
}

function GmailSnoozeIcon({
  kind,
  className,
}: {
  kind: GmailSnoozeIconKind | "pick-date";
  className?: string;
}) {
  const shared = {
    "aria-hidden": true as const,
    className: cn("size-7 shrink-0", className),
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.85,
    viewBox: "0 0 24 24",
  };

  switch (kind) {
    case "later-today":
      return (
        <svg {...shared}>
          <path d="M12 4v2.5" />
          <path d="M5.6 7.6l1.8 1.8" />
          <path d="M18.4 7.6l-1.8 1.8" />
          <path d="M4 15h16" />
          <path d="M7.5 15a4.5 4.5 0 0 1 9 0" />
          <path d="M6.5 19h11" />
        </svg>
      );
    case "tomorrow":
      return (
        <svg {...shared}>
          <path d="M12 2.5l2.4 2.4h3.4v3.4L20.2 10.7l-2.4 2.4v3.4h-3.4L12 18.9l-2.4-2.4H6.2v-3.4L3.8 10.7l2.4-2.4V4.9h3.4L12 2.5z" />
          <circle cx="12" cy="10.7" r="2.9" />
        </svg>
      );
    case "weekend":
      return (
        <svg {...shared}>
          <path d="M5.5 10.5V7.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3" />
          <path d="M3.5 12a1.75 1.75 0 0 1 3.5 0v2.5h10V12a1.75 1.75 0 0 1 3.5 0v4.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V12z" />
          <path d="M6 18v1.5" />
          <path d="M18 18v1.5" />
        </svg>
      );
    case "next-week":
      return (
        <svg {...shared}>
          <rect height="12.5" rx="2.2" width="17" x="3.5" y="7" />
          <path d="M9 7V5.4A1.4 1.4 0 0 1 10.4 4h3.2A1.4 1.4 0 0 1 15 5.4V7" />
          <path d="M10.75 10.8l2.75 2.45-2.75 2.45" />
        </svg>
      );
    case "pick-date":
      return (
        <svg {...shared}>
          <rect height="15" rx="2.2" width="16" x="4" y="5" />
          <path d="M8 3v3" />
          <path d="M16 3v3" />
          <path d="M4 9.5h16" />
          <rect
            fill="currentColor"
            height="3"
            rx="0.7"
            stroke="none"
            width="3"
            x="13.5"
            y="13"
          />
        </svg>
      );
  }
}

function DropdownTriangle() {
  return (
    <svg
      aria-hidden
      className="size-2.5 shrink-0 text-muted-foreground"
      fill="currentColor"
      viewBox="0 0 10 6"
    >
      <path d="M0 0.5L5 5.5L10 0.5H0Z" />
    </svg>
  );
}

export function SnoozePickerDialog({
  open,
  onClose,
  onSnooze,
}: {
  open: boolean;
  onClose: () => void;
  onSnooze: (until: Date) => void;
}) {
  const [step, setStep] = useState<SnoozeStep>("grid");
  const [returnToSummary, setReturnToSummary] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [is24Hour, setIs24Hour] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(
    () => getInitialCustomDateTime(new Date()).date,
  );
  const [selectedHour, setSelectedHour] = useState<number>(
    () => getInitialCustomDateTime(new Date()).hour,
  );
  const [selectedMinute, setSelectedMinute] = useState<number>(
    () => getInitialCustomDateTime(new Date()).minute,
  );

  // Refresh reference timestamp, clock format, and reset flow when opened.
  useEffect(() => {
    if (!open) return;
    const freshNow = new Date();
    const initial = getInitialCustomDateTime(freshNow);
    setNow(freshNow);
    setIs24Hour(detectIs24HourClock());
    setStep("grid");
    setReturnToSummary(false);
    setSelectedDate(initial.date);
    setSelectedHour(initial.hour);
    setSelectedMinute(initial.minute);
  }, [open]);

  const presets = useMemo(() => getGmailSnoozePresets(now), [now]);

  const combinedDate = useMemo(() => {
    const result = new Date(selectedDate);
    result.setHours(selectedHour, selectedMinute, 0, 0);
    return result;
  }, [selectedDate, selectedHour, selectedMinute]);

  const isCustomDateValid = combinedDate.getTime() > Date.now();

  const commit = (until: Date) => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(10);
    }
    onSnooze(until);
    onClose();
  };

  const openInitialCustomFlow = () => {
    const freshNow = new Date();
    const initial = getInitialCustomDateTime(freshNow);
    setNow(freshNow);
    setSelectedDate(initial.date);
    setSelectedHour(initial.hour);
    setSelectedMinute(initial.minute);
    setReturnToSummary(false);
    setStep("date");
  };

  return (
    <Dialog
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      open={open}
    >
      <DialogContent
        className={cn(
          "w-[calc(100vw-2.5rem)] overflow-hidden border border-border/70 text-popover-foreground shadow-2xl dark:border-white/[0.06]",
          step === "grid" &&
            "max-w-[348px] gap-0 rounded-2xl bg-popover p-3 sm:p-4 dark:bg-[#2F3134]",
          (step === "date" || step === "time") &&
            "max-w-[332px] gap-0 rounded-xl bg-popover p-0 dark:bg-[#0e0f10]",
          step === "summary" &&
            "max-w-[340px] gap-0 rounded-xl bg-popover p-6 dark:bg-[#1F2124]",
        )}
        hideCloseButton
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Snooze until</DialogTitle>
          <DialogDescription>
            Choose when this conversation should return to your inbox.
          </DialogDescription>
        </DialogHeader>

        {step === "grid" ? (
          <div className="grid grid-cols-2 gap-1">
            {presets.map((preset) => (
              <button
                className="flex flex-col items-center justify-start rounded-xl px-2 py-5 text-center transition-colors hover:bg-black/[0.05] active:scale-[0.98] active:bg-black/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
                key={preset.id}
                onClick={() => commit(preset.until)}
                type="button"
              >
                <GmailSnoozeIcon
                  className="text-[#e37400] dark:text-[#f6ad7b]"
                  kind={preset.icon}
                />
                <span className="mt-3 font-normal text-[15px] text-foreground leading-snug tracking-[-0.01em]">
                  {preset.label}
                </span>
                <span className="mt-1 text-[13px] text-muted-foreground tabular-nums leading-tight">
                  {formatGmailSnoozeTime(preset.until)}
                </span>
              </button>
            ))}

            <button
              className="flex flex-col items-center justify-start rounded-xl px-2 py-5 text-center transition-colors hover:bg-black/[0.05] active:scale-[0.98] active:bg-black/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.06] dark:active:bg-white/[0.1]"
              onClick={openInitialCustomFlow}
              type="button"
            >
              <GmailSnoozeIcon
                className="text-[#e37400] dark:text-[#f6ad7b]"
                kind="pick-date"
              />
              <span className="mt-3 font-normal text-[15px] text-foreground leading-snug tracking-[-0.01em]">
                Pick date &amp; time
              </span>
            </button>
          </div>
        ) : null}

        {step === "date" ? (
          <GmailDatePicker
            initialDate={selectedDate}
            minDate={now}
            onCancel={() => {
              setStep(returnToSummary ? "summary" : "grid");
            }}
            onConfirm={(nextDate) => {
              setSelectedDate(nextDate);
              setStep(returnToSummary ? "summary" : "time");
            }}
          />
        ) : null}

        {step === "time" ? (
          <GmailTimePicker
            initialHour={selectedHour}
            initialMinute={selectedMinute}
            is24Hour={is24Hour}
            onCancel={() => {
              setStep(returnToSummary ? "summary" : "date");
            }}
            onConfirm={(nextHour, nextMinute) => {
              setSelectedHour(nextHour);
              setSelectedMinute(nextMinute);
              setReturnToSummary(true);
              setStep("summary");
            }}
          />
        ) : null}

        {step === "summary" ? (
          <div className="flex flex-col">
            <h2 className="font-normal text-[20px] text-foreground leading-snug">
              Pick date &amp; time
            </h2>

            <div className="mt-6 flex flex-col gap-4">
              <button
                aria-label="Change date"
                className="flex w-full items-center justify-between border-border border-b pb-2.5 text-left text-[15px] text-foreground transition-colors hover:border-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/25 dark:hover:border-white/50"
                onClick={() => {
                  setReturnToSummary(true);
                  setStep("date");
                }}
                type="button"
              >
                <span>{formatSummaryDate(selectedDate)}</span>
                <DropdownTriangle />
              </button>

              <button
                aria-label="Change time"
                className="flex w-full items-center justify-between border-border border-b pb-2.5 text-left text-[15px] text-foreground tabular-nums transition-colors hover:border-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/25 dark:hover:border-white/50"
                onClick={() => {
                  setReturnToSummary(true);
                  setStep("time");
                }}
                type="button"
              >
                <span>
                  {formatSummaryTime(selectedHour, selectedMinute, is24Hour)}
                </span>
                <DropdownTriangle />
              </button>
            </div>

            {!isCustomDateValid ? (
              <p className="mt-3 text-destructive text-xs">
                Please choose a date and time in the future.
              </p>
            ) : null}

            <div className="mt-7 flex items-center justify-end">
              <button
                className="inline-flex h-9 items-center justify-center rounded-md px-3 font-medium text-[#1a73e8] text-sm uppercase tracking-wide transition-colors hover:bg-[#1a73e8]/10 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-[#8ab4f8] dark:hover:bg-[#8ab4f8]/10"
                disabled={!isCustomDateValid}
                onClick={() => {
                  if (isCustomDateValid) commit(combinedDate);
                }}
                type="button"
              >
                Save
              </button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
