"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import { toastError, toastSuccess } from "@/components/Toast";
import { cn } from "@/utils";

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to legacy execCommand copy for restricted webviews.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error("Copy failed");
  }
}

/**
 * Gmail Android-inspired summary card displayed above the message body when an
 * email contains a one-time verification code or passcode.
 */
export function OtpCodeCard({ code }: { code: string }) {
  const { t } = useLingui();
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setCopied(false);
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, [code]);

  useEffect(
    () => () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    },
    [],
  );

  const handleCopy = useCallback(async () => {
    try {
      await copyTextToClipboard(code);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.(10);
      }
      setCopied(true);
      toastSuccess({ description: t`Code copied` });
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => {
        setCopied(false);
        resetTimerRef.current = null;
      }, 2000);
    } catch {
      toastError({ description: t`Failed to copy code` });
    }
  }, [code, t]);

  const characters = Array.from(code);
  const isCompact = characters.length >= 7;

  return (
    <section
      aria-label={t`Verification code`}
      className="mb-3 rounded-2xl border border-border/80 bg-card px-4 py-3.5 shadow-xs sm:px-5 sm:py-4 dark:border-white/[0.06] dark:bg-[#242629] dark:shadow-none"
      data-testid="otp-code-card"
    >
      <p className="font-medium text-[13px] text-muted-foreground leading-4">
        <Trans>Code Requested</Trans>
      </p>

      <div
        aria-label={t`Verification code: ${code}`}
        className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2"
      >
        <span className="sr-only">{code}</span>
        {characters.map((char, index) => (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex select-none items-center justify-center rounded-lg border border-border/70 bg-muted/80 font-medium text-foreground tabular-nums leading-none dark:border-white/[0.06] dark:bg-[#121314] dark:text-[#f1f2f3]",
              isCompact
                ? "h-10 min-w-[1.9rem] px-1.5 text-xl sm:h-11 sm:min-w-[2.15rem] sm:text-2xl"
                : "h-11 min-w-[2.15rem] px-2 text-2xl sm:h-12 sm:min-w-[2.35rem] sm:text-[26px]",
            )}
            key={`${index}-${char}`}
          >
            {char}
          </span>
        ))}
      </div>

      <div className="mt-3.5">
        <button
          aria-label={copied ? t`Code copied` : t`Copy code ${code}`}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#e3e5e2] px-5 font-medium text-[#151715] text-sm transition-colors hover:bg-[#d6d9d5] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-[#9fa39d] dark:text-[#151715] dark:hover:bg-[#aeb3ac]"
          onClick={handleCopy}
          type="button"
        >
          {copied ? (
            <>
              <CheckIcon aria-hidden className="size-4 shrink-0" />
              <span>
                <Trans>Copied</Trans>
              </span>
            </>
          ) : (
            <span>
              <Trans>Copy code</Trans>
            </span>
          )}
        </button>
      </div>
    </section>
  );
}
