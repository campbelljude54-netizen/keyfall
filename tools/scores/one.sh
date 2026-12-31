#!/bin/bash
# $1 index, $2 path of the .ly
B=/usr/local/lib/python3.13/dist-packages/lilypond-binaries
W=/tmp/ly/$1; mkdir -p $W/src $W/out; cp -r "$(dirname "$2")/." $W/src/; chmod -R a+rwX $W
cd $W/src && timeout 90 unshare -n setpriv --reuid=65534 --regid=65534 --clear-groups env -i PATH=/usr/bin:/bin HOME=$W LANG=C.UTF-8 bash -c "$B/bin/convert-ly -e \"$(basename "$2")\" >/dev/null 2>&1; $B/bin/lilypond -s -dno-print-pages -dno-point-and-click -o $W/out/p \"$(basename "$2")\" >/dev/null 2>$W/err"
n=0; for m in $W/out/*.mid*; do [ -f "$m" ] && cp "$m" /home/user/scores/mid/$1_$n.mid && n=$((n+1)); done; echo "$1 $n"; rm -rf $W
