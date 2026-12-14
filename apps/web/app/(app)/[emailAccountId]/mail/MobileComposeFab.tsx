"use client";

import { PenLineIcon } from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useComposeModal } from "@/providers/ComposeModalProvider";

/**
 * Gmail-style floating Compose button for mobile/tablet widths where the left
 * sidebar (which normally holds the Compose button) is hidden in a drawer.
 */
export function MobileComposeFab() {
  const { t } = useLingui();
  const { onOpen } = useComposeModal();

  return (
    <button
      aria-label={t`Compose`}
      className="fixed right-4 bottom-4 z-30 mb-[env(safe-area-inset-bottom)] inline-flex items-center gap-2.5 rounded-2xl bg-card px-4 py-3.5 font-medium text-foreground text-sm shadow-lg ring-1 ring-border transition-transform active:scale-95 lg:hidden dark:bg-[#2E3135] dark:text-[#E6E7E9] dark:ring-white/10"
      onClick={() => onOpen()}
      type="button"
    >
      <PenLineIcon className="size-4 shrink-0" />
      <span>
        <Trans>Compose</Trans>
      </span>
    </button>
  );
}
