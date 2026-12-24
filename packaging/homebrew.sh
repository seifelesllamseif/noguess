#!/usr/bin/env bash
# What Homebrew needs of a release: packaging/homebrew.sh <version> <folder with the archives of build.sh> puts a bottle for each
# system there and prints the formula. Without one Homebrew builds from source, which it refuses on a Mac whose Command Line Tools
# are a little old.
set -euo pipefail

version="$1"
dist="$(cd "$2" && pwd)"
base="https://github.com/seifelesllamseif/noguess/releases/download/v$version"
sha() { shasum -a 256 "$dist/$1" | cut -d' ' -f1; }
from() { printf 'url "%s"\n      sha256 "%s"' "$base/noguess-$1.tar.gz" "$(sha "noguess-$1.tar.gz")"; }
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# As `install` below leaves it. A newer macOS takes the bottle of an older one.
bottles=""
for entry in "aarch64-apple-darwin arm64_sonoma" "x86_64-apple-darwin sonoma" "aarch64-unknown-linux-musl arm64_linux" "x86_64-unknown-linux-musl x86_64_linux"; do
  read -r target system <<<"$entry"
  keg="$work/$system/noguess/$version" bottle="noguess-$version.$system.bottle.tar.gz"
  mkdir -p "$keg/bin"
  tar -xzf "$dist/noguess-$target.tar.gz" -C "$keg"
  mv "$keg/noguess" "$keg/bin/"
  COPYFILE_DISABLE=1 tar --no-xattrs -czf "$dist/$bottle" -C "$work/$system" noguess
  bottles="$bottles
    $(printf 'sha256 cellar: :any_skip_relocation, %-13s "%s"' "$system:" "$(sha "$bottle")")"
done

cat <<RUBY
class Noguess < Formula
  desc "Think an idea through, version by version, where no guess passes for a fact"
  homepage "https://github.com/seifelesllamseif/noguess"
  version "$version"
  license "MIT"

  bottle do
    root_url "$base"$bottles
  end

  on_macos do
    on_arm do
      $(from aarch64-apple-darwin)
    end
    on_intel do
      $(from x86_64-apple-darwin)
    end
  end

  on_linux do
    on_arm do
      $(from aarch64-unknown-linux-musl)
    end
    on_intel do
      $(from x86_64-unknown-linux-musl)
    end
  end

  def install
    bin.install "noguess"
    prefix.install "LICENSE", "THIRD-PARTY.md"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/noguess --version")
  end
end
RUBY
