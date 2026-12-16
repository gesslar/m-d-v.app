---
name: retake-shots
description: Retake the mdv screenshots in src/assets/shots, for Linux and Windows in all eight themes. Use when an mdv release changes how the app looks, when a screenshot should show a new feature, or when a bundled theme is added or changed.
---

# Retake the mdv screenshots

The site shows mdv in the visitor's theme and on their system, so a retake
covers all eight themes on both systems: 16 images for one view, 32 for both.

| View    | Pixels      | Shows                                                                                    |
| ------- | ----------- | ---------------------------------------------------------------------------------------- |
| `wide`  | 1800 × 1330 | `packing.md`, with `route.md` in a second tab, green because the file was just updated   |
| `split` | 2400 × 1230 | `route.md` with its outline and properties on the left, `packing.md` on the right |

Files are named `src/assets/shots/<linux|windows>/<view>-<theme id>.png`.
`src/components/Shot.astro` picks between them.

## What the machines need

**Linux:** x86_64 Fedora with KDE Plasma, at a version the mdv release has an
rpm for (`mdv-<version>-fc<version>-x86_64.rpm`). Plasma brings the Breeze style
and colour schemes. mdv's libraries come with having mdv itself installed, at
any version. For the rest:

```sh
sudo dnf install gh cpio xorg-x11-server-Xvfb bubblewrap xdotool ImageMagick aajohan-comfortaa-fonts
```

`linux.sh` names anything that's missing and stops.

**Windows:** OpenSSH Server, Git for Windows, and MSYS2 in `C:\msys64` with the
build tools in mdv's `DEVELOPMENT.md`. The machine running `windows.sh` needs
`gh` and ImageMagick.

## Steps

1. To show something new, edit `notes/route.md` or `notes/packing.md`, or the
   settings and steps in **both** `linux.sh` and `siteshots.cpp`. Keep the two
   systems showing the same thing.

2. Run both scripts from this folder, into a scratch folder. They are
   independent, so run them at the same time, in the background. Both take the
   latest mdv release, or a tag given as a second argument.

   ```sh
   ./linux.sh OUT
   WIN_HOST=user@host WIN_KEY=~/.ssh/key ./windows.sh OUT
   ```

   The Windows machine's address and key aren't kept in this repository. Look
   in memory, then ask.

3. Look at the contact sheets, `OUT/linux.png` and `OUT/windows.png`, then at
   one full-size image of each view on each system. Check that the right tab is
   active, only the left side of a split has an outline, and the colours match
   the theme.

4. Copy the views being replaced into `src/assets/shots/`. Leave out a view or
   system that hasn't changed.

5. If the pictures show something different, update the `alt` text on each
   `<Shot>` in `src/pages/index.astro`.

6. Run `npm run check` and `npm run build`, then look at the built homepage
   with a Linux and a Windows user agent.

## Good to know

- Linux shots are the release's own rpm. Windows shots are the same release
  built from source, because an app can't open a window over SSH. The fonts are
  the real Windows ones, and the accent colour is Windows' default blue.
- Since 2.8.0 the system draws mdv's title bar, so neither script captures it.
  The shots start at the menu bar.
- Windows shots use mdv's default fonts, so leave those unset. Linux shots use
  Comfortaa for prose, because the default there depends on the distribution.
  Both set the prose size to 12.
- `windows.sh` works in `C:\notes` and deletes it afterwards. It stops if that
  folder already exists. Find out what's in it before removing it.
- The split's last step in `linux.sh` clicks the arrow that hides the right
  side's outline, at a fixed position. If mdv's layout changes, that position
  needs to change too.
- The theme ids are listed in both scripts and in `src/lib/mdv.ts`. A new dark
  theme also goes in the `dark` list in `siteshots.cpp`.
