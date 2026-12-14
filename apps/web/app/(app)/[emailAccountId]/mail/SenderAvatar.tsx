"use client";

import type { MouseEvent } from "react";
import { CheckIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useContactPhoto } from "@/hooks/useContactPhoto";
import { cn } from "@/utils";
import { getInitials } from "@/utils/email";

/**
 * Soft Material 3 pastel avatar tones with dark ink text, matching Gmail
 * Android's sender avatars across both dark and light themes.
 */
const AVATAR_TONES = [
  "bg-[#b8e0b4] text-[#173516]",
  "bg-[#b9c4e8] text-[#1b2747]",
  "bg-[#b6c6d0] text-[#1a2933]",
  "bg-[#f0c6b2] text-[#472112]",
  "bg-[#d8c2f0] text-[#2f1a47]",
  "bg-[#ead5a4] text-[#40300e]",
  "bg-[#eebcc6] text-[#471823]",
  "bg-[#a8dad4] text-[#123632]",
] as const;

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
  const src = image || contactPhoto || undefined;
  const initial = (getInitials(name || email || "?") || "?").slice(0, 1);
  const tone = getSenderAvatarTone(email || name);
  const sizeClass = size === "sm" ? "size-9 text-sm" : "size-10 text-base";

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
    <Avatar aria-hidden className={cn("shrink-0", sizeClass, className)}>
      <AvatarImage alt="" className="object-cover" src={src} />
      <AvatarFallback className={cn("font-medium", tone)}>
        {initial}
      </AvatarFallback>
    </Avatar>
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
