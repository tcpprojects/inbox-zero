"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  SWIPE_ACTION_PILL_CLASSES,
  SwipeActionIcon,
} from "@/app/(app)/[emailAccountId]/mail/SwipeActionIcon";
import { cn } from "@/utils";
import {
  MAIL_SWIPE_ACTION_META,
  type MailSwipeAction,
  type MailSwipeSettings,
} from "@/utils/mail-swipe/swipe-actions";

const EDGE_GUARD_PX = 20;
const LOCK_DISTANCE_PX = 10;
const PILL_GAP_PX = 8;
const MIN_THRESHOLD_PX = 76;
const MAX_THRESHOLD_PX = 108;
const THRESHOLD_RATIO = 0.28;
const FLICK_MIN_DISTANCE_PX = 56;
const FLICK_MIN_VELOCITY_PX_MS = 0.55;
const DISMISS_DURATION_MS = 190;
const SETTLE_DURATION_MS = 220;
const SWIPE_HAPTIC_MS = 15;

function triggerSwipeHaptic(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.vibrate !== "function"
  ) {
    return false;
  }
  try {
    return Boolean(navigator.vibrate(SWIPE_HAPTIC_MS));
  } catch {
    return false;
  }
}

type SwipePhase = "idle" | "dragging" | "settling" | "dismissing";

export function SwipeableThreadRow({
  children,
  settings,
  disabled = false,
  isArchived = false,
  isUnread = false,
  isStarred = false,
  onSwipeAction,
}: {
  children: ReactNode;
  settings: MailSwipeSettings;
  disabled?: boolean;
  isArchived?: boolean;
  isUnread?: boolean;
  isStarred?: boolean;
  onSwipeAction: (action: MailSwipeAction) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [phase, setPhase] = useState<SwipePhase>("idle");
  const [crossedThreshold, setCrossedThreshold] = useState(false);
  const [rowHeight, setRowHeight] = useState(76);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const onSwipeActionRef = useRef(onSwipeAction);
  onSwipeActionRef.current = onSwipeAction;

  const suppressClickUntilRef = useRef(0);
  const settleTimerRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<number | null>(null);
  const safetyResetTimerRef = useRef<number | null>(null);

  const dragRef = useRef<{
    active: boolean;
    axis: "pending" | "horizontal" | "vertical";
    startX: number;
    startY: number;
    startTime: number;
    currentDx: number;
    rowWidth: number;
    threshold: number;
    crossed: boolean;
    vibrated: boolean;
  }>({
    active: false,
    axis: "pending",
    startX: 0,
    startY: 0,
    startTime: 0,
    currentDx: 0,
    rowWidth: 360,
    threshold: 96,
    crossed: false,
    vibrated: false,
  });

  const bothDisabled =
    settings.leftAction === "none" && settings.rightAction === "none";

  useEffect(() => {
    const clearTimers = () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      if (safetyResetTimerRef.current !== null) {
        window.clearTimeout(safetyResetTimerRef.current);
        safetyResetTimerRef.current = null;
      }
    };
    return clearTimers;
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || bothDisabled) return;

    const resetToIdle = () => {
      setPhase("settling");
      setOffsetX(0);
      setCrossedThreshold(false);
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = window.setTimeout(() => {
        setPhase("idle");
        settleTimerRef.current = null;
      }, SETTLE_DURATION_MS);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (disabledRef.current) return;
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (!touch) return;

      // Respect Android/iOS system back-swipe gestures near screen edges.
      if (
        touch.clientX < EDGE_GUARD_PX ||
        touch.clientX > window.innerWidth - EDGE_GUARD_PX
      ) {
        return;
      }

      const { leftAction, rightAction } = settingsRef.current;
      if (leftAction === "none" && rightAction === "none") return;

      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      if (safetyResetTimerRef.current !== null) {
        window.clearTimeout(safetyResetTimerRef.current);
        safetyResetTimerRef.current = null;
      }

      const rect = el.getBoundingClientRect();
      const width = rect.width || window.innerWidth || 360;
      const height = rect.height || 76;
      const threshold = Math.min(
        MAX_THRESHOLD_PX,
        Math.max(MIN_THRESHOLD_PX, width * THRESHOLD_RATIO),
      );

      setRowHeight(height);
      dragRef.current = {
        active: true,
        axis: "pending",
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: Date.now(),
        currentDx: 0,
        rowWidth: width,
        threshold,
        crossed: false,
        vibrated: false,
      };
    };

    const handleTouchMove = (event: TouchEvent) => {
      const drag = dragRef.current;
      if (!drag.active || drag.axis === "vertical") return;
      if (event.touches.length !== 1) {
        drag.active = false;
        if (drag.axis === "horizontal") resetToIdle();
        return;
      }

      const touch = event.touches[0];
      if (!touch) return;

      const rawDx = touch.clientX - drag.startX;
      const rawDy = touch.clientY - drag.startY;
      const { leftAction, rightAction } = settingsRef.current;

      if (drag.axis === "pending") {
        if (Math.abs(rawDy) > LOCK_DISTANCE_PX && Math.abs(rawDy) >= Math.abs(rawDx)) {
          drag.axis = "vertical";
          return;
        }
        if (
          Math.abs(rawDx) > LOCK_DISTANCE_PX &&
          Math.abs(rawDx) > Math.abs(rawDy) * 1.2
        ) {
          if ((rawDx > 0 && rightAction === "none") || (rawDx < 0 && leftAction === "none")) {
            drag.axis = "vertical";
            return;
          }
          drag.axis = "horizontal";
          suppressClickUntilRef.current = Date.now() + 500;
          setPhase("dragging");
        } else {
          return;
        }
      }

      // Horizontal swipe locked: prevent vertical scroll jitter.
      if (event.cancelable) event.preventDefault();

      let dx = rawDx;
      if (dx > 0 && rightAction === "none") dx = 0;
      if (dx < 0 && leftAction === "none") dx = 0;

      // Limit maximum drag to row width.
      const maxDrag = drag.rowWidth;
      dx = Math.max(-maxDrag, Math.min(maxDrag, dx));
      drag.currentDx = dx;
      setOffsetX(dx);

      const nowCrossed = Math.abs(dx) >= drag.threshold;
      if (nowCrossed !== drag.crossed) {
        drag.crossed = nowCrossed;
        setCrossedThreshold(nowCrossed);
        if (nowCrossed) {
          drag.vibrated = triggerSwipeHaptic();
        } else {
          drag.vibrated = false;
        }
      }
    };

    const finishDrag = (cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      drag.active = false;

      if (drag.axis !== "horizontal") return;

      suppressClickUntilRef.current = Date.now() + 350;
      const dx = drag.currentDx;
      const absDx = Math.abs(dx);
      const elapsed = Math.max(1, Date.now() - drag.startTime);
      const velocity = absDx / elapsed;
      const triggered =
        !cancelled &&
        (absDx >= drag.threshold ||
          (absDx >= FLICK_MIN_DISTANCE_PX &&
            velocity >= FLICK_MIN_VELOCITY_PX_MS));

      const action: MailSwipeAction =
        dx > 0
          ? settingsRef.current.rightAction
          : dx < 0
            ? settingsRef.current.leftAction
            : "none";

      if (!triggered || action === "none") {
        resetToIdle();
        return;
      }

      // Covers fast flicks (triggered before crossing the distance threshold)
      // and the first swipe after reload when Chrome blocks vibrate during
      // touchmove prior to sticky user activation.
      if (!drag.vibrated) {
        drag.vibrated = triggerSwipeHaptic();
      }

      const meta = MAIL_SWIPE_ACTION_META[action];
      if (meta.dismissesRow) {
        setPhase("dismissing");
        setCrossedThreshold(true);
        const exitX = (dx > 0 ? 1 : -1) * (drag.rowWidth + 24);
        setOffsetX(exitX);
        dismissTimerRef.current = window.setTimeout(() => {
          dismissTimerRef.current = null;
          onSwipeActionRef.current(action);
        }, DISMISS_DURATION_MS);
        // If the thread stays visible in the current list (e.g. Sent/All Mail
        // or a rejected command), restore the card cleanly instead of leaving
        // it stuck off-screen.
        safetyResetTimerRef.current = window.setTimeout(() => {
          safetyResetTimerRef.current = null;
          resetToIdle();
        }, 650);
      } else {
        onSwipeActionRef.current(action);
        resetToIdle();
      }
    };

    const handleTouchEnd = () => finishDrag(false);
    const handleTouchCancel = () => finishDrag(true);

    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", handleTouchCancel, { passive: true });

    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchCancel);
    };
  }, [bothDisabled]);

  if (bothDisabled) {
    return <>{children}</>;
  }

  const direction = offsetX > 0 ? "right" : offsetX < 0 ? "left" : null;
  const activeAction: MailSwipeAction =
    direction === "right"
      ? settings.rightAction
      : direction === "left"
        ? settings.leftAction
        : "none";
  const pillClassName = SWIPE_ACTION_PILL_CLASSES[activeAction];

  const absOffset = Math.abs(offsetX);
  const revealedWidth = Math.max(0, absOffset - PILL_GAP_PX);
  const showPill =
    phase !== "idle" &&
    activeAction !== "none" &&
    revealedWidth > 4;

  // Material 3 Expressive pill geometry (matches Gmail Android):
  // Grows as a true circle up to row height, then expands horizontally into a
  // rounded stadium pill filling the revealed gap.
  const pillHeight = Math.min(rowHeight, revealedWidth);
  const pillWidth = revealedWidth;
  const iconOpacity = Math.max(0, Math.min(1, (revealedWidth - 20) / 24));
  const isAnimating = phase === "settling" || phase === "dismissing";

  const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  return (
    <div
      className="relative touch-pan-y overflow-x-clip"
      onClickCapture={handleClickCapture}
      ref={containerRef}
    >
      {showPill ? (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 flex items-center",
            direction === "right"
              ? "left-0 justify-start"
              : "right-0 justify-end",
          )}
          style={{
            width: `${revealedWidth}px`,
            transition: isAnimating
              ? `width ${phase === "dismissing" ? DISMISS_DURATION_MS : SETTLE_DURATION_MS}ms cubic-bezier(0.2, 0.9, 0.3, 1), opacity ${DISMISS_DURATION_MS}ms ease-out`
              : undefined,
            opacity: phase === "dismissing" ? 0 : 1,
          }}
        >
          <div
            className={cn(
              "flex items-center justify-center overflow-hidden rounded-full shadow-sm",
              pillClassName,
            )}
            style={{
              width: `${pillWidth}px`,
              height: `${pillHeight}px`,
              transition: isAnimating
                ? `width ${SETTLE_DURATION_MS}ms cubic-bezier(0.2, 0.9, 0.3, 1), height ${SETTLE_DURATION_MS}ms cubic-bezier(0.2, 0.9, 0.3, 1)`
                : undefined,
            }}
          >
            <span style={{ opacity: iconOpacity }}>
              <SwipeActionIcon
                action={activeAction}
                className={cn(
                  "size-[22px] transition-transform duration-150",
                  crossedThreshold ? "scale-110" : "scale-90",
                )}
                isArchived={isArchived}
                isStarred={isStarred}
                isUnread={isUnread}
              />
            </span>
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          "relative z-10",
          phase !== "idle" &&
            "overflow-hidden rounded-2xl shadow-sm ring-1 ring-border/70 will-change-transform dark:ring-0",
        )}
        style={{
          transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
          opacity: phase === "dismissing" ? 0 : 1,
          transition:
            phase === "settling"
              ? `transform ${SETTLE_DURATION_MS}ms cubic-bezier(0.2, 0.9, 0.3, 1)`
              : phase === "dismissing"
                ? `transform ${DISMISS_DURATION_MS}ms ease-out, opacity ${DISMISS_DURATION_MS}ms ease-out`
                : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}
