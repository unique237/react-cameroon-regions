"""Extract the locality lists from the BUCREP 2005 "Répertoire actualisé des villages du Cameroun" PDF.

Provenance script (like build_from_sources.py): it turns the census PDF, or one chunk of it, into a
flat JSON list that import_bucrep_localities.mjs then merges into data/localities.json. The PDF itself
is not in the repository (it is large); keep it in sources/bucrep-2005/ (gitignored).

Usage:
    python -I data/scripts/extract_bucrep_pdf.py <pdf> <first_pdf_page> <out.json> [<previous_chunk.json>]

<first_pdf_page> is the page number, in the full document, of the chunk's first page (1 for the full
PDF), so that the "page" written for each row refers to the full document. <previous_chunk.json> is
the output for the chunk before, whose last headings carry over (a chunk can start mid-arrondissement).

Layout of the tables (Arial Narrow, 10 pt), recognised by the leading spaces of each row:
    12 spaces, bold    commune (usually the arrondissement itself)
    16 spaces, bold    group: "<TOWN> VILLE", "<X> RURAL", "CANTON DE …", "LAMIDAT DE …", …
    20 spaces, regular quarter or village
followed by three numbers: total, male, female population (2005).
Headings: "n. REGION …" (24 pt), "n.n. DEPARTEMENT …" (14 pt), "n.n.n. ARRONDISSEMENT …" (12 pt).

Needs pdfplumber (pip install pdfplumber).
"""
import json
import re
import sys

import pdfplumber

HEADING_RE = re.compile(r"^(\d+(?:\.\d+)*)\.?\s*$")
NUM_RE = re.compile(r"^\d+$")


def clean(text):
    text = text.replace("’", "'").replace(" ", " ")
    return re.sub(r"\s+", " ", text).strip()


def main(pdf_path, first_page, out_path, previous=None):
    rows = []
    region = department = arrondissement = commune = group = None
    if previous:
        # A chunk can start in the middle of an arrondissement: carry the headings over.
        with open(previous, encoding="utf-8") as f:
            last = json.load(f)[-1]
        region, department, arrondissement = last["region"], last["department"], last["arrondissement"]
        commune, group = last["commune"], last["group"] if last["kind"] == "locality" else last["name"] if last["kind"] == "group" else None
    with pdfplumber.open(pdf_path) as pdf:
        for index, page in enumerate(pdf.pages):
            page_no = first_page + index
            lines = {}
            words = page.extract_words(extra_attrs=["fontname", "size"], keep_blank_chars=True, x_tolerance=1.5)
            for w in words:
                lines.setdefault(round(w["top"]), []).append(w)
            for top in sorted(lines):
                ws = sorted(lines[top], key=lambda w: w["x0"])
                first = ws[0]
                font = first["fontname"]
                size = round(first["size"])
                if "Calibri" in font:  # page footer
                    continue
                texts = [w["text"] for w in ws]
                joined = clean(" ".join(texts))
                if not joined:
                    continue
                # Headings: numbering word followed by the title.
                m = HEADING_RE.match(clean(texts[0]))
                if m and size >= 12 and len(ws) > 1:
                    level = m.group(1).count(".") + 1
                    title = clean(" ".join(t for t in texts[1:]))
                    if level == 1:
                        region, department, arrondissement = title, None, None
                    elif level == 2:
                        department, arrondissement = title, None
                    else:
                        arrondissement = title
                    commune = group = None
                    continue
                if size >= 12:
                    # e.g. a heading whose numbering is glued to the title ("1.REGION DE …").
                    m2 = re.match(r"^(\d+(?:\.\d+)*)\.?\s*(.+)$", joined)
                    if m2 and re.match(r"^(REGION|DEPARTEMENT|ARRONDISSEMENT|COMMUNE|DISTRICT)", m2.group(2).upper()):
                        level = m2.group(1).count(".") + 1
                        title = m2.group(2)
                        if level == 1:
                            region, department, arrondissement = title, None, None
                        elif level == 2:
                            department, arrondissement = title, None
                        else:
                            arrondissement = title
                        commune = group = None
                    continue
                if size != 10:
                    continue
                raw = first["text"]
                name = clean(raw)
                if not name or name in ("Sexe", "Quartiers / Villages", "Total") or name.startswith("Total "):
                    continue
                if NUM_RE.match(name):
                    continue
                indent = len(raw) - len(raw.lstrip(" "))
                bold = "Bold" in font
                numbers = [int(t.strip()) for t in texts[1:] if NUM_RE.match(t.strip())]
                population = numbers[0] if numbers else None
                if not re.search(r"[A-Za-zÀ-ÿ]", name):
                    continue  # stray "-" rows
                # Bold rows are headings (commune, then groups); regular rows are localities.
                # Indents are not always consistent, so the weight decides first.
                if not bold:
                    kind = "locality"
                elif indent <= 13:
                    kind = "commune"
                    commune, group = name, None
                else:
                    kind = "group"
                    group = name
                if arrondissement is None:
                    continue  # population tables before the village lists
                rows.append({
                    "page": page_no,
                    "region": region,
                    "department": department,
                    "arrondissement": arrondissement,
                    "commune": commune,
                    "group": group if kind == "locality" else None,
                    "kind": kind,
                    "bold": bold,
                    "indent": indent,
                    "name": name,
                    "population": population,
                })
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    counts = {}
    for r in rows:
        counts[r["kind"]] = counts.get(r["kind"], 0) + 1
    arrs = sorted({(r["department"], r["arrondissement"]) for r in rows}, key=lambda t: (t[0] or "", t[1] or ""))
    print(f"{len(rows)} rows {counts}, {len(arrs)} arrondissements, pages {first_page}-{first_page + index}")


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
