"""Start a new episode from the template.

    python -m pipeline.new 002-fire-sprinkler "Fire sprinklers do not all go off at once"

Creates episodes/<id>/ with script.json, scene.js, post.json and README.md, with the id and the one-line
topic filled in. The next free number is printed if you pass a slug without one.
"""
from __future__ import annotations
import re, shutil, sys
from .common import ROOT


def main(argv):
    if not argv:
        sys.exit(__doc__)
    slug, topic = argv[0], (argv[1] if len(argv) > 1 else "")
    eps = ROOT / "episodes"
    if not re.match(r"^\d{3}-", slug):
        nums = [int(p.name[:3]) for p in eps.iterdir() if re.match(r"^\d{3}-", p.name)]
        slug = f"{(max(nums) + 1 if nums else 1):03d}-{slug}"
    dst = eps / slug
    if dst.exists():
        sys.exit(f"{dst} already exists")
    shutil.copytree(eps / "_template", dst)
    for name in ("script.json", "README.md"):
        p = dst / name
        s = p.read_text().replace("000-topic-slug", slug).replace("NNN — Topic", f"{slug[:3]} — {topic or slug[4:]}")
        p.write_text(s)
    if topic:
        (dst / "TOPIC.txt").write_text(topic + "\n")
    print(f"created episodes/{slug}/ — now follow docs/RUNBOOK.md from stage 1")


if __name__ == "__main__":
    main(sys.argv[1:])
