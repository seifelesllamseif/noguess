# Contributing

The rules for changing noguess, for people and agents alike, are in [AGENTS.md](AGENTS.md).

```bash
npm install
npm run dev      # the page while you change it, on http://127.0.0.1:3200, with ideas in data/
npm run check    # types and tests
npm run page     # builds it and opens every screen in Chrome, with a stand-in for Claude
npm start        # what you built, with ideas in data/
```

Before a pull request, `npm run check` and `npm run page` pass. The second fails on anything
that cannot be read or reached from the keyboard, on a page that jumps, on a short text that
breaks into two lines and on words that get lost. `SHOTS=<folder>` keeps a picture of every
screen, and `npm run page -- phone sharing` runs only the checks you name.

## Where things are

| | |
|---|---|
| `lib/idea.ts` | What an idea, a version and a guess are, and the checks on them |
| `lib/think.ts` | What Claude is asked, and how its answer is read |
| `lib/run.ts` | Runs Claude Code, with web search or no tools at all |
| `lib/store.ts` | The files, one change at a time |
| `lib/handover.ts` | The nomiss map, written and read |
| `lib/share.ts`, `tunnel.ts` | Who else is at an idea, the door they come in by, and the way to it from the internet |
| `lib/words.ts` | What an export says around the idea, in each language |
| `lib/local.ts` | This computer's folders, its window to pick one, and nomiss |
| `lib/cli.ts`, `server.ts`, `page.ts` | The command, what answers the page on this computer, and the page's files |
| `api/` | What the page can ask for |
| `ui/` | The page (React): `world.tsx` is the map of versions, `version.tsx` the one you are at, `cards.tsx` what stands above the toolbar, `timeline.tsx` how Claude's work shows, `details.tsx` a version in full |
| `ui/share.tsx`, `door.tsx`, `guest.tsx` | The invitation you give, the one they sign, and what they see then |
| `ui/build.tsx`, `export.tsx` | Over to nomiss, and out as a file |
| `ui/film/` | The logo, and [how it turns into nomiss's](docs/noguess-to-nomiss.mp4) |
| `test/` | One file for each part, and `page.mjs`, which opens the page in Chrome |
| `packaging/` | What a release gives npm and Homebrew |

It is kept small: CI fails when what people install passes 1 MB, and it installs nothing
beside it, so a package the page needs is a development dependency that the build takes in.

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

1. Set the version with `npm version <version> --no-git-tag-version`, and give its section
   in `CHANGELOG.md` the date, as in `## 0.1.0 (2026-01-31)`. Commit, push, and wait until
   `main` is there.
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
npm login && npm dist-tag add "noguess@$good" latest
npm deprecate "noguess@$bad" "broken: use $good"
git clone git@github.com:seifelesllamseif/homebrew-tap.git && cd homebrew-tap
git log --oneline -3 -- Formula/noguess.rb     # the bad version is the last of these
git revert --no-edit "$(git log -1 --format=%h -- Formula/noguess.rb)" && git push
```

Then revert the cause and release a new version. Leave the bad tag, and say at the top of its
release notes what was wrong.
