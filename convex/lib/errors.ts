import { ConvexError } from "convex/values";

/*
 * Every error a client can see. The UI branches on `code`, never on `message`; messages are
 * written for people (design system §12) and never mention another user's data.
 */
export type ErrorCode =
  "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID" | "CONFLICT" | "RATE_LIMITED";

export type AppErrorData = { code: ErrorCode; message: string };

export function appError(code: ErrorCode, message: string) {
  return new ConvexError<AppErrorData>({ code, message });
}
