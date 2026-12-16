#!/bin/bash
# Take the Windows screenshots: both views, all eight themes.
#
#   WIN_HOST=user@host [WIN_KEY=~/.ssh/key] windows.sh OUT [TAG]
#
# Writes OUT/windows/<view>-<theme>.png and a contact sheet, OUT/windows.png.
# TAG is an mdv release, the latest by default.
#
# An app can't open a window over SSH, so this builds mdv from source on the
# Windows machine and renders its real window with siteshots.cpp. Everything
# happens in C:\notes, which also gives the path in the status bar, and which
# is deleted at the end. The machine needs OpenSSH, Git for Windows, and MSYS2
# in C:\msys64 with mdv's build tools (see mdv's DEVELOPMENT.md).
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=gesslar/mdv
[ $# -ge 1 ] && [ -n "${WIN_HOST:-}" ] || { sed -n '4p' "$0"; exit 2; }
mkdir -p "$1/windows"
out=$(cd "$1" && pwd)
tag=${2:-$(gh release view -R $repo --json tagName -q .tagName)}

ssh_options=(-o BatchMode=yes -o ConnectTimeout=15)
[ -n "${WIN_KEY:-}" ] && ssh_options+=(-o IdentitiesOnly=yes -i "$WIN_KEY")
win() { ssh "${ssh_options[@]}" "$WIN_HOST" "$@"; }

# Only ever delete a C:\notes that this script made.
win 'if exist C:\notes (echo C:\notes already exists on the Windows machine& exit 1) else mkdir C:\notes' </dev/null
raw=$(mktemp -d)
trap 'rm -rf "$raw"; win "rmdir /s /q C:\notes" </dev/null || echo "C:\\notes is still on the Windows machine"' EXIT

scp -q "${ssh_options[@]}" "$here"/notes/*.md "$here/siteshots.cpp" "$WIN_HOST:C:/notes/"
echo "Building $tag on the Windows machine, which takes a few minutes"
{ echo "tag=$tag repo=$repo"; cat <<'REMOTE'; } | win 'set MSYSTEM=MINGW64& C:\msys64\usr\bin\bash.exe -l -s'
set -eo pipefail
run() { "$@" > /c/notes/log.txt 2>&1 </dev/null || { tail -25 /c/notes/log.txt; exit 1; }; }
run "/c/Program Files/Git/cmd/git.exe" clone -q --depth 1 --branch "$tag" --recurse-submodules "https://github.com/$repo" C:/notes/src
run cmake -S /c/notes/src -B /c/notes/build -G Ninja -DCMAKE_BUILD_TYPE=Release
cd /c/notes/build
run ninja mdv.exe
# mdv's own link command, with its main() swapped for ours.
qt=C:/msys64/mingw64/include/qt6
run c++ -std=c++20 -O2 -DUNICODE -D_UNICODE -I$qt -I$qt/QtCore -I$qt/QtGui -I$qt/QtWidgets \
  -IC:/notes/src/src -c C:/notes/siteshots.cpp -o C:/notes/siteshots.obj
ninja -t commands mdv.exe | grep -- '-o mdv.exe' | tail -1 | tr '\\' '/' | sed '
  s#.*c++.exe ##; s# && cd \..*##; s#"$##; s#-mwindows#-mconsole#
  s#CMakeFiles/mdv.dir/src/main.cpp.obj#C:/notes/siteshots.obj#
  s#-o mdv.exe -Wl,--out-implib,libmdv.dll.a#-o C:/notes/siteshots.exe#' > /c/notes/link.rsp
run c++ @C:/notes/link.rsp
cd /c/notes
for theme in tuxedo suit-and-tie blackboard corporate bubblegum-goth whiteboard sky-diving cherry-adjacent; do
  QT_SCALE_FACTOR=2 timeout 60 ./siteshots.exe $theme 2>/dev/null </dev/null
done
REMOTE

scp -q "${ssh_options[@]}" "$WIN_HOST:C:/notes/*-*.png" "$raw/"
for f in "$raw"/*.png; do
  magick "$f" -alpha off -strip -define png:compression-level=9 "$out/windows/$(basename "$f")"
done
montage "$out"/windows/{wide,split}-*.png -tile 4x4 -geometry 640x+6+6 "$out/windows.png"
echo "Contact sheet: $out/windows.png"
