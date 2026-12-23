# Scope of Work redesign

My submission for the Julia AI frontend and QA exercise. A project manager prepares a renovation scope on a laptop, returns to it on a phone, and sends the client a PDF.

**Live demo:** https://julia-scope-of-work-production.up.railway.app. Data stays in each browser, so a scope made on a laptop does not appear on a phone.

QA notes, fixed bugs and open issues are in [REVIEW.md](REVIEW.md).

## Run it

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open the local URL that Next.js prints. Everything runs in the browser, with no credentials or backend. To start over with the sample data, clear the site data for that URL.

To run the checks:

```sh
npx playwright install chromium   # once
npm test                          # 1440x900 and 390x844
npm run typecheck
```

The tests use the app on port 3000, and start it if it is not running.

## What changed for the manager

- **Which scope is this?** Every step shows the scope's title, customer, status and whether changes are saved.
- **What is next?** The steps stay at the top and one main action stays at the bottom, on desktop and phone.
- **How do I go back?** Any step already reached is one press away, and Review links to each part it summarizes.
- **Work & dates and Payments are one page each.** Their inner steps and extra "next" buttons are gone.
- **The workspace starts with recent scopes**, so a draft can be reopened on a phone without scrolling past the templates.
- **The client PDF** keeps the line breaks of the work description and shows the job site address.
- **Review** shows the price and explains when a missing email prevents sending.

I also added a light and dark mode, and drafts can be deleted.

## Main design trade-off

I kept the five-step wizard instead of building one editing page with the PDF always beside it.

The wizard guides someone through a new scope, fits a phone, and keeps the existing saving and sending logic. The cost is that a small correction may need a move between steps. Direct access to every reached step and the edit links in Review reduce that cost. A single page would make corrections faster, but it needs a new state and navigation model, with more risk of breaking saved drafts.

## Elapsed time

About 3.5 hours, which is over the 2 hour limit. I chose to continue past it to fix more of the bugs and finish the redesign.

## What I would tackle next

1. **Payment terms in the PDF.** The payment method still prints as a stored value such as "split", and the deposit has no currency.
2. **PDF rendering at its source.** The line break and job site fixes prepare the data in `ScopeOfWork.tsx`, because the renderer is in the bundled dependency. The renderer should handle both itself. Line breaks in the signing statement and footer are still lost.
3. **A full keyboard-only and screen reader pass.** Single interactions are tested by keyboard, but not the whole flow.
4. **Document on a phone.** A switch between the options and the preview, instead of scrolling between them.
5. **Dependencies.** `npm audit` reports known issues in the supplied versions, including Next.js. I left the versions as received, because an upgrade needs its own testing.

## AI tools

I used Claude Code throughout: to read the code, find and reproduce bugs, write most of the code and tests, review changes, and draft this file and `REVIEW.md`. I chose the direction, decided between the proposed approaches, reported problems I found while using the app, and approved the changes before they were committed.

`REVIEW.md` says for each fix whether it was checked by an automated browser or by hand.
