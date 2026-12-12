import { NextResponse } from "next/server";
import { withEmailAccount } from "@/utils/middleware";
import {
  getDefaultMailSyncSettings,
  getMailSyncSettings,
  mailSyncSettingsSchema,
  saveMailSyncSettings,
  type MailSyncSettings,
} from "@/utils/mail-api/mail-sync-settings";

export type GetMailSyncSettingsResponse = {
  settings: MailSyncSettings;
  defaults: MailSyncSettings;
};

export const GET = withEmailAccount(
  "user/mail-sync-settings",
  async (request) => {
    const { emailAccountId } = request.auth;
    const [settings, defaults] = await Promise.all([
      getMailSyncSettings(emailAccountId),
      Promise.resolve(getDefaultMailSyncSettings()),
    ]);
    return NextResponse.json(
      { settings, defaults } satisfies GetMailSyncSettingsResponse,
      { headers: { "Cache-Control": "no-store" } },
    );
  },
);

export const POST = withEmailAccount(
  "user/mail-sync-settings",
  async (request) => {
    const { emailAccountId } = request.auth;
    const body = await request.json();
    const parsed = mailSyncSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid mail sync settings", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const settings = await saveMailSyncSettings(emailAccountId, parsed.data);
    const defaults = getDefaultMailSyncSettings();
    return NextResponse.json(
      { settings, defaults } satisfies GetMailSyncSettingsResponse,
      { headers: { "Cache-Control": "no-store" } },
    );
  },
);
