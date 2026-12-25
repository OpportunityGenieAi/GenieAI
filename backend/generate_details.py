"""Drafts the Request Info page for every scholarship (intro, requirements, documents, process, fee, notes).

Run from the backend folder, with DATABASE_URL and GEMINI_API_KEY (or ANTHROPIC_API_KEY) set in YOUR terminal.
Never paste those into a chat.

  python generate_details.py --limit 5 --preview details_preview.json    # try 5, nothing is saved
  python generate_details.py --limit 40 --commit                          # saves the next 40 without details
  python generate_details.py --commit                                     # all remaining (can resume any time)
  python generate_details.py --only "chevening" --force --commit          # redo one scholarship

The free Gemini plan has a daily limit. If it runs out the script waits and stops cleanly; run it again the
next day and it carries on where it stopped. Review a sample with --preview before saving everything.
"""
import argparse
import json
import sys
import time
from datetime import date

from app.database import SessionLocal
from app.models import Scholarship

SYSTEM = """You write the "Request Info" page of a scholarship app for students in Africa, Asia and the Middle East. Write ONE scholarship at a time, using what you genuinely know about that specific programme, its provider and its host country.

Accuracy rules (most important):
- Never invent facts. If you are not sure of a fee, score, date, age limit or rule, write "Not confirmed. Check the official page." instead of guessing. Confidence beats completeness.
- Do not state a language-test score unless you know it. Only list tests the programme really accepts. If none is required, return an empty list and say so in "academic".
- For programmes that run every year, give the usual cycle (for example "usually opens in September and closes in October") and say the dates change every year.
- Never promise selection, admission or a visa.

Uniqueness rules:
- Everything must be specific to THIS scholarship. Name its real eligibility rules, its real portal or process, its real quirks (return-home rule, age limit, one application per year, nomination by a university, separate admission step, medical or interview stage, etc.).
- The intro (50-70 words) must name the actual disciplines or fields offered and who the scholarship is for, in your own words. No filler such as "prestigious opportunity" or "unlock your potential".
- Vary sentence structure from one scholarship to the next. Keep plain, friendly English.

Reply with JSON only (no markdown), exactly this shape:
{
 "intro": "50-70 words, mentions the disciplines offered",
 "disciplines": ["up to 6 fields or 'All fields'"],
 "funding": "what is covered: tuition, monthly stipend, flights, insurance, etc., with amounts only if you are sure",
 "period": "application period / usual deadline",
 "fee": "application fee, or 'No application fee' only if you are sure, else 'Not confirmed. Check the official page.'",
 "academic": "academic requirements in 2-4 sentences",
 "language": [{"test": "IELTS", "score": "6.5"}],
 "interview": "Required" | "Not required" | "Possible" | "Not confirmed",
 "documents": ["4-8 required documents"],
 "process": ["4-7 numbered steps, each one short sentence, real portal names where known"],
 "crucial": ["2-4 distinctive things a student must know"],
 "confidence": "high" | "medium" | "low"
}
Use "low" confidence when you know little about the programme; then keep claims minimal and point students to the official page."""

EXAMPLE_STYLE = """Style reference only (do not copy wording): for the Chevening Scholarship the intro names the one-year UK master's across any subject; the notes mention the two-year return-home rule, the 2,800 working hours requirement, three course choices and two references; the process names the Chevening online application, the interview, and the university offer."""


def build_prompt(s):
    return (
        f"{EXAMPLE_STYLE}\n\nSCHOLARSHIP RECORD\nName: {s.name}\nProvider: {s.provider}\nCountry: {s.country}\n"
        f"Level: {s.level}\nField: {s.field}\nFunding: {s.funding}\nDeadline window: {s.deadline_window}\n"
        f"Official link: {s.official_link}\nTags: {', '.join(s.tags or [])}\nShort description: {s.blurb}\n"
    )


def clean(data):
    def lst(v, n, m=260):
        return [str(x).strip()[:m] for x in v if str(x).strip()][:n] if isinstance(v, list) else []

    lang = []
    for r in data.get("language") or []:
        if isinstance(r, dict) and r.get("test"):
            lang.append({"test": str(r["test"])[:40], "score": str(r.get("score", ""))[:40]})
    out = {
        "intro": str(data.get("intro", "")).strip()[:700],
        "disciplines": lst(data.get("disciplines"), 6, 60),
        "funding": str(data.get("funding", "")).strip()[:500],
        "period": str(data.get("period", "")).strip()[:300],
        "fee": str(data.get("fee", "")).strip()[:200],
        "academic": str(data.get("academic", "")).strip()[:900],
        "language": lang[:6],
        "interview": str(data.get("interview", "Not confirmed")).strip()[:30],
        "documents": lst(data.get("documents"), 8),
        "process": lst(data.get("process"), 7),
        "crucial": lst(data.get("crucial"), 4),
        "confidence": data.get("confidence") if data.get("confidence") in ("high", "medium", "low") else "medium",
        "updated": date.today().isoformat(),
    }
    if not out["intro"] or not out["process"] or not out["documents"]:
        raise ValueError("incomplete answer")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--commit", action="store_true")
    ap.add_argument("--preview", default="")
    ap.add_argument("--delay", type=float, default=4.0, help="seconds between requests")
    a = ap.parse_args()
    if not a.commit and not a.preview:
        sys.exit(__doc__)

    from app.routers.advisor import _generate  # same model setup as the in-app advisor

    db = SessionLocal()
    preview, done, failed = [], 0, 0
    try:
        rows = db.query(Scholarship).order_by(Scholarship.name).all()
        todo = [s for s in rows if (a.force or not getattr(s, "details", None)) and a.only.lower() in s.name.lower()
                and not (getattr(s, "details", None) or {}).get("manual")]
        if a.limit:
            todo = todo[: a.limit]
        print(f"{len(todo)} scholarship(s) to write ({len(rows)} in the catalog).")
        for i, s in enumerate(todo, 1):
            for attempt in (1, 2, 3):
                try:
                    text = _generate(db, SYSTEM, [{"role": "user", "content": build_prompt(s)}], 2200)
                    data = clean(json.loads(text[text.index("{"): text.rindex("}") + 1], strict=False))
                    break
                except Exception as e:  # busy / quota / bad JSON
                    msg = str(getattr(e, "detail", e))[:100]
                    print(f"  retry {attempt} for {s.name}: {msg}")
                    time.sleep(30 if attempt == 2 else 10)
                    data = None
            if not data:
                failed += 1
                if failed >= 5 and done == 0:
                    sys.exit("Five failures in a row. Check your API key and quota, then run again.")
                continue
            if a.commit:
                s.details = data
                db.commit()
            preview.append({"name": s.name, "details": data})
            done += 1
            print(f"[{i}/{len(todo)}] {s.name}  ({data['confidence']})")
            time.sleep(a.delay)
        if a.preview:
            with open(a.preview, "w", encoding="utf-8") as f:
                json.dump(preview, f, ensure_ascii=False, indent=2)
            print("Wrote preview to", a.preview)
        print(f"Finished: {done} written, {failed} failed. {'Saved to the database.' if a.commit else 'Nothing was saved (preview).'}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
