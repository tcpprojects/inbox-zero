"use client";

import { useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import {
  SWIPE_ACTION_PILL_CLASSES,
  SwipeActionIcon,
} from "@/app/(app)/[emailAccountId]/mail/SwipeActionIcon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toastError, toastSuccess } from "@/components/Toast";
import { useMailSwipeSettings } from "@/hooks/useMailSwipeSettings";
import { cn } from "@/utils";
import {
  MAIL_SWIPE_ACTION_META,
  MAIL_SWIPE_ACTIONS,
  type MailSwipeAction,
} from "@/utils/mail-swipe/swipe-actions";

function ActionOptionContent({ action }: { action: MailSwipeAction }) {
  const meta = MAIL_SWIPE_ACTION_META[action];
  return (
    <span className="flex items-center gap-2">
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full",
          SWIPE_ACTION_PILL_CLASSES[action],
        )}
      >
        <SwipeActionIcon action={action} className="size-3" />
      </span>
      <span>{meta.label}</span>
    </span>
  );
}

export function MailSwipeSettingsSection() {
  const { settings, updateSettings } = useMailSwipeSettings();
  const [savingDirection, setSavingDirection] = useState<
    "left" | "right" | null
  >(null);

  const handleChange = async (
    direction: "left" | "right",
    action: MailSwipeAction,
  ) => {
    const next =
      direction === "right"
        ? { ...settings, rightAction: action }
        : { ...settings, leftAction: action };

    setSavingDirection(direction);
    try {
      await updateSettings(next);
      toastSuccess({
        description: `Swipe ${direction} set to ${MAIL_SWIPE_ACTION_META[action].label}.`,
      });
    } catch {
      toastError({ description: "Failed to save mail swipe settings." });
    } finally {
      setSavingDirection(null);
    }
  };

  return (
    <>
      <Item size="sm">
        <ItemContent>
          <ItemTitle className="flex items-center gap-1.5">
            <ArrowRightIcon
              aria-hidden
              className="size-4 text-muted-foreground"
            />
            <span>Mail swipe right</span>
          </ItemTitle>
          <ItemDescription>
            Action triggered when swiping an email to the right in the inbox
            list.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Select
            disabled={savingDirection === "right"}
            onValueChange={(value) =>
              void handleChange("right", value as MailSwipeAction)
            }
            value={settings.rightAction}
          >
            <SelectTrigger
              aria-label="Mail swipe right action"
              className="h-9 w-48"
            >
              <SelectValue>
                <ActionOptionContent action={settings.rightAction} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MAIL_SWIPE_ACTIONS.map((action) => (
                <SelectItem key={action} value={action}>
                  <ActionOptionContent action={action} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ItemActions>
      </Item>

      <ItemSeparator />

      <Item size="sm">
        <ItemContent>
          <ItemTitle className="flex items-center gap-1.5">
            <ArrowLeftIcon
              aria-hidden
              className="size-4 text-muted-foreground"
            />
            <span>Mail swipe left</span>
          </ItemTitle>
          <ItemDescription>
            Action triggered when swiping an email to the left in the inbox
            list.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Select
            disabled={savingDirection === "left"}
            onValueChange={(value) =>
              void handleChange("left", value as MailSwipeAction)
            }
            value={settings.leftAction}
          >
            <SelectTrigger
              aria-label="Mail swipe left action"
              className="h-9 w-48"
            >
              <SelectValue>
                <ActionOptionContent action={settings.leftAction} />
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MAIL_SWIPE_ACTIONS.map((action) => (
                <SelectItem key={action} value={action}>
                  <ActionOptionContent action={action} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ItemActions>
      </Item>
    </>
  );
}
