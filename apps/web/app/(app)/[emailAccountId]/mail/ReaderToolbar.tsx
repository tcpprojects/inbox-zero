"use client";

import type { ReactElement, ReactNode } from "react";
import type { I18n, MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowLeftIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  MailIcon,
  MailOpenIcon,
  SparklesIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";
import {
  MailReaderToolbar,
  type MailReaderToolbarButton,
} from "@inboxzero/mail-ui/MailReaderSurface";
import { MailLabelChip } from "@/app/(app)/[emailAccountId]/mail/MailLabelChip";
import type { EmailMessageCellLabel } from "@/components/EmailMessageCellLabels";
import { Tooltip } from "@/components/Tooltip";
import { useSidebar } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils";

type ReaderToolbarProps = {
  subject: string;
  isStarred: boolean;
  isUnread: boolean;
  isInInbox?: boolean;
  labels: EmailMessageCellLabel[];
  /**
   * Chips navigate to a label's view and nothing else: a label carries no
   * reason, because several rules — or none at all — can put one on a thread.
   * The "why" is rule-scoped and lives in `menu`.
   */
  labelHref: (labelId: string) => string;
  onRemoveLabel?: (labelId: string) => void;
  onBackToInbox: () => void;
  onArchive: () => void;
  /** Set when the thread is already archived; swaps out the Archive button. */
  onMoveToInbox?: () => void;
  onDelete?: () => void;
  onToggleStar?: () => void;
  onMarkRead: () => void;
  onMarkUnread: () => void;
  showChat?: boolean;
  /** The ⋯ dropdown, i.e. `ThreadActionsMenu`, composed by the shell. */
  menu?: ReactNode;
  messageExpansion?: {
    allExpanded: boolean;
    canExpand: boolean;
    onToggleAll: () => void;
  };
};

/**
 * The reader's header: what the thread is, and what you can do to it.
 * Archive and read state stay visible; everything else lives in `menu`.
 */
export function ReaderToolbar({
  subject,
  isStarred,
  isUnread,
  isInInbox = false,
  labels,
  labelHref,
  onRemoveLabel,
  onBackToInbox,
  onArchive,
  onMoveToInbox,
  onDelete,
  onToggleStar,
  onMarkRead,
  onMarkUnread,
  menu,
  showChat = true,
  messageExpansion,
}: ReaderToolbarProps) {
  const { t, i18n } = useLingui();
  const { toggleSidebar } = useSidebar();
  return (
    <MailReaderToolbar
      icons={{
        archive: <ArchiveIcon className="size-[18px] sm:size-4" />,
        back: <ArrowLeftIcon className="size-5 sm:size-4" />,
        collapse_all: <ChevronsDownUpIcon className="size-[18px] sm:size-4" />,
        delete: <Trash2Icon className="size-[18px] sm:size-4" />,
        expand_all: <ChevronsUpDownIcon className="size-[18px] sm:size-4" />,
        mark_read: <MailOpenIcon className="size-[18px] sm:size-4" />,
        move_to_inbox: <ArchiveRestoreIcon className="size-[18px] sm:size-4" />,
        mark_unread: <MailIcon className="size-[18px] sm:size-4" />,
      }}
      isStarred={isStarred}
      isUnread={isUnread}
      labelChips={[
        ...(isInInbox
          ? [
              <span
                className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground text-xs leading-4 dark:bg-[#323438] dark:text-[#d0d3d9]"
                key="system-inbox"
              >
                {t`Inbox`}
              </span>,
            ]
          : []),
        ...labels.map((label) => (
          <MailLabelChip
            color={label.color}
            href={labelHref(label.id)}
            key={label.id}
            name={label.name}
            onRemove={onRemoveLabel ? () => onRemoveLabel(label.id) : undefined}
          />
        )),
      ]}
      menu={
        <>
          {showChat && (
            <Button
              aria-label={t`Chat about this email`}
              className="size-9 rounded-full sm:size-7 sm:rounded-md"
              title={t`Chat about this email`}
              size="icon"
              variant="ghost"
              onClick={() => toggleSidebar(["chat-sidebar"])}
            >
              <SparklesIcon className="size-[18px] sm:size-4" />
            </Button>
          )}
          {menu}
        </>
      }
      messageExpansion={messageExpansion}
      onArchive={onArchive}
      onDelete={onDelete}
      onMoveToInbox={onMoveToInbox}
      onBackToInbox={onBackToInbox}
      onMarkRead={onMarkRead}
      onMarkUnread={onMarkUnread}
      starControl={
        onToggleStar ? (
          <button
            aria-label={isStarred ? t`Unstar` : t`Star`}
            aria-pressed={isStarred}
            className={cn(
              "flex size-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-8",
              isStarred
                ? "text-yellow-400 hover:bg-muted"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={onToggleStar}
            type="button"
          >
            <StarIcon
              className={cn("size-5 sm:size-4", isStarred && "fill-current")}
            />
          </button>
        ) : undefined
      }
      renderActionTooltip={(button, children) =>
        renderActionTooltip(button, children, i18n)
      }
      renderButton={(button) => renderButton(button, i18n)}
      strings={{
        starredConversation: t`Starred conversation`,
        threadActions: t`Thread actions`,
      }}
      subject={subject}
    />
  );
}

function renderButton(button: MailReaderToolbarButton, i18n: I18n) {
  // The shared toolbar names its buttons in English.
  const label = i18n._(TOOLBAR_BUTTON_LABELS[button.action]);
  return (
    <Button
      aria-label={label}
      className="size-9 rounded-full sm:size-7 sm:rounded-md"
      onClick={button.onClick}
      size="icon"
      title={button.title ? label : undefined}
      variant="ghost"
    >
      {button.icon}
    </Button>
  );
}

function renderActionTooltip(
  button: MailReaderToolbarButton,
  children: ReactElement,
  i18n: I18n,
) {
  if (button.action === "archive") {
    return <Tooltip shortcuts={["archive"]}>{children}</Tooltip>;
  }
  if (button.action === "delete") {
    return <Tooltip shortcuts={["delete"]}>{children}</Tooltip>;
  }
  if (button.action === "move_to_inbox") {
    return <Tooltip content={i18n._(msg`Move to inbox`)}>{children}</Tooltip>;
  }
  if (button.action === "mark_unread") {
    return <Tooltip shortcuts={["markUnread"]}>{children}</Tooltip>;
  }
  if (button.action === "mark_read") {
    return <Tooltip content={i18n._(msg`Mark as read`)}>{children}</Tooltip>;
  }
  return children;
}

const TOOLBAR_BUTTON_LABELS: Record<
  MailReaderToolbarButton["action"],
  MessageDescriptor
> = {
  back: msg`Back to inbox`,
  expand_all: msg`Expand all messages`,
  collapse_all: msg`Collapse all messages`,
  archive: msg`Archive`,
  move_to_inbox: msg`Move to inbox`,
  delete: msg`Delete`,
  mark_read: msg`Mark as read`,
  mark_unread: msg`Mark as unread`,
};
