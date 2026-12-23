import { expect, test } from "@playwright/test";
import { continueTo, expectStep, fillScope, goToStep, openScope, savedScope, startFromTemplate, WORKSPACE } from "./helpers";

test("the header always says which scope is open, for whom and in what state", async ({ page }) => {
  await startFromTemplate(page, "Interior painting");
  const header = page.locator("header").filter({ has: page.getByRole("button", { name: "Close" }) });
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("New scope of work");
  await expect(header).toContainText("No customer yet");

  await fillScope(page, { title: "Hallway repaint", firstName: "Robin", email: "robin@example.test", price: "1800" });
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("Hallway repaint");
  await expect(header).toContainText("Robin");
  await expect(header).toContainText("Draft");

  await openScope(page, "Cedar Lane flooring");
  await expect(header).toContainText("Avery Lane");
  await expect(header).toContainText("Ready to send");
});

test("every step fits the screen, with readable text and large enough controls", async ({ page }) => {
  await fillScope(page, { title: "Hallway repaint", firstName: "Robin", email: "robin@example.test", price: "1800" });
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const steps = page.getByRole("navigation", { name: "Scope of Work steps" }).getByRole("button");
    const footer = page.locator("footer").getByRole("button");
    for (const button of [...(await steps.all()), ...(await footer.all())])
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const fontSizes = await page
      .locator("header, nav[aria-label='Scope of Work steps']")
      .locator("h1, p, button, span")
      .evaluateAll((elements) => elements.map((element) => parseFloat(getComputedStyle(element).fontSize)));
    expect(Math.min(...fontSizes)).toBeGreaterThanOrEqual(13);
  };
  await check();
  await continueTo(page, "Review");
  await check();
});

const SCOPE = { title: "Hallway repaint", firstName: "Robin", email: "robin@example.test", price: "1800" };

test("a scope opens from anywhere on its row, and stays a real link", async ({ page }) => {
  await page.goto(WORKSPACE);
  const link = page.getByRole("link", { name: "Maple Street repaint" });
  await expect(link).toHaveAttribute("href", /addendum=sample-draft/);
  const row = page.getByRole("listitem").filter({ has: link });
  const box = (await row.boundingBox())!;
  await row.click({ position: { x: box.width - 12, y: box.height - 8 } });
  await expectStep(page, "Customer");
});

test("recent scopes come before templates and are visible without scrolling", async ({ page }) => {
  await page.goto(WORKSPACE);
  const recent = page.getByRole("link", { name: "Maple Street repaint" });
  await expect(recent).toBeInViewport();
  const template = page.getByRole("button", { name: "Use Interior painting template" });
  expect((await recent.boundingBox())!.y).toBeLessThan((await template.boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("choosing to decide the payment method later keeps the manager in place", async ({ page }) => {
  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Payments");
  await page.getByRole("button", { name: "Payment method", exact: true }).click();
  await page.getByRole("radio", { name: /decide later/i }).or(page.getByRole("button", { name: /decide later/i })).first().click();
  await expect(page.getByRole("heading", { name: "How will the customer pay?" })).toBeVisible();
});

test.describe("Save & close", () => {
  test("saves the latest edit and confirms it", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await page.getByLabel("Last name").fill("Laneworth");
    await page.getByRole("button", { name: "Save & close" }).click();
    await expect(page.getByText("Saved to drafts")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Scope of Work" })).toBeVisible();
    expect((await savedScope(page, "Maple Street repaint"))?.payload.lastName).toBe("Laneworth");
  });

  test("closing without a change creates and claims nothing", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByRole("button", { name: "Save & close" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Scope of Work" })).toBeVisible();
    await expect(page.getByText("Saved to drafts")).toBeHidden();
    await expect(page.getByRole("link", { name: "Untitled scope of work" })).toBeHidden();
  });

  test("a sent scope only closes and claims no save", async ({ page }) => {
    await page.goto(WORKSPACE);
    await page.getByRole("link", { name: "Oak Avenue cabinets" }).click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Scope of Work" })).toBeVisible();
    await expect(page.getByText("Saved to drafts")).toBeHidden();
  });

  test("a failed save does not close the scope or lose the edit", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = () => {
        throw new Error("Storage is full");
      };
    });
    await page.getByLabel("Last name").fill("Laneworth");
    await page.getByRole("button", { name: "Save & close" }).click();
    const warning = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await expect(warning).toContainText("could not be saved");
    await warning.getByRole("button", { name: "Keep editing" }).click();
    await expect(page.getByLabel("Last name")).toHaveValue("Laneworth");
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  });
});

test("the steps stay at the top and the actions span the bottom of the screen", async ({ page }) => {
  await fillScope(page, SCOPE);
  await goToStep(page, "Customer");
  await page.getByLabel("Zip Code").scrollIntoViewIfNeeded();
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 2000);
  const steps = page.getByRole("navigation", { name: "Scope of Work steps" });
  await expect.poll(async () => (await steps.boundingBox())!.y).toBeLessThanOrEqual(1);
  await expect(steps).toBeInViewport();
  const { width, height } = page.viewportSize()!;
  const footer = (await page.locator("footer").boundingBox())!;
  expect(Math.round(footer.y + footer.height)).toBe(height);
  // The visible bar is a pseudo-element, so ask the page what is drawn at each edge.
  const edges = await page.evaluate(
    ({ y, right }) => [2, right].map((x) => Boolean(document.elementFromPoint(x, y)?.closest("footer"))),
    { y: footer.y + footer.height / 2, right: width - 3 },
  );
  expect(edges).toEqual([true, true]);
});

test("the title comes first, then who the scope is for", async ({ page }) => {
  await startFromTemplate(page, "Interior painting");
  const top = async (locator: ReturnType<typeof page.locator>) => (await locator.boundingBox())!.y;
  const title = await top(page.getByLabel("Scope of Work title"));
  const question = await top(page.getByRole("heading", { name: "Who is this scope of work for?" }));
  const search = await top(page.getByLabel("Find a lead or customer"));
  expect(title).toBeLessThan(question);
  expect(question).toBeLessThan(search);
  await expect(page.getByLabel("Email")).toHaveAttribute("inputmode", "email");
  await expect(page.getByLabel("Phone")).toHaveAttribute("inputmode", "tel");
});
