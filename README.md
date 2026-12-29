<p align="center">
  <a href="https://github.com/seifelesllamseif/noguess">
    <img src="docs/assets/banner.png" alt="noguess: no guess passes for a fact" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://github.com/seifelesllamseif/noguess/actions/workflows/next.yml"><img alt="CI" src="https://github.com/seifelesllamseif/noguess/actions/workflows/next.yml/badge.svg?branch=next" /></a>
  <a href="https://www.npmjs.com/package/noguess-cli"><img alt="npm version" src="https://img.shields.io/npm/v/noguess-cli?style=flat-square" /></a>
  <a href="https://github.com/seifelesllamseif/noguess/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/seifelesllamseif/noguess?style=flat-square" /></a>
  <a href="https://www.npmjs.com/package/noguess-cli"><img alt="npm downloads a month" src="https://img.shields.io/npm/dm/noguess-cli?style=flat-square" /></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square" /></a>
  <br>
  <a href="docs/install.md"><img alt="Works with Claude Code" src="https://img.shields.io/badge/works%20with-Claude%20Code-555?style=flat-square" /></a>
  <a href="docs/install.md"><img alt="Runs on macOS and Linux" src="https://img.shields.io/badge/runs%20on-macOS%20%7C%20Linux-555?style=flat-square" /></a>
</p>

**Tell an AI your idea, and what it knows and what it makes up come back in the same
voice. noguess keeps the two apart, and it is code that checks, not the AI.**

You want neighbours to lend each other tools. "People in one building trust each other",
an assistant writes, and from then on it is part of the plan. Nobody said so and nobody
looked it up. In noguess that line is marked as a guess, and stays one until you settle it.
Try it with the idea you keep thinking about, as roughly as you have it and in any language:

```bash
npx noguess-cli
```

It gives you a link to open in your browser, and needs [Claude Code](https://claude.com/claude-code),
logged in.

<p align="center">
  <img src="docs/assets/demo.webp" alt="An idea is typed in, and its words fly to their place beside a flower of six petals, which shows what is known of it and what is only a guess. The dot under the flower thinks, reads, writes and smiles. One guess is called right and its petal fills. Of three directions one is pulled into place, and the idea grows through five versions. Lena opens the link on a phone, signs and answers the last guess, and the answer lands on the page. The flower is full, and folds into the star of nomiss" width="100%">
</p>

## From an idea to its score, and on from there

noguess is for the time before there is a project. Write your idea and press **Score it**. It
sorts what you said from what is still a guess, asks you up to three questions while it searches
the web, and ends at a score with what to do next. From there you go where you like: change the
idea, look at other ways, try it for real or build it. Each change is a version that grows out
of the one before, and you can go back to any of them and turn another way.

**Each line says where it comes from.** It is yours when your own words are behind it, and
found when the page behind its link says so: noguess opens it and looks. All else is a guess:
call it right, put it right, or leave it one. "I don't know" is an answer too.

**The score is counted, not given.** No AI rates your idea. Its score, from 0 to 100, is how full
its flower is. Your own word fills a petal a little, a web page or someone else more, and what
people really did the most: they paid, they came, they tried it. What speaks against the idea takes
from that, and a guess fills nothing. Under 40 it is still shaky, from 40 it is worth a real try,
and from 60 it is ready to build. All three ways on are open to you at any score.

**Can it be copied overnight?** An AI builds an app in a night, so noguess plays that night through:
somebody takes your idea to one, with a single prompt. What they still lack in the morning is what
is hard to copy about it, or nothing, and then you know that too.

**Why now?** A law, a price, a new tool, somebody who asks for just this: noguess looks for what is
new in the last year, and shows what lifts your idea and what lets it down. Then you can go along with it.

**There are ways to find out.** noguess makes a sum of the idea, from what it costs to start to how
many people there are, and you pull its numbers to see which of them it hangs on. And it finds the
smallest thing to try out there, with what would show you are wrong written down before you begin.

**The flower shows how much is known.** Its six petals are the problem, who it is for, what it
is, what they use today, why they would switch and what must be true, and its stem is what is hard
to copy. Each is an outline while it is a guess, and fills with what is known. Nod, the cat under
it, shows what the AI is doing, and does not mind being poked.

| noguess is | noguess is not |
|---|---|
| what is known, and what is still a guess | an AI that rates your idea |
| versions that branch, with none lost | a chat to scroll back through |
| yours to shape, park, drop or build | a plan with dates, or a business-plan template |
| files on your own computer | a service, or one more account |

## Light on your machine and your plan

- **One small program.** Under 0.8 MB to download, about 1 MB on disk with its page in it, and
  2 MB of memory while it runs. It needs no runtime and no packages.
- **Small answers.** An answer reads about 2,000 tokens, writes about 1,000 and takes about
  eight seconds. The way from an idea to its score is the large one, for its web search: about
  130,000 tokens and a minute.
  [What it uses, measured](docs/usage.md#what-it-uses).
- **Claude cannot reach your files.** noguess runs the Claude Code you have, through your own
  login, with web search or no tools at all and none of your settings.

## Quick start

1. **Install.** On macOS or Linux:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/seifelesllamseif/noguess/main/packaging/install.sh | sh
   ```

   Or `npm install -g noguess-cli`. Homebrew and the rest are in [docs/install.md](docs/install.md).

2. **Start it** and open the link it prints:

   ```bash
   noguess
   ```

3. **Write your idea** and press **Score it**. Answer its questions, or say "I don't know",
   and the score is there in a minute or two. Or turn on **Auto** and leave: it goes there by
   itself.

<details>
<summary><strong>Want your AI to do the install?</strong></summary>

Paste this into Claude Code or any agent that can run commands:

```text
Install noguess (https://github.com/seifelesllamseif/noguess): on macOS run
`brew install seifelesllamseif/tap/noguess`, on Linux `npm install -g noguess-cli`.
It needs Claude Code: check that `claude --version` answers. Then start `noguess`
in the background and give me the whole link it prints, with what comes after the #.
```

</details>

## Showing it to someone

Press **Share** and send the link. They sign with their own name, see the version you are at
with its guesses, and say which are right and what is true instead. What they say waits until
you work it in. [How it works](docs/usage.md#sharing-it).

## When it is time to build

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/to-nomiss-dark.webp">
    <img src="docs/assets/to-nomiss-light.webp" alt="The flower of noguess folds in and opens as the star of nomiss" width="480">
  </picture>
</p>

**Build it** writes a short brief first: the smallest first version, what is not in it, and how
you see that it works. Then it hands the version you are at to
[nomiss](https://github.com/seifelesllamseif/nomiss), which keeps what a project has decided from
idea to retirement: each guess goes over as something to confirm. A new idea **From nomiss** goes
the other way and makes one of a project's map. You need neither: an idea also goes out as a PDF, a
picture or Markdown, with nothing of noguess in it.

## Docs

→ **[Using noguess](docs/usage.md)**: what the page does, what counts as known, sharing, exports, nomiss, what it uses<br>
→ **[Install, update, uninstall](docs/install.md)**: every way to install it, and how to remove it cleanly<br>
→ **[Security](SECURITY.md)**: what it contacts, and its known limits<br>
→ **[Changelog](CHANGELOG.md)**: what changed in each release

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Everyone here follows the
[code of conduct](CODE_OF_CONDUCT.md). Report security problems privately, as
[SECURITY.md](SECURITY.md) says, not in an issue.

## License

[MIT](LICENSE). What it holds of other people's work, with their licences: [THIRD-PARTY.md](THIRD-PARTY.md).
