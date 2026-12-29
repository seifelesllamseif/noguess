#!/bin/sh
# Makes what a release gives people: packaging/build.sh <target> puts the program and the licences of all it holds in
# target/noguess-<target>.tar.gz. The program is `cargo build --release`, a sixth smaller: Rust's own library is built along
# with it, for size, and without what names the functions in a crash report, since a stripped program has no names left to give.
# Cargo still calls such flags unstable, and RUSTC_BOOTSTRAP makes the released compiler take them.
set -eu
cd "$(dirname "$0")/.."
rustup target add "$1"
rustup component add rust-src
# A crash in one request is caught, and the rest goes on. One while the things of that request are being cleared away ends the program: nothing
# of ours does that, and without a way out of there it is 40 KB less on Linux and 33 KB on a Mac.
# For Linux the linker Rust brings, the same one everywhere: it packs the list of addresses to fill in at the start, 28 KB of it, and
# keeps one of two functions that came out the same. Where a function keeps its frame, the tables for cleaning up after a crash say so once,
# and not at each step in it: 39 KB of them less. All that prints in C is there for one line, which what cleans up after a crash says
# before it gives up where it cannot: it gives up without that, 10 KB less.
# For a Mac it leaves out where each function begins, 5 KB that help who has the names of them.
export RUSTFLAGS="-Zpanic-in-drop=abort"
case "$1" in
  *-musl) RUSTFLAGS="$RUSTFLAGS -C linker=rust-lld -C link-arg=--pack-dyn-relocs=relr -C link-arg=--icf=all -C force-frame-pointers=yes -C link-arg=--defsym=fprintf=abort -C link-arg=--defsym=snprintf=abort" ;;
  *-darwin) RUSTFLAGS="$RUSTFLAGS -C link-arg=-Wl,-no_function_starts" ;;
esac
# In code that is not ours the place a crash would name is left out, which is 33 KB of file names, and so is how its types are printed for
# whoever writes it, 5 KB. Ours still says where.
RUSTC_BOOTSTRAP=1 cargo build --release --locked --target "$1" \
  -Zbuild-std=std,panic_unwind -Zbuild-std-features=panic-unwind,optimize_for_size \
  -Zprofile-rustflags --config "profile.release.package.'*'.rustflags=['-Zlocation-detail=none','-Zfmt-debug=none']"
made="target/noguess-$1"
mkdir -p "$made"
cp "target/$1/release/noguess" LICENSE "$made"
{ cat THIRD-PARTY.md; echo; cat ui/fonts/Inter-OFL.txt; echo; cat ui/dist/licenses.md; } > "$made/THIRD-PARTY.md"
# A Mac would add a file of its own beside each.
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$made.tar.gz" -C "$made" noguess LICENSE THIRD-PARTY.md
