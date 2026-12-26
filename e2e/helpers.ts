import { clerk } from "@clerk/testing/playwright";
import { expect, type Browser, type Page } from "@playwright/test";

/**
 * A page signed in as one of the demo neighbours, in its own browser context, so two neighbours
 * can act side by side. Sign-in starts on /sign-in: the landing page only loads Clerk for a
 * visitor who is already signed in.
 */
export async function signedIn(browser: Browser, emailAddress: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/sign-in");
  await clerk.signIn({ page, emailAddress });
  return page;
}

/** A day from today as a date input value ("2026-12-28"), in the browser's own calendar. */
export function dayFromToday(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** The card for a tool (a request on Requests, a tag on Browse), found by the link on its name. */
export function requestCard(page: Page, toolName: string) {
  return page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: toolName, exact: true }) })
    .first();
}

export async function expectToast(page: Page, text: string) {
  await expect(page.getByText(text, { exact: true })).toBeVisible();
}
