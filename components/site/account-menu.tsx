"use client";

import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { Inbox, Lock, LogOut, Tag } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/*
 * The account menu in the header, on the app and on the landing page. Our own, from Clerk's
 * hooks (who is signed in, sign out), rather than Clerk's prebuilt avatar: that one needs
 * Clerk's UI bundle, about a second of script on a phone, which these pages then never load
 * (the providers pass `prefetchUI={false}`; only sign-in and sign-up load it). The avatar is
 * the first initial in a circle, no image. The email shown is the neighbour's own.
 */
export function AccountMenu() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();

  // A full page load after signing out, so the next sign-in starts Clerk afresh, with the UI its
  // forms need (see clerk-ui-guard), and nothing from the old session stays in memory.
  async function signOutAndReload() {
    await signOut();
    // Deliberately a full page load, not a router push: Clerk must start again from scratch.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  if (!isLoaded || !user) {
    return <span aria-hidden className="block size-9 rounded-full bg-line" />;
  }

  const name = user.firstName ?? "Your account";
  const email = user.primaryEmailAddress?.emailAddress;
  const initial = (user.firstName ?? email ?? "?").charAt(0).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${name}`}
        className="group inline-flex size-11 items-center justify-center rounded-full"
      >
        <Initial
          initial={initial}
          className="size-9 text-base ring-2 ring-transparent ring-offset-2 ring-offset-paper transition-shadow group-hover:ring-shed/30 group-data-[state=open]:ring-shed/40"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72 overflow-hidden p-0">
        <div className="flex items-center gap-3 px-4 py-4">
          <Initial initial={initial} className="size-11 text-lg" />
          <div className="min-w-0">
            <p className="truncate font-display font-semibold text-ink">{name}</p>
            {email ? <p className="truncate text-sm text-ink-muted">{email}</p> : null}
          </div>
        </div>
        <DropdownMenuSeparator />
        <div className="p-1">
          <DropdownMenuItem asChild>
            <Link href="/my/listings">
              <Tag size={18} strokeWidth={1.75} aria-hidden />
              My listings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/requests">
              <Inbox size={18} strokeWidth={1.75} aria-hidden />
              Requests
            </Link>
          </DropdownMenuItem>
        </div>
        <DropdownMenuSeparator />
        <div className="p-1">
          <DropdownMenuItem onSelect={() => void signOutAndReload()}>
            <LogOut size={18} strokeWidth={1.75} aria-hidden />
            Sign out
          </DropdownMenuItem>
        </div>
        <p className="flex items-center justify-center gap-1.5 border-t border-line bg-paper px-4 py-2.5 text-xs text-ink-muted">
          <Lock size={12} strokeWidth={2} aria-hidden />
          Secured by <span className="font-bold tracking-tight text-ink">clerk</span>
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Initial({ initial, className }: { initial: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-shed font-display font-bold text-white",
        className,
      )}
    >
      {initial}
    </span>
  );
}
