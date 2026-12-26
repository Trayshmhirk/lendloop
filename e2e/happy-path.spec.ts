import { expect, test } from "@playwright/test";
import { DEMO_USERS } from "../scripts/demo-users.mjs";
import { dayFromToday, expectToast, requestCard, signedIn } from "./helpers";

const TOOL = "Cordless drill";

// The journey the brief is about, across two neighbours at once: Tunde asks to borrow Ada's
// drill, Ada approves, Tunde sees it on loan, Ada marks it returned and Tunde sees that too.
test("a neighbour borrows a tool and the lender gets it back", async ({ browser }) => {
  const tunde = await signedIn(browser, DEMO_USERS.borrower.email);
  const ada = await signedIn(browser, DEMO_USERS.lender.email);

  await test.step("Tunde asks to borrow the drill", async () => {
    await tunde.goto("/tools");
    await requestCard(tunde, TOOL).getByRole("button", { name: "Request to borrow" }).click();
    await tunde.getByLabel("From").fill(dayFromToday(1));
    await tunde.getByLabel("Until").fill(dayFromToday(3));
    await tunde.getByRole("button", { name: "Send request" }).click();
    await expectToast(tunde, `Request sent. ${DEMO_USERS.lender.firstName} will get an email.`);
  });

  await test.step("Ada approves it", async () => {
    await ada.goto("/requests");
    const card = requestCard(ada, TOOL);
    await card.getByRole("button", { name: "Approve" }).click();
    await expectToast(ada, `Request approved. ${DEMO_USERS.borrower.firstName} will get an email.`);
  });

  await test.step("Tunde sees it on loan", async () => {
    await tunde.goto("/requests?tab=sent");
    await expect(requestCard(tunde, TOOL).getByText("On loan", { exact: true })).toBeVisible();
  });

  await test.step("Ada marks it returned", async () => {
    await ada.goto("/requests");
    const card = requestCard(ada, TOOL);
    await card.getByRole("button", { name: "Mark as returned" }).click();
    await expectToast(ada, "Marked as returned");
  });

  await test.step("Tunde sees it returned, without reloading", async () => {
    await expect(requestCard(tunde, TOOL).getByText("Returned", { exact: true })).toBeVisible();
  });
});
