import { NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";
import {
  mailSwipeSettingsSchema,
  type MailSwipeSettings,
} from "@/utils/mail-swipe/swipe-actions";
import {
  getDefaultMailSwipeSettings,
  getMailSwipeSettings,
  saveMailSwipeSettings,
} from "@/utils/mail-swipe/swipe-settings.server";

export type GetMailSwipeSettingsResponse = {
  settings: MailSwipeSettings;
  defaults: MailSwipeSettings;
};

export const GET = withAuth("user/mail-swipe-settings", async (request) => {
  const { userId } = request.auth;
  const [settings, defaults] = await Promise.all([
    getMailSwipeSettings(userId),
    Promise.resolve(getDefaultMailSwipeSettings()),
  ]);
  return NextResponse.json(
    { settings, defaults } satisfies GetMailSwipeSettingsResponse,
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const POST = withAuth("user/mail-swipe-settings", async (request) => {
  const { userId } = request.auth;
  const body = await request.json();
  const parsed = mailSwipeSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid mail swipe settings",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  const settings = await saveMailSwipeSettings(userId, parsed.data);
  const defaults = getDefaultMailSwipeSettings();
  return NextResponse.json(
    { settings, defaults } satisfies GetMailSwipeSettingsResponse,
    { headers: { "Cache-Control": "no-store" } },
  );
});
