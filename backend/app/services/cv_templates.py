"""The CV template catalogue. All designs are original; ids are used by the app and by the renderer."""

# layout: single | sidebar | banner | label
TEMPLATES = [
    # --- CV ---
    {"id": "cv_classic",  "name": "Classic",        "kind": "cv",       "layout": "single",  "accent": "#1F3A5F", "font": "serif", "head": "rule"},
    {"id": "cv_slate",    "name": "Slate Sidebar",  "kind": "cv",       "layout": "sidebar", "accent": "#2F3E4E", "font": "sans",  "head": "caps", "photo": True},
    {"id": "cv_teal",     "name": "Teal Banner",    "kind": "cv",       "layout": "banner",  "accent": "#0F7A74", "font": "sans",  "head": "band", "photo": True},
    {"id": "cv_academic", "name": "Academic",       "kind": "cv",       "layout": "single",  "accent": "#7A1F2B", "font": "serif", "head": "caps"},
    # --- Europass ---
    {"id": "eu_classic",  "name": "Europass Classic", "kind": "europass", "layout": "label",   "accent": "#0E47CB", "font": "sans", "head": "label", "photo": True},
    {"id": "eu_sidebar",  "name": "Europass Sidebar", "kind": "europass", "layout": "sidebar", "accent": "#0E47CB", "font": "sans", "head": "caps",  "photo": True},
    {"id": "eu_modern",   "name": "Europass Modern",  "kind": "europass", "layout": "banner",  "accent": "#1B5FE0", "font": "sans", "head": "rule",  "photo": True},
    {"id": "eu_academic", "name": "Europass Academic", "kind": "europass", "layout": "label",  "accent": "#0A3A9C", "font": "serif", "head": "label"},
    # --- Resume ---
    {"id": "rs_clean",    "name": "Clean",          "kind": "resume",   "layout": "single",  "accent": "#333F50", "font": "sans",  "head": "rule"},
    {"id": "rs_bold",     "name": "Bold Bars",      "kind": "resume",   "layout": "single",  "accent": "#C2410C", "font": "sans",  "head": "band"},
    {"id": "rs_side",     "name": "Light Sidebar",  "kind": "resume",   "layout": "sidebar", "accent": "#5B4B8A", "font": "sans",  "head": "caps",  "photo": True},
    {"id": "rs_banner",   "name": "Amber Banner",   "kind": "resume",   "layout": "banner",  "accent": "#B45309", "font": "sans",  "head": "caps",  "photo": True},
]
BY_ID = {t["id"]: t for t in TEMPLATES}

PROFESSIONS = [
    "Nurse", "Teacher", "Engineer", "Agriculture", "Barrister / Lawyer", "Farm worker", "Plumber",
    "Accountant", "Caregiver", "Internship", "Scholarship", "Other",
]

# Words a reviewer for that field looks for. Used only to ORDER what the user wrote, never to add claims.
KEYWORDS = {
    "nurse": "patient care clinical ward medication hospital health nursing safeguarding infection triage records",
    "teacher": "teaching lesson curriculum classroom students learners assessment pupils school education mentoring",
    "engineer": "design systems project technical software cad testing maintenance analysis construction electrical mechanical civil",
    "agriculture": "crop farm soil irrigation livestock agronomy harvest yield field agricultural production",
    "barrister / lawyer": "law legal court case research drafting contract advocacy litigation compliance clients",
    "farm worker": "farm crops harvest machinery livestock planting field seasonal tractor irrigation",
    "plumber": "plumbing pipe installation repair heating boiler fittings maintenance site safety",
    "accountant": "accounting audit tax budget financial reporting ledger payroll reconciliation excel",
    "caregiver": "care support elderly clients personal care medication safeguarding companionship daily living",
    "internship": "intern assisted project team learning research support tools",
    "scholarship": "research leadership academic award volunteering community impact publication thesis",
}
