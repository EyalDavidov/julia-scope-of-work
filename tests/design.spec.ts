import { expect, test, type Page } from "@playwright/test";
import { continueTo, expectStep, fillScope, goToStep, lowContrastText, openOlderDraft, openScope, savedScope, startFromTemplate, WORKSPACE } from "./helpers";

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
  // The corner away from Delete, and then the status itself.
  await row.click({ position: { x: box.width - 12, y: 8 } });
  await expectStep(page, "Customer");
  await page.goto(WORKSPACE);
  const status = (await row.getByText("Draft", { exact: true }).boundingBox())!;
  await page.mouse.click(status.x + status.width / 2, status.y + status.height / 2);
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

test.describe("Work & dates is one page", () => {
  const MAPLE = "Maple Street repaint";
  const olderJob = (name: string, description: string) => ({
    id: `work-${name}`, workTypeId: name.toLowerCase(), name, description, items: [], pullSubJobs: false, subJobItemIds: [],
  });
  const payload = async (page: Page, title: string) => (await savedScope(page, title))?.payload;

  test("work, wording and dates are together, and only the footer continues", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await expect(page.getByLabel("Expected start date")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Work workflow steps" })).toBeHidden();
    await expect(page.getByRole("button", { name: /^Continue|^Next/ })).toHaveCount(1);
  });

  test("several jobs can be chosen without the page or the list moving", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    const flooring = page.getByRole("button", { name: "Add Flooring" });
    const roofing = page.getByRole("button", { name: "Add Roofing" });
    // Both buttons must be clear of the footer, so that only the app could move the page.
    await roofing.evaluate((button) => button.scrollIntoView({ block: "center" }));
    const before = { flooring: await flooring.boundingBox(), roofing: await roofing.boundingBox() };
    await flooring.click();
    await roofing.click();
    await page.waitForTimeout(300);
    const after = { flooring: await flooring.boundingBox(), roofing: await roofing.boundingBox() };
    expect(after).toEqual(before);
    await expect
      .poll(() => payload(page, MAPLE))
      .toMatchObject({ projects: [{ name: "Flooring" }, { name: "Roofing" }] });
  });

  test("details are filled job by job and saved with the right job", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Flooring" }).click();
    await page.getByRole("button", { name: "Add Roofing" }).click();
    const details = page.getByRole("region", { name: "Job details" });
    const area = page.getByLabel("Work area");
    await area.fill("Hallway");
    await details.getByRole("button", { name: /^2 Roofing/ }).click();
    await expect(area).toHaveValue("");
    await area.fill("Garage roof");
    await details.getByRole("button", { name: /^1 Flooring/ }).click();
    await expect(area).toHaveValue("Hallway");
    await expect
      .poll(() => payload(page, MAPLE))
      .toMatchObject({ scopeInstances: [{ values: { area: "Hallway" } }, { values: { area: "Garage roof" } }] });
  });

  test("a job removed by mistake comes back with its details", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Flooring" }).click();
    await page.getByLabel("Work area").fill("Hallway");
    await page.getByRole("button", { name: "Remove job" }).click();
    await expect(page.getByLabel("Work area")).toBeHidden();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("Work area")).toHaveValue("Hallway");
  });

  test("an older draft that already has jobs keeps them and its own wording", async ({ page }) => {
    await openOlderDraft(page, [olderJob("Flooring", "Lay oak planks")]);
    await goToStep(page, "Work & dates");
    const wording = page.getByLabel("Scope wording");
    await expect(page.getByLabel("Flooring description")).toHaveValue("Lay oak planks");
    await expect(wording).toHaveValue(/apply two finish coats/);
    await page.getByRole("button", { name: "Use wording from the jobs" }).click();
    const confirm = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await confirm.getByRole("button", { name: "Replace wording" }).click();
    await expect(wording).toHaveValue("1. Flooring\nLay oak planks\n");
    await page.getByLabel("Flooring description").fill("Lay walnut planks");
    await expect(wording).toHaveValue(/Lay walnut planks/);
    // Removing the last job must not swap the menu and lose Undo.
    await page.getByRole("button", { name: "Remove job" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("Flooring description")).toHaveValue("Lay walnut planks");
  });

  test("a scope from a template takes more jobs in one press each", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("Scope of Work title").fill("Two jobs");
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    await page.getByLabel("Work area").fill("Hallway");
    await page.getByRole("button", { name: "Add Floor installation" }).click();
    await expect(page.getByLabel("Work area")).toHaveValue("Hallway");
    const details = page.getByRole("region", { name: "Job details" });
    await details.getByRole("button", { name: /^2 Floor installation/ }).click();
    await page.getByRole("button", { name: "Move Floor installation up" }).click();
    await expect
      .poll(async () => ((await payload(page, "Two jobs"))?.scopeInstances as { sourceTemplateName: string }[])?.map((job) => job.sourceTemplateName))
      .toEqual(["Floor installation", "Interior painting"]);
    await page.getByRole("button", { name: "Remove job" }).click();
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toBeInViewport({ ratio: 1 });
    await undo.click();
    await expect(details.getByRole("button", { name: /^1 Floor installation/ })).toBeVisible();
  });

  test("undoing a removal also brings back the price", async ({ page }) => {
    await fillScope(page, { ...SCOPE, title: "Priced job" });
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Remove job" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await continueTo(page, "Payments");
    await expect(page.getByLabel("Price for Interior painting")).toHaveValue("1800");
  });

  test("a blank scope can be written freely and becomes a document", async ({ page }) => {
    await page.goto(WORKSPACE);
    await page.getByRole("button", { name: "New scope of work" }).click();
    await expectStep(page, "Customer");
    await page.getByLabel("Scope of Work title").fill("Free text");
    await page.getByLabel("First name").fill("Robin");
    await page.getByLabel("Email").fill("robin@example.test");
    await continueTo(page, "Work & dates");
    await page.getByLabel("Describe the work").fill("Repair the garden gate and repaint it.");
    await expect.poll(() => payload(page, "Free text")).toMatchObject({ description: "Repair the garden gate and repaint it." });
    await expect(page).not.toHaveURL(/addendum=new/);
    await page.reload();
    await expectStep(page, "Customer");
    await goToStep(page, "Work & dates");
    await expect(page.getByLabel("Describe the work")).toHaveValue("Repair the garden gate and repaint it.");
    await goToStep(page, "Review");
    await page.getByRole("button", { name: "Create scope of work" }).click();
    await expect(page.getByRole("button", { name: "Send to customer" })).toBeVisible();
  });
});

test.describe("Payments is one page", () => {
  const MAPLE = "Maple Street repaint";
  const overview = (page: Page) => page.getByRole("complementary", { name: "Payment overview" });
  const payload = async (page: Page, title: string) => (await savedScope(page, title))?.payload;

  test("price, method, deposit and schedule are together, with the total in view", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Payments");
    await expect(page.getByRole("navigation", { name: "Payment workflow steps" })).toBeHidden();
    await expect(page.getByRole("group", { name: "Payment method" })).toBeVisible();
    await expect(page.getByText("Add a deposit", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "One payment" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Continue|^Next/ })).toHaveCount(1);
    await expect(overview(page).getByText("$1,800.00").first()).toBeInViewport();
  });

  test("a saved total can be changed and cleared when no job has a price", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Payments");
    const total = page.getByLabel("Total price");
    await expect(total).toHaveValue("1800");
    await total.fill("2000");
    await expect(overview(page)).toContainText("$2,000.00");
    await expect.poll(() => payload(page, MAPLE)).toMatchObject({ overrideValue: "2000" });
    await total.fill("");
    await expect(total).toBeVisible();
    await expect(overview(page)).toContainText("To be confirmed");
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Flooring" }).click();
    await goToStep(page, "Payments");
    await page.getByLabel("Price for Flooring").fill("950");
    await expect(overview(page)).toContainText("$950.00");
    await expect(total).toBeHidden();
  });

  test("a scope written freely can have a price, and a job added later does not hide it", async ({ page }) => {
    await page.goto(WORKSPACE);
    await page.getByRole("button", { name: "New scope of work" }).click();
    await page.getByLabel("Scope of Work title").fill("Free price");
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    await page.getByLabel("Describe the work").fill("Repair the garden gate.");
    await continueTo(page, "Payments");
    await page.getByLabel("Total price").fill("450");
    await expect(overview(page)).toContainText("$450.00");
    await expect.poll(() => payload(page, "Free price")).toMatchObject({ overrideValue: "450" });
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Floor installation" }).click();
    await goToStep(page, "Payments");
    await expect(overview(page)).toContainText("$450.00");
  });

  test("deposit and percentages resolve to the right amounts", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Payments");
    await page.getByText("Add a deposit", { exact: true }).click();
    await page.getByLabel("Deposit amount").fill("300");
    await page.getByRole("button", { name: "Two equal payments" }).click();
    await expect(page.getByText("This payment: $750.00")).toHaveCount(2);
    await expect(overview(page)).toContainText("$1,500.00");
    await expect(page.getByText(/payments add up to/)).toBeHidden();
    await page.getByLabel("Percentage of remaining balance").first().fill("30");
    await expect(page.getByText("The payments add up to $1,200.00, but $1,500.00 remains after the deposit.")).toBeVisible();
    await page.getByLabel("Deposit amount").fill("2000");
    await expect(page.getByText("The deposit is higher than the total price.")).toBeVisible();
  });
});

test.describe("Job list and finish date", () => {
  const payload = async (page: Page, title: string) => (await savedScope(page, title))?.payload;

  test("each job shows its work area, so it does not have to be opened", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    await page.getByLabel("Work area").fill("Kitchen walls");
    await expect(page.getByRole("region", { name: "Job details" }).getByRole("button", { name: /^1 Interior painting Kitchen walls/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Move / })).toHaveCount(0);
  });

  test("jobs of an older draft can be reordered without closing the open one", async ({ page }) => {
    await openOlderDraft(page, ["Flooring", "Roofing"].map((name) => ({
      id: `work-${name}`, workTypeId: name.toLowerCase(), name, items: [], pullSubJobs: false, subJobItemIds: [],
    })));
    await goToStep(page, "Work & dates");
    await page.getByLabel("Flooring description").fill("Lay oak planks");
    await page.getByRole("button", { name: "Move Roofing up" }).click();
    await expect(page.getByLabel("Flooring description")).toHaveValue("Lay oak planks");
    await expect
      .poll(() => payload(page, "Maple Street repaint"))
      .toMatchObject({ projects: [{ name: "Roofing" }, { name: "Flooring", description: "Lay oak planks" }] });
  });

  test("a finish date is asked for only when there is one", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await goToStep(page, "Work & dates");
    const choice = page.getByRole("checkbox", { name: "Set a finish date" });
    const finish = page.getByLabel("Expected finish date");
    await expect(finish).toBeHidden();
    await choice.click();
    await finish.fill("2027-03-20");
    await expect.poll(() => payload(page, "Maple Street repaint")).toMatchObject({ scheduledEnd: "2027-03-20" });
    await goToStep(page, "Customer");
    await goToStep(page, "Work & dates");
    await expect(finish).toHaveValue("2027-03-20");
    await choice.click();
    await expect(finish).toBeHidden();
    await expect.poll(() => payload(page, "Maple Street repaint")).toMatchObject({ scheduledEnd: "" });
  });
});

test("status and delete sit beside the details and do not add a line to a row", async ({ page }) => {
  await page.goto(WORKSPACE);
  for (const title of ["Maple Street repaint", "Cedar Lane flooring"]) {
    const row = page.getByRole("listitem").filter({ hasText: title });
    const updated = (await row.getByText(/^Updated/).boundingBox())!;
    const status = (await row.getByText(/^(Draft|Ready to send)$/).boundingBox())!;
    const remove = page.getByRole("button", { name: `Delete ${title}` });
    const button = (await remove.boundingBox())!;
    expect(status.y).toBeLessThan(updated.y + updated.height);
    expect(button.y).toBeLessThan(updated.y + updated.height);
    expect(status.x).toBeGreaterThanOrEqual(updated.x + updated.width);
    expect(button.x).toBeGreaterThanOrEqual(status.x + status.width);
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
    await expect(remove).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  }
});

test.describe("Deleting a scope", () => {
  const MAPLE = "Maple Street repaint";
  const confirm = (page: Page) => page.getByRole("alertdialog").or(page.getByRole("dialog"));

  test("from the list, after a confirmation, and it stays deleted", async ({ page }) => {
    await page.goto(WORKSPACE);
    await page.getByRole("button", { name: `Delete ${MAPLE}` }).click();
    await confirm(page).getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("link", { name: MAPLE })).toBeVisible();
    await page.getByRole("button", { name: `Delete ${MAPLE}` }).click();
    await confirm(page).getByRole("button", { name: "Delete scope" }).click();
    await expect(page.getByText("Scope of work deleted")).toBeVisible();
    await expect(page.getByRole("link", { name: MAPLE })).toBeHidden();
    await page.reload();
    await expect(page.getByRole("link", { name: "Cedar Lane flooring" })).toBeVisible();
    await expect(page.getByRole("link", { name: MAPLE })).toBeHidden();
  });

  test("from the form, even with an edit that was not saved yet", async ({ page }) => {
    await openScope(page, MAPLE);
    await page.getByLabel("Last name").fill("Laneworth");
    await page.getByRole("button", { name: "Delete scope of work" }).click();
    await confirm(page).getByRole("button", { name: "Delete scope" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Scope of Work" })).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(page.getByRole("link", { name: MAPLE })).toBeHidden();
    expect(await savedScope(page, MAPLE)).toBeUndefined();
  });

  test("a sent scope cannot be deleted, and a new one has nothing to delete", async ({ page }) => {
    await page.goto(WORKSPACE);
    await expect(page.getByRole("button", { name: "Delete Cedar Lane flooring" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete Oak Avenue cabinets" })).toHaveCount(0);
    await page.getByRole("link", { name: "Oak Avenue cabinets" }).click();
    await expect(page.getByRole("button", { name: "Close", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete scope of work" })).toHaveCount(0);
    await startFromTemplate(page, "Interior painting");
    await expect(page.getByRole("button", { name: "Delete scope of work" })).toHaveCount(0);
  });
});

test.describe("One work menu for every scope", () => {
  const MAPLE = "Maple Street repaint";
  const payload = async (page: Page, title: string) => (await savedScope(page, title))?.payload;
  const menu = async (page: Page) => {
    await expect(page.getByRole("button", { name: "Add Interior painting" })).toBeVisible();
    await page.getByRole("button", { name: /^Show all 30/ }).click();
    return page.getByRole("button", { name: /^Add / }).evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));
  };

  test("new and existing scopes offer the same templates and 30 work types", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await expect(page.getByLabel("Describe the work")).toHaveValue("Prepare interior walls and apply two finish coats.");
    const existing = await menu(page);
    await page.goto(WORKSPACE);
    await page.getByRole("button", { name: "New scope of work" }).click();
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    expect(await menu(page)).toEqual(existing);
    // 3 templates, 1 saved work and 30 work types.
    expect(existing.filter((name) => name !== "Add a custom change")).toHaveLength(34);
    await page.getByLabel("Find a job").fill("sol");
    await expect(page.getByRole("button", { name: /^Add / })).toHaveCount(1);
  });

  test("a work type takes a work area and its included changes into the document", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Kitchen remodeling" }).click();
    const job = page.getByRole("region", { name: "Job details" });
    await expect(job.getByRole("button", { name: /^1 Kitchen remodeling Details missing/ })).toBeVisible();
    await page.getByLabel("Work area").fill("Main kitchen");
    await expect(job.getByRole("button", { name: /^1 Kitchen remodeling Main kitchen/ })).toBeVisible();
    await job.getByRole("checkbox", { name: "Countertops" }).click();
    await job.getByLabel("Countertops specification").fill("White quartz");
    await job.getByRole("checkbox", { name: "Appliances" }).click();
    await job.getByRole("checkbox", { name: "Appliances" }).click();
    await job.getByRole("button", { name: "Add a custom change" }).click();
    await job.getByLabel("Custom change").fill("Pantry");
    await job.getByLabel("Change details").fill("Build two shelves");
    const text = "Kitchen remodeling\nWork area: Main kitchen\nCountertops: White quartz\nPantry: Build two shelves";
    await expect
      .poll(() => payload(page, MAPLE))
      .toMatchObject({ description: `${text}\n\nPrepare interior walls and apply two finish coats.`, overrideValue: "1800" });
    await page.reload();
    await goToStep(page, "Work & dates");
    await expect(job.getByLabel("Countertops specification")).toHaveValue("White quartz");
    await expect(page.getByLabel("Scope wording · Kitchen remodeling")).toHaveValue(text);
    await goToStep(page, "Review");
    await page.getByRole("button", { name: "Create scope of work" }).click();
    await expect(page.getByRole("button", { name: "Send to customer" })).toBeVisible();
  });

  test("a document cannot be created while a work area is missing", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Roofing" }).click();
    await expect(page.getByText("Roofing: Work area is required.")).toBeVisible();
    await goToStep(page, "Review");
    await expect(page.getByRole("button", { name: "Create scope of work" })).toBeDisabled();
  });

  test("standard wording fills only what is still open", async ({ page }) => {
    await openScope(page, MAPLE);
    await goToStep(page, "Work & dates");
    await page.getByRole("button", { name: "Add Kitchen remodeling" }).click();
    const job = page.getByRole("region", { name: "Job details" });
    await job.getByRole("checkbox", { name: "Countertops" }).click();
    await job.getByLabel("Countertops specification").fill("White quartz");
    await job.getByRole("button", { name: "Auto fill standard wording" }).click();
    await expect(job.getByLabel("Countertops specification")).toHaveValue("White quartz");
    expect(await job.getByRole("checkbox", { checked: true }).count()).toBeGreaterThan(1);
  });
});

test("the PDF controls take one compact row, also with several pages", async ({ page }) => {
  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Work & dates");
  await page.getByLabel("Describe the work").fill("Prepare the walls and apply two coats. ".repeat(150));
  await goToStep(page, "Document");
  await expect(page.getByRole("button", { name: "Next PDF page" })).toBeEnabled();
  const toolbar = page.locator(".addendum-pdf-toolbar");
  const controls = await toolbar.locator("button, a").all();
  expect(controls).toHaveLength(7);
  const boxes = await Promise.all(controls.map(async (control) => (await control.boundingBox())!));
  // One row, and still a full touch height.
  expect(new Set(boxes.map((box) => Math.round(box.y + box.height / 2))).size).toBe(1);
  expect(Math.min(...boxes.map((box) => box.height))).toBeGreaterThanOrEqual(44);
  const bar = (await toolbar.boundingBox())!;
  expect(bar.height).toBeLessThanOrEqual(56);
  expect(Math.min(...boxes.map((box) => box.x))).toBeGreaterThanOrEqual(bar.x);
  expect(Math.max(...boxes.map((box) => box.x + box.width))).toBeLessThanOrEqual(bar.x + bar.width);
  await page.getByRole("button", { name: "Fit PDF to page" }).click();
  await expect(page.getByRole("button", { name: "Fit PDF to page" })).toHaveAttribute("aria-pressed", "true");
});

test("the section menu stays in view and follows the scroll", async ({ page }) => {
  await page.goto(WORKSPACE);
  const menu = page.getByRole("navigation", { name: "Scope of Work sections" });
  const current = menu.locator('[aria-current="location"]');
  await expect(page.getByRole("link", { name: "Oak Avenue cabinets" })).toBeVisible();
  await expect(current).toHaveText("Your scopes");
  for (const [link, heading] of [
    ["Defaults & assets", "Company defaults"],
    ["Templates", "Start with the right scope"],
    ["Your scopes", "Your scopes of work"],
  ]) {
    await menu.getByRole("link", { name: link }).click();
    await expect(current).toHaveText(link);
    await expect(menu).toBeInViewport({ ratio: 1 });
    // The menu must not cover the start of the section it leads to.
    const title = page.getByRole("heading", { name: heading, exact: true }).or(page.getByText(heading, { exact: true })).first();
    await expect(title).toBeInViewport({ ratio: 1 });
    await expect
      .poll(async () => (await title.boundingBox())!.y - (await menu.boundingBox())!.y - (await menu.boundingBox())!.height)
      .toBeGreaterThanOrEqual(0);
  }
  await page.getByRole("button", { name: "Edit company defaults" }).scrollIntoViewIfNeeded();
  await page.locator("#addendums-settings").evaluate((section) => section.scrollIntoView({ block: "end", behavior: "instant" }));
  await expect(current).toHaveText("Defaults & assets");
});

test.describe("Light and dark", () => {
  const app = (page: Page) => page.locator(".addendums-studio").first();
  const surface = (page: Page) => page.locator("#addendums-documents").evaluate((section) => getComputedStyle(section).backgroundColor);

  test("the choice applies everywhere and survives a refresh", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(WORKSPACE);
    const dark = page.getByRole("switch", { name: "Dark mode" });
    await expect(dark).not.toBeChecked();
    const light = await surface(page);
    await dark.click();
    await expect(dark).toBeChecked();
    expect(await surface(page)).not.toBe(light);
    await page.reload();
    await expect(dark).toBeChecked();
    // Dialogs are drawn outside the page, so they need the choice too.
    await page.getByRole("button", { name: "Delete Maple Street repaint" }).click();
    const dialog = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await expect(dialog.locator("xpath=ancestor::*[@data-studio-theme][1]")).toHaveAttribute("data-studio-theme", "dark");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("link", { name: "Maple Street repaint" }).click();
    await expectStep(page, "Customer");
    await expect(app(page)).toHaveAttribute("data-studio-theme", "dark");
  });

  test("the first visit follows the system, and a choice overrides it", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(WORKSPACE);
    const dark = page.getByRole("switch", { name: "Dark mode" });
    await expect(dark).toBeChecked();
    await dark.click();
    await expect(app(page)).toHaveAttribute("data-studio-theme", "light");
    await page.reload();
    await expect(dark).not.toBeChecked();
    await expect(app(page)).toHaveAttribute("data-studio-theme", "light");
  });

  for (const theme of ["light", "dark"] as const) {
    test(`text is readable on every screen in ${theme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(WORKSPACE);
      await expect(page.getByRole("link", { name: "Oak Avenue cabinets" })).toBeVisible();
      await expect(app(page)).toHaveAttribute("data-studio-theme", theme);
      await expect.soft.poll(() => lowContrastText(page), "workspace").toEqual([]);
      await openScope(page, "Maple Street repaint");
      for (const step of ["Customer", "Work & dates", "Payments", "Document", "Review"] as const) {
        await goToStep(page, step);
        await expect.soft.poll(() => lowContrastText(page), step).toEqual([]);
      }
    });
  }
});
