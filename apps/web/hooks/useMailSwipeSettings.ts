"use client";

import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";
import type { GetMailSwipeSettingsResponse } from "@/app/api/user/mail-swipe-settings/route";
import {
  DEFAULT_MAIL_SWIPE_SETTINGS,
  readCachedMailSwipeSettings,
  writeCachedMailSwipeSettings,
  type MailSwipeSettings,
} from "@/utils/mail-swipe/swipe-actions";

const SWIPE_SETTINGS_URL = "/api/user/mail-swipe-settings";

async function fetchMailSwipeSettings(
  url: string,
): Promise<GetMailSwipeSettingsResponse> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to load mail swipe settings");
  }
  return response.json();
}

export function useMailSwipeSettings() {
  const [cached, setCached] = useState<MailSwipeSettings | null>(null);

  useEffect(() => {
    setCached(readCachedMailSwipeSettings());
  }, []);

  const { data, error, isLoading, mutate } =
    useSWR<GetMailSwipeSettingsResponse>(
      SWIPE_SETTINGS_URL,
      fetchMailSwipeSettings,
      {
        revalidateOnFocus: false,
      },
    );

  useEffect(() => {
    if (data?.settings) {
      writeCachedMailSwipeSettings(data.settings);
      setCached(data.settings);
    }
  }, [data?.settings]);

  const settings: MailSwipeSettings =
    data?.settings ?? cached ?? DEFAULT_MAIL_SWIPE_SETTINGS;

  const updateSettings = useCallback(
    async (next: MailSwipeSettings) => {
      const defaults = data?.defaults ?? DEFAULT_MAIL_SWIPE_SETTINGS;
      writeCachedMailSwipeSettings(next);
      setCached(next);

      return mutate(
        async () => {
          const response = await fetch(SWIPE_SETTINGS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(next),
          });
          if (!response.ok) {
            throw new Error("Failed to save mail swipe settings");
          }
          const updated =
            (await response.json()) as GetMailSwipeSettingsResponse;
          writeCachedMailSwipeSettings(updated.settings);
          setCached(updated.settings);
          return updated;
        },
        {
          optimisticData: { settings: next, defaults },
          revalidate: false,
          rollbackOnError: true,
        },
      );
    },
    [data?.defaults, mutate],
  );

  return {
    settings,
    defaults: data?.defaults ?? DEFAULT_MAIL_SWIPE_SETTINGS,
    isLoading,
    error,
    updateSettings,
  };
}
