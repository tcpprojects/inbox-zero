"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ThemeProviderProps } from "next-themes";
import type { PropsWithChildren } from "react";
import { PwaThemeSync } from "@/components/PwaThemeSync";

export function ThemeProvider({
  children,
  ...props
}: PropsWithChildren<ThemeProviderProps>) {
  return (
    <NextThemesProvider {...props}>
      <PwaThemeSync />
      {children}
    </NextThemesProvider>
  );
}
