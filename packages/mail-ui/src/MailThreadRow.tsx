import type { MouseEventHandler, ReactNode, Ref } from "react";
import { cx } from "./utils";

export type MailThreadRowSelectionInput = {
  ariaLabel: string;
  checked: boolean;
  visible: boolean;
  onClick: MouseEventHandler;
};

export type MailThreadRowProps = {
  index: number;
  layout: "list" | "split";
  participantSummary: string;
  subject: ReactNode;
  snippet: ReactNode;
  date: ReactNode;
  labels?: ReactNode[];
  accountAvatar?: ReactNode;
  senderAvatar?: ReactNode;
  starControl?: ReactNode;
  actions?: ReactNode;
  isUnread: boolean;
  isStarred: boolean;
  isDraft: boolean;
  messageCount: number;
  /** Replaces the message count, for a row that stands for several conversations. */
  countBadge?: ReactNode;
  isFocused: boolean;
  isSelected: boolean;
  hasAnySelection: boolean;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  compact?: boolean;
  expandedPreview?: boolean;
  selectionEnabled?: boolean;
  onOpen: (index: number) => void;
  onToggleSelect: (index: number) => void;
  onSelectRangeTo: (index: number) => void;
  rowRef?: Ref<HTMLDivElement>;
  renderSelectionControl?: (input: MailThreadRowSelectionInput) => ReactNode;
  strings?: Partial<{
    draft: string;
    starredConversation: string;
    selectConversation: (participantSummary: string) => string;
  }>;
};

export function MailThreadRow({
  index,
  layout,
  participantSummary,
  subject,
  snippet,
  date,
  labels = [],
  accountAvatar,
  senderAvatar,
  starControl,
  actions,
  isUnread,
  isStarred,
  isDraft,
  messageCount,
  countBadge,
  isFocused,
  isSelected,
  hasAnySelection,
  isFirstInGroup = false,
  isLastInGroup = false,
  compact = false,
  expandedPreview = false,
  selectionEnabled = true,
  onOpen,
  onToggleSelect,
  onSelectRangeTo,
  rowRef,
  renderSelectionControl,
  strings,
}: MailThreadRowProps) {
  const isWide = layout === "list" && !compact;
  const showSelection = isSelected || hasAnySelection;
  const selectionControl =
    selectionEnabled && renderSelectionControl
      ? renderSelectionControl({
          ariaLabel:
            strings?.selectConversation?.(participantSummary) ??
            `Select conversation with ${participantSummary}`,
          checked: isSelected,
          visible: showSelection,
          onClick: (event) => {
            event.stopPropagation();
            if (event.shiftKey) onSelectRangeTo(index);
            else onToggleSelect(index);
          },
        })
      : null;
  const draftMarker = isDraft ? (
    <span className="shrink-0 text-primary text-sm">
      {strings?.draft ?? "Draft"}
    </span>
  ) : null;
  const messageCountMarker =
    countBadge ??
    (messageCount > 1 ? (
      <span className="shrink-0 font-normal text-muted-foreground text-xs">
        {messageCount}
      </span>
    ) : null);
  const participantLine = (
    <>
      <span
        className={cx(
          "min-w-0 truncate",
          isWide ? "text-sm" : "text-[15px] leading-snug",
          isUnread
            ? "font-semibold text-foreground"
            : "font-normal text-foreground/90",
        )}
      >
        {participantSummary}
      </span>
      {draftMarker}
      {messageCountMarker}
    </>
  );
  const headline = (
    <>
      {accountAvatar}
      {labels}
      <span
        className={cx(
          "truncate whitespace-nowrap text-sm",
          expandedPreview ? "min-w-0" : "max-w-[46%] shrink-0",
          isUnread
            ? "font-semibold text-foreground"
            : "font-normal text-foreground",
        )}
        data-mail-thread-subject
      >
        {subject}
      </span>
    </>
  );
  const cardRadius = segmentedCardRadius({ isFirstInGroup, isLastInGroup });

  return (
    <div
      aria-selected={isSelected}
      className={cx(
        "group relative flex cursor-pointer outline-none transition-colors",
        cardRadius,
        isWide
          ? cx(
              "gap-2.5 py-2.5 pr-4 pl-3",
              expandedPreview ? "items-start" : "items-center",
            )
          : "items-start gap-3 px-3.5 py-3",
        rowBackground({ isSelected, isFocused }),
        isFocused &&
          isWide &&
          "before:absolute before:inset-y-2 before:left-1 before:w-0.5 before:rounded-full before:bg-primary before:content-['']",
      )}
      onClick={(event) => {
        if (!selectionEnabled) onOpen(index);
        else if (event.shiftKey) onSelectRangeTo(index);
        // Once anything is selected, a stray click on the row body should
        // extend the selection rather than open a thread and discard it.
        else if (event.metaKey || event.ctrlKey || hasAnySelection)
          onToggleSelect(index);
        else onOpen(index);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        onOpen(index);
      }}
      ref={rowRef}
      role="option"
      tabIndex={isFocused ? 0 : -1}
    >
      {isStarred && (
        <span className="sr-only">
          {strings?.starredConversation ?? "Starred conversation"}
        </span>
      )}

      {isWide ? (
        <>
          <span
            className={cx(
              "flex h-3.5 shrink-0 items-center gap-1.5",
              expandedPreview && "mt-0.5",
            )}
          >
            {selectionControl}
            <span
              aria-hidden
              className="pointer-events-none flex h-1.5 w-2.5 shrink-0 items-center justify-center"
            >
              {isStarred && !starControl && (
                <span className="relative z-10 size-1.5 shrink-0 rounded-full bg-yellow-400" />
              )}
              {isUnread && (
                <span
                  className={cx(
                    "size-1.5 shrink-0 rounded-full bg-primary",
                    isStarred && !starControl && "-ml-0.5",
                  )}
                />
              )}
            </span>
          </span>
          <div className="flex w-64 shrink-0 items-baseline gap-1 overflow-hidden whitespace-nowrap">
            {participantLine}
          </div>
          {expandedPreview ? (
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {headline}
              </div>
              <span className="line-clamp-2 text-muted-foreground text-sm">
                {snippet}
              </span>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {headline}
              <span className="min-w-0 flex-1 truncate text-muted-foreground text-sm">
                {snippet}
              </span>
            </div>
          )}
          <div className="flex shrink-0 items-center gap-2">
            <div className="min-w-16 shrink-0 text-right">{date}</div>
            {starControl}
          </div>
        </>
      ) : (
        <>
          {senderAvatar ? (
            <div className="mt-0.5 shrink-0">{senderAvatar}</div>
          ) : (
            <span className="mt-0.5 flex h-3.5 shrink-0 items-center gap-1.5">
              {selectionControl}
              <span
                aria-hidden
                className="pointer-events-none flex h-1.5 w-2.5 shrink-0 items-center justify-center"
              >
                {isStarred && !starControl && (
                  <span className="relative z-10 size-1.5 shrink-0 rounded-full bg-yellow-400" />
                )}
                {isUnread && (
                  <span
                    className={cx(
                      "size-1.5 shrink-0 rounded-full bg-primary",
                      isStarred && !starControl && "-ml-0.5",
                    )}
                  />
                )}
              </span>
            </span>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-baseline gap-1.5">
              <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
                {participantLine}
              </div>
              <div className="ml-auto shrink-0">{date}</div>
            </div>
            <div
              className={cx(
                "truncate text-[13.5px] leading-snug",
                isUnread
                  ? "font-semibold text-foreground"
                  : "font-normal text-foreground/85",
              )}
              data-mail-thread-subject
            >
              {subject}
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <div
                className={cx(
                  "min-w-0 flex-1 text-[13px] text-muted-foreground leading-snug",
                  expandedPreview ? "line-clamp-2" : "truncate",
                )}
              >
                {snippet}
              </div>
              {labels.length > 0 && (
                <div className="flex max-w-[42%] shrink-0 items-center gap-1 overflow-hidden">
                  {labels[0]}
                </div>
              )}
              {starControl && <div className="shrink-0">{starControl}</div>}
            </div>
            {(accountAvatar || labels.length > 1) && (
              <div className="flex flex-wrap items-center gap-1 pt-1">
                {accountAvatar}
                {labels.slice(1)}
              </div>
            )}
          </div>
        </>
      )}
      {actions ? <div className="ml-auto shrink-0">{actions}</div> : null}
    </div>
  );
}

function segmentedCardRadius({
  isFirstInGroup,
  isLastInGroup,
}: {
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
}) {
  if (isFirstInGroup && isLastInGroup) return "rounded-2xl";
  if (isFirstInGroup) return "rounded-t-2xl rounded-b-[4px]";
  if (isLastInGroup) return "rounded-t-[4px] rounded-b-2xl";
  return "rounded-[4px]";
}

function rowBackground({
  isSelected,
  isFocused,
}: {
  isSelected: boolean;
  isFocused: boolean;
}) {
  if (isSelected) return "bg-primary/15 dark:bg-primary/20";
  if (isFocused) return "bg-card ring-1 ring-inset ring-primary/35 dark:bg-[#18191D]";
  return "bg-card hover:bg-muted/70 dark:hover:bg-[#191A1D]";
}
