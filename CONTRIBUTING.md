# Contributing

The rules for changing noguess, for people and agents alike, are in [AGENTS.md](AGENTS.md).

```bash
cargo test
cargo clippy --all-targets -- -D warnings
NOGUESS_DIR=data cargo run     # with ideas in data/, so your own stay out of it

cd ui && npm install
npm run dev      # the page while you change it, in front of the noguess that runs: its link with 3200 for the port
npm test         # what the page works out by itself
npm run build    # into ui/dist, which is committed and goes into the program
npm run check    # after cargo build: opens every screen in Chrome, with a stand-in for Claude
```

Before a pull request, all of them pass. The last fails on anything that cannot be read or
reached from the keyboard, on a page that jumps, on a short text that breaks into two lines and
on words that get lost. `SHOTS=<folder>` keeps a picture of every screen, and
`npm run check phone sharing` runs only the checks you name.

## Where things are

| | |
|---|---|
| `src/idea.rs` | What an idea, a version and a guess are, and the checks on them |
| `src/think.rs`, `act.rs` | What Claude is asked, how its answer is read, and what becomes of it |
| `src/run.rs` | Runs Claude Code, with web search or no tools at all, and every other program |
| `src/web.rs` | Opens the pages a search found, and looks for the words a find stands on |
| `src/store.rs` | The files, one change at a time |
| `src/handover.rs` | The nomiss map, written and read |
| `src/share.rs`, `tunnel.rs` | Who else is at an idea, the door they come in by, and the way to it from the internet |
| `src/local.rs` | This computer's folders, its window to pick one, and nomiss |
| `src/main.rs`, `server.rs`, `http.rs`, `page.rs` | The command, what answers the page on this computer, and the page's files |
| `tests/` | One file for each part, each test with a noguess of its own and a stand-in for every program it may start |
| `ui/src/` | The page (React): `world.tsx` is the map of versions, `version.tsx` the one you are at, `cards.tsx` what stands above the toolbar, `timeline.tsx` how Claude's work shows, `details.tsx` a version in full |
| `ui/src/share.tsx`, `door.tsx`, `guest.tsx` | The invitation you give, the one they sign, and what they see then |
| `ui/src/build.tsx`, `export.tsx`, `words.ts` | Over to nomiss, out as a file, and what an export says around the idea in each language |
| `ui/src/next.ts`, `step.tsx`, `forward.tsx` | What an idea needs next, how it stands on the card, and the button, Space and Auto that lead there |
| `ui/src/sum.ts`, `seeds.tsx`, `numbers.tsx` | What the numbers of an idea come to, the pictures of that, for the PDF too, and how they are shown and pulled |
| `ui/src/copycat.tsx`, `try.tsx`, `brief.tsx` | The night somebody copies the idea, what there is to try out, and what is built first |
| `ui/src/score.tsx` | The score of an idea, how far it is on the way there, and what to do with it then: `score()` in `idea.ts` counts it, which `src/idea.rs` has too |
| `ui/src/mascot.ts`, `acts.ts`, `dots.ts`, `mascot.css` | Nod: how he is drawn and moves, all he can do as a cat and as a dot, and where on the page he belongs. nomiss has the same files |
| `ui/src/ties.ts`, `sound.ts` | The cable ties on the wires, and what is heard. nomiss has the same two files |
| `ui/src/film/` | The logo, and [how it turns into nomiss's](README.md#when-it-is-time-to-build) |
| `ui/test/`, `ui/check.mjs` | What the page works out, and the page itself in Chrome |
| `packaging/` | What a release uses: `build.sh` for the program people download, the install script, npm and Homebrew |

It is kept small: CI builds the program as a release does and fails when it passes 1 MB, or 1.25 MB on
Linux, where it carries a C library of its own. `packaging/build.sh` makes the Linux one on a Mac too.

## What stays stable

The command and its options, the environment variables in
[docs/usage.md](docs/usage.md#environment-variables), and your ideas: a later noguess reads
the files of an earlier one, without asking for anything. A release that breaks one of them
raises the second number of the version while noguess is at 0.x, and says so first in its
changelog section, with what to do instead. All else may change in any release.

## Pushing

Nothing is pushed to `main`. A push goes to `next`, CI runs there, and `main` moves to it by
itself once every check is green. Once in each clone:

```sh
git config remote.origin.push refs/heads/main:refs/heads/next
```

`git push` then does it. When CI fails, push the fix the same way.

## Release

1. Set the version in `Cargo.toml`, and give its section in `CHANGELOG.md` the date, as in
   `## 0.1.0 (2026-01-31)`. `cargo build`, commit, push, and wait until `main` is there.
2. `git tag v<version> && git push origin v<version>`. The release workflow runs CI again,
   publishes to GitHub, npm and Homebrew, and installs the result from both.

A release that stopped halfway: **Re-run failed jobs** on its run, never all jobs, since the
files are made once and everything that names them goes by those. When the code has to change
first and the `release` job has not run, move the tag to the fixed commit; after it has,
release the next version.

## A bad release

New installs get the last good version back first, then everyone gets a fix.

```sh
bad=0.1.1 good=0.1.0   # the real versions
gh release edit "v$good" --latest
npm login && npm dist-tag add "noguess-cli@$good" latest
npm deprecate "noguess-cli@$bad" "broken: use $good"
git clone git@github.com:seifelesllamseif/homebrew-tap.git && cd homebrew-tap
git log --oneline -3 -- Formula/noguess.rb     # the bad version is the last of these
git revert --no-edit "$(git log -1 --format=%h -- Formula/noguess.rb)" && git push
```

Then revert the cause and release a new version. Leave the bad tag, and say at the top of its
release notes what was wrong.
