#!/usr/bin/env python3
"""Generate a local HTML contact sheet of extracted figures in public/figures/."""
import glob
import os

os.makedirs("public", exist_ok=True)
files = sorted(glob.glob("public/figures/*.png"))

cards = []
for path in files:
    name = os.path.basename(path)
    cards.append(
        f'<div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px;background:#fff;">'
        f'<div style="font:600 12px/1.3 system-ui;margin-bottom:6px;color:#0f172a;">{name}</div>'
        f'<img src="figures/{name}" style="width:100%;max-height:260px;object-fit:contain;background:#f8fafc;border-radius:6px;" />'
        f"</div>"
    )

html = (
    "<!doctype html><html><head><meta charset='utf-8'><title>NCERT Figures Contact Sheet</title></head>"
    "<body style='font-family:system-ui;background:#f1f5f9;padding:24px;'>"
    f"<h1 style='margin:0 0 16px;font-size:20px;'>NCERT Extracted Figures ({len(files)})</h1>"
    "<div style='display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;'>"
    + "\n".join(cards)
    + "</div></body></html>"
)

with open("public/figures-preview.html", "w", encoding="utf-8") as f:
    f.write(html)

print(f"Generated public/figures-preview.html with {len(files)} figures.")
