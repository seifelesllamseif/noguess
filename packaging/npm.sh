#!/usr/bin/env bash
# Puts a release on npm: packaging/npm.sh <version> <folder with the archives of build.sh>. Each system has a package that holds
# its program, and noguess-cli is the small one that starts it: npm refuses noguess, for a package no_guess is there. What is on npm
# already is left, so this can be run again.
set -euo pipefail

version="$1"
dist="$(cd "$2" && pwd)"
cd "$(dirname "$0")/.."
repo="seifelesllamseif/noguess"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

publish() {
  if [ -n "$(npm view "$1@$version" version 2>/dev/null)" ]; then
    echo "$1@$version is on npm already"
  else
    (cd "$work/$1" && npm publish --access public)
  fi
}

systems=""
for entry in "aarch64-apple-darwin darwin arm64" "x86_64-apple-darwin darwin x64" "aarch64-unknown-linux-musl linux arm64" "x86_64-unknown-linux-musl linux x64"; do
  read -r target os cpu <<<"$entry"
  name="noguess-$os-$cpu"
  mkdir "$work/$name"
  tar -xzf "$dist/noguess-$target.tar.gz" -C "$work/$name"
  cat > "$work/$name/package.json" <<JSON
{
  "name": "$name",
  "version": "$version",
  "description": "The program of noguess for $os $cpu",
  "license": "MIT",
  "repository": { "type": "git", "url": "git+https://github.com/$repo.git" },
  "os": ["$os"],
  "cpu": ["$cpu"],
  "preferUnplugged": true
}
JSON
  publish "$name"
  systems="$systems\"$name\": \"$version\","
done

mkdir "$work/noguess-cli"
cp packaging/noguess.js LICENSE "$work/noguess-cli"
# npmjs.com cannot resolve the README's relative paths: point images and links at this release on GitHub.
RAW="https://raw.githubusercontent.com/$repo/v$version" BLOB="https://github.com/$repo/blob/v$version" perl -pe '
  s{(!\[[^\]]*\]\(|src(?:set)?=")(?!https?:|#)(?:\./)?}{$1$ENV{RAW}/}g;
  s{(\]\(|href=")(?!https?:|#|mailto:)(?:\./)?}{$1$ENV{BLOB}/}g;
' README.md > "$work/noguess-cli/README.md"
if grep -nE '(src|srcset|href)="[^h#]|\]\([^h#]' "$work/noguess-cli/README.md"; then
  echo "relative paths left in the npm README" >&2
  exit 1
fi
cat > "$work/noguess-cli/package.json" <<JSON
{
  "name": "noguess-cli",
  "version": "$version",
  "description": "Think an idea through, version by version, where no guess passes for a fact.",
  "license": "MIT",
  "repository": { "type": "git", "url": "git+https://github.com/$repo.git" },
  "homepage": "https://github.com/$repo#readme",
  "keywords": ["idea", "brainstorming", "product", "validation", "assumptions", "planning", "ai", "claude-code"],
  "bin": { "noguess": "noguess.js" },
  "optionalDependencies": { ${systems%,} }
}
JSON
publish noguess-cli
