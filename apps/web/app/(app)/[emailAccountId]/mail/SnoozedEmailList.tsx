"use client";

import { useCallback, useState } from "react";
import {
  AlertCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  Undo2Icon,
} from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import useSWR from "swr";
import { toast } from "sonner";
import { useOptionalMailClient } from "@inboxzero/mail-react/MailEngineProvider";
import type {
  SnoozedMailboxResponse,
  SnoozedThreadItem,
} from "@/app/api/user/snoozed-mailbox/route";
import { SenderAvatar } from "@/app/(app)/[emailAccountId]/mail/SenderAvatar";
import { SnoozePickerDialog } from "@/app/(app)/[emailAccountId]/mail/SnoozePickerDialog";
import { LoadingContent } from "@/components/LoadingContent";
import { toastUndo } from "@/components/Toast";
import { useAccount } from "@/providers/EmailAccountProvider";
import { cn } from "@/utils";
import { EMAIL_ACCOUNT_HEADER } from "@/utils/config";
import { formatDayAtTime } from "@/utils/date";
import { extractEmailAddress, extractNameFromEmail } from "@/utils/email";
import { decodeSnippet } from "@/utils/gmail/decode";
import { submitConversationChanges } from "@/utils/mail-engine/submit-conversations";
import { getAccountScopedKey } from "@/utils/swr";

export function SnoozedEmailList({
  onOpenThread,
}: {
  onOpenThread: (threadId: string) => void;
}) {
  const { t, i18n } = useLingui();
  const { emailAccountId } = useAccount();
  const client = useOptionalMailClient();
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(() => new Set());
  const [reschedulingItem, setReschedulingItem] =
    useState<SnoozedThreadItem | null>(null);

  const swrKey = getAccountScopedKey(
    "/api/user/snoozed-mailbox",
    emailAccountId,
  );
  const { data, isLoading, error, mutate } = useSWR<SnoozedMailboxResponse>(
    swrKey,
    {
      revalidateOnMount: true,
    },
  );

  const markBusy = useCallback((threadId: string, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(threadId);
      else next.delete(threadId);
      return next;
    });
  }, []);

  const handleReschedule = useCallback(
    async (item: SnoozedThreadItem, nextUntil: Date) => {
      if (!emailAccountId) return;
      markBusy(item.threadId, true);

      try {
        const nextIso = nextUntil.toISOString();
        const previous = data?.snoozedThreads ?? [];
        const updated = previous
          .map((row) =>
            row.threadId === item.threadId
              ? { ...row, scheduledFor: nextIso }
              : row,
          )
          .sort(
            (a, b) =>
              new Date(a.scheduledFor).getTime() -
              new Date(b.scheduledFor).getTime(),
          );

        void mutate({ snoozedThreads: updated }, { revalidate: false });

        const response = await fetch("/api/user/snoozed-mailbox", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            [EMAIL_ACCOUNT_HEADER]: emailAccountId,
          },
          body: JSON.stringify({
            threadId: item.threadId,
            scheduledFor: nextIso,
          }),
        });
        if (!response.ok) {
          throw new Error("Failed to reschedule snooze");
        }

        const label = formatDayAtTime(nextUntil, i18n);
        toast.success(t`Snoozed until ${label}`);
        void mutate();
      } catch {
        toast.error(t`Couldn't update snooze time`);
        void mutate();
      } finally {
        markBusy(item.threadId, false);
      }
    },
    [data?.snoozedThreads, emailAccountId, i18n, markBusy, mutate, t],
  );

  const handleUnsnooze = useCallback(
    async (item: SnoozedThreadItem) => {
      if (!emailAccountId) return;
      markBusy(item.threadId, true);

      try {
        const previous = data?.snoozedThreads ?? [];
        void mutate(
          {
            snoozedThreads: previous.filter(
              (row) => row.threadId !== item.threadId,
            ),
          },
          { revalidate: false },
        );

        const response = await fetch("/api/user/snoozed-mailbox", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            [EMAIL_ACCOUNT_HEADER]: emailAccountId,
          },
          body: JSON.stringify({
            threadIds: [item.threadId],
            unarchive: true,
          }),
        });
        if (!response.ok) {
          throw new Error("Failed to unsnooze conversation");
        }

        // Immediately put the thread back in the local mail engine's Inbox so
        // it appears in its appropriate split without waiting for delta sync.
        if (client) {
          await submitConversationChanges({
            accountId: emailAccountId,
            change: { kind: "unarchive" },
            client,
            conversationIds: [item.threadId],
          }).catch(() => undefined);
          void client.requestSync(emailAccountId).catch(() => undefined);
        }

        const previousWake = new Date(item.scheduledFor);
        const canReSnooze =
          !Number.isNaN(previousWake.getTime()) &&
          previousWake.getTime() > Date.now();

        if (canReSnooze) {
          toastUndo({
            message: t`Moved back to inbox`,
            onUndo: async () => {
              if (client) {
                await submitConversationChanges({
                  accountId: emailAccountId,
                  change: { kind: "snooze", untilMs: previousWake.getTime() },
                  client,
                  conversationIds: [item.threadId],
                }).catch(() => undefined);
              } else {
                await fetch("/api/user/snoozed-threads", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    [EMAIL_ACCOUNT_HEADER]: emailAccountId,
                  },
                  body: JSON.stringify({
                    threadIds: [item.threadId],
                    snoozedUntil: previousWake.toISOString(),
                  }),
                }).catch(() => undefined);
              }
              void mutate();
            },
          });
        } else {
          toast.success(t`Moved back to inbox`);
        }

        void mutate();
      } catch {
        toast.error(t`Couldn't unsnooze conversation`);
        void mutate();
      } finally {
        markBusy(item.threadId, false);
      }
    },
    [client, data?.snoozedThreads, emailAccountId, markBusy, mutate, t],
  );

  const rows = data?.snoozedThreads ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-muted/50 dark:bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 sm:px-3">
        <LoadingContent
          error={error}
          errorComponent={
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-muted-foreground text-sm">
              <AlertCircleIcon className="size-5 text-destructive" />
              <Trans>Couldn&apos;t load snoozed emails.</Trans>
            </div>
          }
          loading={isLoading}
        >
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-muted-foreground text-sm">
              <ClockIcon className="size-6 text-[#e37400]/80 dark:text-[#f6ad7b]/80" />
              <p className="font-medium text-foreground">
                <Trans>No snoozed emails</Trans>
              </p>
              <p className="max-w-xs text-muted-foreground text-xs">
                <Trans>
                  Emails you snooze appear here until they return to your inbox.
                </Trans>
              </p>
            </div>
          ) : (
            <ul
              aria-label={t`Snoozed emails`}
              className="flex flex-col gap-[2px]"
            >
              {rows.map((row, index) => {
                const isFirst = index === 0;
                const isLast = index === rows.length - 1;
                const radiusClass =
                  isFirst && isLast
                    ? "rounded-2xl"
                    : isFirst
                      ? "rounded-t-2xl rounded-b-[4px]"
                      : isLast
                        ? "rounded-t-[4px] rounded-b-2xl"
                        : "rounded-[4px]";
                const senderEmail = extractEmailAddress(row.from);
                const senderName =
                  extractNameFromEmail(row.from) ||
                  senderEmail ||
                  t`Unknown sender`;
                const snoozedDate = new Date(row.scheduledFor);
                const wakeLabel = Number.isNaN(snoozedDate.getTime())
                  ? ""
                  : formatDayAtTime(snoozedDate, i18n);
                const isBusy = busyIds.has(row.threadId);
                const decodedSnippet = decodeSnippet(row.snippet);

                return (
                  <li key={row.id}>
                    <div
                      className={cn(
                        "flex cursor-pointer items-start gap-3 bg-card px-3.5 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 dark:hover:bg-[#191A1D]",
                        radiusClass,
                      )}
                      onClick={() => onOpenThread(row.threadId)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onOpenThread(row.threadId);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="mt-0.5 shrink-0">
                        <SenderAvatar
                          email={senderEmail}
                          emailAccountId={emailAccountId}
                          name={senderName}
                        />
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex min-w-0 items-baseline gap-1.5">
                          <span className="truncate font-medium text-[15px] text-foreground leading-snug">
                            {senderName}
                          </span>
                          {row.messageCount > 1 ? (
                            <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                              {row.messageCount}
                            </span>
                          ) : null}
                        </div>

                        <p className="truncate font-medium text-[13.5px] text-foreground/90 leading-snug">
                          {row.subject.trim() || t`(no subject)`}
                        </p>

                        {decodedSnippet ? (
                          <p className="truncate text-[13px] text-muted-foreground leading-snug">
                            {decodedSnippet}
                          </p>
                        ) : null}

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <button
                            aria-label={
                              wakeLabel
                                ? t`Change snooze time (currently ${wakeLabel})`
                                : t`Change snooze time`
                            }
                            className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#e37400]/30 bg-[#e37400]/10 px-2.5 py-1 font-medium text-[#c56200] text-xs transition-colors hover:bg-[#e37400]/15 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-[#f6ad7b]/25 dark:bg-[#f6ad7b]/15 dark:text-[#f6ad7b] dark:hover:bg-[#f6ad7b]/20"
                            disabled={isBusy}
                            onClick={(event) => {
                              event.stopPropagation();
                              setReschedulingItem(row);
                            }}
                            onKeyDown={(event) => event.stopPropagation()}
                            type="button"
                          >
                            <ClockIcon aria-hidden className="size-3 shrink-0" />
                            <span className="truncate">
                              {wakeLabel ? (
                                <Trans>Snoozed until {wakeLabel}</Trans>
                              ) : (
                                <Trans>Change snooze</Trans>
                              )}
                            </span>
                            <ChevronDownIcon
                              aria-hidden
                              className="size-3 shrink-0 opacity-75"
                            />
                          </button>

                          <button
                            aria-label={t`Unsnooze and move back to inbox`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/80 bg-muted/60 px-2.5 py-1 font-medium text-foreground text-xs transition-colors hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/10 dark:bg-[#242629] dark:hover:bg-[#2E3033]"
                            disabled={isBusy}
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleUnsnooze(row);
                            }}
                            onKeyDown={(event) => event.stopPropagation()}
                            type="button"
                          >
                            <Undo2Icon aria-hidden className="size-3" />
                            <span>
                              <Trans>Unsnooze</Trans>
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </LoadingContent>
      </div>

      <SnoozePickerDialog
        onClose={() => setReschedulingItem(null)}
        onSnooze={(until) => {
          if (!reschedulingItem) return;
          const target = reschedulingItem;
          setReschedulingItem(null);
          void handleReschedule(target, until);
        }}
        open={Boolean(reschedulingItem)}
      />
    </div>
  );
}
