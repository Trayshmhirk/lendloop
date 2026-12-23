import { ConvexError } from "convex/values";

/*
 * Words for a failed call. Convex app errors (convex/lib/errors.ts) carry a code and a message
 * already worded for people (§12); anything else (a dropped connection, a bug) gets the general
 * line, never a raw error.
 */

export type AppErrorCode =
  "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID" | "CONFLICT" | "RATE_LIMITED";

function appErrorData(error: unknown): { code: AppErrorCode; message: string } | null {
  if (!(error instanceof ConvexError)) return null;
  const data: unknown = error.data;
  if (
    typeof data === "object" &&
    data !== null &&
    "code" in data &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data as { code: AppErrorCode; message: string };
  }
  return null;
}

/**
 * What to tell someone whose action failed. `action` names what they tried ("send your
 * request"), so a dropped connection reads "Couldn't send your request. Check your connection
 * and try again." rather than a vague "something went wrong".
 */
export function errorMessage(error: unknown, action = "save your changes"): string {
  return appErrorData(error)?.message ?? `Couldn't ${action}. Check your connection and try again.`;
}

export function errorCode(error: unknown): AppErrorCode | null {
  return appErrorData(error)?.code ?? null;
}
