import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import { drill, expectAppError, insertTool, setup, signUp } from "./helpers";

const page = { numItems: 50, cursor: null };

describe("signed out", () => {
  it("can read only the public list", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    const toolId = await insertTool(t, ada);

    expect(await t.query(api.tools.listPublic, {})).toHaveLength(1);
    await expectAppError(t.query(api.tools.listAll, { paginationOpts: page }), "UNAUTHENTICATED");
    await expectAppError(t.query(api.tools.listMine, { paginationOpts: page }), "UNAUTHENTICATED");
    await expectAppError(t.query(api.tools.get, { toolId }), "UNAUTHENTICATED");
    await expectAppError(t.mutation(api.tools.create, drill), "UNAUTHENTICATED");
    await expectAppError(t.mutation(api.tools.update, { toolId, ...drill }), "UNAUTHENTICATED");
    await expectAppError(t.mutation(api.tools.remove, { toolId }), "UNAUTHENTICATED");
    await expectAppError(
      t.mutation(api.tools.adminRemove, { toolId, reason: "Spam listing" }),
      "UNAUTHENTICATED",
    );
  });
});

describe("tools.listPublic", () => {
  it("returns only the id, name and category of available tools", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    await insertTool(t, ada, { name: "Ladder" });
    await insertTool(t, ada, { name: "Lent out", status: "on_loan" });
    await insertTool(t, ada, { name: "Gone", status: "removed" });

    const tools = await t.query(api.tools.listPublic, {});
    expect(tools).toHaveLength(1);
    expect(Object.keys(tools[0]).sort()).toEqual(["_id", "category", "name"]);
    expect(tools[0].name).toBe("Ladder");
  });

  it("returns at most the 8 newest tools", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    for (let i = 0; i < 10; i++) {
      await insertTool(t, ada, { name: `Tool ${i}` });
    }
    const tools = await t.query(api.tools.listPublic, {});
    expect(tools.map((tool) => tool.name)).toEqual(
      [9, 8, 7, 6, 5, 4, 3, 2].map((i) => `Tool ${i}`),
    );
  });
});

describe("tools.create", () => {
  it("makes the caller the owner and starts the tool as available", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const toolId = await as.mutation(api.tools.create, drill);

    const tool = await t.run((ctx) => ctx.db.get(toolId));
    expect(tool).toMatchObject({ ownerId: ada, status: "available", name: "Cordless drill" });
  });

  it("accepts no owner or status from the client", async () => {
    const t = setup();
    const { as } = await signUp(t, "Ada");
    const { id: tunde } = await signUp(t, "Tunde");
    await expect(
      as.mutation(api.tools.create, { ...drill, ownerId: tunde } as typeof drill),
    ).rejects.toThrow();
    await expect(
      as.mutation(api.tools.create, { ...drill, status: "on_loan" } as typeof drill),
    ).rejects.toThrow();
  });

  it("cleans whitespace and refuses invalid text and unknown categories", async () => {
    const t = setup();
    const { as } = await signUp(t, "Ada");

    const toolId = await as.mutation(api.tools.create, {
      ...drill,
      name: "  Cordless   drill ",
      description: "Line one   \r\n\r\n\r\n\r\nLine two",
    });
    const tool = await t.run((ctx) => ctx.db.get(toolId));
    expect(tool?.name).toBe("Cordless drill");
    expect(tool?.description).toBe("Line one\n\nLine two");

    await expectAppError(as.mutation(api.tools.create, { ...drill, name: "   " }), "INVALID");
    await expectAppError(
      as.mutation(api.tools.create, { ...drill, name: "x".repeat(81) }),
      "INVALID",
    );
    await expectAppError(
      as.mutation(api.tools.create, { ...drill, description: "d".repeat(501) }),
      "INVALID",
    );
    await expectAppError(
      as.mutation(api.tools.create, { ...drill, name: "Drill\u0007" }),
      "INVALID",
    );
    await expect(
      as.mutation(api.tools.create, {
        ...drill,
        category: "weapons",
      } as unknown as typeof drill),
    ).rejects.toThrow();
  });

  it("allows three listings in a row, then rate-limits the fourth", async () => {
    const t = setup();
    const { as } = await signUp(t, "Ada");
    for (let i = 0; i < 3; i++) {
      await as.mutation(api.tools.create, { ...drill, name: `Drill ${i}` });
    }
    await expectAppError(as.mutation(api.tools.create, drill), "RATE_LIMITED");

    // Another neighbour has their own allowance.
    const { as: tunde } = await signUp(t, "Tunde");
    await tunde.mutation(api.tools.create, drill);
  });
});

describe("tools.update and tools.remove", () => {
  it("let the owner edit and delete their own tool", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const toolId = await insertTool(t, ada);

    await as.mutation(api.tools.update, { toolId, ...drill, name: "Hammer drill" });
    expect((await t.run((ctx) => ctx.db.get(toolId)))?.name).toBe("Hammer drill");

    await as.mutation(api.tools.remove, { toolId });
    const removed = await t.run((ctx) => ctx.db.get(toolId));
    expect(removed).toMatchObject({ status: "removed", removedBy: ada });
    expect(removed?.removedAt).toBeTypeOf("number");
  });

  it("refuse anyone else, including admins, and change nothing", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    const { as: tunde } = await signUp(t, "Tunde");
    const { as: admin } = await signUp(t, "Admin", { admin: true });
    const toolId = await insertTool(t, ada);
    const before = await t.run((ctx) => ctx.db.get(toolId));

    for (const caller of [tunde, admin]) {
      await expectAppError(
        caller.mutation(api.tools.update, { toolId, ...drill, name: "Mine now" }),
        "FORBIDDEN",
      );
      await expectAppError(caller.mutation(api.tools.remove, { toolId }), "FORBIDDEN");
    }
    expect(await t.run((ctx) => ctx.db.get(toolId))).toEqual(before);
  });

  it("refuse changes while the tool is on loan", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const toolId = await insertTool(t, ada, { status: "on_loan" });

    await expectAppError(as.mutation(api.tools.update, { toolId, ...drill }), "CONFLICT");
    await expectAppError(as.mutation(api.tools.remove, { toolId }), "CONFLICT");
  });

  it("treat a removed tool as not found", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const toolId = await insertTool(t, ada, { status: "removed" });

    await expectAppError(as.mutation(api.tools.update, { toolId, ...drill }), "NOT_FOUND");
    await expectAppError(as.mutation(api.tools.remove, { toolId }), "NOT_FOUND");
  });
});

describe("tools.adminRemove", () => {
  it("is refused to regular users and changes nothing", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const toolId = await insertTool(t, ada);

    await expectAppError(
      as.mutation(api.tools.adminRemove, { toolId, reason: "Not allowed" }),
      "FORBIDDEN",
    );
    expect((await t.run((ctx) => ctx.db.get(toolId)))?.status).toBe("available");
  });

  it("records who removed the tool, when and why", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    const { id: adminId, as: admin } = await signUp(t, "Admin", { admin: true });
    const toolId = await insertTool(t, ada);

    await admin.mutation(api.tools.adminRemove, { toolId, reason: "  Unsafe   listing " });
    expect(await t.run((ctx) => ctx.db.get(toolId))).toMatchObject({
      status: "removed",
      removedBy: adminId,
      removedReason: "Unsafe listing",
    });

    await expectAppError(
      admin.mutation(api.tools.adminRemove, { toolId, reason: "Again" }),
      "CONFLICT",
    );
    await expectAppError(
      admin.mutation(api.tools.adminRemove, { toolId, reason: "x" }),
      "CONFLICT",
    );
  });

  it("requires a reason", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    const { as: admin } = await signUp(t, "Admin", { admin: true });
    const toolId = await insertTool(t, ada);

    await expectAppError(admin.mutation(api.tools.adminRemove, { toolId, reason: " " }), "INVALID");
  });
});

describe("reading tools when signed in", () => {
  it("shows the lender's first name and trust, never their email", async () => {
    const t = setup();
    const { id: ada } = await signUp(t, "Ada");
    const { as: tunde } = await signUp(t, "Tunde");
    await t.run((ctx) => ctx.db.patch(ada, { isTrustedLender: true }));
    const toolId = await insertTool(t, ada);

    const { page: tools } = await tunde.query(api.tools.listAll, { paginationOpts: page });
    expect(tools[0]).toMatchObject({
      lender: { firstName: "Ada", isTrusted: true },
      isMine: false,
    });
    expect(JSON.stringify(tools)).not.toContain("@example.com");

    expect(await tunde.query(api.tools.get, { toolId })).toMatchObject({ isMine: false });
  });

  it("hides removed tools from everyone but admins", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const { as: admin } = await signUp(t, "Admin", { admin: true });
    await insertTool(t, ada, { name: "Listed" });
    const removedId = await insertTool(t, ada, { name: "Gone", status: "removed" });

    const names = async (query: Promise<{ page: { name: string }[] }>) =>
      (await query).page.map((tool) => tool.name);
    expect(await names(as.query(api.tools.listAll, { paginationOpts: page }))).toEqual(["Listed"]);
    expect(await names(as.query(api.tools.listMine, { paginationOpts: page }))).toEqual(["Listed"]);
    await expectAppError(as.query(api.tools.get, { toolId: removedId }), "NOT_FOUND");
    await expectAppError(as.query(api.tools.get, { toolId: "not-a-real-id" }), "NOT_FOUND");
    expect(await admin.query(api.tools.get, { toolId: removedId })).toMatchObject({
      status: "removed",
    });
  });

  it("filters by category and availability, available tools first", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    await insertTool(t, ada, { name: "Spade", category: "garden", status: "on_loan" });
    await insertTool(t, ada, { name: "Rake", category: "garden" });
    await insertTool(t, ada, { name: "Tent", category: "camping" });

    const list = async (args: { category?: "garden"; availableOnly?: boolean }) =>
      (await as.query(api.tools.listAll, { paginationOpts: page, ...args })).page.map(
        (tool) => tool.name,
      );
    expect(await list({ category: "garden" })).toEqual(["Rake", "Spade"]);
    expect(await list({ category: "garden", availableOnly: true })).toEqual(["Rake"]);
    expect(await list({ availableOnly: true })).toEqual(["Tent", "Rake"]);
  });

  it("pages through every tool exactly once", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    for (let i = 0; i < 7; i++) {
      await insertTool(t, ada, {
        name: `Tool ${i}`,
        status: i % 3 === 0 ? "on_loan" : "available",
      });
    }

    const seen: string[] = [];
    let cursor: string | null = null;
    for (;;) {
      const result: { page: { name: string }[]; isDone: boolean; continueCursor: string } =
        await as.query(api.tools.listAll, { paginationOpts: { numItems: 3, cursor } });
      seen.push(...result.page.map((tool) => tool.name));
      if (result.isDone) break;
      cursor = result.continueCursor;
    }
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
  });

  it("keeps every page between 1 and 50 tools, whatever size is asked for", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    for (let i = 0; i < 55; i++) {
      await insertTool(t, ada, { name: `Tool ${i}` });
    }
    const sizes = async (numItems: number) => {
      const opts = { paginationOpts: { numItems, cursor: null } };
      return [
        (await as.query(api.tools.listAll, opts)).page.length,
        (await as.query(api.tools.listMine, opts)).page.length,
      ];
    };
    expect(await sizes(0)).toEqual([1, 1]);
    expect(await sizes(100_000)).toEqual([50, 50]);
    expect(await sizes(10)).toEqual([10, 10]);
  });

  it("marks the caller's own tools", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    await insertTool(t, ada);
    const { page: mine } = await as.query(api.tools.listMine, { paginationOpts: page });
    expect(mine[0].isMine).toBe(true);
  });

  it("shows who has a tool on loan and when it's due, first name only", async () => {
    const t = setup();
    const ada = await signUp(t, "Ada");
    const tunde = await signUp(t, "Tunde");
    const toolId = await insertTool(t, ada.id, { name: "Lent out" });
    await insertTool(t, ada.id, { name: "At home" });
    const startDate = startOfUtcDay(Date.now()) - DAY; // due yesterday, so overdue
    const requestId = await tunde.as.mutation(api.requests.create, {
      toolId,
      startDate,
      endDate: startDate,
    });
    await ada.as.mutation(api.requests.approve, { requestId });

    const { page: mine } = await ada.as.query(api.tools.listMine, { paginationOpts: page });
    expect(mine.find((tool) => tool.name === "At home")?.loan).toBeNull();
    expect(mine.find((tool) => tool.name === "Lent out")?.loan).toEqual({
      borrowerFirstName: "Tunde",
      dueDate: startDate,
      overdue: true,
    });
    expect(JSON.stringify(mine)).not.toContain("@example.com");
  });

  it("filters the caller's own listings to available or on loan", async () => {
    const t = setup();
    const { id: ada, as } = await signUp(t, "Ada");
    const { id: tunde } = await signUp(t, "Tunde");
    await insertTool(t, ada, { name: "Spade" });
    await insertTool(t, ada, { name: "Ladder", status: "on_loan" });
    await insertTool(t, ada, { name: "Gone", status: "removed" });
    await insertTool(t, tunde, { name: "Not mine" });

    const names = async (show?: "available" | "on_loan") =>
      (await as.query(api.tools.listMine, { paginationOpts: page, show })).page.map(
        (tool) => tool.name,
      );
    expect(await names()).toEqual(["Ladder", "Spade"]);
    expect(await names("available")).toEqual(["Spade"]);
    expect(await names("on_loan")).toEqual(["Ladder"]);
  });
});
