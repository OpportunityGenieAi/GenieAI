"""Import scholarships from a JSON file, skipping any already in the database.

Run from the backend folder (where the `app` package lives):
    python import_scholarships.py scholarships_batch2.json            # dry run: shows what would be added/skipped
    python import_scholarships.py scholarships_batch2.json --commit   # actually inserts
    add --allow-similar to also add ones that were only skipped for a 'similar name' (not same name / same link)

With no file name it uses scholarships_new.json (the first batch).
Safe to re-run: existing rows are skipped. Inserts directly, so it sends no push notifications.

A scholarship is skipped when its name matches an existing one, its specific official link matches,
or its name is clearly a shorter/longer form of an existing name (the dry run shows which one, so you can review).
"""
import json
import re
import sys
import unicodedata
from pathlib import Path
from urllib.parse import urlparse

STOP = {"the", "scholarship", "scholarships", "programme", "program", "project"}


def tokens(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    s = s.lower().replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return frozenset(t for t in s.split() if t not in STOP)


def norm_name(s):
    return " ".join(sorted(tokens(s)))


def norm_link(u):
    """Only specific links count as identifiers; bare homepages are shared by many programmes."""
    p = urlparse((u or "").strip().lower())
    host = p.netloc[4:] if p.netloc.startswith("www.") else p.netloc
    path = p.path.rstrip("/")
    return f"{host}{path}" if len(path) > 1 else ""


def find_match(row, existing):
    """Returns (reason, existing_name) if the row duplicates something, else None."""
    t, lk = tokens(row["name"]), norm_link(row["official_link"])
    for name, link in existing:
        et = tokens(name)
        if t == et:
            return "same name", name
        if lk and lk == norm_link(link):
            return "same link", name
    for name, _ in existing:
        et = tokens(name)
        small, big = (t, et) if len(t) <= len(et) else (et, t)
        if len(small) >= 2 and small <= big:
            return "similar name", name
    return None


def plan(candidates, existing, allow_similar=False):
    """existing: iterable of (name, official_link). Returns (to_add, skipped[(row, reason, matched_name)])."""
    pool = list(existing)
    batch_names = set()
    to_add, skipped = [], []
    for row in candidates:
        m = find_match(row, pool)
        if not m and tokens(row["name"]) in batch_names:
            m = ("same name (in this file)", row["name"])
        if m and allow_similar and m[0] == "similar name":
            m = None
        if m:
            skipped.append((row, m[0], m[1]))
        else:
            to_add.append(row)
            batch_names.add(tokens(row["name"]))
    return to_add, skipped


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    commit = "--commit" in sys.argv
    allow_similar = "--allow-similar" in sys.argv
    data = Path(args[0]) if args else Path(__file__).with_name("scholarships_new.json")
    rows = json.loads(data.read_text(encoding="utf-8"))
    from app.database import SessionLocal
    from app.models import Scholarship

    db = SessionLocal()
    try:
        existing = [(s.name, s.official_link) for s in db.query(Scholarship).all()]
        to_add, skipped = plan(rows, existing, allow_similar)
        print(f"File: {data.name} | in file: {len(rows)} | already in DB: {len(existing)}")
        print(f"Will add: {len(to_add)} | skipped as duplicates: {len(skipped)}")
        for row, why, other in skipped:
            print(f"  SKIP ({why}): {row['country']} - {row['name']}   <-- matches: {other}")
        print("\nWill add:")
        for row in to_add:
            print(f"  + {row['country']} - {row['name']}")
        if not commit:
            print("\nDry run only. Re-run with --commit to insert.")
            return
        for row in to_add:
            db.add(Scholarship(**row))
        db.commit()
        print(f"Inserted {len(to_add)} scholarships.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
