<img src="app/icon.svg" width="72" alt="">

# noguess

**No guess passes for a fact.**

A place to think an idea through, for as long as it takes. You start with a rough
thought, in any language, and go back and forth: change it, answer questions, look at
other directions, see what the web says. Every change is a version, and you can go back
to any of them and turn another way.

## What it holds to

- **The idea is the main thing.** Versions grow out of each other like branches; none is ever lost.
- **No score and no verdict.** It says what is known, what is a guess and what is worth
  finding out next. Shaping, parking, dropping or building is yours, at any time.
- **"I don't know" is an answer.** It suggests one and marks it a guess, looks it up, or
  keeps the question for later.
- **A guess never passes for a fact.** *You said* needs your own words behind it, *Found*
  needs a link the search brought back. The code checks that both are really there;
  whether they say it is for you to read. Each petal of the logo is one part of the idea:
  an outline while it is a guess, full once it is known.
- **It works alone.** When you want to build, it writes the version you are on as a
  [nomiss](https://github.com/seifelesllamseif/nomiss) map, guesses still marked as guesses.

## Run it

Needs Node 22, pnpm and [Claude Code](https://claude.com/claude-code), logged in.

```bash
pnpm install
pnpm dev      # http://127.0.0.1:3200
pnpm check    # types and tests
pnpm page     # the built page in Chrome, with a stand-in for Claude
```

Ideas are JSON files in `data/`, which git ignores; `IDEAS_DIR` puts them elsewhere.
What you write goes to Claude through your own login, and a web search sends what it
looks for. Nothing else leaves the computer.

## Where things are

| | |
|---|---|
| `lib/idea.ts` | What an idea, a version and a guess are; the checks on them |
| `lib/think.ts` | What the model is asked, and how its answer is read |
| `lib/store.ts` | The files, one change at a time |
| `lib/handover.ts` | The nomiss map |
| `lib/run.ts` | Runs Claude Code, with web search or no tools at all |
| `app/` | The page's colours and its API, for this computer only |
| `ui/` | The page: `world.tsx` is the map of versions, `version.tsx` the one you are at, `cards.tsx` what stands above the toolbar, `details.tsx` a version in full |
| `ui/film/` | The logo, and [how it turns into nomiss’s](docs/noguess-to-nomiss.mp4) |

The look is nomiss's. What others made is in [THIRD-PARTY.md](THIRD-PARTY.md).

## Not in it yet

Mockups, market numbers, outreach and branding stay in the earlier prototype. Each comes
over only once it has proved useful on real ideas.
