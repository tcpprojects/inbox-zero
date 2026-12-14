"use client";

import { ForwardIcon, ReplyIcon } from "lucide-react";
import { Trans } from "@lingui/react/macro";

/**
 * Gmail Android-inspired sticky bottom Reply / Forward pill bar for the thread
 * reader. Renders outside the reader's scroll container so it stays anchored
 * above the Android gesture bar without overlapping message content.
 */
export function StickyReplyFooter({
  onReply,
  onForward,
}: {
  onReply: () => void;
  onForward: () => void;
}) {
  const pillClassName =
    "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#e3e5e2] px-5 font-medium text-[#151715] text-sm transition-colors hover:bg-[#d6d9d5] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:max-w-[14rem] dark:bg-[#9fa39d] dark:text-[#151715] dark:hover:bg-[#aeb3ac]";

  return (
    <div className="shrink-0 bg-muted/80 px-3 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm dark:bg-background">
      <div className="mx-auto flex w-full max-w-[48rem] items-center justify-center gap-2.5 sm:justify-start">
        <button className={pillClassName} onClick={onReply} type="button">
          <ReplyIcon className="size-4 shrink-0" />
          <span>
            <Trans>Reply</Trans>
          </span>
        </button>
        <button className={pillClassName} onClick={onForward} type="button">
          <ForwardIcon className="size-4 shrink-0" />
          <span>
            <Trans>Forward</Trans>
          </span>
        </button>
      </div>
    </div>
  );
}
