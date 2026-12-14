import type { ComponentProps, FormEventHandler, ReactNode } from "react";

export function MailListToolbarSurface({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex shrink-0 items-center gap-2 px-2.5 pt-2.5 pb-1.5 md:px-3 md:pt-3 md:pb-3 ${className}`}
    >
      {children}
    </div>
  );
}

export function MailSearchSurface({
  children,
  searchIcon,
  controls,
  active = false,
  className = "",
  onSubmit,
  ...surfaceProps
}: Omit<ComponentProps<"div">, "onSubmit"> & {
  children: ReactNode;
  searchIcon: ReactNode;
  controls?: ReactNode;
  active?: boolean;
  className?: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div
      {...surfaceProps}
      className={`relative flex h-11 min-w-0 flex-1 items-center rounded-full border text-muted-foreground text-sm transition-colors focus-within:border-ring focus-within:bg-background focus-within:ring-[3px] focus-within:ring-ring/50 md:h-8 md:rounded-lg ${active ? "border-[hsl(var(--border-strong))] bg-background" : "border-transparent bg-muted/90 hover:bg-muted md:bg-muted/60"} ${className}`}
    >
      <form
        role="search"
        onSubmit={onSubmit}
        className="flex h-full min-w-0 flex-1 items-center gap-2 px-3.5 md:px-2.5"
      >
        {searchIcon}
        {children}
      </form>
      {controls}
    </div>
  );
}
