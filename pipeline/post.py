"""Post texts and thumbnail for an episode.

    python -m pipeline.post <episode-id>            # validate post.json, write final/<ep>.post.txt
    python -m pipeline.post <episode-id> --thumb    # also render final/<ep>.thumb.png/.jpg

episodes/<ep>/post.json holds everything a publisher needs: title, description, hashtags, sources,
pinned comment, and which moment of the video is the thumbnail (a narration cue + offset, so it survives
a change of voice). Nothing here uploads anything.
"""
from __future__ import annotations
import subprocess, sys
from .common import ROOT, build_dir, ep_dir, load_json

RULES = {"title_max": 40, "description_max": 300, "hashtags": (1, 3), "sources_min": 2}


def thumb_time(ep, post) -> float:
    t = post.get("thumbnail", {})
    if "time" in t:
        return float(t["time"])
    cues = load_json(build_dir(ep) / "timings.json")["cues"]
    if t.get("cue") not in cues:
        sys.exit(f"post.json thumbnail cue {t.get('cue')!r} not in timings.json")
    return float(cues[t["cue"]]) + float(t.get("offset", 0.0))


def main(ep, thumb=False):
    post = load_json(ep_dir(ep) / "post.json")
    problems = []
    if not post.get("title") or len(post["title"]) > RULES["title_max"]:
        problems.append(f"title must be 1–{RULES['title_max']} characters (is {len(post.get('title', ''))})")
    if post.get("title", "").lower().startswith(("how a ", "how an ", "how the ")) and "work" in post["title"].lower():
        problems.append("title is a plain 'How X works' — the channel uses framed hooks (docs/BRAND.md)")
    if not post.get("description") or len(post["description"]) > RULES["description_max"]:
        problems.append(f"description must be 1–{RULES['description_max']} characters")
    tags = post.get("hashtags", [])
    if not (RULES["hashtags"][0] <= len(tags) <= RULES["hashtags"][1]) or any(not h.startswith("#") or " " in h for h in tags):
        problems.append("1–3 hashtags, each starting with # and without spaces")
    if len(post.get("sources", [])) < RULES["sources_min"]:
        problems.append("at least two sources")
    if problems:
        sys.exit("[post] post.json needs fixing:\n  - " + "\n  - ".join(problems))
    out = ep_dir(ep) / "final"
    out.mkdir(exist_ok=True)
    text = "\n".join([
        "TITLE", post["title"], "",
        "DESCRIPTION", post["description"], "", "Sources: " + "; ".join(post["sources"]), "", " ".join(tags), "",
        "PINNED COMMENT", post.get("pinned_comment", ""), ""])
    (out / f"{ep}.post.txt").write_text(text)
    print(f"[post] ok — wrote episodes/{ep}/final/{ep}.post.txt")
    if thumb:
        t = thumb_time(ep, post)
        r = subprocess.run(["node", str(ROOT / "tools" / "render.mjs"), ep, "--layer", "scene", "--thumb", f"{t:.3f}", "--workers", "1"], cwd=ROOT)
        if r.returncode != 0:
            sys.exit("thumbnail render failed")


if __name__ == "__main__":
    main(next(a for a in sys.argv[1:] if not a.startswith("--")), thumb="--thumb" in sys.argv)
