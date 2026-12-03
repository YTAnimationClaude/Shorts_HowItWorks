#!/usr/bin/env bash
# Push an episode's finished files to a media branch (finished videos never go on main).
#   bash tools/publish_media.sh <episode-id> [branch]      default branch: media/<episode-id>
# Copies episodes/<ep>/final/* (MP4, thumbnail, post text; drafts included if present) onto an orphan
# branch that holds only media, commits and pushes. Files over 95 MB are refused.
set -euo pipefail
cd "$(dirname "$0")/.."
EP="${1:?usage: bash tools/publish_media.sh <episode-id> [branch]}"
BRANCH="${2:-media/$EP}"
SRC="episodes/$EP/final"
[ -d "$SRC" ] || { echo "no $SRC — build the episode first"; exit 1; }
for f in "$SRC"/*; do
  [ "$(stat -c%s "$f")" -lt 99614720 ] || { echo "$f is over 95 MB — re-encode a smaller copy"; exit 1; }
done
WT="$(mktemp -d)"
git worktree prune
if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
  git fetch -q origin "$BRANCH"
  git worktree add -q --detach "$WT" "origin/$BRANCH"
  (cd "$WT" && git checkout -q -B "$BRANCH")
else
  git worktree add -q --detach "$WT"
  (cd "$WT" && git checkout -q --orphan "$BRANCH" && git rm -rqf . >/dev/null)
fi
mkdir -p "$WT/$SRC"
cp "$SRC"/* "$WT/$SRC/"
{
  echo "# $BRANCH"; echo
  echo "Finished media for Glass Gearbox. Source, rules and pipeline are on \`main\`."; echo
  (cd "$WT" && find episodes -type f | sort | sed 's/^/- `/; s/$/`/')
} > "$WT/README.md"
(cd "$WT" && git add -A && git commit -q -m "Media: $EP" && for i in 1 2 3 4; do git push -q -u origin "$BRANCH" && break || sleep $((2**i)); done)
git worktree remove --force "$WT"
echo "pushed $SRC -> $BRANCH"
