#!/usr/bin/env bash
# Put an episode's finished files on a media branch (finished videos never go on main).
#   bash tools/publish_media.sh <episode-id> [branch]      default branch: media/<episode-id>
#
# The branch holds, at its root:
#   video.mp4        the finished Short — the name and place the publishing hub reads (publish/README.md)
#   thumbnail.jpg    the cover frame
#   post.txt         title, description, hashtags, pinned comment
#   plus anything else in episodes/<ep>/final/ under its own name (thumbnail PNG, raw paid narration)
# Putting files here does not publish anything: the hub posts only when videos/<ep>/post.json says
# "approved": true, and that is the owner's decision. Files over 95 MB are refused.
set -euo pipefail
cd "$(dirname "$0")/.."
EP="${1:?usage: bash tools/publish_media.sh <episode-id> [branch]}"
BRANCH="${2:-media/$EP}"
SRC="episodes/$EP/final"
[ -f "$SRC/$EP.mp4" ] || { echo "no $SRC/$EP.mp4 — build the episode first"; exit 1; }
WT="$(mktemp -d)"
trap 'git worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT
git worktree prune
git worktree add -q --detach "$WT"
(cd "$WT" && git checkout -q --orphan "stage-$$" && git rm -rqf . >/dev/null)
cp "$SRC/$EP.mp4" "$WT/video.mp4"
[ -f "$SRC/$EP.thumb.jpg" ] && cp "$SRC/$EP.thumb.jpg" "$WT/thumbnail.jpg"
[ -f "$SRC/$EP.post.txt" ] && cp "$SRC/$EP.post.txt" "$WT/post.txt"
for f in "$SRC"/*; do
  case "$f" in *.draft.mp4|"$SRC/$EP.mp4"|"$SRC/$EP.thumb.jpg"|"$SRC/$EP.post.txt") continue;; esac
  cp "$f" "$WT/"
done
for f in "$WT"/*; do
  [ "$(stat -c%s "$f")" -lt 95000000 ] || { echo "$f is over 95 MB — re-encode a smaller copy"; exit 1; }
done
{
  echo "# $BRANCH"; echo
  echo "Finished media for Glass Gearbox episode $EP. Source, rules and pipeline are on \`main\`."
  echo "Nothing here is published until the owner approves videos/$EP/post.json on main."; echo
  (cd "$WT" && ls -1 | grep -v README.md | sed 's/^/- `/; s/$/`/')
} > "$WT/README.md"
(cd "$WT" && git add -A && git commit -q -m "Media: $EP")
COMMIT="$(cd "$WT" && git rev-parse HEAD)"
# A new branch is a plain push; an existing one (a re-made video) is replaced.
if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then FORCE=--force; else FORCE=; fi
for i in 1 2 3 4; do git push -q $FORCE origin "$COMMIT:refs/heads/$BRANCH" && break || sleep $((2**i)); done
git worktree remove --force "$WT" >/dev/null 2>&1 || true
git branch -q -D "stage-$$" >/dev/null 2>&1 || true
echo "pushed $SRC -> $BRANCH (video.mp4 at the branch root)"
