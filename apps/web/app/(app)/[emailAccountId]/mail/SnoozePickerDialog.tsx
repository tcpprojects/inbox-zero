"use client";

import { useMemo, useState } from "react";
import { CalendarClockIcon, ClockIcon } from "lucide-react";
import { useLingui } from "@lingui/react/macro";
import {
  getSnoozePresets,
  parseSnoozeDate,
} from "@/app/(app)/[emailAccountId]/mail/snooze-command-palette";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDayAtTime } from "@/utils/date";

function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
  const { i18n } = useLingui();
  const [customText, setCustomText] = useState("");
  const [customDateTime, setCustomDateTime] = useState("");

  // Capture `now` each time the dialog opens so presets stay accurate.
  const now = useMemo(() => (open ? new Date() : new Date()), [open]);
  const presets = useMemo(() => getSnoozePresets(now, i18n), [now, i18n]);

  const parsedNaturalDate = useMemo(() => {
    if (!customText.trim()) return null;
    return parseSnoozeDate(customText, now, i18n.locale);
  }, [customText, i18n.locale, now]);

  const parsedPickerDate = useMemo(() => {
    if (!customDateTime) return null;
    const d = new Date(customDateTime);
    return Number.isNaN(d.getTime()) || d <= new Date() ? null : d;
  }, [customDateTime]);

  const resolvedCustomDate = parsedNaturalDate ?? parsedPickerDate;

  const commit = (until: Date) => {
    setCustomText("");
    setCustomDateTime("");
    onSnooze(until);
    onClose();
  };

  return (
    <Dialog
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setCustomText("");
          setCustomDateTime("");
          onClose();
        }
      }}
      open={open}
    >
      <DialogContent className="max-w-sm rounded-2xl border-border bg-popover p-5 text-popover-foreground">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-base">
            <ClockIcon className="size-4 text-[#e37400] dark:text-[#ffb787]" />
            <span>Snooze until</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Choose when this conversation should return to your inbox.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1">
          {presets.map((preset) => (
            <button
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              key={preset.id}
              onClick={() => commit(preset.until)}
              type="button"
            >
              <span className="font-medium text-foreground">
                {preset.label}
              </span>
              <span className="text-muted-foreground text-xs">
                {formatDayAtTime(preset.until, i18n)}
              </span>
            </button>
          ))}
        </div>

        <div className="border-border border-t pt-3">
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (resolvedCustomDate) commit(resolvedCustomDate);
            }}
          >
            <div className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
              <CalendarClockIcon className="size-3.5" />
              <span>Pick date &amp; time</span>
            </div>
            <Input
              aria-label="Custom snooze time"
              className="h-9 text-sm"
              onChange={(event) => {
                setCustomText(event.target.value);
                if (event.target.value.trim()) setCustomDateTime("");
              }}
              placeholder="e.g. Friday at 3pm"
              type="text"
              value={customText}
            />
            <Input
              aria-label="Pick date and time"
              className="h-9 text-sm"
              min={toDateTimeLocalValue(new Date(Date.now() + 5 * 60 * 1000))}
              onChange={(event) => {
                setCustomDateTime(event.target.value);
                if (event.target.value) setCustomText("");
              }}
              type="datetime-local"
              value={customDateTime}
            />
            {resolvedCustomDate ? (
              <Button className="mt-1 w-full" size="sm" type="submit">
                Snooze until {formatDayAtTime(resolvedCustomDate, i18n)}
              </Button>
            ) : null}
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
