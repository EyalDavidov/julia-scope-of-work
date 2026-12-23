# Working rules

- Do not change code until I have approved the approach.
- One task at a time, in a small change. Always say which task we are on.
- Use our code to explain the React, Next.js and TypeScript concepts I need to understand and be able to explain.
- For every significant decision, present an alternative and the trade-off.
- Never claim something was tested if it was not.
- Commit only with my approval.

# Bug workflow

1. Explain the bug, its impact, and how I can reproduce it by hand: steps, expected, observed. Stop.
2. I reproduce it myself and approve working on it. If I cannot reproduce it, do not fix it; find out why together.
3. Present the root cause, the recommended fix, an alternative with its trade-off, and any doubts. Stop until I approve the approach.
4. Write a failing test, make a small fix, rerun that test, then run the whole suite.
5. Code review the diff and handle the findings.
6. Record it in the QA notes (`REVIEW.md`): steps, expected, observed, user impact, root cause, failing test, fix, rerun, and who checked what.
7. I retest by hand and approve the commit. Only then move to the next bug.

# Commands

- `npm run dev`: start the app on port 3000
- `npm test`: Playwright tests at 1440x900 and 390x844
- `npm run typecheck`: TypeScript check
