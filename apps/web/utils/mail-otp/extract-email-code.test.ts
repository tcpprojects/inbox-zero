import { describe, expect, it } from "vitest";
import { GmailLabel } from "@/utils/gmail/label";
import {
  extractEmailCodeFromMessage,
  getThreadReaderOtpCode,
} from "./extract-email-code";

describe("extractEmailCodeFromMessage", () => {
  it("extracts the UNiDAYS passcode from subject and HTML body", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "193199 is your UNiDAYS passcode" },
        snippet: "One-time passcode 193199 Here is your passcode. It will expire in 5 minutes.",
        textHtml: `
          <html>
            <head><style>.code { color: #8c9eff; width: 600px; }</style></head>
            <body>
              <div>UNiDAYS</div>
              <h2>One-time passcode</h2>
              <p class="code">193199</p>
              <p>Here is your passcode.<br/>It will expire in 5 minutes.</p>
            </body>
          </html>
        `,
      }),
    ).toBe("193199");
  });

  it("extracts code from HTML body when subject is generic", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Verify your email address" },
        snippet: "One-time passcode",
        textHtml: `
          <html>
            <body>
              <p>One-time passcode</p>
              <div style="letter-spacing: 8px; color: #123456">193199</div>
              <p>Here is your passcode. It will expire in 5 minutes.</p>
            </body>
          </html>
        `,
      }),
    ).toBe("193199");
  });

  it("extracts digit-by-digit HTML table and span codes", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Sign in to Notion" },
        textHtml: `
          <p>Enter this code to sign in:</p>
          <table><tr><td>4</td><td>8</td><td>2</td><td>9</td><td>1</td><td>3</td></tr></table>
        `,
      }),
    ).toBe("482913");

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Confirm your account" },
        textHtml: `
          <p>Your verification code</p>
          <div><span>7</span><span>4</span><span>2</span><span>9</span></div>
        `,
      }),
    ).toBe("7429");
  });

  it("extracts standalone code followed by expiry/passcode copy", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "UNiDAYS" },
        textPlain: "UNiDAYS\n\n193199\nHere is your passcode.\nIt will expire in 5 minutes.",
      }),
    ).toBe("193199");
  });

  it("handles hyphenated, spaced, prefixed, 7-digit, and alphanumeric codes", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Google Verification Code" },
        textPlain: "G-482193 is your Google verification code.",
      }),
    ).toBe("482193");

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Microsoft account security code" },
        textPlain: "Security code: 4829131",
      }),
    ).toBe("4829131");

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Your login code" },
        textPlain: "Use code 123-456 to continue.",
      }),
    ).toBe("123456");

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Your sign-in code" },
        textPlain: "Your temporary sign-in code is K7Q2XM.",
      }),
    ).toBe("K7Q2XM");

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Sign in to Linear" },
        textPlain: "Use code 235578 to log in.",
      }),
    ).toBe("235578");

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Verify your email" },
        textPlain: "Here is your code:\n918273",
      }),
    ).toBe("918273");
  });

  it("uses OTP label to extract standalone code even with generic subject", () => {
    const userLabels = { Label_otp: { id: "Label_otp", name: "OTP" } };
    expect(
      extractEmailCodeFromMessage(
        {
          headers: { subject: "Welcome back" },
          textPlain: "Hi Travis,\n\n839201\n\nThanks!",
          labelIds: ["Label_otp"],
        },
        userLabels,
      ),
    ).toBe("839201");
  });

  it("rejects promo, discount, order, invoice, booking, ZIP, URL, and CSS false positives", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "20% off! Your discount code is 482913" },
        textPlain: "Use promo code 482913 at checkout for 20% off!",
      }),
    ).toBeNull();

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Your Amazon.com order #114-582910" },
        textPlain:
          "Order confirmation #582910. Delivered to 123 Main St, San Francisco, CA 94107.",
      }),
    ).toBeNull();

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Security alert: New sign-in on Mac" },
        textPlain:
          "We noticed a new sign-in to your account.\nGoogle LLC, 1600 Amphitheatre Pkwy, Mountain View, CA 94043\nCopyright 2026",
      }),
    ).toBeNull();

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Log in to Notion" },
        textPlain:
          "Click the button below to log in:\nhttps://notion.so/login?code=482913\n2300 Harrison St, San Francisco, CA 94110",
      }),
    ).toBeNull();

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Your flight itinerary" },
        textPlain:
          "Airline booking details\nYour flight confirmation code: 847291\nCheck-in opens 24 hours before departure.",
      }),
    ).toBeNull();

    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "Monthly newsletter" },
        textHtml: `<style>.a { color: #193199; }</style><p>Hello! Copyright 2026.</p>`,
      }),
    ).toBeNull();
  });

  it("ignores draft messages", () => {
    expect(
      extractEmailCodeFromMessage({
        headers: { subject: "193199 is your UNiDAYS passcode" },
        textPlain: "One-time passcode: 193199",
        labelIds: [GmailLabel.DRAFT],
      }),
    ).toBeNull();
  });
});

describe("getThreadReaderOtpCode", () => {
  it("picks the newest non-draft message code in a multi-message OTP thread", () => {
    expect(
      getThreadReaderOtpCode([
        {
          headers: { subject: "111222 is your UNiDAYS passcode" },
          textPlain: "One-time passcode\n111222",
          date: "2026-12-16T17:15:00Z",
          internalDate: "1797441300000",
        },
        {
          headers: { subject: "193199 is your UNiDAYS passcode" },
          textPlain: "One-time passcode\n193199",
          date: "2026-12-16T17:21:00Z",
          internalDate: "1797441660000",
        },
        {
          headers: { subject: "999888 is your UNiDAYS passcode" },
          textPlain: "999888",
          date: "2026-12-16T17:25:00Z",
          internalDate: "1797441900000",
          labelIds: [GmailLabel.DRAFT],
        },
      ]),
    ).toBe("193199");
  });
});
