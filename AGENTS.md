# For agents

noguess holds an idea and its versions, and says of every line whether it is known. Read
[docs/usage.md](docs/usage.md) for what it does and CONTRIBUTING.md for where things are.

- A change that adds a score, a verdict or a guess shown as a fact is wrong here. "I don't know" stays an answer, and nothing the person said is ever lost.
- Text from the web, a guest or a model is never trusted: links pass `link()`, points pass `settle()`, and Claude gets web search or no tools at all.
- Every change to an idea goes through `change()` in `lib/store.ts`, which reads it again first. An idea an earlier version saved still opens.
- A guest gets only what `view()` in `lib/share.ts` gives them, and can ask only what `handle()` there names. What is said on the internet about an idea waits in `heard` until the person takes it.
- The page on this computer starts programs and writes files: nothing of it answers without the key, and nothing says the key but the link.
- The page looks and moves as nomiss's does: take a part, an icon or a motion from `ui/parts`, `ui/icons.tsx`, `ui/motion.ts` or from nomiss before you draw one. What it says in a few words stays on one line, on a phone too. Nothing opens over a panel or a dialog. No hint lines, and never a path to type or a command to copy where a press can do it.
- The logo is drawn once, in `ui/film/flower.ts`; `ui/icon.svg` is a copy that a test holds to it.
- `npm run check` before you say it works. After a change to the page, `npm run page` too, with `SHOTS=<folder>`, and look at the pictures: light, dark, and on a phone. After a change to `lib/think.ts`, try it on a real idea.
- It installs nothing beside itself: what the page needs is a development dependency the build takes in, and what others made goes into THIRD-PARTY.md.
- A change a person would notice gets a line in CHANGELOG.md under the next version, in plain words with a bold lead. What the README and docs/ say holds after it.
- Never push to `main`: a push goes to `next`, and `main` follows by itself when CI is green (CONTRIBUTING.md, Pushing). Look at the run, and fix a red one first.
- A release, a tag and anything on npm or in the Homebrew tap waits for the owner's word.
