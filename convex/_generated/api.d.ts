/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activity from "../activity.js";
import type * as automations from "../automations.js";
import type * as crons from "../crons.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_hmac from "../lib/hmac.js";
import type * as lib_lifecycle from "../lib/lifecycle.js";
import type * as lib_notifications from "../lib/notifications.js";
import type * as lib_outbox from "../lib/outbox.js";
import type * as lib_paging from "../lib/paging.js";
import type * as lib_rate_limits from "../lib/rate_limits.js";
import type * as lib_validators from "../lib/validators.js";
import type * as loans from "../loans.js";
import type * as outbox from "../outbox.js";
import type * as reminders from "../reminders.js";
import type * as requests from "../requests.js";
import type * as seed from "../seed.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activity: typeof activity;
  automations: typeof automations;
  crons: typeof crons;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/dates": typeof lib_dates;
  "lib/errors": typeof lib_errors;
  "lib/hmac": typeof lib_hmac;
  "lib/lifecycle": typeof lib_lifecycle;
  "lib/notifications": typeof lib_notifications;
  "lib/outbox": typeof lib_outbox;
  "lib/paging": typeof lib_paging;
  "lib/rate_limits": typeof lib_rate_limits;
  "lib/validators": typeof lib_validators;
  loans: typeof loans;
  outbox: typeof outbox;
  reminders: typeof reminders;
  requests: typeof requests;
  seed: typeof seed;
  tools: typeof tools;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
