#!/usr/bin/env python3
"""The channel's public numbers over time, from the publishing hub's own run logs (learn, 2026-12-18).

Every successful "uploads" run of the hub (.github/workflows/publish.yml, run by ideas/youtube_uploads.sh)
leaves its UPLOAD / STATS lines in the run's log. This script reads all of them (read-only GitHub API calls
through `gh`, nothing is posted), so the learner can compare videos at the same age (views 24 h and 72 h
after release) even when the hub cannot run today, and writes one snapshot table:

    python3 ideas/metrics_history.py                 # -> research/metrics/<today UTC>.tsv
    python3 ideas/metrics_history.py --out FILE --cache DIR

Columns: id, release_utc, privacy, length, title, views, likes, comments, likes_per_100, age_days,
views_24h, views_72h, snapshot_utc (the time of the newest run that listed the video).
views_24h / views_72h are interpolated between runs, blank when no run fell within 36 hours of that age.
Run logs are kept by GitHub for 90 days; the TSVs under research/metrics/ keep the history after that.
"""
import argparse, datetime as dt, json, os, subprocess, sys

WF = "publish.yml"


def gh(path):
    return subprocess.run(["gh", "api", path], check=True, capture_output=True, text=True).stdout


def repo():
    url = subprocess.run(["git", "remote", "get-url", "origin"], capture_output=True, text=True).stdout.strip()
    return url.split("github.com")[-1].lstrip(":/").removesuffix(".git")


def runs(r):
    out, page = [], 1
    while True:
        d = json.loads(gh(f"repos/{r}/actions/workflows/{WF}/runs?event=workflow_dispatch&status=success&per_page=100&page={page}"))
        out += [(w["id"], w["created_at"]) for w in d["workflow_runs"]]
        if len(d["workflow_runs"]) < 100:
            return out
        page += 1


def lines(r, run_id, cache):
    f = os.path.join(cache, f"{run_id}.txt")
    if os.path.exists(f):
        return open(f).read().splitlines()
    try:
        job = json.loads(gh(f"repos/{r}/actions/runs/{run_id}/jobs"))["jobs"][0]["id"]
        log = gh(f"repos/{r}/actions/jobs/{job}/logs")
    except Exception:
        return []
    keep = []
    for ln in log.splitlines():
        ln = ln.split(" ", 1)[1] if ln[:4].isdigit() and " " in ln else ln
        if ln.startswith(("UPLOAD\t", "STATS\t")):
            keep.append(ln)
    open(f, "w").write("\n".join(keep))
    return keep


def ts(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    ap.add_argument("--cache", default=os.path.join(os.environ.get("TMPDIR", "/tmp"), "gg-metrics-cache"))
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    r = repo()
    meta, snaps = {}, []
    for run_id, created in runs(r):
        stats = {}
        for ln in lines(r, run_id, a.cache):
            p = ln.split("\t")
            if p[0] == "UPLOAD" and len(p) >= 6:
                meta.setdefault(p[1], dict(date=p[2], privacy=p[3], len=p[4], title=p[5]))
            elif p[0] == "STATS":
                stats[p[1]] = {k: int(v) for k, v in (x.split("=") for x in p[2:])}
        if stats:
            snaps.append((ts(created), stats))
    if not snaps:
        sys.exit("No successful uploads run with STATS lines found.")
    snaps.sort(key=lambda x: x[0])

    def at(vid, hours):
        target = ts(meta[vid]["date"]) + dt.timedelta(hours=hours)
        pts = [(t, s[vid]["views"]) for t, s in snaps if vid in s]
        b = [p for p in pts if p[0] <= target]
        f = [p for p in pts if p[0] >= target]
        if not b or not f or (f[0][0] - b[-1][0]).total_seconds() > 36 * 3600:
            return ""
        (t0, v0), (t1, v1) = b[-1], f[0]
        if t0 == t1:
            return v0
        return round(v0 + (v1 - v0) * (target - t0).total_seconds() / (t1 - t0).total_seconds())

    rows = []
    for vid, m in meta.items():
        seen = [(t, s[vid]) for t, s in snaps if vid in s]
        if not seen:
            continue
        t, s = seen[-1]
        age = (t - ts(m["date"])).total_seconds() / 86400
        rows.append([vid, m["date"], m["privacy"], m["len"], m["title"], s["views"], s["likes"], s["comments"],
                     round(100 * s["likes"] / s["views"], 2) if s["views"] else "", round(age, 2),
                     at(vid, 24), at(vid, 72), t.strftime("%Y-%m-%dT%H:%M:%SZ")])
    rows.sort(key=lambda x: x[1])
    out = a.out or os.path.join("research", "metrics", dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d") + ".tsv")
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w") as f:
        f.write("id\trelease_utc\tprivacy\tlength\ttitle\tviews\tlikes\tcomments\tlikes_per_100\tage_days\tviews_24h\tviews_72h\tsnapshot_utc\n")
        for x in rows:
            f.write("\t".join(map(str, x)) + "\n")
    print(f"{len(rows)} videos from {len(snaps)} runs (newest {snaps[-1][0]:%Y-%m-%d %H:%M} UTC) -> {out}")


if __name__ == "__main__":
    main()
