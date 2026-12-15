"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { CheckIcon } from "lucide-react";
import { getDomain } from "tldts";
import { useContactPhoto } from "@/hooks/useContactPhoto";
import { cn } from "@/utils";
import { getInitials } from "@/utils/email";

/**
 * Material 3 pastel avatar tones with high-contrast dark ink text in BOTH
 * light and dark themes, matching Gmail Android's sender avatars.
 *
 * NOTE: We intentionally render our own circle instead of Radix AvatarFallback,
 * because shadcn's AvatarFallback hardcodes `dark:bg-slate-800` which overrides
 * light-only background classes and leaves dark ink on a dark circle.
 */
const AVATAR_TONES = [
  "bg-[#b8e0b4] text-[#173516] dark:bg-[#82c987] dark:text-[#0d2610]",
  "bg-[#b9c4e8] text-[#1b2747] dark:bg-[#8fa8df] dark:text-[#121b2e]",
  "bg-[#a8dad4] text-[#123632] dark:bg-[#63b6a9] dark:text-[#0b2622]",
  "bg-[#f0c6b2] text-[#472112] dark:bg-[#e89b7e] dark:text-[#331308]",
  "bg-[#d8c2f0] text-[#2f1a47] dark:bg-[#ba78c9] dark:text-[#290f30]",
  "bg-[#ead5a4] text-[#40300e] dark:bg-[#e2c275] dark:text-[#2e2206]",
  "bg-[#eebcc6] text-[#471823] dark:bg-[#e58d9f] dark:text-[#330d16]",
  "bg-[#b6c6d0] text-[#1a2933] dark:bg-[#9fa8da] dark:text-[#151b36]",
] as const;

/**
 * Personal webmail, ISP, and bulk-ESP relay domains that should never display
 * the provider's logo as the sender's brand icon (show contact photo or
 * pastel initial instead, matching Gmail Android).
 */
const NON_BRAND_DOMAINS = new Set([
  // Major personal webmail providers
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.ca",
  "hotmail.co.uk",
  "live.com",
  "live.ca",
  "msn.com",
  "yahoo.com",
  "yahoo.ca",
  "yahoo.co.uk",
  "ymail.com",
  "rocketmail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "fastmail.com",
  "hey.com",
  "zoho.com",
  "gmx.com",
  "gmx.net",
  "mail.com",
  "yandex.com",
  "yandex.ru",
  "tutanota.com",
  "tuta.io",
  // Common consumer ISPs
  "shaw.ca",
  "telus.net",
  "rogers.com",
  "bell.net",
  "sympatico.ca",
  "videotron.ca",
  "sasktel.net",
  "comcast.net",
  "verizon.net",
  "att.net",
  "cox.net",
  "charter.net",
  "sbcglobal.net",
  "earthlink.net",
  "btinternet.com",
  "sky.com",
  "virginmedia.com",
  // Generic email relay / ESP infrastructure domains
  "amazonses.com",
  "sendgrid.net",
  "mailgun.org",
  "mailchimp.com",
  "mandrillapp.com",
  "postmarkapp.com",
  "sparkpostmail.com",
  "hubspotemail.net",
  "klaviyomail.com",
  "constantcontact.com",
  "intercom-mail.com",
  "mcsv.net",
  "rsgsv.net",
  "createsend.com",
  "cmail19.com",
  "cmail20.com",
  "mailersend.net",
  "brevo.com",
  "sendinblue.com",
  "bounce.secureserver.net",
  "privaterelay.appleid.com",
]);

/**
 * Minimum pixel width/height required for a domain favicon to be displayed.
 * Google's favicon service returns 16x16 icons for missing/generic favicons;
 * requiring >= 24px filters those out so small/unbranded domains cleanly use
 * pastel initial circles instead of blurry tiny icons.
 */
const MIN_BRAND_ICON_PX = 24;

type FaviconCacheEntry = "ok" | "bad";
const faviconStatusCache = new Map<string, FaviconCacheEntry>();

export function getSenderBrandDomain(email?: string | null): string | null {
  if (!email) return null;
  const atIndex = email.lastIndexOf("@");
  if (atIndex < 0) return null;
  const rawHost = email
    .slice(atIndex + 1)
    .trim()
    .toLowerCase()
    .replace(/>+$/, "");
  if (!rawHost || !rawHost.includes(".")) return null;
  const apex = getDomain(rawHost) || rawHost;
  if (!apex || NON_BRAND_DOMAINS.has(apex) || NON_BRAND_DOMAINS.has(rawHost)) {
    return null;
  }
  return apex;
}

function getBrandFaviconUrl(apexDomain: string): string {
  return `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${encodeURIComponent(apexDomain)}&size=128`;
}

export function getSenderAvatarTone(seed: string): string {
  const key = seed.trim().toLowerCase() || "?";
  let hash = 5381;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 33 + key.charCodeAt(i)) % 0xff_ff_ff;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? AVATAR_TONES[0];
}

export function SenderAvatar({
  name,
  email,
  emailAccountId,
  image,
  size = "md",
  selected = false,
  onToggleSelect,
  selectAriaLabel,
  className,
}: {
  name: string;
  email?: string | null;
  emailAccountId?: string | null;
  image?: string | null;
  size?: "sm" | "md";
  selected?: boolean;
  onToggleSelect?: (event: MouseEvent<HTMLButtonElement>) => void;
  selectAriaLabel?: string;
  className?: string;
}) {
  const contactPhoto = useContactPhoto({
    email: image ? null : email,
    emailAccountId,
  });
  const directPhoto = image || contactPhoto || null;

  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);

  const showDirectPhoto = Boolean(directPhoto) && !photoFailed;
  const brandDomain = showDirectPhoto ? null : getSenderBrandDomain(email);
  const brandIconUrl = brandDomain ? getBrandFaviconUrl(brandDomain) : null;

  const cachedBrandStatus = brandDomain
    ? faviconStatusCache.get(brandDomain)
    : undefined;
  const [brandStatus, setBrandStatus] = useState<"idle" | "ok" | "bad">(
    cachedBrandStatus ?? "idle",
  );

  useEffect(() => {
    setPhotoFailed(false);
    setPhotoLoaded(false);
  }, [directPhoto]);

  useEffect(() => {
    if (!brandDomain) {
      setBrandStatus("idle");
      return;
    }
    setBrandStatus(faviconStatusCache.get(brandDomain) ?? "idle");
  }, [brandDomain]);

  const initial = (getInitials(name || email || "?") || "?").slice(0, 1);
  const tone = getSenderAvatarTone(email || name);
  const sizeClass = size === "sm" ? "size-9 text-sm" : "size-10 text-base";

  const showBrandIcon =
    !showDirectPhoto && Boolean(brandIconUrl) && brandStatus !== "bad";

  const avatar = selected ? (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform",
        sizeClass,
        className,
      )}
    >
      <CheckIcon className="size-5 stroke-[2.5]" />
    </span>
  ) : (
    <span
      aria-hidden
      className={cn(
        "relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-medium",
        sizeClass,
        tone,
        className,
      )}
    >
      <span className="leading-none">{initial}</span>
      {showDirectPhoto && directPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className={cn(
            "absolute inset-0 size-full rounded-full object-cover transition-opacity duration-150",
            photoLoaded ? "opacity-100" : "opacity-0",
          )}
          decoding="async"
          loading="lazy"
          onError={() => setPhotoFailed(true)}
          onLoad={() => setPhotoLoaded(true)}
          ref={(img) => {
            if (img?.complete && img.naturalWidth > 0 && !photoLoaded) {
              setPhotoLoaded(true);
            }
          }}
          referrerPolicy="no-referrer"
          src={directPhoto}
        />
      ) : null}
      {showBrandIcon && brandIconUrl && brandDomain ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className={cn(
            "absolute inset-0 size-full rounded-full bg-white object-cover ring-1 ring-inset ring-black/10 transition-opacity duration-150 dark:ring-white/10",
            brandStatus === "ok" ? "opacity-100" : "opacity-0",
          )}
          decoding="async"
          loading="lazy"
          onError={() => {
            faviconStatusCache.set(brandDomain, "bad");
            setBrandStatus("bad");
          }}
          onLoad={(event) => {
            const img = event.currentTarget;
            const isHighRes =
              img.naturalWidth >= MIN_BRAND_ICON_PX &&
              img.naturalHeight >= MIN_BRAND_ICON_PX;
            const next: FaviconCacheEntry = isHighRes ? "ok" : "bad";
            faviconStatusCache.set(brandDomain, next);
            setBrandStatus(next);
          }}
          ref={(img) => {
            if (!img?.complete || img.naturalWidth === 0 || brandStatus !== "idle")
              return;
            const isHighRes =
              img.naturalWidth >= MIN_BRAND_ICON_PX &&
              img.naturalHeight >= MIN_BRAND_ICON_PX;
            const next: FaviconCacheEntry = isHighRes ? "ok" : "bad";
            faviconStatusCache.set(brandDomain, next);
            setBrandStatus(next);
          }}
          referrerPolicy="no-referrer"
          src={brandIconUrl}
        />
      ) : null}
    </span>
  );

  if (!onToggleSelect) return avatar;

  return (
    <button
      aria-label={selectAriaLabel}
      aria-pressed={selected}
      className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={(event) => {
        event.stopPropagation();
        onToggleSelect(event);
      }}
      type="button"
    >
      {avatar}
    </button>
  );
}
