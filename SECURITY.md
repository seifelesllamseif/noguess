# Security

## Report a vulnerability

Please do not open a public issue. Report it privately on GitHub: the
**Security** tab of this repository, then **Report a vulnerability**
(<https://github.com/seifelesllamseif/noguess/security/advisories/new>). Only the
maintainer sees it.

Say what is affected, how to reproduce it, and what someone could do with it.

## Supported versions

Fixes go into the latest release. `noguess --version` says which one you have, and
[docs/install.md](docs/install.md#update) how to get the latest.

## In scope

- the program and the page it serves on this computer
- the door it opens for people you share an idea with
- what it writes into a project when you hand an idea over to nomiss
- the install script, the npm packages, and the Homebrew formula and its bottles

## Known limits

- The page listens on 127.0.0.1 only and takes the key at the end of the link noguess prints,
  which is kept in `~/.noguess/.key`, a file only your account can read. It stays the same, so
  that a page you left open goes on. Whoever has the link and is on this computer can do what
  you can: delete that file and start noguess again for a new one. A program that runs as you
  can read your ideas without it.
- Claude is given what you write, what people you shared with said and what a search brought
  back. Text from someone else could try to tell it what to do. It has web search or no tools
  at all, and none of your settings or files: the worst such a text can do is to spoil an answer
  or what is searched for.
- After a web search noguess itself opens the pages that were found, with your computer's `curl`,
  and a page is a stranger's. It asks only over `http` and `https` on their usual ports, only at
  an address that anyone on the internet has, never at this computer or the network around it,
  and looks at that again each time a page sends it on. It runs no script, keeps no cookie, and
  each time it asks it waits 10 seconds at most and takes a few MB. Claude gets the text without
  any tool.
- To make a PDF noguess starts the Chrome, Edge, Brave or Chromium on your computer, without a
  window. It begins with an empty profile, in a folder only your account can read that is gone a
  moment later, runs no script on the page and has no way to the internet.
- That a line is yours or was found is checked by the words it stands on, which are in what you
  wrote or on that page, not by what they mean. A page can be wrong, and an answer can read more
  into it than it says.
- Sharing opens a way in from the internet, for as long as noguess runs or until the last guest
  is removed. Guests come in by a server of their own, which knows nothing but the ideas you
  shared and has no way to a file, an agent or a setting. Whoever has the link can sign as
  anyone: a name on an answer is what they wrote, and nobody checked it. The company whose tunnel
  carries the link (Cloudflare or Pinggy) can read what passes, and the address of a link can
  show your internet address to whoever has it.
- `checksums.txt` is part of the release it describes. It catches a damaged download, not a
  release someone replaced.

## What noguess contacts

It sends no telemetry. It goes online only for these:

- Its page looks for a newer version as it opens, and again when you ask: GitHub, for the number of
  the latest release and its changelog, at most once an hour by itself. Nothing is installed until
  you hold **Update**, which runs the package manager you installed noguess with, or the install
  script of that release.
- Every answer: Claude, through Claude Code and your own login, with the idea and what was said
  about it. Claude Code adds the date, which system you have and the email address of that login. A
  web search gives a search engine the words Claude picks from the idea.
- After a web search: up to twenty of the pages it found, each opened once. Those sites see your
  internet address, as they do when you press the link, and nothing of you or the idea.
- After a web search too: Apple's App Store, for up to five apps that do your idea already, each by
  its name or its number there, and for the newest reviews of those it has. Apple sees which apps
  and your internet address.
- **Google Trends**, under **Web**, only when you press it: Google, in your browser, for the one to
  three searches Claude wrote down as what people type in who have the problem.
- Sharing: Cloudflare, through your own `cloudflared`, or Pinggy, through `ssh`, from the moment
  you ask for a link. noguess gives them no name of yours, account or key. It asks Cloudflare's
  own name server when the new address is there.
- Someone who signs as `@name` or with an email address: GitHub or Gravatar, for their picture,
  from the pages that show it. Gravatar gets a fingerprint of the address (SHA-256). The address
  itself goes nowhere: what stands before the `@` is their name.
- **Install it**, where nomiss is missing: npm. What nomiss contacts is in
  [its own SECURITY.md](https://github.com/seifelesllamseif/nomiss/blob/main/SECURITY.md#what-nomiss-contacts).
