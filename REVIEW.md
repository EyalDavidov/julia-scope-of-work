# QA review

## Product decisions and assumptions

- **Company defaults apply to new scopes only.** The UI copy contradicts itself on this. Existing drafts keep their own document settings, because the brief says saved drafts and settings survive refresh.
- **No automatic finish date.** The Dates step says that choosing a start date sets the finish date one year later, but the code does not do this. One year does not suit a renovation scope, so the sentence will be removed and the finish date stays manual.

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

## Open issues

### Job site address is missing from the client PDF

- **Status:** open, found by reading the code, not yet reproduced. Revisit after all bug fixes are done and all tests pass.
- **Steps:** in Customer, turn off "Job site is the customer's address", enter a different job site address, then open the PDF preview.
- **Expected:** the PDF shows the job site address.
- **Observed in code:** `renderPdf` in `julia-exercise-kit/demo/pdf.js` prints only the customer address and never reads the `workAddress` fields.
- **Impact:** the client may approve a document that does not say where the work takes place.
- **Why it is deferred:** the cause is in the bundled dependency, while the brief directs edits to `ScopeOfWork.tsx` and `styles.css`.

### B10. "Create scope of work" can ignore a click

- **Status:** open, not fixed. Found while stabilizing `tests/flow.spec.ts`.
- **Steps:** change a detail, go straight to Review, and press "Create scope of work" about 1.8 seconds after the change, as autosave starts.
- **Expected:** the document is created, or the screen says why it has to wait.
- **Observed:** autosave disables the button between press and release, so the click is lost with no message. In a timed sweep at 1440x900 with a 100 ms press, 2 of 32 attempts lost a click that started on an enabled button.
- **Impact:** the manager believes the document was created and has to notice that nothing happened.
- **Cause, from the recorded event order:** the button is disabled while autosaving, and stays disabled for about 350 ms more while the preview regenerates. The preview also regenerates on entering Review, after the button was enabled for about 10 ms.
- **Test note:** the flow test waits for autosave and the preview before clicking, so it does not cover this issue.

## Deferred decisions and improvement ideas

Not bugs, and not part of the current fixes. Decide at the end, or hand over as suggestions to the company.

### I1. Undo the changes made since a scope was opened

- **Problem:** autosave stores every change, so there is no way back from a mistake once it is saved.
- **Idea:** keep a copy of the scope as it was when opened, and let the manager return to it. Autosave stays as it is.
- **Option A:** ask on every Close whether to keep the changes or go back. Hard to miss, but it interrupts every close.
- **Option B:** close at once and show "Changes saved · Undo" on the workspace. Does not interrupt, but is easier to miss.
- **Open questions:** going back is also a save, so a Ready scope would become Draft. A new scope has no earlier version, and the API has no delete. The copy is lost on refresh.
- **Status:** deferred, no option chosen.
