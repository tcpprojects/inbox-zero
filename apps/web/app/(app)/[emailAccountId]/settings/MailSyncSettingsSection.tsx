"use client";

import { useEffect, useState } from "react";
import { InfoIcon, RefreshCwIcon } from "lucide-react";
import useSWR from "swr";
import type { GetMailSyncSettingsResponse } from "@/app/api/user/mail-sync-settings/route";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Item,
  ItemContent,
  ItemTitle,
  ItemDescription,
  ItemActions,
  ItemSeparator,
} from "@/components/ui/item";
import { LoadingContent } from "@/components/LoadingContent";
import { toastError, toastSuccess } from "@/components/Toast";
import { EMAIL_ACCOUNT_HEADER } from "@/utils/config";
import { closeActiveMailEngine } from "@/utils/mail-engine/active-client";
import { wipeLocalMailbox } from "@/utils/mail-engine/wipe-local-mailbox";
import { clearLocalReplyDrafts } from "@/utils/mail-engine/reply-drafts";
import { clearPersistedSwrCache } from "@/utils/swr-persistence";
import { clearOfflineMailCache } from "@/utils/offline/clear-mail-cache";

const MIN_WINDOW_DAYS = 0;
const MAX_WINDOW_DAYS = 3650;
const MIN_PAGE_SIZE = 5;
const MAX_PAGE_SIZE = 50;
const MIN_INITIAL_MESSAGES = 0;
const MAX_INITIAL_MESSAGES = 10000;

function InfoTooltip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center text-muted-foreground hover:text-foreground focus:outline-none"
          aria-label="More information"
        >
          <InfoIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-left leading-relaxed">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

async function fetchMailSyncSettings([url, emailAccountId]: [
  string,
  string,
]): Promise<GetMailSyncSettingsResponse> {
  const response = await fetch(url, {
    headers: { [EMAIL_ACCOUNT_HEADER]: emailAccountId },
  });
  if (!response.ok) {
    throw new Error("Failed to load mail sync settings");
  }
  return response.json();
}

export function MailSyncSettingsSection({
  emailAccountId,
}: {
  emailAccountId: string;
}) {
  const { data, isLoading, error, mutate } =
    useSWR<GetMailSyncSettingsResponse>(
      emailAccountId ? ["/api/user/mail-sync-settings", emailAccountId] : null,
      fetchMailSyncSettings,
    );

  const [windowDaysInput, setWindowDaysInput] = useState<string>("");
  const [includeInbox, setIncludeInbox] = useState<boolean>(true);
  const [maxPageSizeInput, setMaxPageSizeInput] = useState<string>("");
  const [maxInitialMessagesInput, setMaxInitialMessagesInput] =
    useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [isResyncing, setIsResyncing] = useState(false);

  useEffect(() => {
    if (!data?.settings) return;
    setWindowDaysInput(String(data.settings.syncWindowDays));
    setIncludeInbox(data.settings.includeInbox);
    setMaxPageSizeInput(String(data.settings.maxPageSize));
    setMaxInitialMessagesInput(String(data.settings.maxInitialMessages));
  }, [data?.settings]);

  const parsedWindowDays = Number.parseInt(windowDaysInput, 10);
  const parsedMaxPageSize = Number.parseInt(maxPageSizeInput, 10);
  const parsedMaxInitialMessages = Number.parseInt(maxInitialMessagesInput, 10);

  const windowDaysValid =
    windowDaysInput.trim() !== "" &&
    Number.isInteger(parsedWindowDays) &&
    parsedWindowDays >= MIN_WINDOW_DAYS &&
    parsedWindowDays <= MAX_WINDOW_DAYS;

  const maxPageSizeValid =
    maxPageSizeInput.trim() !== "" &&
    Number.isInteger(parsedMaxPageSize) &&
    parsedMaxPageSize >= MIN_PAGE_SIZE &&
    parsedMaxPageSize <= MAX_PAGE_SIZE;

  const maxInitialMessagesValid =
    maxInitialMessagesInput.trim() !== "" &&
    Number.isInteger(parsedMaxInitialMessages) &&
    parsedMaxInitialMessages >= MIN_INITIAL_MESSAGES &&
    parsedMaxInitialMessages <= MAX_INITIAL_MESSAGES;

  const allValid =
    windowDaysValid && maxPageSizeValid && maxInitialMessagesValid;

  const isDirty = Boolean(
    data?.settings &&
      (parsedWindowDays !== data.settings.syncWindowDays ||
        includeInbox !== data.settings.includeInbox ||
        parsedMaxPageSize !== data.settings.maxPageSize ||
        parsedMaxInitialMessages !== data.settings.maxInitialMessages),
  );

  const persistSettings = async () => {
    if (!allValid) {
      toastError({
        description: `Enter ${MIN_WINDOW_DAYS}-${MAX_WINDOW_DAYS} days, ${MIN_INITIAL_MESSAGES}-${MAX_INITIAL_MESSAGES} max initial emails, and ${MIN_PAGE_SIZE}-${MAX_PAGE_SIZE} emails per batch.`,
      });
      return false;
    }

    const response = await fetch("/api/user/mail-sync-settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [EMAIL_ACCOUNT_HEADER]: emailAccountId,
      },
      body: JSON.stringify({
        syncWindowDays: parsedWindowDays,
        includeInbox,
        maxPageSize: parsedMaxPageSize,
        maxInitialMessages: parsedMaxInitialMessages,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to save mail sync settings");
    }

    const updated = (await response.json()) as GetMailSyncSettingsResponse;
    await mutate(updated, false);
    return true;
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const ok = await persistSettings();
      if (ok) {
        toastSuccess({
          description:
            "Mail sync settings saved. Use Re-sync this browser to apply a new history window or message cap immediately.",
        });
      }
    } catch {
      toastError({ description: "Failed to save mail sync settings." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAndResync = async () => {
    setIsResyncing(true);
    try {
      if (isDirty) {
        const ok = await persistSettings();
        if (!ok) {
          setIsResyncing(false);
          return;
        }
      }
      await closeActiveMailEngine();
      clearPersistedSwrCache();
      clearLocalReplyDrafts();
      await clearOfflineMailCache();
      await wipeLocalMailbox();
      toastSuccess({
        description: "Local browser mail cache cleared. Starting fresh sync...",
      });
      window.location.assign(`/${emailAccountId}/mail`);
    } catch {
      toastError({
        description:
          "Could not clear local browser cache. Close any other open Inbox Zero tabs and try again.",
      });
      setIsResyncing(false);
    }
  };

  return (
    <LoadingContent
      loading={isLoading}
      error={error}
      loadingComponent={
        <>
          <ItemSeparator />
          <Item size="sm">
            <ItemContent>
              <ItemTitle>Mail sync</ItemTitle>
              <ItemDescription>
                Loading mail sync window and batch size settings...
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Skeleton className="h-8 w-24 rounded-md" />
            </ItemActions>
          </Item>
        </>
      }
    >
      {data && (
        <>
          <ItemSeparator />
          <Item size="sm">
            <ItemContent>
              <ItemTitle className="flex items-center gap-1.5">
                <span>Mail sync history window</span>
                <InfoTooltip text="Limits how many days of past email the /mail app downloads during initial sync. Limiting history lets initial sync finish quickly so real-time updates (new emails, archives, and AI label changes) take over immediately. Recommended: 30-90 days (0 = entire Gmail archive). Live search still queries all of Gmail." />
              </ItemTitle>
              <ItemDescription>
                Days of history downloaded into this browser&apos;s local mail
                cache (0 = all history). Live search still queries all of Gmail.
              </ItemDescription>
            </ItemContent>
            <ItemActions className="flex items-center gap-2">
              <Input
                aria-label="Sync history window in days"
                className="h-8 w-20 text-right"
                max={MAX_WINDOW_DAYS}
                min={MIN_WINDOW_DAYS}
                onChange={(e) => setWindowDaysInput(e.target.value)}
                step={1}
                type="number"
                value={windowDaysInput}
              />
              <span className="text-sm text-muted-foreground">days</span>
            </ItemActions>
          </Item>

          <ItemSeparator />
          <Item size="sm">
            <ItemContent>
              <ItemTitle className="flex items-center gap-1.5">
                <span>Max initial emails</span>
                <InfoTooltip text="Caps the total number of emails downloaded during a browser's one-time initial sync so phones finish cleanly in ~1 minute before sleeping and switch to instant real-time /changes sync. Recommended: 300-500 (0 = no cap). All new emails going forward accumulate automatically, and live search still queries all of Gmail." />
              </ItemTitle>
              <ItemDescription>
                Maximum emails fetched during initial sync (default 300; 0 =
                unlimited). Keeps phone sync under ~1 minute.
              </ItemDescription>
            </ItemContent>
            <ItemActions className="flex items-center gap-2">
              <Input
                aria-label="Max initial emails"
                className="h-8 w-24 text-right"
                max={MAX_INITIAL_MESSAGES}
                min={MIN_INITIAL_MESSAGES}
                onChange={(e) => setMaxInitialMessagesInput(e.target.value)}
                step={50}
                type="number"
                value={maxInitialMessagesInput}
              />
              <span className="text-sm text-muted-foreground">emails</span>
            </ItemActions>
          </Item>

          <ItemSeparator />
          <Item size="sm">
            <ItemContent>
              <ItemTitle className="flex items-center gap-1.5">
                <span>Always include active Inbox emails</span>
                <InfoTooltip text="Uses 'in:inbox OR newer_than:Nd' when syncing Gmail so older emails still sitting unarchived in your Inbox always appear in /mail, while skipping tens of thousands of older archived messages. Recommended: ON." />
              </ItemTitle>
              <ItemDescription>
                Keep all unarchived Inbox threads synced regardless of age.
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Switch
                aria-label="Always include active Inbox emails"
                checked={includeInbox}
                disabled={isSaving || isResyncing || parsedWindowDays === 0}
                onCheckedChange={setIncludeInbox}
              />
            </ItemActions>
          </Item>

          <ItemSeparator />
          <Item size="sm">
            <ItemContent>
              <ItemTitle className="flex items-center gap-1.5">
                <span>Max sync batch size</span>
                <InfoTooltip text="Maximum messages fetched per initial sync page (server-paced across devices). Post-May 2026 Google Cloud projects are capped at 6,000 Gmail API quota units/minute per user. Recommended: 10-15 to avoid 403 rate-limit retries; 25-30 only on older 15,000-unit projects." />
              </ItemTitle>
              <ItemDescription>
                Emails fetched per initial sync page (5-50; default 15 for
                Gmail&apos;s 6,000 units/min cap).
              </ItemDescription>
            </ItemContent>
            <ItemActions className="flex items-center gap-2">
              <Input
                aria-label="Max sync batch size"
                className="h-8 w-20 text-right"
                max={MAX_PAGE_SIZE}
                min={MIN_PAGE_SIZE}
                onChange={(e) => setMaxPageSizeInput(e.target.value)}
                step={1}
                type="number"
                value={maxPageSizeInput}
              />
              <span className="text-sm text-muted-foreground">emails</span>
            </ItemActions>
          </Item>

          <ItemSeparator />
          <Item size="sm">
            <ItemContent>
              <ItemTitle className="flex items-center gap-1.5">
                <span>Apply &amp; re-sync browser mail cache</span>
                <InfoTooltip text="Changing the history window or max initial emails only takes effect on a fresh initial sync. 'Save & Re-sync this browser' clears only this browser's local OPFS mail database (without logging you out) and immediately re-syncs cleanly." />
              </ItemTitle>
              <ItemDescription>
                Save settings or wipe this browser&apos;s local mail cache to
                re-sync cleanly without signing out.
              </ItemDescription>
            </ItemContent>
            <ItemActions className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!isDirty || !allValid || isSaving || isResyncing}
                loading={isSaving}
                onClick={handleSave}
              >
                Save
              </Button>
              <Button
                size="sm"
                variant="default"
                disabled={!allValid || isSaving || isResyncing}
                loading={isResyncing}
                onClick={handleSaveAndResync}
              >
                <RefreshCwIcon className="mr-1.5 size-3.5" />
                {isDirty ? "Save & Re-sync this browser" : "Re-sync this browser"}
              </Button>
            </ItemActions>
          </Item>
        </>
      )}
    </LoadingContent>
  );
}
