import { expect, test, type Page } from "@playwright/test";
import {
  continueTo,
  expectStep,
  fillScope,
  goToStep,
  openOlderDraft,
  openScope,
  pdfLines,
  savedScope,
  startFromTemplate,
  WORKSPACE,
} from "./helpers";

// Autosave runs 1.8 s after a change. Proving that nothing is saved means outwaiting it.
const LONGER_THAN_AUTOSAVE = 2500;

test.describe("B1: opening a scope must not change it", () => {
  test("a ready scope stays ready", async ({ page }) => {
    await page.goto(WORKSPACE);
    await page.getByRole("link", { name: "Cedar Lane flooring" }).click();
    await expectStep(page, "Customer");
    await page.waitForTimeout(LONGER_THAN_AUTOSAVE);
    await page.getByRole("button", { name: "Close" }).click();

    const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Cedar Lane flooring" }) });
    await expect(row.getByText("Ready to send")).toBeVisible();
    // Nothing is stored until the first save, so an untouched sample has no saved copy.
    expect((await savedScope(page, "Cedar Lane flooring"))?.revision ?? 1).toBe(1);
  });

  test("a draft keeps its own document settings", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("Scope of Work title").fill("Green draft");
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    await continueTo(page, "Payments");
    await continueTo(page, "Document");
    await page.getByRole("tab", { name: "Style" }).click();
    await page.getByRole("radio", { name: "Green" }).check({ force: true });
    await page.getByRole("tab", { name: "Content" }).click();
    await page.getByLabel("Agreement or footer note").fill("My own footer");
    await expect
      .poll(async () => (await savedScope(page, "Green draft"))?.payload)
      .toMatchObject({ documentAccent: "green", footerText: "My own footer" });
    const before = await savedScope(page, "Green draft");

    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("link", { name: "Green draft" }).click();
    await expectStep(page, "Customer");
    await page.waitForTimeout(LONGER_THAN_AUTOSAVE);

    expect(await savedScope(page, "Green draft")).toEqual(before);
    await page.getByRole("button", { name: "Step 4: Document" }).click();
    await page.getByRole("tab", { name: "Content" }).click();
    await expect(page.getByLabel("Agreement or footer note")).toHaveValue("My own footer");
  });

  test("a new scope still starts with the company defaults", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("Scope of Work title").fill("Fresh scope");
    await page.getByLabel("First name").fill("Robin");
    await expect
      .poll(async () => (await savedScope(page, "Fresh scope"))?.payload)
      .toMatchObject({ footerText: "Prepared by Harborline Renovations.", documentAccent: "blue" });
  });
});

const DANA = { title: "Dana kitchen", firstName: "Dana", email: "dana@example.test", price: "4321" };

async function saveForFutureScopes(page: Page, kind: "footer note" | "statement", options: { byDefault: boolean }) {
  await page.getByRole("button", { name: `Save ${kind} for future scopes of work` }).click();
  await page.getByLabel("Name your saved choice").fill("Shared choice");
  if (!options.byDefault) await page.getByText("Use automatically in new scopes of work").click();
  await page.getByRole("button", { name: "Save for future scopes of work", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: `Saved ${kind}` })).toBeVisible();
}

/** Puts a customer's details into the stored library, as the app did before B2 was fixed. */
async function polluteLibrary(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("julia-scope-exercise", 1);
        open.onsuccess = () => {
          const store = open.result.transaction("workspace", "readwrite").objectStore("workspace");
          const read = store.get("demo");
          read.onsuccess = () => {
            const leaked = { firstName: "Dana", email: "dana@example.test", overrideValue: "4321" };
            const { library } = read.result;
            Object.assign(library.defaults.payload, leaked);
            for (const resource of library.resources) Object.assign(resource.payload, leaked);
            const write = store.put(read.result, "demo");
            write.onsuccess = () => {
              open.result.close();
              resolve();
            };
            write.onerror = () => reject(write.error);
          };
        };
      }),
  );
}

test.describe("B2: a saved asset holds only its own content", () => {
  test("a default footer note does not carry the customer into a new scope", async ({ page }) => {
    await fillScope(page, DANA);
    await page.getByRole("tab", { name: "Content" }).click();
    await page.getByLabel("Agreement or footer note").fill("Thanks for choosing us");
    await saveForFutureScopes(page, "footer note", { byDefault: true });

    await startFromTemplate(page, "Floor installation");
    await expect(page.getByLabel("First name")).toHaveValue("");
    await expect(page.getByLabel("Email")).toHaveValue("");
    await page.getByLabel("Scope of Work title").fill("Next customer");
    await expect
      .poll(async () => (await savedScope(page, "Next customer"))?.payload.footerText)
      .toBe("Thanks for choosing us");
  });

  test("choosing a saved statement changes only the statement", async ({ page }) => {
    await fillScope(page, DANA);
    await page.getByRole("tab", { name: "Signature" }).click();
    await page.getByLabel("Your statement").fill("I approve this work");
    await saveForFutureScopes(page, "statement", { byDefault: false });

    await openScope(page, "Maple Street repaint");
    await goToStep(page, "Document");
    await page.getByRole("tab", { name: "Signature" }).click();
    await page.getByRole("combobox", { name: "Select a saved statement" }).click();
    await page.getByRole("option", { name: "Shared choice" }).click();
    await expect(page.getByLabel("Your statement")).toHaveValue("I approve this work");

    await expect
      .poll(async () => (await savedScope(page, "Maple Street repaint"))?.payload)
      .toMatchObject({ signingStatement: "I approve this work", firstName: "Avery", email: "avery@example.test" });
  });

  test("details leaked by an older save are ignored", async ({ page }) => {
    await fillScope(page, DANA);
    await page.getByRole("tab", { name: "Signature" }).click();
    await page.getByLabel("Your statement").fill("I approve this work");
    await saveForFutureScopes(page, "statement", { byDefault: true });
    await expect(page.getByText("All changes saved")).toBeVisible();
    await polluteLibrary(page);

    await startFromTemplate(page, "Floor installation");
    await expect(page.getByLabel("First name")).toHaveValue("");
    await openScope(page, "Maple Street repaint");
    await goToStep(page, "Document");
    await page.getByRole("tab", { name: "Signature" }).click();
    await page.getByRole("combobox", { name: "Select a saved statement" }).click();
    await page.getByRole("option", { name: "Shared choice" }).click();
    await expect(page.getByLabel("Your statement")).toHaveValue("I approve this work");
    await goToStep(page, "Customer");
    await expect(page.getByLabel("First name")).toHaveValue("Avery");
  });
});

test("B3: Zoom in enlarges the page and Zoom out reduces it", async ({ page }) => {
  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Document");
  const figure = page.getByRole("figure", { name: "Page 1 of 1" });
  await expect(figure).toBeVisible();
  const zoomIn = page.getByRole("button", { name: "Zoom in" });
  await expect(zoomIn).toBeEnabled();
  const width = async () => (await figure.boundingBox())!.width;

  const fitted = await width();
  await zoomIn.click();
  await expect.poll(width).toBeGreaterThan(fitted);
  for (let i = 0; i < 3; i++) await zoomIn.click();
  await expect(zoomIn).toBeDisabled();
  await expect.poll(width).toBeCloseTo(fitted * 2, -1);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(width).toBeCloseTo(fitted * 1.75, -1);
});

test.describe("B4: customer search works from the keyboard", () => {
  test("Tab reaches a result and Enter picks it", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    const search = page.getByLabel("Find a lead or customer");
    await search.fill("Robin");
    const result = page.getByRole("button", { name: /Robin Park/ });
    await expect(result).toBeVisible();
    await expect(page.getByRole("button", { name: /Avery Lane/ })).toBeHidden();
    await search.focus();
    await expect
      .poll(async () => {
        await page.keyboard.press("Tab");
        return result.evaluate((element) => element === document.activeElement);
      })
      .toBe(true);
    await page.waitForTimeout(400); // The list used to disappear 150 ms after the search lost focus.
    await page.keyboard.press("Enter");

    await expect(page.getByLabel("First name")).toHaveValue("Robin");
    await expect(page.getByLabel("First name")).toBeFocused();
  });

  test("Escape and leaving the search both close the list", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    const search = page.getByLabel("Find a lead or customer");
    const result = page.getByRole("button", { name: /Robin Park/ });
    await search.click();
    await expect(result).toBeVisible();
    await result.focus();
    await page.keyboard.press("Escape");
    await expect(result).toBeHidden();
    await expect(search).toBeFocused();
    await search.fill("Rob");
    await expect(result).toBeVisible();
    await page.getByLabel("Email").focus();
    await expect(result).toBeHidden();
  });
});

test("B5: choosing a job keeps the description that was already written", async ({ page }) => {
  await openScope(page, "Maple Street repaint");
  const written = "Prepare interior walls and apply two finish coats.";
  await goToStep(page, "Work & dates");
  await page.getByRole("button", { name: "Add Flooring" }).click();

  await expect
    .poll(async () => (await savedScope(page, "Maple Street repaint"))?.payload)
    .toMatchObject({ description: expect.stringContaining(written), projects: [{ name: "Flooring" }] });
});

test("B6: leaving with unsaved company defaults explains why and lets the manager choose", async ({ page }) => {
  await page.goto(WORKSPACE);
  await page.getByRole("button", { name: "Use Interior painting template" }).click();
  await expectStep(page, "Customer");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Edit company defaults" }).click();
  await page.getByRole("dialog").getByText("Green", { exact: true }).click();

  await page.evaluate(() => history.back());
  const warning = page.getByRole("dialog", { name: "Leave with unsaved changes?" }).or(
    page.getByRole("alertdialog", { name: "Leave with unsaved changes?" }),
  );
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Cancel" }).click();
  await expect(warning).toBeHidden();
  await expect(page.getByRole("radio", { name: "Green" })).toBeChecked();

  await page.evaluate(() => history.back());
  await warning.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL(/addendum=new/);
});

test.describe("B7: View saved PDF", () => {
  test("shows the document from the first step, ready to send", async ({ page }) => {
    await openScope(page, "Cedar Lane flooring");
    await page.getByRole("button", { name: "View saved PDF" }).click();
    await expectStep(page, "Review");
    await expect(page.getByRole("figure", { name: "Page 1 of 1" })).toBeVisible();
    await page.getByRole("button", { name: "Send to customer" }).click();
    await expect(page.getByText("Scope of Work sent to avery@example.test.")).toBeVisible();
  });

  test("an edit afterwards still requires a new PDF before sending", async ({ page }) => {
    await openScope(page, "Cedar Lane flooring");
    await page.getByRole("button", { name: "View saved PDF" }).click();
    await expect(page.getByRole("button", { name: "Send to customer" })).toBeVisible();
    await goToStep(page, "Customer");
    await page.getByLabel("Email").fill("new@example.test");
    await goToStep(page, "Review");
    await expect(page.getByRole("button", { name: "Send to customer" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Create scope of work" })).toBeVisible();
  });
});

test("B8: the finish date is never set for the manager and both dates can be cleared", async ({ page }) => {
  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Work & dates");
  await expect(page.getByText("one year later")).toBeHidden();
  const start = page.getByLabel("Expected start date");
  const finish = page.getByLabel("Expected finish date");
  const saved = async () => (await savedScope(page, "Maple Street repaint"))?.payload;

  await start.fill("2027-03-01");
  await expect.poll(saved).toMatchObject({ scheduledStart: "2027-03-01", scheduledEnd: "" });
  await page.getByRole("checkbox", { name: "Set a finish date" }).click();
  await finish.fill("2027-03-20");
  await expect.poll(saved).toMatchObject({ scheduledEnd: "2027-03-20" });
  await start.fill("");
  await finish.fill("");
  await expect.poll(saved).toMatchObject({ scheduledStart: "", scheduledEnd: "" });
});

test("B10: a press on Create scope of work is not lost to autosave", async ({ page }) => {
  await fillScope(page, DANA);
  await continueTo(page, "Review");
  const create = page.getByRole("button", { name: "Create scope of work" });
  await expect(page.getByRole("figure", { name: "Page 1 of 1" })).toBeVisible();
  await expect(create).toBeEnabled();
  await create.hover();
  // Hold the button down across the autosave, as a slow press would.
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.mouse.down();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.mouse.up();

  await expect(page.getByText("Ready to send when you are")).toBeVisible();
  expect((await savedScope(page, DANA.title))?.status).toBe("ready");
});

test("B11: a saved footer note can be chosen with the pointer", async ({ page }) => {
  await fillScope(page, DANA);
  await page.getByRole("tab", { name: "Content" }).click();
  const note = page.getByLabel("Agreement or footer note");
  await note.fill("Thanks for choosing us");
  await saveForFutureScopes(page, "footer note", { byDefault: false });

  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Document");
  await page.getByRole("tab", { name: "Content" }).click();
  await page.getByRole("combobox", { name: "Select a saved footer note" }).click();
  await page.getByRole("option", { name: "Shared choice" }).click({ timeout: 5000 });
  await expect(note).toHaveValue("Thanks for choosing us");
});

test("B12: a payment due date is a normal date field that opens a calendar", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLInputElement.prototype.showPicker = function () {
      this.dataset.pickerOpened = "true";
    };
  });
  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Payments");
  await page.getByText("One payment").click();
  const due = page.getByLabel("Due date for payment 1");
  await expect(due).toHaveAttribute("type", "date");
  expect((await due.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await due.click({ position: { x: 10, y: 10 } });
  await expect(due).toHaveAttribute("data-picker-opened", "true");
  await due.fill("2027-04-01");
  await expect
    .poll(async () => (await savedScope(page, "Maple Street repaint"))?.payload.milestones)
    .toMatchObject([{ dueDate: "2027-04-01" }]);
});

test("B17: a large logo is shown at a small fixed size", async ({ page }) => {
  await openScope(page, "Maple Street repaint");
  await goToStep(page, "Document");
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 900;
    canvas.getContext("2d")!.fillRect(0, 0, 1200, 900);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page
    .getByLabel("Upload scope of work logo")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  const logo = page.getByRole("img", { name: "Selected scope of work logo" });
  await expect(logo).toBeVisible();
  const { width, height } = (await logo.boundingBox())!;
  expect(width).toBeLessThanOrEqual(136);
  expect(height).toBeLessThanOrEqual(76);
  expect(width / height).toBeCloseTo(1200 / 900, 1);
  // The logo options stay inside the settings panel, also on a phone.
  const overflow = await page.locator(".addendum-logo-editor").evaluate((card) => {
    const edge = card.closest(".addendum-document-settings")!.getBoundingClientRect().right;
    const visible = [...card.querySelectorAll("*")].filter((element) => element.getClientRects().length > 0);
    return Math.max(...visible.map((element) => element.getBoundingClientRect().right - edge));
  });
  expect(overflow).toBeLessThanOrEqual(1);
});

test.describe("B18: saved work can be added and is visibly added", () => {
  const wording = "Cover floors and protect adjacent rooms before starting work.";

  test("in the current editor", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("Scope of Work title").fill("Saved work");
    await page.getByLabel("First name").fill("Avery");
    await continueTo(page, "Work & dates");
    await page.getByRole("button", { name: "Add Site protection" }).click();
    // The mark is on the pressed button, so it is seen without scrolling.
    await expect(page.getByRole("button", { name: "Add Site protection, added once" })).toBeInViewport();
    await page.getByRole("region", { name: "Job details" }).getByRole("button", { name: /^2 Site protection/ }).click();
    await expect(page.getByLabel("Scope wording · Site protection")).toHaveValue(new RegExp(wording));
    await page.getByPlaceholder("Find a job").fill("roof");
    await expect(page.getByRole("button", { name: /^Add Site protection/ })).toBeHidden();
  });

  test("in an older draft that already has jobs", async ({ page }) => {
    await openOlderDraft(page, [
      { id: "work-1", workTypeId: "flooring", name: "Flooring", description: "Lay oak planks", items: [], pullSubJobs: false, subJobItemIds: [] },
    ]);
    await goToStep(page, "Work & dates");
    const saved = page.getByRole("button", { name: "Site protection", exact: true }).and(page.locator("[aria-pressed]"));
    await saved.click();
    await expect(saved).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await savedScope(page, "Maple Street repaint"))?.payload.projects).toMatchObject([
      { name: "Flooring", description: "Lay oak planks" },
      { name: "Site protection", description: wording },
    ]);
    await page.reload();
    await goToStep(page, "Work & dates");
    await expect(saved).toHaveAttribute("aria-pressed", "true");
    await saved.click();
    await expect(saved).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(saved).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("The customer's PDF", () => {
  const wording = "Prepare the hallway walls.\nApply two finish coats.\n\n• Protect the floors";

  test("B19: keeps each line of the wording on its own line", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await goToStep(page, "Work & dates");
    await page.getByLabel("Describe the work").fill(wording);
    await continueTo(page, "Payments");
    await continueTo(page, "Document");
    const expected = expect.arrayContaining(["Prepare the hallway walls.", "Apply two finish coats.", "• Protect the floors", "$1,800.00"]);
    await expect.poll(() => pdfLines(page)).toEqual(expected);
    await continueTo(page, "Review");
    await page.getByRole("button", { name: "Create scope of work" }).click();
    await expect(page.getByText("Ready to send when you are")).toBeVisible();
    await expect.poll(() => pdfLines(page)).toEqual(expected);
    // The saved scope keeps the wording as it was written.
    expect((await savedScope(page, "Maple Street repaint"))?.payload).toMatchObject({ description: wording, overrideValue: "1800" });
    await page.getByRole("button", { name: "Send to customer" }).click();
    await expect(page.getByText("This scope of work was sent.")).toBeVisible();
    await page.getByRole("button", { name: "View saved PDF" }).click();
    await expect.poll(() => pdfLines(page)).toEqual(expected);
  });

  test("B20: shows the job site when it is not the customer's address", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await expect(page.getByLabel("First name")).toBeVisible();
    await page.getByRole("switch", { name: "Job site is the customer's address" }).click();
    await page.getByLabel("Job site address").fill("9 Harbor Road");
    await page.getByLabel("City").last().fill("Boston");
    await goToStep(page, "Document");
    await expect.poll(() => pdfLines(page)).toContain("Job site: 9 Harbor Road, Boston");
    await goToStep(page, "Customer");
    await page.getByRole("switch", { name: "Job site is the customer's address" }).click();
    await goToStep(page, "Document");
    await expect.poll(async () => (await pdfLines(page)).join("\n")).not.toContain("Job site");
  });

  test("keeps job prices, items and the choice of what to show", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    await page.getByLabel("Work area").fill("Hallway");
    await page.getByRole("button", { name: "Add Floor installation" }).click();
    await continueTo(page, "Payments");
    await page.getByLabel("Price for Interior painting").fill("1200.50");
    await page.getByLabel("Price for Floor installation").fill("800");
    await continueTo(page, "Document");
    await expect.poll(() => pdfLines(page)).toEqual(expect.arrayContaining(["Interior painting", "Floor installation", "$2,000.50"]));
  });
});

test.describe("B21: Review shows what is agreed and what blocks sending", () => {
  test("the total price and the deposit", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await goToStep(page, "Payments");
    await page.getByRole("tab", { name: "Add a deposit" }).click();
    await page.getByLabel("Deposit amount").fill("500");
    await goToStep(page, "Review");
    const summary = page.getByRole("complementary", { name: "Scope of Work summary" });
    await expect(summary.getByText("$1,800.00")).toBeVisible();
    await expect(summary.getByText(/Deposit: \$500\.00/)).toBeVisible();
  });

  test("a missing email is explained and can be fixed from there", async ({ page }) => {
    await openScope(page, "Maple Street repaint");
    await page.getByLabel("Email").fill("");
    await goToStep(page, "Review");
    const reason = page.getByText("Add a customer email to send this scope.");
    await expect(reason).toBeInViewport();
    await page.getByRole("button", { name: "Create scope of work" }).click();
    await expect(page.getByText("Scope of Work created.")).toBeVisible();
    await expect(page.getByText("Ready to send when you are")).toBeHidden();
    await expect(reason).toBeInViewport();
    await page.getByRole("button", { name: "Add customer email" }).click();
    await expect(page.getByLabel("Email")).toBeFocused();
    await page.getByLabel("Email").fill("avery@example.test");
    await goToStep(page, "Review");
    await expect(reason).toBeHidden();
    await page.getByRole("button", { name: "Create scope of work" }).click();
    await page.getByRole("button", { name: "Send to customer" }).click();
    await expect(page.getByText("Scope of Work sent to avery@example.test.")).toBeVisible();
  });
});
