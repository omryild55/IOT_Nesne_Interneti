import os
import posixpath
import re
import sys
import zipfile
from lxml import etree
from pptx import Presentation

MAX_W_IN = 13.34
MAX_H_IN = 7.51
EMU_PER_INCH = 914400.0

PLACEHOLDER_RE = re.compile(r"\b(lorem|ipsum|TODO|FIXME|xxx+)\b", re.IGNORECASE)


def validate_deck(path: str, expected_slides: int) -> list[str]:
    errors: list[str] = []
    if not os.path.isfile(path):
        return [f"Missing file: {path}"]

    with zipfile.ZipFile(path, "r") as z:
        names = set(z.namelist())

        # 1. XML well-formedness & OOXML rules
        for name in sorted(names):
            if name.endswith(".xml") or name.endswith(".rels"):
                data = z.read(name)
                try:
                    root = etree.fromstring(data)
                except Exception as e:
                    errors.append(f"{name}: XML parse error: {e}")
                    continue

                text = data.decode("utf-8", errors="replace")
                bad_hex = re.findall(r'<a:srgbClr val="((?![0-9A-Fa-f]{6}")[^"]*)"', text)
                if bad_hex:
                    errors.append(f"{name}: Invalid srgbClr values: {bad_hex}")
                if '<c:crossesAt val="autoZero"/>' in text:
                    errors.append(f"{name}: Contains invalid <c:crossesAt val='autoZero'/>")

                # Check relationship targets exist
                if name.endswith(".rels"):
                    base_dir = posixpath.dirname(posixpath.dirname(name))
                    for rel in root:
                        target_mode = rel.attrib.get("TargetMode", "")
                        if target_mode == "External":
                            continue
                        target = rel.attrib.get("Target", "")
                        if not target:
                            continue
                        resolved = posixpath.normpath(
                            posixpath.join(base_dir, target)
                        ).lstrip("/")
                        if resolved not in names:
                            errors.append(f"{name}: Missing rel target '{resolved}' (raw '{target}')")

    # 2. python-pptx structural & bounds checks
    prs = Presentation(path)
    actual_slides = len(prs.slides)
    if actual_slides != expected_slides:
        errors.append(f"Expected {expected_slides} slides, got {actual_slides}")

    for idx, slide in enumerate(prs.slides, start=1):
        slide_texts = []
        for shape in slide.shapes:
            left_in = shape.left / EMU_PER_INCH
            top_in = shape.top / EMU_PER_INCH
            right_in = (shape.left + shape.width) / EMU_PER_INCH
            bottom_in = (shape.top + shape.height) / EMU_PER_INCH
            if left_in < -0.05 or top_in < -0.05 or right_in > MAX_W_IN + 0.05 or bottom_in > MAX_H_IN + 0.05:
                errors.append(
                    f"Slide {idx} shape '{shape.name}' out of bounds: "
                    f"({left_in:.2f}, {top_in:.2f}) -> ({right_in:.2f}, {bottom_in:.2f})"
                )
            if shape.has_text_frame:
                t = shape.text_frame.text.strip()
                if t:
                    slide_texts.append(t)
                    if PLACEHOLDER_RE.search(t):
                        errors.append(f"Slide {idx}: Placeholder text found: {t[:80]}")
        if not slide_texts:
            errors.append(f"Slide {idx}: Empty slide (no text)")

    return errors


def main() -> int:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, "sunumlar")
    targets = [
        ("Uygulama_Tum_Makaleler_Omer_Yildirim.pptx", 12),
        ("Uygulama_1_Omer_Yildirim.pptx", 4),
        ("Uygulama_2_Omer_Yildirim.pptx", 4),
        ("Uygulama_3_Omer_Yildirim.pptx", 4),
    ]
    all_ok = True
    for fname, expected in targets:
        fpath = os.path.join(out_dir, fname)
        errs = validate_deck(fpath, expected)
        if errs:
            all_ok = False
            print(f"[FAIL] {fname}:")
            for e in errs:
                print(f"  - {e}")
        else:
            size_kb = os.path.getsize(fpath) / 1024
            print(f"[OK]   {fname} ({expected} slides, {size_kb:.1f} KB)")
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
