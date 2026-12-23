# For agents

- Read README.md, "What it holds to": a change that adds a score, a verdict or a guess shown as a fact is wrong here.
- Text from the web or a model is never trusted: links pass `link()`, points pass `settle()`, and Claude gets no tools but web search.
- Every change to an idea goes through `change()` in `lib/store.ts`, which reads it again first.
- The logo is drawn once, in `app/flower.ts`; `app/icon.svg` is a copy that a test holds to it.
- `pnpm check` before you say it works; after a change to `lib/think.ts`, try it on a real idea too.
