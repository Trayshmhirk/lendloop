import type { ReactNode } from "react";
import { headers } from "next/headers";
import { AuthLoader } from "@/components/auth-loader";
import { sameSitePath } from "@/lib/safe-redirect";
import { HideWhenSignedIn } from "./hide-when-signed-in";

/**
 * Where to go after signing in: the `redirect_url` the visitor arrived with when it points at this
 * site (proxy.ts adds it when it sends someone to sign in), else Browse. Read here because Clerk,
 * keeping its steps in the URL's hash, reads only the hash.
 */
export async function afterAuthUrl(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const value = (await searchParams).redirect_url;
  const host = (await headers()).get("host");
  return sameSitePath(Array.isArray(value) ? value[0] : value, host) ?? "/tools";
}

/**
 * Clerk's card with the loader behind it, in one grid cell. Clerk draws nothing while its form
 * mounts, and the card is taken away once the visitor is signed in, while Clerk moves on; the
 * loader shows through then, instead of an empty page or Clerk's first step again.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid place-items-center *:col-start-1 *:row-start-1">
      <AuthLoader decorative />
      <HideWhenSignedIn>
        <div className="relative">{children}</div>
      </HideWhenSignedIn>
    </div>
  );
}
