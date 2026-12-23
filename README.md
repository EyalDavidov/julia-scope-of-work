# Julia AI | Frontend engineering and QA exercise

The starter is Julia AI’s Scope of Work workspace, extracted into a standalone Next.js and TypeScript project. Use Node.js 22.13 or newer. Run `npm ci`, then `npm run dev`, and open the local URL printed by Next.js. You can install dependencies before starting the timer. From first opening the workspace, you have **2 hours total**, including QA notes and your recording.

A project manager assembles a renovation scope on a laptop, then revisits it on a phone at the job site. Try the workflow end to end. Start with a project template, choose a fictional customer, adjust work and dates, review payment and document settings, and prepare the client PDF. Sending simulates delivery in this browser. Saved drafts and settings survive refresh. You can also start a blank scope or reopen a sample.

**Redesign the full Scope of Work flow in the supplied app.** Start at the workspace where the manager chooses a template or reopens a draft. Carry the redesign through Customer, Work & dates, Payments, Document, and Review, including the client PDF preview and simulated send. On both desktop and phone, make it easy to see which scope you’re editing, what to do next, and how to go back and change a detail. Support touch and keyboard use throughout.

We intentionally introduced bugs in the starter. Explore the workflow, reproduce the issues you find, and fix them. Retest each fix using the same steps. If time runs short, prioritize by user impact and record any open issues in `REVIEW.md`.

The Scope of Work UI is in `ScopeOfWork.tsx`. Start with `AddendumsWorkspace` for the landing page and `AddendumWizard` for the five steps. The file also contains the step panels, template picker, and PDF viewer. Edit `ScopeOfWork.tsx` for the workflow and `styles.css` for styling. Shared controls, baseline styles, and fixtures are bundled in a local dependency. Fictional templates, customers and documents run locally, with no credentials or backend setup.

## Use the 2 hours

A suggested split is 15 minutes to try the starter, 65 to redesign and implement, 25 to exercise your changes, and 15 to write up and record. Stop at 2 hours and submit what you have. Use your judgment about where to spend the most time. It’s fine to submit unfinished work when the timer ends. Questions are welcome by reply email. For small ambiguities, make a judgment and tell us your assumption.

## What to send

Reply to the invitation email with a repository link and a viewable recording link. A private repository shared with the sender is fine. Include your source and commit as you work.

1. **README.** Give launch instructions, your main design trade-off, elapsed time, and what you would tackle next. AI tools are welcome. Say which tools you used and where, or say that you worked without them.
2. **QA notes.** In a short `REVIEW.md`, record the interactions and viewport sizes you actually tried. For any issue you observed, include steps, expected and observed behavior, user impact, and whether you fixed and retested it. A concise set of observations is enough.
3. **Loom walkthrough.** Record your screen and voice in one unedited take. Aim for 3–5 minutes. Loom or another screen recorder is fine. Walk us through one scope from template selection to client preview and simulated send. Show how the flow works on desktop and at phone width. Explain what you prioritized in the 2 hours, why it mattered to the manager, and anything you didn’t finish. Show one QA check you performed and its result.

We’ll assess how easily the manager can complete the workflow, how well the layout responds, the clarity of your code, and the evidence behind your QA conclusions. We’ll give you feedback regardless of the outcome.

Your code stays yours and is used only to evaluate your application. Your submission and recording may be reviewed by our team and a professional evaluator bound by confidentiality. We do not share them with other candidates. We delete them within three months after the process ends.
