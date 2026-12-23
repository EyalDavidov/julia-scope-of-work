# QA review

## Product decisions and assumptions

- **Company defaults apply to new scopes only.** The UI copy contradicts itself on this. Existing drafts keep their own document settings, because the brief says saved drafts and settings survive refresh.
- **No automatic finish date.** The Dates step says that choosing a start date sets the finish date one year later, but the code does not do this. One year does not suit a renovation scope, so the sentence will be removed and the finish date stays manual.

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
