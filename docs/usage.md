# Using noguess

What the page does, what counts as known, sharing, exports, going on with nomiss, and
what it uses. Back to the [README](../README.md).

## Starting it

```bash
noguess
```

It prints a link to open in your browser, and runs until you press Ctrl-C. The key at the
end of the link lets the page in. Your browser keeps it, so the address without it works
from then on, and it stays the same when you start noguess again. **Stop noguess**, in the
search (`⌘K`), ends it from the page.

| Option | What it does |
|---|---|
| `<folder>` | The folder of a project with a [nomiss](#going-on-with-nomiss) map: the page opens on the idea behind it |
| `--port <n>` | The port to try first, else 6410. If it is in use, noguess takes the next free one |
| `-V`, `--version` | Prints the version |
| `-h`, `--help` | Prints the options |

One noguess runs for one folder of ideas. Start a second, and it says where the first is.

## Thinking an idea through

Write the idea as roughly as you have it, in any language, and press Enter. Shift and Enter
begin a new line. Or take one of the cards behind the bar: **Your notes** reads a text file,
**From nomiss** begins with a project you have, and **An example** shows how rough it may be.

noguess sorts what you said from what is still a guess and shows it as a flower. Each of its six
petals is a part of the idea: the problem, who it is for, what it is, what they use today,
why they would switch and what must be true. A petal is an outline while its part is a
guess, and full once it is known. Press one to read its lines, each with where it comes
from. **That's right** settles a guess, and pressed again it takes that back; **Not quite**
lets you say what is true instead.

Nod, the cat under the flower, does what the AI does: he thinks, searches, reads and writes.
When you are new here he shows you once where it goes on, as a mouse with his name on it.
He is glad when there is an answer or a new version, and says nothing about the idea by that.
Pet him, give him a high five when he holds up a paw, carry him off or throw him: he goes back to
his flower. In Settings he is a cat, a dot with a face, or only a dot that stays still.

Then press **Space**, or the button it stands on, for whatever comes next. noguess goes from
one thing to the next: each guess, each question, your answers worked in, a web search, what
it found. The card shows one at a time.

- **1**, **2** and **3** pick an answer, and Enter calls a guess right.
- **I don't know** is an answer too: the AI takes the likeliest one as a guess and looks for
  it with the next web search.
- **Skip** leaves it open, and a guess you skip stays one. Hold Space for a moment and you see
  Skip fill up; a tap skips nothing.
- Escape closes what is open, and it stays closed until you press Space again.

Turn on **Auto** and the AI goes on by itself, and waits where only you can answer. It asks
twice and searches twice at most, and never hands over to nomiss by itself. On an older version
it waits until you go on from there. **Stop** ends what it is doing and turns Auto off.

You can also go your own way, in any order and as often as you like. What you can do hangs on
wires around the idea, and goes back behind it while a guess or a question is open. In a small
window it is under the three dots of the bar.

- **Change it.** Press the part you would change, there or on the flower, and write what it
  should be, or let the AI show you three other ways for that part alone. Without a part, say
  what you would change in your own words.
- **Ask me.** The few questions whose answers would change the idea most, starting from its
  guesses. Pick an answer or write your own.
- **Directions.** Three other ways it could go, one of them bold, each with what it would
  cost you. Press one to turn it over and read the whole of it. Pull its handle to go that way.
- **Web.** What does this already, what speaks for the idea, what speaks against it and
  what nobody seems to do yet. noguess then opens the pages itself: each find has its link,
  the words of that page which show it and how old the page is, or says **not checked**.
  **Work it in** puts right what the search shows to be wrong. It takes back nothing you
  said, and what it leaves out comes first under **Web**, what speaks against the idea
  before the rest. **Search again** looks anew once the idea has changed.
- **Build it.** Hands it to [nomiss](#going-on-with-nomiss), or gives you [a PDF](#exporting-it).

There is no score and no verdict. An idea is **Shaping**, **Parked**, **Dropped** or
**Building** because you say so, and a dropped one is kept too.

## What counts as known

| A line says | It means | Checked in code |
|---|---|---|
| **You said** | It is in your own words | The words it stands on are in what you wrote |
| **Lena said** | Someone you shared the idea with said it | The same, in their words |
| **Its map says** | It came with a project from nomiss | The same, in the words of its map |
| the name of a site | A web search found it | The words it stands on are on that page |
| **A guess** | Nobody said or found it yet, or the AI only concludes it from a page | What does not pass the checks above ends up here |

A line keeps the words it stands on, yours or those of the page. The check is that they are
really there. Whether they say what the line says, and whether the page is right, is for you
to read.

A find is **not checked** when noguess could not see it on its page. Some sites refuse every
program that is no browser, some want a login, a PDF is not read, and without `curl` on your
computer no page is. What rests on such a find stays a guess, and so does a line that only
says something is not known. Open the link, and call it right yourself.

## Versions

Every change is a version that grows out of the one you were at. They branch across the
map: press one to go there, change it, and a new branch starts. None is overwritten.

Wires that leave the same version run through a tie. Drag it where it suits you: the wires
come along. Hold Shift and draw a line across some wires to tie those too, and double-click
a tie to take it off. Your browser keeps them the way you left them.

Opened large, with the button in its corner, a version shows all it holds: its guesses, what
to find out next, its directions, what the web said, your own words so far, what changed
since any other version, and how many tokens Claude used for it.

## Sharing it

Press **Share**, then **Copy link**, and send it. Whoever opens it signs with a name and
sees the version you are at with its guesses, what was found and what is still open. They
can call a guess right, say what is true instead, or tell you what they think of all of it.
They do not see what you wrote word for word, the other versions, your other ideas or what
somebody else said.

What they say waits under your idea, with their name on it, until you press **Work them
in** or **Let them go**.

Under the link is who has access. Press what someone can do to have them only look, or to
remove them. That ends the link too, so that they cannot come back by it: the others stay,
and the next link you copy is a new one. Fifty people fit at one idea.

The link leads to your own computer and works while noguess runs there. With `cloudflared`
installed it goes through Cloudflare: you get the first link once its new address is known
everywhere, which can take two minutes and goes on when you close the panel. Without it, or when
it fails, noguess uses `ssh` and Pinggy: at once, but it stops after an hour, at the time the
ticket says, shows a page of theirs first and has your internet address in it. Neither needs an
account.

## Exporting it

**Save as PDF**, **Download as PNG** or **as SVG**, or **Copy as Markdown**, under your idea's own
name and with nothing of noguess in it. **More options** has any version, two of them beside
each other, and the legend.

A PDF is made by the Chrome, Edge, Brave or Chromium on your computer, without a window, and
comes down like any file. With none of them there, the print window of your browser opens, and
you save it as a PDF from that.

When an idea is not in English, the first export asks which language you want: as it is,
all of it in the idea's language, in English, both beside each other, or another one from a
list. What was put into a language once is kept.

## Going on with nomiss

[nomiss](https://github.com/seifelesllamseif/nomiss) keeps what a software project has
decided, from idea to retirement, in the project's own folder.

**Build it**, **With nomiss**, writes the version you are at as such a map, in a new folder
beside your last project or in one you choose. What is known goes in with where it comes from, and each guess
becomes a task to confirm it: no step counts as decided. **Open in nomiss** runs
`nomiss init` and `nomiss serve` there and shows the map. If nomiss is not on this
computer, one press installs it from npm first.

Hand a later version over and the map is not written again: each step it changes gets a task
that says what the idea says now. A new idea **From nomiss** goes the other way and
makes one of a project's map, to think it over. So does `noguess .` in the project's folder. Bring
the same project in again and you get the same idea, with a new version if its map says
something new. **Unlink**, beside the project in **Build it**, lets go of it: nothing in the project
changes, and handing the idea over there again, or bringing the project in, links them anew.

## What it uses

Each answer is a call of its own to Claude, through the login you have: it is told the idea
and what is known of it, and nothing else. Measured on short ideas: the first look, **Web**
and what it said worked in once each with 0.1.2, the others twice each before that.

| | Tokens in | Tokens out | Time |
|---|---|---|---|
| The first look at an idea | 1,600 | 730 | 6 s |
| **Change it**, or answers worked in | 2,200 | 400 | 4 to 6 s |
| **Ask me** | 1,700 | 310 | 4 to 5 s |
| **Directions** | 1,800 | 570 | 6 s |
| **Web** | 184,000 | 3,600 | 41 s |
| What the web said worked in | 3,300 | 2,100 | 16 s |

On a Claude plan they count towards what the plan allows; with an API key Anthropic bills them.
A web search is the large one: Claude is asked for eight searches, ten at the most, and reads
what they bring back. This one made ten, and 137,000 of its tokens are those of the smaller
model that does the searching. Your own numbers are in the window of a version: the tokens it
took, and under **Web** how many searches the last one made and what they took.

A longer idea with more said about it takes more each time, but what does not change is not
written again: a change gives back only the lines it touches.

## Keys

| | |
|---|---|
| Search, or do anything the page can do | `⌘K` |
| Change it | `C` |
| Back a version, and on again | `⌘Z`, `⇧⌘Z` |
| See everything, this version, 100% | `⇧1`, `⇧2`, `⇧0` |
| Zoom | pinch, `⌘` and scroll, `+`, `-` |
| Tie wires, untie them | `⇧` and drag, double-click |
| Sidebar | `⌘B` |

On Linux, `Ctrl` stands for `⌘`, and `Ctrl Y` goes on again. Help, below in the sidebar, has them too.

## Sounds

What you do makes a quiet sound: one for each press, and a note higher for each thing that comes after
another, such as the petals of the flower and the steps of the AI. Settings has a switch for it, and four
kinds to choose from. Alerts are apart from that: they tell you that something is done, asks you or failed
while you look elsewhere, by sound, by notification or both, and are off until you want them.

## Your files

Each idea is one JSON file in `~/.noguess`. Copy the folder to keep a second one or to take
your ideas to another computer. To delete an idea for good, delete its file: its name is at
the end of the page's address, after the `#`.

## Environment variables

| Name | What it sets |
|---|---|
| `NOGUESS_DIR` | Where your ideas are, else `~/.noguess` |
| `NOGUESS_PORT` | The port to try first, as `--port` does |
| `CLAUDE_BIN` | Where Claude Code is, if `claude` is not on your `PATH` |
