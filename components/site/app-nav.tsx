"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { Inbox, LayoutGrid, ShieldCheck, Tag, type LucideIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useViewer } from "@/hooks/use-viewer";
import { cn } from "@/lib/utils";

type NavItem = {
  href: "/tools" | "/my/listings" | "/requests" | "/admin";
  label: string;
  icon: LucideIcon;
};

const ITEMS: NavItem[] = [
  { href: "/tools", label: "Browse", icon: LayoutGrid },
  { href: "/my/listings", label: "My listings", icon: Tag },
  { href: "/requests", label: "Requests", icon: Inbox },
];
const ADMIN_ITEM: NavItem = { href: "/admin", label: "Admin", icon: ShieldCheck };

// Showing Admin only to admins is a convenience; Convex refuses admin calls from anyone else.
// Requests carries the number of requests waiting for an answer, so lenders see them anywhere.
function useNavItems() {
  const me = useViewer();
  const waiting = useQuery(api.requests.waitingCount, me ? {} : "skip") ?? 0;
  const items = me?.role === "admin" ? [...ITEMS, ADMIN_ITEM] : ITEMS;
  return items.map((item) => ({ ...item, count: item.href === "/requests" ? waiting : 0 }));
}

/** The small count beside an item, read out as "2 waiting". */
function NavCount({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-shed px-1.5 text-xs leading-none font-bold text-white tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/*
 * The current path is only known per request on dynamic routes (a tool's page), so each nav
 * renders straight away without an active item and the highlight streams in behind Suspense.
 */
export function DesktopNav() {
  return (
    <Suspense fallback={<DesktopNavLinks pathname="" />}>
      <CurrentPath>{(pathname) => <DesktopNavLinks pathname={pathname} />}</CurrentPath>
    </Suspense>
  );
}

export function MobileTabBar() {
  return (
    <Suspense fallback={<MobileTabBarLinks pathname="" />}>
      <CurrentPath>{(pathname) => <MobileTabBarLinks pathname={pathname} />}</CurrentPath>
    </Suspense>
  );
}

function CurrentPath({ children }: { children: (pathname: string) => React.ReactNode }) {
  return children(usePathname());
}

/** Desktop (from 1024px): text links in the top bar, the active one underlined in shed green. */
function DesktopNavLinks({ pathname }: { pathname: string }) {
  const items = useNavItems();
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {items.map(({ href, label, count }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-11 items-center gap-1.5 px-3 font-bold transition-colors",
                  active ? "text-shed" : "text-ink-muted hover:text-ink",
                )}
              >
                {label}
                <NavCount count={count} />
                {active ? (
                  <span
                    aria-hidden
                    className="absolute inset-x-3 -bottom-2.5 h-0.5 rounded-full bg-shed"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Mobile (below 1024px): a 56px bottom tab bar, icon and label, clear of the home indicator. */
function MobileTabBarLinks({ pathname }: { pathname: string }) {
  const items = useNavItems();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, label, icon: Icon, count }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold",
                  active ? "text-shed" : "text-ink-muted",
                )}
              >
                <span className="relative">
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.25 : 1.75}
                    fill={active ? "currentColor" : "none"}
                    fillOpacity={active ? 0.15 : 0}
                    aria-hidden
                  />
                  <NavCount count={count} className="absolute -top-2 left-3 ring-2 ring-surface" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
