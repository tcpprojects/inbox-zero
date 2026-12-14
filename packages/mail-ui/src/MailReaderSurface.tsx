import type { ReactElement, ReactNode, Ref } from "react";

export type MailReaderToolbarButton = {
  action:
    | "back"
    | "expand_all"
    | "collapse_all"
    | "archive"
    | "move_to_inbox"
    | "delete"
    | "mark_read"
    | "mark_unread";
  ariaLabel: string;
  title?: string;
  icon?: ReactNode;
  label?: ReactNode;
  onClick: () => void;
};

export type MailReaderToolbarProps = {
  subject: string;
  isStarred: boolean;
  isUnread: boolean;
  labelChips?: ReactNode[];
  onBackToInbox: () => void;
  onArchive: () => void;
  /** Replaces Archive when the thread is already out of the inbox. */
  onMoveToInbox?: () => void;
  onDelete?: () => void;
  onToggleStar?: () => void;
  starControl?: ReactNode;
  onMarkRead: () => void;
  onMarkUnread: () => void;
  menu?: ReactNode;
  messageExpansion?: {
    allExpanded: boolean;
    canExpand: boolean;
    onToggleAll: () => void;
  };
  icons?: Partial<Record<MailReaderToolbarButton["action"], ReactNode>>;
  renderButton?: (button: MailReaderToolbarButton) => ReactElement;
  renderActionTooltip?: (
    button: MailReaderToolbarButton,
    children: ReactElement,
  ) => ReactNode;
  strings?: Partial<typeof DEFAULT_TOOLBAR_STRINGS>;
};

const DEFAULT_TOOLBAR_STRINGS = {
  starredConversation: "Starred conversation",
  threadActions: "Thread actions",
};

export function MailReaderToolbar({
  subject,
  isStarred,
  isUnread,
  labelChips = [],
  onBackToInbox,
  onArchive,
  onMoveToInbox,
  onDelete,
  starControl,
  onMarkRead,
  onMarkUnread,
  menu,
  messageExpansion,
  icons,
  renderButton = defaultToolbarButton,
  renderActionTooltip = (_button, children) => children,
  strings,
}: MailReaderToolbarProps) {
  const text = { ...DEFAULT_TOOLBAR_STRINGS, ...strings };
  const expansionAction = messageExpansion?.allExpanded
    ? "collapse_all"
    : "expand_all";
  const expansionLabel = messageExpansion?.allExpanded
    ? "Collapse all messages"
    : "Expand all messages";
  const readAction = isUnread ? "mark_read" : "mark_unread";
  const readLabel = isUnread ? "Mark as read" : "Mark as unread";

  const actionButton = (button: MailReaderToolbarButton) =>
    renderActionTooltip(button, renderButton(button));

  return (
    <>
      <div className="sticky top-0 z-20 -mx-2 -mt-4 flex items-center gap-2 bg-muted/95 px-2 py-2.5 backdrop-blur-sm sm:-mx-6 sm:-mt-5 sm:px-6 sm:py-3 dark:bg-background/95">
        <div className="flex items-center gap-1">
          {renderButton({
            action: "back",
            ariaLabel: "Back to inbox",
            title: "Back to inbox",
            icon: icons?.back,
            onClick: onBackToInbox,
          })}
        </div>

        <div
          aria-label={text.threadActions}
          className="ml-auto flex items-center gap-1.5 sm:gap-2"
          role="group"
        >
          {messageExpansion?.canExpand
            ? renderButton({
                action: expansionAction,
                ariaLabel: expansionLabel,
                title: expansionLabel,
                icon: icons?.[expansionAction],
                onClick: messageExpansion.onToggleAll,
              })
            : null}
          {actionButton(
            onMoveToInbox
              ? {
                  action: "move_to_inbox",
                  ariaLabel: "Move to inbox",
                  icon: icons?.move_to_inbox,
                  onClick: onMoveToInbox,
                }
              : {
                  action: "archive",
                  ariaLabel: "Archive",
                  icon: icons?.archive,
                  onClick: onArchive,
                },
          )}
          {onDelete
            ? actionButton({
                action: "delete",
                ariaLabel: "Delete",
                icon: icons?.delete,
                onClick: onDelete,
              })
            : null}
          {actionButton({
            action: readAction,
            ariaLabel: readLabel,
            icon: icons?.[readAction],
            onClick: isUnread ? onMarkRead : onMarkUnread,
          })}
          {menu}
        </div>
      </div>

      <div className="flex items-start gap-3 px-2 pt-2 pb-3 sm:px-1 sm:pt-3 sm:pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            {isStarred && !starControl && (
              <span
                aria-label={text.starredConversation}
                className="size-1.5 shrink-0 rounded-full bg-yellow-400"
                role="img"
                title={text.starredConversation}
              />
            )}
            <h1 className="font-title font-normal text-foreground text-xl leading-snug tracking-tight sm:text-[22px]">
              {subject}
            </h1>
            {labelChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {labelChips}
              </div>
            )}
          </div>
        </div>
        {starControl ? <div className="mt-0.5 shrink-0">{starControl}</div> : null}
      </div>
    </>
  );
}

export type MailReaderSurfaceProps = {
  layout: "list" | "split";
  detailSelectionSettled: boolean;
  children: ReactNode;
  containerRef?: Ref<HTMLDivElement>;
  sidePanel?: ReactNode;
  footer?: ReactNode;
  localAvailability?: {
    hasMore: boolean;
    loadingMore: boolean;
    loadMore: () => unknown;
  };
  renderLoadMoreButton?: (input: {
    disabled: boolean;
    loading: boolean;
    onClick: () => void;
  }) => ReactNode;
};

export function MailReaderSurface({
  layout,
  detailSelectionSettled,
  children,
  containerRef,
  sidePanel,
  footer,
  localAvailability,
  renderLoadMoreButton = ({ disabled, loading, onClick }) => (
    <button disabled={disabled} onClick={onClick} type="button">
      {loading ? "Loading messages…" : "Load older messages"}
    </button>
  ),
}: MailReaderSurfaceProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1" ref={containerRef}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/50 dark:bg-background">
        <div
          className="min-h-0 min-w-0 flex-1 overflow-y-auto"
          data-detail-selection-settled={detailSelectionSettled}
          data-mail-reader=""
          data-testid="thread-reader"
        >
          <div className={readerMeasure({ layout })}>
            {localAvailability?.hasMore
              ? renderLoadMoreButton({
                  disabled: localAvailability.loadingMore,
                  loading: localAvailability.loadingMore,
                  onClick: () => localAvailability.loadMore(),
                })
              : null}
            {children}
          </div>
        </div>
        {footer}
      </div>
      {sidePanel}
    </div>
  );
}

export type MailMessageStackMessage = {
  id: string;
  subject: string;
  from: string;
  receivedAtMs: number;
  body: ReactNode;
};

export function MailMessageStack({
  messages,
  empty = "No messages in this conversation.",
}: {
  messages: MailMessageStackMessage[];
  empty?: ReactNode;
}) {
  if (messages.length === 0) {
    return <div className="text-muted-foreground text-sm">{empty}</div>;
  }
  return (
    <article className="flex flex-col gap-3">
      {messages.map((message) => (
        <section
          className="rounded-lg border border-border p-4"
          key={message.id}
        >
          <h2 className="font-medium text-foreground text-lg">
            {message.subject || "(no subject)"}
          </h2>
          <p className="text-muted-foreground text-sm">{message.from}</p>
          <p className="text-muted-foreground text-xs">
            {new Date(message.receivedAtMs).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
          <div className="mt-3 whitespace-pre-wrap text-foreground text-sm">
            {message.body}
          </div>
        </section>
      ))}
    </article>
  );
}

function defaultToolbarButton(button: MailReaderToolbarButton) {
  return (
    <button
      aria-label={button.ariaLabel}
      onClick={button.onClick}
      title={button.title}
      type="button"
    >
      {button.icon ?? button.label ?? button.ariaLabel}
    </button>
  );
}

function readerMeasure({ layout }: { layout: "list" | "split" }) {
  if (layout === "split") return "px-2 pt-4 pb-5 sm:px-6 sm:pt-5";
  return "mx-auto w-full max-w-[48rem] px-2 pt-4 pb-5 sm:px-6 sm:pt-5";
}
