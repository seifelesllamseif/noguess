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
- **It works alone.** You need not build anything, nor use nomiss, and nothing of noguess shows
  in what you export.

## What it does with others

- **Share.** One link, for whoever gets it. They write their own name and see the version you
  are on with its guesses: not your own words, the other versions or what somebody else said.
  They can call a guess right, say what is true instead, or tell you what they think. It waits
  under your idea until you work it in. Remove someone and that link is over, so they cannot
  come back by it; the others stay. The link leads to this computer through
  `cloudflared` if it is installed, else through `ssh`, and is over when noguess stops.
- **Export.** Markdown, PDF, PNG or SVG, under your idea's own name. When the idea is not in
  English it first asks which language you want: as it is, one language, or two beside each other.
- **[nomiss](https://github.com/seifelesllamseif/nomiss).** *Build it* writes the version you are
  on as a nomiss map in a folder you pick, guesses still marked as guesses, and opens it there.
  *Bring in from nomiss* does the reverse: a project's map becomes an idea to rethink, and what
  you change goes back to its map as a task.

## Run it

Needs Node 22, pnpm and [Claude Code](https://claude.com/claude-code), logged in.

```bash
pnpm install
pnpm build && pnpm start    # http://127.0.0.1:3200
pnpm dev                    # the same, while you change its code
pnpm check                  # types and tests
pnpm page                   # the built page in Chrome, with a stand-in for Claude
```

Ideas are JSON files in `data/`, which git ignores; `IDEAS_DIR` puts them elsewhere.

What leaves the computer: what you write goes to Claude through your own login, and a web search
sends what it looks for. While you share an idea, what its guests see and say passes through
Cloudflare or Pinggy, whichever carries the link, and someone who signs as `@name` or with an
email address gets their picture from GitHub or Gravatar. Nothing else does.

## Where things are

| | |
|---|---|
| `lib/idea.ts` | What an idea, a version and a guess are; the checks on them |
| `lib/think.ts` | What the model is asked, and how its answer is read |
| `lib/store.ts` | The files, one change at a time |
| `lib/handover.ts` | The nomiss map, written and read |
| `lib/run.ts` | Runs Claude Code, with web search or no tools at all |
| `lib/share.ts` | Who else is at an idea, and the door they come in by: a server of its own, with nothing behind it but that idea |
| `lib/tunnel.ts` | The way to that door from the internet |
| `lib/words.ts` | What an export says around the idea, in each language |
| `lib/local.ts` | This computer's folders, its window to pick one, and nomiss |
| `app/` | The page's colours and its API, for this computer only |
| `ui/` | The page: `world.tsx` is the map of versions, `version.tsx` the one you are at, `cards.tsx` what stands above the toolbar, `timeline.tsx` how the AI's work shows, `details.tsx` a version in full |
| `ui/share.tsx`, `door.tsx`, `guest.tsx` | The invitation you give, the one they sign, and what they see then |
| `ui/build.tsx`, `export.tsx` | Over to nomiss, and out as a file |
| `ui/film/` | The logo, and [how it turns into nomiss’s](docs/noguess-to-nomiss.mp4) |

The look is nomiss's. What others made is in [THIRD-PARTY.md](THIRD-PARTY.md).

## Not in it yet

Mockups, market numbers, outreach and branding stay in the earlier prototype. Each comes
over only once it has proved useful on real ideas.
