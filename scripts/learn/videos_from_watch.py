#!/usr/bin/env python3
"""Emit the learn-pages video list from the site's own watch data.

Every lesson that already has a video on the site (`scripts/watch-videos-data.mjs`,
which only lists videos that are public and live) becomes a row on its grade's
/learn page. Lessons that also have an article keep their article row; the
article-less ones are added from here.

Usage: videos_from_watch.py [--out FILE]
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WATCH = os.path.join(HERE, "..", "watch-videos-data.mjs")

# grade number -> learn page slug (must match PAGES in build_learn.py)
PAGE_BY_GRADE = {5: "prim5-english-t1", 7: "prep1-english-t1", 8: "prep2-english-t1", 9: "prep3-english-t1"}


def entries(path):
    src = open(path, encoding="utf-8").read()
    # split on object boundaries of the flat records
    out = []
    for m in re.finditer(r'\{\s*id:\s*"([^"]+)",(.*?)\n  \}', src, re.S):
        body = m.group(2)
        def field(name):
            mm = re.search(r'\b%s:\s*"((?:[^"\\]|\\.)*)"' % name, body)
            return mm.group(1) if mm else None
        def num(name):
            mm = re.search(r'\b%s:\s*(-?\d+)' % name, body)
            return int(mm.group(1)) if mm else None
        out.append({
            "id": m.group(1),
            "youtubeId": field("youtubeId"),
            "subject": field("subject"),
            "grade": num("grade"),
            "unit": num("unit"),
            "lesson": num("lesson"),
            "titleAr": field("titleAr"),
            "uploadDate": field("uploadDate"),
        })
    return out


def main():
    out_path = None
    if "--out" in sys.argv:
        out_path = sys.argv[sys.argv.index("--out") + 1]
    rows = []
    skipped = []
    for r in entries(WATCH):
        if r["subject"] != "english":
            continue
        page = PAGE_BY_GRADE.get(r["grade"])
        if not page or not r["youtubeId"] or not r["unit"] or not r["lesson"]:
            skipped.append(r["id"])
            continue
        disp = ("Unit %d Lesson %d %s" % (r["unit"], r["lesson"], r["titleAr"] or "")).strip()
        rows.append({
            "page": page,
            # The watch page this video already has on the site (the watch data id is
            # the page slug). Without it the /learn/ row falls back to YouTube even
            # though a lesson page exists (idea 349).
            "watch": r["id"],
            "unit": r["unit"],
            "lesson": r["lesson"],
            "video_id": r["youtubeId"],
            "title": disp,
            "disp": disp,
        })
    payload = json.dumps(rows, ensure_ascii=False, indent=1)
    if out_path:
        open(out_path, "w", encoding="utf-8").write(payload + "\n")
    by_page = {}
    for r in rows:
        by_page[r["page"]] = by_page.get(r["page"], 0) + 1
    print(json.dumps({"rows": len(rows), "by_page": by_page, "skipped": len(skipped), "out": out_path}, ensure_ascii=False))


if __name__ == "__main__":
    main()
