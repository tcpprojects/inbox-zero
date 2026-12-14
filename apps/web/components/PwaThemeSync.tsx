"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

const FALLBACK_THEME_COLORS = {
  light: "#ffffff",
  mailLight: "#fdfdfd",
  dark: "#26282c",
} as const;

function rgbToHex(cssColor: string): string | null {
  const match = cssColor
    .trim()
    .match(
      /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d*(?:\.\d+)?%?))?\s*\)$/i,
    );
  if (!match) return null;

  const [, r, g, b, alphaRaw] = match;
  if (!r || !g || !b) return null;

  if (alphaRaw !== undefined) {
    const alpha = alphaRaw.endsWith("%")
      ? Number.parseFloat(alphaRaw) / 100
      : Number.parseFloat(alphaRaw);
    if (Number.isNaN(alpha) || alpha <= 0) return null;
  }

  const toHex = (value: string) =>
    Math.max(0, Math.min(255, Math.round(Number.parseFloat(value))))
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function resolveActiveThemeColor(isDark: boolean): string {
  const root = document.documentElement;
  const rootColor = rgbToHex(getComputedStyle(root).backgroundColor);
  if (rootColor) return rootColor;

  if (document.body) {
    const bodyColor = rgbToHex(getComputedStyle(document.body).backgroundColor);
    if (bodyColor) return bodyColor;
  }

  if (isDark) return FALLBACK_THEME_COLORS.dark;
  if (root.dataset.theme === "mail") return FALLBACK_THEME_COLORS.mailLight;
  return FALLBACK_THEME_COLORS.light;
}

function syncPwaChrome(fallbackResolvedTheme?: string) {
  const root = document.documentElement;
  const head = document.head;
  if (!head) return;

  const isDark =
    root.classList.contains("dark") ||
    (!root.classList.contains("light") && fallbackResolvedTheme === "dark");
  const color = resolveActiveThemeColor(isDark);
  const colorScheme = isDark ? "dark" : "light";

  if (root.style.colorScheme !== colorScheme) {
    root.style.colorScheme = colorScheme;
  }

  const colorSchemeMeta = head.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (colorSchemeMeta) {
    if (colorSchemeMeta.getAttribute("content") !== colorScheme) {
      colorSchemeMeta.setAttribute("content", colorScheme);
    }
  } else {
    const meta = document.createElement("meta");
    meta.name = "color-scheme";
    meta.dataset.pwaManaged = "true";
    meta.content = colorScheme;
    head.appendChild(meta);
  }

  // Update every existing theme-color meta tag in place (including Next.js
  // media-queried SSR tags) without removing React-managed nodes, so the
  // active in-app theme wins even when it differs from OS prefers-color-scheme.
  const themeColorMetas = Array.from(
    head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
  );

  let hasMatchingMeta = false;
  for (const meta of themeColorMetas) {
    if (meta.getAttribute("content") !== color) {
      meta.setAttribute("content", color);
    }
    const media = meta.getAttribute("media");
    if (!media || window.matchMedia(media).matches) {
      hasMatchingMeta = true;
    }
  }

  if (!hasMatchingMeta) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.dataset.pwaManaged = "true";
    meta.content = color;
    head.appendChild(meta);
  }
}

export function PwaThemeSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const sync = () => syncPwaChrome(resolvedTheme);
    sync();
    const frameId = window.requestAnimationFrame(sync);

    const rootObserver = new MutationObserver(sync);
    rootObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });

    const headObserver = new MutationObserver(sync);
    if (document.head) {
      headObserver.observe(document.head, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["content", "media"],
      });
    }

    return () => {
      window.cancelAnimationFrame(frameId);
      rootObserver.disconnect();
      headObserver.disconnect();
    };
  }, [resolvedTheme]);

  return null;
}
