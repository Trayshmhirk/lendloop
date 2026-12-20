"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { Inbox, LayoutGrid, ShieldCheck, Tag, type LucideIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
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
function useNavItems() {
  const me = useQuery(api.users.me);
  return me?.role === "admin" ? [...ITEMS, ADMIN_ITEM] : ITEMS;
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Desktop (from 1024px): text links in the top bar, the active one underlined in shed green. */
export function DesktopNav() {
  const pathname = usePathname();
  const items = useNavItems();
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {items.map(({ href, label }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-11 items-center px-3 font-bold transition-colors",
                  active ? "text-shed" : "text-ink-muted hover:text-ink",
                )}
              >
                {label}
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
export function MobileTabBar() {
  const pathname = usePathname();
  const items = useNavItems();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, label, icon: Icon }) => {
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
                <Icon
                  size={20}
                  strokeWidth={active ? 2.25 : 1.75}
                  fill={active ? "currentColor" : "none"}
                  fillOpacity={active ? 0.15 : 0}
                  aria-hidden
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
