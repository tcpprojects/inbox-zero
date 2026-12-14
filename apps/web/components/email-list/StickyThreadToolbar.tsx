"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Keeps the conversation toolbar pinned to the top of the reader scroll
 * container and publishes its live height via `--mail-reader-toolbar-height`
 * on its parent container so each expanded message header can stick directly
 * underneath it without gaps or overlap.
 */
export function StickyThreadToolbar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const host = element?.parentElement;
    if (!element || !host) return;

    const updateHeight = () => {
      const height = Math.floor(element.getBoundingClientRect().height);
      host.style.setProperty("--mail-reader-toolbar-height", `${height}px`);
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element);

    return () => {
      observer.disconnect();
      host.style.removeProperty("--mail-reader-toolbar-height");
    };
  }, []);

  return (
    <div
      ref={ref}
      className="sticky top-0 z-20 -mx-2 -mt-4 bg-muted px-2 pt-3 sm:-mx-6 sm:-mt-5 sm:px-6 sm:pt-4 dark:bg-background"
    >
      {children}
    </div>
  );
}
