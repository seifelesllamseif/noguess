#!/usr/bin/env bash
# What Homebrew needs of a release: packaging/homebrew.sh <version> <folder with noguess-<version>.tgz> puts the bottle there and
# prints the formula. noguess is the same files on every system, so one bottle does for all of them. Without one, Homebrew builds
# from source, which it refuses on a Mac whose Command Line Tools are a little old.
set -euo pipefail

version="$1"
dist="$(cd "$2" && pwd)"
base="https://github.com/seifelesllamseif/noguess/releases/download/v$version"
package="noguess-$version.tgz" bottle="noguess-$version.all.bottle.tar.gz"
sha() { shasum -a 256 "$dist/$1" | cut -d' ' -f1; }
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# As `install` below leaves it.
tar -xzf "$dist/$package" -C "$work"
keg="$work/noguess/$version"
mkdir -p "$keg/libexec" "$keg/bin"
mv "$work/package/dist" "$keg/libexec/"
mv "$work/package/LICENSE" "$work/package/README.md" "$work/package/THIRD-PARTY.md" "$keg/"
chmod +x "$keg/libexec/dist/noguess.js"
ln -s ../libexec/dist/noguess.js "$keg/bin/noguess"
tar -czf "$dist/$bottle" -C "$work" noguess

cat <<RUBY
class Noguess < Formula
  desc "Think an idea through, version by version, where no guess passes for a fact"
  homepage "https://github.com/seifelesllamseif/noguess"
  url "$base/$package"
  sha256 "$(sha "$package")"
  license "MIT"

  bottle do
    root_url "$base"
    sha256 cellar: :any_skip_relocation, all: "$(sha "$bottle")"
  end

  depends_on "node"

  def install
    libexec.install "dist"
    chmod "+x", libexec/"dist/noguess.js"
    bin.install_symlink libexec/"dist/noguess.js" => "noguess"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/noguess --version")
  end
end
RUBY
