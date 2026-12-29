# For agents

noguess holds an idea and its versions, and says of every line whether it is known. Read
[docs/usage.md](docs/usage.md) for what it does and CONTRIBUTING.md for where things are.

- A verdict, a score that a model gives and a guess shown as a fact are wrong here. The one score there is says how full the flower is: `score()` in `src/idea.rs` and `ui/src/idea.ts` counts it from the lines, both held to the cases in `ui/test/score.json`, and the page shows how. "I don't know" stays an answer, and nothing the person said is ever lost, but with an idea they delete themselves.
- The way to a score has an end: up to three questions, one search, and nothing goes on by itself after it. No question comes twice, and what is pressed again asks the AI again only once something has changed, or on another day.
- Text from the web, a guest or a model is never trusted: links pass `link()`, points pass `settle()`, a page is opened only in `src/web.rs`, and Claude gets web search or no tools at all.
- Every change to an idea goes through `change()` in `src/store.rs`, which reads it again first. An idea an earlier version saved still opens.
- A guest gets only what `view()` in `src/share.rs` gives them, and can ask only what `handle()` there names. What is said on the internet about an idea waits in `heard` until the person takes it.
- The page on this computer starts programs and writes files: nothing of it answers without the key, and nothing says the key but the link.
- The page looks and moves as nomiss's does: take a part, an icon or a motion from `ui/src/parts`, `ui/src/icons.tsx`, `ui/src/motion.ts` or from nomiss before you draw one. What it says in a few words stays on one line, on a phone too. Nothing opens over a panel or a dialog. One press makes one sound (`ui/src/sound.ts`), and most need no line for it: a button's role says which. That file, `ui/src/ties.ts`, `ui/src/bloom.tsx` and those of Nod (`ui/src/mascot.ts`, `acts.ts`, `dots.ts`, `mascot.css`) are the same in nomiss, so change them there too. No hint lines, and never a path to type or a command to copy where a press can do it.
- The logo is drawn once, in `ui/src/film/flower.ts`; `ui/icon.svg` is a copy that a test holds to it.
- `cargo test` and `cargo clippy --all-targets -- -D warnings` pass before you say it works. After a change in `ui/`, run `npm test` and `npm run build` there, commit `ui/dist/`, then `cargo build` and `npm run check` in `ui/` with `SHOTS=<folder>`, and look at the pictures: light, dark, and on a phone. After a change to `src/think.rs`, try it on a real idea.
- It is one small program with nothing beside it, and CI holds it to about 1 MB: a crate or a package has to be worth its size. What others made goes into THIRD-PARTY.md.
- A change a person would notice gets a line in CHANGELOG.md under the next version, in plain words with a bold lead. What the README and docs/ say holds after it.
- Never push to `main`: a push goes to `next`, and `main` follows by itself when CI is green (CONTRIBUTING.md, Pushing). Look at the run, and fix a red one first.
- A release, a tag and anything on npm or in the Homebrew tap waits for the owner's word.
