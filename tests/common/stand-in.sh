#!/bin/sh
# Every program noguess starts in a test is this one: what it does by that name lies in the test's own folder. Nothing is written that is run,
# since Linux runs no file that is still open for writing, and one test may start a program while another writes.
PATH=/usr/bin:/bin
HERE=$(dirname "$0")/..
. "$HERE/does/$(basename "$0")"
