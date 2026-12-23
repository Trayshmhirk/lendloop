import "server-only";
import { auth } from "@clerk/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { connection } from "next/server";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { errorCode, type AppErrorCode } from "@/lib/app-error";

/*
 * Reads Convex as the signed-in visitor during server rendering, so a page's first paint has
 * its data (decision D15). Convex checks the same Clerk token the browser would send; nothing
 * here is trusted more than a browser call. The live client query takes over after hydration.
 */

export type ServerRead<T> = { data: T } | { error: AppErrorCode | null };

export async function fetchAsViewer<Query extends FunctionReference<"query">>(
  query: Query,
  args: FunctionArgs<Query>,
): Promise<ServerRead<FunctionReturnType<Query>>> {
  // Per request, never prerendered: the read depends on who is asking.
  await connection();
  try {
    const { sessionClaims, getToken } = await auth();
    // The same choice ConvexProviderWithClerk makes in the browser: with Clerk's native Convex
    // integration the session token itself is meant for Convex; otherwise use the template.
    const token =
      (sessionClaims?.aud === "convex"
        ? await getToken()
        : await getToken({ template: "convex" })) ?? undefined;
    return { data: await fetchQuery(query, args, { token }) };
  } catch (error) {
    // A first visit before the account row exists, or Convex out of reach: the client query
    // shows its own loading and error states, so the page still renders. Only the reason is
    // logged, never the token or the data.
    const code = errorCode(error);
    if (code !== "NOT_FOUND") {
      console.warn(`Server read fell back to the browser: ${code ?? (error as Error).name}`);
    }
    return { error: code };
  }
}
