#!/usr/bin/env bash
# Print what went into mdv releases, as source material for the History page.
#
#   ./gather.sh            every release without a file in src/content/history
#   ./gather.sh v2.7.0 …   these releases, whether or not they have one
set -euo pipefail

repo=gesslar/mdv
history=$(cd "$(dirname "$0")/../../.." && pwd)/src/content/history

tags=()
while IFS= read -r tag; do
  tags+=("$tag")
done < <(gh release list -R "$repo" -L 1000 --exclude-drafts --exclude-pre-releases \
  --json tagName -q '.[].tagName' | sort -V)
((${#tags[@]})) || { echo "No releases found in $repo" >&2; exit 1; }

for tag in "$@"; do
  [[ " ${tags[*]} " == *" $tag "* ]] || { echo "No release $tag in $repo" >&2; exit 1; }
done

previous=
found=0
for tag in "${tags[@]}"; do
  before=$previous
  previous=$tag
  if (($#)); then
    [[ " $* " == *" $tag "* ]] || continue
  elif [[ -e $history/${tag#v}.md ]]; then
    continue
  fi
  found=1

  release=$(gh release view "$tag" -R "$repo" --json publishedAt,body)
  printf '\n######## %s  (date: %s, after %s)\n' "$tag" \
    "$(jq -r '.publishedAt[:10]' <<<"$release")" "${before:-nothing}"

  if [[ $before ]]; then
    compare=$(gh api "repos/$repo/compare/$before...$tag")
    printf '\n== Commits\n'
    jq -r '.commits[].commit.message | split("\n")[0] | "* " + .' <<<"$compare"
    printf '\n== README changes\n'
    jq -r '.files[] | select(.filename == "README.md") | .patch // empty' <<<"$compare" | { grep '^[+-]' || true; }
  fi

  # Review bots append their own summaries to the descriptions; leave those out.
  for number in $(jq -r '[.body | scan("/pull/([0-9]+)")[0] | tonumber] | unique[]' <<<"$release"); do
    printf '\n== Pull request %s: ' "$number"
    gh pr view "$number" -R "$repo" --json title,body -q '.title + "\n" + .body' |
      tr -d '\r' | sed '/<!-- greptile_/,$d' | cat -s
  done
done

((found)) || echo "Every release has an entry."
