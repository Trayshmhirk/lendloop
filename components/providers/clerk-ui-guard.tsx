"use client";

import { useEffect } from "react";

/*
 * Clerk loads once per browser tab. The app and landing pages load it without its UI bundle, to
 * stay light; only sign-in and sign-up load it with the UI, because they show Clerk's forms. If
 * someone reaches sign-in from the app without a page load (a session expiring mid-app), the copy
 * already running has no UI and can't draw the form. These two pieces catch that: the app marks
 * the tab, and sign-in reloads itself once if the mark is there, so Clerk starts with its UI.
 */

declare global {
  interface Window {
    __lendloopClerkWithoutUI?: boolean;
  }
}

/** Mounted where Clerk runs without its UI bundle. */
export function MarkClerkWithoutUI() {
  useEffect(() => {
    window.__lendloopClerkWithoutUI = true;
  }, []);
  return null;
}

/** Mounted on the sign-in and sign-up pages. */
export function ReloadIfClerkWithoutUI() {
  useEffect(() => {
    if (window.__lendloopClerkWithoutUI) window.location.reload();
  }, []);
  return null;
}
