# For agents

- Read README.md, "What it holds to": a change that adds a score, a verdict or a guess shown as a fact is wrong here.
- Text from the web or a model is never trusted: links pass `link()`, points pass `settle()`, and Claude gets no tools but web search.
- Every change to an idea goes through `change()` in `lib/store.ts`, which reads it again first.
- A guest gets only what `view()` in `lib/share.ts` gives them, and can ask only what `handle()` there names. What is said on the internet about an idea waits in `heard` until the person takes it.
- What the page says in a few words stays on one line, on a phone too: `pnpm page` fails on two.
- The logo is drawn once, in `ui/film/flower.ts`; `app/icon.svg` is a copy that a test holds to it.
- The page looks and moves as nomiss's does: take a part, an icon or a motion from `ui/parts`, `ui/icons.tsx`, `ui/motion.ts` or from nomiss before you draw one. After a change to it, `pnpm page`; `SHOTS=<folder>` keeps a picture of every screen, light, dark and on a phone. Look at them.
- `pnpm check` before you say it works; after a change to `lib/think.ts`, try it on a real idea too.
