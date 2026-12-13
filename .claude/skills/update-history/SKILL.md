---
name: update-history
description: Write the History page's entries for mdv releases, a high-level summary of what changed between versions. Use when mdv has a new release, when the History page is missing a version, or when asked for a changelog, release history, or what's new in mdv.
---

# Update the History page

The History page (`/history/`) tells people who use mdv what changed in each
release. Every release has one file, `src/content/history/<version>.md`, and
`src/pages/history.astro` lists them newest first. Adding the file is all it
takes to put a release on the page.

## Steps

1. Run the script. It finds the releases that have no file yet and prints each
   one's date, commits, README changes, and pull request descriptions. It needs
   `gh` and `jq`. To redo an existing entry, name its tag.

   ```sh
   .claude/skills/update-history/gather.sh
   .claude/skills/update-history/gather.sh v2.7.0
   ```

   If it says every release has an entry, there's nothing to write.

2. Read all of it for a release before writing. Titles are often vague
   ("tweaks"), and the description says what really changed. If neither does,
   look at the difference between the two tags in mdv's code.

3. Read two or three recent entries for the voice, then write one file per
   release:

   ```md
   ---
   date: 2026-12-12
   summary: "Front matter gets a place of its own, and jumps glide."
   ---

   - Moving through the outline with the keyboard scrolls the page along with it.
   ```

   `date` is the one the script prints. The body is optional.

4. Run `npm run check` and `npm run build`, then look at the built page.

## What to write

- **What a reader would notice.** Say what they can do now, or what stopped
  going wrong, in everyday words. Leave class names, libraries, tests, CI, and
  pull request numbers to GitHub's releases page, which the page links to.
- **The summary carries the release.** It's one sentence naming the biggest
  change. Many releases need nothing more.
- **Up to five bullets, biggest first.** Gather small fixes into one bullet.
- **A release with nothing to notice still gets an entry**, with a one-line
  summary that says plainly what it was for, such as packaging.
- **Only what that release contained.** Describe it as it was then, even if a
  later release changed it. mdv's `main` is often ahead of the latest release,
  so work from tags.
- **Name the system** when a change is only for Windows, macOS, or Linux.
- Canadian spelling and Oxford commas, like the rest of the site. Use `<kbd>`
  for keys, and the names mdv's own menus use.
