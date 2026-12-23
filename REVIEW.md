# QA review

## What was tested

| How | Where | What |
|---|---|---|
| Automated browser (Chromium) | 1440x900 and 390x844 with touch | 134 Playwright checks: the full flow, every fixed bug that has a test, and the redesign |
| By hand, by the author | A real phone, on the deployed site | The full flow once: template, customer, work, price, PDF, send and refresh. Also typing with the keyboard open, the bottom bar, "Open PDF" and dark mode. Everything worked |

- **Interactions covered:** choosing a template or a blank scope, reopening and deleting drafts, customer search by keyboard, adding, ordering and removing jobs with Undo, dates, prices, deposit and schedule, logo and saved notes, zoom, creating and sending the PDF, refresh, and leaving with unsaved changes.
- **Where the full suite passed:** the development server, a production build from a fresh clone, and the deployed site.
- **Retested one by one by hand:** B1 only. The other fixes were retested in the automated browser, and by hand only as far as the phone pass above reached them.
- **Not tested:** a full keyboard-only pass, a screen reader, and browsers other than Chromium in the automated tests.
- **One unexplained failure:** the PDF controls test failed once in a full run. It then passed 30 repeated runs and every full run since.

Bugs are numbered in the order they were found. B9 was a work item, not a bug.

## Product decisions and assumptions

- **Company defaults apply to new scopes only.** The original UI text contradicted itself on this. Existing drafts keep their own document settings, because the brief says saved drafts and settings survive refresh.
- **No automatic finish date.** The Dates step said that choosing a start date sets the finish date one year later, but the code did not do this. One year does not suit a renovation scope, so the sentence was corrected and the finish date stays manual.
- **One "Save & close" replaces "Save draft" and "Close".** Autosave already stores drafts. If the save fails, the scope stays open and offers Retry.
- **Work & dates is one page.** Jobs, details, wording and dates are together, without inner steps. All jobs are chosen first and their details come below.
- **"Replace scope" was removed.** Removing a job and adding another does the same, and a removed job can be restored with Undo.
- **A blank scope can be written freely.** Before, a scope with no template had no text field. This was a gap in the flow, not a regression.
- **Payments is one page.** Price, method, deposit and schedule are together, with a summary always at the side, or at the top on a phone. The inner "Review" tab was removed because the wizard has its own Review step.
- **A schedule that does not add up is a notice, not an error.** Terms may still be under discussion, so the manager can continue.
- **Draft and Ready scopes can be deleted, sent ones cannot.** The customer already has a sent document, and the API treats it as read-only. Deleting asks for confirmation because it cannot be undone.
- **Deleting goes to the local store directly.** The exercise API has no delete. The code is one small function, `deleteScope`, that checks the status and revision. A real product needs a server endpoint for it.
- **A finish date is asked for only when there is one.** Clearing the "Set a finish date" checkbox also clears the stored date.
- **One work menu for every scope.** Before, a new scope offered only the 3 company templates, while an existing sample offered 30 work types, because the two are saved in different formats. Now both offer the templates and the 30 work types, and every job has a required work area.
- **Jobs chosen from the work types are saved in the template format.** Wording, prices and the PDF then have one source. The alternative, keeping both formats in one scope, would give two sources for each.
- **Older drafts that already have jobs keep their previous editor**, without a work area field. Converting them could change wording or prices that were already agreed.
- **Pressing a job always adds one.** The same job may be needed in two areas. Removing is done from the job itself, with Undo.
- **PDF controls take one row.** On a phone the controls are icons with accessible names, and the row went from 117px to 53px. Each control is still 44px high. Below 390px, a document with several pages uses two rows.
- **Workspace sections alternate light and dark gray, with a line between them.** Three gradually darker grays were tried first, and the change between neighbours was too small to notice.
- **The section menu stays at the top and marks the section being read**, also on a phone.
- **Light and dark mode.** The kit already had a dark theme, so the switch turns it on instead of adding a second one. The first visit follows the system, and a choice is kept in this browser. The PDF stays white, because it is the customer's document. On a dark system the page can show the light theme for a moment while loading, because the server does not know the choice.
- **Text contrast is tested at 4.5:1** on the workspace and all five steps, in both themes. Not covered: dialogs, placeholders inside text fields, and disabled controls.

## Fixed bugs

### B1. Opening a saved scope changes it

- **Status:** fixed and retested.
- **Steps, A:** open the "Cedar Lane flooring" sample (Ready to send), change nothing, wait 3 seconds, press Close.
- **Steps, B:** in a new scope, choose the Green accent and write a custom footer note. Wait for "All changes saved", close, then open the scope again.
- **Expected:** A stays "Ready to send". B keeps Green and the custom footer.
- **Observed:** A became "Draft". B went back to Blue and the company footer. Both were saved without any edit.
- **User impact:** the manager silently loses document choices, and a scope that was ready to send must be created again.
- **Root cause:** an effect in `AddendumWizard` applied the company defaults each time a scope opened, without checking whether it was already saved. Autosave then stored the result, and any saved edit returns a scope to Draft.
- **Failing test:** `tests/bugs.spec.ts`, "B1: opening a scope must not change it". Before the fix, the ready-scope and draft tests failed at both sizes. The test that new scopes still get company defaults passed.
- **Fix:** removed the effect. New scopes already receive the defaults in their initial state. Also corrected the settings text that said defaults apply to existing drafts.
- **Rerun:** all 10 tests in the suite passed at 1440x900 and 390x844, the B1 tests passed 30 of 30 repeated runs, and the type check passed.
- **Checked by:** reproduced by hand by the author and in an automated browser by Claude. Claude reviewed the diff and found no important issues. The author retested by hand after the fix and confirmed it works.
- **Limit:** settings that were already overwritten cannot be restored.

### Shared checks for B2 to B8, B10 and B11

- **Tests:** `tests/bugs.spec.ts`, one or more per bug, named by its number. At 1440x900 each bug's test failed before the fix because of the bug itself. For B2, the test of older leaked data also failed.
- **Rerun:** the full suite (36 tests across 1440x900 and 390x844) passed three times in a row, 108 of 108. Type check passed.
- **Checked by:** Claude, in an automated browser, plus a review of the diff.

### B2. A saved asset carries customer details into other scopes

- **Steps:** in a scope with a customer and a price, save a footer note or signing statement for future scopes. Then start a new scope, or choose the saved item in another draft.
- **Expected:** only the note or statement is reused.
- **Observed:** a new scope opened with the previous customer's name and email. Choosing the item in an existing draft replaced its customer and price.
- **Impact:** one customer's details reach another, and a document can go to the wrong address.
- **Root cause:** the whole scope payload was saved as the asset, and copied back when chosen or used as a default.
- **Fix:** an allow-list of fields per asset type, applied on save and on use. Reading company defaults is filtered too, so assets saved before the fix are safe.
- **Limit:** scopes already overwritten by this bug are not repaired.

### B3. Zoom in makes the PDF smaller

- **Steps:** open Document or Review and press + in the PDF preview.
- **Expected:** the page grows, up to 200%.
- **Observed:** the page shrank from 725 to 544 px wide.
- **Impact:** the manager cannot enlarge the document to check it.
- **Root cause:** the + button used the same calculation as the − button.
- **Fix:** + adds 25%, up to 200%.

### B4. Customer search results cannot be reached by keyboard

- **Steps:** focus the customer search and press Tab to reach a result.
- **Expected:** results can be reached and chosen with Enter.
- **Observed:** the list disappeared 150 ms after focus left the search field.
- **Impact:** keyboard users must retype a customer who already exists.
- **Root cause:** a timer closed the list on every blur, even when focus moved into the list.
- **Fix:** the search and its results are one focus area. The list closes when focus leaves it or on Escape. After a choice, focus moves to First name.

### B5. Choosing a job deletes the existing description

- **Steps:** open "Maple Street repaint", go to Work & dates and choose Flooring.
- **Expected:** the job is added and the written description stays.
- **Observed:** the description was replaced by generated text, and autosave stored it.
- **Impact:** wording agreed with the customer is lost.
- **Root cause:** only text edited in the current format was marked as written by a person. Older drafts have no such mark.
- **Fix:** a description that the selected jobs did not generate is treated as the manager's own and kept.

### B6. Unsaved company defaults block navigation without a message

- **Steps:** change something in "Edit company defaults" and press the browser's Back button.
- **Expected:** a warning with a choice to stay or leave.
- **Observed:** nothing happened.
- **Impact:** the app looks frozen.
- **Root cause:** the settings screen used the navigation guard but never rendered its dialog.
- **Fix:** render the dialog, above the settings dialog.

### B7. "View saved PDF" shows nothing on the first steps

- **Steps:** open "Cedar Lane flooring" and press "View saved PDF" on Customer.
- **Expected:** the saved PDF opens.
- **Observed:** nothing visible happened.
- **Impact:** the manager cannot check or send a finished document without creating it again.
- **Root cause:** the PDF was loaded, but only Document and Review display it.
- **Fix:** the button opens Review with the saved PDF, ready to send. Any later edit still requires a new PDF, and a test covers this.

### B8. Wrong text about the finish date, and no way to clear it

- **Steps:** open Work & dates, Dates. Read the note, choose a finish date, then try to remove it.
- **Expected:** the text matches the behavior, and both dates can be cleared.
- **Observed:** the note promised a finish date one year after the start, which never happened. The finish date had no way to clear it.
- **Impact:** the manager expects a date that is not there, or keeps one that is wrong.
- **Root cause:** outdated text, and a date picker used without its clear option.
- **Fix:** corrected the text. Both dates now use the same native field, which can be cleared.

### B10. "Create scope of work" can ignore a click

- **Steps:** change a detail, go straight to Review, and press the button as autosave runs, about 1.8 seconds after the change.
- **Expected:** the document is created.
- **Observed:** the press was lost with no message. In a timed sweep, 2 of 32 presses of 100 ms were lost although the button was enabled when pressed.
- **Impact:** the manager believes the document was created.
- **Root cause:** autosave and the preview refresh disabled the button between press and release.
- **Fix:** the button stays enabled. A press is remembered, shows "Creating scope of work…", and runs once saving and the preview finish. Real blockers, such as missing details, still disable it.
- **Test note:** before the fix the test failed in 4 of 5 runs, because the bug depends on timing.

### B11. Saved footer notes cannot be chosen with a mouse or touch

- **Steps:** save a footer note, open another scope, go to Document, Content, and open "Select a saved footer note".
- **Expected:** the saved notes are visible and can be chosen.
- **Observed:** the list opened behind the text field below it, which received the clicks.
- **Impact:** saved notes cannot be reused.
- **Root cause:** only this list was rendered inside the form instead of above the page (`portal`).
- **Fix:** render it above the page, like the other lists.

### Shared checks for B12 to B14

- **Found by:** the author, by hand. Claude confirmed B12 and B13 in an automated browser, and B14 first by reading the code.
- **Tests:** B12 in `tests/bugs.spec.ts`; B13 and B14 in `tests/design.spec.ts`. The B12 and B13 tests failed before the fix. The first B14 test failed for a wrong locator, so B14 has no confirmed failing run.
- **Rerun:** the full suite passed at 1440x900 and 390x844, 60 of 60. Type check passed.
- **Checked by:** Claude, in an automated browser, plus a review of the diff.

### B12. The payment due date is not a usable date field

- **Steps:** Payments, Deposit & schedule, One payment, then open "Due date".
- **Expected:** a normal field that opens a calendar.
- **Observed:** a 96x22 px unstyled button. Its calendar opened as one long row over the form.
- **Impact:** a due date is hard to set, above all on a phone.
- **Root cause:** the bundled date picker has no styles in the package.
- **Fix:** all scope dates share one native date field. A click anywhere on it opens the calendar.

### B13. A scope opens only from its title text

- **Steps:** in "Your scopes of work", click a row beside the title.
- **Expected:** the scope opens.
- **Observed:** nothing happened.
- **Impact:** the list seems broken, and the title is a 21 px touch target.
- **Root cause:** the link's layer covers the row, but the bundled styles turn off its clicks (`pointer-events: none`).
- **Fix:** the layer receives clicks. It is still one real link, so keyboard and opening in a new tab work.

### B14. "Decide later" jumps to the next payment section

- **Steps:** Payments, Payment method, choose "Decide later".
- **Expected:** the choice is marked and the manager stays in place, as with the other choices.
- **Observed:** the page moved to Deposit & schedule.
- **Impact:** the manager loses their place and cannot see what was chosen.
- **Root cause:** this option alone called the navigation function.
- **Fix:** it only sets the choice.

### B15. Choosing a job moves the page and the list

- **Found by:** the author, by hand. Confirmed by Claude in an automated browser.
- **Steps:** open "Maple Street repaint", Work & dates, and choose Flooring, then Roofing.
- **Expected:** several jobs can be chosen one after the other.
- **Observed:** each choice opened the job's form and scrolled to it. The chosen job also moved to the top of the list, so the others changed place.
- **Impact:** choosing several jobs means scrolling back each time, and it is easy to press the wrong one.
- **Root cause:** choosing a job also opened and scrolled to its details, and the list was sorted by selection.
- **Failing test:** `tests/design.spec.ts`, "Work & dates is one page". Its first seven tests failed before the change. An eighth covers a fault found in review: Undo restored a job without its price.
- **Fix:** choosing only chooses, and the list order is fixed. Details open from a separate list below.
- **Rerun:** the full suite passed at 1440x900 and 390x844, 76 of 76. Type check passed.
- **Data check:** the same edits were made before and after the change, on an older draft and on a template scope. The saved values were identical at both sizes.
- **Checked by:** Claude, in an automated browser, plus a review of the diff.

### B16. A saved total price cannot be changed

- **Steps:** open "Maple Street repaint" and go to Payments.
- **Expected:** the $1,800 total can be edited.
- **Observed:** the total was shown as text only. A scope without jobs had no price field at all.
- **Impact:** the manager cannot correct a price, or price a scope written as free text.
- **Root cause:** only job prices had a field. The single total is supported by the data and the PDF, but nothing edited it.
- **Failing test:** `tests/design.spec.ts`, "Payments is one page". All four tests failed before the change.
- **Fix:** a Total price field, shown until a job has its own price.
- **Rerun:** the full suite passed at 1440x900 and 390x844, 84 of 84. Type check passed.
- **Data check:** the same method, deposit and schedule were entered before and after the change, with a single total and with a job price. The saved values were identical at both sizes.
- **Checked by:** Claude, in an automated browser, plus a review of the diff.

### B17. An uploaded logo covers the page

- **Steps:** in Document, upload a large logo, for example 1200x900.
- **Expected:** a small preview of the logo next to its options.
- **Observed:** the logo appeared at its full size and covered the options and the live preview. On a phone the options were also cut off on the right. The PDF itself was correct.
- **Impact:** the manager cannot reach the other document options after adding a logo.
- **Root cause:** the kit limits the preview size only inside its own dialogs, not in the wizard. On a phone, the settings column also had no minimum width of zero, so its widest option stretched it 64px too far.
- **Fix:** a fixed 136x76 frame that keeps the logo's proportions, and a settings column that cannot outgrow the screen.
- **Tests:** the size check failed at 1440x900 before the fix. The overflow check failed at 390x844 without its own fix, and both pass now.
- **Checked by:** reported by the author. Claude reproduced and retested it in an automated browser.

### B18. Choosing saved work seems to do nothing

- **Steps:** in Work & dates, choose "Site protection" in "Reuse saved work".
- **Expected:** the job is added, and the manager can see it.
- **Observed:** in an older draft that already has jobs, nothing was added. In the current editor the job was added below the visible screen without a message, so pressing again added it twice.
- **Impact:** wording is missing from the scope, or appears in it twice.
- **Root cause:** the older editor only accepted saved wording with bulleted lines and silently ignored anything else. In the current editor, the dropdown went back to empty and nothing on screen changed.
- **Fix:** saved work is a button next to the other jobs, with the same mark after a press. Plain wording becomes the job's description. Alternative: keep the dropdown and add a message, a smaller change, but a list with one choice stays.
- **Behaviour change:** saved work is now always its own job. The older editor used to merge bulleted wording into a selected job of the same type. The sample has no such saved work.
- **Tests:** both editors, at both sizes. They failed before the fix, because the buttons did not exist, and pass now. The original behaviour was reproduced separately in an automated browser.
- **Checked by:** reported by the author. Claude reproduced and retested it in an automated browser.

### B19. Line breaks disappear in the client PDF

- **Steps:** write a description of several lines in Work & dates, then open Document.
- **Expected:** each line starts on its own line.
- **Observed:** all lines run together as one paragraph.
- **Impact:** a job's work area and its included changes are hard to tell apart, and this text is what the customer approves.
- **Root cause:** `renderPdf` in `julia-exercise-kit/demo/pdf.js` replaces every character the font does not know with a space before it splits the text into lines. The line break is one of those characters.
- **Fix:** the bundled dependency is unchanged. `documentPayload` makes a copy of the scope for the document only, with each line as its own work item, because the renderer draws every item on its own line. The preview, the created PDF and the sent PDF all use it. The saved scope keeps the original text.
- **Trade-off:** a workaround on our side, not a repair of the renderer. A PDF made elsewhere from the saved scope, such as by a real server, would still need the renderer fixed. The alternative is patching the dependency, which a new version could silently undo.
- **Still open:** line breaks inside the signing statement and the footer text, which the renderer draws on their own.

### B20. The job site address is missing from the client PDF

- **Steps:** in Customer, turn off "Job site is the customer's address", enter 9 Harbor Road, Boston, then open Document.
- **Expected:** the PDF shows the job site address.
- **Observed:** it shows only the customer's address.
- **Impact:** the customer may approve a document that does not say where the work takes place.
- **Root cause:** `renderPdf` never reads the `workAddress` fields.
- **Fix:** `documentPayload` puts "Job site: …" first in the work section, only when the site differs.

### B21. Review does not show the price or why sending is blocked

- **Steps:** open a scope with a price and no customer email, go to Review and create the PDF.
- **Expected:** the price is part of the summary, and the page says what is missing.
- **Observed:** no price or deposit in the summary. After creating the PDF, "Send to customer" was disabled without a reason, next to "Send to your customer" and "Ready to send when you are".
- **Impact:** the manager cannot check the amount next to the PDF, and gets stuck one step before sending.
- **Fix:** the summary shows the total price, payment method and deposit. Without an email, the bottom bar says so from the start, and after creating the PDF its button leads to the email field.
- **Decision:** creating a PDF without an email is still allowed, for printing or sharing by hand. Blocking it would be simpler, but takes that away.

B19 to B21 have tests at 1440x900 and 390x844 that failed before the fixes and pass now. The PDF tests read the text of the PDF itself. **Checked by:** Claude, in an automated browser.

## Open issues

### Refreshing in the instant a new scope is first saved opens an empty form

- **Status:** open, low severity. Seen 3 times in about 60 automated runs, never by hand.
- **Observed:** if the page reloads after the first save but before the address changes from `new` to the scope's id, an empty new scope opens.
- **Impact:** confusing, but nothing is lost. The draft is in the list.
- **Next step:** create the id before the first save, so the address is right from the start.

### Payment terms are raw values in the client PDF

- **Status:** open, found by reading the code.
- **Observed in code:** `renderPdf` in `julia-exercise-kit/demo/pdf.js` prints the stored method (`cash`, `loan`, `split`) and the deposit without a currency.
- **Impact:** the customer reads "split" instead of a clear payment term.
- **Why it is deferred:** the cause is in the bundled dependency. `documentPayload` in `ScopeOfWork.tsx` could rename the method before drawing, as it does for the work lines.

## Improvement idea

Not a bug, and not part of this submission.

### I1. Undo the changes made since a scope was opened

- **Problem:** autosave stores every change, so there is no way back from a mistake once it is saved.
- **Idea:** keep a copy of the scope as it was when opened, and let the manager return to it. Autosave stays as it is.
- **Option A:** ask on every Close whether to keep the changes or go back. Hard to miss, but it interrupts every close.
- **Option B:** close at once and show "Changes saved · Undo" on the workspace. Does not interrupt, but is easier to miss.
- **Open questions:** going back is also a save, so a Ready scope would become Draft. A new scope has no earlier version. The copy is lost on refresh.
- **Status:** deferred, no option chosen.
