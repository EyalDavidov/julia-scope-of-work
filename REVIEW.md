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
