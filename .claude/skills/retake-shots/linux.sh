#!/bin/bash
# Take the Linux screenshots: both views, all eight themes.
#
#   linux.sh OUT [TAG]
#
# Writes OUT/linux/<view>-<theme>.png and a contact sheet, OUT/linux.png. TAG
# is an mdv release, the latest by default. Its rpm is unpacked and run from a
# temporary folder, so whatever mdv is installed here doesn't matter.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=gesslar/mdv
[ $# -ge 1 ] || { sed -n '4p' "$0"; exit 2; }
mkdir -p "$1/linux"
out=$(cd "$1" && pwd)
tag=${2:-$(gh release view -R $repo --json tagName -q .tagName)}

for tool in gh rpm2cpio cpio xvfb-run bwrap xdotool import magick montage; do
  command -v $tool >/dev/null || { echo "Missing: $tool"; exit 1; }
done
[ -n "$(fc-list Comfortaa)" ] || { echo "Missing: the Comfortaa font"; exit 1; }
[ -f /usr/share/color-schemes/BreezeDark.colors ] || { echo "Missing: the Breeze colour schemes"; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work"/{rpm,root,home,raw}

rpm=mdv-${tag#v}-fc$(rpm -E %fedora)-x86_64.rpm
gh release download "$tag" -R $repo -p "$rpm" -D "$work/rpm" </dev/null
digest=$(gh release view "$tag" -R $repo --json assets -q ".assets[]|select(.name==\"$rpm\").digest")
echo "${digest#sha256:}  $work/rpm/$rpm" | sha256sum --check --quiet
(cd "$work/root" && rpm2cpio "$work/rpm/$rpm" | cpio -idm --quiet)
missing=$(ldd "$work/root/usr/bin/mdv" | grep 'not found' || true)
[ -z "$missing" ] || { echo "Missing libraries for mdv:"; echo "$missing"; exit 1; }
echo "Using $rpm"

# shot NAME THEME light|dark WIDTH HEIGHT OUTLINE [key | @x,y | +file]...
# mdv runs at 2x on its own X display, as a user called ada with the files in
# ~/notes. After it opens, each key is pressed, each @x,y clicked, and a line
# added to each +file in turn.
shot() {
  local name=$1 theme=$2 mode=$3 w=$4 h=$5 outline=$6 scheme=BreezeLight; shift 6
  [ "$mode" = dark ] && scheme=BreezeDark
  rm -rf "$work/home/notes"; cp -r "$here/notes" "$work/home/notes"
  rm -rf "$work/home/.config"; mkdir -p "$work/home/.config/gesslar"
  cp /usr/share/color-schemes/$scheme.colors "$work/home/.config/kdeglobals"
  cat > "$work/home/.config/gesslar/mdv.conf" <<CONF
[theme]
followSystem=false
content=$theme
[fonts]
prose=Comfortaa
prose.size=12
[outline]
showByDefault=$outline
width=190
[properties]
expandByDefault=true
CONF
  timeout -k 5 60 xvfb-run -a -s "-screen 0 ${w}x${h}x24" \
    bwrap --ro-bind / / --dev-bind /dev /dev --proc /proc --tmpfs /home \
    --bind "$work/home" /home/ada --bind "$work/raw" /home/raw --ro-bind "$work/root" /home/mdv \
    --setenv HOME /home/ada --setenv XDG_CONFIG_HOME /home/ada/.config \
    --setenv XDG_DATA_HOME /home/ada/.local/share --setenv XDG_CACHE_HOME /home/ada/.cache \
    --unsetenv WAYLAND_DISPLAY --unsetenv DBUS_SESSION_BUS_ADDRESS \
    --setenv QT_QPA_PLATFORM xcb --setenv QT_QPA_PLATFORMTHEME kde --setenv QT_SCALE_FACTOR 2 \
    --setenv XDG_CURRENT_DESKTOP KDE --setenv KDE_SESSION_VERSION 6 --chdir /home/ada \
    /bin/bash -c '
      set -eo pipefail
      name=$1 w=$2 h=$3; shift 3
      /home/mdv/usr/bin/mdv notes/route.md notes/packing.md & mdv=$!
      trap "kill $mdv" EXIT
      # Waits for the window. The 60-second limit above covers it never opening.
      xdotool search --sync --onlyvisible --name mdv >/dev/null; sleep 2
      win=$(xdotool search --onlyvisible --name mdv | tail -1)
      xdotool windowmove $win 0 0 windowsize $win $w $h; sleep .5
      xdotool getwindowgeometry $win | grep -q "Geometry: ${w}x$h\$"
      xdotool windowfocus $win; xdotool mousemove $((w / 2)) $((h - 10))
      for step; do
        case $step in
          +*) printf "\nBring coins for the lockers.\n" >> notes/${step#+}; sleep 1;;
          @*) at=${step#@}; xdotool mousemove ${at%,*} ${at#*,} click 1;;
          *) xdotool key $step;;
        esac
        sleep .6
      done
      sleep 1
      import -window root /home/raw/$name.png' _ "$name" "$w" "$h" "$@" </dev/null ||
    { echo "Failed to take $name: mdv's window didn't open, or didn't respond"; exit 1; }
  magick "$work/raw/$name.png" -alpha off -strip -define png:compression-level=9 "$out/linux/$name.png"
  echo "linux/$name.png"
}

for t in tuxedo:dark suit-and-tie:light blackboard:dark corporate:dark bubblegum-goth:dark whiteboard:light sky-diving:light cherry-adjacent:light; do
  theme=${t%:*} mode=${t#*:}
  # Change route.md behind packing.md, which turns its tab green.
  shot wide-$theme $theme $mode 1800 1330 false +route.md
  # Close packing.md, split, reopen it on the right, and hide its outline.
  shot split-$theme $theme $mode 2400 1230 true ctrl+w ctrl+backslash ctrl+t @1548,156
done

montage "$out"/linux/{wide,split}-*.png -tile 4x4 -geometry 640x+6+6 "$out/linux.png"
echo "Contact sheet: $out/linux.png"
