# Using noguess

What the page does, what counts as known, sharing, exports, going on with nomiss, and
what it uses. Back to the [README](../README.md).

## Starting it

```bash
noguess
```

It prints a link to open in your browser, and runs until you press Ctrl-C, or the stop button
at the top right of the page. The page begins with your ideas: open one, or write a new one.
Start it inside a project with a [nomiss](#going-on-with-nomiss) map, and it opens the idea
behind that project.
The key at the end of the link lets the page in. Your browser keeps it, so the address without
it works from then on, and it stays the same when you start noguess again.

| Option | What it does |
|---|---|
| `<folder>` | The folder of another project: the page opens on the idea behind that one |
| `--port <n>` | The port to try first, else 6410. If it is in use, noguess takes the next free one |
| `-V`, `--version` | Prints the version |
| `-h`, `--help` | Prints the options |

One noguess runs for one folder of ideas. Start a second, and it says where the first is.

## From an idea to its score

Write the idea as roughly as you have it, in any language, and press **Score it** or Enter. Shift
and Enter begin a new line. Or take one of the cards behind the bar: **Your notes** reads a text
file, **From nomiss** begins with a project you have, and **An example** shows how rough it may be.

Then it goes one way, with an end:

1. It reads your idea and sorts what you said from what is still a guess.
2. It asks you up to three questions, those that only you can answer, and searches the web
   meanwhile. A bar shows how many are left.
3. It weighs up what you said and what it found, and shows [the score](#the-score) with what to
   do next.

| Score | What it says | What fits then |
|---|---|---|
| Under 40 | Still shaky | **Other ways** |
| 40 to 59 | Worth a real try | **Try it for real** |
| 60 and up | Ready to build | **Build it** |

What fits is filled in black, on the score and beside the idea, and **Space** begins it. The other
two are open to you at any score. After that nothing goes on by itself, and no question comes twice.

- **1**, **2** and **3** pick an answer. Or write your own.
- **I don't know** is an answer too: the AI takes the likeliest one as a guess and looks for it.
  Hold Space for a moment and you see it fill up; a tap answers nothing.
- Escape closes what is open. The AI goes on meanwhile, and the bar says at what.

Turn on **Auto** and it begins by itself. Stay, and it waits for your answers. Leave, and after
twenty seconds without you an open question counts as "I don't know", so that you come back to a
score. There it stops: it changes nothing after that, and never hands over to nomiss by itself.
On an older version it waits until you go on from there. **Stop** ends what it is doing and turns
Auto off.

## The flower

noguess shows an idea as a flower. Each of its six petals is a part of it: the problem, who it is
for, what it is, what they use today, why they would switch and what must be true. Its stem is the
seventh: what is hard to copy. A petal is an outline while its part is a guess, and fills with what
is known. Press one to read its lines, each with where it comes from. **That's right** settles a
guess, and pressed again it takes that back; **Not quite** lets you say what is true instead.

Nod, the cat under the flower, does what the AI does: he thinks, searches, reads and writes.
When you are new here he shows you once where it goes on, as a mouse with his name on it.
He is glad when there is an answer or a new version, and says nothing about the idea by that.
Pet him, give him a high five when he holds up a paw, carry him off or throw him: he goes back to
his flower. In Settings he is a cat, a dot with a face, or only a dot that stays still.

## What you can do with it

All of it in any order and as often as you like. It hangs on wires around the idea, and goes back
behind it while a question is open. In a small window it is under the three dots of the bar.
Pressing something again shows what is there already. It is made anew only once something has
changed, so nothing is lost and no tokens are spent for the same answer.

- **Change it.** Press the part you would change, there or on the flower, and write what it
  should be, or let the AI show you three other ways for that part alone. Without a part, say
  what you would change in your own words.
- **Ask me.** Up to three more questions, about the parts you said nothing of yet. None comes
  twice, and once you said something about every part it tells you so. Where you have not said what
  you want from the idea yourself, such as to earn, to be known, to use it or to help someone, one
  asks that, and **Numbers** counts it.
- **Other ways.** Three other ways it could go, one of them bold, each with what it would
  cost you. Press one to turn it over and read the whole of it. Pull its handle to go that way: that
  is another idea, and gets a score of its own. **Three others** finds more, up to nine, and the
  arrows go back to those before.
- **Web.** What does this already, what speaks for the idea, what speaks against it and
  what nobody seems to do yet. noguess then opens the pages itself: each find has the words of its
  page which show it, how old that is, and a link that opens the page at those words, marked. Where
  noguess could not see them there it says **Check it on**, and that is for you to do. The apps
  that do this already are looked up in Apple's App Store as well, and what people who use them
  complain about there is among the finds.
  **Work it in** puts right what the search shows to be wrong. It takes back nothing you
  said, and what it leaves out comes first under **Web**, what speaks against the idea
  before the rest. **Search again** looks anew once the idea has changed, or on another day, and
  **Google Trends** opens with what people type in when they have the problem.
- **Why now.** What is new about it in the last year: a law, a price or a tool that changed, people who
  say these days that they have this problem, and what says that it is too late. Each find falls into
  a small sea at its own day, and lifts your idea or lets it down. Press one to read it, with its link
  and how old it is. The page or its address has to say when it was written. Where neither does, or the
  page does not open, it says **Check it on** and is a guess, which only floats there until you have
  looked and call it right. The finds are lines of your idea like all others, and after a year they leave the sea.
  **Follow what is new** shows three ways your idea could go along with them, and the two arrows look
  again, once the idea has changed or on another day. It never looks by itself.
- **Copycat.** Somebody copies your idea in one night, with one prompt to an AI. You see what they
  type and what they have in the morning, and then what they lack: at most two things that take
  years, trust, a permit, a place or data nobody else has. Each is a guess of what is hard to copy.
  Press one to read how long it takes and the first small thing to do for it, and to say whether it
  is right. That a copy lacks nothing is an answer too. **Make it harder to copy** shows three other
  ways for that part alone, and the moon shows you the night again.
- **Numbers.** Your idea as a sum, such as how many homes there are, how many of them join and
  what each pays, less what it costs. The AI says which numbers belong in it, the page works out
  what they come to and says it in one sentence, such as "Something is left 7 of 10 times". The seeds
  under it are fifty ways it can go, one as likely as the other, and each lies where that way ends. Press a
  number to pull either end of it or to write it, and the seeds and the sentence go along. The green
  mark shows from where on it is worth it, and **Matters most** stands at the number that changes the
  most. **To start** is what is paid once, and in how many months that is earned back. **The market**
  is how many people have the problem, how many of them it fits, and how many would be there after a
  year. **Look them up** searches the web for the numbers that are guesses. When your idea has
  changed it can be counted again, and what you set yourself stays as you set it.
- **Try it for real.** Some things no search settles. This gives you the smallest thing to do out
  there for the one your idea hangs on most: what to do, the words to go there with, and who to ask.
  **Another one** shows the next of three. What would show it is right, and what wrong, is set
  before you begin, and yours to change.
  **Find real places** searches the web for groups, shops and places where those people are, each
  with its link. When its days are over noguess asks what happened, and your answer makes the
  next version. One is under way at a time, and you can drop it.
- **Build it.** Writes the brief first, for whoever builds it: the smallest first version, what is
  not in it, and how you see that it works. Each line is a guess until you press its petal. Put any
  of it in your own words, and put into the box what was left out after all. **Build it** there hands
  it to [nomiss](#going-on-with-nomiss), or gives you [a PDF](#exporting-it).

No AI rates your idea. What there is to say about it is counted: [its score](#the-score), who of
those you shared it with calls a line right, each asked without knowing what the others said, and
what your numbers come to. An idea is **Shaping**, **Parked**,
**Dropped** or **Building** because you say so, and a dropped one is kept until you
[delete it](#your-files).

## What counts as known

| A line says | It means | Checked in code |
|---|---|---|
| **You said** | It is in your own words | The words it stands on are in what you wrote |
| **You saw it** | People really did it, and you tell of it: they paid, waited, came or asked for it | The same |
| **Lena said** | Someone you shared the idea with said it | The same, in their words |
| **You tried it** | It came out of what you tried | The same, in your words of what happened |
| **Its map says** | It came with a project from nomiss | The same, in the words of its map |
| the name of a site | A web search found it | The words it stands on are on that page |
| **A guess** | Nobody said or found it yet, or the AI only concludes it from a page | What does not pass the checks above ends up here |

A number goes by the same rule. It is **known** when it stands in your own words or you wrote it
as one number, **from the web** when its page has it from the lowest to the highest, and **a
guess** otherwise, a range you wrote too. Where a page says something close, that stands beside
the guess with its link.

A line keeps the words it stands on, yours or those of the page. The check is that they are
really there. Whether they say what the line says, and whether the page is right, is for you
to read.

A find says **Check it on**, and **not checked** in what you export, when noguess could not see
it on its page. Some sites refuse every program that is no browser, some want a login, a PDF is
not read, and without `curl` on your computer no page is. What rests on such a find stays a
guess, and so does a line that only says something is not known. Open the link, and call it
right yourself. One whose page is no longer there is left out. Where no page at all could be
checked, as on a very slow connection, the score says **None of these counts yet**. Press that, and
the same pages are looked at once more, without another search.

## The score

It stands in the middle of the flower, at every version and beside your other ideas, and is the
average of the seven parts. Each of those has its own number at its petal, from 0 to nearly 100. No
AI gives any of them. They are counted from the lines of the part, and not each line weighs the same:

| What a line stands on | Weighs |
|---|---|
| A guess | 0 |
| Your own word, however often you say it | ½ |
| A web page that says it, or someone you shared the idea with: each once for a part | 1 |
| What people really did: you tried it, or you saw it | 2 |

What speaks for a part is held against the strongest line that speaks against it, and against
another ½ that nobody can know:

| What there is for a part | Its number |
|---|---|
| Nothing, or only guesses | 0 |
| Your own word | 50 |
| A page that says it | 67 |
| A page and your own word | 75 |
| A real try that worked | 80 |
| A page that says it, and one that speaks against it | 40 |
| Only what speaks against it | 0 |

What does the same already is what they use today, and speaks against the idea there. Ten of those
count no more than one.

So your own word alone gets an idea to 50 at most: for the rest you have to look, ask or try. The
score says how much of it holds, not whether you will make it. There is none before the web was
searched, and another way needs one of its own. Press it to see what the web says and the three ways
on, and press a petal to see what its number is made of.

## Versions

Every change is a version that grows out of the one you were at. They branch across the
map: press one to go there, change it, and a new branch starts. None is overwritten.

Wires that leave the same version run through a tie. Drag it where it suits you: the wires
come along. Hold Shift and draw a line across some wires to tie those too, and double-click
a tie to take it off. Your browser keeps them the way you left them.

Opened large, with the button in its corner, a version shows all it holds: its guesses, what
to find out next, its other ways, what the web said, your own words so far, what changed
since any other version, and how many tokens Claude used for it.

## Sharing it

Press **Share**, then **Copy link**, and send it. Whoever opens it signs with a name and
sees the version you are at with its guesses, what was found and what is still open. They
can call a guess right, say what is true instead, or tell you what they think of all of it.
They do not see what you wrote word for word, its score, its numbers, its brief, the night somebody
copied it, what you are trying, the other versions, your other ideas or what somebody else said.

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
name and with nothing of noguess in it. The brief goes along, what was tried and what came of it,
and the numbers. **More options** has any version, two of them beside each other, and the legend.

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
becomes a task to confirm it: no step counts as decided. So do its numbers that are guesses. The
brief stands with the first version and with what is not in it, and what you tried with what you had
set as right and wrong. **Open in nomiss** runs `nomiss init` and `nomiss serve` there and shows the
map. If nomiss is not on this computer, one press installs it from npm first.

Hand a later version over, or the same one with another brief, other numbers or a guess or a
question that is settled, and the map is not written again: each step that changes gets a task that
says what the idea says now, also where somebody there moved a line to another step. A new idea
**From nomiss** goes the other way and makes one of a project's map, to think it over. So does
`noguess`, started inside the project. Bring the same project in again and you get the same idea,
also when its folder has another name since, with a new version if its map says something new. The
name of the folder stands under the name of the idea. A question somebody wrote there comes along, and is
ticked there when you hand the idea over once it is answered; what else people wrote there to do is
left alone. **Unlink**, beside the project in **Build it**, lets go of it: nothing in the project
changes, and handing the idea over there again, or bringing the project in, links them anew.

## What it uses

Each answer is a call of its own to Claude, through the login you have, with the idea and what
is known of it. Measured on short ideas, the tokens as the average:

| | Tokens in | Tokens out | Time |
|---|---|---|---|
| From an idea to its score, all in all | 114,000 | 14,000 | 56 to 79 s |
| Its first look at the idea, with what it asks you | 1,900 | 1,000 | 5 to 11 s |
| **Web** | 109,000 | 10,000 | 34 to 45 s |
| What the web said and you answered, worked in | 3,000 | 2,400 | 11 to 21 s |
| **Change it** | 2,200 | 1,300 | 8 to 12 s |
| **Ask me** | 2,800 | 450 | 3 to 7 s |
| **Other ways** | 2,900 | 860 | 6 to 10 s |
| **Why now** | 78,000 | 7,400 | 23 to 29 s |
| **Copycat** | 1,700 | 550 | 5 to 7 s |
| **Numbers** | 2,500 | 1,400 | 4 to 17 s |
| **Look them up** | 75,000 | 5,600 | 17 to 24 s |
| **Try it for real**, three of them | 3,400 | 1,900 | 12 to 18 s |
| **Find real places** | 55,000 | 4,000 | 14 to 16 s |
| **What happened?** | 2,300 | 1,100 | 6 to 11 s |
| The brief, under **Build it** | 2,100 | 620 | 5 s |

On a Claude plan they count towards what the plan allows; with an API key Anthropic bills them.
A web search is the large one: Claude is asked for five searches, six at the most, and reads
what they bring back. Three quarters of its tokens are those of the smaller model that does the
searching. What yours took is in the window of a version: its tokens, and under **Web** how many
searches the last one made and what they took.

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
your ideas to another computer.

To delete an idea, point at it in the list on the left and press the bin. It asks first, because
there is no way back. The project it is built in stays as it is, and a link you shared ends.

## Environment variables

| Name | What it sets |
|---|---|
| `NOGUESS_DIR` | Where your ideas are, else `~/.noguess` |
| `NOGUESS_PORT` | The port to try first, as `--port` does |
| `CLAUDE_BIN` | Where Claude Code is, if `claude` is not on your `PATH` |
