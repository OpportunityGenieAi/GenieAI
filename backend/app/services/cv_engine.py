"""Turns the user's answers into a tailored document model (no invented facts), then into PDF or DOCX."""
import io
import re
import unicodedata
from typing import Any, Dict, List, Tuple

from app.services.cv_templates import BY_ID, KEYWORDS

MIN_WORDS, MAX_WORDS = 500, 800
LATIN1_OK = "".join(chr(i) for i in range(32, 256))


def _s(v: Any) -> str:
    """Clean text so the built-in PDF fonts can print it (accents are kept; unsupported symbols are simplified)."""
    t = "" if v is None else str(v)
    t = t.replace("\u2013", "-").replace("\u2014", "-").replace("\u2018", "'").replace("\u2019", "'") \
         .replace("\u201c", '"').replace("\u201d", '"').replace("\u2022", "-").replace("\u2026", "...")
    out = []
    for ch in t:
        if ch in "\n\t" or ch in LATIN1_OK:
            out.append(ch)
        else:
            d = unicodedata.normalize("NFKD", ch).encode("ascii", "ignore").decode()
            out.append(d or "")
    return "".join(out).strip()


def _lines(v: Any) -> List[str]:
    return [re.sub(r"^[\-\*\u2022\s]+", "", _s(x)) for x in str(v or "").split("\n") if _s(x)]


def _words(t: str) -> int:
    return len(re.findall(r"\S+", t))


def _dates(a: str, b: str) -> str:
    a, b = _s(a), _s(b)
    return f"{a} - {b}" if a and b else (a or b)


# ---------------------------------------------------------------- tailoring
def _keywords(purpose: Dict[str, Any]) -> set:
    prof = _s(purpose.get("profession")).lower()
    kind = _s(purpose.get("kind")).lower()
    words = set(KEYWORDS.get(prof, "").split()) | set(KEYWORDS.get(kind, "").split())
    for k in ("scholarship_name", "scholarship_details", "target_course"):
        words |= {w for w in re.findall(r"[a-z]{4,}", _s(purpose.get(k)).lower())}
    return words


def _score(text: str, kw: set) -> int:
    toks = set(re.findall(r"[a-z]{3,}", text.lower()))
    return len(toks & kw)


def _bullets_sorted(lines: List[str], kw: set) -> List[str]:
    idx = sorted(range(len(lines)), key=lambda i: (-_score(lines[i], kw), i))
    return [lines[i] for i in idx]


def _draft_summary(d: Dict[str, Any], purpose: Dict[str, Any]) -> str:
    """Only uses facts the user typed."""
    p = d.get("personal", {})
    edu = (d.get("education") or [{}])[0]
    bits = []
    deg, inst = _s(edu.get("title")), _s(edu.get("institution"))
    if deg and inst:
        bits.append(f"{deg} graduate from {inst}" if not edu.get("ongoing") else f"{deg} student at {inst}")
    elif deg:
        bits.append(deg)
    if _s(edu.get("grade")):
        bits[-1:] = [(bits[-1] if bits else "Candidate") + f" with {_s(edu.get('grade'))}"]
    sk = [x for x in re.split(r"[,\n]", str(d.get("skills", {}).get("technical", ""))) if _s(x)][:4]
    if sk:
        bits.append("skilled in " + ", ".join(_s(x) for x in sk))
    goal = _s(d.get("profile", {}).get("target"))
    prof = _s(purpose.get("profession"))
    sch = _s(purpose.get("scholarship_name"))
    if sch:
        goal = goal or f"to be considered for the {sch}"
    elif prof and prof.lower() not in ("other", "scholarship", "internship"):
        goal = goal or f"seeking a role as {prof.lower()}"
    elif _s(purpose.get("kind")) == "internship":
        goal = goal or "seeking an internship"
    text = ", ".join(bits)
    if goal:
        text = (text + ", " if text else "") + goal
    return (text[:1].upper() + text[1:] + ".") if text else ""


def build_doc(data: Dict[str, Any], doc_type: str, template: Dict[str, Any], purpose: Dict[str, Any]) -> Dict[str, Any]:
    kw = _keywords(purpose)
    p = data.get("personal", {}) or {}
    scholar = _s(purpose.get("kind")).lower() == "scholarship" or bool(_s(purpose.get("scholarship_name")))

    summary = _s(data.get("profile", {}).get("summary")) or _draft_summary(data, purpose)

    def entries(items, title_key="title", org_keys=("institution",), extra=()):
        out = []
        for it in items or []:
            title = _s(it.get(title_key))
            if not title:
                continue
            org = ", ".join(x for x in (_s(it.get(k)) for k in org_keys) if x)
            loc = _s(it.get("location"))
            out.append({
                "title": title, "org": org + (f", {loc}" if loc and loc not in org else ""),
                "dates": _dates(it.get("start"), "Present" if it.get("ongoing") and not _s(it.get("end")) else it.get("end")),
                "bullets": _bullets_sorted(_lines(it.get("bullets")), kw),
                "note": " | ".join(x for x in (_s(it.get(k)) for k in extra) if x),
            })
        return out

    edu = entries(data.get("education"), "title", ("institution",), ("grade", "thesis", "honors"))
    for e, raw in zip(edu, [x for x in (data.get("education") or []) if _s(x.get("title"))]):
        e["note"] = " | ".join(x for x in (
            f"Grade: {_s(raw.get('grade'))}" if _s(raw.get("grade")) else "",
            f"Thesis: {_s(raw.get('thesis'))}" if _s(raw.get("thesis")) else "",
            _s(raw.get("honors")),
        ) if x)

    exp = entries(data.get("experience"), "title", ("employer",))

    def skill_rows():
        sk = data.get("skills", {}) or {}
        rows = []
        for label, key in (("Technical / domain", "technical"), ("Software & tools", "tools"), ("Soft skills", "soft")):
            items = [_s(x) for x in re.split(r"[,\n]", str(sk.get(key) or "")) if _s(x)]
            if items:
                items.sort(key=lambda x: -_score(x, kw))
                rows.append((label, ", ".join(items)))
        return rows

    langs = data.get("languages", {}) or {}
    lang_rows = [r for r in (langs.get("others") or []) if _s(r.get("name"))]

    def simple_entries(items):
        out = []
        for it in items or []:
            t = _s(it.get("title") if isinstance(it, dict) else it)
            if t:
                out.append({"title": t, "org": "", "dates": _s(it.get("dates")) if isinstance(it, dict) else "",
                            "bullets": _lines(it.get("details")) if isinstance(it, dict) else [], "note": ""})
        return out

    sections: Dict[str, Dict[str, Any]] = {}
    def add(key, title, kind, **kw_):
        sections[key] = {"key": key, "title": title, "kind": kind, **kw_}

    if summary:
        add("profile", "Profile" if doc_type != "europass" else "About me", "text", text=summary)
    if edu:
        add("education", "Education and Training", "entries", entries=edu)
    if exp:
        add("experience", "Work Experience", "entries", entries=exp)
    ro = simple_entries(data.get("research"))
    if ro:
        add("research", "Research", "entries", entries=ro)
    pubs = [_s(x) for x in (data.get("publications") or []) if _s(x)]
    if pubs:
        add("publications", "Publications", "list", items=pubs)
    pr = simple_entries(data.get("projects"))
    if pr:
        add("projects", "Projects", "entries", entries=pr)
    rows = skill_rows()
    if rows:
        add("skills", "Digital and Technical Skills" if doc_type == "europass" else "Skills", "skills", rows=rows)
    if _s(langs.get("mother")) or lang_rows:
        add("languages", "Language Skills", "languages", mother=_s(langs.get("mother")), rows=lang_rows, europass=doc_type == "europass")
    for key, title, field in (("honors", "Honors, Grants and Scholarships", "honors"), ("volunteering", "Volunteering and Leadership", "volunteering"),
                              ("certifications", "Certifications and Workshops", "certifications"), ("conferences", "Conferences and Seminars", "conferences")):
        ent = simple_entries(data.get(field))
        if ent:
            add(key, title, "entries", entries=ent)
    ref = _s(data.get("referees"))
    if ref:
        add("referees", "Referees", "text", text=ref)

    # section order: scholarship leads with study + research; jobs lead with experience; Europass keeps its standard order
    if doc_type == "europass":
        order = ["profile", "education", "experience", "research", "publications", "projects", "languages", "skills", "honors", "volunteering", "certifications", "conferences", "referees"]
    elif scholar:
        order = ["profile", "education", "research", "publications", "honors", "experience", "volunteering", "projects", "skills", "languages", "certifications", "conferences", "referees"]
    else:
        order = ["profile", "experience", "skills", "education", "projects", "certifications", "languages", "volunteering", "honors", "research", "publications", "conferences", "referees"]
    ordered = [sections[k] for k in order if k in sections]

    contact = [x for x in (_s(p.get("email")), _s(p.get("phone")), _s(p.get("location"))) if x]
    facts = []
    if _s(p.get("nationality")):
        facts.append(f"Nationality: {_s(p.get('nationality'))}")
    if _s(p.get("dob")):
        facts.append(f"Date of birth: {_s(p.get('dob'))}")
    title_line = _s(data.get("profile", {}).get("target")) if _s(data.get("profile", {}).get("target")) and len(_s(data.get("profile", {}).get("target"))) < 70 else ""
    return {
        "name": _s(p.get("full_name")) or "Your Name", "title": title_line, "contact": contact, "facts": facts,
        "links": [_s(x) for x in (p.get("links") or []) if _s(x)], "photo": data.get("_photo"), "sections": ordered,
    }


def doc_words(doc: Dict[str, Any]) -> int:
    n = _words(doc["name"] + " " + " ".join(doc["contact"] + doc["facts"] + doc["links"]))
    for s in doc["sections"]:
        n += _words(s["title"])
        k = s["kind"]
        if k == "text":
            n += _words(s["text"])
        elif k == "list":
            n += sum(_words(x) for x in s["items"])
        elif k == "skills":
            n += sum(_words(a + " " + b) for a, b in s["rows"])
        elif k == "languages":
            n += _words(s["mother"]) + sum(_words(" ".join(str(v) for v in r.values())) for r in s["rows"])
        elif k == "entries":
            for e in s["entries"]:
                n += _words(" ".join([e["title"], e["org"], e["dates"], e["note"]] + e["bullets"]))
    return n


def fit_to_budget(doc: Dict[str, Any]) -> Tuple[int, bool]:
    """Trim the least relevant optional content until the document is at most 800 words. Returns (words, trimmed)."""
    trimmed = False
    droppable = ["conferences", "certifications", "projects", "volunteering", "honors"]
    guard = 0
    while doc_words(doc) > MAX_WORDS and guard < 200:
        guard += 1
        # 1) drop the last bullet of the entry that has the most bullets (never the first bullet)
        best = None
        for s in doc["sections"]:
            if s["kind"] == "entries":
                for i, e in enumerate(s["entries"]):
                    if len(e["bullets"]) > 2 and (best is None or len(e["bullets"]) > len(best[0]["bullets"])):
                        best = (e, s)
        if best:
            best[0]["bullets"].pop()
            trimmed = True
            continue
        # 2) drop optional sections, least important first
        for k in droppable:
            for s in list(doc["sections"]):
                if s["key"] == k:
                    doc["sections"].remove(s)
                    trimmed = True
                    break
            else:
                continue
            break
        else:
            break
    return doc_words(doc), trimmed


# ---------------------------------------------------------------- PDF
def render_pdf(doc: Dict[str, Any], tpl: Dict[str, Any]) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.lib.utils import ImageReader
    from reportlab.platypus import (BaseDocTemplate, Flowable, Frame, KeepTogether, NextPageTemplate, PageTemplate,
                                    Paragraph, Spacer, Table, TableStyle)
    from xml.sax.saxutils import escape as esc

    W, H = A4
    acc = colors.HexColor(tpl["accent"])
    ink = colors.HexColor("#1F2937")
    soft = colors.HexColor("#5B6472")
    serif = tpl["font"] == "serif"
    F, FB, FI = ("Times-Roman", "Times-Bold", "Times-Italic") if serif else ("Helvetica", "Helvetica-Bold", "Helvetica-Oblique")
    layout, head = tpl["layout"], tpl["head"]
    dark_side = layout == "sidebar" and tpl["id"] in ("cv_slate", "eu_sidebar")
    side_bg = acc if dark_side else colors.HexColor("#EEF0F6")
    side_ink = colors.white if dark_side else ink
    side_soft = colors.HexColor("#D7DEE8") if dark_side else soft

    def ps(name, **k):
        base = dict(fontName=F, fontSize=9.4, leading=12.6, textColor=ink, alignment=TA_LEFT)
        base.update(k)
        return ParagraphStyle(name, **base)

    body, small = ps("b"), ps("s", fontSize=8.6, leading=11.4, textColor=soft)
    etitle = ps("et", fontName=FB, fontSize=10.2, leading=13)
    bullet = ps("bl", leftIndent=10, bulletIndent=1, spaceAfter=1.2)
    side_body = ps("sb", fontSize=8.8, leading=11.8, textColor=side_ink)
    side_h = ps("sh", fontName=FB, fontSize=9.6, leading=12, textColor=side_ink, spaceBefore=10, spaceAfter=3)

    class Photo(Flowable):
        def __init__(self, raw, size, circle=True):
            super().__init__()
            self.raw, self.size, self.circle = raw, size, circle
            self.width = self.height = size

        def draw(self):
            c = self.canv
            c.saveState()
            p = c.beginPath()
            if self.circle:
                p.circle(self.size / 2, self.size / 2, self.size / 2)
            else:
                p.rect(0, 0, self.size, self.size)
            c.clipPath(p, stroke=0)
            try:
                c.drawImage(ImageReader(io.BytesIO(self.raw)), 0, 0, self.size, self.size, preserveAspectRatio=True, anchor="c", mask="auto")
            finally:
                c.restoreState()

    def heading(title, w, side=False):
        t = esc(title)
        if side:
            return [Paragraph(t.upper(), side_h)]
        if head == "caps":
            return [Spacer(1, 7), Paragraph(f'<font color="{tpl["accent"]}"><b>{t.upper()}</b></font>', ps("h1", fontSize=10, leading=13, spaceAfter=2))]
        if head == "band":
            tb = Table([[Paragraph(f'<font color="white"><b>{t.upper()}</b></font>', ps("h2", fontSize=9.6, leading=12))]], colWidths=[w])
            tb.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), acc), ("LEFTPADDING", (0, 0), (-1, -1), 6), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
            return [Spacer(1, 8), tb, Spacer(1, 4)]
        tb = Table([[Paragraph(f'<font color="{tpl["accent"]}"><b>{t}</b></font>', ps("h3", fontName=FB, fontSize=11.5, leading=14))]], colWidths=[w])
        tb.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.9, acc), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
        return [Spacer(1, 8), tb, Spacer(1, 4)]

    def entry_flow(e, side=False):
        st = side_body if side else body
        head_txt = f"<b>{esc(e['title'])}</b>"
        right = esc(e["dates"])
        out = []
        if right and not side:
            t = Table([[Paragraph(head_txt, etitle), Paragraph(f"<font color='#5B6472'>{right}</font>", ps("d", fontSize=8.6, alignment=2))]], colWidths=["72%", "28%"])
            t.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
            out.append(t)
        else:
            out.append(Paragraph(head_txt + (f" <font size=8 color='{'#D7DEE8' if (side and dark_side) else '#5B6472'}'>({right})</font>" if right else ""), st))
        if e["org"]:
            out.append(Paragraph(f"<i>{esc(e['org'])}</i>", ps("o", fontName=FI, textColor=side_soft if side else soft, fontSize=8.9, leading=11.5)))
        if e["note"]:
            out.append(Paragraph(esc(e["note"]), small))
        for b in e["bullets"]:
            out.append(Paragraph(esc(b), bullet, bulletText="\u2022"))
        out.append(Spacer(1, 4))
        return out

    def section_flow(s, w, side=False):
        st = side_body if side else body
        flow = []
        k = s["kind"]
        if k == "text":
            flow.append(Paragraph(esc(s["text"]), st))
        elif k == "list":
            for x in s["items"]:
                flow.append(Paragraph(esc(x), bullet if not side else ps("sbl", fontSize=8.8, leading=11.6, textColor=side_ink, leftIndent=9, bulletIndent=0), bulletText="\u2022"))
        elif k == "skills":
            for a, b in s["rows"]:
                flow.append(Paragraph(f"<b>{esc(a)}:</b> {esc(b)}", st))
                flow.append(Spacer(1, 2))
        elif k == "languages":
            if s["mother"]:
                flow.append(Paragraph(f"<b>Mother tongue(s):</b> {esc(s['mother'])}", st))
                flow.append(Spacer(1, 3))
            rows = s["rows"]
            if rows and s["europass"] and not side:
                data = [["", "Listening", "Reading", "Interaction", "Production", "Writing"]]
                for r in rows:
                    data.append([_s(r.get("name"))] + [_s(r.get(k_)) or "-" for k_ in ("listening", "reading", "interaction", "production", "writing")])
                cw = (w - 36 * mm) / 5
                t = Table([[Paragraph(esc(c), ps("tc", fontSize=7.6, leading=9.4, fontName=FB if i == 0 or j == 0 else F)) for j, c in enumerate(row)] for i, row in enumerate(data)], colWidths=[36 * mm] + [cw] * 5)
                t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EAF0FB")), ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#C5CEDD")),
                                        ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
                flow.append(t)
                flow.append(Paragraph("Levels: A1/A2 basic user, B1/B2 independent user, C1/C2 proficient user (CEFR).", small))
            else:
                for r in rows:
                    lv = [f"{_s(r.get(k_))}" for k_ in ("listening", "reading", "interaction", "production", "writing")]
                    lvl = max(lv, key=lambda x: x) if any(lv) else ""
                    cert = _s(r.get("certificate"))
                    flow.append(Paragraph(f"<b>{esc(_s(r.get('name')))}</b>" + (f" - {esc(lvl)}" if lvl else "") + (f" ({esc(cert)})" if cert else ""), st))
            for r in rows:
                if s["europass"] and not side and _s(r.get("certificate")):
                    flow.append(Paragraph(f"{esc(_s(r.get('name')))} certificate: {esc(_s(r.get('certificate')))}", small))
        elif k == "entries":
            for e in s["entries"]:
                flow += entry_flow(e, side)
        return flow

    def draw_name_block(doc_, w, white=False):
        c1 = "white" if white else tpl["accent"]
        out = [Paragraph(f'<font color="{c1}"><b>{esc(doc_["name"])}</b></font>', ps("nm", fontName=FB, fontSize=24, leading=28))]
        if doc_["title"]:
            out.append(Paragraph(f'<font color="{"#F1F5F9" if white else "#5B6472"}">{esc(doc_["title"])}</font>', ps("tt", fontSize=11, leading=14)))
        return out

    def contact_lines(doc_, st):
        out = [Paragraph(esc(x), st) for x in doc_["contact"] + doc_["facts"] + doc_["links"]]
        return out

    buf = io.BytesIO()
    pdf = BaseDocTemplate(buf, pagesize=A4, title=doc["name"] + " - CV", author=doc["name"], leftMargin=16 * mm, rightMargin=16 * mm, topMargin=14 * mm, bottomMargin=14 * mm)
    photo = Photo(doc["photo"], 30 * mm, circle=tpl["id"] not in ("eu_classic",)) if doc.get("photo") and tpl.get("photo") else None

    story: List[Any] = []
    sections = doc["sections"]

    if layout == "single" or layout == "banner":
        lm = 16 * mm
        full_w = W - 2 * lm
        if layout == "banner":
            bh = 46 * mm
            def banner_bg(c, d):
                c.saveState(); c.setFillColor(acc); c.rect(0, H - bh, W, bh, stroke=0, fill=1); c.restoreState()
            first = PageTemplate(id="first", frames=[Frame(lm, 14 * mm, full_w, H - bh - 14 * mm - 6 * mm, id="f1", leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)], onPage=banner_bg)
            later = PageTemplate(id="later", frames=[Frame(lm, 14 * mm, full_w, H - 28 * mm, id="f2", leftPadding=0, rightPadding=0)])
            pdf.addPageTemplates([first, later])
            # header content drawn as a floating table over the band
            txt = draw_name_block(doc, full_w, white=True) + contact_lines(doc, ps("bc", textColor=colors.white, fontSize=8.8, leading=11.5))
            def banner_text(c, d):
                banner_bg(c, d)
                from reportlab.platypus import Frame as _F
                cell = [txt] if not photo else None
                fr = _F(lm, H - bh + 3 * mm, full_w - (36 * mm if photo else 0), bh - 6 * mm, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, showBoundary=0)
                fr.addFromList(list(txt), c)
                if photo:
                    c.saveState(); c.translate(W - lm - 30 * mm, H - bh + 8 * mm); photo.drawOn(c, 0, 0); c.restoreState()
            first.onPage = banner_text
            story.append(NextPageTemplate("later"))
        else:
            pdf.addPageTemplates([PageTemplate(id="p", frames=[Frame(lm, 14 * mm, full_w, H - 28 * mm, id="f", leftPadding=0, rightPadding=0)])])
            head_cells = [[draw_name_block(doc, full_w) + contact_lines(doc, ps("c", fontSize=8.8, leading=11.5, textColor=soft))] + ([photo] if photo else [])]
            ht = Table(head_cells, colWidths=[full_w - (34 * mm if photo else 0)] + ([34 * mm] if photo else []))
            ht.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0)]))
            story.append(ht)
        for s in sections:
            story.append(KeepTogether(heading(s["title"], full_w) + section_flow(s, full_w)[:3]))
            story += section_flow(s, full_w)[3:]
    elif layout == "label":
        lm = 16 * mm
        full_w = W - 2 * lm
        pdf.addPageTemplates([PageTemplate(id="p", frames=[Frame(lm, 14 * mm, full_w, H - 28 * mm, id="f", leftPadding=0, rightPadding=0)])])
        hdr = [[draw_name_block(doc, full_w) + contact_lines(doc, ps("c", fontSize=8.8, leading=11.5, textColor=soft))] + ([photo] if photo else [])]
        ht = Table(hdr, colWidths=[full_w - (34 * mm if photo else 0)] + ([34 * mm] if photo else []))
        ht.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("LINEBELOW", (0, 0), (-1, -1), 1.5, acc), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
        story.append(ht)
        lw = 44 * mm
        for s in sections:
            content = section_flow(s, full_w - lw)
            t = Table([[Paragraph(f'<font color="{tpl["accent"]}"><b>{esc(s["title"])}</b></font>', ps("lh", fontName=FB, fontSize=9.6, leading=12)), content]], colWidths=[lw, full_w - lw])
            t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 6), ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#C5CEDD"))]))
            story.append(t)
    else:  # sidebar
        sw = 62 * mm
        mx = sw + 12 * mm
        mw = W - mx - 12 * mm
        def side_bg_draw(c, d):
            c.saveState(); c.setFillColor(side_bg); c.rect(0, 0, sw + 6 * mm, H, stroke=0, fill=1); c.restoreState()
        first = PageTemplate(id="first", frames=[
            Frame(6 * mm, 12 * mm, sw - 4 * mm, H - 24 * mm, id="side", leftPadding=4 * mm, rightPadding=2 * mm),
            Frame(mx, 12 * mm, mw, H - 24 * mm, id="main", leftPadding=0, rightPadding=0)], onPage=side_bg_draw)
        later = PageTemplate(id="later", frames=[Frame(16 * mm, 14 * mm, W - 32 * mm, H - 28 * mm, id="all", leftPadding=0, rightPadding=0)])
        pdf.addPageTemplates([first, later])
        main_w = mw
        side_keys = ("skills", "languages", "certifications")
        side, main = [s for s in sections if s["key"] in side_keys], [s for s in sections if s["key"] not in side_keys]
        if photo:
            story += [Spacer(1, 2 * mm), photo, Spacer(1, 3 * mm)]
        story += [Paragraph(f'<font color="{"white" if dark_side else tpl["accent"]}"><b>{esc(doc["name"])}</b></font>', ps("sn", fontName=FB, fontSize=16, leading=19))]
        if doc["title"]:
            story.append(Paragraph(esc(doc["title"]), ps("st", fontSize=9.4, leading=12, textColor=side_soft)))
        story.append(Paragraph("CONTACT", side_h))
        story += contact_lines(doc, side_body)
        for s in side:
            story += heading(s["title"], sw, side=True) + section_flow(s, sw, side=True)
        from reportlab.platypus import FrameBreak
        story.append(FrameBreak())
        story.append(NextPageTemplate("later"))
        for s in main:
            story += heading(s["title"], main_w) + section_flow(s, main_w)

    pdf.build(story)
    return buf.getvalue()


# ---------------------------------------------------------------- DOCX
def render_docx(doc: Dict[str, Any], tpl: Dict[str, Any]) -> bytes:
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Mm, Pt, RGBColor

    acc_hex = tpl["accent"].lstrip("#")
    acc = RGBColor.from_string(acc_hex.upper())
    font = "Times New Roman" if tpl["font"] == "serif" else "Calibri"
    d = Document()
    sec = d.sections[0]
    sec.page_width, sec.page_height = Mm(210), Mm(297)
    sec.left_margin = sec.right_margin = Mm(16)
    sec.top_margin = sec.bottom_margin = Mm(14)
    st = d.styles["Normal"]
    st.font.name, st.font.size = font, Pt(10)
    st.element.rPr.rFonts.set(qn("w:eastAsia"), font)
    st.paragraph_format.space_after = Pt(2)

    def shade(cell, hex_):
        tcPr = cell._tc.get_or_add_tcPr()
        sh = OxmlElement("w:shd"); sh.set(qn("w:val"), "clear"); sh.set(qn("w:color"), "auto"); sh.set(qn("w:fill"), hex_)
        tcPr.append(sh)

    def border_bottom(p, hex_=acc_hex):
        pPr = p._p.get_or_add_pPr()
        b = OxmlElement("w:pBdr"); bt = OxmlElement("w:bottom")
        for k, v in (("w:val", "single"), ("w:sz", "8"), ("w:space", "1"), ("w:color", hex_)):
            bt.set(qn(k), v)
        b.append(bt); pPr.append(b)

    def run(p, text, bold=False, italic=False, color=None, size=None):
        r = p.add_run(text); r.bold, r.italic = bold, italic
        if color is not None: r.font.color.rgb = color
        if size: r.font.size = Pt(size)
        return r

    def head(container, title, white=False):
        p = container.add_paragraph()
        p.paragraph_format.space_before, p.paragraph_format.space_after = Pt(8), Pt(2)
        run(p, title.upper() if tpl["head"] in ("caps",) else title, bold=True, color=acc if not white else RGBColor(255, 255, 255), size=11)
        if tpl["head"] in ("rule", "label"):
            border_bottom(p)
        if tpl["head"] == "band":
            pPr = p._p.get_or_add_pPr(); sh = OxmlElement("w:shd"); sh.set(qn("w:val"), "clear"); sh.set(qn("w:fill"), acc_hex); pPr.append(sh)
            for r_ in p.runs: r_.font.color.rgb = RGBColor(255, 255, 255)

    def body_of(container, s, light=False):
        col = RGBColor(255, 255, 255) if light else None
        k = s["kind"]
        if k == "text":
            run(container.add_paragraph(), s["text"], color=col)
        elif k == "list":
            for x in s["items"]:
                p = container.add_paragraph(style="List Bullet"); run(p, x, color=col)
        elif k == "skills":
            for a, b in s["rows"]:
                p = container.add_paragraph(); run(p, a + ": ", bold=True, color=col); run(p, b, color=col)
        elif k == "languages":
            if s["mother"]:
                p = container.add_paragraph(); run(p, "Mother tongue(s): ", bold=True, color=col); run(p, s["mother"], color=col)
            rows = s["rows"]
            if rows and s["europass"] and not light:
                t = container.add_table(rows=1, cols=6); t.style = "Table Grid"
                for i, h in enumerate(["", "Listening", "Reading", "Interaction", "Production", "Writing"]):
                    t.rows[0].cells[i].text = h
                    shade(t.rows[0].cells[i], "EAF0FB")
                for r in rows:
                    cells = t.add_row().cells
                    for i, v in enumerate([_s(r.get("name"))] + [_s(r.get(k_)) or "-" for k_ in ("listening", "reading", "interaction", "production", "writing")]):
                        cells[i].text = v
                for r_ in t.rows:
                    for c in r_.cells:
                        for pp in c.paragraphs:
                            for rr in pp.runs: rr.font.size = Pt(8.5)
                container.add_paragraph("Levels: A1/A2 basic user, B1/B2 independent user, C1/C2 proficient user (CEFR).").runs[0].font.size = Pt(8)
            else:
                for r in rows:
                    lv = [_s(r.get(k_)) for k_ in ("listening", "reading", "interaction", "production", "writing")]
                    p = container.add_paragraph(); run(p, _s(r.get("name")), bold=True, color=col)
                    if any(lv): run(p, " - " + max(lv), color=col)
                    if _s(r.get("certificate")): run(p, f" ({_s(r.get('certificate'))})", color=col)
        elif k == "entries":
            for e in s["entries"]:
                p = container.add_paragraph(); p.paragraph_format.space_before = Pt(4)
                run(p, e["title"], bold=True, color=col)
                if e["dates"]: run(p, "   " + e["dates"], color=col or RGBColor(0x5B, 0x64, 0x72), size=9)
                if e["org"]: run(container.add_paragraph(), e["org"], italic=True, color=col or RGBColor(0x5B, 0x64, 0x72))
                if e["note"]: run(container.add_paragraph(), e["note"], color=col, size=9)
                for b in e["bullets"]:
                    run(container.add_paragraph(style="List Bullet"), b, color=col)

    def widths(tbl, mms):
        tbl.autofit = False
        for i, w_ in enumerate(mms):
            tbl.columns[i].width = Mm(w_)
            for c_ in tbl.columns[i].cells:
                c_.width = Mm(w_)

    def trim_first(cell):
        p0 = cell.paragraphs[0]
        if not p0.text and len(cell.paragraphs) > 1 and not p0.runs:
            p0._element.getparent().remove(p0._element)

    def photo_into(container):
        if doc.get("photo") and tpl.get("photo"):
            try:
                container.add_paragraph().add_run().add_picture(io.BytesIO(doc["photo"]), width=Mm(28))
            except Exception:
                pass

    def contact_into(container, light=False):
        col = RGBColor(255, 255, 255) if light else RGBColor(0x5B, 0x64, 0x72)
        for x in doc["contact"] + doc["facts"] + doc["links"]:
            run(container.add_paragraph(), x, color=col, size=9)

    layout = tpl["layout"]
    if layout == "banner":
        t = d.add_table(rows=1, cols=2 if (doc.get("photo") and tpl.get("photo")) else 1)
        c = t.rows[0].cells[0]; shade(c, acc_hex)
        run(c.paragraphs[0], doc["name"], bold=True, color=RGBColor(255, 255, 255), size=24)
        if doc["title"]: run(c.add_paragraph(), doc["title"], color=RGBColor(255, 255, 255), size=11)
        contact_into(c, light=True)
        if len(t.rows[0].cells) > 1:
            shade(t.rows[0].cells[1], acc_hex); photo_into(t.rows[0].cells[1])
        for s in doc["sections"]:
            head(d, s["title"]); body_of(d, s)
    elif layout == "sidebar":
        t = d.add_table(rows=1, cols=2)
        left, right = t.rows[0].cells
        widths(t, [58, 118])
        dark = tpl["id"] in ("cv_slate", "eu_sidebar")
        shade(left, acc_hex if dark else "EEF0F6")
        light = dark
        photo_into(left)
        run(left.paragraphs[0], doc["name"], bold=True, color=RGBColor(255, 255, 255) if dark else acc, size=15)
        if doc["title"]: run(left.add_paragraph(), doc["title"], color=RGBColor(255, 255, 255) if dark else None, size=9.5)
        head(left, "Contact", white=light); contact_into(left, light=light)
        for s in doc["sections"]:
            if s["key"] in ("skills", "languages", "certifications"):
                head(left, s["title"], white=light); body_of(left, s, light=light)
        first = True
        for s in doc["sections"]:
            if s["key"] not in ("skills", "languages", "certifications"):
                head(right, s["title"]); body_of(right, s)
        trim_first(right)
    elif layout == "label":
        p = d.add_paragraph(); run(p, doc["name"], bold=True, color=acc, size=24)
        photo_into(d)
        if doc["title"]: run(d.add_paragraph(), doc["title"], size=11)
        contact_into(d); border_bottom(d.paragraphs[-1])
        for s in doc["sections"]:
            t = d.add_table(rows=1, cols=2)
            a, b = t.rows[0].cells
            widths(t, [42, 134])
            run(a.paragraphs[0], s["title"], bold=True, color=acc, size=10)
            body_of(b, s)
            trim_first(b)
            d.add_paragraph().paragraph_format.space_after = Pt(0)
    else:
        p = d.add_paragraph(); run(p, doc["name"], bold=True, color=acc, size=24)
        if doc["title"]: run(d.add_paragraph(), doc["title"], size=11)
        contact_into(d)
        photo_into(d)
        for s in doc["sections"]:
            head(d, s["title"]); body_of(d, s)

    out = io.BytesIO(); d.save(out)
    return out.getvalue()
