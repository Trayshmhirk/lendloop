import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DEMO_USERS } from "../scripts/demo-users.mjs";
import { signedIn } from "./helpers";

// axe on each main screen, failing on any serious or critical WCAG 2.1 A/AA issue. The keyboard
// journey and reduced motion are checked by hand (test_plan.md): a scanner can't judge them.

async function expectNoSeriousIssues(page: Page) {
  // Wait for the page's own content, not just the shell, and for its title: a title that reads
  // data (a tool's name) arrives after the page itself.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveTitle(/\S/);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  expect(serious).toEqual([]);
}

test("the landing page, signed out", async ({ page }) => {
  await page.goto("/");
  await expectNoSeriousIssues(page);
});

test("Browse, a tool, My listings and both Requests tabs", async ({ browser }) => {
  const page = await signedIn(browser, DEMO_USERS.borrower.email);
  for (const path of ["/tools", "/my/listings", "/requests", "/requests?tab=sent"]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expectNoSeriousIssues(page);
    });
  }
  await test.step("a tool's page", async () => {
    await page.goto("/tools");
    await page.getByRole("link", { name: "Cordless drill", exact: true }).first().click();
    await page.waitForURL(/\/tools\/.+/);
    await expectNoSeriousIssues(page);
  });
});

test("Admin, every tab", async ({ browser }) => {
  // Without Kemi in ADMIN_EMAILS this scans the no-access view instead, which still counts.
  const page = await signedIn(browser, DEMO_USERS.admin.email);
  for (const tab of ["", "?tab=loans", "?tab=lenders", "?tab=automations"]) {
    await test.step(`/admin${tab}`, async () => {
      await page.goto(`/admin${tab}`);
      await expectNoSeriousIssues(page);
    });
  }
});
