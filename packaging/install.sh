#!/bin/sh
set -eu

repo="seifelesllamseif/noguess"
dir="${NOGUESS_INSTALL_DIR:-$HOME/.local/bin}"

fail() {
  echo "noguess: $1" >&2
  exit 1
}

case "$(uname -s)" in
  Darwin) os=apple-darwin ;;
  Linux) os=unknown-linux-musl ;;
  *) fail "no build for $(uname -s)" ;;
esac
case "$(uname -m)" in
  arm64 | aarch64) arch=aarch64 ;;
  x86_64 | amd64) arch=x86_64 ;;
  *) fail "no build for $(uname -m); install with: cargo install --git https://github.com/$repo" ;;
esac

archive="noguess-$arch-$os.tar.gz"
url="https://github.com/$repo/releases/latest/download"
[ -z "${NOGUESS_VERSION:-}" ] || url="https://github.com/$repo/releases/download/v${NOGUESS_VERSION#v}"
tmp="$(mktemp -d)"
new="$dir/.noguess.$$"
trap 'rm -rf "$tmp" "$new"' EXIT
trap 'exit 1' INT TERM

# A connection that stalls ends, instead of keeping someone waiting for good.
get() { curl -fsSL --connect-timeout 15 --speed-limit 1000 --speed-time 30 "$1" -o "$2"; }
get "$url/$archive" "$tmp/$archive" || fail "could not download $url/$archive"
get "$url/checksums.txt" "$tmp/checksums.txt" || fail "could not download the checksums"
expected="$(grep " $archive\$" "$tmp/checksums.txt" | cut -d' ' -f1)"
actual="$( (sha256sum "$tmp/$archive" 2>/dev/null || shasum -a 256 "$tmp/$archive") | cut -d' ' -f1)"
[ -n "$expected" ] && [ "$expected" = "$actual" ] || fail "checksum mismatch for $archive"

tar -xzf "$tmp/$archive" -C "$tmp"
mkdir -p "$dir"
# Beside the old one first: from another disk mv copies, and one ended halfway would leave no noguess that runs.
mv "$tmp/noguess" "$new"
chmod +x "$new"
mv -f "$new" "$dir/noguess"
echo "installed $("$dir/noguess" --version) to $dir/noguess"

case ":$PATH:" in
  *":$dir:"*) ;;
  *) echo "add it to your PATH: export PATH=\"$dir:\$PATH\"" ;;
esac
