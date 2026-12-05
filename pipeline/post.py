"""Post texts and thumbnail for an episode.

    python -m pipeline.post <episode-id>            # validate post.json, write final/<ep>.post.txt
    python -m pipeline.post <episode-id> --thumb    # also render final/<ep>.thumb.png/.jpg
    python -m pipeline.post <episode-id> --hub --publish-at "2026-12-08 19:00"
                                                    # also write videos/<ep>/post.json + thumbnail.jpg for the
                                                    # publishing hub (publish/README.md), with "approved": false

episodes/<ep>/post.json holds everything a publisher needs: title, description, hashtags, sources,
pinned comment, and which moment of the video is the thumbnail (a narration cue + offset, so it survives
a change of voice). Nothing here uploads anything.
"""
from __future__ import annotations
import subprocess, sys
import json, shutil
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


def write_hub(ep, post, publish_at=None):
    """Write videos/<ep>/post.json and thumbnail.jpg in the publishing hub's format (publish/README.md).

    This PREPARES a post; it never approves one. "approved" is written as false and an existing value is
    kept. Setting it to true is the owner's decision (their "publish" in chat, or their automation).
    A post that is already approved is not touched at all.
    """
    cfg = load_json(ROOT / "publish" / "config.json") if (ROOT / "publish" / "config.json").exists() else {}
    hub_dir = ROOT / "videos" / ep
    hub_file = hub_dir / "post.json"
    old = json.loads(hub_file.read_text()) if hub_file.exists() else {}
    if old.get("approved"):
        print(f"[post] videos/{ep}/post.json is already approved — left untouched (edit it by hand if the owner asks)")
        return
    when = publish_at or old.get("publish_at") or post.get("publish_at")
    if not when:
        sys.exit("[post] --hub needs a posting time: add --publish-at \"YYYY-MM-DD HH:MM\" (the owner's or the idea board's slot, "
                 f"{cfg.get('timezone', 'channel')} time)")
    thumb = ep_dir(ep) / "final" / f"{ep}.thumb.jpg"
    if not thumb.exists():
        sys.exit(f"[post] no thumbnail yet — run: python -m pipeline.post {ep} --thumb")
    hub_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy(thumb, hub_dir / "thumbnail.jpg")
    tags = post.get("tags") or (["how it works", "engineering", "how things work", "mechanism", "explained"]
                                + [h.lstrip("#") for h in post["hashtags"] if h.lstrip("#") not in ("howitworks", "engineering")])
    description = post["description"] + "\n\nSources: " + "; ".join(post["sources"]) + "\n\n" + " ".join(post["hashtags"])
    hub = {**old, "approved": False, "publish_at": when,
           "youtube": {**(old.get("youtube") or {}), "title": post["title"], "description": description, "tags": tags,
                       "category_id": (cfg.get("youtube") or {}).get("category_id", "28"), "made_for_kids": False,
                       "synthetic_media": False, "thumbnail": "thumbnail.jpg"}}
    hub_file.write_text(json.dumps(hub, indent=2, ensure_ascii=False) + "\n")
    print(f"[post] wrote videos/{ep}/post.json (approved: false, publish_at {when}) and thumbnail.jpg — "
          "the owner approves; nothing is posted until then")


def main(ep, thumb=False, hub=False, publish_at=None):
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
    if hub:
        write_hub(ep, post, publish_at)


if __name__ == "__main__":
    argv = sys.argv[1:]
    when = argv[argv.index("--publish-at") + 1] if "--publish-at" in argv else None
    main(next(a for a in argv if not a.startswith("--") and a != when), thumb="--thumb" in argv, hub="--hub" in argv, publish_at=when)
