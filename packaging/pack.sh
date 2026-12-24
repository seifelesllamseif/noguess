#!/usr/bin/env bash
# Makes what npm and Homebrew give people: packaging/pack.sh <folder> puts noguess-<version>.tgz there.
set -euo pipefail

out="$(cd "$1" && pwd)"
cd "$(dirname "$0")/.."
version="$(node -p 'require("./package.json").version')"
repo="seifelesllamseif/noguess"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

npm run build
cp -R dist LICENSE "$work"
{ cat THIRD-PARTY.md; printf '\n'; cat ui/fonts/Inter-OFL.txt; printf '\n'; cat dist/page/licenses.md; } > "$work/THIRD-PARTY.md"
rm "$work/dist/page/licenses.md"
# All of the page is built in: it needs no other package.
node -e 'const { private: _, scripts, devDependencies, ...rest } = require("./package.json"); console.log(JSON.stringify(rest, null, 2))' > "$work/package.json"
# npmjs.com cannot resolve the README's relative paths: point images and links at this release on GitHub.
RAW="https://raw.githubusercontent.com/$repo/v$version" BLOB="https://github.com/$repo/blob/v$version" perl -pe '
  s{(!\[[^\]]*\]\(|src=")(?!https?:|#)(?:\./)?}{$1$ENV{RAW}/}g;
  s{(\]\(|href=")(?!https?:|#|mailto:)(?:\./)?}{$1$ENV{BLOB}/}g;
' README.md > "$work/README.md"
if grep -nE '(src|href)="[^h#]|\]\([^h#]' "$work/README.md"; then
  echo "relative paths left in the npm README" >&2
  exit 1
fi
npm pack "$work" --pack-destination "$out"
